/**
 * The package for Cloudflare Workers, which may neither read files nor compile WebAssembly while they run:
 * the data and the kernels become parts of the program. `import { ViVut } from 'vivut'` finds this module
 * there by itself.
 */
import adam from './sounds-adam.bin';
import ducTri from './sounds-duc-tri.bin';
import kimThanh from './sounds-kim-thanh.bin';
import maiAnh from './sounds-mai-anh.bin';
import kernels from './kernels.wasm';
import model from './model.bin';
import text from './text.bin';
import voices from './voices.bin';
import { provide } from './files.js';

provide({
  'model.bin': model, 'voices.bin': voices, 'text.bin': text, 'kernels.wasm': kernels,
  'sounds-adam.bin': adam, 'sounds-duc-tri.bin': ducTri, 'sounds-kim-thanh.bin': kimThanh, 'sounds-mai-anh.bin': maiAnh,
});

export { Audio, normalize, ViVut } from './index.js';
