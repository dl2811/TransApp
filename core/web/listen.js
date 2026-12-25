/**
 * Lấy phần tiếng mà trình phát của trang tự tải, để nhận dạng khi video không có phụ đề. Chèn trước khi trang chạy, sau demux.js
 * và trước page.js. Chỉ nghe ké những gì trang đưa cho MediaSource; không tải thêm, không đụng tới nội dung bị khóa bản quyền.
 *
 * Để lại window.__thuyetMinhListen cho page.js lấy rồi xóa:
 *   start(video, send)  gửi mọi thứ đã nghe được của thẻ video này, rồi gửi tiếp. send nhận { t: 'audio', source, start, ... }
 *                       hoặc { t: 'audiofile', source, url } khi video là một tệp thường, hoặc { t: 'locked' }.
 *   stop()
 */
(() => {
  const demux = globalThis.ThuyetMinhDemux;
  delete globalThis.ThuyetMinhDemux;
  if (!demux || window.__thuyetMinhListen) return;
  const KEEP = 48e6; // số byte tiếng giữ lại cho mỗi video, khoảng 50 phút

  const sources = new WeakMap(); // MediaSource -> { id, pieces, bytes, locked }
  const urls = new Map(); // địa chỉ blob: -> WeakRef(MediaSource)
  const buffers = new WeakMap(); // SourceBuffer -> { stream, source }
  let counter = 0, current = null, send = null, video = null, told = null, timer = 0;

  const sourceOf = (media) => {
    if (!sources.has(media)) sources.set(media, { id: ++counter, pieces: [], bytes: 0, locked: false });
    return sources.get(media);
  };
  function base64(bytes) {
    let text = '';
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(text);
  }
  const post = (source, p) => send({ t: 'audio', source: source.id, start: p.start, duration: p.duration, kind: p.kind, head: base64(p.head), body: base64(p.body) });

  function hear(buffer, state, data) {
    const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const offset = buffer.timestampOffset, { source } = state;
    for (const piece of state.stream.push(bytes.slice())) {
      piece.start += offset;
      source.pieces.push(piece); // giữ cả khi đã gửi: người xem tắt rồi bật lại thì trang không tải lại
      source.bytes += piece.body.length;
      while (source.bytes > KEEP) source.bytes -= source.pieces.shift().body.length;
      if (source === current) post(source, piece);
    }
    if (state.stream.locked) source.locked = true;
  }

  /** Thay một hàm của trình duyệt mà trang vẫn dùng như cũ, kể cả khi phần của ta hỏng. */
  function wrap(owner, name, after, before) {
    const real = owner?.[name];
    if (typeof real !== 'function') return;
    owner[name] = function (...args) {
      try { before?.(this, args); } catch { /* bỏ qua */ }
      const answer = real.apply(this, args);
      try { after?.(this, args, answer); } catch { /* bỏ qua */ }
      return answer;
    };
  }
  // Có trang (Facebook) dựng MediaSource trong Worker, nơi ta không nghe được. Báo là không hỗ trợ thì trang tự dùng cách thường.
  try {
    if (window.MediaSource?.canConstructInDedicatedWorker) Object.defineProperty(MediaSource, 'canConstructInDedicatedWorker', { value: false, configurable: true });
  } catch { /* bỏ qua */ }
  // iPhone chỉ có ManagedMediaSource; ở nơi có cả hai thì lớp này kế thừa lớp kia.
  const owners = (name, ...classes) => new Set(classes.map((c) => {
    let p = window[c]?.prototype;
    while (p && !Object.hasOwn(p, name)) p = Object.getPrototypeOf(p);
    return p;
  }).filter(Boolean));
  for (const p of owners('addSourceBuffer', 'MediaSource', 'ManagedMediaSource', 'WebKitMediaSource')) {
    wrap(p, 'addSourceBuffer', (media, [type], buffer) => {
      const stream = demux.streamFor(String(type));
      if (stream) buffers.set(buffer, { stream, source: sourceOf(media) });
    });
  }
  for (const p of owners('appendBuffer', 'SourceBuffer', 'ManagedSourceBuffer')) {
    // Nghe sau khi gọi xong: gọi hỏng (đầy bộ đệm) thì trang sẽ đưa lại lần nữa.
    wrap(p, 'appendBuffer', (buffer, [data]) => {
      const state = buffers.get(buffer);
      if (state) hear(buffer, state, data);
    });
    wrap(p, 'abort', (buffer) => buffers.get(buffer)?.stream.reset());
    wrap(p, 'changeType', (buffer, [type]) => {
      const state = buffers.get(buffer), stream = demux.streamFor(String(type));
      if (state && stream) state.stream = stream;
    });
  }
  wrap(URL, 'createObjectURL', (_, [object], url) => {
    if (!sources.has(object) && !/MediaSource/.test(object?.constructor?.name ?? '')) return;
    urls.set(url, new WeakRef(object));
    if (urls.size > 40) urls.delete(urls.keys().next().value);
  });

  function look() {
    const v = video?.();
    if (!v || !send) return;
    const from = v.srcObject ?? null, url = v.currentSrc || v.src;
    const media = (from && sources.has(from) ? from : null) ?? urls.get(url)?.deref();
    if (media) {
      const source = sourceOf(media);
      if (source !== current) {
        current = source;
        for (const piece of source.pieces) post(source, piece);
      }
      if (source.locked && told !== source) {
        told = source;
        send({ t: 'locked' });
      }
    } else if (/^https:/.test(url) && told !== url && !/\.m3u8(\?|$)/.test(url)) {
      current = null;
      told = url;
      send({ t: 'audiofile', source: url, url });
    }
  }

  window.__thuyetMinhListen = {
    start(getVideo, sendTo) {
      this.stop();
      video = getVideo;
      send = sendTo;
      look();
      timer = setInterval(look, 250);
    },
    stop() {
      clearInterval(timer);
      video = send = current = told = null;
    },
  };
})();
