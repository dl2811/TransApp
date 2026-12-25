/**
 * Commas for the places where a Vietnamese voice breathes and the writer has put no mark:
 * "tôi gọi cho anh ấy ba lần nhưng không ai nghe máy" -> "... ba lần, nhưng ...". The port of
 * phrasing.py, which explains the small network. The voices were asked, so each has its own habits.
 */
import { syllable } from './syllables.js';

const BEFORE = 3, AFTER = 4; // syllables that the network sees
const START = 0, END = 1, OTHER = 2; // rows of the word vectors; those of the known words follow
const FAR = 20, SHORTEST = 3, HASHES = 7, SURELY_NOT = 2;
// The voices that read on at commas beside a phrase of at most SHORT words, unless BREATH words have passed.
const READ_ON = new Set(['vf_mai_anh', 'vm_adam']), SHORT = 2, BREATH = 12, LIGHT_COMMA = '‿';
const DIGITS = new Set('không một hai ba bốn năm sáu bảy tám chín mười mươi mốt tư lăm nhăm linh lẻ trăm nghìn ngàn triệu tỷ tỉ phẩy'.split(' '));

/** One spelling for "hóa" and "hoá": the tone mark goes to the end of the word. */
function spelling(word) {
  const letters = word.toLowerCase().normalize('NFD'), tones = letters.match(/[\u0300\u0301\u0303\u0309\u0323]/g);
  return tones ? letters.replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '').normalize('NFC') + tones.join('') : letters.normalize('NFC');
}

const CRC = new Int32Array(256).map((_, i) => {
  for (let k = 0; k < 8; k++) i = i & 1 ? (i >>> 1) ^ 0xedb88320 : i >>> 1;
  return i;
});
function crc32(bytes, start = 0) {
  let c = ~start;
  for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

/** Numbers of 16 bits. */
export function halves(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = new Float32Array(bytes.byteLength / 2);
  for (let i = 0; i < out.length; i++) {
    const h = view.getUint16(2 * i, true), e = (h >> 10) & 31, m = h & 1023;
    out[i] = (h & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24);
  }
  return out;
}

export class Pauses {
  /** `data`: {words, voices, limits, defaults, scale, sizes} of the header, `vectors`, `numbers` and `pairs`; the vocabulary. */
  constructor(data, vocab) {
    const { sizes: [inputs, hidden, lasts, nexts, voices], scale } = data, numbers = halves(data.numbers);
    let at = 0;
    const take = (n) => numbers.subarray(at, (at += n));
    Object.assign(this, { mix: take(inputs * hidden), bias: take(hidden), last: take(lasts * hidden), next: take(nexts * hidden), out: take(hidden * voices), outBias: take(voices) });
    Object.assign(this, { hidden, voices: data.voices, limits: data.limits, defaults: data.defaults, pairs: data.pairs, width: scale.length });
    this.vectors = new Int8Array(data.vectors.buffer, data.vectors.byteOffset, data.vectors.byteLength); // times the scale of their column
    this.scale = scale;
    this.rows = new Map(data.words.split(' ').map((w, i) => [w, i + OTHER + 1]));
    this.split = (BEFORE + 1) * this.width;
    this.unknown = this.layer(Array(AFTER - 1).fill(OTHER), this.split); // if the words after the next one are not known yet
    this.comma = vocab[','];
    this.light = vocab[LIGHT_COMMA]; // undefined if the model has not learnt it
    this.marks = new Set([...',.;:!?…—'].map((c) => vocab[c]));
    this.gaps = new Set([...this.marks, 0, vocab[' ']]);
    this.numerals = new Set([...DIGITS].map((word) => String(syllable(word).map((t) => vocab[t]))));
  }

  /** The first layer for some of its words, from this input on. */
  layer(rows, from, out = new Float32Array(this.hidden)) {
    for (const row of rows) {
      for (let k = 0; k < this.width; k++, from++) {
        const x = Math.fround(this.vectors[row * this.width + k] * this.scale[k]);
        for (let h = 0; h < this.hidden; h++) out[h] += x * this.mix[from * this.hidden + h];
      }
    }
    return out;
  }

  /** Whether a pause between the two words would tear a word, a name or a number apart. */
  belongTogether(first, second) {
    if (DIGITS.has(first.toLowerCase()) && DIGITS.has(second.toLowerCase())) return true;
    const pair = new TextEncoder().encode(`${spelling(first)} ${spelling(second)}`), bits = 8 * this.pairs.length;
    const start = crc32(pair), step = (crc32(pair, 1) | 1) >>> 0;
    for (let k = 0; k < HASHES; k++) {
      const bit = (start + k * step) % bits;
      if (!((this.pairs[Math.floor(bit / 8)] >> (bit & 7)) & 1)) return false;
    }
    return true;
  }

  /** The words after which to add a pause, and up to which word that is settled. */
  find(words, voice, limit, final) {
    const n = words.length, bare = words.map((w) => w.replace(/<\/?en>/g, '').replace(/^[,.;:!?…—]+|[,.;:!?…—]+$/g, ''));
    let open = 0;
    const english = words.map((w) => (open += w.split('<en>').length - w.split('</en>').length)); // 1: goes on
    const marked = words.map((w) => /[,.;:!?…—]$/.test(w)), ends = words.map((w) => /[.!?]$/.test(w));
    marked[n - 1] = ends[n - 1] = final;
    const rows = [...Array(BEFORE - 1).fill(START), ...bare.map((w) => this.rows.get(spelling(w)) ?? OTHER), ...Array(AFTER).fill(END)];
    const score = (h, extra, add) => { // the second layer
      let sum = this.outBias[voice];
      for (let k = 0; k < this.hidden; k++) sum += Math.max(0, h[k] + extra[k] + this.next[add * this.hidden + k]) * this.out[k * this.voices.length + voice];
      return sum;
    };
    const pauses = [];
    for (let i = 0, since = 0, first = FAR; i < n - 1; i++) {
      since++;
      if (!marked[i]) {
        if (since < SHORTEST || english[i] || this.belongTogether(bare[i], bare[i + 1])) continue;
        const h = Float32Array.from(this.bias), at = (Math.min(since, FAR) - 1 + first) * this.hidden;
        for (let k = 0; k < this.hidden; k++) h[k] += this.last[at + k];
        this.layer(rows.slice(i, i + BEFORE + 1), 0, h);
        if (score(h, this.unknown, 0) < limit - SURELY_NOT) continue;
        if (!final && i + AFTER >= n) return [pauses, i];
        let mark = 1;
        while (mark < AFTER && !marked[Math.min(i + mark, n - 1)]) mark++;
        if (mark === AFTER) mark = 0;
        if (mark && mark < SHORTEST) continue;
        const later = this.layer(rows.slice(i + BEFORE + 1, i + BEFORE + AFTER), this.split);
        if (score(h, later, mark + (mark && ends[Math.min(i + mark, n - 1)] ? AFTER - 1 : 0)) < limit) continue;
        pauses.push(i);
      }
      since = first = 0;
    }
    return [pauses, n - 1];
  }

  /**
   * `strength`: how many pauses are added, compared with the teacher voice: 0 none, 1 as many, null what
   * is recommended for the voice. With `final` false the sentence is still being written: the result ends
   * with the last word up to which everything is settled, without the mark after it.
   */
  add(sentence, voice, strength = null, final = true) {
    const words = sentence.split(/\s+/).filter(Boolean), v = this.voices.indexOf(voice);
    if (v >= 0) strength ??= this.defaults[v];
    if (v < 0 || !(strength > 0) || !words.length) return final ? sentence : sentence.replace(/[,.;:!?…—\s]+$/, '');
    const limits = this.limits[v], at = Math.min(strength, 1) * (limits.length - 1), low = Math.min(Math.floor(at), limits.length - 2);
    const [pauses, last] = this.find(words, v, limits[low] + (limits[low + 1] - limits[low]) * (at - low), final);
    for (const i of pauses) words[i] += ',';
    if (!final) words.splice(last, words.length, words[last].replace(/[,.;:!?…—]+$/, ''));
    return words.join(' ');
  }

  /**
   * The ids of a sentence with light commas where the voice reads on ("Dạ, em nghe", "cam, táo, ổi"), and up to
   * which token that is settled. Two numbers stay apart: without its pause "mười, hai mươi" is another one. With
   * `final` false the sentence is still being written: what is settled ends before the first comma that depends
   * on the words to come.
   */
  lighten(ids, voice, final = true) {
    if (this.light === undefined || !READ_ON.has(voice) || !ids.includes(this.comma)) return [ids, ids.length];
    const words = []; // where each one begins and ends
    ids.forEach((token, i) => {
      if (this.gaps.has(token)) return;
      if (words.at(-1)?.[1] === i) words.at(-1)[1]++;
      else words.push([i, i + 1]);
    });
    const n = words.length, out = [...ids], isNumber = (k) => this.numerals.has(String(ids.slice(...words[k])));
    const after = words.map(([, end], k) => ids.slice(end, words[k + 1]?.[0]));
    const marked = after.map((gap) => gap.some((token) => this.marks.has(token)));
    for (let k = 0, before = 0, since = 0; k < n; k++) { // words since the last mark, and since the last pause
      before++;
      since++;
      if (!marked[k]) continue;
      const end = words[k][1];
      if (after[k].length === 1 && after[k][0] === this.comma && since < BREATH) {
        let length = marked.indexOf(true, k + 1) - k; // of the next phrase
        if (length < 0) {
          length = n - 1 - k;
          if (!final && (!length || (before > SHORT && length <= SHORT))) return [out, end];
        }
        if (length && Math.min(before, length) <= SHORT && !(isNumber(k) && isNumber(k + 1))) {
          out[end] = this.light;
          before = 0;
          continue;
        }
      }
      before = since = 0;
    }
    return [out, ids.length];
  }
}
