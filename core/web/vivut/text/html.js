/**
 * HTML in a text is not read: "<b>", "<br/>", "<a href=...>". But "<" and ">" are in "x<y và y>z", and so is
 * "<A>", one of several answers. The same patterns as in src/vivut/text/split.py.
 */
import { Pattern } from './letters.js';

const LONGER = 'abbr|article|aside|audio|big|blockquote|body|br|break|button|caption|center|cite|code|col|dd|del|details|dfn|div|dl|dt|em|figcaption|'
  + 'figure|font|footer|form|h[1-6]|head|header|hr|html|iframe|img|input|ins|kbd|label|li|link|main|mark|meta|nav|ol|option|pre|samp|script|section|select|'
  + 'small|source|span|speak|strike|strong|style|sub|summary|sup|svg|table|tbody|td|textarea|tfoot|th|thead|time|title|tr|tt|ul|var|video|wbr';
const anyCase = (names) => names.replace(/[a-z]/g, (c) => `[${c}${c.toUpperCase()}]`);
/** The names of tags as a part of a pattern, in small and large letters. One letter alone only counts in small, but for a link. */
export const HTML_NAMES = `[abipqsu]|A(?=\\s+${anyCase('href')}\\s*=)|${anyCase(LONGER)}`;
const HTML = `(?:</(?:[abipqsuA]|${anyCase(LONGER)})\\s*>|<(?:${HTML_NAMES})(?:\\s+[a-zA-Z:-]+\\s*=[^<>\\n]*)?\\s*/?>)`;
const TAG = new RegExp(HTML, 'g'), NO_TAG = new RegExp(`(?!${HTML})<(?=/?[a-zA-Z])`, 'g');

// "<https://vivut.org>" and "<lan@vivut.org>" lose the brackets that Markdown wants for them.
const LINK = new Pattern(String.raw`<(https?://[^\s<>]+|[\p{L}\p{N}_.+\-]+@[\p{L}\p{N}_\-]+(?:\.[\p{L}\p{N}_\-]+)+)>`, 'gu');
const bareLinks = (text) => text.replace(LINK.for(text), ' $1 ');

/** The text with a space for every tag, and with links that have no brackets. */
export const withoutHtml = (text) => bareLinks(text).replace(TAG, ' ');

/** The same links, and a space behind every "<" before a letter that begins no tag, so that no pattern takes it for one. */
export const spareSigns = (text) => bareLinks(text).replace(NO_TAG, '< ');
