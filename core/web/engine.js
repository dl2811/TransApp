/** Chạy trong WebView ẩn của app. Nói chuyện với phần gốc bằng JSON; phần gốc chỉ chuyển tiếp, dịch và phát tiếng. */
import { ViVut } from './vivut/index.js';
import { parseCaptions, toCues } from './cues.js';
import { Mozilla } from './mozilla.js';
import { Narrator } from './narrator.js';

const post = (message) => {
  const text = JSON.stringify(message);
  if (globalThis.webkit?.messageHandlers?.engine) webkit.messageHandlers.engine.postMessage(text);
  else EngineBridge.postMessage(text);
};

const SYSTEM = { id: 'system', engine: 'system' };
let translator = SYSTEM; // bộ dịch người dùng chọn và đã tải xong, một mục của models.json
let mozilla = null;
// wanted: người xem muốn nghe. enabled: đang làm cho video này; một video lỗi thì chỉ video đó thôi.
let wanted = false, enabled = false, videoId = null, voice = 'mai-anh', level = 0.15, loudness = 1, tts = null, counter = 0, previews = 0;
const waiting = new Map(); // số thứ tự -> lời hứa của bản dịch

/** Tăng âm lượng mà không rè: phần vượt quá 0,6 được nén dần về 1. */
function louder(x) {
  const size = Math.abs(x);
  return size <= 0.6 ? x : Math.sign(x) * (0.6 + 0.4 * Math.tanh((size - 0.6) / 0.4));
}

function base64(samples) {
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < pcm.length; i++) pcm[i] = louder(samples[i] * loudness) * 32767;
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
    play: (samples, delay) => post({ to: 'audio', op: 'play', delay, pcm: base64(samples) }),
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

const handlers = {
  enable() {
    wanted = enabled = true;
    if (videoId) startPage();
    else status('waiting');
  },
  disable() {
    wanted = enabled = false;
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
    if (mine === previews) post({ to: 'audio', op: 'play', delay: 0, pcm: base64(sound.samples) });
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
  // Từ trang video. Đang bật thì giữ nguyên khi người xem sang video khác hay về trang chủ.
  video(message) {
    videoId = message.videoId;
    enabled = wanted;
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
  problem(message) {
    if (!enabled || message.videoId !== videoId) return;
    narrator.stop();
    status('error', message.text);
  },
  time(message) {
    if (enabled && message.videoId === videoId) narrator.onTime(message);
  },
};

globalThis.engineReceive = (message) => handlers[message.t]?.(message);
post({ to: 'ready' });
