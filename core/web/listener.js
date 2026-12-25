/**
 * Nghe video không có phụ đề: gom các mẩu tiếng trang gửi sang, nhận dạng dần từ chỗ đang xem trở đi, và đưa ra các câu có mốc
 * thời gian như phụ đề. Như Narrator, không đụng tới DOM hay API của máy, nên chạy thử được bằng Node.
 *
 *   decode(piece)              -> Promise<Float32Array> một kênh, 16 kHz
 *   recognize(samples)         -> Promise<{ lang, segments: [{ start, end, tokens, times }] }>, giây tính từ đầu đoạn
 *   remote(url)                -> { open(), duration, piece(from, seconds) } để đọc một tệp video thường
 *   found({ cues, until, settled, lang, fresh })  mọi câu từ đầu dải đang xem; until: đã nghe tới giây nào
 *   problem(text)
 */
import { toCues } from './cues.js';

const RATE = 16000;
const AHEAD = 150; // nghe trước bao nhiêu giây
const CHUNK = 24; // mỗi lượt nhận dạng tối đa bao nhiêu giây
const ENOUGH = 8; // có chừng này giây thì nhận dạng luôn, không đợi thêm
const QUIET = 2.5; // bao lâu không có mẩu mới thì coi như trang đã tải hết phần nó muốn tải
const GAP = 0.35; // hai mẩu cách nhau chưa tới mức này là liền nhau
const HURRY = 14; // nghe trước ít hơn chừng này giây thì chấp nhận cắt ngang câu
const LOST = 25; // chờ bao lâu mà không có tiếng ở chỗ đang xem thì báo lỗi

const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

/** Ghép các mảnh chữ của mô hình thành từ, mỗi từ một mốc, theo dạng phụ đề tự động mà cues.js đã biết ngắt câu. */
export function cuesOf(segments) {
  const events = segments.map((s) => {
    const segs = [];
    s.tokens.forEach((token, i) => {
      const last = segs.at(-1);
      const joins = last && !token.startsWith(' ') && (!CJK.test(token) || /^[，。！？、；：]/.test(token)) && !(CJK.test(last.utf8.at(-1)) && /^[\p{L}\p{N}]/u.test(token));
      if (joins) last.utf8 += token;
      else segs.push({ utf8: token, tOffsetMs: Math.max(1, Math.round((s.times[i] ?? 0) * 1000)) });
    });
    return { tStartMs: Math.round(s.start * 1000), dDurationMs: Math.round((s.end - s.start) * 1000), segs };
  });
  return toCues({ events });
}

export class Listener {
  constructor({ decode, recognize, remote, found, problem, clock = () => performance.now() / 1000 }) {
    Object.assign(this, { decode, recognize, remote, found, problem, clock });
    this.stop();
  }

  start() {
    this.stop();
    this.active = true;
  }

  stop() {
    this.active = false;
    this.run = (this.run ?? 0) + 1;
    this.working = false;
    this.#forget(null);
  }

  #forget(source) {
    this.source = source;
    this.file = null;
    this.pieces = []; // chưa nghe, theo thứ tự thời gian
    this.ranges = []; // đã nghe: { start, end, cues }
    this.range = null; // dải chứa chỗ đang xem
    this.time = null;
    this.duration = Infinity;
    this.addedAt = this.movedAt = this.clock();
    this.settled = false;
  }

  /** Một mẩu tiếng, hoặc địa chỉ của một tệp video, từ listen.js. */
  add(message) {
    if (!this.active) return;
    if (message.source !== this.source) {
      this.run++;
      this.working = false;
      this.#forget(message.source);
    }
    if (message.t === 'audiofile') {
      this.file = this.remote(message.url);
      const { file } = this, { run } = this;
      file.ready = file.open().then((ok) => {
        if (!ok) throw new Error('không có tiếng');
        this.duration = Math.min(this.duration, file.duration);
      }).catch(() => {
        if (run === this.run) this.problem('Không lấy được tiếng của video này.');
        return false;
      });
      return;
    }
    const end = message.start + message.duration;
    if (this.ranges.some((r) => r.start <= message.start + GAP && end <= r.end + GAP)) return;
    const i = this.pieces.findIndex((p) => p.start >= message.start - 0.01);
    if (i >= 0 && Math.abs(this.pieces[i].start - message.start) < 0.02) this.pieces[i] = message;
    else this.pieces.splice(i < 0 ? this.pieces.length : i, 0, message);
    this.addedAt = this.clock();
    this.settled = false;
    this.#work();
  }

  /** Giờ của video, gọi đều đặn. */
  onTime({ time, duration, ad }) {
    if (!this.active || ad) return;
    this.time = time;
    if (duration > 0) this.duration = duration;
    const range = this.ranges.find((r) => r.start <= time + 0.5 && time < r.end + 0.5);
    if ((range ?? null) !== this.range) { // vừa tua
      this.range = range ?? null;
      this.#tell(true);
    }
    if (range || this.working || this.#next()) this.movedAt = this.clock();
    else if (this.source !== null && !this.file && this.clock() - this.movedAt > LOST) return this.problem('Chưa lấy được tiếng ở đoạn này. Hãy bấm phát rồi thử lại.');
    else if (this.source === null && this.clock() - this.movedAt > LOST) return this.problem('Trang này không cho lấy tiếng của video.');
    this.#work();
  }

  /** Các mẩu liền nhau cần nghe tiếp theo, từ cuối dải đang xem hoặc từ chỗ đang xem. */
  #next() {
    if (this.time === null) return null;
    const from = this.range?.end ?? this.time;
    if (from > this.time + AHEAD || from >= this.duration - 0.3) return null;
    const list = [], waited = this.clock() - this.addedAt;
    // Đầu video tiếng hay bắt đầu trễ một chút. Giữa video mà trang đã tải xong vẫn còn lỗ hổng thì coi là im lặng.
    const hole = waited > QUIET ? 10 : this.range ? GAP : 2;
    let end = from;
    for (const p of this.pieces) {
      const stop = p.start + p.duration;
      if (stop <= from + 0.05) continue;
      if (p.start > end + (list.length ? GAP : hole) || p.start > from + CHUNK) break;
      list.push(p);
      end = Math.max(end, stop);
    }
    if (!list.length) return null;
    const enough = end - from >= ENOUGH || end >= this.duration - 1 || (waited >= QUIET && from < this.time + HURRY);
    return enough ? { begin: from, from: Math.max(from, list[0].start), end, list } : null;
  }

  async #work() {
    if (this.working || !this.active) return;
    this.working = true;
    const { run } = this;
    const stale = () => run !== this.run;
    try {
      for (;;) {
        let job;
        if (this.file) {
          if ((await this.file.ready) === false || stale()) return;
          if (this.time === null) break;
          const from = this.range?.end ?? Math.max(0, this.time - 0.2);
          if (from > this.time + AHEAD || from >= this.duration - 0.3) break;
          const piece = await this.file.piece(from, CHUNK);
          if (stale()) return;
          if (!piece) break;
          job = { begin: from, from: Math.max(from, piece.start), end: piece.start + piece.duration, list: [piece] };
        } else {
          job = this.#next();
          if (!job) break;
        }
        await this.#hear(job, stale);
        if (stale()) return;
      }
      this.#settle();
    } catch (error) {
      if (!stale()) this.problem(error.message || 'Không nghe được video này.');
    } finally {
      if (!stale()) this.working = false;
    }
  }

  /** Trang không tải thêm nữa: báo để thuyết minh chạy với những gì đã có. */
  #settle() {
    if (this.settled || !this.range || this.clock() - this.addedAt < QUIET) return;
    this.settled = true;
    this.#tell(false);
  }

  async #hear({ begin, from, end, list }, stale) {
    const { range } = this;
    const samples = await this.#samples(from, Math.min(end, from + CHUNK), list);
    if (stale()) return;
    const stop = from + samples.length / RATE;
    const last = !(stop < end - 0.5) && stop >= this.duration - 1; // hết video, không còn gì nối vào câu cuối
    const heard = await this.recognize(samples);
    if (stale()) return;
    let segments = heard.segments, upTo = stop;
    const tail = segments.at(-1), rest = tail && samples.length / RATE - tail.end;
    // Câu cuối có thể bị cắt ngang, hoặc người nói chỉ đang ngừng lấy hơi: để lượt sau nghe lại trọn câu.
    if (!last && tail && tail.start > 1 && (rest < 0.4 || (rest < 1.5 && !/[.?!。！？]$/.test(tail.tokens.at(-1).trim())))) {
      segments = segments.slice(0, -1);
      upTo = from + tail.start;
    }
    const cues = cuesOf(segments).map((c) => ({ ...c, start: c.start + from, end: c.end + from }));
    let into = range;
    if (into && this.ranges.includes(into)) {
      into.end = upTo;
      into.cues.push(...cues);
    } else {
      into = { start: begin, end: upTo, cues };
      this.ranges.push(into);
      this.ranges.sort((a, b) => a.start - b.start);
    }
    if (last) into.end = Math.max(into.end, this.duration);
    if (cues.length) this.lang ??= heard.lang;
    // Chạm vào dải đã nghe trước đó thì nối lại.
    const after = this.ranges[this.ranges.indexOf(into) + 1];
    if (after && into.end >= after.start - GAP) {
      into.cues = into.cues.filter((c) => c.start < after.start).concat(after.cues);
      into.end = Math.max(into.end, after.end);
      this.ranges.splice(this.ranges.indexOf(after), 1);
    }
    this.pieces = this.pieces.filter((p) => !this.ranges.some((r) => r.start <= p.start + GAP && p.start + p.duration <= r.end));
    const here = this.time >= into.start - 0.5 && this.time < into.end + 0.5;
    if (here) {
      const fresh = this.range !== into;
      this.range = into;
      this.#tell(fresh);
    }
  }

  /** Giải mã rồi xếp vào đúng chỗ trên trục thời gian. Các mẩu cùng loại liền nhau được ghép trước khi giải mã, để chỗ nối không bị rè. */
  async #samples(from, to, list) {
    const out = new Float32Array(Math.max(0, Math.round((to - from) * RATE)));
    const runs = [];
    for (const p of list) {
      if (p.start >= to) break;
      const run = runs.at(-1);
      if (run && run.kind === p.kind && run.key === p.key && Math.abs(run.start + run.duration - p.start) < 0.06) {
        run.bodies.push(p.body);
        run.duration = p.start + p.duration - run.start;
      } else {
        runs.push({ kind: p.kind, key: p.key, head: p.head, start: p.start, duration: p.duration, bodies: [p.body] });
      }
    }
    let good = 0;
    for (const run of runs) {
      const sound = await this.decode(run).catch(() => null);
      if (!sound) continue;
      good++;
      const at = Math.round((run.start - from) * RATE), skip = Math.max(0, -at);
      if (skip < sound.length) out.set(sound.subarray(skip, skip + Math.max(0, out.length - Math.max(0, at))), Math.max(0, at));
    }
    if (!good) throw new Error('Máy này không giải mã được tiếng của video.');
    return out;
  }

  #tell(fresh) {
    if (!this.range) return this.found({ cues: [], until: -1, settled: false, lang: this.lang ?? 'en', fresh });
    const { cues, end } = this.range;
    this.found({ cues, until: end >= this.duration - 1 ? Infinity : end, settled: this.settled, lang: this.lang ?? 'en', fresh });
  }
}
