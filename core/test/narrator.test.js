import assert from 'node:assert/strict';
import test from 'node:test';
import { Narrator, subtitleParts } from '../web/narrator.js';

/** Video và đồng hồ giả: mỗi nhịp 0,25 giây, video chỉ chạy khi không bị bắt chờ. */
function world({ cues, seconds = 1, translate, latency = 0 }) {
  const w = { now: 0, time: 0, playing: true, held: false, rate: 1, ad: false, plays: [], log: [], subtitles: [], states: [] };
  w.narrator = new Narrator({
    clock: () => w.now,
    translate: translate ?? (async (texts) => texts.map((t) => `vi ${t}`)),
    synth: async (text, speed) => {
      if (latency) { const until = w.now + latency; while (w.now < until) await new Promise(setImmediate); }
      return { samples: new Float32Array(1), duration: seconds / speed };
    },
    audio: { play: (_, delay) => w.plays.push({ wall: w.now + delay, video: w.time + delay * w.rate }), pause: () => w.log.push('pause'), resume: () => w.log.push('resume'), stop: () => w.log.push('stop') },
    page: { hold: (on) => (w.held = on), subtitle: (t) => t && (w.shown = t, w.subtitles.push(t)) },
    status: (s, d) => w.states.push(d ? `${s}: ${d}` : s),
  });
  w.run = async (duration) => {
    for (let t = 0; t < duration; t += 0.25) {
      const playing = w.playing && !w.held;
      w.narrator.onTime({ time: w.time, playing, rate: w.rate, ad: w.ad });
      for (let i = 0; i < 40; i++) await new Promise(setImmediate);
      w.now += 0.25;
      if (w.playing && !w.held) w.time += 0.25 * w.rate;
    }
  };
  w.narrator.load(cues, 'en');
  return w;
}
const every = (step, count) => Array.from({ length: count }, (_, id) => ({ id, start: 1 + id * step, end: 1 + id * step + step * 0.9, text: `câu ${id}` }));
const near = (a, b, d = 0.3) => assert.ok(Math.abs(a - b) <= d, `${a} khác ${b}`);

test('đọc đúng lúc theo hình', async () => {
  const w = world({ cues: every(3, 5) });
  await w.run(18);
  assert.equal(w.plays.length, 5);
  w.plays.forEach((p, i) => near(p.video, 1 + i * 3));
});

test('bắt hình chờ khi chưa làm xong, rồi thả', async () => {
  const w = world({ cues: every(3, 5), latency: 2 });
  await w.run(1);
  assert.equal(w.held, true);
  assert.equal(w.plays.length, 0);
  await w.run(30);
  assert.equal(w.plays.length, 5);
  w.plays.forEach((p, i) => near(p.video, 1 + i * 3));
});

test('câu dài: đọc nhanh hơn, không chồng tiếng, hình chờ khi trễ quá', async () => {
  const w = world({ cues: every(2, 8), seconds: 6 });
  await w.run(60);
  assert.equal(w.plays.length, 8);
  for (let i = 1; i < 8; i++) assert.ok(w.plays[i].wall - w.plays[i - 1].wall >= 6 / 1.6 - 0.01, 'chồng tiếng');
  w.plays.forEach((p, i) => assert.ok(p.video - (1 + i * 2) < 3.2, 'trễ quá'));
});

test('dừng, phát tiếp, tua', async () => {
  const w = world({ cues: every(4, 10), seconds: 3 });
  await w.run(2);
  w.playing = false;
  await w.run(5);
  assert.deepEqual(w.log.slice(-1), ['pause']);
  assert.equal(w.plays.length, 1);
  w.playing = true;
  await w.run(1);
  assert.deepEqual(w.log.slice(-1), ['resume']);
  w.time = 24;
  await w.run(6);
  near(w.plays[1].video, 25);
  w.time = 0;
  await w.run(3);
  near(w.plays.at(-1).video, 1);
});

test('im lặng khi có quảng cáo và khi xem nhanh vẫn khớp', async () => {
  const w = world({ cues: every(3, 6) });
  w.ad = true;
  await w.run(6);
  assert.equal(w.plays.length, 0);
  assert.equal(w.held, false);
  w.ad = false;
  w.time = 0;
  w.rate = 1.5;
  await w.run(14);
  assert.equal(w.plays.length, 6);
  w.plays.forEach((p, i) => near(p.video, 1 + i * 3, 0.5));
});

test('đổi bộ dịch giữa chừng: câu chưa đọc được dịch lại, lỗi của bộ dịch cũ bị bỏ qua', async () => {
  let engine = 'cũ', fail = null;
  const w = world({ cues: every(3, 8), translate: (texts) => (engine === 'treo' ? new Promise((_, reject) => (fail = reject)) : Promise.resolve(texts.map((t) => `${engine} ${t}`))) });
  await w.run(2);
  assert.match(w.shown, /^cũ/);
  engine = 'treo';
  w.narrator.forgetTranslations();
  await w.run(0.5);
  engine = 'mới';
  w.narrator.forgetTranslations();
  fail(new Error('đã đóng'));
  await w.run(4);
  assert.match(w.shown, /^mới/);
  assert.ok(!w.states.some((s) => s.startsWith('error')));
});

test('lỗi dịch thì thả hình và báo lỗi', async () => {
  const w = world({ cues: every(3, 3), translate: async () => { throw new Error('chưa tải bộ dịch'); } });
  await w.run(1);
  assert.equal(w.held, false);
  assert.equal(w.states.at(-1), 'error: chưa tải bộ dịch');
});

test('phụ đề hiện từng đoạn ngắn theo giọng đọc', async () => {
  const text = 'Vì vậy, tôi đã ném một mảnh vải kỹ thuật số lên kính thiên văn Hubble, nhiều lần liên tiếp cho đến khi tôi làm đúng.';
  const parts = subtitleParts(text);
  assert.equal(parts.join(' '), text);
  assert.ok(parts.length >= 3 && parts.every((p) => p.length <= 50), parts.join(' | '));
  assert.deepEqual(subtitleParts('Kể cả ánh sáng.'), ['Kể cả ánh sáng.']);
  const w = world({ cues: every(9, 1), seconds: 6, translate: async () => [text] });
  await w.run(5);
  w.playing = false; // dừng giữa câu thì giữ nguyên đoạn đang hiện
  const shown = w.shown;
  await w.run(5);
  assert.equal(w.shown, shown);
  w.playing = true;
  await w.run(5);
  assert.deepEqual(w.subtitles, parts);
});
