/**
 * How a foreign word sounds, from its letters alone: "blockchain" -> b l ˈ ɑ k ʧ ˌ A n.
 *
 * A small network that tools/train_sounds.py has trained with the English dictionary of sea-g2p: every
 * letter is a vector, two layers of gated units read the word in both directions, and each letter then
 * says up to two sounds. As in speech recognition, silence is a sound too and repeated ones are one.
 */
export class Sounds {
  /** `data.sounds`: a scale (float32) and signed bytes for every row; `data.network`: sizes, letters, sounds. */
  constructor({ sounds: bytes, network }) {
    const { letters, sizes: { width, hidden, layers }, sounds } = network;
    this.letters = letters;
    this.sounds = sounds; // the token ids of each sound; the first is the silence
    this.hidden = hidden;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let at = 0;
    const matrix = (rows, columns) => { // the weights stay as they are: to multiply all of them would take longer than to read a word
      const scales = new Float64Array(rows), weights = new Int8Array(rows * columns), signed = new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      for (let i = 0; i < rows; i++, at += 4 + columns) {
        scales[i] = view.getFloat32(at, true);
        weights.set(signed.subarray(at + 4, at + 4 + columns), i * columns);
      }
      return { scales, weights, columns };
    };
    const vector = (n) => { // one row
      const { scales, weights } = matrix(1, n);
      return Float32Array.from(weights, (x) => x * scales[0]);
    };
    this.vectors = Array.from({ length: letters.length }, () => vector(width));
    this.layers = Array.from({ length: layers }, (_, i) => [0, 1].map(() => {
      const input = i ? 2 * hidden : width;
      return { in: matrix(3 * hidden, input), again: matrix(3 * hidden, hidden), bias: vector(4 * hidden) };
    }));
    this.out = matrix(2 * sounds.length, 2 * hidden);
    this.outBias = vector(2 * sounds.length);
  }

  /** The token ids of a word. Letters that the network does not know are left out. */
  read(word) {
    const text = [...word.toLowerCase().replaceAll('đ', 'd').replaceAll('’', "'").normalize('NFD')].map((c) => this.letters.indexOf(c)).filter((i) => i >= 0);
    const { hidden } = this, n = this.sounds.length;
    let steps = text.map((i) => this.vectors[i]);
    for (const [forward, backward] of this.layers) {
      const out = steps.map(() => new Float32Array(2 * hidden));
      this.run(forward, steps, out, 0);
      this.run(backward, steps.reverse(), out.reverse(), hidden);
      steps = out.reverse();
    }
    const ids = [], score = new Float32Array(2 * n);
    let last = 0;
    for (const h of steps) {
      score.set(this.outBias);
      multiply(this.out, h, score, 0, 2 * n);
      for (const at of [0, n]) {
        let best = 0;
        for (let s = 1; s < n; s++) if (score[at + s] > score[at + best]) best = s;
        if (best && best !== last) ids.push(...this.sounds[best]);
        last = best;
      }
    }
    return ids;
  }

  /** One layer in one direction (a GRU): its state after every step goes to `out`, from this place on. */
  run({ in: into, again, bias }, steps, out, place) {
    const n = this.hidden, gates = new Float32Array(3 * n), before = new Float32Array(n), state = new Float32Array(n);
    steps.forEach((x, t) => {
      gates.set(bias.subarray(0, 3 * n));
      multiply(into, x, gates, 0, 3 * n);
      multiply(again, state, gates, 0, 2 * n);
      before.set(bias.subarray(3 * n));
      multiply(again, state, before, 2 * n, 3 * n);
      for (let i = 0; i < n; i++) {
        const reset = 1 / (1 + Math.exp(-gates[i])), keep = 1 / (1 + Math.exp(-gates[n + i]));
        state[i] = (1 - keep) * Math.tanh(gates[2 * n + i] + reset * before[i]) + keep * state[i];
      }
      out[t].set(state, place);
    });
  }
}

/** Rows of a matrix times x, added to `out`, which begins with the first of these rows. */
function multiply({ scales, weights, columns: n }, x, out, from, to) {
  const whole = n - (n % 4);
  for (let row = from, at = from * n; row < to; row++, at += n) {
    let a = 0, b = 0, c = 0, d = 0;
    for (let k = 0; k < whole; k += 4) {
      a += weights[at + k] * x[k];
      b += weights[at + k + 1] * x[k + 1];
      c += weights[at + k + 2] * x[k + 2];
      d += weights[at + k + 3] * x[k + 3];
    }
    out[row - from] += scales[row] * (a + b + c + d);
  }
}
