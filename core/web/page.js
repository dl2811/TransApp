/**
 * Chèn vào trang YouTube trước khi trang chạy. Đọc phụ đề mà chính trình phát của trang tải về, báo giờ của video, và làm
 * theo lệnh: chờ, giảm tiếng gốc, hiện phụ đề tiếng Việt. Không tải video, không đụng tới quảng cáo.
 */
(() => {
  if (window.top !== window || window.__thuyetMinh) return;
  const bridge = window.PageBridge ?? window.webkit?.messageHandlers?.page;
  if (!bridge) return;
  const post = (message) => bridge.postMessage(JSON.stringify(message));

  const captions = new Map(); // mã video -> [{ lang, kind, body }]
  let active = false, hold = false, videoId, wanted = null, askedAt = 0, asks = 0, sent = false;
  let original = null, level = 0.15, overlay = null, style = null;

  // ---- Phụ đề: nghe các yêu cầu timedtext của trình phát
  function keep(url, body) {
    try {
      const q = new URL(url, location.href).searchParams;
      if (!body || body[0] !== '{' || q.get('tlang')) return;
      const id = q.get('v'), list = captions.get(id) ?? [];
      list.push({ lang: q.get('lang') ?? '', kind: q.get('kind') ?? '', body });
      captions.set(id, list);
      if (captions.size > 5) captions.delete(captions.keys().next().value);
      if (id === videoId) deliver();
    } catch { /* không phải phụ đề */ }
  }
  const isCaption = (url) => String(url).includes('/api/timedtext');

  const realFetch = window.fetch;
  window.fetch = function (input, init) {
    const answer = realFetch.call(this, input, init), url = input?.url ?? input;
    if (isCaption(url)) answer.then((r) => r.clone().text()).then((body) => keep(url, body)).catch(() => {});
    return answer;
  };
  const realOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    if (isCaption(url)) {
      this.addEventListener('load', () => {
        const { responseType: type, response } = this;
        if (type === '' || type === 'text') keep(url, response);
        else if (type === 'json') keep(url, JSON.stringify(response));
        else if (type === 'arraybuffer') keep(url, new TextDecoder().decode(response));
      });
    }
    return realOpen.call(this, method, url, ...rest);
  };

  // ---- Trình phát
  const player = () => document.getElementById('movie_player');
  const video = () => player()?.querySelector('video') ?? document.querySelector('video');
  const isAd = () => /\bad-(showing|interrupting)\b/.test(player()?.className ?? '');

  function currentId() {
    const { pathname, searchParams } = new URL(location.href);
    if (pathname === '/watch') return searchParams.get('v');
    return pathname.match(/^\/(?:shorts|live)\/([\w-]{11})/)?.[1] ?? null;
  }

  function tracks() {
    let answer = null;
    try { answer = player()?.getPlayerResponse?.(); } catch { /* trình phát chưa sẵn sàng */ }
    if (answer?.videoDetails?.videoId !== videoId) answer = window.ytInitialPlayerResponse;
    if (answer?.videoDetails?.videoId !== videoId) return null;
    return answer.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
  }

  /** Phụ đề soạn tay đúng tiếng người nói là tốt nhất; phụ đề tự động cho biết người nói dùng tiếng gì. */
  function choose(list) {
    const base = (t) => t.languageCode.split('-')[0], auto = list.find((t) => t.kind === 'asr'), manual = list.filter((t) => t.kind !== 'asr');
    const spoken = auto && base(auto);
    return manual.find((t) => base(t) === spoken) ?? auto ?? manual.find((t) => base(t) === 'en') ?? manual[0];
  }

  function deliver() {
    if (!active || sent || !wanted) return;
    const found = captions.get(videoId)?.find((c) => c.lang === wanted.languageCode && (c.kind === 'asr') === (wanted.kind === 'asr'));
    if (!found) return;
    sent = true;
    post({ t: 'captions', videoId, lang: found.lang.split('-')[0], body: found.body });
  }

  function askForCaptions(now) {
    if (sent) return;
    if (!wanted) {
      const list = tracks();
      if (list === null) {
        if (now - askedAt > 15000) problem('Không đọc được thông tin video. Hãy tải lại trang rồi thử lại.');
        return;
      }
      if (!list.length) return problem('Video này không có phụ đề. Bản thử chưa hỗ trợ nhận dạng giọng nói.');
      wanted = choose(list);
      if (wanted.languageCode.split('-')[0] === 'vi') return problem('Video này đã có tiếng Việt.');
      deliver();
      if (sent) return;
      askedAt = 0;
    }
    if (isAd() || now - askedAt < 4000) return;
    if (asks >= 4) return problem('YouTube không trả phụ đề. Hãy bấm phát video, bật nút CC rồi thử lại.');
    asks += 1;
    askedAt = now;
    const p = player();
    try {
      p.loadModule?.('captions');
      p.setOption?.('captions', 'track', {});
      setTimeout(() => p.setOption?.('captions', 'track', { languageCode: wanted.languageCode, kind: wanted.kind ?? '' }), 300);
    } catch { /* lần sau thử lại */ }
  }

  function problem(text) {
    stop();
    post({ t: 'problem', videoId, text });
  }

  // ---- Tiếng gốc. iOS không cho trang đổi âm lượng, khi đó chỉ tắt được tiếng.
  function duck() {
    const v = video();
    if (!v || isAd()) return restore();
    if (!original || original.v !== v) original = { v, volume: v.volume, muted: v.muted };
    if (level > 0 && !original.fixed) {
      if (Math.abs(v.volume - level) > 0.01) v.volume = level;
      if (Math.abs(v.volume - level) > 0.01) original.fixed = true;
    }
    if (level === 0 || original.fixed) { if (!v.muted) v.muted = true; }
    else if (v.muted !== original.muted) v.muted = original.muted;
  }
  function restore() {
    if (!original) return;
    const { v, volume, muted } = original;
    original = null;
    v.volume = volume;
    v.muted = muted;
  }

  // ---- Phụ đề tiếng Việt trên hình
  function subtitle(text) {
    const p = player();
    if (!p) return;
    if (!overlay?.isConnected) {
      overlay = document.createElement('div');
      overlay.style.cssText = 'position:absolute;left:4%;right:4%;bottom:12%;z-index:60;text-align:center;pointer-events:none;'
        + 'font:600 clamp(14px,2.4vw,26px)/1.35 sans-serif;color:#fff;text-shadow:0 0 4px #000,0 1px 3px #000';
      p.append(overlay);
    }
    overlay.textContent = text;
  }

  function start() {
    active = true;
    wanted = null;
    sent = false;
    asks = 0;
    askedAt = performance.now();
    if (!style) {
      style = document.createElement('style');
      style.textContent = '.ytp-caption-window-container,.caption-window{visibility:hidden!important}';
      document.documentElement.append(style);
    }
  }
  function stop() {
    active = false;
    setHold(false);
    restore();
    overlay?.remove();
    style?.remove();
    overlay = style = null;
  }
  function setHold(on) {
    if (hold === on) return;
    hold = on;
    const v = video();
    if (!v) return;
    if (on) {
      setHold.resume = !v.paused;
      v.pause();
    } else if (setHold.resume) {
      v.play().catch(() => {});
    }
  }
  /** Người xem rời trang video: dừng, và lát nữa chuẩn bị xong cũng không tự chạy lại. */
  function pause() {
    setHold.resume = false;
    video()?.pause();
  }
  document.addEventListener('play', (e) => { // người xem bấm phát lúc đang chờ: nhớ lại, có tiếng thì chạy
    if (hold && e.target === video() && !isAd()) {
      setHold.resume = true;
      e.target.pause();
    }
  }, true);

  window.__thuyetMinh = (command) => {
    if (command.op === 'start') start();
    else if (command.op === 'stop') stop();
    else if (command.op === 'hold') setHold(command.on);
    else if (command.op === 'pause') pause();
    else if (command.op === 'subtitle') subtitle(command.text);
    else if (command.op === 'level') level = command.value;
  };

  setInterval(() => {
    const id = currentId();
    if (id !== videoId) { // lần đầu cũng báo, để bộ thuyết minh quên video của trang trước
      if (active) stop();
      videoId = id;
      post({ t: 'video', videoId });
    }
    if (!active || !videoId) return;
    askForCaptions(performance.now());
    const v = video();
    if (!sent || !v) return;
    duck();
    post({ t: 'time', videoId, time: v.currentTime, playing: !v.paused && !v.ended && v.readyState > 2, rate: v.playbackRate, ad: isAd() });
  }, 250);
})();
