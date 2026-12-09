/* 残り香 — the table: screens, input, animation, AI and online play. */
(() => {
  'use strict';
  const E = window.NK, Net = window.NKNet;
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const kan = (n) => { const d = '〇一二三四五六七八九'; if (n <= 0) return '〇'; if (n < 10) return d[n]; const t = (n / 10) | 0, o = n % 10; return (t > 1 ? d[t] : '') + '十' + (o ? d[o] : ''); };
  const store = { get(k, d) { try { const v = localStorage.getItem('nokoriga.' + k); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('nokoriga.' + k, v); } catch (e) {} } };
  const rid = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);

  const SIDE = ['朱', '墨'];
  const CHARS = {
    kyara: { name: '伽羅', yomi: 'きゃら', crest: '帝', ability: '芯の一歩が、一刻で済む。', short: '芯が一刻で動く',
      bio: '香の都を治める、十二歳の女帝。負けず嫌いで、自分で前に出たがる。', detail: 'ふつう二刻かかる芯の移動が半分になる。逃げる芯にも、みずから攻め上がる芯にもなる。',
      lines: { start: ['急くでない。香は、まだ長いぞ。', 'わらわの前に座るとは、よい度胸じゃ。'], cap: ['ひとつ、消えたのう。', '下がってよい。'], hurt: ['む……無礼者。', 'それは、わらわの駒じゃぞ。'], danger: ['ち、近いぞ。下がれ。'], chain: ['まだ終わらぬぞ。'], kindle: ['よい香じゃ。もう少し燃やそう。'], win: '残り香まで、わらわのものじゃ。', lose: '……む。よい香であった。' } },
    byakudan: { name: '白檀', yomi: 'びゃくだん', crest: '風', ability: '風は、駒を取らない移動なら一刻。', short: '取らない風は一刻',
      bio: '国から国へ香木を運ぶ旅商い。約束の時刻には来ないが、勝負どころには必ずいる。', detail: '構え直しが安い。盤の端から端へ、相手の一手ぶんで陣形を変えられる。取るときは二刻のまま。',
      lines: { start: ['風向きは、こっちだ。', 'まあ、ゆるりと行こう。'], cap: ['おっと、失礼。', '風の通り道だったんでね。'], hurt: ['おや、やるね。', 'そう来たか。'], danger: ['おっと、こりゃ寒い風だ。'], chain: ['追い風だ。'], kindle: ['ひと休み、ひと休み。'], win: 'いい風だったろ。', lose: '凪いじまったか。' } },
    choji: { name: '丁子', yomi: 'ちょうじ', crest: '火', ability: '火が、斜め前の空きにも一歩すべり込める。', short: '火が斜め前へすべる',
      bio: '炭屋の末娘。火箸一本で、どんなに湿った薪でも起こしてみせる。', detail: '取るのは縦横だけ。けれど七つの火が斜めに位置を変えられるので、陣形が一手で組み替わる。',
      lines: { start: ['火種なら、いくらでもあるよ。', 'よーし、焚きつけるぞ。'], cap: ['燃えた燃えた。', 'もらいっ。'], hurt: ['あちっ。', 'あーっ、それあたしの。'], danger: ['わわ、近い近い。'], chain: ['もう一丁。'], kindle: ['くべろくべろー。'], win: 'ね、熱かったでしょ。', lose: 'うう、湿気ってた……。' } },
    keihi: { name: '桂皮', yomi: 'けいひ', crest: '花', ability: '花の跳躍が、二刻で済む。', short: '花が二刻で跳ぶ',
      bio: '花街いちの舞い手。扇の先で、相手の一手先を払う。', detail: '駒を飛び越える花は本来三刻の大技。それが風や煙と同じ値段になる。',
      lines: { start: ['ひとさし、舞いましょう。', 'お手柔らかに。'], cap: ['あら、散ってしまって。', 'ごめんあそばせ。'], hurt: ['まあ、乱暴ですこと。', '袖を引かないでくださいな。'], danger: ['あら、こわい。'], chain: ['もうひと回り。'], kindle: ['香を足しましょう。'], win: 'お粗末さまでした。', lose: '足がもつれましたわ。' } },
    jako: { name: '麝香', yomi: 'じゃこう', crest: '獣', ability: '煙の手が、一刻で済む。', short: '煙が一刻で動く',
      bio: '山で麝香鹿を追う猟師。口数は少なく、足音はもっと少ない。', detail: '斜めに走る二枚の煙が、火と同じ値段で動く。煙に紛れて、気づけば隣にいる。',
      lines: { start: ['匂うな。獲物の匂いだ。', '逃げるなら、いまのうちだ。'], cap: ['喰った。', '遅い。'], hurt: ['……ちっ。', '噛みやがったな。'], danger: ['へえ。おれを狩る気か。'], chain: ['まだ腹が減ってる。'], kindle: ['煙を足す。'], win: '骨も残さねえ。', lose: '……牙が鈍ったか。' } },
    jinko: { name: '沈香', yomi: 'じんこう', crest: '凪', ability: '線香が、はじめから三刻長い。', short: '線香が三刻長い',
      bio: '山寺で香を焚く見習い巫女。たいてい目を閉じているが、寝てはいない。本人はそう言っている。', detail: '三十九刻。駒の動きは何も変わらない。ただ、最後に指すのはたいてい沈香になる。',
      lines: { start: ['…………どうぞ。', '……ねむい。'], cap: ['南無。', '……ごめんね。'], hurt: ['……あ。', '……いたい。'], danger: ['……こまる。'], chain: ['……もうひとつ。'], kindle: ['……いい匂い。'], win: '静かに、終わりました。', lose: 'これもまた、縁。' } },
  };
  const IDS = E.CHAR_IDS;
  const LEVELS = { easy: { label: '初心', timeMs: 250, maxDepth: 2, noise: 90 }, mid: { label: '手練', timeMs: 700, maxDepth: 4, noise: 12 }, hard: { label: '達人', timeMs: 2600, maxDepth: 9, noise: 0 } };
  const NAMES = !(window.NK_CONFIG && window.NK_CONFIG.names === false);
  const nick = () => (NAMES ? (store.get('nick', '') || '').slice(0, 10) : '');
  // 番付: an Elo number kept on this device. Honest by convention only — a server-kept ladder can replace settleRating() later.
  const RANKS = [[2000, '香神'], [1800, '香聖'], [1650, '香匠'], [1500, '香司'], [1350, '香守'], [0, '見習']];
  const AI_RATE = { easy: 1200, mid: 1500, hard: 1800 };
  const clampRate = (r) => (Number.isFinite(r) ? Math.max(100, Math.min(4000, Math.round(r))) : 1500);
  const rateNow = () => clampRate(parseInt(store.get('rate', '1500'), 10));
  const rankOf = (r) => RANKS.find((x) => r >= x[0])[1];

  // ───────── sound: everything is synthesised. One bus: voices → master → compressor → out, with a short room send.
  const CFG = window.NK_CONFIG || {};
  let AC = null, muted = store.get('mute', '0') === '1', BUS = null, ROOM = null, lastHit = 0;
  function audio() {
    if (!AC) {
      try {
        AC = new (window.AudioContext || window.webkitAudioContext)();
        const comp = AC.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.18;
        BUS = AC.createGain(); BUS.gain.value = 0.9; BUS.connect(comp); comp.connect(AC.destination);
        // a small wooden room: 0.9 s of decaying noise as the impulse
        const len = Math.floor(AC.sampleRate * 0.9), ir = AC.createBuffer(2, len, AC.sampleRate);
        for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
        const conv = AC.createConvolver(); conv.buffer = ir; const wet = AC.createGain(); wet.gain.value = 0.16;
        ROOM = AC.createGain(); ROOM.connect(conv); conv.connect(wet); wet.connect(comp);
      } catch (e) { AC = null; }
    }
    if (AC && AC.state !== 'running') AC.resume().catch(() => {});
    return AC;
  }
  // never schedule while the audio clock is stopped (they would all fire together on resume); the very first sound is the exception
  const live = () => !muted && !document.hidden && !!audio() && (AC.state === 'running' || AC.currentTime === 0);
  const out = (node, room) => { node.connect(BUS); if (room) { const g = AC.createGain(); g.gain.value = room; node.connect(g); g.connect(ROOM); } };
  function tone(type, f0, f1, t0, dur, peak, room, attack) {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + (attack || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); out(g, room); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(dur, type, f0, f1, gain, q, room, at) {
    if (!live()) return; const t = at || AC.currentTime, n = Math.max(1, Math.floor(AC.sampleRate * dur)), buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = AC.createBufferSource(); src.buffer = buf; const f = AC.createBiquadFilter(); f.type = type; f.Q.value = q || 1; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.012, dur * 0.25)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); out(g, room || 0); src.start(t);
  }
  function haptic(kind) { try { window.webkit.messageHandlers.nk.postMessage({ haptic: kind }); } catch (e) {} }
  // a disc set down on wood: a dry click, two short body partials, and a little weight underneath
  function clack(strength) {
    haptic(strength > 1.1 ? 'medium' : 'light');
    if (!live()) return; const t = AC.currentTime; if (t - lastHit < 0.03) return; lastHit = t;
    const v = (strength || 1) * (0.9 + Math.random() * 0.2), p = 0.96 + Math.random() * 0.08;
    noise(0.014, 'highpass', 2600 * p, 5200 * p, 0.34 * v, 0.7, 0.25, t);
    tone('sine', 1180 * p, 1040 * p, t, 0.05, 0.16 * v, 0.5);
    tone('triangle', 430 * p, 370 * p, t, 0.09, 0.26 * v, 0.5);
    tone('sine', 170 * p, 82, t, 0.13, 0.3 * v, 0.2);
  }
  function tick() { haptic('select'); if (!live()) return; const t = AC.currentTime; tone('triangle', 1650, 1500, t, 0.035, 0.05, 0.3, 0.002); }
  const whoosh = (dist) => noise(0.11 + dist * 0.025, 'bandpass', 480, 2400, 0.085, 0.8, 0.2);
  const crackle = () => { haptic('medium'); if (!live()) return; const t = AC.currentTime; noise(0.5, 'highpass', 2400, 6500, 0.1, 0.5, 0.3, t); for (let i = 0; i < 5; i++) noise(0.02, 'bandpass', 1800 + Math.random() * 2500, 900, 0.12, 3, 0.2, t + 0.05 + Math.random() * 0.4); };
  function thud(big) {
    haptic(big ? 'heavy' : 'medium');
    if (!live()) return; const t = AC.currentTime, dur = big ? 1.0 : 0.26;
    tone('sine', big ? 98 : 136, big ? 30 : 46, t, dur, big ? 0.85 : 0.55, big ? 0.6 : 0.3, 0.003);
    noise(big ? 0.4 : 0.1, 'lowpass', 1900, 180, big ? 0.45 : 0.28, 0.7, 0.4, t);
    if (big) tone('sine', 49, 26, t + 0.02, 1.3, 0.5, 0.3, 0.01);
  }
  // 連撃: a plucked string, one step higher each time
  function chime(n) { if (!live()) return; const t = AC.currentTime, f = 587 * Math.pow(2, (Math.min(n, 7) * 2) / 12); [1, 1.5].forEach((r, i) => { tone('triangle', f * r, f * r * 0.995, t + i * 0.055, 0.55, 0.11, 0.7, 0.003); tone('sine', f * r * 2, f * r * 2, t + i * 0.055, 0.2, 0.03, 0.7, 0.003); }); }
  // an おりん: inharmonic partials, each doubled a hair apart so it shimmers as it fades
  function bell(low) {
    haptic(low ? 'medium' : 'success'); if (!live()) return; const t = AC.currentTime, f = low ? 262 : 523;
    [[1, 0.17, 4.2], [2.76, 0.07, 2.6], [5.4, 0.03, 1.4], [8.9, 0.012, 0.8]].forEach(([r, a, dur]) => { tone('sine', f * r, f * r, t, dur, a, 0.9, 0.006); tone('sine', f * r * 1.004, f * r * 1.004, t, dur * 0.9, a * 0.6, 0.9, 0.006); });
    noise(0.03, 'bandpass', 3200, 2400, 0.08, 2, 0.6, t);
  }
  // the turn comes back to you: two soft plucks
  function yourTurn() { if (!live()) return; const t = AC.currentTime; tone('triangle', 660, 655, t, 0.32, 0.055, 0.8, 0.003); tone('triangle', 880, 874, t + 0.09, 0.4, 0.05, 0.8, 0.003); }
  // incense, now and then: a faint crackle while a game is on
  let ambT = 0;
  function ambience() { clearTimeout(ambT); ambT = setTimeout(() => { if (app.dataset.screen === 'game' && !document.hidden && live()) noise(0.018, 'bandpass', 2500 + Math.random() * 3000, 1500, 0.022, 4, 0.5); ambience(); }, 3500 + Math.random() * 7000); }
  ['pointerdown', 'touchend', 'keydown'].forEach((ev) => document.addEventListener(ev, audio, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (!AC) return; if (document.hidden) AC.suspend().catch(() => {}); else if (!muted) AC.resume().catch(() => {}); });

  // ───────── ink, sparks and smoke on one canvas above the table
  const FX = (() => {
    const cv = document.createElement('canvas'); cv.className = 'fx'; $('#game').appendChild(cv);
    const cx = cv.getContext('2d'); let W = 0, H = 0, parts = [], raf = 0;
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function size() { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); }
    addEventListener('resize', size); size();
    function loop() { const now = performance.now(); cx.clearRect(0, 0, W, H); parts = parts.filter((p) => now - p.t0 < p.life); for (const p of parts) { const k = (now - p.t0) / p.life; if (k >= 0) p.draw(k, p); } raf = parts.length ? requestAnimationFrame(loop) : 0; }
    const add = (p) => { if (calm) return; p.t0 = performance.now() + (p.delay || 0); p.life += 0; parts.push(p); if (!raf) raf = requestAnimationFrame(loop); };
    const R = (a, b) => a + Math.random() * (b - a);
    function sparks(x, y, n, pow) {
      for (let i = 0; i < n; i++) { const a = R(0, 6.283), v = R(40, 260) * pow, hot = Math.random() < 0.6;
        add({ life: R(350, 900), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * pow, draw(k, p) { const t = k * p.life / 1000, dx = p.vx * t * (1 - k * 0.45), dy = p.vy * t * (1 - k * 0.45) + 260 * t * t; cx.globalAlpha = (1 - k) * (1 - k); cx.strokeStyle = hot ? '#e8622c' : '#f0b060'; cx.lineWidth = hot ? 1.6 : 1; cx.beginPath(); cx.moveTo(p.x + dx, p.y + dy); cx.lineTo(p.x + dx - p.vx * 0.018, p.y + dy - p.vy * 0.018); cx.stroke(); cx.globalAlpha = 1; } }); }
    }
    function ink(x, y, r) {
      const blobs = Array.from({ length: 9 }, () => ({ a: R(0, 6.283), d: R(0, r * 0.5), r: R(r * 0.22, r * 0.55) }));
      add({ life: 900, draw(k) { const g = 1 - Math.pow(1 - Math.min(1, k * 3), 3); cx.fillStyle = `rgba(29,26,22,${0.82 * Math.pow(1 - k, 1.6)})`; for (const b of blobs) { cx.beginPath(); cx.arc(x + Math.cos(b.a) * b.d * g, y + Math.sin(b.a) * b.d * g, b.r * (0.35 + 0.65 * g), 0, 6.283); cx.fill(); } } });
      for (let i = 0; i < 16; i++) { const a = R(0, 6.283), d = R(r * 0.9, r * 2.4), rr = R(1, r * 0.11);
        add({ life: R(500, 1000), draw(k) { const g = 1 - Math.pow(1 - k, 3); cx.fillStyle = `rgba(29,26,22,${0.8 * (1 - k)})`; cx.beginPath(); cx.arc(x + Math.cos(a) * d * g, y + Math.sin(a) * d * g, rr * (1 - k * 0.5), 0, 6.283); cx.fill(); } }); }
    }
    function ring(x, y, r) { add({ life: 420, draw(k) { cx.strokeStyle = `rgba(181,55,31,${0.7 * (1 - k)})`; cx.lineWidth = 2.5 * (1 - k) + 0.5; cx.beginPath(); cx.arc(x, y, r * (0.3 + 0.7 * (1 - Math.pow(1 - k, 3))), 0, 6.283); cx.stroke(); } }); }
    function slash(x0, y0, x1, y1, w, life) { add({ life, draw(k) { const head = Math.min(1, k * 2.6), tail = Math.max(0, k * 1.6 - 0.6); if (head <= tail) return; cx.strokeStyle = `rgba(29,26,22,${0.34 * (1 - k)})`; cx.lineWidth = w * (1 - k * 0.6); cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(x0 + (x1 - x0) * tail, y0 + (y1 - y0) * tail); cx.lineTo(x0 + (x1 - x0) * head, y0 + (y1 - y0) * head); cx.stroke(); } }); }
    function stream(x0, y0, x1, y1, n) { for (let i = 0; i < n; i++) { const ox = R(-30, 30), oy = R(-50, 10); add({ life: R(380, 560), delay: i * 14, draw(k) { const e = k * k * (3 - 2 * k), mx = (x0 + x1) / 2 + ox, my = Math.min(y0, y1) - 40 + oy, u = 1 - e, px = u * u * x0 + 2 * u * e * mx + e * e * x1, py = u * u * y0 + 2 * u * e * my + e * e * y1; cx.fillStyle = `rgba(232,98,44,${1 - k * 0.5})`; cx.beginPath(); cx.arc(px, py, 2.2 * (1 - k * 0.5), 0, 6.283); cx.fill(); } }); } }
    return { sparks, ink, ring, slash, stream };
  })();
  const callEl = el('div', 'call'); $('#game').appendChild(callEl);
  function callout(text, big) { callEl.textContent = text; callEl.className = 'call'; void callEl.offsetWidth; callEl.className = 'call on' + (big ? ' big' : ''); }

  // ───────── screens & sheets
  const app = $('#app'), sheet = $('#sheet'), sheetIn = $('#sheetIn');
  const show = (name) => { app.dataset.screen = name; };
  let sheetLock = false;
  function openSheet(node, lock) { sheetIn.replaceChildren(node); sheet.hidden = false; sheetLock = !!lock; }
  function closeSheet() { sheet.hidden = true; sheetLock = false; sheetIn.replaceChildren(); }
  sheet.addEventListener('click', (e) => { if (e.target === sheet && !sheetLock) closeSheet(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden && !sheetLock) closeSheet(); });
  const rowBtn = (txt, fn, dim) => { const b = el('button', dim ? 'dim' : '', txt); b.onclick = fn; return b; };

  // ───────── game state
  const boardEl = $('#board'), hintEl = $('#hint');
  let GEN = 0;
  const G = { taken: [[], []], runP: -1, runCaps: 0, mode: null, s: null, seq: [], line: [], q: Promise.resolve(), chars: [], names: ['', ''], view: 0, sel: -1, legal: [], busy: 0, over: true, level: 'mid', aiP: 1, seed: 0, passArmed: 0, log: [] };
  let pieces = [], piecesEl = null, cells = [];

  const disp = (sq) => { const r = (sq / 7) | 0, c = sq % 7; return G.view === 1 ? [6 - c, 6 - r] : [c, r]; };
  function buildBoard() {
    boardEl.replaceChildren(); cells = new Array(49);
    for (let dr = 0; dr < 7; dr++) for (let dc = 0; dc < 7; dc++) {
      const sq = G.view === 1 ? (6 - dr) * 7 + (6 - dc) : dr * 7 + dc;
      const c = el('div', 'cell' + (E.CENSERS.includes(sq) ? ' censer' : '')); c.dataset.sq = sq; c.dataset.dx = dc; c.dataset.dy = dr; c.tabIndex = dr === 6 && dc === 3 ? 0 : -1; c.setAttribute('role', 'button'); c.setAttribute('aria-label', 'いろはにほへと'[sq % 7] + kan(((sq / 7) | 0) + 1)); cells[sq] = c; boardEl.appendChild(c);
    }
    piecesEl = el('div', 'pieces'); boardEl.appendChild(piecesEl);
  }
  function mkPiece(pc, sq) {
    const p = pc >> 3, t = pc & 7, e = el('div', `pc p${p} t${t}` + (p !== G.view ? ' opp' : ''));
    const [x, y] = disp(sq); e.style.setProperty('--x', x); e.style.setProperty('--y', y);
    const jr = E.rng(E.hash(G.seed + ':' + sq))(); e.style.setProperty('--j', ((jr - 0.5) * 2.2).toFixed(2) + 'deg');
    e.appendChild(el('span', '', E.GLYPH[t])); piecesEl.appendChild(e);
    return { el: e, sq, pc };
  }
  function renderPieces() { piecesEl.replaceChildren(); pieces = []; for (let i = 0; i < 49; i++) if (G.s.b[i]) pieces.push(mkPiece(G.s.b[i], i)); applyFaces(); }
  // the 芯 is the 香主 in person: their face rides the core token
  const ART = {}, FACE = { _: { x: 54, y: 23, z: 300 } };
  const FIG = {};
  function applyFaces() {
    if (!G.s) return;
    pieces.forEach((p) => {
      if ((p.pc & 7) !== E.CORE) return; const id = G.chars[p.pc >> 3], sp = p.el.firstChild;
      if (FIG[id]) {
        if (p.el.classList.contains('fig')) return;
        p.el.classList.remove('face'); p.el.classList.add('fig'); sp.removeAttribute('style');
        const im = el('img', 'chibi'); im.alt = ''; im.draggable = false; im.src = `fig_${id}.webp`; p.el.appendChild(im);
      } else if (ART[id] && !p.el.classList.contains('fig')) {
        const f = FACE[id] || FACE._; p.el.classList.add('face');
        sp.style.backgroundImage = `url(ch_${id}.jpg)`; sp.style.backgroundSize = f.z + '%'; sp.style.backgroundPosition = `${f.x}% ${f.y}%`;
      }
    });
  }
  IDS.forEach((id) => { const im = new Image(); im.onload = () => { FIG[id] = true; applyFaces(); }; im.src = `fig_${id}.webp`; });
  IDS.forEach((id) => { const im = new Image(); im.onload = () => { ART[id] = true; applyFaces(); }; im.src = `ch_${id}.jpg`; });
  function fx(w, cls, ms) { w.classList.remove(cls); void w.offsetWidth; w.classList.add(cls); setTimeout(() => w.classList.remove(cls), ms); }
  function stamp(sq, p) {
    const [x, y] = disp(sq), e = el('div', 'stamp'); e.dataset.k = CHARS[G.chars[p]].crest; e.style.setProperty('--x', x); e.style.setProperty('--y', y);
    piecesEl.appendChild(e); setTimeout(() => e.remove(), 1200); fx(wingOf(p), 'pulse', 900);
  }
  $('#game').addEventListener('pointermove', (e) => {
    const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
    $('#wingL').style.setProperty('--px', (-nx * 10).toFixed(1)); $('#wingL').style.setProperty('--py', (-ny * 6).toFixed(1));
    $('#wingR').style.setProperty('--px', (-nx * 10).toFixed(1)); $('#wingR').style.setProperty('--py', (-ny * 6).toFixed(1));
  });
  const pieceAt = (sq) => pieces.find((p) => p.sq === sq);

  function wingHTML(w, p) {
    const id = G.chars[p], ch = CHARS[id];
    w.replaceChildren(); w.classList.remove('noart');
    const img = el('img'); img.alt = ''; img.onerror = () => w.classList.add('noart'); img.src = `ch_${id}.jpg`;
    const crest = el('span', 'crest', ch.crest);
    const plate = el('div', 'plate');
    plate.append(el('span', 'seal p' + p, SIDE[p]), el('b', '', ch.name), el('i', '', ch.short));
    const tag = [G.names[p], G.rated && p === G.view ? rankOf(rateNow()) + ' ' + rateNow() : (G.mode === 'net' && p !== G.view ? String(G.oppRate) : '')].filter(Boolean).join(' ');
    if (tag) plate.append(el('em', '', tag));
    const say = el('p', 'say'); w.append(img, crest, plate, say); w._say = say; w._p = p;
  }
  function stickHTML(st, p) {
    st.replaceChildren(); st.className = `stick p${p}` + (p === G.view || G.mode === 'local' ? ' mine' : '');
    const rod = el('div', 'rod'), tip = el('i', 'tip'); tip.append(el('b'), el('b')); rod.append(el('i', 'ghost'), tip);
    st.append(rod, el('div', 'foot'), el('span', 'cnt'), el('div', 'tray')); st._p = p; st.tabIndex = 0; st.setAttribute('role', 'button'); st.setAttribute('aria-label', SIDE[p] + 'の線香');
    (G.taken[p] || []).forEach((pc) => addMini(p, pc));
  }
  function addMini(p, pc) { const t = stickOf(p).querySelector('.tray'); if (t) t.appendChild(el('i', 'mini p' + (pc >> 3), E.GLYPH[pc & 7])); }
  const wingOf = (p) => (p === G.view ? $('#wingR') : $('#wingL'));
  const stickOf = (p) => (p === G.view ? $('#stickR') : $('#stickL'));
  let sayTimer = [0, 0];
  function say(p, key) {
    const w = wingOf(p), raw = CHARS[G.chars[p]].lines[key], line = Array.isArray(raw) ? raw[(Math.random() * raw.length) | 0] : raw; if (!w._say || !line) return;
    w._say.textContent = line; w._say.classList.add('on'); clearTimeout(sayTimer[p]);
    sayTimer[p] = setTimeout(() => w._say.classList.remove('on'), 2800);
  }

  // expression art: joy / hurt variants swap in for a moment (or stay, at the end of a game)
  const MOOD = {}; let moodT = [0, 0];
  IDS.forEach((id) => ['joy', 'hurt'].forEach((m) => { const im = new Image(); im.onload = () => { MOOD[id + '_' + m] = true; }; im.src = `ch_${id}_${m}.jpg`; }));
  function mood(p, m, ms) {
    const w = wingOf(p), id = G.chars[p], img = w.querySelector('img'); if (!img) return;
    clearTimeout(moodT[p]);
    img.src = m && MOOD[id + '_' + m] ? `ch_${id}_${m}.jpg` : `ch_${id}.jpg`;
    if (m && ms) moodT[p] = setTimeout(() => { if (wingOf(p) === w && w.querySelector('img') === img) img.src = `ch_${id}.jpg`; }, ms);
  }
  let dangerSaid = [0, 0];
  function who(p) { if (G.mode === 'local') return SIDE[p]; return p === G.view ? 'あなた' : '相手'; }
  function human(p) { return G.mode === 'local' || (G.mode === 'ai' && p !== G.aiP) || (G.mode === 'net' && p === G.view); }
  function idle() { return !G.over && G.line.length === G.seq.length && !G.busy; }

  function refresh() {
    const s = G.s, tm = E.toMove(s);
    for (let p = 0; p < 2; p++) {
      const st = stickOf(p), rem = Math.max(0, s.T[p] - s.burn[p]);
      st.style.setProperty('--T', Math.max(s.T[0], s.T[1]) + 2); st.style.setProperty('--rem', rem); st.style.setProperty('--cost', 0);
      st.classList.toggle('live', tm === p && !G.over); st.classList.toggle('out', rem === 0);
      st.classList.toggle('can', tm === p && human(p) && idle());
      st.querySelector('.cnt').textContent = rem ? kan(rem) : '尽';
      wingOf(p).classList.toggle('rest', !G.over && tm !== p);
    }
    G.legal = tm >= 0 ? E.genMoves(s, tm, [], false) : [];
    cells.forEach((c) => c.classList.remove('t', 'tx', 'own'));
    pieces.forEach((p) => p.el.classList.remove('sel'));
    if (tm >= 0 && human(tm) && idle()) {
      const movable = new Set(G.legal.filter((m) => !(m & E.PASS)).map((m) => m & 63));
      movable.forEach((sq) => cells[sq].classList.add('own'));
    }
    if (G.sel >= 0) {
      const pc = pieceAt(G.sel); if (pc) pc.el.classList.add('sel');
      for (const m of G.legal) { if (m & E.PASS || (m & 63) !== G.sel || ((m >> 6) & 63) === G.sel) continue; cells[(m >> 6) & 63].classList.add(m & (1 << 14) ? 'tx' : 't'); }
    }
    for (let p = 0; p < 2; p++) {
      const core = pieces.find((x) => (x.pc & 7) === E.CORE && (x.pc >> 3) === p); if (!core) continue;
      const dz = !G.over && E.genMoves(s, 1 - p, [], true).some((m) => ((m >> 6) & 63) === core.sq), was = core.el.classList.contains('danger');
      core.el.classList.toggle('danger', dz);
      if (dz && !was && performance.now() - dangerSaid[p] > 15000 && idle()) { dangerSaid[p] = performance.now(); say(p, 'danger'); }
    }
    hint();
  }
  function hint(text) {
    if (text != null) { hintEl.textContent = text; return; }
    const s = G.s, tm = E.toMove(s);
    if (G.over || tm < 0) { hintEl.textContent = ''; return; }
    const q = 1 - tm, gap = (s.T[tm] - s.burn[tm]) - (s.T[q] - s.burn[q]);
    if (G.sel >= 0) {
      const all = G.legal.filter((m) => !(m & E.PASS) && (m & 63) === G.sel), ms = all.filter((m) => ((m >> 6) & 63) !== G.sel), kindle = all.length > ms.length;
      const t = s.b[G.sel] & 7, costs = [...new Set(ms.map((m) => (m >> 12) & 3))].sort();
      const c = costs.length ? costs[0] : 0, after = gap - c;
      stickOf(tm).style.setProperty('--cost', c);
      let tail = after > 0 ? `指しても、まだ${who(tm)}の番。` : after === 0 ? `指せば、ちょうど並ぶ。` : `指せば、${who(q)}が${kan(-after)}刻ぶん先に動く。`;
      if (costs.length > 1) { stickOf(tm).style.setProperty('--cost', costs[costs.length - 1]); tail = ''; }
      hintEl.textContent = (ms.length ? (costs.length > 1 ? `${E.GLYPH[t]}は、取らなければ${kan(costs[0])}刻、取れば${kan(costs[costs.length - 1])}刻。` : `${E.GLYPH[t]}は${kan(c)}刻。${tail}`) : '') + (kindle ? ' 線香に触れれば、この火を焚べて一刻のばす。' : '');
      return;
    }
    if (G.passArmed) { hintEl.textContent = 'もう一度触れると、一刻だけ待つ。'; return; }
    if (!human(tm)) { hintEl.textContent = G.mode === 'ai' ? '相手が考えている。' : '相手の番。'; return; }
    hintEl.textContent = `${who(tm)}の番。` + (gap > 0 ? `線香が${kan(gap)}刻長い。` : '');
  }

  // ───────── moves
  const logText = (info) => info.pass ? '待つ' : info.kindle ? sqName(info.from) + '火 焚べる' : sqName(info.to) + E.GLYPH[info.t] + (info.cap ? ' 取' + E.GLYPH[info.cap] : '');
  function sqName(sq) { const r = (sq / 7) | 0, c = sq % 7; return 'いろはにほへと'[c] + kan(r + 1) + ' '; }
  function cellXY(sq) { const r = cells[sq].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; }
  function tipXY(p) { const r = stickOf(p).querySelector('.tip').getBoundingClientRect(); return [r.left + 3, r.top + 3]; }
  function shake(cls) { boardEl.classList.remove('shake', 'shake2'); void boardEl.offsetWidth; boardEl.classList.add(cls); }
  function flyToTray(v, p) {
    const tray = stickOf(p).querySelector('.tray').getBoundingClientRect(), pr = piecesEl.getBoundingClientRect(), cell = pr.width / 7;
    v.el.style.setProperty('--dur', '420ms'); v.el.classList.add('fly');
    v.el.style.setProperty('--x', ((tray.left + tray.width / 2 - pr.left) / cell - 0.5).toFixed(3)); v.el.style.setProperty('--y', ((tray.top - pr.top) / cell - 0.5).toFixed(3));
    const gen = GEN; setTimeout(() => { v.el.remove(); if (gen === GEN) addMini(p, v.pc); }, 430);
  }
  async function animate(info, p, gen) {
    if (info.pass) { const [tx, ty] = tipXY(p); FX.sparks(tx, ty, 7, 0.4); noise(0.3, 'highpass', 3000, 6000, 0.05, 0.5); return wait(300); }
    const mover = pieceAt(info.from);
    if (!mover) { renderPieces(); return; }
    cells.forEach((c) => c.classList.remove('from', 'to')); cells[info.from].classList.add('from');
    if (info.kindle) {
      const [x, y] = cellXY(info.from), [tx, ty] = tipXY(p);
      pieces = pieces.filter((q) => q !== mover); mover.el.classList.add('burn'); setTimeout(() => mover.el.remove(), 560);
      FX.sparks(x, y, 30, 1); FX.stream(x, y, tx, ty, 16); crackle();
      await wait(460); if (gen !== GEN) return; FX.sparks(tx, ty, 16, 0.7); fx(wingOf(p), 'pulse', 900); return wait(180);
    }
    const victim = pieceAt(info.to), core = info.cap === E.CORE;
    const [x0, y0] = disp(info.from), [x1, y1] = disp(info.to), dist = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    const [ax, ay] = cellXY(info.from), [bx, by, cw] = cellXY(info.to), dur = 150 + dist * 34;
    mover.el.style.setProperty('--dur', dur + 'ms'); mover.el.classList.add('moving'); if (info.t === E.SPARK) mover.el.classList.add('leap');
    mover.el.style.setProperty('--x', x1); mover.el.style.setProperty('--y', y1); mover.sq = info.to;
    cells[info.to].classList.add('to');
    if (dist > 1) { whoosh(dist); FX.slash(ax, ay, bx, by, cw * 0.14, dur + 280); }
    await wait(dur - 30); if (gen !== GEN) return;
    mover.el.classList.remove('moving', 'leap'); mover.el.classList.add('land'); setTimeout(() => mover.el.classList.remove('land'), 200);
    if (info.t === E.SPARK) FX.sparks(bx, by, 10, 0.5);
    if (!victim) { clack(1); shake('shake'); return wait(90); }
    // impact: a held frame, then ink and embers
    clack(1.3); boardEl.classList.add('hit'); victim.el.classList.add('struck');
    await wait(core ? 320 : 75); boardEl.classList.remove('hit'); if (gen !== GEN) return;
    thud(core); shake('shake2');
    FX.ink(bx, by, cw * (core ? 2.4 : 0.85)); FX.sparks(bx, by, core ? 90 : 24, core ? 1.9 : 1); FX.ring(bx, by, cw * (core ? 3.4 : 1.3));
    fx(wingOf(p), 'strike', 520); fx(wingOf(1 - p), 'flinch', 480); if (!core) { mood(p, 'joy', 1900); mood(1 - p, 'hurt', 1900); }
    pieces = pieces.filter((q) => q !== victim); G.taken[p].push(victim.pc); flyToTray(victim, p);
    return wait(core ? 620 : 170);
  }
  async function commit(m, gen) {
    if (gen !== GEN) return;
    const s = G.s, p = E.toMove(s); if (p < 0) return;
    const info = E.describe(s, m);
    if (G.runP !== p) { G.runP = p; G.runCaps = 0; }
    if (info.cap) G.runCaps++;
    const bent = !info.pass && !info.kindle && (info.cost !== E.BASE_COST[info.t] || (info.t === E.EMBER && (info.from % 7) !== (info.to % 7) && ((info.from / 7) | 0) !== ((info.to / 7) | 0)));
    E.make(s, m, p);
    G.line.push(m); G.sel = -1; G.passArmed = 0; G.busy++;
    G.log.push({ p, text: logText(info), cost: info.cost });
    cells.forEach((c) => c.classList.remove('t', 'tx', 'own')); pieces.forEach((x) => x.el.classList.remove('sel'));
    await animate(info, p, gen);
    if (gen !== GEN) return;
    G.busy--;
    if (info.cap === E.CORE) callout('一閃', true);
    else if (info.cap && G.runCaps >= 2) { callout(kan(G.runCaps) + '連'); chime(G.runCaps); }
    if (bent) stamp(info.to, p);
    if (info.kindle) say(p, 'kindle');
    else if (info.cap && info.cap !== E.CORE) { if (G.runCaps >= 2) say(p, 'chain'); else { const r = Math.random(); if (r < 0.45) say(p, 'cap'); else if (r < 0.8) say(1 - p, 'hurt'); } }
    if (s.win >= 0) { refresh(); return finish(); }
    refresh(); afterTurn();
  }
  function enqueue(m) { const gen = GEN; G.seq.push(m); G.q = G.q.then(() => commit(m, gen)).catch((e) => console.error(e)); }
  function afterTurn() {
    const tm = E.toMove(G.s), last = G.log.length ? G.log[G.log.length - 1].p : -1;
    if (G.mode !== 'local' && idle() && tm === G.view && last !== G.view) yourTurn();
    if (G.mode === 'ai' && idle() && tm === G.aiP) aiGo();
  }
  function play(m) {            // a move made by a human at this screen
    if (G.mode === 'net') { NET.mine.moves.push(m); netPub(); }
    enqueue(m);
  }
  boardEl.addEventListener('click', (e) => {
    const c = e.target.closest('.cell') || (e.clientX || e.clientY ? cellAt(e.clientX, e.clientY) : null); if (!c || skipClick) return;
    const sq = +c.dataset.sq, tm = E.toMove(G.s);
    if (!idle() || tm < 0 || !human(tm)) return;
    G.passArmed = 0;
    if (G.sel >= 0 && sq !== G.sel) { const m = G.legal.find((x) => !(x & E.PASS) && (x & 63) === G.sel && ((x >> 6) & 63) === sq); if (m != null) { play(m); return; } }
    const pc = G.s.b[sq];
    if (pc && (pc >> 3) === tm && sq !== G.sel && G.legal.some((x) => !(x & E.PASS) && (x & 63) === sq)) { G.sel = sq; tick(); }
    else G.sel = -1;
    refresh();
  });
  const thread = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); thread.setAttribute('class', 'thread');
  const threadPath = document.createElementNS('http://www.w3.org/2000/svg', 'path'); thread.appendChild(threadPath); $('#game').appendChild(thread);
  let DRAG = null, skipClick = false;
  const cellAt = (x, y) => { const e = document.elementFromPoint(x, y); return e && e.closest ? e.closest('.cell') : null; };
  const moveFor = (from, to) => from === to ? null : G.legal.find((x) => !(x & E.PASS) && (x & 63) === from && ((x >> 6) & 63) === to);
  function dragEnd() { if (!DRAG) return; cells.forEach((c) => c.classList.remove('aim')); threadPath.setAttribute('d', ''); try { boardEl.releasePointerCapture(DRAG.id); } catch (e) {} DRAG = null; }
  boardEl.addEventListener('pointerdown', (e) => {
    const c = e.target.closest('.cell'); if (!c || !e.isPrimary) return;
    const sq = +c.dataset.sq, tm = E.toMove(G.s), pc = G.s.b[sq];
    if (!idle() || tm < 0 || !human(tm) || !pc || (pc >> 3) !== tm || !G.legal.some((x) => !(x & E.PASS) && (x & 63) === sq && ((x >> 6) & 63) !== sq)) return;
    DRAG = { sq, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  });
  boardEl.addEventListener('pointermove', (e) => {
    if (!DRAG || e.pointerId !== DRAG.id) return;
    if (!DRAG.moved) { if (Math.hypot(e.clientX - DRAG.x, e.clientY - DRAG.y) < 9) return; DRAG.moved = true; try { boardEl.setPointerCapture(DRAG.id); } catch (err) {} if (G.sel !== DRAG.sq) { G.sel = DRAG.sq; G.passArmed = 0; tick(); refresh(); } }
    const g = $('#game').getBoundingClientRect(), [ax, ay] = cellXY(DRAG.sq), bx = e.clientX, by = e.clientY, mx = (ax + bx) / 2 + (by - ay) * 0.12, my = (ay + by) / 2 - (bx - ax) * 0.12;
    threadPath.setAttribute('d', `M${ax - g.left} ${ay - g.top} Q${mx - g.left} ${my - g.top} ${bx - g.left} ${by - g.top}`);
    const over = cellAt(bx, by), ok = over && moveFor(DRAG.sq, +over.dataset.sq) != null;
    cells.forEach((c) => c.classList.toggle('aim', ok && c === over)); thread.classList.toggle('ok', !!ok);
  });
  const dragUp = (e) => {
    if (!DRAG || e.pointerId !== DRAG.id) return;
    const d = DRAG, over = cellAt(e.clientX, e.clientY); dragEnd();
    if (!d.moved) return;                         // a plain tap: the click handler takes it
    skipClick = true; setTimeout(() => { skipClick = false; }, 0);
    const m = over ? moveFor(d.sq, +over.dataset.sq) : null;
    if (m != null && idle()) play(m);
  };
  boardEl.addEventListener('pointerup', dragUp); boardEl.addEventListener('pointercancel', () => dragEnd());
  window.addEventListener('pointerup', (e) => { if (DRAG && !DRAG.moved && e.pointerId === DRAG.id) DRAG = null; });
  function stickTap(e) {
    const st = e.currentTarget, tm = E.toMove(G.s);
    if (!idle() || tm < 0 || !human(tm) || st._p !== tm) return;
    if (G.sel >= 0) { const k = G.legal.find((x) => !(x & E.PASS) && (x & 63) === G.sel && ((x >> 6) & 63) === G.sel); if (k != null) { play(k); return; } }
    if (!G.passArmed) { G.passArmed = 1; G.sel = -1; refresh(); stickOf(tm).style.setProperty('--cost', 1); tick(); return; }
    play(E.PASS);
  }
  $('#stickL').addEventListener('click', stickTap); $('#stickR').addEventListener('click', stickTap);
  $('#game').addEventListener('keydown', (e) => {
    const t = e.target; if (!t || !t.classList) return;
    if ((e.key === 'Enter' || e.key === ' ') && (t.classList.contains('cell') || t.classList.contains('stick'))) { e.preventDefault(); t.click(); return; }
    if (!t.classList.contains('cell')) return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
    const x = +t.dataset.dx + d[0], y = +t.dataset.dy + d[1], n = boardEl.querySelector(`.cell[data-dx="${x}"][data-dy="${y}"]`);
    if (n) { e.preventDefault(); t.tabIndex = -1; n.tabIndex = 0; n.focus(); }
  });

  // ───────── AI
  let worker = null, aiId = 0, aiBusy = false;
  function aiCancel() { aiId++; if (aiBusy && worker) { try { worker.terminate(); } catch (e) {} worker = null; } aiBusy = false; }
  function aiGo() {
    const gen = GEN, id = ++aiId, opt = LEVELS[G.level], t0 = performance.now(); refresh();
    const live = () => gen === GEN && id === aiId;
    const done = (m) => { aiBusy = false; if (!live()) return; const dt = performance.now() - t0; setTimeout(() => { if (live()) enqueue(m); }, Math.max(0, 520 - dt)); };
    // no worker (blocked or file://): think on the page, after the effects settle and with a short budget
    const local = () => { aiBusy = false; setTimeout(() => { if (live()) done(E.think(G.s, Object.assign({}, opt, { timeMs: Math.min(opt.timeMs, 500) })).m); }, 460); };
    try {
      if (!worker) worker = new Worker('ai-worker.js');
      worker.onmessage = (e) => { if (e.data.id !== id) return; if (e.data.error) local(); else done(e.data.m); };
      worker.onerror = () => { worker = null; local(); };
      aiBusy = true; worker.postMessage({ id, state: E.pack(G.s), opt });
    } catch (e) { worker = null; local(); }
  }

  // ───────── a game begins / ends
  function startGame(o) {
    GEN++; aiCancel(); closeSheet();
    Object.assign(G, { res: null, mode: o.mode, seed: o.seed >>> 0, chars: o.chars, names: o.names || ['', ''], view: o.view || 0, sel: -1, seq: [], line: [], q: Promise.resolve(), busy: 0, over: false, passArmed: 0, log: [], taken: [[], []], runP: -1, runCaps: 0, aiP: o.aiP == null ? 1 : o.aiP, rated: o.mode !== 'local', oppRate: clampRate(o.oppRate) });
    if (o.level) G.level = o.level;
    G.s = E.newGame({ seed: G.seed, chars: G.chars });
    buildBoard(); renderPieces();
    wingHTML($('#wingR'), G.view); wingHTML($('#wingL'), 1 - G.view);
    stickHTML($('#stickR'), G.view); stickHTML($('#stickL'), 1 - G.view);
    show('game'); refresh();
    const first = E.toMove(G.s);
    const gen0 = GEN;
    setTimeout(() => { if (gen0 === GEN && !G.over) say(first, 'start'); }, 900);
    setTimeout(() => { if (gen0 === GEN && !G.over) say(1 - first, 'start'); }, 3900);
    afterTurn();
  }
  const WHY = ['', '芯を取った。', '', '', '', '降りた。'];
  function finish(resignBy) {
    if (G.over) return; G.over = true;
    const s = G.s; if (resignBy != null && s.win < 0) { s.win = 1 - resignBy; s.why = 5; }
    const w = s.win, { cen, cnt } = E.census(s);
    let why = WHY[s.why];
    if (s.why === 2) why = `香炉、${kan(cen[w])}対${kan(cen[1 - w])}。`;
    if (s.why === 3) why = `香炉は並び、駒数 ${kan(cnt[w])}対${kan(cnt[1 - w])}。`;
    if (s.why === 4) why = 'すべて並び、墨に軍配。';
    const rt = settleRating(w);
    refresh(); wingOf(w).classList.remove('rest'); wingOf(1 - w).classList.add('rest');
    const gen = GEN;
    mood(w, 'joy'); mood(1 - w, 'hurt');
    setTimeout(() => bell(G.mode !== 'local' && w !== G.view), 250); say(w, 'win'); setTimeout(() => { if (gen === GEN) say(1 - w, 'lose'); }, 1500);
    G.res = { w, why, rt };
    setTimeout(() => { if (gen === GEN) resultSheet(w, why, rt); }, 2100);
  }
  function settleRating(w) {
    if (G.rated !== true) return null; G.rated = false;
    const mine = rateNow(), exp = 1 / (1 + Math.pow(10, (G.oppRate - mine) / 400)), next = clampRate(mine + 24 * ((w === G.view ? 1 : 0) - exp));
    store.set('rate', String(next)); homeRank(); return { before: mine, after: next };
  }
  function homeRank() { const e = $('#homeRank'); if (e) e.textContent = '番付 ' + rankOf(rateNow()) + ' ' + rateNow(); }
  function resultSheet(w, why, rt) {
    const box = el('div', 'result');
    const verdict = G.mode === 'local' ? SIDE[w] + 'の勝ち' : (w === G.view ? '勝ち' : '負け');
    box.append(el('div', 'verdict', verdict), el('div', 'why', why + ' ' + CHARS[G.chars[w]].name + '「' + CHARS[G.chars[w]].lines.win + '」'));
    const acts = el('div', 'acts2'), again = rowBtn('もう一局', rematch); again.id = 'btnAgain';
    if (rt) acts.append(el('p', 'rate', `番付 ${rt.before} → ${rt.after}(${rt.after >= rt.before ? '+' : '−'}${Math.abs(rt.after - rt.before)}) ${rankOf(rt.after)}`));
    acts.append(again, rowBtn('盤を見る', closeSheet, true), rowBtn('席を立つ', leave, true));
    box.append(acts); openSheet(box, true);
    if (G.mode === 'net') netRematchLabel();
  }
  function rematch() {
    if (G.mode === 'net') return netRematch();
    const o = Object.assign({}, G.last, { seed: (Math.random() * 2 ** 32) >>> 0 });
    if (G.mode === 'ai') { o.view = 1 - G.view; o.aiP = 1 - o.view; o.chars = [G.chars[1], G.chars[0]]; o.names = [G.names[1], G.names[0]]; }
    G.last = o; startGame(o);
  }
  function leave() {
    const live = G.s && !G.over && G.line.length >= 2;
    if (live) settleRating(1 - G.view);
    GEN++; aiCancel(); G.over = true; closeSheet(); setHash(''); show('home');
    if (live && G.mode === 'net' && NET.active && NET.mine) { NET.mine.resign = NET.mine.g; netPub(); pubQ.then(() => netReset(true)); } else netReset(true);
  }

  // ───────── menu behind the three strokes
  $('#btnMore').onclick = () => {
    const box = el('div'), list = el('div', 'list');
    box.append(el('h3', '', '品書き')); box.style.textAlign = 'center';
    if (G.mode === 'ai') { const b = rowBtn('一手戻す', undo); if (G.over || !G.line.length) b.disabled = true; list.append(b); }
    if (G.over && G.res) list.append(rowBtn('結果', () => resultSheet(G.res.w, G.res.why, G.res.rt)));
    else if (G.mode === 'local') list.append(rowBtn('朱が降りる', () => { closeSheet(); resign(0); }), rowBtn('墨が降りる', () => { closeSheet(); resign(1); }));
    else list.append(rowBtn('降りる', () => { closeSheet(); resign(); }));
    list.append( rowBtn('記録', kifuSheet), rowBtn('手引き', () => rulesSheet()), rowBtn(muted ? '音を出す' : '音を消す', () => { muted = !muted; store.set('mute', muted ? '1' : '0'); closeSheet(); }), rowBtn('席を立つ', leave));
    box.append(list); openSheet(box);
  };
  function undo() {
    if (G.mode !== 'ai') return; closeSheet(); G.rated = false;
    const seq = G.line.slice(); GEN++; aiCancel();
    let keep = seq.length - 1;
    for (; keep >= 0; keep--) { const t = E.newGame({ seed: G.seed, chars: G.chars }); for (let i = 0; i < keep; i++) E.make(t, seq[i], E.toMove(t)); if (E.toMove(t) !== G.aiP) break; }
    keep = Math.max(0, keep);
    const s = E.newGame({ seed: G.seed, chars: G.chars }); G.log = []; G.taken = [[], []];
    for (let i = 0; i < keep; i++) { const p = E.toMove(s), info = E.describe(s, seq[i]); G.log.push({ p, text: logText(info), cost: info.cost }); if (info.cap) G.taken[p].push(info.cap | (1 - p) << 3); E.make(s, seq[i], p); }
    Object.assign(G, { s, seq: seq.slice(0, keep), line: seq.slice(0, keep), q: Promise.resolve(), busy: 0, over: false, sel: -1, passArmed: 0, runP: -1, runCaps: 0 });
    cells.forEach((c) => c.classList.remove('from', 'to')); renderPieces();
    stickHTML($('#stickR'), G.view); stickHTML($('#stickL'), 1 - G.view); refresh(); afterTurn();
  }
  function resign(side) {
    if (G.over || G.s.win >= 0) return;
    if (G.mode === 'net') { NET.mine.resign = NET.mine.g; netPub(); netSync(); return; }
    finish(G.mode === 'ai' ? G.view : side);
  }
  function kifuSheet() {
    const box = el('div'); box.style.textAlign = 'center'; box.append(el('h3', '', '記録'));
    const ol = el('ol', 'kifu');
    if (!G.log.length) ol.append(el('li', '', 'まだ一手も。'));
    G.log.forEach((g) => { const li = el('li', 'p' + g.p); li.append(el('b', '', SIDE[g.p]), document.createTextNode(' ' + g.text + ' ・' + (g.cost < 0 ? kan(-g.cost) + '刻のばす' : kan(g.cost) + '刻'))); ol.append(li); });
    box.append(ol); openSheet(box); if (ol.lastElementChild) ol.lastElementChild.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function rulesSheet() {
    const box = el('div', 'rules'), ol = el('ol');
    [['<strong>芯</strong>を取れば勝ち。盤は七×七、偶然はない。初めの並びだけが毎局ちがう。'],
     ['手には値段がある。<strong>火は一刻、風・煙・芯は二刻、花は三刻。</strong>指すたびに、自分の線香がその分だけ燃える。'],
     ['順番は交互ではない。<strong>線香を長く残しているほうが指す。</strong>同じ長さなら、直前に指していないほう。重い手を指せば、相手は二手三手と続けてくる。'],
     ['線香は三十六刻。ふたりとも燃え尽きたら終わり。中段の<strong>三つの香炉</strong>を多く押さえたほうの勝ち。並べば駒の多いほう、それも並べば墨。'],
     ['自分の線香に二度触れると、一刻燃やして<strong>待つ</strong>。'],
     ['<strong>香炉の上にいる火</strong>を選んで自分の線香に触れると、その火を<strong>焚べる</strong>。火は盤から消え、線香が一刻のびる。最後の一手を奪い返すための手。'],
     ['香主は、この掟をひとつだけ曲げる。']
    ].forEach(([h]) => { const li = el('li'); li.innerHTML = h; ol.append(li); });
    const mv = el('div', 'moves');
    const shapes = { 1: [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]], 2: [[-1, 0], [1, 0], [0, -1], [0, 1]], 3: [[-1, 0], [-2, 0], [1, 0], [2, 0], [0, -1], [0, -2], [0, 1], [0, 2]], 4: [[-1, -1], [-2, -2], [1, 1], [2, 2], [-1, 1], [-2, 2], [1, -1], [2, -2]], 5: [] };
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.max(Math.abs(a), Math.abs(b)) === 2) shapes[5].push([a, b]);
    const cap = { 1: '芯 二刻', 2: '火 一刻', 3: '風 二刻・どこまでも', 4: '煙 二刻・どこまでも', 5: '花 三刻・飛び越える' };
    [2, 3, 4, 5, 1].forEach((t) => {
      const d = el('div', 'mv'), g = el('div', 'mini');
      for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) { const i = el('i'); if (!r && !c) { i.className = 'c'; i.textContent = E.GLYPH[t]; } else if (shapes[t].some(([a, b]) => a === r && b === c)) i.className = 'd'; g.append(i); }
      d.append(g, document.createTextNode(cap[t])); mv.append(d);
    });
    const foot = el('div', 'row foot'), pv = el('a', 'pv', '個人情報の扱い'); pv.href = 'https://totototosssss.github.io/nokoriga/privacy.html'; pv.target = '_blank'; pv.rel = 'noopener';
    foot.append(rowBtn('閉じる', closeSheet), pv);
    box.append(ol, mv, foot); openSheet(box);
  }

  // ───────── choosing a 香主
  const PK = { mode: 'ai', cur: store.get('ch', 'kyara'), step: 0, first: null, level: store.get('level', 'mid'), net: 'host', code: '' };
  if (!CHARS[PK.cur]) PK.cur = 'kyara';
  const roster = $('#roster');
  IDS.forEach((id) => { const li = el('li', '', CHARS[id].name); li.dataset.id = id; li.tabIndex = 0; li.setAttribute('role', 'button'); li.onclick = () => { PK.cur = id; tick(); pickRender(); }; li.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.onclick(); } }; roster.append(li); });
  function seg(label, items, cur, fn) { const d = el('div', 'seg'); d.append(el('span', '', label)); items.forEach(([k, t]) => { const b = el('button', '', t); b.setAttribute('aria-pressed', k === cur); b.onclick = () => { fn(k); const again = [...$('#pickOpts').querySelectorAll('button')].find((x) => x.textContent === t); if (again) again.focus(); }; d.append(b); }); return d; }
  function pickRender() {
    const ch = CHARS[PK.cur], art = $('#pickArt'), img = art.querySelector('img');
    art.classList.remove('noart'); img.onerror = () => art.classList.add('noart'); img.src = `ch_${PK.cur}.jpg`; art.querySelector('.crest').textContent = ch.crest;
    [...roster.children].forEach((li) => li.setAttribute('aria-selected', li.dataset.id === PK.cur));
    $('#pkName').textContent = ch.name; $('#pkYomi').textContent = ch.yomi; $('#pkAbility').textContent = ch.ability; $('#pkBio').textContent = ch.bio; $('#pkDetail').textContent = ch.detail; $('#pkQuote').textContent = ch.lines.start[0];
    $('#pickStep').textContent = PK.mode === 'local' ? (PK.step === 0 ? '朱の香主' : '墨の香主') : '香主を選ぶ';
    const o = $('#pickOpts'); o.replaceChildren();
    if (PK.mode === 'ai') o.append(seg('相手', Object.entries(LEVELS).map(([k, v]) => [k, v.label]), PK.level, (k) => { PK.level = k; store.set('level', k); pickRender(); }));
    if (PK.mode === 'net') {
      o.append(seg('席', [['host', '設ける'], ['join', '合言葉で着く'], ['quick', '野試合']], PK.net, (k) => { PK.net = k; pickRender(); }));
      const row = el('div', 'seg');
      if (PK.net === 'join') { const inp = el('input'); inp.placeholder = '合言葉'; inp.maxLength = 5; inp.value = PK.code; inp.autocapitalize = 'characters'; inp.setAttribute('inputmode', 'email'); inp.setAttribute('autocorrect', 'off'); inp.autocomplete = 'off'; inp.spellcheck = false; inp.enterKeyHint = 'go';
        inp.oninput = (e) => { if (e && e.isComposing) return; PK.code = inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
        inp.addEventListener('compositionend', () => inp.oninput());
        inp.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { inp.blur(); $('#pickGo').click(); } }; row.append(el('span', '', '合言葉'), inp); o.append(row); }
      if (NAMES) { const row2 = el('div', 'seg'), nm = el('input'); nm.placeholder = '名無し'; nm.maxLength = 10; nm.value = nick(); nm.oninput = () => store.set('nick', nm.value.trim()); row2.append(el('span', '', '名乗り'), nm); o.append(row2); }
    }
    $('#pickGo').textContent = PK.mode === 'local' && PK.step === 0 ? '次へ' : PK.mode === 'net' && PK.net === 'join' ? '席に着く' : PK.mode === 'net' && PK.net === 'quick' ? '相手を探す' : PK.mode === 'net' ? '席を設ける' : 'はじめる';
  }
  function openPick(mode) { PK.mode = mode; PK.step = 0; PK.first = null; show('pick'); pickRender(); }
  $('#pickGo').onclick = () => {
    store.set('ch', PK.cur);
    const seed = (Math.random() * 2 ** 32) >>> 0;
    if (PK.mode === 'ai') {
      const foe = IDS[(Math.random() * IDS.length) | 0], view = Math.random() < 0.5 ? 0 : 1;
      const chars = view === 0 ? [PK.cur, foe] : [foe, PK.cur];
      G.last = { mode: 'ai', seed, chars, view, aiP: 1 - view, level: PK.level, oppRate: AI_RATE[PK.level], names: view === 0 ? ['', LEVELS[PK.level].label] : [LEVELS[PK.level].label, ''] }; startGame(G.last);
    } else if (PK.mode === 'local') {
      if (PK.step === 0) { PK.first = PK.cur; PK.step = 1; pickRender(); return; }
      G.last = { mode: 'local', seed, chars: [PK.first, PK.cur], view: 0 }; startGame(G.last);
    } else {
      if (PK.net === 'join') { if (PK.code.length < 4) { $('#pickOpts input').focus(); return; } netJoin(PK.code); }
      else netHost(PK.net === 'quick');
    }
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'home') { netReset(); setHash(''); show('home'); }
    else if (a === 'rules') rulesSheet();
    else openPick(a);
  });

  // ───────── online: each seat publishes its own signed moves; the game is their interleaving
  const NET = { gen: 0, inQ: Promise.resolve(), active: false, code: '', chan: '', seat: -1, mid: '', st: [null, null], mine: null, g: 0, first: 0, quick: false, timer: 0, claim: 0 };
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const genCode = () => Array.from({ length: 5 }, () => ALPHA[(Math.random() * ALPHA.length) | 0]).join('');
  function setHash(code) { try { history.replaceState(null, '', code ? '#r-' + code : location.pathname + location.search); } catch (e) { try { location.hash = code ? 'r-' + code : ''; } catch (e2) {} } }
  function netReset(clear) { NET.gen++; Net.seek(null); Net.listen(null); Net.close(clear === true); clearTimeout(NET.timer); clearTimeout(NET.claim); Object.assign(NET, { active: false, code: '', chan: '', seat: -1, mid: '', st: [null, null], mine: null, g: 0, quick: false, claim: 0 }); }
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))), unb64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
  const EC = { name: 'ECDSA', namedCurve: 'P-256' }, SG = { name: 'ECDSA', hash: 'SHA-256' };
  let MYID = '';
  // One signing key per browser. Without WebCrypto there is no online play at all: unsigned seats are never trusted.
  const KEY = (async () => {
    try {
      const saved = store.get('key', '');
      if (saved) { try { const j = JSON.parse(saved); return { priv: await crypto.subtle.importKey('jwk', j.d, EC, false, ['sign']), pub: j.p }; } catch (e) {} }
      const kp = await crypto.subtle.generateKey(EC, true, ['sign', 'verify']);
      const d = await crypto.subtle.exportKey('jwk', kp.privateKey), pj = await crypto.subtle.exportKey('jwk', kp.publicKey), pub = pj.x + '.' + pj.y;
      store.set('key', JSON.stringify({ d, p: pub })); return { priv: kp.privateKey, pub };
    } catch (e) { return null; }
  })();
  KEY.then((k) => { if (k) MYID = k.pub; });
  // The relay topic is a hash of the code, so listing topics on the relay does not reveal any room's code.
  const chanOf = async (code) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nokoriga|room|' + code)))).slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
  // Everything that matters is signed, including the key itself and the room code (a state cannot be replayed in another room).
  const canon = (o, code) => new TextEncoder().encode(JSON.stringify([o.v, o.seat, o.pid, o.mid, o.ch, o.g, o.resign, o.name, o.r | 0, o.opp || '', o.pk, code, o.moves]));
  const PKRE = /^[\w-]{43}\.[\w-]{43}$/;
  async function verifySeat(o, code) {
    if (typeof o.pk !== 'string' || !PKRE.test(o.pk) || typeof o.sig !== 'string' || o.sig.length > 200) return false;
    try { const [x, y] = o.pk.split('.'); const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x, y, ext: true }, EC, false, ['verify']); return await crypto.subtle.verify(SG, key, unb64(o.sig), canon(o, code)); } catch (e) { return false; }
  }
  const seatObj = (seat, mid, g) => ({ v: 1, seat, pid: rid(), mid, name: nick(), ch: PK.cur, g, moves: [], resign: 0, r: rateNow(), opp: '', _id: MYID });
  let pubQ = Promise.resolve();
  function netPub() {
    if (!NET.active || NET.seat < 0 || !NET.chan) return;
    const gen = NET.gen, seat = NET.seat, code = NET.code, o = JSON.parse(JSON.stringify(NET.mine)); delete o._id; delete o.sig;
    pubQ = pubQ.then(async () => { const k = await KEY; if (!k) return; o.pk = k.pub; o.sig = b64(await crypto.subtle.sign(SG, k.priv, canon(o, code))); if (gen === NET.gen && NET.active) Net.publish(seat, o); }).catch(() => {});
  }
  const okSeat = (o) => o && o.v === 1 && typeof o.name === 'string' && o.name.length <= 24 && (o.seat === 0 || o.seat === 1) && typeof o.pid === 'string' && o.pid.length <= 32 && typeof o.mid === 'string' && o.mid.length <= 32
    && Array.isArray(o.moves) && o.moves.length < 500 && o.moves.every((m) => Number.isInteger(m) && m >= 0 && m < 65536) && IDS.includes(o.ch) && Number.isInteger(o.g) && o.g > 0 && o.g < 1000 && Number.isInteger(o.resign)
    && (o.opp === undefined || o.opp === '' || (typeof o.opp === 'string' && PKRE.test(o.opp))) && (o.r === undefined || Number.isFinite(o.r));
  const newer = (cur, o) => !cur || o.g > cur.g || (o.g === cur.g && (o.moves.length > cur.moves.length || (o.resign === o.g && cur.resign !== cur.g) || (!cur.opp && !!o.opp)));
  const NOTE = { quick: '野試合の相手を探している。', join: '席を探している。', full: 'その席は、もう埋まっている。', none: 'その合言葉の席が見つからない。', wait: '相手の返事を待っている。', nokey: 'この環境では通信に署名ができない。対局は開けない。' };
  function waitSheet(kind) {
    const box = el('div'); box.style.textAlign = 'center';
    if (kind === 'host') {
      box.append(el('h3', '', '合言葉'), el('div', 'code', NET.code), el('p', 'note', 'この五文字を相手に伝える。相手は「対局」から「合言葉で着く」。'));
      const row = el('div', 'row'), cp = rowBtn('合言葉を写す', () => { const done = () => { cp.textContent = '写した'; }; try { navigator.clipboard.writeText(NET.code).then(done, () => {}); } catch (e) {} });
      row.append(cp, rowBtn('やめる', leave, true)); box.append(row);
    } else {
      box.append(el('p', 'note', NOTE[kind]));
      const row = el('div', 'row'); row.append(rowBtn(kind === 'full' || kind === 'none' || kind === 'nokey' ? '戻る' : 'やめる', leave, true)); box.append(row);
    }
    const st = el('p', 'note'); st.id = 'netStat'; st.style.marginTop = '2em'; st.style.fontSize = '12px'; if (kind !== 'nokey') box.append(st);
    openSheet(box, true); netStat(Net.status());
  }
  function netStat(u) { const e = $('#netStat'); if (!e) return; e.textContent = u.mqtt || u.room || u.db ? '回線はつながっている。' : (u.bc ? '回線を探している。同じ端末の別の窓とは、もう通じている。' : '回線を探している。'); }
  Net.onStatus(netStat);
  async function netOpen() {            // resolves true once the signed channel for NET.code is open
    const gen = NET.gen, k = await KEY;
    if (gen !== NET.gen) return false;
    if (!k) { waitSheet('nokey'); return false; }
    const chan = await chanOf(NET.code); if (gen !== NET.gen) return false;
    NET.chan = chan; Net.open(chan, onSeat); return true;
  }
  async function netHost(quick) {
    netReset(); NET.active = true; NET.code = genCode(); NET.seat = 0; NET.mid = rid(); NET.quick = !!quick;
    if (quick) waitSheet('quick'); else { setHash(NET.code); waitSheet('host'); }
    if (!(await netOpen())) return;
    NET.mine = seatObj(0, NET.mid, 1); NET.st[0] = NET.mine; netPub();
    if (quick) {
      Net.listen((m) => { if (!NET.active || !NET.quick || NET.st[1] || typeof m.id !== 'string' || m.id === MYID || typeof m.code !== 'string' || !/^[A-Z2-9]{5}$/.test(m.code)) return; if (m.code < NET.code) netJoin(m.code, true); });
      Net.seek({ code: NET.code, id: MYID });
    }
  }
  async function netJoin(code, quick) {
    netReset(); NET.active = true; NET.code = code; NET.seat = -1;
    waitSheet(quick ? 'quick' : 'join'); if (!quick) setHash(code);
    const gen = NET.gen;
    NET.timer = setTimeout(() => { if (gen !== NET.gen || !NET.active || NET.g > 0) return; if (quick) netHost(true); else waitSheet(NET.st[0] ? 'wait' : 'none'); }, quick ? 8000 : 12000);
    await netOpen();
  }
  function claim() {
    NET.claim = 0; const a = NET.st[0]; let b = NET.st[1];
    if (!NET.active || NET.seat >= 0 || !a) return;
    if (b && b.mid !== a.mid) b = NET.st[1] = null;
    NET.mid = a.mid;
    if (a._id === MYID) { NET.seat = 0; NET.mine = JSON.parse(JSON.stringify(a)); NET.st[0] = NET.mine; if (b && NET.mine.opp && b._id !== NET.mine.opp) NET.st[1] = null; }
    else if ((a.opp && a.opp !== MYID) || (b && b._id !== MYID)) { clearTimeout(NET.timer); NET.seat = -2; waitSheet('full'); return; }
    else { NET.seat = 1; NET.mine = b ? JSON.parse(JSON.stringify(b)) : seatObj(1, a.mid, a.g); NET.st[1] = NET.mine; }
    PK.cur = NET.mine.ch; netPub(); netSync();
  }
  function onSeat(seat, o) { const gen = NET.gen; NET.inQ = NET.inQ.then(() => onSeat2(seat, o, gen)).catch((e) => console.error(e)); }
  async function onSeat2(seat, o, gen) {
    if (!NET.active || gen !== NET.gen || !okSeat(o) || o.seat !== seat) return;
    const k = await KEY; if (!k || !(await verifySeat(o, NET.code))) return;       // unsigned, forged, or signed for another room: not heard
    if (gen !== NET.gen || !NET.active || NET.seat === -2) return;
    o._id = o.pk;
    if (NET.seat < 0) { const cur = NET.st[seat]; if ((!cur || cur._id === o._id) && newer(cur, o)) NET.st[seat] = o; if (NET.st[0] && !NET.claim) NET.claim = setTimeout(claim, 900); return; }
    if (o.mid !== NET.mid) return;
    if (seat === NET.seat) { if (o._id === MYID && newer(NET.mine, o)) { NET.mine = JSON.parse(JSON.stringify(o)); NET.st[seat] = NET.mine; netSync(); } return; }
    const cur = NET.st[seat]; if (cur && cur._id !== o._id) return;                 // a seat belongs to whoever sat first
    if (NET.seat === 0) {                                                             // the host names its opponent, in its own signed state
      if (NET.mine.opp && NET.mine.opp !== o._id) return;
      if (!NET.mine.opp) { NET.mine.opp = o._id; netPub(); }
    }
    if (cur && o.g === cur.g && !cur.moves.every((m, i) => o.moves[i] === m)) { hint('相手の記録が書き換わっていた。受け取らない。'); return; }
    if (newer(cur, o)) { NET.st[seat] = o; netSync(); }
  }
  const playerOfSeat = (seat) => (seat === NET.first ? 0 : 1);
  function netSync() {
    const a = NET.st[0], b = NET.st[1]; if (!NET.active || NET.seat < 0 || !a || !b) return;
    if (NET.seat === 1) {                                                             // sit down only once the host has named us
      if (a.opp && a.opp !== MYID) { clearTimeout(NET.timer); NET.seat = -2; waitSheet('full'); return; }
      if (a.opp !== MYID) return;
    }
    if (NET.quick) { NET.quick = false; Net.seek(null); Net.listen(null); }
    const me = NET.mine, ot = NET.st[1 - NET.seat];
    if (me.g !== ot.g) {
      if (ot.g > me.g && NET.g === me.g && G.mode === 'net' && !G.over) { const p = playerOfSeat(1 - NET.seat), gen = GEN; G.q = G.q.then(() => { if (gen === GEN && !G.over) finish(p); }); }   // they walked on mid-game
      netRematchLabel(); return;
    }
    const g = me.g;
    if (NET.g !== g) {
      clearTimeout(NET.timer); setHash(NET.code);
      NET.g = g; const seed = E.hash(NET.code + '#' + NET.mid + '#' + a.opp + '#' + g); NET.first = ((seed >>> 7) ^ g) & 1;
      startGame({ mode: 'net', seed, chars: [NET.st[NET.first].ch, NET.st[1 - NET.first].ch], names: NAMES ? [NET.st[NET.first].name.slice(0, 10), NET.st[1 - NET.first].name.slice(0, 10)] : ['', ''], view: NET.seat === NET.first ? 0 : 1, oppRate: NET.st[1 - NET.seat].r });
    }
    const s = E.newGame({ seed: G.seed, chars: G.chars }), idx = [0, 0], L = [];
    for (;;) { const p = E.toMove(s); if (p < 0) break; const seat = p === 0 ? NET.first : 1 - NET.first, list = NET.st[seat].moves; if (idx[seat] >= list.length) break; const m = list[idx[seat]++]; if (!E.genMoves(s, p, [], false).includes(m)) { if (seat !== NET.seat) setTimeout(() => hint('掟に合わない手が届いた。受け取らない。'), 0); break; } E.make(s, m, p); L.push(m); }
    let pre = L.length >= G.seq.length; for (let i = 0; pre && i < G.seq.length; i++) if (G.seq[i] !== L[i]) pre = false;
    if (pre) for (let i = G.seq.length; i < L.length; i++) enqueue(L[i]);
    for (let seat = 0; seat < 2; seat++) if (NET.st[seat].resign === g) { const p = playerOfSeat(seat), gen = GEN; G.q = G.q.then(() => { if (gen === GEN && !G.over) finish(p); }); }
  }
  function netRematch() {
    if (!NET.active || !NET.mine || !NET.st[1 - NET.seat]) return leave();
    const ot = NET.st[1 - NET.seat], g = Math.max(NET.mine.g + (ot.g > NET.mine.g ? 0 : 1), ot.g);
    NET.mine = Object.assign({}, NET.mine, { g, moves: [], resign: 0, r: rateNow() }); NET.st[NET.seat] = NET.mine; netPub();
    if (ot.g === g) netSync(); else waitSheet('wait');
  }
  function netRematchLabel() {
    const ot = NET.active && NET.seat >= 0 && NET.st[1 - NET.seat]; if (!(ot && NET.mine && ot.g > NET.mine.g)) return;
    if (!$('#btnAgain') && G.over && G.res && sheet.hidden) resultSheet(G.res.w, G.res.why, G.res.rt);
    const b = $('#btnAgain'); if (b) b.textContent = '相手が、もう一局と言っている';
  }

  // ───────── first paint
  show('home'); homeRank(); ambience();
  const hm = (location.hash || '').match(/^#r-([A-Za-z0-9]{4,6})$/);
  if (hm) { PK.net = 'join'; PK.code = hm[1].toUpperCase(); openPick('net'); }
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__nk = { G, NET, E, startGame };
})();
