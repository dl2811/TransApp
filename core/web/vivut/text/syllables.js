/**
 * A Vietnamese syllable -> its tokens, from the spelling alone: [onset] [w glide] <tone> nucleus [-coda],
 * "toàn" -> t̪ w <huyen> aː -n. See textnorm_vi.py for the reasons of this order.
 */

const ONSETS = table(`b b|c k|ch ʧ|d z|đ ɗ|g ɣ|gh ɣ|gi z|h h|k k|kh x|l l|m m|n n|ng ŋ|ngh ŋ|nh ɲ|p p|ph f|q k
  |qu k w|r ɹ|s s|t t̪|th t|tr ʧ|v v|x s`);
// The letters after the onset, without their tone: [glide] nucleus [coda].
const RIMES = table(`a aː|ă aː|â əː|ai aː -j|am aː -m|an aː -n|ang aː -ŋ|anh ĕ -ɲ|ao aː -w|au a -w|ay a -j|ăm a -m|ăn a -n|ăng a -ŋ
  |âm ə -m|ân ə -n|âng ə -ŋ|âu ə -w|ây ə -j|e ɛ|em ɛ -m|en ɛ -n|eng ɛ -ŋ|eo ɛ -w|ê e|êm e -m|ên e -n|êng e -ŋ|ênh e -ɲ|êu e -w
  |i i|ia iə|iêm iɛ -m|iên iɛ -n|iêng iɛ -ŋ|iêu iɛ -w|im i -m|in i -n|ing i -ŋ|inh i -ɲ|iu i -w|o ɔ|oi ɔ -j|om ɔ -m|on ɔ -n|ong ɔ -ŋ
  |oa w aː|oai w aː -j|oam w aː -m|oan w aː -n|oang w aː -ŋ|oanh w ĕ -ɲ|oao w aː -w|oay w a -j|oăm w a -m|oăn w a -n|oăng w a -ŋ
  |oe w ɛ|oem w ɛ -m|oen w ɛ -n|oeo w ɛ -w|oong w ɔ -ŋ|ô o|ôi o -j|ôm o -m|ôn o -n|ông o -ŋ|ơ əː|ơi əː -j|ơm əː -m|ơn əː -n
  |u u|ua uə|ui u -j|um u -m|un u -n|ung u -ŋ|uôi uə -j|uôm uə -m|uôn uə -n|uông uə -ŋ|uân w ə -n|uâng w ə -ŋ|uây w ə -j
  |uê w e|uên w e -n|uênh w e -ɲ|uơ w əː|uơi w əː -j|uy w i|uya w iə|uyên w iɛ -n|uyn w i -n|uynh w i -ɲ|uyu w i -w
  |ư y|ưa yə|ưi y -j|ưm y -m|ưn y -n|ưng y -ŋ|ưu i -w|ươi yə -j|ươm yə -m|ươn yə -n|ương yə -ŋ|ươu yə -w
  |y i|yn i -n|ynh i -ɲ|yêm iɛ -m|yên iɛ -n|yêng iɛ -ŋ|yêu iɛ -w|yu i -w|ac aː -c|ach ĕ -c|ap aː -p|at aː -t|ăc a -c|ăk a -c|ăp a -p|ăt a -t
  |âc ə -c|âp ə -p|ât ə -t|ec ɛ -c|ep ɛ -p|et ɛ -t|êch e -c|êp e -p|êt e -t|ic i -c|ich i -c|ip i -p|it i -t|iêc iɛ -c|iêp iɛ -p|iêt iɛ -t
  |oc ɔ -k|op ɔ -p|ot ɔ -t|oac w aː -c|oach w ĕ -c|oap w aː -p|oat w aː -t|oăc w a -c|oăt w a -t|oet w ɛ -t|ooc w ɔ -k|ôc o -k|ôp o -p|ôt o -t
  |ơp əː -p|ơt əː -t|uc u -c|up u -p|ut u -t|uât w ə -t|uêch w e -c|uôc uə -c|uôt uə -t|uych w i -c|uyp w i -p|uyt w i -t|uyêt w iɛ -t
  |ưc y -c|ưt y -t|ươc yə -c|ươp yə -p|ươt yə -t|yt i -t|yêt iɛ -t`);
const TONES = { '': '<ngang>', '\u0300': '<huyen>', '\u0301': '<sac>', '\u0309': '<hoi>', '\u0303': '<nga>', '\u0323': '<nang>' };
const CHECKED = { '<sac>': '<sac_nhap>', '<nang>': '<nang_nhap>' }; // before a final p, t, c, ch
const VOWELS = new Map(); // "ắ" -> ["ă", "<sac>"]
for (const vowel of 'aăâeêioôơuưy') {
  for (const [mark, tone] of Object.entries(TONES)) VOWELS.set((vowel + mark).normalize('NFC'), [vowel, tone]);
}

function table(text) {
  return new Map(text.split('|').map((row) => row.trim().split(' ')).map(([key, ...tokens]) => [key, tokens]));
}

const ONSET = /^(?:ngh?|nh|ch|gh|gi(?=[aeouăâêôơư])|kh|ph|qu|th|tr|[bcdđghklmnpqrstvx])?/;

/** A word without its tone mark, the tone, and which letter has the mark; null if it has two. */
function toneOf(word) {
  let bare = '', tone = '<ngang>', at = -1;
  for (const c of word) {
    const [vowel, mark] = VOWELS.get(c) ?? [c, '<ngang>'];
    if (mark !== '<ngang>') {
      if (at >= 0) return null;
      [tone, at] = [mark, bare.length];
    }
    bare += vowel;
  }
  return { bare, tone, at };
}

/** The tokens of a word in small letters, or null if it is not spelled like a Vietnamese syllable. */
export function syllable(word) {
  const found = toneOf(word);
  if (!found) return null;
  let { bare, tone } = found, [onset] = ONSET.exec(bare), rime = bare.slice(onset.length);
  if (onset === 'gi' && (!RIMES.has(rime) || rime === 'êng' || rime === 'êt')) rime = 'i' + rime; // giếng, giết: i-ê
  if (onset === 'g' && rime[0] === 'i') onset = 'gi'; // gì, gìn
  if (onset === 'qu' && rime[0] === 'ô') [onset, rime] = ['q', 'u' + rime]; // quốc
  const tokens = RIMES.get(rime);
  if (!tokens) return null;
  if (/^-[ptck]$/.test(tokens.at(-1))) {
    tone = CHECKED[tone];
    if (!tone) return null;
  }
  const at = tokens[0] === 'w' ? 1 : 0;
  // The long o of "moóc" and "goòng" has a w too: that is how the voice has learnt it. Without a tone mark ("xoong") it has not.
  const glide = at && onset !== 'qu' && !(rime === 'oong' && tone === '<ngang>') ? ['w'] : [];
  return [...(ONSETS.get(onset) ?? []), ...glide, tone, ...tokens.slice(at)];
}

/** Whether the tone mark stands on the right vowel: in "hoá" and "hóa", but not in "đựơc", "qúy", "hòan". */
export function wellPlaced(word) {
  const { bare, at } = toneOf(word) ?? { at: -1 };
  if (at < 0) return true;
  const start = ONSET.exec(bare)[0].length, [vowels] = /^[aăâeêioôơuưy]*/.exec(bare.slice(start)), k = at - start;
  const special = Math.max(...[...'ăâêôơư'].map((c) => vowels.lastIndexOf(c)));
  if (special >= 0) return k === special;
  if (start + vowels.length < bare.length) return k === vowels.length - 1;
  return /^(?:oa|oe|uy)$/.test(vowels) ? k >= 0 : k === (vowels.length === 3 ? 1 : 0);
}

const PLAIN_RIMES = new Set([...RIMES.keys()].map((rime) => rime.normalize('NFD').replace(/[\u0300-\u036f]/g, '')));
/** Whether a word without any marks can be a Vietnamese syllable: "tuoi", "viet", but not "tuoit" or "ge". */
export function plainSyllable(word) {
  const [onset] = ONSET.exec(word), rime = word.slice(onset.length), front = /^[eiy]/.test(rime);
  if (/^(?:c|g|ng)$/.test(onset) ? front && !(onset === 'g' && rime[0] === 'i') : /^(?:k|gh|ngh)$/.test(onset) && !front) return false;
  return PLAIN_RIMES.has(onset === 'gi' && !rime ? 'i' : rime);
}
