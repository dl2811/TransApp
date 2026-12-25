/** The model with its voices and its language, in the thread that does the work. */
import { breather, now, queue } from './clock.js';
import { loadEngine, RATE, Turn } from './engine.js';
import { openFile, openVoices, unzip } from './file.js';
import { NEEDED, provided } from './files.js';
import { findKernels } from './kernels.js';
import { Language, LiveSpeech } from './live.js';
import { readSounds } from './sounds.js';
import { voiceId } from './options.js';
import { hasTags, isReadable } from './tags.js';
import { cleaned, loadText } from './text/text.js';

const PRACTICE = ['Xin chào các bạn, hôm nay trời đẹp quá!', 'Ngày 5/3 mình mua iPhone giá 5 triệu.', 'Hẹn 8h30, gọi 0912 345 678.'];

export class Core {
  /** `get(name)` gives (a promise of) the bytes of a data file; `step` is called after every part of the work. */
  static async load(get, kernels, step = () => {}) {
    const files = new Map(NEEDED.map((name) => [name, Promise.resolve(get(name))])); // all at the same time
    for (const file of files.values()) file.catch(() => {}); // it is waited for below
    const open = async (name, read) => {
      const bytes = await files.get(name);
      try {
        const result = await read(await unzip(bytes));
        step();
        return result;
      } catch (error) {
        throw new Error(`${name} cannot be used (${bytes.byteLength} bytes): ${error.message} Was it cut on its way, or is it of another version?`, { cause: error });
      }
    };
    let hasModel = false;
    files.get('model.bin').then(() => (hasModel = true), () => {});
    // The model takes the longest on its way from a server, and the processor has nothing to do meanwhile. So the kernels are
    // made ready, and the text part is opened as soon as it is here and gets some practice: its first sentences take it twenty
    // times as long as all others. When the model is here, too, nobody practises.
    const ready = findKernels(kernels, provided('kernels.wasm')), text = open('text.bin', loadText).then(async (text) => {
      for (const sentence of PRACTICE) {
        await breather();
        if (hasModel) break;
        text.split(sentence);
      }
      return text;
    });
    for (const early of [ready, text]) early.catch(() => {}); // it is waited for below
    const engine = await open('model.bin', (model) => loadEngine(model, ready));
    return new Core(engine, await open('voices.bin', openVoices), await text, get);
  }

  constructor(engine, voices, text, get) {
    Object.assign(this, { engine, get, language: new Language(text) });
    this.sampleRate = RATE;
    this.turn = queue(); // all speeches share this thread, and a server has other things to do, too
    this.recordings = new Map(); // voice -> its sounds
    this.manners = new Map(voices.names.map((name) => { // public name -> what the engine needs of the voice
      const { about, moods, sounds } = voices.about(name), id = voiceId(name), mixed = new Map();
      const mix = (mood) => {
        if (!mixed.has(mood)) mixed.set(mood, voices.mix(name, mood));
        return mixed.get(mood);
      };
      const known = { id, name: id, ...about, moods: moods.map((mood) => mood.replaceAll('_', '-')) };
      return [id, { id, name, moods, sounds, mix, about: known, recordings: () => this.recordings.get(id) }];
    }));
    this.voices = [...this.manners.values()].map(({ about }) => about);
  }

  /** The first sentences take ten times as long as the others, and so do the first numbers. In short steps, for whoever comes meanwhile. */
  *warmUp() {
    for (const text of ['Xin chào các bạn!', 'Hẹn 8h30 ngày 15/3/2025.', 'Giá 1.500.000đ, giảm 10%.', 'Cao 1m70, nặng 65kg.', 'Gọi 0912 345 678.', 'Bạn khoẻ không?']) {
      const speech = new Speech(this, { voice: this.voices[0].id }, text);
      speech.live.finish(text).next();
      speech.stop();
      yield;
    }
  }

  /** The recordings of a voice, once they are needed. If they cannot be had, the text is read without its sounds. */
  async loadSounds(id) {
    if (this.recordings.has(id)) return;
    try {
      this.recordings.set(id, readSounds(openFile(await unzip(await this.get(`sounds-${id}.bin`)))));
    } catch (error) { // the next text that wants them tries again
      if (error instanceof TypeError) throw error; // no network is to blame for this one, but we are
    }
  }
}

/**
 * One text on its way to become sound, inside the thread of the engine. For a text that is still being
 * written, `push` and `close` bring it, and `pace` tells how far the listener is.
 */
export class Speech {
  #texts = [];
  #closed = false;
  #stopped = false;
  #wake = null;
  #waited = 0; // milliseconds for text since the last piece of sound
  #left = () => 0; // seconds that the listener still has to hear
  onTaken = null; // is called when all text that was pushed is in the hands of the engine

  /**
   * `options` as `resolve` gives them; `text` is null if it will come by `push`. With `patient` nobody listens
   * yet, so the voice makes no pauses when the text is late.
   */
  constructor(core, { voice, patient = false, ...options }, text = null) {
    const manner = core.manners.get(voice);
    this.core = core;
    this.manner = manner;
    this.text = text === null ? null : cleaned(text);
    this.patient = patient;
    this.turn = new Turn(core.engine);
    const tagged = text === null || Boolean(options.mood) || hasTags(this.text);
    this.live = new LiveSpeech(this.turn, core.language, manner, { markdown: text === null, tagged, ...options });
  }

  /** Whether nobody wants more of it. */
  get stopped() {
    return this.#stopped;
  }

  push(text) {
    this.#texts.push(text);
    this.#wake?.();
  }

  close() {
    this.#closed = true;
    this.#wake?.();
  }

  /** `taken` samples have been handed over, and those will have been heard at the time `end`. */
  pace(taken, end) {
    this.#left = () => (this.live.made - taken) / RATE + Math.max(end - now(), 0);
  }

  /** Text that has come, null if there will be no more, undefined if there was none for so many seconds. */
  async #next(seconds) {
    if (!this.#texts.length && !this.#closed && seconds > 0) {
      const start = performance.now();
      let timer;
      await new Promise((resolve) => {
        this.#wake = resolve;
        if (seconds < Infinity) timer = setTimeout(resolve, 1000 * seconds);
      });
      clearTimeout(timer);
      this.#wake = null;
      await this.core.turn();
      this.#waited += performance.now() - start;
    }
    if (this.#stopped) return new Promise(() => {}); // nobody waits for the sound any more
    if (!this.#texts.length) return this.#closed ? null : undefined;
    const text = this.#texts.join('');
    this.#texts = [];
    this.onTaken?.();
    if (this.live.wantsSounds(text)) await this.core.loadSounds(this.manner.id);
    return this.#stopped ? new Promise(() => {}) : text;
  }

  async *#sound() {
    const { live } = this;
    if (this.text === null && this.patient) {
      let text = '';
      for (let more; (more = await this.#next(Infinity)) !== null;) { // signs wait for what follows them: "nữa – học"
        text += more ?? '';
        let end = text.length;
        while (end && !isReadable(text[end - 1])) end--;
        yield* live.feed(text.slice(0, end));
        text = text.slice(end);
      }
      yield* live.finish(text);
    } else if (this.text === null) {
      this.pace(0, 0);
      yield* live.follow((seconds) => this.#next(seconds), () => live.made - this.#left() * RATE, now);
    } else {
      if (live.wantsSounds(this.text)) await this.core.loadSounds(this.manner.id);
      if (!this.#stopped) yield* live.finish(this.text);
    }
  }

  /** The sound, piece by piece: 32-bit floats with the `words` that begin in them and the milliseconds of `work`. */
  async *pieces() {
    try {
      let start = performance.now();
      for await (const chunk of this.#sound()) {
        yield Object.assign(chunk, { work: performance.now() - start - this.#waited });
        start = performance.now();
        this.#waited = 0;
      }
    } finally {
      this.stop();
    }
  }

  /** Forget everything at once. */
  stop() {
    this.#stopped = true;
    this.close();
    this.turn.end();
  }
}
