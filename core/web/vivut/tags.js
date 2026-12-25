/**
 * Tags in a text, such as [vui] and [cười], and the text around them: what src/vivut/engine/style.py
 * and the text part of live.py do. A tag asks for a mood or a sound. A mood holds from its sentence to
 * the next mood or to the end of the paragraph, and [bình thường] ends it. [nghỉ 2s], [nghỉ 300ms] and
 * [nghỉ] are silence at just this place, and so is [pause 2s].
 */
import { HTML_NAMES, withoutHtml } from './text/html.js';
import { Pattern } from './text/letters.js';

export const NEUTRAL = 'binh_thuong';
const SPELLED = ['vui', 'ân cần', 'buồn', 'ngạc nhiên', 'gấp', 'bực', 'bình thường', 'cười', 'cười nhẹ', 'cười to',
  'thở dài', 'hắng giọng', 'hít thở', 'ừm', 'à', 'ờ'];
const TONES = new Pattern('[\\p{M}]', 'gu'), READABLE = new Pattern('[\\p{L}\\p{N}]', 'u'), ONE_LETTER = new Pattern('^\\.[\\p{L}\\p{N}_]$', 'u');
const LABELS = Object.fromEntries(SPELLED.map((tag) => [slug(tag), tag]));

const TAG = /\[([^[\]\n]{1,30})\](?!\()/g; // "[...](" is the text of a link
// While a text is prepared, a private character stands for each tag. That of a pause tells how long it is.
const FIRST = 0xe000, FIRST_PAUSE = 0xe100, MARK = /([\ue000-\uf8ff])/;
const USUAL_PAUSE = 0.8, LONGEST_PAUSE = 10; // seconds; what is longer is cut

/** The seconds of a tag such as "nghỉ 2s", "nghỉ 1,5 giây" or "pause 300ms", undefined for all others. */
function pauseOf(tag) {
  const [, number, unit] = /^(?:nghi|pause)(?:_(\d{1,5}(?:_\d{1,3})?)_?(ms|s|giay)?)?$/.exec(slug(tag)) ?? [null];
  if (number === undefined) return /^(?:nghi|pause)$/.test(slug(tag)) ? USUAL_PAUSE : undefined;
  return Math.min(Number(number.replace('_', '.')) * (unit === 'ms' ? 0.001 : 1), LONGEST_PAUSE);
}

/** The seconds of a pause by its name among the sounds, undefined for a recording. */
export const secondsOf = (name) => (name.startsWith('pause ') ? Number(name.slice(6)) : undefined);

/** The name that a tag has in files: "ngạc nhiên" -> "ngac_nhien". */
export function slug(tag) {
  const all = String(tag).toLowerCase().replaceAll('đ', 'd').normalize('NFD'), bare = all.replace(TONES.for(all), '');
  return (bare.match(/[a-z0-9]+/g) ?? []).join('_');
}

/** Whether there is a letter or a digit in a text. */
export const isReadable = (text) => READABLE.for(text).test(text);

/** Where sentences end in a text, but not at the full stop of an abbreviation ("TS. Lan", "v.v. và"). */
function stops(text, from = 0) {
  const marks = /[.!?…]+/g, behind = /["'”’)»]*\s+/y, ends = []; // two steps: one pattern would be slow for "......"
  marks.lastIndex = from;
  for (let m; (m = marks.exec(text));) {
    behind.lastIndex = m.index + m[0].length;
    if (!behind.test(text)) continue;
    const before = text.slice(Math.max(m.index - 2, 0), m.index);
    const isShort = m[0][0] === '.' && (!/[a-zà-ỹđ]$/.test(before) || ONE_LETTER.for(before).test(before));
    if (!isShort || /[!?…]/.test(m[0])) ends.push(behind.lastIndex);
  }
  return ends;
}

/** Two pieces of a text without the mark that was between them. */
function join(before, after) {
  const rest = after.replace(/^ +/, '');
  if (/^[,.!?;:…]/.test(rest)) return before.replace(/ +$/, '') + rest;
  if (!before || /\s$/.test(before)) return before + rest;
  return !after || /^\s/.test(after) ? before + after : `${before} ${after}`;
}

/** The text without the marks of tags. */
export function dropMarks(text) {
  return text.split('\n\n').map((paragraph) => paragraph.split(MARK).filter((_, i) => i % 2 === 0).reduce(join, '')).join('\n\n');
}

const UNFINISHED = new Pattern(`\\[(?:[^[\\]\\n.,;:!?\\ue000-\\uf8ff]{0,30}|[\\p{L}\\p{N}_]{4,5} +\\d+[.,][\\p{L}\\p{N}_ ]{0,8})$`, 'u'); // also "[nghỉ 1.5"

/** The tags that have an effect. All others are taken out of the text and forgotten. */
export class Tags {
  constructor(moods, sounds) {
    this.moods = moods;
    this.sounds = sounds;
    this.names = [...moods, ...sounds];
  }

  /** The name that is meant by a tag: "vui vẻ" is "vui", and [/vui] ends the mood. */
  known(tag) {
    const name = tag.trim().startsWith('/') ? NEUTRAL : slug(tag);
    return this.names.filter((n) => name === n || name.startsWith(`${n}_`)).sort((a, b) => b.length - a.length)[0];
  }

  /** The text with a private character for every tag. One that is not finished is left out. */
  mark(text) {
    const marked = text.replace(/[\ue000-\uf8ff\u{f0000}-\u{10ffff}]/gu, '')
      .replace(TAG, (_, tag) => {
        const seconds = pauseOf(tag), name = this.known(tag);
        if (seconds !== undefined) return String.fromCharCode(FIRST_PAUSE + Math.round(100 * seconds));
        return name ? String.fromCharCode(FIRST + this.names.indexOf(name)) : ' ';
      });
    return marked.replace(UNFINISHED.for(marked), '');
  }

  name(mark) {
    const pause = mark.charCodeAt(0) - FIRST_PAUSE;
    return pause >= 0 ? `pause ${pause / 100}` : this.names[mark.charCodeAt(0) - FIRST];
  }

  /** The tags again instead of their marks. */
  spell(text) {
    return text.replace(/[\ue000-\uf8ff]/g, (mark) => {
      const name = this.name(mark), seconds = secondsOf(name);
      return seconds === undefined ? `[${LABELS[name] ?? name}]` : `[nghỉ ${seconds}s]`;
    });
  }

  /**
   * A paragraph with marks as `{ text, mood, sounds: [[characters before it, name]] }`, cut where the
   * mood changes and where a sound follows a sentence. A mood is for whole sentences: after the first
   * few words it is that of the next one.
   */
  segments(paragraph, mood) {
    let text = '', sounds = [], later = null;
    const out = [];
    const cut = (at, next) => {
      if (at) {
        out.push({ text: text.slice(0, at), mood, sounds: sounds.filter(([i]) => i < at) });
        sounds = sounds.filter(([i]) => i >= at).map(([i, name]) => [i - at, name]);
        text = text.slice(at);
      }
      mood = next;
      later = null;
    };
    paragraph.split(MARK).forEach((piece, i) => {
      if (i % 2 === 0) {
        const seen = text.trimEnd().length;
        text = join(text, piece);
        if (later !== null && stops(text, seen).length) cut(stops(text, seen)[0], later);
        return;
      }
      const name = this.name(piece);
      const start = /[.!?…]["'”’)»]*\s*$/.test(text) ? text.length : stops(text).at(-1) ?? 0;
      if (this.sounds.includes(name) || secondsOf(name) !== undefined) {
        if (start === text.length) cut(start, later ?? mood);
        sounds.push([text.trimEnd().length, name]);
      } else if (text.slice(start).split(/\s+/).filter(Boolean).length <= 3) cut(start, name);
      else later = name;
    });
    return [...out, { text, mood, sounds }];
  }
}

/** All tags that a voice can know. */
const ALL = new Tags([NEUTRAL, 'vui', 'an_can', 'buon', 'ngac_nhien', 'gap', 'buc'], ['cuoi', 'tho_dai', 'hang_giong', 'hit_tho']);

/**
 * Whether a text has tags without any doubt: "[GẤP] Cần bán nhà" is a title, "[a]" an item. A sound or a pause may
 * begin with a capital, as phones write it, and what tells seconds is no title.
 */
export function hasTags(text) {
  return Array.from(text.matchAll(TAG)).some(([, tag]) => {
    const name = ALL.known(tag), small = (word) => word === word.toLowerCase();
    if (pauseOf(tag) !== undefined || ALL.sounds.includes(name)) return small(tag.slice(1)) || /\p{Nd}/u.test(tag);
    return Boolean(name) && small(tag);
  });
}

/** The text with a space between two tags: "[nghỉ 1s][cười]" could be a link. */
export const apart = (text) => text.replace(/\[([^[\]\n]{1,30})\](?=\[)/g, (tag, name) => (pauseOf(name) !== undefined || ALL.known(name) ? `${tag} ` : tag));

/** The text without the tags that are heard and not read, for a voice that knows all of them. */
export const withoutTags = (text) => (hasTags(text) ? dropMarks(ALL.mark(text)) : text);

// The end of a text that is still being written, as long as nobody knows what it will be: a tag, which is the text of a
// link if "(" follows, or the beginning of a link or of HTML: anything without a space, a name and what could be an
// attribute, a name that is known and attributes.
const BEGUN = `</?(?:[^\\s<>]{0,200}|[a-zA-Z][a-zA-Z0-9]{0,11}\\s+[a-zA-Z:-]{0,20}\\s*|(?:${HTML_NAMES})(?:\\s+[a-zA-Z:-]+\\s*=[^<>\\n]{0,200}|\\s*/))`;
const UNSURE = new RegExp(`(?:\\[[^[\\]\\n]{1,30}\\]|${BEGUN})$`), HALF = new RegExp(`(?:\\[[^[\\]\\n]{0,30}\\]?|${BEGUN}|(?:https?://|www\\.)\\S*)$`);

/** The text without such an end. If it comes no further for now (`late`), also without what makes no sense on its own. */
export const withoutEnd = (text, late = false) => text.replace(late ? HALF : UNSURE, '');

const LETTER = '[\\p{L}\\p{N}_]';
const ITEM = '(?:#{1,6}\\s+|>\\s*|[-*+•–]\\s+|\\d{1,3}[.)]\\s+|\\d\\ufe0f?\\u20e3\\s*)+'; // how one of a list begins
const TAGS = ' *[\\ue000-\\uf8ff][\\ue000-\\uf8ff ]*';
const MARKDOWN = [
  [`^(${TAGS})(${ITEM})`, 'gmu', '$2$1'], // a tag before an item is for the item
  ['^[ \\t]*(```|~~~)[^\\n`]*$[^]*?(?:^[ \\t]*\\1[^\\n]*$|(?![^]))', 'gmu', ''], // code, also before it ends
  ['^[ \\t|:*_=\\-]+$', 'gmu', ''], // rules, also those of tables
  ['\\]\\([^)\\s]*\\)?|!?\\[|\\]', 'gu', ''],
  withoutHtml,
  ['(?:https?://|www\\.)\\S*[^\\s.,;:!?)]', 'gu', ''],
  [`^[^\\S\\n]*${ITEM}`, 'gmu', '\n'],
  ['(\\d) ?\\* ?(?=\\d)', 'gu', '$1 x '],
  ['\\*+|`+|~~|~(?!\\d)', 'gu', ''],
  [`(^|[^\\p{L}\\p{N}_])_+|(?<!_)_+(?!${LETTER})`, 'gmu', '$1'],
  ['\\|', 'gu', ','],
].map((rule) => {
  if (typeof rule === 'function') return rule;
  const pattern = new Pattern(rule[0], rule[1]);
  return (text) => text.replace(pattern.for(text), rule[2]);
});
const ONLY_TAGS = new RegExp(`^(${TAGS})\\n+`, 'gm');
// Most texts have no character outside of these, and then the next pattern, which takes long to build, has nothing to find.
const PLAIN = /^[\x00-\u024f\u0300-\u036f\u1e00-\u1eff\u2010-\u2027\u2030-\u205e\u20a0-\u20bf\ue000-\uf8ff]*$/;
const EMOJI = /(?:(?![\x00-\u024f\u1e00-\u1eff])[\p{So}\p{Sk}\p{Me}\p{Cf}\p{Cs}\ufe00-\ufe0f])+/gu;
const LINE_END = /\r\n?|[\v\f\x1c-\x1e\x85\u2028\u2029]/g;

/** A line break inside a sentence, as in text from an e-mail, is a space. */
const BROKEN = new Pattern('([^\\n]{40})\\n(?=([\\p{L}\\p{N}_]))', 'gu');
const joinLines = (text) => text.replace(BROKEN.for(text), (_, line, next) => line + (next !== next.toUpperCase() ? ' ' : '\n'));

/** A text that is read as it stands, with an empty line between its paragraphs. */
export const asItIs = (text) => joinLines(text.replace(/[\ue000-\uf8ff]/g, '').replace(LINE_END, '\n')).replace(/\n\s*/g, '\n\n').trimStart();

/**
 * A text with marks, without emoji, needless spaces and, if wanted, Markdown, HTML, code blocks and links. An
 * empty line separates paragraphs, and every item of a list is a paragraph.
 */
export function plain(text, markdown) {
  text = text.normalize('NFC').replace(/\n[^\S\n]*(?:\n[^\S\n]*)+/g, '\n\n'); // many empty lines would be slow
  if (markdown) for (const rule of MARKDOWN) text = rule(text);
  const isWord = (at) => isReadable(text[at] ?? '');
  const tidy = (PLAIN.test(text) ? text : text.replace(EMOJI, (all, at) => (/\p{So}/u.test(all) && isWord(at - 1) && isWord(at + all.length) ? ' ' : '')))
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ (?=[,.!?;…\n]|:(?!\S)(?!(?<=\d :) \d))|(?<=\n) /g, ''); // but "48 : 6" is a division, and ":D" a face
  return joinLines(tidy)
    .replace(ONLY_TAGS, '$1 ') // they are for what follows
    .replace(/\n+/g, '\n\n')
    .trimStart();
}
