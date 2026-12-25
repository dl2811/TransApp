import assert from 'node:assert/strict';
import test from 'node:test';
import { cuesOf, Listener } from '../web/listener.js';
import { Narrator } from '../web/narrator.js';

/** Lời nói giả: cứ 4 giây một câu dài 3 giây. Mẫu âm thanh mang luôn số giây để biết đoạn nào được nghe. */
const speech = (from, to) => {
  const segments = [];
  for (let i = Math.floor(from / 4); i * 4 < to; i++) {
    const start = Math.max(from, i * 4 + 0.5), end = Math.min(to, i * 4 + 3.5);
    if (end - start > 0.2) segments.push({ start: start - from, end: end - from, tokens: [' Câu', ` ${i}${end === to ? ' cụt' : ''}.`], times: [0, 0.3] });
  }
  return segments;
};
const settle = async () => { for (let i = 0; i < 40; i++) await new Promise(setImmediate); };

function world({ lead = 30, piece = 5, length = 120, first = 0, file = false } = {}) {
  const w = { now: 0, time: 0, held: false, wants: true, found: [], heard: [], plays: [], states: [], problems: [], loaded: -1 };
  const clock = () => w.now;
  w.listener = new Listener({
    clock,
    decode: async (run) => {
      const samples = new Float32Array(Math.round(run.duration * 16000));
      for (let i = 0; i < samples.length; i++) samples[i] = run.start + i / 16000;
      return samples;
    },
    recognize: async (samples) => {
      const from = samples.find((x) => x > 0) ?? 0, to = samples.at(-1);
      w.heard.push([from, to]);
      return { lang: 'en', segments: speech(from, to) };
    },
    remote: () => ({ open: async () => true, duration: length, piece: async (from, s) => ({ start: from, duration: Math.min(s, length - from), kind: 'aac', key: '', head: '', body: '' }) }),
    found: (f) => { w.found.push(f); w.narrator.heard(f); },
    problem: (t) => w.problems.push(t),
  });
  w.narrator = new Narrator({
    clock,
    translate: async (texts) => texts.map((t) => `vi ${t}`),
    synth: async (text, speed) => ({ samples: new Float32Array(1), duration: 1.5 / speed, text }),
    audio: { play: (_, delay) => w.plays.push({ video: w.time + delay, text: w.shownNext }), pause() {}, resume() {}, stop() {} },
    page: { hold: (on) => (w.held = on), subtitle: (t) => { if (t) w.plays.at(-1).text = t; } },
    status: (s, d) => w.states.push(d ? `${s}: ${d}` : s),
  });
  w.narrator.listen();
  w.listener.start();
  w.run = async (seconds) => {
    for (let t = 0; t < seconds; t += 0.25) {
      // Trang tải trước `lead` giây, từng mẩu một.
      const base = Math.floor(w.time / piece) * piece;
      if (w.loaded < base) w.loaded = base;
      if (file) { if (!w.sent) w.listener.add({ t: 'audiofile', source: 'f', url: 'x' }); w.sent = true; }
      else if (w.loaded < Math.min(length, w.time + lead)) {
        const start = w.loaded + (w.loaded === 0 ? first : 0);
        w.listener.add({ t: 'audio', source: 1, start, duration: Math.min(length, w.loaded + piece) - start, kind: 'aac', key: '', head: '', body: '' });
        w.loaded += piece;
      }
      const message = { time: w.time, playing: w.wants && !w.held, rate: 1, ad: false, duration: length };
      w.listener.onTime(message);
      w.narrator.onTime(message);
      await settle();
      w.now += 0.25;
      if (w.wants && !w.held) w.time = Math.min(length, w.time + 0.25);
    }
  };
  return w;
}
const numbers = (w) => w.plays.map((p) => Number(p.text.match(/\d+/)[0]));
const inOrder = (w, from, to) => assert.deepEqual(numbers(w), Array.from({ length: to - from }, (_, i) => from + i));

test('ghép mảnh chữ thành từ và câu', () => {
  assert.deepEqual(cuesOf([{ start: 10, end: 14, tokens: [' ev', 'ery', 'body', ',', ' sit', ' down', '.', ' Now', ' we', ' start', ' again', '.'], times: [0, 0.1, 0.2, 0.3, 0.5, 0.7, 0.8, 2, 2.2, 2.4, 2.6, 2.9] }]).map((c) => c.text),
    ['everybody, sit down.', 'Now we start again.']);
  const [a, b] = cuesOf([{ start: 0, end: 6, tokens: [...'朋友们，晚上好。欢迎大家来参加今天晚上的活动。'], times: [...Array(24).keys()].map((i) => i / 4) }]);
  assert.equal(a.text + b.text, '朋友们，晚上好。欢迎大家来参加今天晚上的活动。');
  assert.ok(Math.abs(b.start - 2) < 0.3);
});

test('chờ nghe trước một đoạn rồi mới phát, đọc đủ mọi câu, không đọc câu bị cắt ngang', async () => {
  const w = world();
  await w.run(1);
  assert.equal(w.held, true);
  assert.equal(w.states[0], 'listening');
  await w.run(170);
  inOrder(w, 0, 30);
  assert.ok(w.plays.every((p) => !/cụt/.test(p.text)), 'có câu cụt');
  w.plays.forEach((p, i) => assert.ok(Math.abs(p.video - (i * 4 + 0.5)) < 0.8, `câu ${i} lúc ${p.video}`));
  assert.equal(w.held, false);
  assert.deepEqual(w.problems, []);
});

test('trang chỉ tải trước 6 giây vẫn phát được', async () => {
  const w = world({ lead: 6, piece: 2 });
  await w.run(330);
  assert.ok(w.time > 110, `mới tới ${w.time}`);
  assert.ok(new Set(numbers(w)).size >= 27, `${numbers(w)}`);
});

test('tua tới rồi tua lui: nghe chỗ mới, không nghe lại chỗ cũ', async () => {
  const w = world();
  await w.run(20);
  w.time = 80;
  w.loaded = 80;
  w.plays = [];
  await w.run(12);
  assert.equal(numbers(w)[0], 20);
  w.time = 4;
  w.loaded = 999;
  w.plays = [];
  const before = w.heard.length;
  await w.run(6);
  assert.equal(numbers(w)[0], 1);
  assert.equal(w.heard.slice(before).filter(([from]) => from < 20).length, 0);
});

test('tua lui về chỗ chưa nghe thì chờ, không đọc nhầm', async () => {
  const w = world();
  w.time = 80;
  w.loaded = 80;
  await w.run(10);
  w.time = 20;
  w.loaded = 20;
  w.plays = [];
  await w.run(0.5);
  assert.equal(w.held, true);
  await w.run(10);
  assert.equal(numbers(w)[0], 5);
});

test('tiếng bắt đầu trễ hơn hình một chút', async () => {
  const w = world({ first: 0.6 });
  await w.run(20);
  assert.deepEqual(numbers(w).slice(0, 3), [0, 1, 2]);
});

test('video là một tệp thường', async () => {
  const w = world({ file: true });
  await w.run(140);
  inOrder(w, 0, 30);
});

test('không lấy được tiếng thì báo', async () => {
  const w = world({ lead: -1 });
  await w.run(40);
  assert.match(w.problems[0], /không cho lấy tiếng/);
});
