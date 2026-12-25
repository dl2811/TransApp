/** The engine in a Worker, seen from the page. If the Worker dies, it is started again. */
import { addresses, folderOf, loader, NEEDED } from './files.js';

const VERSION = '1.0.1'; // tools/version.mjs writes it
const PATIENCE = 8000; // milliseconds without an answer after which a Worker counts as dead: it answers within 0.1 s
const SILENT = 'The Worker of ViVut does not answer. Try again, that starts a new one.';

const near = (url) => new URL(url).origin === globalThis.location?.origin;

/**
 * Browsers only start Workers from the server of the page, but such a one may load modules from elsewhere, for
 * example from a CDN. It is no module itself, because Chrome does not start those in a file that somebody has
 * opened with a double click.
 */
function startFrom(address) {
  if (near(address)) return new Worker(address, { type: 'module' });
  const code = `import(${JSON.stringify(address)}).catch((error) => setTimeout(() => { throw error; }));`;
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), worker = new Worker(url);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return worker;
}

/** Ways to start the Worker, the best one first. `folder` is where the package is, if the caller says so. */
const ways = (folder) => [...(folder ? [() => startFrom(`${folder}worker.js`)] : []), () => {
  const here = import.meta.url;
  if (here?.startsWith('http') && !near(here)) return startFrom(new URL('worker.js', here).href);
  return new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); // bundlers know just this form
}];

/**
 * Calls `late` when nothing has been heard for so long, and `ask` after half of the time. A computer that is
 * short of time, or that gives a hidden page none, says nothing about the Worker: then this clock stands still.
 */
function watch(patience, late, ask = () => {}) {
  const every = patience / 8;
  let silent = 0, last = performance.now();
  const timer = setInterval(() => {
    const time = performance.now(), busy = time - last > 2 * every || globalThis.document?.hidden;
    last = time;
    if (busy) return;
    if (++silent === 4) ask();
    if (silent >= 8) late();
  }, every);
  return { heard: () => (silent = 0), stop: () => clearInterval(timer) };
}

/**
 * A Worker that has said hello, or an error that tells why there is none. `data` is a promise of all that it
 * needs: that is far more than its code, so when it is here, the Worker has to be there soon.
 */
async function startWorker(folder, data, patience) {
  let reason;
  for (const way of ways(folder)) {
    let worker, clock, over = false;
    try {
      worker = way();
      await new Promise((resolve, reject) => {
        // Where a site has a worker.js of its own, that one may have started. It will not say hello.
        worker.onmessage = ({ data: message }) => {
          if (message?.type !== 'hello') return;
          if (message.version === VERSION) resolve();
          else reject(otherVersion('worker.js', message.version));
        };
        worker.onerror = (event) => {
          event.preventDefault?.();
          reject(new Error(event.message || 'its file could not be loaded'));
        };
        data.then(() => over || (clock = watch(patience, () => reject(new Error('it does not answer')))), reject);
      });
      worker.onmessage = worker.onerror = null;
      return worker;
    } catch (error) {
      worker?.terminate();
      if (error.code === 'VERSION') throw error;
      reason = error;
    } finally {
      over = true;
      clock?.stop();
    }
  }
  const hint = typeof Worker === 'function' ? 'Does the policy of the page allow it (worker-src)?' : 'There are none here: leave out { worker: true }.';
  throw Object.assign(new Error(`ViVut could not start its Worker: ${reason.message}. ${hint}`, { cause: reason }), { code: 'NO_WORKER' });
}

/** Browsers and servers in between keep files, and not all for the same time. */
const otherVersion = (file, version) => Object.assign(new Error(`${file} belongs to version ${version} of ViVut and remote.js to ${VERSION}. A cache ` +
  'has mixed them: load the page again without its cache, and give every version an address of its own, such as /vivut/1.0.0/ or vivut@1.0.0.'), { code: 'VERSION' });

function errorOf({ name, message }) {
  const kinds = { TypeError, RangeError };
  return Object.assign(new (kinds[name] ?? Error)(message), { name });
}

export class Remote {
  #worker = null;
  #ready = null; // a promise
  #listeners = new Map(); // id -> what to do with a message for it
  #last = 0; // id
  #clock = null; // see #guard
  #fail = null; // while the Worker gets ready: what to do with an error
  #setup;

  static async load({ baseUrl, onProgress, kernels, patience = PATIENCE, version }) {
    if (version !== VERSION) throw otherVersion('index.js', version);
    const remote = new Remote({ folder: folderOf(baseUrl), urls: addresses(baseUrl), kernels, onProgress, patience });
    await remote.#start();
    remote.#setup.onProgress = null; // a Worker that takes the place of this one is nobody's progress
    return remote;
  }

  constructor(setup) {
    this.#setup = setup;
  }

  /** Start the Worker, or give the promise of the one that is starting. */
  #start() {
    this.#ready ??= this.#load().catch((error) => {
      this.#ready = null;
      throw error;
    });
    return this.#ready;
  }

  async #load() {
    const { folder, urls, kernels, onProgress, patience } = this.#setup, get = loader(urls, onProgress);
    // The data comes while the Worker is still starting: that saves a phone several trips to the server.
    const files = NEEDED.map(async (name) => [name, await get(name)]), data = Promise.all(files);
    data.catch(() => {}); // it is waited for below
    let worker;
    try {
      worker = await startWorker(folder, data, patience);
    } catch (error) {
      if (error.code === 'NO_WORKER') error.files = Object.fromEntries(await data); // if there is no data, that is the error to tell
      throw error;
    }
    this.#worker = worker;
    let clock = null, over = false;
    try {
      await new Promise((resolve, reject) => {
        this.#fail = reject;
        worker.onmessage = ({ data: message }) => {
          if (message.type === 'step') clock?.heard();
          else if (message.type === 'failed') this.#bury(worker, errorOf(message.error));
          else if (message.type === 'ready') {
            Object.assign(this, { voices: message.voices, sampleRate: message.sampleRate, kernels: message.kernels });
            resolve();
          } else {
            this.#clock?.heard();
            this.#listeners.get(message.id)?.(message);
          }
        };
        worker.onerror = (event) => {
          event.preventDefault?.();
          this.#bury(worker, new Error(`The Worker of ViVut stopped: ${event.message || 'the browser did not say why'}. Try again, that starts a new one.`));
        };
        worker.postMessage({ type: 'load', urls, kernels });
        // Every file goes on as soon as it is here: with the small ones the Worker has something to do while the large one is on its way.
        for (const file of files) file.then(([name, bytes]) => worker.postMessage({ type: 'file', name, bytes }, [bytes.buffer]), () => {});
        // Once it has all of them, it reports every part of the work. That it answers would be no proof: it may wait for something that never comes.
        data.then(() => over || (clock = watch(patience, () => this.#bury(worker, new Error(SILENT)))), (error) => this.#bury(worker, error));
      });
    } finally {
      over = true;
      clock?.stop();
      this.#fail = null;
    }
  }

  /** Everybody who waits for this Worker hears that it is dead; the next request starts another one. */
  #bury(worker, error) {
    worker.terminate();
    if (worker !== this.#worker) return;
    this.#worker = this.#ready = null;
    const listeners = [...this.#listeners.values()];
    this.#listeners.clear();
    this.#rest();
    this.#fail?.(error);
    for (const listener of listeners) listener({ type: 'error', error });
  }

  /** While somebody waits for sound, a Worker that is silent is asked whether it is still there. */
  #guard() {
    this.#clock ??= watch(this.#setup.patience, () => this.#bury(this.#worker, new Error(SILENT)), () => this.#worker?.postMessage({ type: 'ping' }));
  }

  #rest() {
    this.#clock?.stop();
    this.#clock = null;
  }

  #listen(listener) {
    const id = ++this.#last;
    this.#listeners.set(id, listener);
    this.#guard();
    return id;
  }

  #forget(id) {
    this.#listeners.delete(id);
    if (!this.#listeners.size) this.#rest();
  }

  /** One speech, as in local.js. */
  open(options, text) {
    const arrived = [];
    let wake = null, over = false, id = 0;
    const waiting = []; // messages for a Worker that is not there yet
    const send = (message) => (id ? this.#worker?.postMessage({ ...message, id }) : waiting.push(message));
    const finish = () => {
      if (id) this.#forget(id);
      over = true;
    };
    const hear = (message) => {
      if (message.type === 'taken') speech.onTaken?.();
      else {
        arrived.push(message);
        wake?.();
      }
    };
    this.#start().then(() => {
      if (over) return;
      id = this.#listen(hear);
      send({ type: 'open', options, text });
      for (const message of waiting.splice(0)) send(message);
    }).catch((error) => hear({ type: 'error', error })); // whatever went wrong, whoever waits for sound has to know
    const speech = {
      onTaken: null, // is called when the engine has taken the text that was pushed
      push: (more) => send({ type: 'push', text: more }),
      close: () => send({ type: 'close' }),
      pace: (taken, end) => over || send({ type: 'pace', taken, end }),
      stop: () => {
        if (!over) send({ type: 'stop' });
        finish();
        wake?.();
      },
      next: async () => {
        while (!arrived.length && !over) await new Promise((resolve) => (wake = resolve));
        const message = arrived.shift();
        if (message?.type === 'chunk') return Object.assign(message.samples, { words: message.words, work: message.work });
        finish();
        if (message?.type === 'error') throw message.error instanceof Error ? message.error : errorOf(message.error);
        return null;
      },
    };
    return speech;
  }

  end() {
    if (this.#worker) this.#bury(this.#worker, new Error('ViVut was closed.'));
  }
}
