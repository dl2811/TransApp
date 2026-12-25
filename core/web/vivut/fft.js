/** The Fourier transform of 512 real numbers and back, by way of 256 complex ones. */

const N = 256;
const W1 = turns((k) => k / 512, 257); // for the split into the spectrum of 512
const STAGES = [256, 64, 16, 4].map((n) => [1, 2, 3].map((j) => turns((p) => (j * p) / n, n / 4)));
let re = new Float64Array(N), im = new Float64Array(N);
let re2 = new Float64Array(N), im2 = new Float64Array(N);

function turns(part, n) {
  const angles = Array.from({ length: n }, (_, k) => -2 * Math.PI * part(k));
  return [Float64Array.from(angles, Math.cos), Float64Array.from(angles, Math.sin)];
}

/** 256 complex numbers in re and im, in place (radix 4, sorts itself). */
function transform() {
  for (let n = N, s = 1, stage = 0; n > 1; n >>= 2, s <<= 2, stage++) {
    const [[ar, ai], [br, bi], [cr, ci]] = STAGES[stage];
    const m = n >> 2, step = s * m;
    for (let p = 0; p < m; p++) {
      const w1r = ar[p], w1i = ai[p], w2r = br[p], w2i = bi[p], w3r = cr[p], w3i = ci[p];
      for (let q = s * p, end = q + s, to = 4 * s * p; q < end; q++, to++) {
        const x0r = re[q], x0i = im[q], x1r = re[q + step], x1i = im[q + step];
        const x2r = re[q + 2 * step], x2i = im[q + 2 * step], x3r = re[q + 3 * step], x3i = im[q + 3 * step];
        const pr = x0r + x2r, pi = x0i + x2i, mr = x0r - x2r, mi = x0i - x2i;
        const qr = x1r + x3r, qi = x1i + x3i, nr = x1r - x3r, ni = x1i - x3i;
        const ur = mr + ni, ui = mi - nr, vr = pr - qr, vi = pi - qi, tr = mr - ni, ti = mi + nr;
        re2[to] = pr + qr;
        im2[to] = pi + qi;
        re2[to + s] = ur * w1r - ui * w1i;
        im2[to + s] = ur * w1i + ui * w1r;
        re2[to + 2 * s] = vr * w2r - vi * w2i;
        im2[to + 2 * s] = vr * w2i + vi * w2r;
        re2[to + 3 * s] = tr * w3r - ti * w3i;
        im2[to + 3 * s] = tr * w3i + ti * w3r;
      }
    }
    [re, re2, im, im2] = [re2, re, im2, im];
  }
}

/** The spectrum (257 bins) of x[0..512). */
export function spectrum(x, outRe, outIm) {
  for (let i = 0; i < N; i++) {
    re[i] = x[2 * i];
    im[i] = x[2 * i + 1];
  }
  transform();
  const [cos, sin] = W1;
  for (let k = 0; k <= N; k++) {
    const a = k & (N - 1), b = (N - k) & (N - 1);
    const er = (re[a] + re[b]) / 2, ei = (im[a] - im[b]) / 2;
    const or = (im[a] + im[b]) / 2, oi = (re[b] - re[a]) / 2;
    outRe[k] = er + or * cos[k] - oi * sin[k];
    outIm[k] = ei + or * sin[k] + oi * cos[k];
  }
}

/** The 512 real numbers of a spectrum. What is imaginary in the first and the last bin is ignored. */
export function signal(inRe, inIm, x) {
  const [cos, sin] = W1;
  for (let k = 0; k < N; k++) {
    const ar = inRe[k], br = inRe[N - k], ai = k ? inIm[k] : 0, bi = k ? inIm[N - k] : 0;
    const er = ar + br, ei = ai - bi, dr = ar - br, di = ai + bi;
    // even + i * odd; the transform runs backwards when real and imaginary parts change places
    im[k] = er + dr * sin[k] - di * cos[k];
    re[k] = ei + dr * cos[k] + di * sin[k];
  }
  transform();
  for (let i = 0; i < N; i++) {
    x[2 * i] = im[i] / 512;
    x[2 * i + 1] = re[i] / 512;
  }
}
