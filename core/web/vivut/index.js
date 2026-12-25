/**
 * ViVút: Vietnamese speech, made where this program runs: in a browser, in Node, Deno, Bun or a worker.
 *
 *     import { ViVut } from 'vivut';
 *     const tts = await ViVut.load();
 *     tts.play('Xin chào!');                                  // in a browser
 *     const audio = await tts.speak('Xin chào!');             // audio.samples, audio.toWav()
 *     for await (const chunk of tts.stream(answer)) { ... }   // the stream of a language model, as it is
 */
import { Audio } from './audio.js';
import { noOthers, resolve } from './options.js';
import { Texts } from './pieces.js';
import { Playing, unlock } from './player.js';
import { Remote } from './remote.js';
import { SoundStream } from './stream.js';

export { Audio };

const VERSION = '1.0.1'; // tools/version.mjs writes it
const heard = new WeakMap(); // output -> what was last played there

export class ViVut {
  #backend;
  #defaults;
  #playing = new Set(); // on all outputs
  #closed = false;

  /** Use `ViVut.load()`. */
  constructor(backend, defaults) {
    this.#backend = backend;
    this.#defaults = defaults;
  }

  /**
   * Load the voice. `voice` is for all that is said without one, `baseUrl` the folder of the data files if
   * they are not next to this module, `worker` whether the work is done in a Worker (in browsers it is).
   */
  static async load({ voice, worker, baseUrl, onProgress, kernels, patience, ...rest } = {}) {
    unlock();
    noOthers(rest, 'voice, baseUrl, worker and onProgress, as in { voice: "adam" }');
    const setup = { baseUrl, onProgress, kernels, patience }, inPage = typeof document !== 'undefined' && typeof Worker === 'function';
    let backend = null;
    if (worker ?? inPage) {
      try {
        backend = await Remote.load({ ...setup, version: VERSION });
      } catch (error) { // rather in the thread of the page than not at all
        if (worker || error.code !== 'NO_WORKER') throw error;
        setup.files = error.files; // they are here already
      }
    }
    backend ??= await (await import('./local.js')).Local.load(setup);
    try {
      resolve(backend.voices, { voice });
    } catch (error) {
      backend.end();
      throw error;
    }
    return new ViVut(backend, { voice });
  }

  /** All who can speak: `{ id, name, gender, region, moods }`. */
  get voices() {
    return this.#backend.voices.map((voice) => ({ ...voice, moods: [...voice.moods] }));
  }

  /** What does the work here: "relaxed-simd" (the fastest), "simd" or "javascript". Good to know in a report. */
  get engine() {
    return { relaxed: 'relaxed-simd', simd: 'simd', plain: 'javascript' }[this.#backend.kernels];
  }

  /** Samples per second of all sound. */
  get sampleRate() {
    return this.#backend.sampleRate;
  }

  #open(text, { signal, ...options }, left) {
    if (this.#closed) throw new Error('This ViVut was closed. ViVut.load() gives you another one.');
    if (signal && typeof signal.addEventListener !== 'function') throw new TypeError('signal must be an AbortSignal, such as controller.signal.');
    const texts = typeof text === 'string' ? null : new Texts(text);
    const wanted = resolve(this.#backend.voices, { ...this.#defaults, ...options });
    return new SoundStream(this.#backend.open(wanted, texts ? null : text), texts, this.sampleRate, { signal, left });
  }

  /** The whole text as one sound. */
  async speak(text, options = {}) {
    const chunks = [], words = [];
    let length = 0;
    for await (const chunk of this.#open(text, { ...options, patient: true })) { // the sound does not depend on when the text comes
      chunks.push(chunk);
      length += chunk.length;
      for (const word of chunk.words) words.push(word);
    }
    const samples = new Float32Array(length);
    chunks.reduce((at, chunk) => (samples.set(chunk, at), at + chunk.length), 0);
    return new Audio(samples, this.sampleRate, words);
  }

  /**
   * The sound piece by piece, the first after some milliseconds: 32-bit floats, each piece with the `words`
   * that begin in it. The text may still be in the making.
   */
  stream(text, options = {}) {
    return this.#open(text, options);
  }

  /**
   * Say it, in a browser. `destination` is an AudioNode if the sound should not go straight to the loudspeaker;
   * `onChunk` gets every piece of the sound before it is heard, for pictures of it or to keep it. Whatever is
   * still being heard on the same output ends, so that there are never two voices at once.
   */
  play(text, { destination, onChunk, ...options } = {}) {
    const playing = new Playing((left) => this.#open(text, options, left), { destination, onChunk, signal: options.signal });
    const output = destination?.context ? destination : this;
    heard.get(output)?.stop();
    heard.set(output, playing);
    for (const old of this.#playing) if (old.ended) this.#playing.delete(old);
    this.#playing.add(playing);
    return playing;
  }

  /** Be silent and free the memory. Nothing can be said after that. */
  close() {
    this.#closed = true;
    for (const playing of this.#playing) playing.stop();
    this.#playing.clear();
    this.#backend.end();
  }
}

let language = null;

/** A text as it is read: numbers, dates, units and abbreviations in words. */
export async function normalize(text) {
  if (typeof text !== 'string') throw new TypeError(`normalize needs a string, not ${text === null ? 'null' : typeof text}.`);
  const { loadLanguage } = await import('./language.js');
  language ??= loadLanguage().catch((error) => {
    language = null;
    throw error;
  });
  return (await language).normalize(text);
}
