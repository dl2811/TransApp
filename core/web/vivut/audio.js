/** The sound that comes out: samples that know how to be saved and played. */

/** A WAV file: 16 bits, one channel. */
export function wavOf(samples, rate) {
  const bytes = new Uint8Array(44 + 2 * samples.length), view = new DataView(bytes.buffer);
  const word = (at, text) => [...text].forEach((c, i) => (bytes[at + i] = c.charCodeAt(0)));
  word(0, 'RIFF');
  view.setUint32(4, 36 + 2 * samples.length, true);
  word(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // channels
  view.setUint32(24, rate, true);
  view.setUint32(28, 2 * rate, true); // bytes per second
  view.setUint16(32, 2, true); // and per sample
  view.setUint16(34, 16, true);
  word(36, 'data');
  view.setUint32(40, 2 * samples.length, true);
  for (let i = 0, at = 44; i < samples.length; i++, at += 2) {
    view.setInt16(at, Math.round(32767 * Math.max(-1, Math.min(1, samples[i]))), true);
  }
  return bytes;
}

/** Speech: `samples` are 32-bit floats from -1 to 1, one channel, `sampleRate` of them per second. */
export class Audio {
  constructor(samples, sampleRate, words = []) {
    this.samples = samples;
    this.sampleRate = sampleRate;
    this.words = words;
  }

  /** Seconds. */
  get duration() {
    return this.samples.length / this.sampleRate;
  }

  /** A WAV file: a Blob in browsers, a Uint8Array elsewhere, or what is asked for: "blob" or "bytes". */
  toWav(as = typeof document === 'undefined' ? 'bytes' : 'blob') {
    const bytes = wavOf(this.samples, this.sampleRate);
    return as === 'blob' ? new Blob([bytes], { type: 'audio/wav' }) : bytes;
  }
}
