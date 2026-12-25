/** The sound of one text, piece by piece, while the text may still be coming. */
import { breather, now } from './clock.js';

const MOST = 10000; // characters that may wait to be spoken: enough to read every usual answer at once, and no endless one

export class SoundStream {
  #speech;
  #texts;
  #rate;
  #signal;
  #left;
  #taken = 0; // samples that have been handed over
  #end = 0; // when they will have been heard, if they are played at once
  #ended = false;
  #error = null; // { error } of the text
  #last = Promise.resolve();
  #cancel = () => {};
  #waiting = 0; // characters that the engine has not taken yet
  #more = () => {};

  /**
   * `speech` comes from a backend, `texts` (or null) from pieces.js. `left` tells how many seconds the
   * listener still has to hear; without it every chunk counts as heard from the moment on in which it is
   * asked for.
   */
  constructor(speech, texts, rate, { signal, left } = {}) {
    this.#speech = speech;
    this.#texts = texts;
    this.#rate = rate;
    this.#left = left;
    this.#signal = signal;
    this.stop = () => {
      if (this.#ended) return;
      this.#ended = true;
      signal?.removeEventListener('abort', this.stop);
      speech.stop();
      texts?.stop();
      this.#cancel();
      this.#more();
    };
    if (signal?.aborted) this.stop(); // before anything is asked of the source
    else {
      signal?.addEventListener('abort', this.stop);
      speech.onTaken = () => {
        this.#waiting = 0;
        this.#more();
      };
      if (texts) this.#read();
    }
  }

  async #read() {
    let n = 0;
    try {
      for await (const text of this.#texts) {
        if (this.#ended) return;
        this.#speech.push(text);
        this.#waiting += text.length;
        if (++n % 16 === 0) await breather(); // a list has no end of its own to its turn
        while (this.#waiting > MOST && !this.#ended) await new Promise((resolve) => (this.#more = resolve));
      }
    } catch (error) {
      this.#error = { error }; // the caller gets it after what could be read
    }
    if (!this.#ended) this.#speech.close();
  }

  [Symbol.asyncIterator]() {
    return this;
  }

  next() {
    this.#last = this.#last.then(() => this.#next(), () => this.#next()); // one after the other
    return this.#last;
  }

  async #next() {
    if (!this.#ended) {
      this.pace();
      try {
        const value = await new Promise((resolve, reject) => {
          this.#cancel = () => resolve(null);
          this.#speech.next().then(resolve, reject);
        });
        if (value && !this.#ended) {
          this.#taken += value.length;
          this.#end = Math.max(this.#end, now()) + value.length / this.#rate;
          this.pace();
          return { value, done: false };
        }
      } catch (error) {
        this.stop();
        throw error;
      }
      if (!this.#ended) {
        this.stop();
        if (this.#error) throw this.#error.error;
        return { value: undefined, done: true };
      }
    }
    if (this.#signal?.aborted) throw this.#signal.reason ?? new DOMException('The speech was ended.', 'AbortError'); // no reason before Chrome 98
    return { value: undefined, done: true };
  }

  /** Tell the engine how far the listener is. */
  pace() {
    this.#speech.pace(this.#taken, this.#left ? now() + this.#left() : this.#end);
  }

  async return(value) {
    this.stop();
    return { value, done: true };
  }
}
