/**
 * Words -> tokens: which language each word of a sentence is in, and how it sounds.
 *
 * Vietnamese words are read by their spelling (syllables.js). text.bin has the words that this gets
 * wrong, and those of other languages that sounds.js gets wrong; sounds.js reads all the rest. The
 * choice between two languages ("bay", "do", "sang") is the one of textnorm_vi.py and of sea-g2p.
 */
import { Pattern } from './letters.js';
import { Sounds } from './sounds.js';
import { syllable } from './syllables.js';

const LETTER = '\\p{L}\\p{N}\\p{M}_';
const TOKEN = new Pattern(`[${LETTER}]+(?:['’][${LETTER}]+)*|[^${LETTER}\\s]`, 'gu'), IS_WORD = new Pattern(`^[${LETTER}]`, 'u');
const LETTERS = new Pattern('[\\p{L}\\p{M}]+', 'gu');
const MARKS = { '.': '.', '…': '.', '!': '!', '?': '?', ',': ',', ':': ',', ';': ',' };
const VIETNAMESE = 1, ENGLISH = 2;
const REMEMBERED = 4000, BLOCK = 128; // words, the second as in tools/build_text.py

export class Words {
  /** `data`: the header and the sections `words`, `kinds`, `readings` and `sounds` of text.bin. */
  constructor(data) {
    this.vocab = data.vocab;
    // Vietnamese words that join two foreign names, where other words between them are English:
    // "ChatGPT do OpenAI làm ra", "từ Windows sang Linux", but "made in China".
    this.links = new Set(data.links);
    this.englishDo = new Set(data.englishDo); // the neighbours of the English "do": "just do it"
    this.space = this.vocab[' '];
    this.data = data;
    this.cache = new Map();
    const id = (c) => this.vocab[c];
    this.marks = new Set([...'.!?,'].map(id));
    // English words that sound like one Vietnamese syllable, such as "check" and "men".
    this.onsets = new Set([...'bzhklmnpfɹstvʧ'].map(id));
    this.codas = new Set([...'kmnpŋ'].map(id));
  }

  /**
   * What text.bin has of a word: [kind, Vietnamese reading, English reading], or undefined. An empty reading follows
   * the rules. The words are sorted, in blocks of BLOCK, so that one is found without unpacking the others.
   */
  find(word) {
    const { blocks, heads, starts } = (this.table ??= this.index()), { kinds, readings } = this.data;
    let low = 0, high = heads.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (heads[middle] <= word) low = middle + 1;
      else high = middle;
    }
    if (!low--) return undefined;
    const i = place(typeof blocks[low] === 'string' ? (blocks[low] = blocks[low].slice(1).split('\n')) : blocks[low], word);
    if (i < 0) return undefined;
    let at = starts[low];
    const next = () => {
      const from = at;
      while (readings[at]) at++;
      return readings.subarray(from, at++);
    };
    for (let k = low * BLOCK; k < low * BLOCK + i; k++) {
      if (kinds[k] & VIETNAMESE) next();
      if (kinds[k] & ENGLISH) next();
    }
    const kind = kinds[low * BLOCK + i];
    return [kind, kind & VIETNAMESE ? next() : null, kind & ENGLISH ? next() : null];
  }

  /** The blocks, the first word of each, and where its readings begin: the first character says how long these are. */
  index() {
    const { words } = this.data, blocks = words.length ? new TextDecoder().decode(words).split('\n\n') : [], starts = [];
    let at = 0;
    for (const block of blocks) {
      starts.push(at);
      at += block.charCodeAt(0) - 48;
    }
    return { blocks, heads: blocks.map((block) => block.slice(1).split('\n', 1)[0]), starts };
  }

  /** Vietnamese typed without its marks: "viec" is read as "việc". Where rules are enough, the word is not in this list. */
  marked(word) {
    this.unmarked ??= new Map(this.data.unmarked.split(' ').map((w) => [w.replaceAll('đ', 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, ''), w]));
    return this.unmarked.get(word) ?? word;
  }

  /** What is known of a word in small letters: {vi, en}, its ids in one or both languages, {viSyllable, enSyllable}. */
  lookup(word) {
    let found = this.cache.get(word);
    if (found) return found;
    if (this.cache.size >= REMEMBERED) this.cache.clear();
    found = this.read(word);
    this.cache.set(word, found);
    return found;
  }

  read(word) {
    const [kind, vi, en] = this.find(word) ?? [0], tokens = syllable(this.marked(word));
    const spelled = tokens?.map((t) => this.vocab[t]);
    const rest = () => { // no syllable
      const glued = /[^\x00-\x7f]/.test(word) ? this.glued(word) : null;
      return glued ? { vi: glued, en: null } : { vi: null, en: this.english(word) };
    };
    const out = !kind ? (spelled ? { vi: spelled, en: null } : rest())
      : { vi: vi && (vi.length ? [...vi] : spelled ?? rest().vi), en: en && (en.length ? [...en] : this.english(word)) };
    out.viSyllable = Boolean(out.vi && (spelled || this.sounded(out.vi)));
    out.enSyllable = Boolean(out.en && (this.sounded(out.en) || this.soundsVietnamese(out.en)));
    return out;
  }

  /** "nitơ" -> "ni tơ": the fewest syllables that make up the word. */
  glued(word) {
    const best = [[]];
    for (let end = 1; end <= word.length; end++) {
      for (let at = Math.max(0, end - 7); at < end; at++) {
        if (!best[at] || best[end]?.length <= best[at].length + 1) continue;
        const tokens = syllable(word.slice(at, end));
        if (tokens) best[end] = [...best[at], tokens];
      }
    }
    const found = best[word.length];
    return found && word.length <= 24 ? found.flatMap((tokens, i) => [...(i ? [this.space] : []), ...tokens.map((t) => this.vocab[t])]) : null;
  }

  english(word) {
    if (/^[bcdfghjklmnpqrstvwxz]{2,}$/.test(word)) return this.letters(word);
    this.sounds ??= new Sounds(this.data);
    return this.sounds.read(word);
  }

  /** A word without a vowel, "xlsx", is spelled. The last letter is stressed, and every third one that has two after it. */
  letters(word) {
    const { vocab } = this, ids = [];
    [...word].forEach((c, i) => {
      const left = word.length - 1 - i, next = word[i + 1] ?? '', weak = left && (i % 3 < 2 || left < 2);
      ids.push(...this.data.letterNames[c].map((id) => (weak && id === vocab['ˈ'] ? vocab['ˌ'] : id)));
      if (c === 'r' && /[fhlmnrsx]/.test(next)) ids.push(vocab['ɹ']);
      if (c === 'n' && /[kq]/.test(next)) ids[ids.length - 1] = vocab['ŋ'];
    });
    return ids;
  }

  sounded(ids) { // one Vietnamese syllable: with a tone, but without the stress of foreign words
    this.tones ??= new Set(Object.entries(this.vocab).filter(([t]) => /^<.+>$/.test(t)).map(([, i]) => i));
    return ids.some((i) => this.tones.has(i)) && !ids.some((i) => i === this.space || i === this.vocab['ˈ'] || i === this.vocab['ˌ']);
  }

  soundsVietnamese(ids) {
    const rest = [...ids], { vocab } = this;
    if (this.onsets.has(rest[0])) rest.shift();
    if (rest[0] === vocab.w) rest.shift();
    if (rest[0] === vocab['ˈ']) rest.shift();
    return rest.shift() === vocab['ɛ'] && (!rest.length || (rest.length === 1 && this.codas.has(rest[0])));
  }

  /** The ids of a normalized sentence, without BOS and EOS. */
  ids(sentence) {
    const words = this.split(sentence), { space, vocab } = this, out = [];
    choose(words.flatMap((w) => w.tokens));
    for (const word of words) {
      const spoken = word.tokens.filter((t) => t.known);
      word.ids = [];
      for (const { text, known, language, tagged } of spoken) {
        if (word.ids.length) word.ids.push(space);
        const article = text === 'a' && language === 'en' && !tagged; // in "once upon a time", not the letter
        word.ids.push(...(article ? [vocab['ɐ']] : (language === 'en' ? known.en ?? known.vi : known.vi ?? known.en) ?? []));
      }
      const [only] = spoken;
      word.syllable = spoken.length === 1 && (only.language === 'en' && only.known.en ? only.known.enSyllable : only.known.viSyllable);
    }
    this.preferVietnamese(words);
    words.forEach((word, i) => {
      if (word.bare === 'pa' && words[i - 1]?.bare === 'sa' && word.syllable) word.ids = syllable('pa').map((t) => vocab[t]); // the town Sa Pa
      if (out.length && word.ids.length && !this.marks.has(out.at(-1))) out.push(space);
      let mark = null, spoken = false;
      for (const token of word.tokens) {
        if (token.known) {
          if (!spoken) out.push(...word.ids);
          [spoken, mark] = [true, null];
        } else if (MARKS[token.text] && MARKS[token.text] !== mark) {
          mark = MARKS[token.text];
          out.push(vocab[mark]);
        }
      }
    });
    return out;
  }

  /** The written words, each with its tokens: words and marks. Between <en> and </en> all is English. */
  split(sentence) {
    let tagged = false;
    return sentence.split(/\s+/).filter(Boolean).map((text) => {
      const word = { bare: text.replace(/^[;:,.!?—…]+|[;:,.!?—…]+$/g, '').toLowerCase(), tagged: tagged || text.includes('<en>'), tag: text.includes('en>'), tokens: [] };
      for (const part of text.split(/(<\/?en>)/i)) {
        if (/^<\/?en>$/i.test(part)) tagged = part[1] !== '/';
        else {
          for (const [token] of part.matchAll(TOKEN.for(part))) {
            const small = token.toLowerCase(), known = IS_WORD.for(token).test(token) ? this.lookup(small) : null;
            word.tokens.push({ text: small, known, tagged, language: !known || (known.vi && known.en && !tagged) ? '' : tagged || !known.vi ? 'en' : 'vi' });
          }
        }
      }
      return word;
    });
  }

  /**
   * Undo English readings of Vietnamese words next to a foreign word: a word keeps its English reading
   * only between two English words ("made in China") or when nothing in the text is Vietnamese.
   */
  preferVietnamese(words) {
    const foreign = words.map((w) => w.tagged || !w.syllable);
    if (foreign.every(Boolean) && (!words.some((w) => this.links.has(w.bare)) || this.isEnglish(words.map((w) => w.bare).join(' ')))) return;
    const reading = words.map((w, i) => {
      if (!foreign[i] || w.tag || !/^[a-z]+$/.test(w.bare)) return null;
      const { vi, viSyllable } = this.lookup(w.bare);
      return viSyllable ? vi : null;
    });
    words.forEach(({ bare }, i) => {
      const around = words.slice(Math.max(0, i - 1), i + 2);
      if (bare !== 'do' || !around.some((w) => this.englishDo.has(w.bare)) || (words[i + 1]?.bare === 'you' && words[i + 2]?.bare === 'tube')) return;
      reading[i - 1] = reading[i] = reading[i + 1] = null;
    });
    const english = foreign.map((f, i) => f && !reading[i]);
    words.forEach((w, i) => {
      if (!reading[i] || (english[i - 1] && english[i + 1] && !this.links.has(w.bare)) || (w.bare === 'i' && english[i + 1])) return;
      w.ids = reading[i];
    });
  }

  /** No diacritics, and most words cannot be Vietnamese: an English sentence or title. */
  isEnglish(text) {
    text = text.toLowerCase();
    const words = (text.match(LETTERS.for(text)) ?? []).filter((w) => /[aeiouy]|[^\x00-\x7f]/.test(w));
    if (words.some((w) => /[^\x00-\x7f]/.test(w))) return false;
    return 2 * words.filter((w) => this.isVietnamese(w)).length < words.length;
  }

  /** Whether a word can be read as one Vietnamese syllable. */
  isVietnamese(word) {
    const known = this.lookup(word);
    return known.vi ? known.viSyllable : known.enSyllable;
  }
}

/**
 * Which line of a block is a word, or -1. Every line but the first begins with a character that says how many letters
 * are those of the word before.
 */
function place(lines, word) {
  let same = 0; // how many letters the word before shares with this one
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], shared = i ? line.charCodeAt(0) - 48 : 0;
    if (shared > same) continue; // it differs where the one before does
    if (shared < same) return -1; // the words are sorted: it comes later
    let k = i ? 1 : 0;
    while (k < line.length && same < word.length && line.charCodeAt(k) === word.charCodeAt(same)) {
      k++;
      same++;
    }
    if (k === line.length) {
      if (same === word.length) return i;
    } else if (same === word.length || line.charCodeAt(k) > word.charCodeAt(same)) return -1;
  }
  return -1;
}

/** Words that are in both languages follow the nearest word that is in one of them, and those side by side do it together. */
function choose(tokens) {
  const nearest = (at, step) => { // the language on this side, and how far away it is
    for (let i = at + step, away = 1; tokens[i]; i += step) {
      const { language, known, text } = tokens[i];
      if (language) return [language, away];
      if (known) away++;
      else if ('.!?;:()[]{}'.includes(text)) break;
    }
    return ['', Infinity];
  };
  const alone = tokens.filter((t) => t.known).length === 1;
  for (let i = 0; i < tokens.length; i++) {
    if (!tokens[i].known || tokens[i].language) continue;
    let end = i;
    while (tokens[end]?.known && !tokens[end].language) end++;
    const letters = tokens.slice(i, end).every((t) => t.text.length === 1);
    const [left, l] = nearest(i, -1), [right, r] = nearest(end - 1, 1);
    const language = (l !== r ? (l < r ? left : right) : !letters && (left === 'en' || right === 'en') ? 'en' : right)
      || (alone || tokens.some((t) => t.language === 'vi') ? 'vi' : 'en');
    for (; i < end; i++) tokens[i].language = language;
  }
}
