/** Where the data files are and how they get here: from the network, or from the disk of a server. */
import { SIZES } from './sizes.js';

// One by one, because the tools that build web sites look for exactly this form to take the files along.
const PLACES = {
  'model.bin': () => new URL('./model.bin', import.meta.url),
  'voices.bin': () => new URL('./voices.bin', import.meta.url),
  'text.bin': () => new URL('./text.bin', import.meta.url),
  'sounds-mai-anh.bin': () => new URL('./sounds-mai-anh.bin', import.meta.url),
  'sounds-duc-tri.bin': () => new URL('./sounds-duc-tri.bin', import.meta.url),
  'sounds-kim-thanh.bin': () => new URL('./sounds-kim-thanh.bin', import.meta.url),
  'sounds-adam.bin': () => new URL('./sounds-adam.bin', import.meta.url),
};
export const NEEDED = ['model.bin', 'voices.bin', 'text.bin']; // before the first word
const ELSEWHERE = 'The data files of ViVut are not next to its code. A bundler has probably put the code into another file: keep vivut out of ' +
  'the bundle (external), or say where its folder src is, with ViVut.load({ baseUrl }).';

/**
 * The folder of the data files if it is not that of this module: what the caller says, or, while a site is
 * developed with a Vite before version 8, the package itself. That one moves the code of packages, but not
 * their other files.
 */
export function folderOf(baseUrl) {
  const here = import.meta.url;
  if (!baseUrl) {
    if (!here && !own.size) throw new Error(ELSEWHERE);
    return here?.includes('/.vite/deps') ? new URL('../../vivut/src/', here).href : null;
  }
  const folder = String(baseUrl).replace(/[^/\\]$/, '$&/');
  if (globalThis.location || /^[a-z][a-z\d+.-]+:/i.test(folder)) return new URL(folder, globalThis.location?.href).href;
  // On a server it may be a folder of this machine, also one like C:\voices.
  const slashes = (path) => path.replaceAll('\\', '/'), path = slashes(folder), whole = /^([a-z]:)?\//i.test(path) ? path : `${slashes(process.cwd())}/${path}`;
  return new URL(`file:///${whole.replace(/^\//, '').replace(/[%#?]/g, encodeURIComponent)}`).href;
}

const own = new Map(); // files that are part of the program, see workerd.js

export function provide(files) {
  for (const [name, bytes] of Object.entries(files)) own.set(name, bytes);
}

export const provided = (name) => own.get(name);

/** The addresses of all data files. */
export function addresses(baseUrl) {
  const folder = folderOf(baseUrl);
  if (!folder && own.size) return {};
  return Object.fromEntries(Object.entries(PLACES).map(([name, place]) => [name, folder ? folder + name : place().href]));
}

/** A module of Node, Deno and Bun. That it is no plain `import` keeps it out of web sites. */
export const onServer = (name) => import(/* @vite-ignore */ /* webpackIgnore: true */ name);

async function bytesOf(url, onBytes) {
  if (url.startsWith('file:')) {
    const { readFile } = await onServer('node:fs/promises');
    const bytes = await readFile(new URL(url)).catch((error) => {
      throw new Error(`${url} could not be read. ${error.code === 'ENOENT' ? ELSEWHERE : error.message}`, { cause: error });
    });
    onBytes?.(bytes.length);
    return bytes;
  }
  if (!/^\w+:/.test(url) && !globalThis.location) { // webpack gives addresses for a page also to the code of a server
    throw new Error(`${url} is no file of this server: a bundler has taken ViVut apart. Keep it out of the bundle, in Next.js with serverExternalPackages: ['vivut'].`);
  }
  let answer;
  try {
    answer = await fetch(url);
  } catch (error) {
    throw new Error(`${url} could not be loaded: ${error.message}. Is the network there, and does the server allow this page to use it (CORS)?`, { cause: error });
  }
  if (!answer.ok) throw new Error(`${url} could not be loaded: ${answer.status} ${answer.statusText}. If the data files are elsewhere, say so with { baseUrl }.`);
  if (!answer.body?.getReader) {
    const bytes = new Uint8Array(await answer.arrayBuffer());
    onBytes?.(bytes.length);
    return bytes;
  }
  const chunks = [], reader = answer.body.getReader(), broken = (error) => {
    throw new Error(`${url} broke off after ${chunks.reduce((n, c) => n + c.length, 0)} bytes: ${error.message}. Is the network there?`, { cause: error });
  };
  for (let next; !(next = await reader.read().catch(broken)).done;) {
    chunks.push(next.value);
    onBytes?.(next.value.length);
  }
  const bytes = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  chunks.reduce((at, c) => (bytes.set(c, at), at + c.length), 0);
  return bytes;
}

/**
 * A function that gives the bytes of a data file by its name. `onProgress({ loaded, total })` hears about
 * the files that are needed before the first word, in bytes. `total` comes from a list, because a server
 * that compresses does not tell it.
 */
export function loader(urls, onProgress) {
  const total = NEEDED.reduce((n, name) => n + SIZES[name], 0);
  let loaded = 0;
  const count = (n) => {
    loaded = Math.min(loaded + n, total); // or more, if the browser has unpacked them
    onProgress({ loaded, total });
  };
  return (name) => (!urls[name] && own.has(name) ? own.get(name) : bytesOf(urls[name], onProgress && NEEDED.includes(name) ? count : undefined));
}
