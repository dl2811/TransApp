/**
 * Vietnamese text -> token ids of the voice model, in plain JavaScript for browsers and Node:
 *
 *     const text = loadText(bytes);
 *     for (const { ids, start, stop, pause } of text.split("Xin chào! Hôm nay trời đẹp.")) ...
 *
 * The same ids as split_vi_text of the Python package. rules.js is translated from its rules, and
 * text.bin is made from its dictionary, both by tools/build_text.py. The other files are written by
 * hand; they follow the Python code function by function.
 */
import { apart, withoutTags } from '../tags.js';
import { spareSigns } from './html.js';
import { Pattern } from './letters.js';
import { normalizeNumbers } from './normalizer.js';
import { Pauses } from './pauses.js';
import { expand, is_english_text, repair, without_markdown } from './rules.js';
import { syllable, wellPlaced } from './syllables.js';
import { Words } from './words.js';

export { syllable };

// A sentence longer than MAX_TOKENS is spoken in parts, see textnorm.py.
const R = String.raw, MAX_TOKENS = 150, CONTEXT_TOKENS = 48, LOOKAHEAD_TOKENS = 25, MAX_CHARS = 500;
const SENTENCE_PAUSE = 0.35, PARAGRAPH_PAUSE = 0.55;
// What nobody writes: 60 letters or 160 other signs without a space. They get one.
const HALF = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g; // half an emoji is not a character
const LINE_END = /\r\n?|[\n\v\f\x1c-\x1e\x85\u2028\u2029]/g;
const TONE_MARKS = /[\u0300\u0301\u0303\u0309\u0323]/g;
const ENDLESS = new Pattern(R`(?:(?![\p{Nd}])[\p{L}\p{N}\p{M}]){60}(?=[\p{L}\p{M}])|\S{159}[^\p{L}\p{N}\p{M}_\s](?=\S)|\S{160}(?=\S)`, 'gu');
const BROKEN_LINE = new Pattern(R`(?<=[^\n]{40})\n(?=([\p{L}\p{N}_]))`, 'gu'), BEFORE_WORD = new Pattern(R`\s(?=[\p{L}\p{N}_])`, 'gu');
const SPOKEN = new Pattern(R`[\p{L}\p{N}]`, 'u'), WORD = new Pattern(R`[\p{L}\p{M}]+`, 'gu'), MARKED = new Pattern(R`(?![\x00-\x7f])[\p{L}]`, 'u');

// A text without any of these has no Markdown, LaTeX or HTML. What has them is cleaned in blocks of about so many characters.
const MARKUP = /[\]*_`#|<>$\\~=[]|^[ \t]*[-+•‣◦–:]/m, BLOCK = 2000;
const PROGRAM = /^[ \t]*(```|~~~)/; // begins and ends with such a line

/** A text without its Markdown, LaTeX and HTML. Most texts have none and stay as they are. */
export function withoutMarkup(text) {
  return MARKUP.test(text) ? [...blocks(spareSigns(text))].map(without_markdown).join('') : text;
}

/** The same, and its tags stay, also "[nghỉ 1s][cười]", which could be a link. */
export const cleaned = (text) => withoutMarkup(apart(text));

/**
 * A long text in parts that can be cleaned on their own, so that none takes more time than its length. They end with
 * an empty line, or else with any line, but never inside a program.
 */
function* blocks(text) {
  let program = '', block = '';
  for (let line of text.split(/(?<=[\n\v\f\x1c-\x1e\x85\u2028\u2029]|\r(?!\n))/)) {
    const mark = PROGRAM.exec(line)?.[1];
    if (mark) program = program === mark ? '' : program || mark;
    while (line.length > BLOCK) { // cut before a word: anything else could seem to begin a list
      const head = line.slice(0, BLOCK), cut = [...head.matchAll(BEFORE_WORD.for(head))].at(-1)?.index + 1 || BLOCK;
      yield block + line.slice(0, cut);
      block = '';
      line = line.slice(cut);
    }
    block += line;
    if (block.length > BLOCK && !program && (!line.trim() || block.length > 4 * BLOCK)) {
      yield block;
      block = '';
    }
  }
  yield block;
}

/** The frontend. `bytes`: the content of text.bin, unpacked if it was gzip. */
export function loadText(bytes) {
  return new TextFrontend(unpack(bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes));
}

/** A header in JSON (its length comes first, uint32), then the binary sections that it names. */
export function unpack(bytes) {
  const size = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0, true);
  const data = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + size)));
  for (const [name, [start, length]] of Object.entries(data.sections)) {
    data[name] = bytes.subarray(4 + size + start, 4 + size + start + length);
  }
  return data;
}

export class TextFrontend {
  constructor(data) {
    /** Token -> id, the vocab.json of the model. */
    this.vocab = data.vocab;
    this.commas = new Set([...',;:—…'].map((c) => this.vocab[c]).filter((i) => i !== undefined));
    this.words = new Words(data);
    this.dotted = new Set(data.dotted); // "môt" is "một", "nươc" is "nước"
    this.pauses = new Pauses({ ...data.pauses, vectors: data.pauseVectors, numbers: data.pauseNumbers, pairs: data.pausePairs }, data.vocab);
    // What the normalizer wants to know about a word.
    this.tells = { vietnamese: (w) => Boolean(this.words.lookup(w).vi) && this.words.isVietnamese(w), known: (w) => this.words.find(w) !== undefined };
  }

  /**
   * Text of any length as parts for the model: [{ids: Int32Array, start, stop, pause}]. The audio
   * of ids[start:stop] is used, the tokens around it are only context. `pause`: the seconds of
   * silence before the part. `phrasing` is the strength of the pauses that the text does not
   * show, from 0 to 1, null for what suits the voice.
   */
  split(text, { voice = '', phrasing = null } = {}) {
    const parts = [];
    for (const { text: sentence, pause } of this.sentences(text)) {
      parts.push(...this.cut(this.lightCommas(this.ids(this.addPauses(sentence, voice, phrasing)), voice)[0], pause));
    }
    return parts;
  }

  /** The text as it is spoken, sentence by sentence: [{text, pause}]. English parts stand in <en>...</en>. */
  sentences(text) {
    // A line break inside a sentence comes from a PDF or an e-mail.
    text = text.replace(HALF, '').replace(LINE_END, '\n');
    text = text.replace(BROKEN_LINE.for(text), (_, c) => (c !== c.toUpperCase() ? ' ' : '\n'));
    const found = [];
    let pause = 0;
    for (const line of text.split('\n')) {
      for (const piece of pieces(line)) {
        // Numbers and abbreviations are words now: a full stop is the end of a sentence.
        for (const sentence of this.spell(piece).split(/(?<=[.!?])\s+/)) {
          if (!SPOKEN.for(sentence).test(sentence)) continue;
          found.push({ text: sentence, pause });
          pause = SENTENCE_PAUSE;
        }
      }
      if (pause) pause = PARAGRAPH_PAUSE;
    }
    return found;
  }

  /** What is said for a whole text, for people to read: line by line, without its Markdown and without tags that are heard. */
  normalize(text) {
    const lines = withoutTags(cleaned(text.replace(HALF, ''))).split(LINE_END);
    return lines.map((line) => [...pieces(line)].map((piece) => this.spell(piece)).filter(Boolean).join(' ')).filter(Boolean).join('\n').replace(/<\/?en>/gi, '');
  }

  /** normalize_vi: numbers, dates, units and abbreviations of one line in words. */
  spell(text) {
    if (!text.trim()) return '';
    text = text.replace(ENDLESS.for(text), '$& ');
    const ends = /([.!?…]+)[\s"'”’»)\]]*$/.exec(text)?.[1] ?? '', mark = ends.includes('?') ? '?' : ends.includes('!') ? '!' : '';
    text = expand(text.normalize('NFC'));
    if (!text) return '';
    // Without a Vietnamese letter the normalizer takes a text for English ("iPhone 15 Pro") and reads single letters so. But in a
    // short English sentence ("Is it 12:39 AM?") it would read the numbers in Vietnamese. A few words in front decide the language.
    const lead = /[À-ỹ]/.test(text) ? '' : is_english_text(text) ? 'this is the house, ' : 'đấy ', front = lead.replace(/\W+$/, '');
    let said = normalizeNumbers(lead + text, this.tells);
    if (lead) said = said.slice(said.startsWith(front) ? front.length : 0).replace(/^[ .,!?]+/, '');
    said = repair(text, said);
    said = said.replace(WORD.for(said), (word) => (MARKED.for(word).test(word) ? this.repairTone(word) : word));
    // Short texts always end with a full stop here. But "Thật không?" is a question.
    return mark && said.endsWith('.') ? said.slice(0, -1) + mark : said;
  }

  /** What is often typed wrongly: "qúy", "đựơc", "hòan" (the tone mark on another vowel), "đuợc", "đưọc", "môt". */
  repairTone(word) {
    const right = (w) => wellPlaced(w) && this.words.isVietnamese(w), letters = word.normalize('NFD');
    let marks = letters.match(TONE_MARKS) ?? [];
    const typed = letters.replace(TONE_MARKS, '').normalize('NFC'), bare = typed.replace(/(?<!q)uơ(?=[cimnptu])|ưo/g, 'ươ');
    if (!marks.length && /(?:ch|[cpt])$/.test(bare)) marks = [this.dotted.has(bare) ? '\u0323' : '\u0301'];
    else if (marks.length > 1 || (bare === typed && (!marks.length || right(word)))) return word;
    // In "qu" and "gi" before a vowel, the second letter is not a vowel itself.
    for (let i = /^(?:qu|gi)[aăâeêoôơuưy]/.test(bare) ? 2 : 0; i < bare.length; i++) {
      const moved = (bare.slice(0, i + 1) + marks.join('') + bare.slice(i + 1)).normalize('NFC');
      if ('aăâeêioôơuưy'.includes(bare[i]) && right(moved)) return moved;
    }
    return word;
  }

  /** The normalized sentence with a comma wherever the voice would pause on its own, see pauses.js. */
  addPauses(sentence, voice, strength = null, final = true) {
    return this.pauses.add(sentence, voice, strength, final);
  }

  /** The ids with light commas where the voice does not pause, and up to which token that is settled, see pauses.js. */
  lightCommas(ids, voice, final = true) {
    return this.pauses.lighten(ids, voice, final);
  }

  /** Whether a pause between two words would tear a word, a name or a number apart. */
  belongTogether(first, second) {
    return this.pauses.belongTogether(first, second);
  }

  /** The token ids of a sentence, with BOS and EOS. It is closed with a full stop if it has no mark of its own. */
  ids(sentence) {
    const text = sentence.replace(/[\s,;:…—]+$/, '');
    return [0, ...this.words.ids(!text || /[.!?]$/.test(text) ? text : `${text}.`), 0];
  }

  /** Cut a sentence that is too long for the model after a comma, or else after a word. */
  cut(ids, pause = 0) {
    const parts = [], words = new Set([...this.commas, this.vocab[' '], this.pauses.light]);
    const lastAfter = (tokens, low, high) => {
      for (let i = high; i > low; i--) if (tokens.has(ids[i - 1])) return i;
      return 0;
    };
    let begin = 1, done = 0; // the window is BOS and ids[begin:], ids[:done] has been spoken
    while (done < ids.length) {
      if (done) { // step back for context, to the start of a word
        begin = done - CONTEXT_TOKENS;
        begin = lastAfter(words, Math.max(begin - CONTEXT_TOKENS, 0), begin) || begin;
      }
      let end = ids.length;
      if (end - begin > MAX_TOKENS) {
        const low = Math.max(begin + Math.floor(MAX_TOKENS / 2), done), high = begin + MAX_TOKENS;
        end = lastAfter(this.commas, low, high) || lastAfter(words, low, high) || high;
      }
      const shift = begin - 1;
      parts.push({ ids: Int32Array.of(ids[0], ...ids.slice(begin, end + LOOKAHEAD_TOKENS)), start: Math.max(done - shift, 0), stop: end - shift, pause });
      pause = 0;
      done = end;
    }
    return parts;
  }
}

/** A line in pieces of at most MAX_CHARS, cut between sentences or else between words. */
function* pieces(line) {
  while (line.length > MAX_CHARS) {
    const head = line.slice(0, MAX_CHARS);
    const ends = [...head.matchAll(/(?<=[a-zà-ỹđ]{2})[.!?…]+\s+/g)].map((m) => m.index + m[0].length);
    const cut = ends.at(-1) ?? (head.lastIndexOf(' ') + 1 || MAX_CHARS);
    yield line.slice(0, cut);
    line = line.slice(cut);
  }
  yield line;
}
