/** Biến phụ đề json3 của YouTube thành các câu có mốc thời gian (giây) để dịch và đọc. */

const SENTENCE_END = /[.?!…。！？]["'”’)\]]*$/;
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

function clean(text) {
  return text
    .replace(/[\u200b\ufeff]/g, '')
    .replace(/\[[^\]]*\]|♪[^♪]*♪|[♪♫]/g, ' ') // [Music], lời bài hát
    .replace(/(^|\s)(>>+|-)\s+/g, '$1')
    .replace(/\s+/g, ' ');
}

/** Các mẩu chữ theo thứ tự thời gian: từng từ với phụ đề tự động, từng dòng với phụ đề soạn tay. */
export function unitsOf(json3) {
  const events = (json3.events ?? []).filter((e) => e.segs && !e.aAppend);
  const auto = events.some((e) => e.segs.some((s) => s.tOffsetMs));
  const units = [];
  for (const e of events) {
    const begin = e.tStartMs ?? 0, end = begin + (e.dDurationMs ?? 0);
    if (auto) {
      for (const s of e.segs) {
        const text = clean(s.utf8 ?? '');
        if (text.trim()) units.push({ start: (begin + (s.tOffsetMs ?? 0)) / 1000, end: end / 1000, text });
      }
    } else {
      const text = clean(e.segs.map((s) => s.utf8 ?? '').join('')).trim();
      if (!text) continue;
      // Một dòng có thể chứa cuối câu này và đầu câu kia: tách ra, chia thời gian theo số ký tự.
      const parts = text.match(/.+?(?:[.?!…]["'”’)]*(?=\s)|[。！？]|$)/g) ?? [text];
      let at = 0;
      for (const part of parts) {
        const from = begin + ((end - begin) * at) / text.length;
        at += part.length;
        if (part.trim()) units.push({ start: from / 1000, end: (begin + ((end - begin) * at) / text.length) / 1000, text: part.trim() });
      }
    }
  }
  units.sort((a, b) => a.start - b.start);
  units.forEach((u, i) => {
    const next = units[i + 1]?.start ?? Infinity;
    u.end = Math.max(u.start + 0.05, Math.min(u.end, next, auto ? u.start + 0.8 : Infinity));
  });
  return { units, auto };
}

/** Gộp các mẩu thành câu. Phụ đề không có dấu câu thì ngắt theo chỗ nghỉ và độ dài. */
export function toCues(json3) {
  const { units, auto } = unitsOf(json3);
  const punctuated = units.filter((u) => SENTENCE_END.test(u.text.trim())).length >= Math.max(1, units.length / (auto ? 60 : 12));
  const cues = [];
  let cue = null;
  const flush = () => {
    if (cue) cues.push(cue);
    cue = null;
  };
  units.forEach((u, i) => {
    if (cue) {
      const spaced = CJK.test(cue.text.at(-1)) || CJK.test(u.text[0]) ? '' : ' ';
      cue.text = `${cue.text.trimEnd()}${auto && !u.text.startsWith(' ') && !spaced ? '' : spaced}${u.text.trim()}`;
      cue.end = u.end;
    } else {
      cue = { start: u.start, end: u.end, text: u.text.trim() };
    }
    const next = units[i + 1];
    if (!next) return flush();
    const gap = next.start - u.end, weight = cue.text.length * (CJK.test(cue.text) ? 3 : 1), length = cue.end - cue.start;
    const tiny = weight < 20 && gap < 0.3; // "Yes." đi cùng câu sau
    if (SENTENCE_END.test(cue.text) && !tiny) return flush();
    if (gap > 1.2 || weight > 240 || length > 14) return flush();
    if (/[,;:，、；：]$/.test(cue.text) && (weight > 120 || length > 8)) return flush();
    if (!punctuated && ((gap > 0.35 && weight > 40) || weight > 110)) return flush();
  });
  return cues.filter((c) => /[\p{L}\p{N}]/u.test(c.text)).map((c, id) => ({ id, ...c }));
}
