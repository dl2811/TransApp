/** Seconds on a clock that is the same in a page and its workers. */
export const now = () => (performance.timeOrigin + performance.now()) / 1000;

/**
 * For many who work in the same thread: a function that gives a promise of the moment in which the caller may
 * go on. They go on one by one, and everything else has its turn between any two of them.
 */
export function queue() {
  const waiting = [];
  let running = false;
  const run = async () => {
    for (running = true; waiting.length; waiting.shift()()) await breather();
    running = false;
  };
  return () => new Promise((resolve) => {
    waiting.push(resolve);
    if (!running) run();
  });
}

let channel = null;

/** Lets everything else have its turn, such as messages, timers and other requests. */
export function breather() {
  return new Promise((resolve) => {
    if (typeof setImmediate === 'function') setImmediate(resolve);
    else if (typeof MessageChannel !== 'function' || typeof navigator === 'undefined') setTimeout(resolve);
    else { // browsers make timers wait for 4 ms, and messages not
      if (!channel) {
        const { port1, port2 } = new MessageChannel();
        channel = { waiting: [], port: port2 };
        port1.onmessage = () => channel.waiting.shift()();
      }
      channel.waiting.push(resolve);
      channel.port.postMessage(0);
    }
  });
}
