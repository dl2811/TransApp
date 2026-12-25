/**
 * Mỗi trang video một mục. page.js dùng mục khớp với tên miền đang mở. Tệp này và page.js được phần gốc ghép lại, chèn vào
 * trang trước khi trang chạy.
 *
 *   hosts         tên miền của trang; frame: tên miền của khung chứa trình phát, nếu trình phát nằm trong khung khác miền
 *   currentId()   mã của video đang mở, null nếu không phải trang video
 *   video()       thẻ video chính; box(): khung bao quanh để đặt phụ đề tiếng Việt
 *   isAd()        trình phát đang chiếu quảng cáo
 *   hide          CSS che phụ đề gốc
 *   listen()      gọi một lần lúc chèn
 *   captions(id, waited)  gọi đều đặn khi cần phụ đề, waited: số giây đã chờ. Trả về null khi chưa có, hoặc
 *                 { lang, body, length? } (json3, VTT, SRT; length: độ dài video), { none: true } hoặc { problem }
 */
const THUYET_MINH_SITES = (() => {
  const base = (lang) => (lang ?? '').toLowerCase().split(/[-_]/)[0];
  const VIETNAMESE = { problem: 'Video này đã có tiếng Việt.' };

  /** Phụ đề soạn tay đúng tiếng người nói là tốt nhất; phụ đề tự động cho biết người nói dùng tiếng gì. */
  function choose(list, language) {
    const auto = list.find((t) => t.auto), manual = list.filter((t) => !t.auto);
    const spoken = base(auto?.lang ?? language);
    return manual.find((t) => base(t.lang) === spoken) ?? auto ?? manual.find((t) => base(t.lang) === 'en') ?? manual[0];
  }

  /** Tải tệp phụ đề một lần cho mỗi video, hỏi lại nhiều lần cũng được. */
  function loader(load) {
    let job = null;
    return (id) => {
      if (job?.id !== id) {
        const mine = (job = { id, answer: null });
        load(id).catch(() => ({ problem: 'Không tải được phụ đề của video này. Hãy kiểm tra mạng.' })).then((answer) => {
          mine.answer = answer;
          if (answer.problem) setTimeout(() => job === mine && (job = null), 1000); // bấm Thử lại thì tải lại
        });
      }
      return job.answer;
    };
  }
  async function text(url) {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(answer.status);
    return answer.text();
  }

  const youtube = (() => {
    const kept = new Map(); // mã video -> [{ lang, kind, body }], nghe từ các yêu cầu timedtext của chính trình phát
    let wanted = null, asks = 0, askedAt = 0, started = null;
    function keep(url, body) {
      try {
        const q = new URL(url, location.href).searchParams;
        if (!body || body[0] !== '{' || q.get('tlang')) return;
        const id = q.get('v'), list = kept.get(id) ?? [];
        list.push({ lang: q.get('lang') ?? '', kind: q.get('kind') ?? '', body });
        kept.set(id, list);
        if (kept.size > 5) kept.delete(kept.keys().next().value);
      } catch { /* không phải phụ đề */ }
    }
    const player = () => document.getElementById('movie_player');
    function tracks(id) {
      let answer = null;
      try { answer = player()?.getPlayerResponse?.(); } catch { /* trình phát chưa sẵn sàng */ }
      if (answer?.videoDetails?.videoId !== id) answer = window.ytInitialPlayerResponse;
      if (answer?.videoDetails?.videoId !== id) return null;
      return answer.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
    }
    return {
      hosts: ['www.youtube.com', 'm.youtube.com'],
      hide: '.ytp-caption-window-container,.caption-window{visibility:hidden!important}',
      listen() {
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
      },
      currentId() {
        const { pathname, searchParams } = new URL(location.href);
        if (pathname === '/watch') return searchParams.get('v');
        return pathname.match(/^\/(?:shorts|live)\/([\w-]{11})/)?.[1] ?? null;
      },
      video: () => player()?.querySelector('video') ?? document.querySelector('video'),
      box: player,
      isAd: () => /\bad-(showing|interrupting)\b/.test(player()?.className ?? ''),
      captions(id, waited) {
        if (started !== id || waited === 0) [started, wanted, asks, askedAt] = [id, null, 0, -Infinity];
        if (!wanted) {
          const list = tracks(id);
          if (!list) return waited > 15 ? { problem: 'Không đọc được thông tin video. Hãy tải lại trang rồi thử lại.' } : null;
          if (!list.length) return { none: true };
          wanted = choose(list.map((t) => ({ lang: t.languageCode, auto: t.kind === 'asr' })));
          if (base(wanted.lang) === 'vi') return VIETNAMESE;
        }
        const found = kept.get(id)?.find((c) => c.lang === wanted.lang && (c.kind === 'asr') === wanted.auto);
        if (found) return { lang: base(found.lang), body: found.body };
        if (this.isAd() || waited - askedAt < 4) return null;
        if (asks >= 4) return { problem: 'YouTube không trả phụ đề. Hãy bấm phát video, bật nút CC rồi thử lại.' };
        asks += 1;
        askedAt = waited;
        const p = player(), track = { languageCode: wanted.lang, kind: wanted.auto ? 'asr' : '' };
        try {
          p.loadModule?.('captions');
          p.setOption?.('captions', 'track', {});
          setTimeout(() => p.setOption?.('captions', 'track', track), 300);
        } catch { /* lần sau thử lại */ }
        return null;
      },
    };
  })();

  const vimeo = (() => {
    // Trình phát gắn sẵn các thẻ <track>, mỗi thẻ là một tệp VTT. Phụ đề tự động có mã tiếng dạng "en-x-autogen".
    const video = () => document.querySelector('.player video, .vp-video video') ?? document.querySelector('video');
    const tracks = () => [...video().querySelectorAll('track')].filter((t) => /^(subtitles|captions)$/.test(t.kind) && t.src)
      .map((t) => ({ lang: t.srclang, auto: /autogen/i.test(t.srclang), url: t.src }));
    const load = loader(async () => {
      const track = choose(tracks());
      if (base(track.lang) === 'vi') return VIETNAMESE;
      return { lang: base(track.lang), body: await text(track.url) };
    });
    let last = null, before = null; // khi sang video khác, thẻ của video cũ còn nằm lại một lúc
    return {
      hosts: ['vimeo.com'],
      hide: '.vp-captions,[class*="captions-"][class*="window"]{visibility:hidden!important}',
      currentId() {
        const { pathname } = location;
        if (/^\/(showcase|album)\/\d+/.test(pathname) && !/\/video\/\d+/.test(pathname)) return null;
        return [...pathname.matchAll(/\/(\d{6,})(?=\/|$)/g)].at(-1)?.[1] ?? null;
      },
      video,
      box: () => video()?.closest('.player, .vp-video-wrapper') ?? video()?.parentElement,
      isAd: () => false,
      captions(id, waited) {
        const v = video(), source = v?.currentSrc;
        if (last !== id) {
          before = last === null ? null : source;
          last = id;
        }
        if (!v || v.readyState < 1 || (source === before && waited < 5)) {
          return waited > 20 ? { problem: 'Chưa thấy video. Hãy bấm phát rồi thử lại.' } : null;
        }
        if (!tracks().length) return waited > 4 ? { none: true } : null;
        return load(id);
      },
    };
  })();

  const dailymotion = (() => {
    const load = loader(async (id) => {
      const info = JSON.parse(await text(`/player/metadata/video/${id}`));
      if (info.error) return { problem: 'Dailymotion không cho xem video này.' };
      const list = Object.entries(info.subtitles?.data ?? {}).filter(([, s]) => s.urls?.[0])
        .map(([lang, s]) => ({ lang, auto: /-auto$/.test(lang), url: s.urls[0] }));
      if (!list.length) return { none: true };
      const track = choose(list, info.language);
      if (base(track.lang) === 'vi') return VIETNAMESE;
      const body = await text(track.url);
      return body.includes('-->') ? { lang: base(track.lang), body, length: info.duration } : { none: true }; // có tệp tự động để trống
    });
    return {
      hosts: ['www.dailymotion.com'],
      frame: 'geo.dailymotion.com',
      hide: '.subtitles_placeholder,.subtitles{visibility:hidden!important}',
      currentId: () => location.pathname.match(/\/video\/(x\w+)/)?.[1] ?? null,
      video: () => document.querySelector('video#video') ?? document.querySelector('video'),
      box: () => document.querySelector('.player') ?? document.body,
      isAd: () => false,
      captions: load,
    };
  })();

  return [youtube, vimeo, dailymotion];
})();
