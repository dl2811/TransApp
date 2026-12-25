/** Chạy trong WebView ẩn của app. Nói chuyện với phần gốc bằng JSON; phần gốc chỉ chuyển tiếp, dịch và phát tiếng. */
import { ViVut } from './vivut/index.js';
import { parseCaptions, toCues } from './cues.js';
import { Listener } from './listener.js';
import { Mozilla } from './mozilla.js';
import { Narrator } from './narrator.js';
import './demux.js';

const post = (message) => {
  const text = JSON.stringify(message);
  if (globalThis.webkit?.messageHandlers?.engine) webkit.messageHandlers.engine.postMessage(text);
  else EngineBridge.postMessage(text);
};

const SYSTEM = { id: 'system', engine: 'system' };
let translator = SYSTEM; // bộ dịch người dùng chọn và đã tải xong, một mục của models.json
let mozilla = null;
let ears = []; // các mô hình nghe đã tải, những mục có "task": "listen" của models.json
let ear = null; // mô hình đang nghe video này
// wanted: người xem muốn nghe. enabled: đang làm cho video này; một video lỗi thì chỉ video đó thôi.
let wanted = false, enabled = false, videoId = null, voice = 'mai-anh', level = 0.15, loudness = 1, tts = null, counter = 0, previews = 0;
const waiting = new Map(); // số thứ tự -> lời hứa của bản dịch hoặc của đoạn nghe

/** Tăng âm lượng mà không rè: phần vượt quá 0,6 được nén dần về 1. */
function louder(x) {
  const size = Math.abs(x);
  return size <= 0.6 ? x : Math.sign(x) * (0.6 + 0.4 * Math.tanh((size - 0.6) / 0.4));
}

function base64(samples, gain = 1) {
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < pcm.length; i++) pcm[i] = louder(samples[i] * gain) * 32767;
  const bytes = new Uint8Array(pcm.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

let shown = 'off';
const status = (state, detail = '') => {
  shown = state;
  if (state === 'error') {
    enabled = false;
    post({ to: 'page', op: 'stop' });
  }
  post({ to: 'ui', state, detail, video: Boolean(videoId) });
};
const startPage = () => {
  status('loading');
  post({ to: 'page', op: 'level', value: level });
  post({ to: 'page', op: 'start' });
};

function askNative(texts, lang, use) {
  return new Promise((resolve, reject) => {
    const id = ++counter;
    // Bộ dịch của máy chỉ mất vài giây. Lâu hơn là máy đang tải ngôn ngữ này.
    const slow = setTimeout(() => use === SYSTEM && shown === 'preparing' && status('downloading'), 6000);
    const lost = setTimeout(() => handlers.translated({ id, error: use === SYSTEM ? 'Tải bộ dịch quá lâu. Hãy kiểm tra mạng.' : 'Máy dịch quá chậm. Hãy chọn bộ dịch nhẹ hơn.' }), 180000);
    const done = (settle) => (value) => {
      clearTimeout(slow);
      clearTimeout(lost);
      settle(value);
    };
    waiting.set(id, {
      resolve: done((texts) => {
        if (shown === 'downloading') status('preparing');
        resolve(texts);
      }),
      reject: done(reject),
    });
    post({ to: 'translate', id, lang, texts, use: use.id });
  });
}

const narrator = new Narrator({
  translate: (texts, lang) => {
    // Mô hình được chọn không biết thứ tiếng này thì dùng bộ dịch có sẵn của máy.
    const use = translator.languages?.includes(lang) ? translator : SYSTEM;
    if (use.engine !== 'mozilla') return askNative(texts, lang, use);
    mozilla ??= new Mozilla(`models/${use.id}`);
    return mozilla.translate(texts);
  },
  synth: async (text, speed) => {
    tts ??= ViVut.load();
    const sound = await (await tts).speak(text, { voice, speed });
    return { samples: sound.samples, duration: sound.duration };
  },
  audio: {
    play: (samples, delay) => post({ to: 'audio', op: 'play', delay, pcm: base64(samples, loudness) }),
    pause: () => post({ to: 'audio', op: 'pause' }),
    resume: () => post({ to: 'audio', op: 'resume' }),
    stop: () => post({ to: 'audio', op: 'stop' }),
  },
  page: {
    hold: (on) => post({ to: 'page', op: 'hold', on }),
    subtitle: (text) => post({ to: 'page', op: 'subtitle', text }),
  },
  status,
});

// ---- Nghe video không có phụ đề
function fromBase64(text) {
  const raw = atob(text), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
const askEar = (samples, use) => new Promise((resolve, reject) => {
  const id = ++counter;
  waiting.set(id, { resolve, reject });
  post({ to: 'hear', id, use: use.id, pcm: base64(samples) });
});
/** Tiếng mà chữ viết cho biết; mô hình Anh, Nga không tự báo. */
const languageOf = (heard) => (/[\u0400-\u04ff]/.test(heard.segments.map((s) => s.tokens.join('')).join('')) ? 'ru' : 'en');

const listener = new Listener({
  decode: async ({ head, bodies }) => {
    const { join } = ThuyetMinhDemux;
    const file = join([typeof head === 'string' ? fromBase64(head) : head, ...bodies.map((b) => (typeof b === 'string' ? fromBase64(b) : b))]);
    const sound = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(file.buffer);
    const mono = sound.getChannelData(0);
    for (let c = 1; c < sound.numberOfChannels; c++) sound.getChannelData(c).forEach((x, i) => (mono[i] += x));
    if (sound.numberOfChannels > 1) for (let i = 0; i < mono.length; i++) mono[i] /= sound.numberOfChannels;
    return mono;
  },
  recognize: async (samples) => {
    const asian = ears.find((e) => e.reports), western = ears.find((e) => !e.reports);
    // Mô hình Á Đông nhận ra được thứ tiếng: cho nó nghe đoạn đầu, không phải tiếng của nó thì chuyển sang mô hình kia.
    const use = ear ?? asian ?? western;
    let heard = await askEar(samples, use);
    if (!ear && heard.segments.length) {
      ear = use === asian && western && !['zh', 'yue', 'ja', 'ko'].includes(heard.lang) ? western : use;
      if (ear !== use) heard = await askEar(samples, ear);
    }
    const lang = heard.lang === 'yue' ? 'zh' : heard.lang || languageOf(heard);
    return { lang, segments: heard.segments };
  },
  remote: (url) => new ThuyetMinhDemux.Mp4File(async (from, to) => {
    const answer = await fetch(`remote?url=${encodeURIComponent(url)}&from=${from}&to=${to}`);
    if (!answer.ok) throw new Error('Không tải được tiếng của video này.');
    return new Uint8Array(await answer.arrayBuffer());
  }),
  found: (heard) => narrator.heard(heard),
  problem: (text) => fail(text),
});
function fail(text) {
  listener.stop();
  narrator.stop();
  status('error', text);
}

const handlers = {
  enable() {
    wanted = enabled = true;
    if (videoId) startPage();
    else status('waiting');
  },
  disable() {
    wanted = enabled = false;
    listener.stop();
    narrator.stop();
    post({ to: 'page', op: 'stop' });
    status('off');
  },
  settings(message) {
    if (message.level !== level) post({ to: 'page', op: 'level', value: (level = message.level) });
    loudness = message.loudness ?? 1;
    if (message.voice !== voice) {
      voice = message.voice;
      narrator.forgetClips();
    }
    ears = message.ears ?? [];
    const chosen = message.translator ?? SYSTEM;
    if (chosen.id !== translator.id) {
      translator = chosen;
      mozilla?.close(new Error('Đã đổi bộ dịch'));
      mozilla = null;
      narrator.batch = chosen.engine === 'llama' ? 1 : 6; // mô hình lớn dịch chậm: xong câu nào đọc câu đó
      narrator.forgetTranslations();
    }
  },
  /** Nghe thử giọng đang chọn, lúc không có video nào chạy. */
  async preview() {
    const mine = (previews += 1);
    tts ??= ViVut.load();
    const sound = await (await tts).speak('Xin chào, tôi sẽ thuyết minh video cho bạn.', { voice, speed: 1 });
    if (mine === previews) post({ to: 'audio', op: 'play', delay: 0, pcm: base64(sound.samples, loudness) });
  },
  quiet() {
    previews += 1;
  },
  translated(message) {
    const wait = waiting.get(message.id);
    waiting.delete(message.id);
    if (message.error) wait?.reject(new Error(message.error));
    else wait?.resolve(message.texts);
  },
  heard(message) {
    const wait = waiting.get(message.id);
    waiting.delete(message.id);
    if (message.error) wait?.reject(new Error(message.error));
    else wait?.resolve(message);
  },
  // Từ trang video. Đang bật thì giữ nguyên khi người xem sang video khác hay về trang chủ.
  video(message) {
    videoId = message.videoId;
    enabled = wanted;
    listener.stop();
    narrator.stop();
    if (enabled && videoId) startPage();
    else status(enabled ? 'waiting' : 'off');
  },
  captions(message) {
    if (!enabled || message.videoId !== videoId) return;
    let cues;
    try {
      cues = toCues(parseCaptions(message.body));
    } catch {
      return status('error', 'Không đọc được phụ đề của video này');
    }
    if (!cues.length) return status('error', 'Phụ đề của video này trống');
    narrator.load(cues, message.lang);
  },
  /** Trang không có phụ đề cho video này: nghe tiếng rồi tự làm lấy. */
  nocaptions(message) {
    if (!enabled || message.videoId !== videoId) return;
    if (!ears.length) return fail('Video này không có phụ đề. Vào Cài đặt, tải một mô hình nghe để thuyết minh được.');
    ear = null;
    narrator.listen();
    listener.start();
    post({ to: 'page', op: 'listen' });
  },
  audio(message) {
    if (enabled && message.videoId === videoId) listener.add({ ...message, key: message.head });
  },
  audiofile(message) {
    if (enabled && message.videoId === videoId) listener.add(message);
  },
  locked(message) {
    if (enabled && message.videoId === videoId) fail('Video này bị khóa bản quyền nên không lấy được tiếng.');
  },
  problem(message) {
    if (enabled && message.videoId === videoId) fail(message.text);
  },
  time(message) {
    if (!enabled || message.videoId !== videoId) return;
    listener.onTime(message);
    narrator.onTime(message);
  },
};

globalThis.engineReceive = (message) => handlers[message.t]?.(message);
post({ to: 'ready' });
