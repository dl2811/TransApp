/**
 * Tách phần tiếng ra khỏi MP4 và WebM. Chạy cả trong trang video (listen.js) lẫn trong bộ thuyết minh (listener.js),
 * nên là script thường, để lại globalThis.ThuyetMinhDemux.
 *
 * Kết quả là các mẩu { start, duration, kind, head, body }: head + body là một tệp giải mã được, và thân của nhiều mẩu liền nhau
 * có cùng head ghép lại vẫn giải mã được. duration = 0 nếu chưa biết. AAC được gói lại thành ADTS vì máy nào cũng đọc được.
 */
(() => {
  const join = (parts) => {
    const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) {
      all.set(p, at);
      at += p.length;
    }
    return all;
  };
  const viewOf = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
  const NONE = new Uint8Array(0);

  // ---- MP4
  /** Các hộp con nằm trọn trong [at, end). */
  function* boxes(b, at = 0, end = b.length) {
    const v = viewOf(b);
    while (at + 8 <= end) {
      const type = String.fromCharCode(b[at + 4], b[at + 5], b[at + 6], b[at + 7]);
      let size = v.getUint32(at), head = 8;
      if (size === 1) {
        if (at + 16 > end) return;
        size = Number(v.getBigUint64(at + 8));
        head = 16;
      } else if (size === 0) size = end - at;
      if (size < head || at + size > end) return;
      yield { type, at, body: at + head, end: at + size };
      at += size;
    }
  }
  function find(b, path, at, end) {
    let box = { body: at ?? 0, end: end ?? b.length };
    for (const type of path) {
      box = [...boxes(b, box.body, box.end)].find((x) => x.type === type);
      if (!box) return null;
    }
    return box;
  }

  /** AudioSpecificConfig nằm trong esds: đi qua các thẻ có độ dài kiểu biến đổi. */
  function specificConfig(b, at, end) {
    const read = () => {
      const tag = b[at++];
      let size = 0, c;
      do {
        c = b[at++];
        size = (size << 7) | (c & 127);
      } while (c & 128 && at < end);
      return { tag, size };
    };
    at += 4;
    while (at < end) {
      const { tag, size } = read();
      if (tag === 3) {
        const flags = b[at + 2];
        at += 3 + (flags & 128 ? 2 : 0) + (flags & 64 ? 1 + b[at + 3] : 0) + (flags & 32 ? 2 : 0);
      } else if (tag === 4) at += 13;
      else if (tag === 5) return b.slice(at, at + size);
      else at += size;
    }
    return null;
  }

  /** Bảy byte đầu mỗi khung ADTS, hoặc null nếu loại AAC này không gói được. */
  function adtsOf(config) {
    if (!config || config.length < 2) return null;
    let bit = 0;
    const read = (n) => {
      let x = 0;
      while (n--) {
        x = (x << 1) | ((config[bit >> 3] >> (7 - (bit & 7))) & 1);
        bit++;
      }
      return x;
    };
    let object = read(5);
    const rate = read(4), channels = (rate === 15 && read(24), read(4));
    if (object === 5 || object === 29) { // HE-AAC: phần lõi vẫn là AAC thường, bộ giải mã tự nhận ra phần mở rộng
      if (read(4) === 15) read(24);
      object = read(5);
    }
    if (object < 1 || object > 4 || rate > 12 || !channels || channels > 7) return null;
    return (size) => {
      const n = size + 7;
      return [0xff, 0xf1, ((object - 1) << 6) | (rate << 2) | (channels >> 2), ((channels & 3) << 6) | (n >> 11), (n >> 3) & 255, ((n & 7) << 5) | 31, 0xfc];
    };
  }

  /** Đọc moov: rãnh tiếng đầu tiên, hoặc null nếu không có hay bị khóa bản quyền. */
  function audioTrack(b, moov) {
    let locked = false;
    for (const trak of boxes(b, moov.body, moov.end)) {
      if (trak.type !== 'trak') continue;
      const handler = find(b, ['mdia', 'hdlr'], trak.body, trak.end);
      if (!handler || String.fromCharCode(...b.subarray(handler.body + 8, handler.body + 12)) !== 'soun') continue;
      const v = viewOf(b);
      const tkhd = find(b, ['tkhd'], trak.body, trak.end), mdhd = find(b, ['mdia', 'mdhd'], trak.body, trak.end);
      const stbl = find(b, ['mdia', 'minf', 'stbl'], trak.body, trak.end), stsd = stbl && find(b, ['stsd'], stbl.body, stbl.end);
      const entry = stsd && [...boxes(b, stsd.body + 8, stsd.end)][0];
      if (!tkhd || !mdhd || !entry) continue;
      if (entry.type === 'enca') {
        locked = true;
        continue;
      }
      const id = v.getUint32(tkhd.body + (b[tkhd.body] ? 20 : 12)), timescale = v.getUint32(mdhd.body + (b[mdhd.body] ? 20 : 12));
      const version = v.getUint16(entry.body + 8), extra = version === 1 ? 16 : version === 2 ? 36 : 0;
      const inner = entry.body + 28 + extra;
      const esds = find(b, ['esds'], inner, entry.end) ?? find(b, ['wave', 'esds'], inner, entry.end);
      const adts = entry.type === 'mp4a' && esds ? adtsOf(specificConfig(b, esds.body, esds.end)) : null;
      let defaults = { duration: 0, size: 0 };
      const mvex = find(b, ['mvex'], moov.body, moov.end);
      if (mvex) for (const t of boxes(b, mvex.body, mvex.end)) {
        if (t.type === 'trex' && v.getUint32(t.body + 4) === id) defaults = { duration: v.getUint32(t.body + 12), size: v.getUint32(t.body + 16) };
      }
      const tracks = [...boxes(b, moov.body, moov.end)].filter((x) => x.type === 'trak').length;
      return { id, timescale, adts, defaults, stbl, alone: tracks === 1 };
    }
    return locked ? { locked } : null;
  }

  function adtsPiece(track, samples, bytes) {
    const parts = [];
    let duration = 0;
    for (const s of samples) {
      const data = bytes(s);
      if (data.length !== s.size || !s.size) continue;
      parts.push(new Uint8Array(track.adts(s.size)), data);
      duration += s.duration;
    }
    return { kind: 'aac', duration: duration / track.timescale, head: NONE, body: join(parts) };
  }

  /** Dòng byte của một SourceBuffer kiểu mp4, đưa vào từng khúc bất kỳ. */
  class Mp4Stream {
    rest = NONE;
    push(bytes) {
      this.rest = this.rest.length ? join([this.rest, bytes]) : bytes;
      const pieces = [];
      let done = 0;
      for (const box of boxes(this.rest)) {
        const whole = this.rest.subarray(box.at, box.end);
        if (box.type === 'ftyp') this.ftyp = whole.slice();
        else if (box.type === 'moov') {
          this.track = audioTrack(whole, { body: 8, end: whole.length });
          this.head = join([this.ftyp ?? NONE, whole]);
          this.moof = null;
        } else if (box.type === 'moof') this.moof = whole.slice();
        else if (box.type === 'mdat' && this.moof) {
          const piece = this.track && !this.track.locked && this.fragment(this.moof, whole);
          if (piece) pieces.push(piece);
          this.moof = null;
        }
        done = box.end;
      }
      this.rest = this.rest.slice(done);
      return pieces;
    }
    fragment(moof, mdat) {
      const { track } = this, v = viewOf(moof), samples = [];
      let start = null, cursor = 0;
      for (const traf of boxes(moof, 8)) {
        if (traf.type !== 'traf') continue;
        const tfhd = find(moof, ['tfhd'], traf.body, traf.end);
        if (!tfhd || v.getUint32(tfhd.body + 4) !== track.id) continue;
        const flags = v.getUint32(tfhd.body) & 0xffffff;
        let at = tfhd.body + 8, { duration, size } = track.defaults;
        if (flags & 1) at += 8;
        if (flags & 2) at += 4;
        if (flags & 8) { duration = v.getUint32(at); at += 4; }
        if (flags & 16) size = v.getUint32(at);
        const tfdt = find(moof, ['tfdt'], traf.body, traf.end);
        if (tfdt && start === null) start = moof[tfdt.body] ? Number(v.getBigUint64(tfdt.body + 4)) : v.getUint32(tfdt.body + 4);
        for (const trun of boxes(moof, traf.body, traf.end)) {
          if (trun.type !== 'trun') continue;
          const f = v.getUint32(trun.body) & 0xffffff, count = v.getUint32(trun.body + 4);
          let p = trun.body + 8;
          if (f & 1) { cursor = v.getInt32(p); p += 4; }
          if (f & 4) p += 4;
          for (let i = 0; i < count && p <= trun.end; i++) {
            const s = { at: cursor, duration, size };
            if (f & 0x100) { s.duration = v.getUint32(p); p += 4; }
            if (f & 0x200) { s.size = v.getUint32(p); p += 4; }
            if (f & 0x400) p += 4;
            if (f & 0x800) p += 4;
            cursor += s.size;
            samples.push(s);
          }
        }
      }
      if (start === null || !samples.length) return null;
      start /= track.timescale;
      // Vị trí mẫu tính từ đầu moof; mdat nằm ngay sau. (Có hộp chen giữa thì các vị trí lệch đều, bù theo mẫu đầu tiên.)
      if (track.adts) {
        const inside = samples[0].at - moof.length, shift = inside < 8 || inside > mdat.length ? samples[0].at - 8 : moof.length;
        return { start, ...adtsPiece(track, samples, (s) => mdat.subarray(s.at - shift, s.at - shift + s.size)) };
      }
      if (!track.alone) return null;
      return { start, duration: samples.reduce((n, s) => n + s.duration, 0) / track.timescale, kind: 'mp4', head: this.head, body: join([moof, mdat]) };
    }
    reset() {
      this.rest = NONE;
      this.moof = null;
    }
    get locked() { return Boolean(this.track?.locked); }
  }

  // ---- WebM
  const EBML = 0x1a45dfa3, SEGMENT = 0x18538067, CLUSTER = 0x1f43b675, INFO = 0x1549a966, TRACKS = 0x1654ae6b, SCALE = 0x2ad7b1, TIME = 0xe7;
  const SIMPLE = 0xa3, GROUP = 0xa0, ENCODING = 0x5035;
  /** Một phần tử: mã, chỗ bắt đầu nội dung, chỗ hết (Infinity nếu không ghi độ dài). null nếu thiếu byte. */
  function element(b, at) {
    if (at >= b.length) return null;
    const wide = Math.clz32(b[at]) - 23;
    if (wide > 4 || at + wide >= b.length) return null;
    let id = 0;
    for (let i = 0; i < wide; i++) id = id * 256 + b[at + i];
    const p = at + wide, n = Math.clz32(b[p]) - 23;
    if (n > 8 || p + n > b.length) return null;
    let size = b[p] & (255 >> n), unknown = size === 255 >> n;
    for (let i = 1; i < n; i++) {
      size = size * 256 + b[p + i];
      unknown &&= b[p + i] === 255;
    }
    return { id, at, sizeAt: p, body: p + n, end: unknown ? Infinity : p + n + size };
  }
  const number = (b, e) => b.subarray(e.body, e.end).reduce((n, x) => n * 256 + x, 0);
  const contains = (b, e, id, inside) => { // tìm theo cây, chỉ đi vào những phần tử cho phép
    for (let c = element(b, e.body); c && c.end <= e.end; c = element(b, c.end)) {
      if (c.id === id || (inside.includes(c.id) && contains(b, c, id, inside))) return true;
      if (c.end >= e.end) break;
    }
    return false;
  };

  class WebmStream {
    rest = NONE;
    push(bytes) {
      this.rest = this.rest.length ? join([this.rest, bytes]) : bytes;
      const pieces = [], b = this.rest;
      let at = 0;
      for (;;) {
        const e = element(b, at);
        if (!e) break;
        if (e.id === SEGMENT) { // chỉ bỏ phần đầu, đi tiếp vào trong; ghi lại là "không rõ độ dài"
          const head = b.slice(e.at, e.body);
          head.fill(255, e.sizeAt - e.at);
          head[e.sizeAt - e.at] = b[e.sizeAt] | (255 >> (e.body - e.sizeAt));
          this.parts?.push(head);
          at = e.body;
          continue;
        }
        let { end } = e;
        if (end === Infinity) end = e.id === CLUSTER ? this.clusterEnd(b, e) : 0;
        if (!end || end > b.length) break;
        const whole = b.subarray(at, end);
        if (e.id === EBML) {
          this.parts = [whole.slice()];
          this.scale = 1e6;
          this.locked = false;
        } else if (e.id === INFO || e.id === TRACKS) {
          if (e.id === INFO) for (let c = element(b, e.body); c && c.end <= end; c = element(b, c.end)) if (c.id === SCALE) this.scale = number(b, c);
          if (e.id === TRACKS) this.locked = contains(b, e, ENCODING, [0xae, 0x6d80, 0x6240]);
          this.parts?.push(whole.slice());
        } else if (e.id === CLUSTER && this.parts && !this.locked) {
          const piece = this.cluster(b, e, end);
          if (piece) pieces.push(piece);
        }
        at = end;
      }
      this.rest = b.slice(at);
      return pieces;
    }
    clusterEnd(b, e) {
      for (let c = element(b, e.body); c; c = element(b, c.end)) {
        if ([CLUSTER, EBML, SEGMENT, 0x1c53bb6b, 0x1254c367].includes(c.id)) return c.at;
        if (c.end > b.length) return 0;
      }
      return 0;
    }
    cluster(b, e, end) {
      let time = null, last = 0, blocks = 0;
      for (let c = element(b, e.body); c && c.end <= end; c = element(b, c.end)) {
        const block = c.id === SIMPLE ? c : c.id === GROUP ? element(b, c.body) : null;
        if (c.id === TIME) time = number(b, c);
        else if (block) {
          const p = block.body + (b[block.body] & 128 ? 1 : 2);
          last = viewOf(b).getInt16(p);
          blocks++;
        }
        if (c.end >= end) break;
      }
      if (time === null || !blocks) return null;
      const unit = this.scale / 1e9, step = blocks > 1 ? last / (blocks - 1) : 0;
      return { start: time * unit, duration: (last + step) * unit, kind: 'webm', head: join(this.parts), body: b.slice(e.at, end) };
    }
    reset() { this.rest = NONE; }
  }

  // ---- Tệp MP4 thường (không chia mảnh), đọc từng khoảng byte qua read(from, to) -> Uint8Array
  class Mp4File {
    constructor(read) { this.read = read; }
    /** Tìm moov ở đầu hoặc cuối tệp, lập danh sách mẫu tiếng. Trả về false nếu tệp không có tiếng đọc được. */
    async open() {
      for (let at = 0, i = 0; i < 20; i++) {
        const b = await this.read(at, at + 16);
        if (b.length < 8) return false;
        const v = viewOf(b), type = String.fromCharCode(...b.subarray(4, 8));
        const size = v.getUint32(0) === 1 ? Number(v.getBigUint64(8)) : v.getUint32(0);
        if (type === 'moov') {
          if (size > 40e6) return false;
          const moov = await this.read(at, at + size);
          const track = audioTrack(moov, { body: 8, end: moov.length });
          if (!track?.adts) return false;
          this.track = track;
          this.samples = samplesOf(moov, track);
          return this.samples.length > 0;
        }
        if (size < 8) return false;
        at += size;
      }
      return false;
    }
    get duration() {
      const last = this.samples.at(-1);
      return last.start + last.duration / this.track.timescale;
    }
    /** Mẩu tiếng từ giây `from`, dài khoảng `seconds`. */
    async piece(from, seconds) {
      const all = this.samples;
      let low = 0, high = all.length;
      while (low < high) {
        const mid = (low + high) >> 1;
        if (all[mid].start <= from + 0.01) low = mid + 1;
        else high = mid;
      }
      const first = Math.max(0, low - 1), wanted = [];
      for (let i = first; i < all.length && all[i].start < from + seconds; i++) wanted.push(all[i]);
      if (!wanted.length) return null;
      // Tiếng và hình nằm xen kẽ: gom các mẫu tiếng gần nhau vào một lượt tải.
      const runs = [];
      for (const s of wanted) {
        const run = runs.at(-1);
        if (run && s.at >= run.from && s.at - run.to < 65536) run.to = Math.max(run.to, s.at + s.size);
        else runs.push({ from: s.at, to: s.at + s.size });
      }
      for (let i = 0; i < runs.length; i += 4) await Promise.all(runs.slice(i, i + 4).map(async (run) => (run.bytes = await this.read(run.from, run.to))));
      const bytes = (s) => {
        const run = runs.find((r) => s.at >= r.from && s.at + s.size <= r.to);
        return run.bytes.subarray(s.at - run.from, s.at - run.from + s.size);
      };
      return { start: wanted[0].start, ...adtsPiece(this.track, wanted, bytes) };
    }
  }

  function samplesOf(b, { stbl, timescale }) {
    const v = viewOf(b), box = (type) => find(b, [type], stbl.body, stbl.end);
    const stsz = box('stsz'), stts = box('stts'), stsc = box('stsc'), stco = box('stco'), co64 = box('co64');
    if (!stsz || !stts || !stsc || !(stco || co64)) return [];
    const fixed = v.getUint32(stsz.body + 4), count = v.getUint32(stsz.body + 8);
    const chunks = v.getUint32((stco ?? co64).body + 4), rows = v.getUint32(stsc.body + 4);
    const samples = [];
    let row = 0, n = 0, time = 0, group = 0, left = v.getUint32(stts.body + 8);
    for (let chunk = 0; chunk < chunks && n < count; chunk++) {
      if (row + 1 < rows && v.getUint32(stsc.body + 8 + (row + 1) * 12) === chunk + 1) row++;
      let at = stco ? v.getUint32(stco.body + 8 + chunk * 4) : Number(v.getBigUint64(co64.body + 8 + chunk * 8));
      for (let i = v.getUint32(stsc.body + 12 + row * 12); i > 0 && n < count; i--, n++) {
        const size = fixed || v.getUint32(stsz.body + 12 + n * 4), duration = v.getUint32(stts.body + 12 + group * 8);
        samples.push({ at, size, duration, start: time / timescale });
        at += size;
        time += duration;
        if (--left === 0 && group + 1 < v.getUint32(stts.body + 4)) left = v.getUint32(stts.body + 8 + ++group * 8);
      }
    }
    return samples;
  }

  globalThis.ThuyetMinhDemux = {
    join,
    Mp4File,
    /** Bộ đọc cho kiểu nội dung của SourceBuffer, hoặc null nếu kiểu đó chắc chắn không có tiếng. */
    streamFor(type) {
      const codecs = /codecs="?([^"]*)/i.exec(type)?.[1];
      if (/^video\//i.test(type) && codecs && !/mp4a|opus|vorbis|ac-3|ec-3|flac/i.test(codecs)) return null;
      if (/^(audio|video)\/mp4/i.test(type)) return new Mp4Stream();
      if (/^audio\/webm/i.test(type)) return new WebmStream();
      return null;
    },
  };
})();
