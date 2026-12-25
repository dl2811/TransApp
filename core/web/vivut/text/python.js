// What rules.js uses of Python: regular expressions and a few functions.
import { isCommon, Pattern } from './letters.js';

const known = new Map();
/** A pattern by its source, see letters.js. */
export function r(source, flags = 'g') {
  const key = flags + source;
  let found = known.get(key);
  if (!found) {
    if (known.size > 3000) known.clear(); // some patterns contain words of the text
    known.set(key, (found = new Pattern(source, flags)));
  }
  return found;
}

/** re.sub: `to` is a function of the match, or a text with $1, $2. A group that took no part is empty. */
export function sub(pattern, to, text, common = isCommon(text)) {
  const make = typeof to === 'function' ? to : to.includes('$') ? (m) => to.replace(/\$(\d)/g, (_, i) => m[i] ?? '') : () => to;
  const found = pattern.for(text, common);
  let out = '', from = 0;
  for (let m; (m = found.exec(text)); ) {
    out += text.slice(from, m.index) + make(m);
    from = m.index + m[0].length;
    if (!m[0]) found.lastIndex++;
  }
  return from || out ? out + text.slice(from) : text;
}
export const search = (pattern, text) => pattern.for(text).exec(text);
export const match = (pattern, text) => search(r(`^(?:${pattern.source})`, pattern.flags), text);
export const fullmatch = (pattern, text) => search(r(`^(?:${pattern.source})$`, pattern.flags), text);
/** The matches; if the pattern has a group, what is in it, and lists if it has several. */
export function findall(pattern, text) {
  const found = [...text.matchAll(pattern.for(text))], groups = found[0]?.length - 1;
  return found.map((m) => (groups > 1 ? m.slice(1).map((g) => g ?? '') : m[groups || 0] ?? ''));
}
export const splitAt = (pattern, text) => text.split(pattern.for(text));

/**
 * The rules one after the other: [need, source, flags, replacement, shapes]. Most texts need only a few of them, and the
 * patterns of the others are not even built. `need` has groups of characters, and every match has one of each group;
 * `signs` gives the characters of a text, and some that stand for more ("a known short form"). `shapes` has stretches of
 * one to three characters, "kg|km" or "0/0", and every match has one of them, see tools/python_to_js.py.
 */
export function apply(rules, text, signs = (t) => new Set(t)) {
  let found = signs(text), common = isCommon(text), seen = 0;
  for (const [need, source, flags, to, shapes] of rules) {
    if (need && !groups(need).every((group) => group.some((c) => found.has(c)))) continue;
    if (shapes) {
      if (!seen || seen !== looks) seen = look(text); // a replacement may have looked at another text
      if (!fits(shapes, seen)) continue;
    }
    const after = sub(r(source, flags), to, text, common);
    if (after !== text) [text, found, common, seen] = [after, signs(after), isCommon(after), 0];
  }
  return text;
}
const once = (make, made = new Map()) => (key) => made.get(key) ?? made.set(key, make(key)).get(key);
const groups = once((need) => need.split(' ').map((group) => [...group]));
const hashes = once((shapes) => shapes.split('|').map((s) => hash(...[0, 0, ...[...s].map((c) => c.charCodeAt(0))].slice(-3))));

const SEEN = new Uint32Array(1 << 16); // which look at a text has found a shape last. If two shapes share a place, a rule is tried in vain
let looks = 0;
const hash = (a, b, c) => (Math.imul(a, 0x2f0b4c47) ^ Math.imul(b, 0x6f4f2a35) ^ Math.imul(c, 0x9e3779b1)) >>> 16;
/** Whether the text of this look has one of these stretches. */
export const fits = (shapes, seen) => hashes(shapes).some((h) => SEEN[h] === seen);
/** Remembers all stretches of a text, as it is and in small letters. Every digit is "0", white space is " ". */
export function look(text) {
  looks++;
  const small = text.toLowerCase();
  for (const form of small === text ? [text] : [text, small]) {
    for (let i = 0, a = 0, b = 0; i < form.length; i++) {
      let c = form.charCodeAt(i);
      if (c >= 48 && c < 58) c = 48;
      else if ((c >= 9 && c < 14) || c === 160 || (c > 5000 && /\s/.test(form[i]))) c = 32;
      SEEN[hash(0, 0, c)] = SEEN[hash(0, b, c)] = SEEN[hash(a, b, c)] = looks;
      a = b;
      b = c;
    }
  }
  return looks;
}

export const has = (all, x) => (typeof all === 'string' || Array.isArray(all) ? all.includes(x) : all instanceof Set ? all.has(x) : Object.hasOwn(all, x));
export const get = (table, key, otherwise = null) => (Object.hasOwn(table, key) ? table[key] : otherwise);
export const isdisjoint = (all, list) => ![...list].some((x) => all.has(x));
export const sum = (list) => list.reduce((a, b) => a + Number(b), 0);
export const any = (list) => list.some(Boolean);
export const all = (list) => list.every(Boolean);
export const zip = (a, b) => [...a].slice(0, b.length).map((x, i) => [x, b[i]]);
export const enumerate = (list) => [...list].map((x, i) => [i, x]);
export const isascii = (text) => !/[^\x00-\x7f]/.test(text);
export const islower = (text) => text === text.toLowerCase() && text !== text.toUpperCase();
export const isupper = (text) => text === text.toUpperCase() && text !== text.toLowerCase();
export const isdigit = (text) => /^\p{Nd}+$/u.test(text);
export const isalpha = (text) => /^\p{L}+$/u.test(text);
export const isalnum = (text) => /^[\p{L}\p{N}]+$/u.test(text);
export const removeprefix = (text, start) => (text.startsWith(start) ? text.slice(start.length) : text);
export const removesuffix = (text, end) => (end && text.endsWith(end) ? text.slice(0, -end.length) : text);
export const count = (text, part) => text.split(part).length - 1;
export const find = (text, part) => text.indexOf(part);
export const zfill = (text, width) => text.padStart(width, '0');
const SPACE = ' \t\n\r\v\f\x1c\x1d\x1e\x1f\x85\xa0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000';
export const split = (text, by) => (by === undefined ? text.split(new RegExp(`[${SPACE}]+`)).filter(Boolean) : text.split(by));
export function rstrip(text, signs = SPACE) {
  let end = text.length;
  while (end && signs.includes(text[end - 1])) end--;
  return text.slice(0, end);
}
export function lstrip(text, signs = SPACE) {
  let start = 0;
  while (start < text.length && signs.includes(text[start])) start++;
  return text.slice(start);
}
export const strip = (text, signs) => lstrip(rstrip(text, signs), signs);
