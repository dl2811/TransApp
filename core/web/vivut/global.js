/**
 * For pages without modules: <script src="https://cdn.jsdelivr.net/npm/vivut@1"></script> makes `ViVut.load()`
 * and `ViVut.normalize()` known to the scripts after it. The rest is loaded when it is needed, and from a CDN
 * always of exactly this version: `vivut@1` changes with every release, and browsers keep some of its files.
 */
(() => {
  const VERSION = '1.0.1'; // tools/version.mjs writes it
  const here = document.currentScript.src.replace(/\/vivut(?:@[^/]*(?=\/src\/|$)|$)/, `/vivut@${VERSION}`);
  const folder = /\.js(?:[?#]|$)/.test(here) ? new URL('.', here).href : `${here}/src/`;
  const all = () => import(`${folder}index.js`);
  // Safari starts sound only during a touch, and that may come before player.js does, which takes this context over.
  const wake = () => {
    try {
      const name = Symbol.for('vivut.context');
      (globalThis[name] ??= new AudioContext({ sampleRate: 24000, latencyHint: 'interactive' })).resume().catch(() => {});
    } catch { /* player.js tells why there is no sound */ }
  };
  globalThis.ViVut = {
    async load(options) {
      if (navigator.userActivation?.isActive) wake();
      for (const name of ['pointerup', 'touchend', 'keydown']) document.addEventListener(name, wake, { capture: true, once: true });
      return (await all()).ViVut.load(options);
    },
    normalize: async (text) => (await all()).normalize(text),
  };
})();
