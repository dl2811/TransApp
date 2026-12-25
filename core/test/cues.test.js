import assert from 'node:assert/strict';
import test from 'node:test';
import { toCues } from '../web/cues.js';

const auto = (words, step = 300) => ({ events: [{ tStartMs: 0, dDurationMs: 99e4, segs: words.split(' ').map((w, i) => ({ utf8: (i ? ' ' : '') + w, tOffsetMs: i * step })) }] });

test('phụ đề soạn tay: gộp dòng thành câu, tách câu giữa dòng', () => {
  const cues = toCues({ events: [
    { tStartMs: 0, dDurationMs: 2000, segs: [{ utf8: '[Music]' }] },
    { tStartMs: 2000, dDurationMs: 2000, segs: [{ utf8: 'Black holes are places\nwhere gravity' }] },
    { tStartMs: 4000, dDurationMs: 4000, segs: [{ utf8: 'is extremely strong. Nothing can escape,' }] },
    { tStartMs: 8000, dDurationMs: 2000, segs: [{ utf8: 'not even light itself.' }] },
  ] });
  assert.deepEqual(cues.map((c) => c.text), ['Black holes are places where gravity is extremely strong.', 'Nothing can escape, not even light itself.']);
  assert.equal(cues[0].start, 2);
  assert.ok(cues[1].start > 5.5 && cues[1].start < 6.5);
});

test('phụ đề tự động: ghép từng từ, có và không có dấu câu', () => {
  assert.deepEqual(toCues(auto('Hello everyone and welcome back. Today we will learn physics.')).map((c) => c.text),
    ['Hello everyone and welcome back.', 'Today we will learn physics.']);
  const long = toCues(auto(Array(100).fill('word').join(' ')));
  assert.ok(long.length >= 4 && long.every((c) => c.text.length <= 160));
});

test('phụ đề tự động không dấu câu: ngắt đúng đầu câu dù không có chỗ nghỉ', () => {
  const text = 'plants need light to grow but too much sun can burn the leaves so you should move them to the shade when it gets really hot now let me show you how to water them';
  assert.deepEqual(toCues(auto(text)).map((c) => c.text), [
    'Plants need light to grow but too much sun can burn the leaves.',
    'So you should move them to the shade when it gets really hot.',
    'Now let me show you how to water them.',
  ]);
});

test('bỏ sự kiện xuống dòng aAppend và bỏ phụ đề trống', () => {
  assert.deepEqual(toCues({ events: [{ tStartMs: 0, aAppend: 1, segs: [{ utf8: '\n' }] }, { tStartMs: 1 }] }), []);
  assert.deepEqual(toCues({}), []);
});
