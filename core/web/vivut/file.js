/** Files of tools/build_model.py: "TTSW", the length of a JSON header, the header, and its tensors. */

import { onServer } from './files.js';

/** The bytes of a file that may have been packed with gzip. */
export async function unzip(bytes) {
  bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes; // the server or the browser has done it
  if (typeof DecompressionStream !== 'function') return (await onServer('node:zlib')).gunzipSync(bytes);
  // By way of a Response and not of a Blob: that of jsdom, in which pages are tested, cannot be read as a stream.
  return new Uint8Array(await new Response(new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

const POWERS = Float64Array.from({ length: 32 }, (_, e) => 2 ** ((e || 1) - 25));

/** 16-bit floats -> 32-bit floats. */
function halves(words) {
  const out = new Float32Array(words.length);
  for (let i = 0; i < out.length; i++) {
    const w = words[i], e = (w >> 10) & 31, x = ((w & 1023) + (e ? 1024 : 0)) * POWERS[e];
    out[i] = w >> 15 ? -x : x;
  }
  return out;
}

/** Rows of whole numbers, each with a scale of its own, -> 32-bit floats. */
function scaled(steps, scale) {
  const out = new Float32Array(steps.length), size = steps.length / scale.length;
  for (let r = 0, i = 0; r < scale.length; r++) {
    for (const end = i + size; i < end; i++) out[i] = steps[i] * scale[r];
  }
  return out;
}

/** Pairs of 12-bit numbers in 3 bytes -> whole numbers. */
function twelves(bytes, n) {
  const out = new Int16Array(n + 1);
  for (let i = 0, at = 0; i < n; i += 2, at += 3) {
    out[i] = ((bytes[at] | (bytes[at + 1] << 8)) << 20) >> 20;
    out[i + 1] = ((bytes[at + 1] >> 4) | (bytes[at + 2] << 4)) << 20 >> 20;
  }
  return out.subarray(0, n);
}

const INDEX_STEP = [-1, -1, -1, -1, 2, 4, 6, 8];
const STEPS = [7];
while (STEPS.at(-1) < 32767) STEPS.push(Math.min(STEPS.at(-1) + Math.max(Math.floor(STEPS.at(-1) / 10), 1), 32767));

/** Sound of 4 bits per sample (IMA ADPCM) -> numbers from -1 to 1. */
function adpcm(bytes, n) {
  const out = new Float32Array(n);
  for (let i = 0, value = 0, index = 0; i < n; i++) {
    const code = (bytes[i >> 1] >> (4 * (i & 1))) & 15, change = ((2 * (code & 7) + 1) * STEPS[index]) >> 3;
    value = Math.max(-32768, Math.min(32767, code & 8 ? value - change : value + change));
    index = Math.max(0, Math.min(STEPS.length - 1, index + INDEX_STEP[code & 7]));
    out[i] = value / 32768;
  }
  return out;
}

/** `{ info, tensor(name), names }` of the bytes of a file. */
export function openFile(bytes) {
  const file = bytes instanceof ArrayBuffer ? bytes : new Uint8Array(bytes).buffer; // a copy begins at 0
  const text = new TextDecoder();
  const start = text.decode(new Uint8Array(file, 0, Math.min(file.byteLength, 4)));
  if (start !== 'TTSW') {
    throw new Error(start[0] === '<' ? 'Instead of a data file of ViVut there came a web page. Are the files where { baseUrl } says?'
      : 'This is not a data file of ViVut (tools/build_model.py makes them).');
  }
  const length = new Uint32Array(file, 4, 1)[0], info = JSON.parse(text.decode(new Uint8Array(file, 8, length)));
  const places = new Map();
  let at = 8 + length;
  for (const [name, kind, shape] of info.tensors) {
    const n = shape.reduce((a, b) => a * b, 1);
    places.set(name, { kind, shape, n, at });
    at += (({ f32: 4 * n, f16: 2 * n, i12: 2 * shape[0] + 3 * ((n + 1) >> 1), i8: 2 * shape[0] + n, adpcm: (n + 1) >> 1 })[kind] + 3) & -4;
  }
  if (at > file.byteLength) throw new Error('The file is not complete.');

  const read = ({ kind, n, at }) => {
    if (kind === 'f32') return new Float32Array(file, at, n);
    return kind === 'f16' ? halves(new Uint16Array(file, at, n)) : adpcm(new Uint8Array(file, at), n);
  };
  const whole = ({ kind, shape: [rows], n, at }) => {
    const steps = at + 2 * rows;
    return { steps: kind === 'i12' ? twelves(new Uint8Array(file, steps), n) : new Int8Array(file, steps, n), scale: halves(new Uint16Array(file, at, rows)) };
  };
  return {
    info,
    names: [...places.keys()],
    /** `data` are floats. Of rows that are stored as whole numbers there are also these `steps` and the `scale` of each row. */
    tensor(name) {
      const place = places.get(name);
      if (!place) throw new Error(`The file has no ${name}.`);
      if (!/^i\d/.test(place.kind)) return { shape: place.shape, data: read(place) };
      const { steps, scale } = whole(place);
      return { shape: place.shape, steps, scale, get data() { return scaled(steps, scale); } };
    },
  };
}

/**
 * The voices of voices.bin. `mix("vf_mai_anh", "vui")` is what the engine needs to speak like that: always
 * the normal voice, plus the difference of the mood to its reference.
 */
export function openVoices(bytes) {
  const { info: { voices }, tensor } = openFile(bytes);
  const { shape: [, size], data } = tensor('vectors'), { shape: [, many], data: colours } = tensor('colours');
  const row = (table, n, i) => table.subarray(i * n, (i + 1) * n);
  return {
    names: Object.keys(voices),
    /** `{ about: { name, gender, region }, moods, sounds }`, the last two with the names that tags have. */
    about: (name) => ({ about: voices[name].about, moods: Object.keys(voices[name].moods), sounds: voices[name].sounds ?? [] }),
    mix(name, mood = '', strength = 1) {
      const { row: own, moods, reference = own } = voices[name], vector = row(data, size, own).slice();
      const colour = new Float32Array(many);
      if (mood in moods) {
        const change = (table, n, out) => {
          const a = row(table, n, moods[mood]), b = row(table, n, reference);
          for (let i = 0; i < n; i++) out[i] += strength * (a[i] - b[i]);
        };
        change(data, size, vector);
        change(colours, many, colour);
      }
      return { vector, colour };
    },
  };
}
