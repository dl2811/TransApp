/**
 * The voice model without any library, the same file for browsers and servers: token ids -> audio.
 *
 *     const engine = await loadEngine(bytes);     // of model.bin, see tools/build_model.py
 *     engine.begin({ vector, colour, speed });    // a sentence; the voice comes from openVoices
 *     engine.add(ids);
 *     engine.end();
 *     for (let audio; (audio = engine.take(40)).length; ) play(audio);  // 40 frames are 0.5 s
 *
 * Several can speak at the same time with the same weights: each of them uses a `new Turn(engine)`.
 *
 * It computes what the streaming graph of training/export_onnx.py does (training/models is the
 * same in PyTorch), but every layer waits for the frames that it looks ahead at. So nothing is
 * computed twice, and the audio is the same whatever the size of the pieces and whenever the tokens
 * come. All sizes come from the file.
 */
import { openFile } from './file.js';
import { FFT, findKernels, round } from './kernels.js';

export const RATE = 24000, HOP = 300; // samples per second and per frame
const WINDOW = 512, TAIL = WINDOW - HOP, BINS = WINDOW / 2 + 1;
const FRAMES = 32, TOKENS = 16; // that go through the layers together
const CONVS = [1, 2, 4, 8]; // the distance of the 7 frames that a block of the vocoder looks at
const POSITION = 6; // numbers that tell the decoder where in a token a frame is

const pad = (n) => (n + 7) & -8;
const clamp = (x, low, high) => (x < low ? low : x > high ? high : x);
const sigmoid = (x) => 1 / (1 + Math.exp(-x));
const radians = (logF0) => ((2 * Math.PI) / RATE) * Math.exp(clamp(logF0, 3.85, 6.2)); // per sample

function join(arrays) {
  const out = new Float32Array(arrays.reduce((n, a) => n + a.length, 0));
  arrays.reduce((at, a) => (out.set(a, at), at + a.length), 0);
  return out;
}

/** Rows of `n` floats as whole numbers of 13 bits, each with a scale of its own. */
function whole(data, n) {
  const rows = data.length / n, steps = new Int16Array(data.length), scale = new Float32Array(rows);
  for (let r = 0; r < rows; r++) {
    const row = data.subarray(r * n, (r + 1) * n);
    scale[r] = (row.reduce((most, x) => Math.max(most, Math.abs(x)), 0) || 1) / 4095;
    row.forEach((x, i) => (steps[r * n + i] = Math.round(x / scale[r])));
  }
  return { steps, scale };
}

/** Places in the memory, given out before there is any. `fill(F, k)` writes the weights into it, with the kernels if it wants. */
class Plan {
  size = 8;
  fill = [];
  states = []; // the places of what has to be remembered from one call to the next
  spare = 0; // floats that a layer in whole numbers wants for its inputs

  /** `short`: whether large layers are calculated in 16-bit numbers. */
  constructor(tensor, short) {
    Object.assign(this, { tensor, short });
  }

  /** Room for so many floats. Every place is a multiple of 8. */
  room(floats) {
    const at = this.size;
    this.size += pad(floats);
    return at;
  }

  /** Room for something that belongs to a sentence, and not only to the call that writes it. */
  state(floats) {
    const at = this.room(floats);
    this.states.push([at, at + floats]);
    return at;
  }

  /** The rows of a tensor, each with room for a multiple of 8. */
  rows(name, rows = 1) {
    const { data } = this.tensor(name), n = data.length / rows, at = this.room(pad(n) * rows);
    this.fill.push((F) => {
      for (let r = 0; r < rows; r++) F.set(data.subarray(r * n, (r + 1) * n), at + r * pad(n));
    });
    return at;
  }

  /** Weights [outputs][inputs] as the kernel `dense` wants them. */
  panels(data, inputs) {
    const outputs = data.length / inputs, at = this.room(pad(outputs) * inputs);
    this.fill.push((F) => {
      for (let o = 0, from = 0; o < outputs; o++) {
        for (let i = 0, to = at + (o & -8) * inputs + (o & 7); i < inputs; i++, to += 8) F[to] = data[from++];
      }
    });
    return at;
  }

  /** A linear layer, or one that has the outputs of several with the same input. */
  linear(...names) {
    const weights = join(names.map((name) => this.tensor(`${name}.weight`).data)), layer = this.sizes(names, weights.length);
    return { ...layer, w: this.panels(weights, layer.inputs) };
  }

  sizes(names, weights) {
    const bias = join(names.map((name) => this.tensor(`${name}.bias`).data)), b = this.room(bias.length);
    this.fill.push((F) => F.set(bias, b));
    return { b, inputs: weights / bias.length, outputs: bias.length, size: pad(bias.length) };
  }

  /** The same for a layer that gets up to `rows` rows at once: here most of the time is spent. */
  large(rows, ...names) {
    const parts = this.short ? names.map((name) => this.tensor(`${name}.weight`)) : [];
    const layer = this.short && this.sizes(names, parts.reduce((n, { shape }) => n + shape.reduce((a, b) => a * b, 1), 0));
    if (!layer || layer.inputs % 8) return this.linear(...names); // the kernel takes eight inputs at a time
    const { inputs, outputs } = layer, scale = this.room(outputs), at = this.room((pad(outputs) * inputs) / 2);
    this.spare = Math.max(this.spare, rows + 4 + (rows * inputs) / 2);
    Object.assign(layer, { w: 2 * at, scale, most: 1 });
    this.fill.push((F) => {
      const S = new Int16Array(F.buffer);
      let o = 0, largest = 0; // sum of the steps of an output
      for (const part of parts) {
        const { steps, scale: own } = part.steps ? part : whole(part.data, inputs), { length } = steps;
        F.set(own, scale + o);
        for (let i = 0; i < length; o++) {
          let sum = 0;
          for (let to = 2 * at + (o & -8) * inputs + (o & 7) * 2, end = i + inputs; i < end; i += 2, to += 16) {
            const a = steps[i], b = steps[i + 1];
            S[to] = a;
            S[to + 1] = b;
            sum += (a < 0 ? -a : a) + (b < 0 ? -b : b);
          }
          if (sum > largest) largest = sum;
        }
      }
      layer.most = Math.min(32767, Math.floor((2 ** 31 - 1) / largest)); // of the inputs: no sum of products leaves 32 bits
    });
    return layer;
  }

  norm(name) {
    return [this.rows(`${name}.weight`), this.rows(`${name}.bias`)];
  }
}

/** A part of the model, with the memory `F` and the kernels `k` once the plan is complete. */
class Part {
  bind(F, k, spare) {
    Object.assign(this, { F, k, spare });
  }

  /** y = a linear layer of x, for some rows. */
  apply({ w, b, inputs, outputs, scale, most }, y, yStep, x, xStep, rows) {
    if (most) this.k.whole(y, yStep, x, xStep, w, scale, b, rows, inputs, outputs, most, this.spare);
    else this.k.dense(y, yStep, x, xStep, w, 8 * inputs, b, 0, rows, inputs, outputs);
  }

  /** A small network of two layers for one row. `between` is room for its hidden numbers. */
  apply2([first, second], y, x, between) {
    this.apply(first, between, 0, x, 0, 1);
    this.k.silu(between, 0, 0, 1, first.outputs);
    this.apply(second, y, 0, between, 0, 1);
  }

  /** The norm of a layer together with what a voice adds: how much more, and how far off. */
  fuse([weight, bias], n, more, off, scale, shift) {
    const { F } = this;
    for (let i = 0; i < n; i++) {
      const by = 1 + (more ? F[more + i] : 0);
      F[scale + i] = F[weight + i] * by;
      F[shift + i] = F[bias + i] * by + (off ? F[off + i] : 0);
    }
  }
}

/**
 * The attention block that is run several times ("loops"), with a window over the past and a short
 * look ahead. A loop passes a row on when it has the rows that it looks ahead at, so the rows come
 * out later than they go in; at the end, all that wait come out.
 */
class Looped extends Part {
  constructor(plan, name, sizes, most, large = false) {
    super();
    Object.assign(this, sizes); // dim, heads, loops, window, ahead, sinks
    const { dim, heads, loops, ahead, sinks } = this, head = (this.head = dim / heads);
    this.step = pad(dim);
    this.wide = pad(head);
    this.halo = loops * ahead;
    this.most = most + this.halo; // rows that can come out together
    this.room = pad(this.window + this.most) + 128; // for the keys of a loop, which move up when it is full

    this.emb = plan.rows(`${name}.loop_emb`, loops);
    this.norm1 = plan.norm(`${name}.norm1`);
    this.norm2 = plan.norm(`${name}.norm2`);
    this.fused = [plan.state(loops * this.step), plan.state(loops * this.step)]; // norm1 and the voice
    const linear = (part) => (large ? plan.large(this.most, `${name}.${part}`) : plan.linear(`${name}.${part}`));
    [this.qkv, this.out, this.up, this.down] = ['qkv', 'out_proj', 'ffn.w_gate_up', 'ffn.w_down'].map(linear);
    this.zero = plan.room(Math.max(this.step, this.room));

    // Two keys and values per loop that every row can see.
    const sinkK = plan.tensor(`${name}.sink_k`).data, sinkV = plan.tensor(`${name}.sink_v`).data;
    this.sinkK = plan.room(loops * heads * pad(sinks) * head); // [loop][head][8 sinks][number][sink]
    this.sinkV = plan.room(loops * heads * this.wide * sinks); // [loop][head][8 numbers][sink][number]
    plan.fill.push((F) => {
      for (let j = 0, from = 0; j < loops * heads; j++) {
        for (let s = 0; s < sinks; s++) {
          for (let i = 0; i < head; i++, from++) {
            F[this.sinkK + (j * pad(sinks) + (s & -8)) * head + i * 8 + (s & 7)] = sinkK[from];
            F[this.sinkV + (j * this.wide + (i & -8)) * sinks + s * 8 + (i & 7)] = sinkV[from];
          }
        }
      }
    });
    this.keys = plan.state(loops * heads * this.room * head); // [loop][head][8 rows][number][row]
    this.values = plan.state(loops * heads * this.room * this.wide); // [loop][head][8 numbers][row][number]

    // Input, query and own value of the rows at work, and of those that wait in each loop.
    this.work = plan.room(3 * this.most * this.step);
    this.kept = plan.state(loops * 3 * ahead * this.step);
    this.x = plan.room(this.most * this.step); // where rows go in and come out
    this.t = plan.room(this.most * this.step);
    this.z = plan.room(this.most * this.step);
    this.g = plan.room(this.most * Math.max(this.qkv.size, this.up.size));
    this.scores = plan.room(4 * this.room);
    this.few = plan.room(4 * pad(sinks));
    this.y = plan.room(4 * this.wide);

    const half = head / 2;
    this.speeds = Float64Array.from({ length: half }, (_, i) => Math.fround(1 / Math.pow(10000, i / half)));
    this.turns = 64; // rows for which there are cosines and sines
    while (this.turns < 2 * this.most) this.turns *= 2;
    this.turn = plan.room(this.turns * head); // [row][cosines, sines]
  }

  /** `film` [loops][scale, shift][dim] is what the voice does to the first norm. */
  reset(film = 0) {
    const { dim, step, loops, fused: [scale, shift] } = this;
    for (let l = 0; l < loops; l++) {
      this.fuse(this.norm1, dim, film && film + 2 * l * dim, film && film + (2 * l + 1) * dim, scale + l * step, shift + l * step);
    }
    this.passed = new Int32Array(loops); // rows that each loop has passed on
    this.waiting = new Int32Array(loops); // rows that wait in it
    this.start = new Int32Array(loops); // the row of the first key in the memory
    this.behind = 0; // rows that have gone in, but not come out
    this.turned = 0;
  }

  /** What belongs to the sentence besides its places in the memory. */
  save() {
    const { passed, waiting, start, behind } = this;
    return { passed: passed.slice(), waiting: waiting.slice(), start: start.slice(), behind, turned: passed.at(-1) }; // others may overwrite the turns
  }

  /** Forget all rows from `row` on, which has come out already. Others can take their place. */
  takeBack(row) {
    this.passed.fill(row);
    this.waiting.fill(0);
    this.behind = 0;
    this.turned = Math.min(this.turned, row);
  }

  /** `n` more rows are at x. Returns how many come out there. */
  push(n, end) {
    const { F, turn, speeds, turns, head } = this, half = speeds.length;
    this.behind += n;
    for (const last = this.passed[0] + this.waiting[0] + n; this.turned < last; this.turned++) {
      for (let i = 0, at = turn + (this.turned & (turns - 1)) * head; i < half; i++, at++) {
        F[at] = Math.cos(this.turned * speeds[i]);
        F[at + half] = Math.sin(this.turned * speeds[i]);
      }
    }
    for (let l = 0; l < this.loops; l++) n = this.loop(l, n, end);
    this.behind -= n;
    return n;
  }

  loop(l, n, end) {
    const { k, dim, step, ahead, work, x, t, g, z, qkv, up, fused: [scale, shift] } = this;
    const wait = this.waiting[l], all = wait + n, m = end ? all : Math.max(all - ahead, 0);
    const part = this.most * step, kept = this.kept + 3 * l * ahead * step;
    for (let i = 0; i < 3; i++) k.copy(work + i * part, kept + i * ahead * step, wait * step);
    k.copy(work + wait * step, x, n * step);
    k.norm(t, step, x, step, this.emb + l * step, scale + l * step, shift + l * step, n, dim);
    this.apply(qkv, g, qkv.size, t, step, n);
    this.remember(l, wait, n);

    for (let r = 0; r < m; r += 4) this.attend(l, r, Math.min(4, m - r), all);
    this.apply(this.out, x, step, z, step, m);
    k.add(x, step, work, step, m, dim);
    k.norm(t, step, x, step, this.zero, ...this.norm2, m, dim);
    this.apply(up, g, up.size, t, step, m);
    k.silu(g, up.size, up.outputs / 2, m, up.outputs / 2);
    this.apply(this.down, t, step, g, up.size, m);
    k.add(x, step, t, step, m, dim);

    for (let i = 0; i < 3; i++) k.copy(kept + i * ahead * step, work + i * part + m * step, (all - m) * step);
    this.passed[l] += m;
    this.waiting[l] = all - m;
    return m;
  }

  /** Queries, keys and values of `n` new rows, the first two turned by an angle that tells the row. */
  remember(l, wait, n) {
    const { k, heads, head, dim, step, room, wide, most, turn, turns, g, qkv } = this;
    const first = this.passed[l] + wait;
    if (first + n - this.start[l] > room) this.moveUp(l, first + n - room);
    const keys = this.keys + l * heads * room * head, values = this.values + l * heads * room * wide;
    for (let r = 0; r < n; r++) {
      const place = first + r - this.start[l], query = this.work + (most + wait + r) * step;
      k.remember(g + r * qkv.size, dim, query, query + most * step, keys + (place & -8) * head + (place & 7), values + place * 8, room,
        turn + ((first + r) & (turns - 1)) * head, heads, head / 2);
    }
  }

  /** Keys that are no longer in any window make room; `keep` is the first row that may be taken back. */
  moveUp(l, least) { // the first row that may stay
    const { F, heads, head, room, wide } = this;
    const first = Math.max(Math.min(this.passed[l], this.keep) - this.window + 1, least + 7);
    const by = Math.max(first - this.start[l], 0) & -8;
    for (let j = l * heads; j < (l + 1) * heads; j++) {
      const keys = this.keys + j * room * head, values = this.values + j * room * wide;
      F.copyWithin(keys, keys + by * head, keys + room * head);
      for (let p = values; p < values + room * wide; p += room * 8) F.copyWithin(p, p + by * 8, p + room * 8);
    }
    this.start[l] += by;
  }

  /** What `n` rows (up to 4) from r on find in the window around them. */
  attend(l, r, n, all) {
    const { k, heads, head, wide, step, room, sinks, scores, few, y, zero, window, ahead, most } = this;
    const at = this.passed[l] + r - this.start[l], end = this.passed[l] + all - this.start[l];
    const first = Math.max(at - window + 1, 0) & -8, some = pad(Math.min(at + n + ahead, end)) - first;
    for (let j = 0; j < heads; j++) {
      const block = l * heads + j, query = this.work + (most + r) * step + j * head;
      k.dense(scores, room, query, step, this.keys + (block * room + first) * head, 8 * head, zero, 0, n, head, some);
      k.dense(few, pad(sinks), query, step, this.sinkK + block * pad(sinks) * head, 8 * head, zero, 0, n, head, sinks);
      for (let i = 0; i < n; i++) {
        const low = Math.max(at + i - window + 1, 0) - first, high = Math.min(at + i + ahead + 1, end) - first;
        k.softmax(scores + i * room, low, high, some, few + i * pad(sinks), sinks, head);
      }
      k.dense(y, wide, few, pad(sinks), this.sinkV + block * wide * sinks, 8 * sinks, zero, 0, n, sinks, head);
      k.dense(y, wide, scores, room, this.values + block * room * wide + first * 8, 8 * room, y, wide, n, some, head);
      k.without(this.z + r * step + j * head, step, y, wide, query + most * step, step, n, head); // what it finds of itself
    }
  }
}


/** Turns the frames of the decoder into sound: a small network, and pulses and noise that it shapes. */
class Vocoder extends Part {
  constructor(plan, c, { n_mcep: curves, n_bap: bands, n_latent: latent }) {
    super();
    const { dim, lookahead: ahead } = c, step = pad(dim);
    Object.assign(this, { dim, step, ahead, past: 4 - ahead, curves, bands, inputs: 2 + curves + bands + latent + 1 });
    this.gate = [c.silence_gate_thresh, c.silence_gate_slope];

    this.stem = plan.large(FRAMES, 'voc.stem.0');
    this.stemNorm = plan.norm('voc.stem.1');
    this.blocks = CONVS.map((far, i) => {
      const name = `voc.blocks.${i}`, { data } = plan.tensor(`${name}.dwconv.weight`), w = plan.room(7 * step);
      plan.fill.push((F) => data.forEach((x, j) => (F[w + (j % 7) * step + Math.floor(j / 7)] = x)));
      return {
        far, w, b: plan.rows(`${name}.dwconv.bias`), norm: plan.norm(`${name}.norm`),
        fused: [plan.state(dim), plan.state(dim)], up: plan.large(FRAMES, `${name}.pw1`), down: plan.large(FRAMES, `${name}.pw2`),
        x: plan.state(6 * far * step), // the frames before; those at work come right behind them
        now: plan.room(FRAMES * step),
      };
    });
    this.film = [plan.linear('voc.voc_film.0'), plan.linear('voc.voc_film.2')];
    this.outNorm = plan.norm('voc.out_norm');
    this.tilt = plan.linear('voc.tilt_head');
    this.head = plan.large(FRAMES, 'voc.head0');
    this.shape = plan.large(FRAMES, 'voc.head2', 'voc.creak_head');
    this.phase = plan.tensor('voc.min_phase_scale').data[0];
    this.envelopes = plan.room(pad(2 * BINS) * curves);
    this.noiseBands = plan.panels(plan.tensor('voc.bap_mat').data, bands);
    this.zero = plan.room(Math.max(step, 2 * BINS));

    this.features = plan.room((this.past + FRAMES + ahead) * this.inputs); // of the rows at work
    this.x = plan.room(FRAMES * step);
    this.t = plan.room(FRAMES * step);
    this.g = plan.room(FRAMES * Math.max(this.blocks[0].up.size, this.film[0].size));
    this.h = plan.room(FRAMES * this.head.size);
    this.r = plan.room(FRAMES * 8);
    this.raw = plan.room(Math.max(FRAMES * this.shape.size, this.film[1].size));
    this.env = plan.room(FRAMES * pad(2 * BINS));
    this.noisy = plan.room(FRAMES * pad(BINS));

    const window = Float64Array.from({ length: WINDOW }, (_, n) => {
      const i = Math.min(n, WINDOW - 1 - n);
      return i < TAIL ? Math.sin((Math.PI * (i + 0.5)) / TAIL / 2) : 1;
    });
    const rooms = { window: WINDOW + 8, frame: WINDOW + 8, re: pad(BINS), im: pad(BINS), fft: FFT.size, turning: 88, sound: FRAMES * HOP };
    for (const [name, floats] of Object.entries(rooms)) this[name] = plan.room(floats); // some kernels write up to 3 numbers more
    this.tail = plan.state(TAIL);
    plan.fill.push((F, k) => {
      F.set(window, this.window);
      F.set(FFT.tables(), this.fft);
      this.curve(F, k);
    });
    [this.noise, this.creak] = ['noise', 'creak'].map((name) => this.spectra(plan, plan.tensor(name).data, window));
  }

  bind(F, k, spare) {
    super.bind(F, k, spare);
    this.P = new Float64Array(F.buffer, 4 * this.turning, 44); // for `chirp`
  }

  /** The curves over the 257 bins that the coefficients of a spectrum stand for, and their phases, as panels of `dense`. */
  curve(F, k) {
    const { curves, envelopes, frame, re, im, fft } = this, mel = (hz) => Math.log10(1 + hz / 700) / Math.log10(1 + RATE / 2 / 700);
    const angles = Float64Array.from({ length: BINS }, (_, b) => Math.PI * mel((b * RATE) / WINDOW));
    const place = (output, input) => envelopes + (output & -8) * curves + input * 8 + (output & 7);
    for (let m = 0; m < curves; m++) {
      for (let b = 0; b < BINS; b++) F[place(b, m)] = F[re + b] = Math.cos(m * angles[b]);
      // The phase of a filter that answers as soon as it can: its cepstrum has no past.
      F.fill(0, im, im + BINS);
      k.signal(fft, re, im, frame);
      for (let n = 1; n < WINDOW / 2; n++) F[frame + n] *= 2;
      F.fill(0, frame + WINDOW / 2 + 1, frame + WINDOW);
      k.spectrum(fft, frame, re, im);
      for (let b = 0; b < BINS; b++) F[place(BINS + b, m)] = -F[im + b];
    }
  }

  /** The spectra of all frames of a noise that repeats itself: the place of the first, and how many there are. */
  spectra(plan, stream, window) {
    const frames = stream.length / HOP, at = plan.room(2 * frames * pad(BINS));
    plan.fill.push((F, k) => {
      for (let f = 0; f < frames; f++) {
        for (let n = 0, from = f * HOP; n < WINDOW; n++, from++) F[this.frame + n] = stream[from < stream.length ? from : from - stream.length] * window[n];
        k.spectrum(this.fft, this.frame, at + 2 * f * pad(BINS), at + (2 * f + 1) * pad(BINS));
      }
    });
    return { at, frames };
  }

  setVoice(voice) {
    const { dim, raw } = this;
    this.apply2(this.film, raw, voice, this.g);
    this.blocks.forEach(({ norm, fused }, b) => this.fuse(norm, dim, raw + 2 * b * dim, raw + (2 * b + 1) * dim, ...fused));
  }

  /** Silence: what comes next has nothing to do with the sound before. */
  reset() {
    this.rows = []; // for every frame { pitch: log F0, voiced, features }: the past, then those not yet used
    for (let i = 0; i < this.past; i++) this.next();
    for (const { x, far } of this.blocks) this.F.fill(0, x, x + 6 * far * this.step);
    this.F.fill(0, this.tail, this.tail + TAIL);
    this.angle = 0; // of the pulses
    this.spoken = 0; // frames, for the place in the noise
  }

  save() {
    return { angle: this.angle, spoken: this.spoken, rows: this.rows.slice() };
  }

  /** How many frames wait to be used. */
  get ready() {
    return this.rows.length - this.past;
  }

  /** One more frame, which is silence for now: all of its features are 0. */
  next() {
    const row = { pitch: 5.2, voiced: 0, features: new Float32Array(this.inputs) };
    this.rows.push(row);
    return row;
  }

  /** Forget the last `n` frames. */
  drop(n) {
    this.rows.length -= n;
  }

  /** The next `n` frames (up to 32) as sound. Their features, and those after them, are there. */
  speak(n, audio, at) {
    const { F, k, dim, step, inputs, x, t, g, h, features, past, curves, bands, zero, tilt, head, shape, rows } = this;
    for (let r = 0; r < past + n + this.ahead; r++) F.set(rows[r].features, features + r * inputs);
    this.apply(this.stem, t, step, features, inputs, n);
    k.norm(x, step, t, step, zero, ...this.stemNorm, n, dim);
    for (const { far, w, b, fused, up, down, x: before, now } of this.blocks) {
      k.copy(now, x, n * step);
      k.conv(x, step, before, step, far * step, w, step, b, n, dim);
      k.norm(t, step, x, step, zero, ...fused, n, dim);
      this.apply(up, g, up.size, t, step, n);
      k.silu(g, up.size, 0, n, up.outputs);
      this.apply(down, x, step, g, up.size, n);
      k.add(x, step, now, step, n, dim);
      k.copy(before, before + n * step, 6 * far * step);
    }
    k.norm(t, step, x, step, zero, ...this.outNorm, n, dim);
    this.apply(tilt, this.r, 8, t, step, n);
    this.apply(head, h, head.size, t, step, n);
    k.gelu(h, head.size, n, head.outputs);
    this.apply(shape, this.raw, shape.size, h, head.size, n);
    const spectra = features + past * inputs + 2;
    k.dense(this.env, pad(2 * BINS), spectra, inputs, this.envelopes, 8 * curves, zero, 0, n, curves, 2 * BINS);
    k.dense(this.noisy, pad(BINS), spectra + curves, inputs, this.noiseBands, 8 * bands, zero, 0, n, bands, BINS);
    for (let r = 0; r < n; r++) this.synthesize(r);
    audio.set(F.subarray(this.sound, this.sound + n * HOP), at);
    rows.splice(0, n); // the last frames are the past of the next ones
  }

  /** One frame: pulses and noise, shaped by the envelope and the network, added to the end of the last. */
  synthesize(r) {
    const { F, k, re, im, fft, frame, spoken, noise, creak } = this;
    const row = this.past + r, { voiced, features } = this.rows[row], raw = this.raw + r * this.shape.size, both = 2 * pad(BINS);
    this.pulses(row, 0.55 + 0.435 * sigmoid(F[this.r + r * 8] + 1.5));
    k.spectrum(fft, frame, re, im);
    const open = sigmoid((4 * features[2] - this.gate[0]) * this.gate[1]); // by the first number of the spectrum
    k.shape(re, im, raw, this.env + r * pad(2 * BINS), this.noisy + r * pad(BINS), noise.at + (spoken % noise.frames) * both,
      creak.at + (spoken % creak.frames) * both, open, 0.15 * sigmoid(F[raw + 3 * BINS]) * voiced, voiced, 4 * this.phase);
    k.signal(fft, re, im, frame);
    k.lap(frame, this.window, this.tail, this.sound + r * HOP);
    this.spoken++;
  }

  /**
   * The source of voiced speech: all harmonics of the pitch below 10.8 kHz, each `r` times as strong
   * as the one before. The pitch glides on a straight line from the middle of a frame to that of the
   * next, unless one of them has no voice.
   */
  pulses(row, r) {
    const { rows } = this, { pitch, voiced } = rows[row];
    const speed = radians(pitch), many = Math.max(1, Math.floor((0.9 * Math.PI) / speed));
    const glide = (a, b) => (a.voiced > 0.5 && b.voiced > 0.5 ? radians(b.pitch) - radians(a.pitch) : 0);
    const into = glide(rows[row - 1], rows[row]), out = glide(rows[row], rows[row + 1]), half = HOP / 2;
    const end = r ** many, level = Math.sqrt((0.5 * r * r * (1 - end * end)) / (1 - r * r) + 1e-8);
    const gain = voiced / level;
    this.chirp(0, half, this.angle, speed - into / 2, into / (2 * HOP), many, r, end, gain);
    const middle = this.angle + speed * half - (into * half) / 4;
    this.chirp(half, WINDOW, middle, speed, out / (2 * HOP), many, r, end, gain);
    const angle = this.angle + speed * HOP + (HOP / 8) * (out - into);
    this.angle = angle - 2 * Math.PI * Math.floor(angle / (2 * Math.PI));
  }

  /**
   * The samples [from, to) of the pulses, at the angles a + b n + c n^2 for n = 0, 1, ... The sum over
   * the harmonics has a closed form with the cosines of the angle and of `many` and many + 1 times it.
   * All are found by turning complex numbers, which is exact enough in 64 bits.
   */
  chirp(from, to, a, b, c, many, r, end, gain) {
    const { P } = this;
    this.lanes(0, 32, a, b, c);
    this.lanes(16, 34, many * a, many * b, many * c);
    [P[36], P[37], P[38], P[39], P[40], P[41], P[42]] = [r, r * r, end * r, end * r * r, gain, 2 * r, 1 + r * r];
    this.k.chirp(this.frame + from, this.window + from, this.turning / 2, to - from);
  }

  /**
   * Four samples go through the loop together: for n = 0, 1, 2, 3 their angles as complex numbers (real parts, then
   * imaginary ones) at `at`, behind them what turns each into that of n + 4, and at `far` what turns this in turn.
   */
  lanes(at, far, a, b, c) {
    const { P } = this, pr = Math.cos(2 * c), pi = Math.sin(2 * c), step = [];
    let xr = Math.cos(a), xi = Math.sin(a), ur = Math.cos(b + c), ui = Math.sin(b + c), t = 0;
    for (let i = 0; i < 7; i++) {
      if (i < 4) {
        P[at + i] = xr;
        P[at + 4 + i] = xi;
        t = xr * ur - xi * ui;
        xi = xr * ui + xi * ur;
        xr = t;
      }
      step.push(ur, ui);
      t = ur * pr - ui * pi;
      ui = ur * pi + ui * pr;
      ur = t;
    }
    for (let i = 0; i < 4; i++) { // the product of four single steps
      let re = 1, im = 0;
      for (let j = 2 * i; j < 2 * i + 8; j += 2) [re, im] = [re * step[j] - im * step[j + 1], re * step[j + 1] + im * step[j]];
      P[at + 8 + i] = re;
      P[at + 12 + i] = im;
    }
    [P[far], P[far + 1]] = [Math.cos(32 * c), Math.sin(32 * c)];
  }
}

/** The fields of the engine that belong to a sentence. */
const SENTENCE = ['shade', 'speed', 'up', 'ids', 'ended', 'start', 'stop', 'settled', 'read', 'lasts', 'starts', 'rows', 'now', 'within',
  'expanded', 'decoded', 'heard', 'quiet'];

class Engine extends Part {
  constructor(plan, info) {
    super();
    const p = info.predictor;
    this.tones = new Set(info.tones);
    this.colours = info.colour;
    this.pad = p.pad_id;
    this.encDim = p.enc_dim;
    this.voiceDim = p.voice_dim;
    this.curves = p.n_mcep;
    this.bands = p.n_bap;
    this.emb = plan.rows('pred.emb.weight', p.vocab_size);
    this.encoder = new Looped(plan, 'pred.encoder', {
      dim: p.enc_dim, heads: p.enc_heads, loops: p.enc_loops, window: p.enc_window, ahead: p.enc_lookahead, sinks: p.enc_sinks,
    }, TOKENS);
    this.duration = [plan.linear('pred.dur_head.0'), plan.linear('pred.dur_head.2')];
    this.into = plan.linear('pred.dec_in');
    this.speaker = plan.linear('pred.dec_spk_proj');
    this.film = [plan.linear('pred.dec_film.0'), plan.linear('pred.dec_film.2')];
    this.decoder = new Looped(plan, 'pred.decoder', {
      dim: p.dec_dim, heads: p.dec_heads, loops: p.dec_loops, window: p.dec_window, ahead: p.dec_lookahead, sinks: p.dec_sinks,
    }, FRAMES, true);
    this.head = plan.linear('pred.out_head');
    this.mean = plan.tensor('pred.out_mean').data;
    this.vocoder = new Vocoder(plan, info.vocoder, p);

    this.voice = [plan.state(p.enc_dim), plan.room(p.voice_dim - p.enc_dim)];
    this.filmed = plan.room(this.film[1].outputs);
    this.base = plan.state(p.dec_dim); // what the decoder gets for this voice, whatever the token
    this.token = plan.room(this.encoder.most * this.decoder.step); // and for some tokens
    this.short = plan.room(this.encoder.most * this.duration[0].size);
    this.position = plan.room(FRAMES * 8);
    this.out = plan.room(this.decoder.most * this.head.size);
    this.states = plan.states;
    this.turn = null; // who is speaking, if it is not only one
  }

  bind(F, k, spare) {
    super.bind(F, k, spare);
    for (const part of [this.encoder, this.decoder, this.vocoder]) part.bind(F, k, spare);
  }

  /**
   * A new sentence. `vector` and `colour` are a voice, `speed` 1.2 is faster, `pitch` moves the voice up
   * or down by so many semitones. Tokens before `start`
   * are only context and will not be heard. `goOn`: the sound continues that of the sentence before,
   * as when a long one is read in parts. All positions below are tokens of this sentence.
   */
  begin({ vector, colour, speed = 1, pitch = 0, start = 0, goOn = false }) {
    const { F, k, encoder, decoder, vocoder, voice: [first, second], film, filmed } = this;
    if (vector.length !== this.voiceDim) throw new Error(`A voice has ${this.voiceDim} numbers, not ${vector.length}.`);
    F.set(vector.subarray(0, this.encDim), first);
    F.set(vector.subarray(this.encDim), second);
    this.apply(this.speaker, this.base, 0, second, 0, 1);
    k.add(this.base, 0, this.into.b, 0, 1, this.into.outputs);
    this.apply2(film, filmed, second, vocoder.g);
    vocoder.setVoice(second);
    this.shade = this.shades(colour);
    encoder.reset();
    decoder.reset(filmed);
    if (goOn) vocoder.drop(vocoder.ready);
    else vocoder.reset();

    this.speed = speed;
    this.up = (pitch * Math.LN2) / 12; // of log F0
    this.ids = [];
    this.ended = false;
    this.start = start;
    this.stop = Infinity; // the token before which the sound has to stop for now
    this.settled = Infinity; // the first token that may be taken back
    this.read = 0; // tokens that have gone into the encoder
    this.lasts = []; // frames of every token that has come out
    this.starts = [0]; // the first frame of each of them and of the next one
    this.rows = []; // what the decoder gets of them
    this.now = this.within = 0; // the token that is turned into frames, and its next frame
    this.expanded = this.decoded = 0; // frames that have gone into the decoder, and come out
    this.heard = start ? -1 : 0; // the next frame to be heard, or -1 as long as that is not known
    this.quiet = false; // whether there is silence behind the last frame
  }

  /** All that belongs to the sentence, to go on with it after another one. */
  save() {
    const { F, states, encoder, decoder, vocoder } = this, memory = new Float32Array(states.reduce((n, [a, b]) => n + b - a, 0));
    states.reduce((at, [a, b]) => (memory.set(F.subarray(a, b), at), at + b - a), 0);
    const own = Object.fromEntries(SENTENCE.map((name) => [name, Array.isArray(this[name]) ? this[name].slice() : this[name]]));
    return { memory, own, parts: [encoder.save(), decoder.save(), vocoder.save()] };
  }

  restore({ memory, own, parts }) {
    this.states.reduce((at, [a, b]) => (this.F.set(memory.subarray(at, at + b - a), a), at + b - a), 0);
    Object.assign(this, own);
    [this.encoder, this.decoder, this.vocoder].forEach((part, i) => Object.assign(part, parts[i]));
  }

  /** What a colour adds to the spectrum of voiced speech: brighter or darker, but not louder. */
  shades(colour) {
    if (!colour || !colour.some((x) => x)) return null;
    const { db, level, most } = this.colours, sum = (a) => colour.reduce((s, x, i) => s + x * a[i], 0);
    const by = Math.min(1, most / (Math.abs(sum(db)) + 1e-6));
    return [-by * sum(level), ...Array.from(colour, (x) => by * x)];
  }

  /** More tokens. */
  add(ids) {
    for (const id of ids) this.ids.push(id);
    this.ended = false;
    this.unquiet();
  }

  /** No more tokens will come for now: what is there is read to its end. */
  end() {
    this.ended = true;
  }

  /** Silence follows the last frame, until more frames come. */
  hush() {
    for (let i = 0; i < this.vocoder.ahead; i++) this.vocoder.next();
    this.quiet = true;
  }

  unquiet() {
    if (this.quiet) this.vocoder.drop(this.vocoder.ahead);
    this.quiet = false;
  }

  /** The next `frames` of audio (300 samples each), or fewer when no more can be made before `stop`. */
  take(frames) {
    const { vocoder } = this, audio = new Float32Array(frames * HOP);
    let done = 0;
    while (done < frames) {
      const last = this.stop < this.starts.length ? this.starts[this.stop] : Infinity;
      const n = Math.min(frames - done, FRAMES, vocoder.ready - vocoder.ahead, last - this.heard);
      if (n > 0 && this.heard >= 0) {
        vocoder.speak(n, audio, done * HOP);
        this.heard += n;
        done += n;
      } else if (this.heard >= last || !this.decode(this.heard < 0 ? Infinity : Math.min(this.heard + frames - done, last))) break;
    }
    return done < frames ? audio.slice(0, done * HOP) : audio; // people send the whole buffer of a chunk
  }

  /**
   * Whether all before `token` can be heard now, and will sound as in the whole sentence. The network
   * is brought as far as that takes.
   */
  reaches(token) {
    while (this.starts.length <= token) if (!this.encode()) return false;
    const last = this.starts[token];
    while (this.decoded < last + this.vocoder.ahead && !this.quiet) if (!this.decode(last)) return false;
    return true;
  }

  /** The first frame of a token. If the tokens after it are not there yet, it is a guess. */
  startOf(token) {
    while (this.starts.length <= token) if (!this.encode()) break;
    const known = this.starts.length - 1;
    return this.starts[Math.min(token, known)] + Math.round((5 * Math.max(token - known, 0)) / this.speed);
  }

  /**
   * Read all that is there to its end, although more will come. Up to the token that is returned, the
   * sound is nearly that of the whole sentence. Before anything is added, `takeBack` has to follow.
   */
  hurry() {
    const token = Math.max(this.ids.length - this.encoder.halo, 0);
    this.end();
    while (this.decode(Infinity));
    return token;
  }

  /** Take back all tokens from this one on; those before it have been heard. */
  takeBack(token) {
    const frame = this.starts[token];
    this.ids.length = this.lasts.length = this.rows.length = token;
    this.starts.length = token + 1;
    this.read = this.now = token;
    this.within = 0;
    this.expanded = this.decoded = frame;
    this.encoder.takeBack(token);
    this.decoder.takeBack(frame);
    this.vocoder.drop(this.vocoder.ready);
    this.quiet = this.ended = false;
  }

  /** What was heard stays: only tokens from `token` on may be taken back later. */
  settle(token) {
    this.settled = token;
  }

  /** Bring the decoder closer to the frame `last`. Returns whether there was something to do. */
  decode(last) {
    const { decoder, vocoder } = this, need = last + vocoder.ahead + decoder.halo - this.expanded;
    const n = this.expand(clamp((Math.min(need, FRAMES) + 3) & -4, 4, FRAMES)); // the kernels like fours
    const end = this.ended && this.read === this.ids.length && !this.encoder.behind && this.now === this.lasts.length;
    if (!n && !(end && decoder.behind)) return false;
    decoder.keep = this.starts[this.settled] ?? Infinity;
    this.describeAll(decoder.push(n, end));
    if (end) this.hush();
    return true;
  }

  /** The features of `n` rows that have come out of the decoder. */
  describeAll(n) {
    const { decoder, head, out } = this;
    this.apply(head, out, head.size, decoder.x, decoder.step, n);
    for (let r = 0; r < n; r++, this.decoded++) {
      if (this.heard >= 0 && this.decoded >= this.heard) this.describe(out + r * head.size); // else it is context
    }
  }

  /** The features of a frame for the vocoder, from the output of the decoder. */
  describe(at) {
    const { F, vocoder, curves, bands, shade, mean } = this, row = vocoder.next(), { features } = row;
    row.pitch = clamp(F[at] + mean[0], 3.85, 6.2) + this.up;
    row.voiced = sigmoid(F[at + 1]);
    features[0] = (row.pitch - 5.2) * 2.5;
    features[1] = row.voiced;
    for (let i = 2; i < 2 + curves; i++) {
      features[i] = (F[at + i] + mean[i] + (shade && i - 2 < shade.length ? row.voiced * shade[i - 2] : 0)) / 4;
    }
    for (let i = 2 + curves; i < 2 + curves + bands; i++) features[i] = 0.03 + 0.97 * sigmoid(F[at + i]);
    for (let i = 2 + curves + bands; i < features.length; i++) features[i] = F[at + i];
  }

  /** Up to `n` frames for the decoder: every token lasts for as many as the encoder says. */
  expand(n) {
    const { F, k, decoder: { x, step, dim }, into, position } = this;
    let r = 0;
    while (r < n) {
      if (this.now === this.lasts.length) {
        if (this.encode()) continue;
        break;
      }
      const lasts = this.lasts[this.now], row = this.rows[this.now];
      for (; r < n && this.within < lasts; r++, this.within++, this.expanded++) {
        const j = this.within, left = lasts - 1 - j, part = lasts > 1 ? j / (lasts - 1) : 0.5, at = position + r * 8;
        F.set(row, x + r * step);
        F[at] = part;
        F[at + 1] = part * part;
        F[at + 2] = Math.min(j, 10) / 10;
        F[at + 3] = Math.min(left, 10) / 10;
        F[at + 4] = Math.log(lasts);
        F[at + 5] = Math.tanh(this.expanded / 300);
      }
      if (this.within === lasts) {
        this.now++;
        this.within = 0;
      }
    }
    k.dense(x, step, position, 8, into.w + this.encDim * 8, 8 * into.inputs, x, step, r, POSITION, dim);
    return r;
  }

  /** The next tokens through the encoder. Returns whether there was something to do. */
  encode() {
    const { F, k, encoder, decoder, encDim, duration: [first, second], into, short, token } = this;
    const n = Math.min(TOKENS, this.ids.length - this.read), end = this.ended && this.read + n === this.ids.length;
    if (!n && !(end && encoder.behind)) return false;
    for (let r = 0; r < n; r++) {
      const id = clamp(this.ids[this.read++], 0, this.pad), to = encoder.x + r * encoder.step, from = this.emb + id * pad(encDim);
      for (let i = 0; i < encDim; i++) F[to + i] = F[from + i] + F[this.voice[0] + i];
    }
    encoder.keep = this.settled;
    const m = encoder.push(n, end);
    k.dense(token, decoder.step, encoder.x, encoder.step, into.w, 8 * into.inputs, this.base, 0, m, encDim, into.outputs);
    this.apply(first, short, first.size, encoder.x, encoder.step, m);
    k.silu(short, first.size, 0, m, first.outputs);
    this.apply(second, encoder.t, 8, short, first.size, m);
    for (let r = 0; r < m; r++) {
      const at = this.lasts.length, speed = this.tones.has(this.ids[at]) ? 1 : this.speed;
      this.lasts.push(Math.max(1, round(Math.exp(clamp(F[encoder.t + r * 8], 0, 4.5)) / speed)));
      this.starts.push(this.starts[at] + this.lasts[at]);
      this.rows.push(F.slice(token + r * decoder.step, token + r * decoder.step + decoder.dim));
    }
    if (this.heard < 0 && this.starts.length > this.start) this.heard = this.starts[this.start];
    return true;
  }
}

/**
 * One of several who speak with the same engine at the same time. `engine` is always as this one has left
 * it, however many others have used it since. The state of one who waits takes about 2 MB.
 */
export class Turn {
  #engine;
  #saved = null;
  #over = false;

  constructor(engine) {
    this.#engine = engine;
  }

  get engine() {
    const engine = this.#engine;
    if (this.#over) throw new Error('This speech has ended.'); // somebody else may be in the middle of a word
    if (engine.turn !== this) {
      if (engine.turn) engine.turn.#saved = engine.save();
      if (this.#saved) engine.restore(this.#saved);
      this.#saved = null;
      engine.turn = this;
    }
    return engine;
  }

  /** Nothing more will be said. */
  end() {
    this.#over = true;
    if (this.#engine.turn === this) this.#engine.turn = null;
    this.#saved = null;
  }
}

/** The engine for the bytes of a model file. `kernels`: what findKernels in kernels.js gives, or a wish for it. */
export async function loadEngine(bytes, kernels = '') {
  const { info, tensor } = openFile(bytes), { kind, short, make } = await (typeof kernels === 'string' ? findKernels(kernels) : kernels);
  const plan = new Plan(tensor, short), engine = new Engine(plan, info), spare = plan.room(plan.spare);
  const { F, kernels: k } = await make(plan.size);
  for (const fill of plan.fill) fill(F, k);
  engine.bind(F, k, spare);
  return Object.assign(engine, { kind, bits: short ? 16 : 32 }); // the bits are those of the large layers
}
