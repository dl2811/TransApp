/** The engine in the thread of the program: for servers, and for pages that want no Worker. */
import { breather } from './clock.js';
import { Core, Speech } from './core.js';
import { addresses, loader, provided } from './files.js';

export class Local {
  static async load({ baseUrl, onProgress, kernels, files = {} }) {
    const get = loader(addresses(baseUrl), onProgress), core = await Core.load((name) => files[name] ?? get(name), kernels);
    // Not in small workers, which are paid by the millisecond, and not in a page, which would stand still.
    if (!provided('model.bin') && !globalThis.document) for (const _ of core.warmUp()) await breather();
    return new Local(core);
  }

  constructor(core) {
    this.core = core;
    this.voices = core.voices;
    this.sampleRate = core.sampleRate;
    this.kernels = core.engine.kind;
  }

  /** One speech: `next()` gives a chunk, or null at the end. Text comes by `push` and `close` if `text` is null. */
  open(options, text) {
    const { core } = this, speech = new Speech(core, options, text), pieces = speech.pieces();
    return {
      set onTaken(f) { speech.onTaken = f; },
      push: (more) => speech.push(more),
      close: () => speech.close(),
      pace: (taken, end) => speech.pace(taken, end),
      stop: () => speech.stop(),
      next: async () => {
        await core.turn();
        if (!this.core) throw new Error('ViVut was closed.');
        return speech.stopped ? null : (await pieces.next()).value ?? null; // somebody may have hung up while it waited
      },
    };
  }

  end() {
    this.core = null;
  }
}
