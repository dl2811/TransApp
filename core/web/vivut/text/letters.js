/**
 * Patterns that know the letters of all alphabets, and are quick to build. A class such as \p{L} stands for hundreds of
 * ranges: around one of them a browser builds for up to 20 ms, on a phone several times as long. For the characters of
 * nearly every text a few ranges mean the same, so each pattern has two forms and takes the one for its text.
 *
 * Patterns may contain:
 * \p{L}, \p{M}, \p{N} and \p{Nd}, only inside of [...] and with the flag "u",
 * \ue000 for the characters of \w in Python, inside of [...], and \ue001 for a \b there,
 * \ue002 for the characters of \w in Rust, inside of [...], and \< and \> for the beginning and the end of a word there.
 */
// Latin letters, tone marks, punctuation, currencies, arrows, mathematical signs and the older pictures. Without "ſ", an "s" for the flag "i".
const RARE = /[^\x00-\u017e\u0180-\u024f\u0300-\u036f\u1e00-\u1eff\u2000-\u206f\u20a0-\u20bf\u2190-\u23ff\u2500-\u2775\u2794-\u2bff\ufe00-\ufe0f]/;
export const isCommon = (text) => !RARE.test(text);

const LATIN = '\xc0-\xd6\xd8-\xf6\xf8-\u024f\u1e00-\u1eff';
const COMMON = {
  python: `0-9A-Z_a-z\xaa\xb2\xb3\xb5\xb9\xba\xbc-\xbe${LATIN}`,
  rust: `0-9A-Z_a-z\xaa\xb5\xba${LATIN}\u0300-\u036f\u200c\u200d\u203f\u2040\u2054`,
  L: `A-Za-z\xaa\xb5\xba${LATIN}`, M: '\u0300-\u036f\ufe00-\ufe0f', N: '0-9\xb2\xb3\xb9\xbc-\xbe', Nd: '0-9',
};
const ALL = {
  python: '0-9A-Z_a-z\xaa\xb2\xb3\xb5\xb9\xba\xbc-\xbe\xc0-\xd6\xd8-\xf6\xf8-\u02c1\u02c6-\u02d1\u02e0-\u02e4\u02ec\u02ee'
    + '\u0370-\u0374\u0376-\u037d\u037f\u0386\u0388-\u03f5\u03f7-\u0481\u048a-\u0559\u0560-\u0588\u05d0-\u05f2\u0620-\u064a\u0660-\u0669'
    + '\u066e-\u1dbf\u1e00-\u1fbc\u1fbe\u1fc2-\u1fcc\u1fd0-\u1fdb\u1fe0-\u1fec\u1ff2-\u1ffc\u2070-\u2079\u207f-\u2089\u2090-\u209c'
    + '\u2102\u2107\u210a-\u2113\u2115\u2119-\u211d\u2124\u2126\u2128\u212a-\u2139\u213c-\u213f\u2145-\u2149\u214e\u2150-\u2189'
    + '\u2460-\u249b\u24ea-\u24ff\u2776-\u2793\u2c00-\u2dff\u3041-\ud7ff\uf900-\ufdff\uff10-\uff19\uff21-\uff3a\uff41-\uff5a\uff66-\uffdc',
  rust: '0-9A-Z_a-z\xaa\xb5\xba\xc0-\xd6\xd8-\xf6\xf8-\u02d1\u02e0-\u02ee\u0300-\u1fff\u200c\u200d\u203f\u2040\u2054'
    + '\u2071\u207f\u2090-\u209c\u20d0-\u20f0\u2102\u2107\u210a-\u2115\u2119-\u211d\u2124-\u2139\u2145-\u2188\u24b6-\u24e9'
    + '\u2c00-\u2dff\u3041-\ud7ff\uf900-\ufdff', // without signs like "²"
};

function build(source, flags, classes) {
  const { python, rust } = classes;
  source = source.replaceAll('\ue001', '(?:(?<=[\ue000])(?![\ue000])|(?<![\ue000])(?=[\ue000]))').replaceAll('\ue000', python)
    .replaceAll('\\<', '(?<![\ue002])').replaceAll('\\>', '(?![\ue002])').replaceAll('\ue002', rust);
  if (classes === COMMON && source.includes('\\p{')) for (const name of ['L', 'M', 'N', 'Nd']) source = source.replaceAll(`\\p{${name}}`, COMMON[name]);
  return new RegExp(source, classes === COMMON ? flags.replace('u', '') : flags);
}

export class Pattern {
  constructor(source, flags = '') {
    if (source.includes('\\p{') && /\\p\{/.test(source.replace(/\\[^p]|\[(?:\\.|[^\]\\])*\]/g, ''))) throw new Error(`Write [...] around \\p{} in ${source}`);
    this.source = source;
    this.flags = flags;
  }

  /** The regular expression for a text, or for texts with `common` characters or not. */
  for(text, common = isCommon(text)) {
    const found = common ? (this.common ??= build(this.source, this.flags, COMMON)) : (this.all ??= build(this.source, this.flags, ALL));
    found.lastIndex = 0;
    return found;
  }
}
