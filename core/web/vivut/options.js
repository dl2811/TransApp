/** What can be asked for, under all the names that people have for it. */
import { slug } from './tags.js';

const ENGLISH = new Map(Object.entries({ happy: 'vui', caring: 'an_can', sad: 'buon', surprised: 'ngac_nhien', urgent: 'gap', annoyed: 'buc' }));
const NO_MOOD = new Set(['', 'neutral', 'binh_thuong']);
const INNER = new Set(['markdown', 'pause', 'patient']); // of live.js and core.js, not for people

/** A name that nobody knows is a mistake: better an error than speech as if nothing had been asked for. */
export function noOthers(rest, known) {
  const [name] = Object.keys(rest).filter((name) => !INNER.has(name));
  if (name !== undefined) throw new TypeError(`Unknown option "${name}". There are ${known}.`);
}

/** "Mai Anh", "mai-anh" and "vf_mai_anh" -> "mai-anh". */
export const voiceId = (name) => slug(name).replace(/^v[fm]_/, '').replaceAll('_', '-');

/**
 * `{ voice: "mai-anh", mood: "an_can", speed, pitch, phrasing }` for the wishes of a caller, or an error that
 * says what there is. `voices` is the list that people see. A `phrasing` of null is what suits the voice.
 */
export function resolve(voices, { voice, mood, speed = 1, pitch = 0, phrasing = null, ...rest } = {}) {
  noOthers(rest, 'voice, mood, speed, pitch, phrasing and signal, as in { voice: "adam", speed: 1.2 }');
  const name = voice?.id ?? voice ?? voices[0].id;
  const own = voices.find((v) => v.id === voiceId(name) || voiceId(v.name) === voiceId(name));
  if (!own) throw new RangeError(`Unknown voice "${name}". Available: ${voices.map((v) => v.id).join(', ')}.`);
  let feeling = slug(mood ?? '');
  feeling = NO_MOOD.has(feeling) ? '' : ENGLISH.get(feeling) ?? feeling;
  if (feeling && !own.moods.includes(feeling.replaceAll('_', '-'))) {
    throw new RangeError(`The voice ${own.id} has no mood "${mood}". Available: ${own.moods.join(', ') || 'none'}.`);
  }
  if (typeof speed !== 'number' || !(speed >= 0.5 && speed <= 2)) throw new RangeError(`speed must be a number from 0.5 to 2, not ${speed}.`);
  if (typeof pitch !== 'number' || !(Math.abs(pitch) <= 10)) throw new RangeError(`pitch must be a number of semitones from -10 to 10, not ${pitch}.`);
  if (phrasing !== null && !(typeof phrasing === 'number' && phrasing >= 0 && phrasing <= 1)) {
    throw new RangeError(`phrasing must be a number from 0 (no added pauses) to 1, not ${phrasing}.`);
  }
  return { ...rest, voice: own.id, mood: feeling, speed, pitch, phrasing };
}
