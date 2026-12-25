/** Plays a stream of sound in a browser, without a gap and without a server that needs special headers. */
const RATE = 24000, LEAD = 0.03, FADE = 0.012; // seconds before the first sample, and in which `stop` fades out
const AHEAD = 10; // seconds of sound that are planned at most: nobody may hear the end of a long text
const REST = 10000; // milliseconds without a voice after which the sound card may rest
const TOUCHES = ['pointerup', 'touchend', 'keydown'];
const EARLY = Symbol.for('vivut.context'); // see global.js
let shared = null; // one AudioContext for the whole page: browsers allow only a few
let users = 0, resting = 0; // who speaks there now, and the timer that switches it off

function contextOfPage() {
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Context) throw new Error('play() needs a browser. Elsewhere use speak() or stream() and play the samples yourself.');
  if (!shared || shared.state === 'closed') {
    try {
      shared = globalThis[EARLY] ?? new Context({ sampleRate: RATE, latencyHint: 'interactive' });
      delete globalThis[EARLY];
    } catch { // it only knows the rate of the sound card
      shared = new Context();
    }
  }
  return shared;
}

/** One more (1) or one less (-1) speaks in the context of the page. An idle one takes 2% of a processor for ever. */
function use(change) {
  users += change;
  clearTimeout(resting);
  if (!users) resting = setTimeout(() => shared.suspend().catch(() => {}), REST);
}

/**
 * Browsers start sound only while a touch or a key counts, and Safari is the strictest: who waits for an answer
 * before he calls `play` is too late. So the first touch after `load` starts the context, which then rests again.
 */
export function unlock() {
  if (shared || !globalThis.document || !(globalThis.AudioContext ?? globalThis.webkitAudioContext)) return;
  const done = () => {
    if (shared.state === 'running') for (const name of TOUCHES) document.removeEventListener(name, start, true);
  };
  const start = () => {
    use(1);
    contextOfPage().resume().then(done, () => {}).finally(() => use(-1));
  };
  if (navigator.userActivation?.isActive || globalThis[EARLY]) start();
  for (const name of TOUCHES) document.addEventListener(name, start, true);
}

const divisor = (a, b) => (b ? divisor(b, a % b) : a);

/** Sound of 24 kHz at another rate, piece by piece without a seam (a windowed sinc). */
export class Resampler {
  static half = 16; // samples on both sides that one is made of
  #past = new Float32Array(2 * Resampler.half);
  #at = 2 * Resampler.half; // the place of the next sample, counted from the begin of the past

  constructor(rate) {
    const { half } = Resampler, cut = Math.min(1, rate / RATE) * 0.95; // of the smaller of both ranges
    this.step = RATE / rate;
    // Between two samples there are only so many places: 2 for 48 kHz, 147 for 44.1. For odd rates the nearest of many will do.
    this.places = Math.min(rate / divisor(rate, RATE), 4096);
    this.weights = Float32Array.from({ length: this.places * 2 * half }, (_, i) => {
      const t = Math.floor(i / (2 * half)) / this.places + half - 1 - (i % (2 * half)), a = Math.PI * cut * t;
      return cut * (Math.abs(a) < 1e-8 ? 1 : Math.sin(a) / a) * (0.5 + 0.5 * Math.cos((Math.PI * t) / half));
    });
  }

  push(samples) {
    const { half } = Resampler, x = new Float32Array(this.#past.length + samples.length), { step, places, weights } = this;
    x.set(this.#past);
    x.set(samples, this.#past.length);
    const end = x.length - half - 1e-6, out = new Float32Array(Math.max(0, Math.ceil((end - this.#at) / step)));
    let n = 0;
    for (; this.#at < end; n++, this.#at += step) {
      const place = Math.round(this.#at * places), whole = Math.floor(place / places), from = whole - half + 1, row = (place - whole * places) * 2 * half;
      let sum = 0;
      for (let i = 0; i < 2 * half; i++) sum += x[from + i] * weights[row + i];
      out[n] = sum;
    }
    this.#past = x.slice(x.length - 2 * half);
    this.#at -= x.length - 2 * half;
    return out.subarray(0, n);
  }
}

/** One text that is being heard. */
export class Playing {
  static patience = 10000; // milliseconds after a touch in which sound has to begin: a headset may take some seconds to wake up
  /** The words so far, `{ text, start, end }`, in seconds of `currentTime`. */
  words = [];
  #context = null;
  #gain = null;
  #begin = 0; // the time of the context at which the sound began, moved on when the sound had to wait
  #made = 0; // seconds that are planned
  #nodes = new Set();
  #stream = null;
  #over = false;
  #heard = 0; // seconds, once it is over
  #settle;
  #started;
  #look = () => {};
  #goOn = () => {};
  #onChunk;
  #signal;
  #inPage = false; // whether it is one of `users`
  #abort = () => {
    this.#silence();
    this.#end({ error: this.#signal.reason ?? new DOMException('The speech was ended.', 'AbortError') });
  };

  /** `open(left)` gives the stream; `left` tells it how many seconds are still to be heard. */
  constructor(open, { destination, onChunk, signal } = {}) {
    this.#onChunk = onChunk;
    this.#signal = signal;
    this.started = new Promise((resolve) => (this.#started = resolve));
    this.finished = new Promise((resolve, reject) => (this.#settle = { resolve, reject }));
    try {
      if (destination && !destination.context) throw new TypeError('destination must be an AudioNode, such as context.destination.');
      this.#context = destination?.context ?? contextOfPage();
      if (this.#context.state === 'closed') throw new Error('The AudioContext of this destination is closed.');
      if (!destination) {
        this.#inPage = true;
        use(1);
      }
      this.#gain = this.#context.createGain();
      this.#gain.connect(destination ?? this.#context.destination);
      this.#stream = open(() => this.#made - this.currentTime);
    } catch (error) { // all errors arrive at the same place
      this.#end({ error });
      return;
    }
    signal?.addEventListener('abort', this.#abort); // also when all the sound is made and only has to be heard
    this.#wakeUp();
    this.#play();
  }

  /**
   * Sound needs a touch or a key first, on phones above all, and sometimes another one after a call. Without
   * one it waits for the next. The context may also have been switched off because nobody spoke.
   */
  #wakeUp() {
    const context = this.#context;
    let ran = false, timer = 0;
    // Nothing can keep a context from running after a touch but that there is nothing to play sound with: in Firefox its
    // clock stands still then, and nobody would ever hear why. During a call it waits, and in a hidden page.
    const giveUp = () => {
      timer = 0;
      if (ran || this.#over) return;
      if (context.state !== 'suspended' || document.hidden) timer = setTimeout(giveUp, Playing.patience);
      else {
        this.#stream.stop();
        const error = new Error('The browser cannot play any sound. Is a loudspeaker or a headset connected?');
        this.#end({ error: Object.assign(error, { code: 'NO_SOUND' }) });
      }
    };
    const resume = () => {
      context.resume().catch(() => {});
      if (!ran && globalThis.navigator?.userActivation?.isActive) timer ||= setTimeout(giveUp, Playing.patience);
    };
    this.#look = (event) => {
      if (context.state === 'closed' && !this.#over) { // nothing more will be heard, as after stop()
        this.#stream.stop();
        this.#end();
        return;
      }
      ran ||= context.state === 'running';
      if (ran || this.#over) clearTimeout(timer);
      if (ran && this.#begin) this.#started(true);
      // A page may suspend a context of its own to make a pause: then it is not for us to go on.
      const asleep = !this.#over && context.state !== 'running' && (!ran || context === shared || context.state === 'interrupted');
      for (const name of TOUCHES) globalThis.document?.[asleep ? 'addEventListener' : 'removeEventListener'](name, resume, true);
      if (asleep && event) resume(); // it has just fallen asleep: perhaps it may go on without a touch
      if (this.#over) context.removeEventListener('statechange', this.#look);
    };
    context.addEventListener('statechange', this.#look);
    this.#look();
    if (!ran) resume();
  }

  /** For index.js: whether nothing more will be heard. */
  get ended() {
    return this.#over;
  }

  /** Seconds that have been heard. */
  get currentTime() {
    if (this.#over) return this.#heard;
    return this.#begin ? Math.min(Math.max(this.#context.currentTime - this.#begin, 0), this.#made) : 0;
  }

  async #play() {
    const { sampleRate } = this.#context, resampler = sampleRate === RATE ? null : new Resampler(sampleRate), waiting = [];
    let last = null, failure = null;
    try {
      let hold = 0; // seconds of sound to have before it goes on
      const plan = (sound) => {
        const time = this.#context.currentTime;
        if (!this.#begin) {
          this.#begin = this.#frame(time + LEAD);
          this.#look();
        } else if (this.#begin + this.#made < time + 0.005) { // it came too late: go on from now
          this.#begin = this.#frame(time + LEAD) - this.#made;
        }
        const buffer = this.#context.createBuffer(1, sound.length, sampleRate), node = this.#context.createBufferSource();
        buffer.copyToChannel(sound, 0);
        node.buffer = buffer;
        node.connect(this.#gain);
        node.start(this.#begin + this.#made);
        node.onended = () => {
          this.#nodes.delete(node);
          node.disconnect();
          this.#goOn();
        };
        this.#nodes.add(node);
        this.#made += sound.length / sampleRate;
        last = node;
      };
      try {
        for await (const chunk of this.#stream) {
          if (this.#over) return;
          for (const word of chunk.words) this.words.push(word);
          this.#onChunk?.(chunk);
          // A device that is slower than the speech needs some of it in advance, and more every time that was not enough.
          const slow = chunk.work / 1000 > (0.6 * chunk.length) / RATE;
          if (slow && this.#begin && this.#begin + this.#made < this.#context.currentTime + 0.005) hold = Math.min(2 * hold + 0.5, 8);
          const sound = resampler ? resampler.push(chunk) : chunk;
          if (sound.length) waiting.push(sound);
          if (waiting.reduce((n, s) => n + s.length, 0) >= hold * sampleRate) {
            waiting.splice(0).forEach(plan);
            hold = 0;
          }
          while (!this.#over && this.#made - this.currentTime > AHEAD) await new Promise((resolve) => (this.#goOn = resolve));
        }
      } catch (error) { // what could still be said is heard before the error is told
        failure = { error };
        this.#stream.stop();
      }
      if (this.#over) return;
      if (resampler && this.#made) waiting.push(resampler.push(new Float32Array(Resampler.half)));
      waiting.splice(0).forEach(plan);
      if (last && this.#nodes.has(last)) await new Promise((resolve) => last.addEventListener('ended', resolve));
      this.#end(failure ?? { heard: true });
    } catch (error) {
      if (this.#over) return;
      this.#silence();
      this.#end({ error });
    }
  }

  /** A time at which a sample of the context begins. */
  #frame(time) {
    return Math.ceil(time * this.#context.sampleRate) / this.#context.sampleRate;
  }

  /** `how` is `{ error }`, or `{ heard: true }` if nobody has ended it before all was heard. */
  #end(how = { heard: false }) {
    if (this.#over) return;
    this.#heard = this.currentTime;
    this.#over = true;
    this.#signal?.removeEventListener?.('abort', this.#abort);
    this.#look();
    this.#goOn();
    this.#started(false); // if nothing was heard of it before
    if (this.#inPage) use(-1);
    // An error that nobody waits for is shown by the browser, unless it is only what the caller asked for.
    if (this.#signal?.aborted) this.finished.catch(() => {});
    if ('error' in how) this.#settle.reject(how.error);
    else this.#settle.resolve(how.heard);
  }

  #silence() {
    const time = this.#context.currentTime, { gain } = this.#gain;
    gain.setValueAtTime(1, time);
    gain.linearRampToValueAtTime(0, time + FADE); // without a click
    for (const node of this.#nodes) node.stop(time + FADE);
    this.#stream.stop();
  }

  /** Be quiet, at once. */
  stop() {
    if (this.#over) return;
    this.#silence();
    this.#end();
  }
}
