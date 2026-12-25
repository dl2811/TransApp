/**
 * Bộ điều phối thuyết minh, dùng chung cho Android và iOS. Không đụng tới DOM hay API của máy: mọi thứ bên ngoài
 * được truyền vào, nên chạy thử được bằng Node.
 *
 *   translate(texts, lang) -> Promise<string[]>
 *   synth(text, speed)     -> Promise<{ samples: Float32Array, duration }>
 *   audio.play(samples, delaySeconds) / audio.pause() / audio.resume() / audio.stop()
 *   page.hold(bool) / page.subtitle(text)
 *   status(state, detail)  state: loading | listening | preparing | playing | ad | error
 *
 * Có phụ đề thì load() một lần. Không có thì listen(), rồi heard() mỗi khi nghe thêm được một đoạn.
 */
const AHEAD = 90; // chuẩn bị trước bao nhiêu giây
const START_WITH = 12; // có sẵn bao nhiêu giây thì cho video chạy
const FASTEST = 1.6; // đọc nhanh hơn nữa thì khó nghe
const SOON = 0.3; // báo trước cho máy phát, lớn hơn nhịp báo giờ 0,25 giây của trang
const TOO_LATE = 2.5; // giọng đọc trễ hơn hình chừng này thì cho hình chờ

/** Chia câu dài thành các đoạn vừa một dòng trên hình, ưu tiên ngắt sau dấu câu. */
export function subtitleParts(text, max = 42) {
  const count = Math.ceil(text.length / max), aim = text.length / count, parts = [];
  let part = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = part ? `${part} ${word}` : word;
    const full = longer.length > max || (part.length >= aim * 0.55 && /[,;:.!?…]$/.test(part)) || (parts.length < count - 1 && part.length >= aim);
    if (part && full) {
      parts.push(part);
      part = word;
    } else {
      part = longer;
    }
  }
  if (part && parts.length && part.length < 10 && parts.at(-1).length + part.length < max + 8) parts.push(`${parts.pop()} ${part}`);
  else if (part) parts.push(part);
  return parts;
}

export class Narrator {
  constructor({ translate, synth, audio, page, status, clock = () => performance.now() / 1000 }) {
    Object.assign(this, { translate, synth, audio, page, status, clock });
    this.batch = 6; // dịch mấy câu một lượt
    this.reset();
  }

  reset() {
    this.cues = [];
    this.lang = null;
    this.until = Infinity; // đã biết lời nói tới giây nào; có phụ đề thì biết hết
    this.settled = false; // trang chưa tải thêm, chờ nữa cũng vô ích
    this.live = false;
    this.next = 0; // câu sắp đọc
    this.last = null; // lần báo giờ gần nhất
    this.busyUntil = 0; // giọng đọc bận tới lúc nào, theo đồng hồ
    this.wasPlaying = false;
    this.inAd = false;
    this.paused = null; // số giây còn lại của câu đang đọc khi người xem bấm dừng
    this.holding = false;
    this.starting = true;
    this.rate = 1;
    this.shown = '';
    this.shownUntil = 0;
    this.told = null;
    this.speaking = null; // các đoạn phụ đề của câu đang đọc
    this.run = (this.run ?? 0) + 1; // việc của lần chạy trước tự bỏ
    this.pumping = false;
  }

  load(cues, lang) {
    this.stop();
    this.cues = cues.map((c) => ({ ...c, vi: null, clip: null }));
    this.lang = lang;
    this.status('preparing');
  }

  /** Video không có phụ đề: bắt hình chờ cho tới khi heard() đưa đủ lời. */
  listen() {
    this.stop();
    this.live = true;
    this.until = -1;
    this.status('listening');
  }

  /** `cues`: mọi câu của dải đang nghe. fresh: dải khác lần trước, ví dụ sau khi tua. */
  heard({ cues, until, settled, lang, fresh }) {
    if (!this.live) return;
    if (fresh) {
      this.cues = [];
      if (this.last) this.#seek(this.last.time);
      else this.next = 0;
    }
    const atEnd = this.next >= this.cues.length, from = this.cues.length;
    for (const c of cues.slice(from)) this.cues.push({ ...c, id: this.cues.length, vi: null, clip: null });
    if (fresh || (atEnd && this.starting && this.last)) this.#aim(this.last?.time ?? 0, fresh ? 0 : from);
    Object.assign(this, { until, settled, lang });
    this.#pump();
  }

  stop() {
    this.audio.stop();
    this.#hold(false);
    this.#show('');
    this.reset();
  }

  /** Đổi bộ dịch: dịch lại những câu chưa đọc. */
  forgetTranslations() {
    for (const c of this.cues.slice(this.next)) c.vi = null;
    this.version = (this.version ?? 0) + 1;
    this.forgetClips();
  }

  /** Đổi giọng: bỏ những câu đã tạo tiếng nhưng chưa đọc. */
  forgetClips() {
    for (const c of this.cues) c.clip = null;
    this.generation = (this.generation ?? 0) + 1;
    this.#pump();
  }

  /** Trang báo giờ video, khoảng 4 lần mỗi giây, kể cả khi đang dừng. */
  onTime({ time, playing, rate = 1, ad = false }) {
    if (!this.cues.length && !this.live) return;
    const now = this.clock();
    if (ad) { // giờ lúc này là của quảng cáo
      if (!this.inAd) {
        this.inAd = true;
        this.#hold(false);
        this.audio.stop();
        this.busyUntil = 0;
        this.paused = null;
        this.#show('');
        this.status('ad');
      }
      this.last = null;
      return this.#pump();
    }
    if (this.inAd) {
      this.inAd = false;
      this.starting = true;
    }
    if (rate !== this.rate) {
      this.rate = rate;
      this.forgetClips();
    }
    const expected = this.last ? this.last.time + (this.last.playing ? (now - this.last.at) * this.last.rate : 0) : null;
    if (expected === null || Math.abs(time - expected) > 1.5) this.#seek(time);
    this.last = { time, playing, rate, at: now };
    this.#pump();
    this.#pauseOrResume(playing, now);
    this.#speak(time, playing, now);
  }

  #seek(time) {
    this.audio.stop();
    this.busyUntil = 0;
    this.paused = null;
    this.starting = true;
    this.#show('');
    this.#aim(time);
  }

  /** Vào giữa câu thì vẫn đọc câu đó nếu mới qua phần đầu. */
  #aim(time, from = 0) {
    const i = this.cues.findIndex((c, at) => at >= from && c.start + Math.min(1.5, (c.end - c.start) * 0.4) >= time);
    this.next = i < 0 ? this.cues.length : i;
  }

  #pauseOrResume(playing, now) {
    const stopped = this.wasPlaying && !playing; // chỉ khi người xem bấm dừng hoặc mạng đứng, không phải do ta bắt chờ
    this.wasPlaying = playing;
    if (stopped && !this.holding && this.paused === null && this.busyUntil > now) {
      this.paused = this.busyUntil - now;
      this.audio.pause();
    } else if (playing && this.paused !== null) {
      this.busyUntil = this.shownUntil = now + this.paused;
      this.paused = null;
      this.audio.resume();
    }
  }

  #speak(time, playing, now) {
    if (this.paused !== null) return;
    if (now >= this.shownUntil) this.#show('');
    else if (now < this.busyUntil) this.#showPart(now);
    if (this.starting) {
      if (!this.#readyFrom(time)) {
        this.#hold(true);
        return this.#explain(time);
      }
      this.starting = false;
      this.told = null;
      this.status('playing');
    }
    const cue = this.cues[this.next];
    if (!cue) {
      if (this.until > time + SOON) return this.#hold(false);
      this.starting = true; // xem kịp tới chỗ chưa nghe
      this.#hold(true);
      return this.#explain(time);
    }
    const wait = (cue.start - time) / this.rate; // số giây thật tới lúc phải đọc
    const busy = this.busyUntil - now;
    if (wait > SOON) return this.#hold(false);
    if (!cue.clip) { // chưa làm kịp: cho hình chờ
      if (wait <= 0.05) {
        this.status('preparing');
        this.starting = true;
        this.#hold(true);
      }
      return;
    }
    if (busy > SOON) return this.#hold(-wait > TOO_LATE);
    this.#hold(false);
    if (!playing) return; // đang dừng, hoặc vừa thả và hình chưa kịp chạy
    const delay = Math.max(0, wait, busy);
    this.next += 1;
    if (cue.clip.duration > 0) {
      this.audio.play(cue.clip.samples, delay);
      this.busyUntil = now + delay + cue.clip.duration;
      this.shownUntil = this.busyUntil;
      this.speaking = { parts: subtitleParts(cue.vi), duration: cue.clip.duration };
      this.#showPart(now);
    }
    cue.clip = null; // tua lại thì tạo lại, nhanh hơn giữ trong bộ nhớ
  }

  #known(time) {
    return this.until >= time + START_WITH || (this.settled && this.until > time + 1);
  }

  /** Đang chờ: vì chưa nghe đủ, hay vì chưa dịch xong. */
  #explain(time) {
    if (!this.live) return;
    const state = this.#known(time) ? 'preparing' : 'listening';
    if (state !== this.told) this.status(state);
    this.told = state;
  }

  #readyFrom(time) {
    if (!this.#known(time)) return false;
    let i = this.next;
    for (; i < this.cues.length && this.cues[i].start < time + START_WITH; i++) if (!this.cues[i].clip) return false;
    return true;
  }

  #hold(on) {
    if (on === this.holding) return;
    this.holding = on;
    this.page.hold(on);
  }

  /** Hiện đoạn ứng với chỗ đang đọc, chia thời gian theo số ký tự. */
  #showPart(now) {
    const { parts, duration } = this.speaking, total = parts.reduce((sum, p) => sum + p.length, 0);
    let left = Math.max(0, 1 - (this.busyUntil - now) / duration) * total;
    this.#show(parts.find((p) => (left -= p.length) < 0) ?? parts.at(-1));
  }

  #show(text) {
    if (text === this.shown) return;
    this.shown = text;
    this.page.subtitle(text);
  }

  /** Dịch rồi tạo tiếng, luôn từ câu sắp đọc trở đi. */
  async #pump() {
    if (this.pumping) return;
    this.pumping = true;
    const run = this.run;
    try {
      for (;;) {
        const from = this.last?.time ?? 0;
        const near = this.cues.slice(this.next).filter((c) => c.start < from + AHEAD);
        const silent = near.find((c) => !c.clip);
        if (!silent) break;
        if (silent.vi === null) {
          const batch = near.filter((c) => c.vi === null).slice(0, this.batch);
          const { version } = this;
          const texts = await this.translate(batch.map((c) => c.text), this.lang).catch((error) => {
            if (version === this.version) throw error;
          });
          if (run !== this.run) return;
          if (version !== this.version) continue; // bộ dịch vừa đổi
          if (texts.length !== batch.length) throw new Error('Bản dịch thiếu câu');
          batch.forEach((c, i) => (c.vi = texts[i].trim()));
          continue;
        }
        const clip = await this.#clip(silent);
        if (run !== this.run) return;
        if (clip) silent.clip = clip;
      }
    } catch (error) {
      if (run !== this.run) return;
      this.stop();
      this.status('error', error.message);
      return;
    } finally {
      if (run === this.run) this.pumping = false;
    }
  }

  async #clip(cue) {
    if (!/[\p{L}\p{N}]/u.test(cue.vi)) return { samples: new Float32Array(0), duration: 0 };
    const generation = this.generation, text = cue.vi;
    const following = this.cues[cue.id + 1];
    const room = Math.max(0.8, ((following ? following.start : cue.end + 2) - cue.start) / this.rate);
    let clip = await this.synth(text, 1);
    if (clip.duration > room) clip = await this.synth(text, Math.min(FASTEST, (clip.duration / room) * 1.03));
    return generation === this.generation ? clip : null; // tốc độ hay giọng vừa đổi
  }
}
