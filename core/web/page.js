/**
 * Chèn vào trang video trước khi trang chạy, ngay sau page-sites.js. Đọc phụ đề của trang, báo giờ của video, và làm theo
 * lệnh: chờ, giảm tiếng gốc, hiện phụ đề tiếng Việt. Không tải video, không đụng tới quảng cáo.
 *
 * Phần điều phối chạy ở khung chính. Phần điều khiển chạy ở khung có thẻ video: thường cũng là khung chính, có trang là
 * một khung khác miền, khi đó hai phần nói chuyện bằng postMessage.
 */
(() => {
  const isTop = window.top === window, host = location.hostname;
  const site = THUYET_MINH_SITES.find((s) => (isTop ? s.hosts.includes(host) : s.frame === host));
  const listening = window.__thuyetMinhListen; // listen.js
  delete window.__thuyetMinhListen;
  if (!site || window.__thuyetMinh) return;

  // ==== Phần điều khiển
  function controller(report) {
    let active = false, hold = false, resumes = false, length = 0, level = 0.15;
    let original = null, overlay = null, style = null;
    const { video } = site;
    // Quảng cáo chiếu trong cùng thẻ video thì độ dài khác hẳn video thật.
    const isAd = () => site.isAd() || (length > 0 && length < Infinity && Number.isFinite(video()?.duration) && Math.abs(video().duration - length) > 3);

    // Tiếng gốc. iPhone không cho trang đổi âm lượng: gán xong đọc lại vẫn đúng, một lúc sau mới trở về như cũ, nên phải đợi
    // nhịp sau mới biết. Khi đó tiếng gốc do phần gốc của app lo, trang chỉ tắt tiếng nếu người xem chọn tắt hẳn.
    function duck() {
      const v = video();
      if (!v || isAd()) return restore();
      if (!original || original.v !== v) original = { v, volume: v.volume, muted: v.muted };
      if (level > 0 && !original.fixed && Math.abs(v.volume - level) > 0.01) {
        if (original.asked === level && original.asks++ > 3) original.fixed = true;
        else if (original.asked !== level) [original.asked, original.asks] = [level, 0];
        v.volume = level;
      }
      const muted = level === 0 || original.muted;
      if (v.muted !== muted) v.muted = muted;
    }
    function restore() {
      if (!original) return;
      const { v, volume, muted } = original;
      original = null;
      v.volume = volume;
      v.muted = muted;
    }

    function subtitle(text) {
      const box = site.box();
      if (!box || !active) return;
      if (!overlay?.isConnected) {
        overlay = document.createElement('div');
        overlay.style.cssText = 'position:absolute;left:4%;right:4%;bottom:12%;z-index:60;text-align:center;pointer-events:none;'
          + 'font:600 clamp(14px,2.4vw,26px)/1.35 sans-serif;color:#fff;text-shadow:0 0 4px #000,0 1px 3px #000';
        box.append(overlay);
      }
      overlay.textContent = text;
    }

    function start() {
      active = true;
      if (style) return;
      style = document.createElement('style');
      style.textContent = site.hide;
      document.documentElement.append(style);
    }
    function stop() {
      active = false;
      length = 0;
      listening?.stop();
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
        resumes = !v.paused;
        v.pause();
      } else if (resumes) {
        v.play().catch(() => {});
      }
    }
    document.addEventListener('play', (e) => { // người xem bấm phát lúc đang chờ: nhớ lại, có tiếng thì chạy
      if (hold && e.target === video() && !isAd()) {
        resumes = true;
        e.target.pause();
      }
    }, true);

    setInterval(() => {
      const v = video();
      if (!active || !length || !v) return;
      duck();
      report({ time: v.currentTime, duration: Number.isFinite(v.duration) ? v.duration : 0, playing: !v.paused && !v.ended && v.readyState > 2, rate: v.playbackRate, ad: isAd() });
    }, 250);

    return (command) => {
      if (command.op === 'start') start();
      else if (command.op === 'length') length = command.value; // đã có phụ đề: bắt đầu giảm tiếng gốc và báo giờ
      else if (command.op === 'listen') listening?.start(() => (isAd() ? null : video()), report);
      else if (command.op === 'stop') stop();
      else if (command.op === 'hold') setHold(command.on);
      else if (command.op === 'subtitle') subtitle(command.text);
      else if (command.op === 'level') level = command.value;
      else if (command.op === 'pause') { // người xem rời trang: lát nữa chuẩn bị xong cũng không tự chạy lại
        resumes = false;
        video()?.pause();
      }
    };
  }

  const TAG = 'thuyet-minh';
  if (!isTop) {
    if (window.parent !== window.top) return;
    let home = null; // trang mẹ, biết được từ lệnh đầu tiên
    const run = controller((time) => home && window.parent.postMessage({ [TAG]: time }, home));
    window.__thuyetMinh = true;
    window.addEventListener('message', (e) => {
      if (e.source !== window.parent || !site.hosts.some((h) => e.origin === `https://${h}`) || !e.data?.[TAG]) return;
      e.stopImmediatePropagation();
      home = e.origin;
      run(e.data[TAG]);
    });
    window.parent.postMessage({ [TAG]: 'ready' }, '*'); // chỉ báo có mặt, không kèm gì
    return;
  }

  // ==== Phần điều phối
  const bridge = window.PageBridge ?? window.webkit?.messageHandlers?.page;
  if (!bridge) return;
  const post = (message) => bridge.postMessage(JSON.stringify(message));
  let active = false, sent = false, videoId, beganAt = 0;

  const onReport = (message) => active && sent && post({ t: 'time', videoId, ...message }); // giờ của video, hoặc mẩu tiếng từ listen.js
  let command;
  if (site.frame) {
    const origin = `https://${site.frame}`, state = new Map(); // lệnh gần nhất của mỗi loại, để khung mở muộn vẫn biết
    let frame = null;
    const tell = (c) => frame?.postMessage({ [TAG]: c }, origin);
    command = (c) => {
      if (c.op === 'stop') for (const op of ['start', 'length', 'listen', 'hold', 'subtitle']) state.delete(op);
      else if (c.op !== 'pause') state.set(c.op, c);
      tell(c);
    };
    window.addEventListener('message', (e) => {
      const data = e.origin === origin && e.data?.[TAG];
      if (!data) return;
      e.stopImmediatePropagation();
      if (data === 'ready') {
        frame = e.source;
        state.forEach(tell);
      } else if (e.source === frame) {
        onReport(data);
      }
    });
  } else {
    command = controller(onReport);
  }

  site.listen?.();

  function problem(text) {
    stop();
    post({ t: 'problem', videoId, text });
  }
  /** Bộ thuyết minh quyết định: có mô hình nghe thì trả lời bằng lệnh listen, không thì báo lỗi và lệnh stop. */
  function noCaptions() {
    sent = true;
    post({ t: 'nocaptions', videoId });
  }

  function askForCaptions() {
    const now = performance.now();
    beganAt ||= now;
    const found = site.captions(videoId, (now - beganAt) / 1000);
    if (!found) return;
    if (found.problem) return problem(found.problem);
    if (found.none) return noCaptions();
    sent = true;
    command({ op: 'length', value: found.length ?? Infinity });
    post({ t: 'captions', videoId, lang: found.lang, body: found.body });
  }

  function start() {
    active = true;
    sent = false;
    beganAt = 0;
    command({ op: 'start' });
  }
  function stop() {
    active = false;
    command({ op: 'stop' });
  }

  window.__thuyetMinh = (c) => {
    if (c.op === 'start') start();
    else if (c.op === 'stop') stop();
    else if (c.op === 'listen') {
      if (!active || !sent) return;
      command({ op: 'length', value: Infinity });
      command(c);
    } else command(c);
  };

  setInterval(() => {
    const id = site.currentId();
    if (id !== videoId) { // lần đầu cũng báo, để bộ thuyết minh quên video của trang trước
      if (active) stop();
      videoId = id;
      post({ t: 'video', videoId });
    }
    if (active && videoId && !sent) askForCaptions();
  }, 250);
})();
