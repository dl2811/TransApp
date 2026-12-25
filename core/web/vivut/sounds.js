/** Recorded sounds of a voice, such as laughter, which fit to the speech around them. */
import { HOP } from './engine.js';

const LOUD = 1e-4; // the power of a frame of speech, mostly; pauses have less
const MEMORY = 240; // frames of speech that the loudness of a recording is fitted to: 3 s

/** An opened file sounds-<voice>.bin -> `{ takes: name -> [audio], level }`, each from slight to strong. */
export function readSounds({ info, names, tensor }) {
  const takes = {}, number = (name) => Number(name.split('_').at(-1));
  for (const file of [...names].sort((a, b) => number(a) - number(b))) {
    const { data } = tensor(file), n = Math.min(120, data.length >> 1);
    for (let i = 0; i < n; i++) { // begin and end softly
      data[i] *= i / (n - 1);
      data[data.length - 1 - i] *= i / (n - 1);
    }
    (takes[file.replace(/_\d+$/, '')] ??= []).push(data);
  }
  const laughs = takes.cuoi ?? [];
  if (laughs.length > 3) Object.assign(takes, { cuoi_nhe: laughs.slice(0, 2), cuoi: laughs.slice(1, -1), cuoi_to: laughs.slice(-2) });
  return { takes, level: info.level };
}

/** Plays the recordings of a voice in turn, as loud as the speech before them. */
export class Recorder {
  constructor() {
    this.used = 0;
    this.power = []; // of the last seconds of speech, by frames
  }

  hear(audio) {
    for (let f = 0; f + HOP <= audio.length; f += HOP) {
      let sum = 0;
      for (let i = f; i < f + HOP; i++) sum += audio[i] * audio[i];
      this.power.push(sum / HOP);
    }
    this.power = this.power.slice(-MEMORY);
  }

  play({ takes, level }, name) {
    const loud = this.power.filter((p) => p > LOUD), now = Math.sqrt(loud.reduce((a, b) => a + b, 0) / loud.length);
    const gain = now && level ? Math.min(Math.max(now / level, 0.5), 2) : 1;
    this.used++;
    return takes[name][this.used % takes[name].length].map((x) => x * gain);
  }
}
