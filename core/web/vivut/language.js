/** The text part alone, for those who only want to know how a text is read. */
import { addresses, loader } from './files.js';
import { unzip } from './file.js';
import { loadText } from './text/text.js';

export async function loadLanguage(baseUrl) {
  return loadText(await unzip(await loader(addresses(baseUrl))('text.bin')));
}
