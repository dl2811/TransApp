/** Biến phụ đề (json3 của YouTube, VTT, SRT) thành các câu có mốc thời gian (giây) để dịch và đọc. */

const SENTENCE_END = /[.?!…。！？]["'”’)\]]*$/;
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

function clean(text) {
  return text
    .replace(/[\u200b\ufeff]/g, '')
    .replace(/\[[^\]]*\]|♪[^♪]*♪|[♪♫]/g, ' ') // [Music], lời bài hát
    .replace(/(^|\s)(>>+|-)\s+/g, '$1')
    .replace(/\s+/g, ' ');
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', lrm: '', rlm: '' };
const unescape = (text) => text.replace(/&(?:#(\d+)|(\w+));/g, (all, code, name) => (code ? String.fromCodePoint(Math.min(code, 0x10ffff)) : ENTITIES[name] ?? all));

/** Đọc tệp phụ đề, tự nhận dạng, trả về cùng dạng với json3. */
export function parseCaptions(body) {
  if (body.trimStart()[0] === '{') return JSON.parse(body);
  const ms = (time) => time.replace(',', '.').split(':').reduce((sum, part) => sum * 60 + Number(part), 0) * 1000;
  const events = [];
  for (const block of body.replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/)) {
    const lines = block.split('\n'), at = lines.findIndex((line) => line.includes('-->'));
    const times = lines[at]?.match(/([\d:]+[.,]\d+)\s*-->\s*([\d:]+[.,]\d+)/);
    if (!times) continue; // WEBVTT, NOTE, STYLE
    const text = unescape(lines.slice(at + 1).join('\n').replace(/<[^>]*>/g, '')).trim();
    if (text && events.at(-1)?.segs[0].utf8 !== text) events.push({ tStartMs: ms(times[1]), dDurationMs: ms(times[2]) - ms(times[1]), segs: [{ utf8: text }] });
    else if (text) events.at(-1).dDurationMs = ms(times[2]) - events.at(-1).tStartMs; // cùng một dòng, kéo dài thêm
  }
  return { events };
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
    u.end = Math.max(u.start + 0.05, Math.min(u.end, next, auto ? u.start + 0.15 + 0.05 * u.text.trim().length : Infinity));
  });
  return { units, auto };
}

/** Gộp các mẩu thành câu. Phụ đề không có dấu câu thì ngắt theo chỗ nghỉ và độ dài. */
export function toCues(json3) {
  const { units, auto } = unitsOf(json3);
  const punctuated = units.filter((u) => SENTENCE_END.test(u.text.trim())).length >= Math.max(1, units.length / (auto ? 60 : 12));
  if (auto && !punctuated && !units.some((u) => CJK.test(u.text))) return numbered(splitUnpunctuated(units));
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
  return numbered(cues);
}

const numbered = (cues) => cues.filter((c) => /[\p{L}\p{N}]/u.test(c.text)).map((c, id) => ({ id, ...c }));

// Tiếng Anh nói: câu mới hay bắt đầu bằng những từ này, và hiếm khi kết thúc bằng những từ kia.
const STARTERS = new Set(('so and but now then okay ok alright well because if when what how why let here there this that these those '
  + 'i you we they he she it the in on by before after see first second next finally also however').split(' '));
const STRONG = /^(so|but|now|okay|ok|alright|well|let|here's|first|finally|however|then|i|if|and|by|before|see)('\w+)?$/;
const DANGLING = new Set(('a an the of to in on at by for from with and or but so if is are was were be been am as than that this these those which who whose '
  + 'my your his her its our their i you we they he she it not no very just really more most can could will would should may might must do does did '
  + "have has had i'm you're we're they're it's that's there's what how why when where because while into about over under between now okay ok alright also then").split(' '));

/**
 * Phụ đề tự động không có dấu câu: chọn các chỗ ngắt sao cho mỗi đoạn dài vừa phải, ngắt ở chỗ nghỉ hơi, trước từ hay mở đầu
 * câu và không bỏ lửng mạo từ, giới từ. Bộ dịch hiểu sai nhiều nhất là khi câu bị cắt ngang.
 */
function splitUnpunctuated(units) {
  const words = units.map((u) => u.text.trim().toLowerCase()), n = words.length;
  const cost = (i) => { // ngắt ngay trước từ thứ i
    if (i === n) return 0;
    const gap = units[i].start - units[i - 1].end;
    if (gap > 1.2) return -8;
    return 4 - Math.min(6, Math.max(0, gap) * 10) - (STRONG.test(words[i]) ? 2.5 : STARTERS.has(words[i]) ? 1 : 0) + (DANGLING.has(words[i - 1]) ? 6 : 0);
  };
  const best = [0], from = [0];
  for (let i = 1; i <= n; i++) {
    best[i] = Infinity;
    for (let size = 1; size <= 30 && size <= i; size++) {
      const total = best[i - size] + cost(i) + (size < 5 ? (5 - size) * 1.5 : 0) + (size > 16 ? (size - 16) * 0.6 : 0);
      if (total < best[i]) [best[i], from[i]] = [total, i - size];
    }
  }
  const cues = [];
  for (let end = n; end > 0; end = from[end]) {
    const part = units.slice(from[end], end);
    const text = part.map((u) => u.text.trim()).join(' ').replace(/\bi\b/g, 'I');
    cues.unshift({ start: part[0].start, end: part.at(-1).end, text: `${text[0].toUpperCase()}${text.slice(1)}.` });
  }
  return cues;
}
