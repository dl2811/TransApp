/**
 * What textnorm_vi_rules.py leaves over: abbreviations that nobody has a word for are spelled, addresses and the
 * names of files too, signs get their names, the numbers of English sentences are read, punctuation is put in order.
 *
 * This is the part of the Vietnamese normalizer of sea-g2p 0.13 (https://github.com/pnnbao97/sea-g2p) that the
 * Python package needs after its own rules, written again in JavaScript. Copyright Phạm Nguyễn Ngọc Bảo, Apache
 * License 2.0. Left out: dates, times, units, money and the like, which never get this far.
 *
 * The order of the rules is the one of the original. A rule is [need, pattern, flags, replacement]: it is only
 * tried if the text has one of the characters in `need`, or always if that is empty.
 */
import { Pattern } from './letters.js';
import { apply, r, search, sub } from './python.js';
import { plainSyllable } from './syllables.js';
import { ABOVE, BELOW, BRANDS, DOMAINS, ELEMENTS, ENGLISH_LETTERS, ENGLISH_PAIRS, FILES, LETTERS, PLAIN, READ_AS_WORDS, ROMAN_LEADS,
  SHORT_FORMS, SIGNS, TERMS, UNITS } from './tables.js';

const R = String.raw, W = '\ue002', DIGIT = '0123456789', CAPITAL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZĐĂÂÊÔƠƯ';
const escaped = (s) => s.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&');
const longestFirst = (table) => Object.keys(table).sort((a, b) => b.length - a.length);
const oneOf = (keys) => keys.map(escaped).join('|');

// What the word list knows; normalize() gets it from its caller.
let words = { vietnamese: () => false, known: () => false };
// Parts that are finished. Until the end a word that no rule touches stands for each of them.
let kept = [];
function keep(text) {
  kept.push(text);
  return `mask${String(kept.length - 1).padStart(4, "0").replace(/\d/g, (d) => "abcdefghij"[d])}mask`;
}

const keepEnglish = (text) => text.replace(/<en>.*?<\/en>/g, keep);

// -- numbers -------------------------------------------------------------------------------------

const DIGITS = 'không một hai ba bốn năm sáu bảy tám chín'.split(' ');
/** "205" -> "hai không năm" */
const spell = (s) => (s.match(/\d/g) ?? []).map((c) => DIGITS[c]).join(' ');

function hundreds(n, full) {
  const [a, b, c] = [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10], out = [];
  if (a || full) out.push(DIGITS[a], 'trăm');
  if (b === 1) out.push('mười');
  else if (b) out.push(DIGITS[b], 'mươi');
  else if (c && out.length) out.push('lẻ');
  if (c) out.push(c === 1 && b > 1 ? 'mốt' : c === 5 && b ? 'lăm' : DIGITS[c]);
  return out.join(' ');
}
function groups(s, full) {
  const out = [];
  for (let end = s.length, k = 0; end > 0; end -= 3, k++) {
    const n = +s.slice(Math.max(0, end - 3), end);
    if (n) out.unshift(hundreds(n, full || end > 3) + ['', ' nghìn', ' triệu'][k]);
  }
  return out.join(' ');
}
/** Digits of any length as a whole number. */
function integer(digits) {
  let s = String(digits);
  if (/^0\d$/.test(s)) return `không ${DIGITS[s[1]]}`;
  s = s.replace(/^0+(?=\d)/, '');
  if (s === '0' || !s) return 'không';
  if (s.length <= 9) return groups(s, false);
  const rest = groups(s.slice(-9), true);
  return `${integer(s.slice(0, -9))} tỷ${rest && ` ${rest}`}`;
}
/** The digits after the decimal mark. */
function decimals(s) {
  const out = spell(s);
  return s.length > 1 && /[^0]5$/.test(s) ? out.replace(/năm$/, 'lăm') : out;
}
function number(s) {
  if (/^0\d+$/.test(s)) return spell(s);
  if (/^\d+(\.\d{3})+$/.test(s)) return integer(s.replaceAll('.', ''));
  const [whole, mark, part] = s.split(/([.,])/);
  return integer(whole) + (mark ? ` ${mark === '.' ? 'chấm' : 'phẩy'} ${decimals(part)}` : '');
}
const letterNames = (s) => [...s.toLowerCase()].map((c) => LETTERS[c] ?? DIGITS[c] ?? BELOW[c] ?? c).join(' ');

// -- the language of a text, and words that look Vietnamese ----------------------------------------

/** No Vietnamese letter and at least three words. Two are enough if neither is a Vietnamese syllable. */
export function isEnglish(text, vietnamese) {
  if (search(r(R`(?![\x00-\x7f])[${W}]`), text)) return false;
  const all = (text.match(/(?<![A-Za-z0-9_])[a-zA-Z]{2,}(?![A-Za-z0-9_])/g) ?? []).filter((w) => /[a-z]/.test(w));
  return all.length >= 3 || all.filter((w) => /^[a-z]*[aeiouy][a-z]*$/.test(w) && !vietnamese(w)).length >= 2;
}

const VOWELS = 'aáàảãạăắằẳẵặâấầẩẫậeéèẻẽẹêếềểễệiíìỉĩịoóòỏõọôốồổỗộơớờởỡợuúùủũụưứừửữựyýỳỷỹỵ';
const SYLLABLE = new RegExp(`^(?:(?:ngh|ng|nh|ch|gh|gi|kh|ph|th|tr|qu|[bcđdghklmnpqrstvx])(?=[${VOWELS}]))?[${VOWELS}]+(?:ch|ng|nh|[cmnpt])?$`);
const looksVietnamese = (w) => SYLLABLE.test(w.toLowerCase());

/** "tuoitre" -> "tuoi tre", "nguyenvana" -> "nguyen van a", in addresses: few syllables, and the longer one first. Null for other words. */
export function syllables(w) {
  const best = Array(w.length).fill(null).concat([[]]); // from each letter to the end
  for (let at = w.length - 1; at >= 0; at--) {
    for (let end = Math.min(w.length, at + 6); end > at; end--) {
      const first = w.slice(at, end);
      if (!best[end] || best[at]?.length <= best[end].length + 1 || (end - at === 1 && (end < w.length || first !== 'a'))) continue;
      if (plainSyllable(first)) best[at] = [first, ...best[end]];
    }
  }
  return best[0]?.length > 1 && w.length >= 3 * best[0].length ? best[0].join(' ') : null; // shorter ones: "ac ti on"
}

// -- addresses, paths, names of files and versions -------------------------------------------------

const ADDRESS = R`[\p{L}0-9.\-_~:/?#[\]@!$&'()*+,;=]`;
const TECHNICAL = [
  R`\b(?:https?|ftp)://${ADDRESS}+\b`, R`\bwww\.${ADDRESS}+\b`,
  R`\b[A-Za-z0-9][A-Za-z0-9.\-]*\.(?:com|vn|net|org|gov|edu|io|biz|info|dev|shop|app|tech|studio|online|store|ai|ly|me|gle|cc|co|tv|xyz|site|link|page|blog|news|pro)(?:[/?#]${ADDRESS}*)?\b`,
  R`(?<![${W}\\])\\\\[a-zA-Z0-9._\-]+(?:\\[\p{L}0-9._\-]+)*\\?`, R`(?<![${W}\\])\\[a-zA-Z0-9._\-]+(?:\\[\p{L}0-9._\-]+)+\\?`,
  R`(?<![${W}])/[a-zA-Z0-9._\-/]{2,}\b`, R`\b[a-zA-Z]:\\[a-zA-Z0-9._\\\-]+\b`,
  R`\b\w[a-zA-Z0-9._\-]*\.(?:txt|log|tar|gz|zip|sh|py|js|cpp|h|json|xml|yaml|yml|md|csv|pdf|docx|xlsx|exe|dll|so|config)\b`,
  R`\b[a-zA-Z][a-zA-Z0-9]*(?:[._\-][a-zA-Z0-9]+){2,}\b`, R`\b[a-fA-F0-9]{1,4}(?::[a-fA-F0-9]{1,4}){3,7}\b`,
].join('|').replaceAll('\\b', `(?:(?<=[${W}])(?![${W}])|(?<![${W}])(?=[${W}]))`);
const SAY = { '.': 'chấm', '/': 'gạch chéo', '\\': 'gạch chéo', '-': 'gạch nối', _: 'gạch dưới', ':': 'hai chấm', '?': 'hỏi chấm', '&': 'và', '=': 'bằng', '#': 'thăng', '@': 'a còng', '+': 'cộng' };
const SAY_IN_ENGLISH = { '.': 'dot', '/': 'slash', '\\': 'slash', '-': 'dash', _: 'underscore', ':': 'colon', '?': 'question mark', '&': 'and', '=': 'equals', '#': 'hash', '@': 'at', '+': 'plus' };

/** A word of an address in a Vietnamese sentence; `mail`: of one with "@", where numbers are read as numbers. */
function technicalWord(w, before, mail) {
  const low = w.toLowerCase(), parts = w.split(/(?<=[a-z])(?=[A-Z])/);
  if (/^\d+$/.test(w)) return mail ? integer(w) : spell(w);
  if (/[^\x00-\x7f]/.test(w)) return low;
  if (DOMAINS[low] && (before === '.' || /[a-z]/.test(w))) return DOMAINS[low];
  if (w === w.toUpperCase() && w.length <= 4) return letterNames(w);
  if (!/[aeiouy]/.test(low) || (before === '.' && FILES.has(low) && !/[aeiou]/.test(low))) return letterNames(low);
  if (parts.length > 1 && parts.every((x) => plainSyllable(x.toLowerCase()))) return parts.join(' ').toLowerCase(); // "LanAnh"
  return words.known(low) ? low : syllables(low) ?? low;
}
/** The same in an English sentence: short words and capitals are spelled. */
function englishWord(w, _, mail) {
  if (/^\d+$/.test(w)) return mail ? englishNumber(w) : spellInEnglish(w);
  const spelled = w.length === 1 || (!mail && (w.length === 2 || (w.length <= 4 && w === w.toUpperCase())));
  return spelled ? `<en>${[...w.toLowerCase()].join(' ')}</en>` : w.toLowerCase();
}
const LETTER = new Pattern(R`[\p{L}]`, 'u'), PIECES = new Pattern(R`[\p{L}\p{M}]+|\d+|[^\s\p{L}\p{M}\d]+`, 'gu');
function technical(text, english, mail) {
  const say = english ? SAY_IN_ENGLISH : SAY, word = english ? englishWord : technicalWord, parts = text.split(/([./:?&=_\-\\#@+ ])/);
  return parts.map((part, i) => {
    if (part.length === 1 && say[part]) return say[part]; // one sign, not "constructor"
    return (part.match(PIECES.for(part)) ?? []).map((w) => word(w, parts[i - 1], mail)).join(' ');
  }).filter(Boolean).join(' ');
}

const TECHNICAL_NAMES = (english) => [
  ['@', R`\<[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z|]{2,}\>`, 'g', (m) => keep(technical(m[0], english, true))],
  ['./\\_-:', TECHNICAL, 'giu', (m) => {
    if (/^[A-Za-z-]+$/.test(m[0]) && /[a-z]/.test(m[0]) && m[0].includes('-')) return m[0].replaceAll('-', ' ');
    const next = m.input[m.index + m[0].length] ?? '';
    return keep((!english && TERMS[m[0]]) || technical(m[0], english)) + (LETTER.for(next).test(next) ? ' ' : '');
  }],
  ['.', R`(?<!\.)\.(${oneOf(Object.keys(DOMAINS))})\>`, 'gi', (m) => ` chấm ${DOMAINS[m[1].toLowerCase()]}`], // "tên miền .vn"
];
const TERM = (english) => [
  [CAPITAL, R`\<(?:${oneOf(english ? ['arXiv', 'SaaS'] : longestFirst(TERMS))})\>`, 'g', (m) => keep(TERMS[m[0]])],
];
const BRAND = ['', R`\<(?:${longestFirst(BRANDS).map((k) => escaped(k).replace(/ /g, "\\s+")).join("|")})\>`, 'gi',
  (m) => keep(BRANDS[m[0].toLowerCase().replace(/\s+/g, ' ')])];
const NAMES = [
  [DIGIT, R`\<([a-z]+)([24])([a-z]+)\>`, 'g', (m) => `${m[1]} ${m[2] === "2" ? "two" : "four"} ${m[3]}`],
  ['/', R`\<(?:he/she|she/he|his/her|him/her|and/or|or/and|yes/no)\>`, 'gi', ([both]) => both.replace('/', ' ')],
  ['dD', R`(?<![A-Za-z])vnd\>`, 'gi', ' việt nam đồng '],
];

// -- numbers in English sentences ------------------------------------------------------------------

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function cardinal(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10) - 2] + (n % 10 ? ` ${ONES[n % 10]}` : '');
  const [size, name] = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand'], [100, 'hundred']].find(([s]) => n >= s);
  return `${cardinal(Math.floor(n / size))} ${name}${n % size ? ` ${cardinal(n % size)}` : ""}`;
}
const spellInEnglish = (s) => [...s].map((c) => ONES[c]).join(' ');
function englishNumber(s) {
  const [whole, part] = s.replaceAll(',', '').split('.');
  const said = /^0\d/.test(whole) || whole.length > 15 ? spellInEnglish(whole) : cardinal(+whole);
  return part === undefined ? said : `${said} point ${spellInEnglish(part)}`;
}
const ENGLISH_UNITS = { tb: 'terabytes', gb: 'gigabytes', mb: 'megabytes', kb: 'kilobytes', ghz: 'gigahertz', mhz: 'megahertz', khz: 'kilohertz', hz: 'hertz',
  kg: 'kilograms', km: 'kilometers', cm: 'centimeters', mm: 'millimeters', ml: 'milliliters', mah: 'milliamp hours', dpi: 'd p i', fps: 'f p s', mph: 'mile per hour' };
const ENGLISH = [
  [DIGIT, R`\<(\d{1,2}):([0-5]\d)\>`, 'g', (m) => `${cardinal(+m[1])} ${m[2] === "00" ? "o'clock" : m[2][0] === "0" ? `oh ${ONES[m[2][1]]}` : cardinal(+m[2])}`],
  ['%', R`(\d+(?:\.\d+)?)\s*%`, 'g', (m) => `${englishNumber(m[1])} percent`],
  ['$', R`\$\s*(\d+(?:,\d{3})*(?:\.\d+)?)`, 'g', (m) => `${englishNumber(m[1])} dollar${m[1] === "1" ? "" : "s"}`],
  [DIGIT, R`\<(\d+(?:\.\d+)?)\s*(${Object.keys(ENGLISH_UNITS).join("|")})\>`, 'gi', (m) => {
    const name = ENGLISH_UNITS[m[2].toLowerCase()];
    return `${englishNumber(m[1])} ${m[1] === "1" ? name.replace(/s$/, "") : name}`;
  }],
  ['/', R`\<(\d{1,4})/(\d{1,4})\>`, 'g', (m) => `${englishNumber(m[1])} slash ${englishNumber(m[2])}`],
  [DIGIT, R`\<(?=\d*[A-Za-z])(?=[A-Za-z]*\d)[A-Za-z0-9]+\>`, 'g', (m) => m[0].match(/[A-Za-z]+|\d+/g).join(' ')],
  ['-', R`(^|[\s(])-(\d)`, 'g', '$1minus $2'],
  ['+', R`\+\s*(\d)`, 'g', 'plus $1'],
  [DIGIT, R`\d+(?:,\d{3})*(?:\.\d+)?`, 'g', (m) => englishNumber(m[0])],
  ['.', R`([A-Za-z])\.([A-Za-z])`, 'g', '$1 dot $2'],
  ['&', ' & ', 'g', ' and '], ['+', R` \+ `, 'g', ' plus '], ['=', ' = ', 'g', ' equals '],
];

// -- long names ------------------------------------------------------------------------------------

function isMolecule(w) { // NaCl, CaCO3, but not CoCo
  const found = new Set();
  for (let i = 0; i < w.length; i++) {
    if (/\d/.test(w[i])) continue;
    const two = /[a-z]/.test(w[i + 1] ?? '') && ELEMENTS.has(w.slice(i, i + 2));
    if (!two && !ELEMENTS.has(w[i])) return false;
    found.add(two ? w[i] + w[++i] : w[i]);
  }
  return found.size > 1;
}
const UP = 'A-ZĐĂÂÊÔƠƯ', LOW = 'a-zđăâêôơư';
const ACRONYM = R`\<(?=[${LOW}0-9]*[${UP}])(?:[${UP}][${LOW}]?\d*){2,}(?:(?<=\d)[${LOW}]+)?\>`;
const camel = (english) => [CAPITAL, R`\<[a-zA-Z]{3,}\>`, 'g', ([w]) => { // "HelloWorld" -> "Hello World"
  if ((/[a-z]/.test(w) ? isMolecule(w) : search(r(ACRONYM), w)) || UNITS[w.toLowerCase()]) return w;
  const parts = w.split(/(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/);
  return parts.length === 1 ? w : parts.map((part) => (!english && SHORT_FORMS[part]) || part).join(' ');
}];

// -- signs, Roman numerals, what is left of numbers and units ---------------------------------------

const isUnit = (u) => u.toLowerCase() in UNITS;
const unit = (u) => keepEnglish(UNITS[u] ?? UNITS[u.toLowerCase()]);
const plainWord = (w) => w.replace(/^[ ,.!?;()[\]{}]+|[ ,.!?;()[\]{}]+$/g, '').toLowerCase();
const wordsOf = (text) => text.split(/\s+/).filter(Boolean);
const ROMAN = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
const roman = (s) => integer([...s].reduce((sum, c, i) => sum + (ROMAN[c] < ROMAN[s[i + 1]] ? -ROMAN[c] : ROMAN[c]), 0));
const afterLead = (m) => (ROMAN_LEADS.has(plainWord(wordsOf(m.input.slice(0, m.index)).at(-1) ?? '')) ? ` ${roman(m[0])} ` : m[0]);
// What rules.js has not seen because no space stands before it: "thứ 6,13h10", "cao:1m75". Not in English.
const plainInteger = (s) => integer(String(Number(s)));
const LEFT_OVER = [
  ['hHg', R`\<(\d{1,3})[hHg]([0-5]\d)(?:[pm]|\s*phút)?\>`, 'g', (m) => `${plainInteger(m[1])} giờ ${plainInteger(m[2])} phút`],
  ['m', R`\<(\d+)m([1-9]|\d\d)\>`, 'g', (m) => `${integer(m[1])} mét ${m[2][0] === '0' ? spell(m[2]) : integer(m[2])}`],
  ['t', R`\<(\d+)tr([1-9]?)\>`, 'g', (m) => `${integer(m[1])} triệu${m[2] && ` ${integer(m[2])} trăm nghìn`}`],
  ['.', R`\<(0?[1-9]|[12]\d|3[01])\.(0?[1-9]|1[0-2])\.(\d{4})\>`, 'g', (m) => `ngày ${plainInteger(m[1])} tháng ${plainInteger(m[2])} năm ${integer(m[3])}`],
  ['-−', R`(?<![\p{L}\d])[\-−](?=\d)`, 'gu', ' âm '],
];
const REST = [
  [DIGIT, R`\<(\d)(?=[A-Z][a-z]|[A-Z][A-Z]?\d|[A-Z][A-Z][a-z])`, 'g', '$1 '],
  ['−', R`(?<=\S)\s+−\s+(?=\S)`, 'g', ' trừ '],
  ['-–—', R`(?<=\s)[–\-—](?=\s)`, 'g', ','],
  [DIGIT, R`(?<![a-zA-Z\d.,])(\d+)\s*(${oneOf(longestFirst(UNITS))})\>`, 'gi', (m) => (/^[A-Z]$/.test(m[2]) ? m[0] : `${integer(m[1])} ${unit(m[2])}`)],
  ['/', R`\<([a-zμµ]+)/([a-z]+)\>`, 'gi', (m) => (isUnit(m[1]) && isUnit(m[2]) ? `${unit(m[1])} trên ${unit(m[2])}` : m[0])],
  ['', R`\<(km|cm|mm|kg|mg|ph|mmhg|cmh2o)\>`, 'gi', (m) => ` ${unit(m[1])} `],
  ['|', R`\|(\S(?:[^|]*\S)?)\|`, 'g', ' giá trị tuyệt đối của $1 '],
  ['IVXLCDM', R`\<(?:[IVX]|(?=[IVXLCDM]{2,})(?:M{0,4}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3}))(?<=[IVXLCDM]))\>(?!['’])`, 'g', afterLead],
  ['.', R`(?<![\d.])\d+(?:\.\d{3})+(?![\d.])`, 'g', (m) => m[0].replaceAll('.', '')],
  [DIGIT, R`(?<!\d)\d{7,}(?!\d)`, 'g', (m) => ` ${spell(m[0])} `],
  [DIGIT, R`\<(\d+)([a-zA-Z])\>`, 'g', (m) => `${number(m[1])} ${LETTERS[m[2].toLowerCase()]}`],
  [DIGIT, R`\<([a-zA-Z])(\d+)\>`, 'g', (m) => `${LETTERS[m[1].toLowerCase()]} ${integer(m[2])}`],
  ['“”„', '[“”„]', 'g', ''],
  ["‘’'", R`(^|[\s.,!?;:])[‘’']+|[‘’']+($|[\s.,!?;:])`, 'g', '$1 $2'],
  ['‘’', '[‘’]', 'g', "'"],
  ['&', R`\<([a-z]{1,4})\s*&\s*([a-z]{1,4})\>`, 'gi', (m) => {
    const say = (x) => keep(`<en>${[...x.toLowerCase()].join(' ')}</en>`);
    return ENGLISH_PAIRS.has((m[1] + m[2]).toUpperCase()) ? ` ${say(m[1])} and ${say(m[2])} ` : m[0];
  }],
  ['', R`[^\x00-\x7f]|[&+=#><\/*^~%$@]`, 'g', ([c]) => { const name = SIGNS[c] ?? ABOVE[c] ?? BELOW[c]; return name ? ` ${name} ` : c; }],
  ['([{', R`[([{]\s*(.*?)\s*[)\]}]`, 'g', ', $1, '],
  ['([{}])', R`[[\](){}]`, 'g', ' '],
  ['°', '°', 'g', ' độ '],
];
const LAST = [
  [':;', '[:;]', 'g', ', '],
  ['', R`[^a-zA-Z0-9\sÀ-ÃÈ-ÊÌÍÒ-ÕÙÚÝà-ãè-êìíò-õùúýĂăĐđĨĩŨũƠơƯưẠ-ỹ.,!?_'’-]`, 'g', ' '],
  [DIGIT, R`(?<!\d)(\d+(?:,\d+|(?:\.\d{3})+(?!\d)|\.\d+)?)(?!\d)`, 'g', (m) => ` ${number(m[1])} `],
];

function acronym(s, english) {
  const low = s.toLowerCase(), foreign = `<en>${[...low].join(" ")}</en>`;
  if (/^\d+$/.test(s)) return s;
  if (READ_AS_WORDS.has(s)) return low;
  if (ENGLISH_LETTERS.has(s)) return keep(foreign);
  if (/^(?:VTV|VTC|HTV|EU|QĐ|VAT|ROI)$/.test(s)) return english ? keep(foreign) : letterNames(s);
  if (/[^\x00-\x7f₀-₉]/.test(s)) return looksVietnamese(s) ? low : letterNames(s);
  if (/[a-z\d₀-₉]/.test(s)) return letterNames(s);
  if (looksVietnamese(s) && words.vietnamese(low)) return low;
  return !english ? letterNames(s) : s.length < 4 || /[AEIOUY]/.test(s) || words.known(low) ? low : keep(foreign); // "WARNING"
}
/** Acronyms, but not in a sentence that is all capitals. */
const acronyms = (text, english) => text.split(/([.!?]+(?:\s+|$)|\n+)/).map((part, i) => {
  if (i % 2) return part;
  const all = part.split(/\s+/).filter((w) => LETTER.for(w).test(w));
  return all.length && !all.some((w) => /[\p{N}\p{Ll}]/u.test(w)) ? part : apply([[CAPITAL, ACRONYM, 'g', (m) => acronym(m[0], english)]], part);
}).join('');

/** "Vâng. Đúng rồi ạ." -> "vâng, đúng rồi ạ.": one or two words are not a sentence. */
function joinShort(text) {
  let from = 0;
  return text.replace(/\.(\s+|$)/g, (m, space, at) => {
    const n = wordsOf(text.slice(from, at)).length;
    from = at + m.length;
    return n && n <= 2 && from < text.length ? `,${space}` : m;
  });
}

// -- before and after ------------------------------------------------------------------------------

const EMPHASIS = ['***', '**', '*', '~~', '___', '__', '_'].map((mark) => [mark[0],
  R`(^|[^\p{L}\p{N}*_~])${escaped(mark)}(${mark[0] === "_" ? R`[^\s_](?:[^_\n]*?[^\s_])?` : R`\S(?:[^\n]*?\S)?`})${escaped(mark)}(?![\p{L}\p{N}*_~])`, 'gu', '$1$2']);
const MARKDOWN = [
  ['[', R`!?\[([^\]\n]+)\]\([^)\s]+(?:\s+"[^"]*")?\)`, 'g', '$1'],
  ['-*_', R`^[ \t]*(?:-(?:[ \t]*-){2,}|\*(?:[ \t]*\*){2,}|_(?:[ \t]*_){2,})[ \t]*$`, 'gm', ''],
  ['#', R`^[ \t]{0,3}#{1,6}[ \t]+`, 'gm', ''],
  ['>', R`^[ \t]*>[ \t]*([\p{L}])`, 'gmu', '$1'],
  ['-*+', R`^[ \t]*[-*+][ \t]+`, 'gm', ''],
  ...EMPHASIS,
];
function clean(text) {
  text = text.replace(/[\u00ad\u200b\u200c]/g, ' ').replace(/[\u034f\u180e\u2060\ufeff\u200d]/g, '').replace(/⟨/g, '(').replace(/⟩/g, ')')
    .replace(/℃/g, '°C').replace(/℉/g, '°F').replace(/[^\S\t\n\r]|[\v\f\x1c-\x1f\x85]/g, ' ');
  text = apply(MARKDOWN, text.normalize('NFC'));
  if (/[^\x00-\x7f]/.test(text)) { // foreign letters without their accents
    text = text.replace(/[^\x00-\x7fÀ-ÃÈ-ÊÌÍÒ-ÕÙÚÝà-ãè-êìíò-õùúýĂăĐđĨĩŨũƠơƯưẠ-ỹ]/gu, (c) => {
      const parts = c.normalize('NFD');
      return PLAIN[c] ?? (parts.length > 1 && /^[A-Za-z]/.test(parts) ? parts.replace(/[\u0300-\u036f]/g, '') : c);
    }).replace(/[․‥…]/g, '.').replace(/(?<!\s)−|−(?!\s)/g, '-');
  }
  return sub(r(R`\<ln\>`), 'log', text);
}

/** `word` tells about a word in small letters: is it `vietnamese`, is it `known`, which means that it stands in text.bin. */
export function normalizeNumbers(text, word) {
  [words, kept] = [word, []];
  let t = clean(text).trim();
  const english = isEnglish(t.replace(/<en>.*?<\/en>/gis, ' 0 '), word.vietnamese);
  t = t.replace(/<en>.*?<\/en>/gis, keep);
  if (/[@./\\_:-]\S/.test(t)) t = apply(ADDRESSES[+english], t);
  t = apply(NAMED[+english], t);
  if (english) t = apply(ENGLISH, t);
  t = apply(MAIN[+english], t);
  t = apply(LAST, acronyms(t, english));
  if (!english) { // single letters
    t = sub(r(R`(?<!['])\<([a-zA-Z])(?!['’][${W}])\>(\.?)`), (m) => {
      const name = LETTERS[m[1].toLowerCase()];
      return m[2] && /[A-Z]/.test(m[1]) && m.index + m[0].length < m.input.length ? ` ${name} ` : ` ${name}${m[2]} `;
    }, t);
  }
  t = t.replace(/(\d+)\.(\d+)/g, '$1 chấm $2').toLowerCase();
  t = t.replace(/[_-]/g, ' ').replace(/\.[\s.]*\./g, '.').replace(/([!?])[!?\s]*[!?]/g, '$1').replace(/[ \t\xa0]+/g, ' ')
    .replace(/,\s*,/g, ',').replace(/,\s*([.!?;])/g, '$1').replace(/\s+([,.!?;:])/g, '$1')
    .replace(/[.,!?;:](?:[ \t]*[.,!?;:])+/g, (m) => (/[.!?]/.exec(m) ?? m)[0]).replace(/([.,!?;:])([^\s\d<])/g, '$1 $2');
  for (let i = kept.length; i--; ) t = t.replaceAll(maskOf(i), () => kept[i]);
  t = joinShort(t.replace(/^[,;:\s]+/, '')).replace(/[ \t\xa0]+/g, ' ').replace(/[,;:\s]+$/, '');
  if (!t) return '';
  if (wordsOf(t).length < 5) return `${t.replace(/[.,!?;:\s]+$/, "")}.`;
  return /[.!?]$/.test(t) ? t : `${t}.`;
}
const maskOf = (i) => `mask${String(i).padStart(4, "0").replace(/\d/g, (d) => "abcdefghij"[d])}mask`;

// In sentences of any other language, and in English ones.
const ADDRESSES = [TECHNICAL_NAMES(false), TECHNICAL_NAMES(true)];
const NAMED = [false, true].map((english) => [...TERM(english), ...(english ? [] : [BRAND]), ...NAMES]);
const MAIN = [false, true].map((english) => [camel(english), ...(english ? [] : [BRAND, ...LEFT_OVER]), ...REST]);
