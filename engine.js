/* 残り香 — rules engine + search. Runs in the page and in the AI worker. */
(function (g) {
  'use strict';
  const N = 7, T_DEFAULT = 36;
  const CORE = 1, EMBER = 2, WIND = 3, SMOKE = 4, SPARK = 5;
  const GLYPH = ['', '芯', '火', '風', '煙', '花'];
  const BASE_COST = [0, 2, 1, 2, 2, 3];
  const CENSERS = [22, 24, 26];
  const PASS = 1 << 15, KINDLE = 1;
  const CHAR_IDS = ['kyara', 'byakudan', 'choji', 'keihi', 'jako', 'jinko'];
  const KYARA = 0, BYAKUDAN = 1, CHOJI = 2, KEIHI = 3, JAKO = 4, JINKO = 5;

  // ---- geometry tables
  const ORTH = [], KING = [], RING = [], ORAY = [], DRAY = [];
  for (let i = 0; i < 49; i++) {
    const r = (i / 7) | 0, c = i % 7;
    const o = [], k = [], rg = [], orr = [], dr = [];
    for (let dr_ = -2; dr_ <= 2; dr_++) for (let dc = -2; dc <= 2; dc++) {
      if (!dr_ && !dc) continue;
      const rr = r + dr_, cc = c + dc;
      if (rr < 0 || rr > 6 || cc < 0 || cc > 6) continue;
      const d = Math.max(Math.abs(dr_), Math.abs(dc)), j = rr * 7 + cc;
      if (d === 1) { k.push(j); if (!dr_ || !dc) o.push(j); } else rg.push(j);
    }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ray = []; let rr = r + a, cc = c + b;
      while (rr >= 0 && rr < 7 && cc >= 0 && cc < 7) { ray.push(rr * 7 + cc); rr += a; cc += b; }
      if (ray.length) orr.push(ray);
    }
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const ray = []; let rr = r + a, cc = c + b;
      while (rr >= 0 && rr < 7 && cc >= 0 && cc < 7) { ray.push(rr * 7 + cc); rr += a; cc += b; }
      if (ray.length) dr.push(ray);
    }
    ORTH.push(o); KING.push(k); RING.push(rg); ORAY.push(orr); DRAY.push(dr);
  }
  // 丁子: embers may also slip diagonally forward onto an empty square (no capture that way)
  const CHO = [[], []];
  for (let i = 0; i < 49; i++) {
    const r = (i / 7) | 0, c = i % 7;
    for (let p = 0; p < 2; p++) {
      const a = [], rr = r + (p === 0 ? -1 : 1);
      if (rr >= 0 && rr < 7) { if (c > 0) a.push(rr * 7 + c - 1); if (c < 6) a.push(rr * 7 + c + 1); }
      CHO[p].push(a);
    }
  }

  function hash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function backRank(seed, shuffle) {
    const std = [WIND, SMOKE, SPARK, CORE, SMOKE, SPARK, WIND];
    if (!shuffle) return std;
    const rnd = rng(seed);
    for (let tries = 0; tries < 200; tries++) {
      const a = std.slice();
      for (let i = 6; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; }
      const sm = []; a.forEach((t, i) => { if (t === SMOKE) sm.push(i); });
      const core = a.indexOf(CORE);
      if ((sm[0] + sm[1]) % 2 === 1 && core > 0 && core < 6) return a;
    }
    return std;
  }

  function newGame(o) {
    o = o || {};
    const s = { b: new Int8Array(49), burn: [0, 0], T: [o.T || T_DEFAULT, o.T || T_DEFAULT], last: -1, c: [-1, -1], win: -1, why: 0 };
    const ch = o.chars || [];
    s.c[0] = CHAR_IDS.indexOf(ch[0]); s.c[1] = CHAR_IDS.indexOf(ch[1]);
    for (let p = 0; p < 2; p++) if (s.c[p] === JINKO) s.T[p] += 3;   // 沈香 burns longer
    const br = backRank(o.seed >>> 0, o.shuffle !== false);
    for (let c = 0; c < 7; c++) {
      s.b[6 * 7 + c] = br[c];            // 朱 (0) back rank, bottom
      s.b[5 * 7 + c] = EMBER;
      s.b[0 * 7 + c] = br[6 - c] | 8;    // 墨 (1), rotated
      s.b[1 * 7 + c] = EMBER | 8;
    }
    return s;
  }
  function clone(s) { return { b: new Int8Array(s.b), burn: s.burn.slice(), T: s.T.slice(), last: s.last, c: s.c.slice(), win: s.win, why: s.why }; }
  function pack(s) { return { b: Array.from(s.b), burn: s.burn, T: s.T, last: s.last, c: s.c, win: s.win, why: s.why }; }
  function unpack(o) { return clone({ b: o.b, burn: o.burn, T: o.T, last: o.last, c: o.c, win: o.win, why: o.why }); }

  function toMove(s) {
    if (s.win >= 0) return -1;
    const r0 = s.T[0] - s.burn[0], r1 = s.T[1] - s.burn[1];
    if (r0 <= 0 && r1 <= 0) return -1;
    if (r0 > r1) return 0;
    if (r1 > r0) return 1;
    return s.last < 0 ? 0 : 1 - s.last;
  }
  function costOf(t, ch, cap) {
    let c = BASE_COST[t];
    if (ch === KYARA && t === CORE) c = 1;
    else if (ch === BYAKUDAN && t === WIND && !cap) c = 1;
    else if (ch === KEIHI && t === SPARK) c = 2;
    else if (ch === JAKO && t === SMOKE) c = 1;
    return c;
  }
  // move int: from | to<<6 | cost<<12 | cap<<14 ; PASS = 1<<15
  function genMoves(s, p, out, capsOnly) {
    const b = s.b, rem = s.T[p] - s.burn[p], ch = s.c[p];
    if (rem <= 0) return out;
    for (let sq = 0; sq < 49; sq++) {
      const pc = b[sq];
      if (!pc || (pc >> 3) !== p) continue;
      const t = pc & 7;
      if (t === WIND || t === SMOKE) {
        const rays = t === WIND ? ORAY[sq] : DRAY[sq];
        const cq = costOf(t, ch, false), cc = costOf(t, ch, true);
        for (let i = 0; i < rays.length; i++) {
          const ray = rays[i];
          for (let k = 0; k < ray.length; k++) {
            const to = ray[k], tg = b[to];
            if (!tg) { if (!capsOnly && cq <= rem) out.push(sq | to << 6 | cq << 12); continue; }
            if ((tg >> 3) !== p && cc <= rem) out.push(sq | to << 6 | cc << 12 | 1 << 14);
            break;
          }
        }
      } else {
        const steps = t === SPARK ? RING[sq] : t === CORE ? KING[sq] : ORTH[sq];
        for (let i = 0; i < steps.length; i++) {
          const to = steps[i], tg = b[to];
          if (tg) {
            if ((tg >> 3) === p) continue;
            const c = costOf(t, ch, true);
            if (c <= rem) out.push(sq | to << 6 | c << 12 | 1 << 14);
          } else if (!capsOnly) {
            const c = costOf(t, ch, false);
            if (c <= rem) out.push(sq | to << 6 | c << 12);
          }
        }
        if (t === EMBER && !capsOnly && (sq === 22 || sq === 24 || sq === 26)) out.push(sq | sq << 6);   // 焚べる: only from a censer
        if (t === EMBER && ch === CHOJI && !capsOnly && rem >= 1) {
          const dg = CHO[p][sq];
          for (let i = 0; i < dg.length; i++) if (!b[dg[i]]) out.push(sq | dg[i] << 6 | 1 << 12);
        }
      }
    }
    if (!capsOnly) out.push(PASS);
    return out;
  }
  function census(s) {
    const cen = [0, 0], cnt = [0, 0];
    for (let i = 0; i < 49; i++) { const pc = s.b[i]; if (pc) cnt[pc >> 3]++; }
    for (const q of CENSERS) { const pc = s.b[q]; if (pc) cen[pc >> 3]++; }
    return { cen, cnt };
  }
  function settle(s) {
    const { cen, cnt } = census(s);
    if (cen[0] !== cen[1]) { s.win = cen[0] > cen[1] ? 0 : 1; s.why = 2; }
    else if (cnt[0] !== cnt[1]) { s.win = cnt[0] > cnt[1] ? 0 : 1; s.why = 3; }
    else { s.win = 1; s.why = 4; }
  }
  // returns captured piece code (for unmake)
  function make(s, m, p) {
    s.last = p;
    if (m & PASS) { s.burn[p] += 1; if (s.burn[0] >= s.T[0] && s.burn[1] >= s.T[1]) settle(s); return 0; }
    const from = m & 63, to = (m >> 6) & 63, cost = (m >> 12) & 3, b = s.b, cap = b[to];
    if (from === to) { b[from] = 0; s.burn[p] -= KINDLE; return 0; }
    b[to] = b[from]; b[from] = 0; s.burn[p] += cost;
    if ((cap & 7) === CORE) { s.win = p; s.why = 1; }
    else if (s.burn[0] >= s.T[0] && s.burn[1] >= s.T[1]) settle(s);
    return cap;
  }
  function unmake(s, m, p, cap, prevLast) {
    s.last = prevLast; s.win = -1; s.why = 0;
    if (m & PASS) { s.burn[p] -= 1; return; }
    const from = m & 63, to = (m >> 6) & 63, cost = (m >> 12) & 3;
    if (from === to) { s.b[from] = EMBER | p << 3; s.burn[p] += KINDLE; return; }
    s.b[from] = s.b[to]; s.b[to] = cap; s.burn[p] -= cost;
  }
  function describe(s, m) {
    if (m & PASS) return { pass: true, cost: 1 };
    const from = m & 63, to = (m >> 6) & 63;
    if (from === to) return { pass: false, kindle: true, from, to, t: EMBER, cap: 0, cost: -KINDLE };
    return { pass: false, from, to, t: s.b[from] & 7, cap: s.b[to] & 7, cost: (m >> 12) & 3 };
  }
  function legal(s) { const p = toMove(s); return p < 0 ? [] : genMoves(s, p, [], false); }

  // ---- search
  const VAL = [0, 20000, 100, 470, 330, 430];
  const CENTER = new Int8Array(49);
  for (let i = 0; i < 49; i++) { const r = (i / 7) | 0, c = i % 7; CENTER[i] = 6 - (Math.abs(r - 3) + Math.abs(c - 3)); }
  const MATE = 1e6;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  function think(s0, opt) {
    opt = opt || {};
    const s = clone(s0), limit = opt.timeMs || 700, maxD = opt.maxDepth || 8, noise = opt.noise || 0;
    const t0 = now(); let nodes = 0, stop = false;
    const hist = new Int32Array(1 << 12), killers = new Int32Array(64);
    const TEMPO = 26;
    function evaluate() {
      const b = s.b; let v = 0;
      for (let i = 0; i < 49; i++) {
        const pc = b[i]; if (!pc) continue;
        const t = pc & 7, o = pc >> 3; let x = VAL[t];
        if (t === EMBER) { const r = (i / 7) | 0; x += (o === 0 ? 6 - r : r) * 5 + CENTER[i]; }
        else if (t !== CORE) x += CENTER[i] * 3;
        v += o === 0 ? x : -x;
      }
      const r0 = s.T[0] - s.burn[0], r1 = s.T[1] - s.burn[1];
      v += (r0 - r1) * TEMPO;
      const m = Math.max(0, Math.min(1, 1 - Math.min(r0 / s.T[0], r1 / s.T[1]))), w = 25 + 520 * m * m * m;   // seat-independent game phase
      for (let k = 0; k < 3; k++) { const pc = b[CENSERS[k]]; if (pc) v += (pc >> 3) === 0 ? w : -w; }
      return v;
    }
    function order(moves, ply) {
      const b = s.b, kl = killers[ply & 63];
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i]; let sc = 0;
        if (m & PASS) sc = -50;
        else if (m & (1 << 14)) sc = 100000 + VAL[b[(m >> 6) & 63] & 7] * 8 - (VAL[b[m & 63] & 7] >> 4);
        else if (m === kl) sc = 90000;
        else if ((m & 63) === ((m >> 6) & 63)) sc = -20;
        else sc = Math.min(80000, hist[m & 4095]);
        moves[i] = (sc + 1000) * 65536 + m;
      }
      moves.sort((a, c) => c - a);
      for (let i = 0; i < moves.length; i++) moves[i] = moves[i] % 65536;
    }
    function quies(alpha, beta, ply, qd) {
      if (s.win >= 0) return s.win === 0 ? MATE - ply : -MATE + ply;
      const stand = evaluate();
      const p = toMove(s);
      if (p < 0 || qd >= 6) return stand;
      if (p === 0) { if (stand >= beta) return stand; if (stand > alpha) alpha = stand; }
      else { if (stand <= alpha) return stand; if (stand < beta) beta = stand; }
      const moves = genMoves(s, p, [], true);
      if (!moves.length) return stand;
      order(moves, ply);
      let best = stand;
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i], pl = s.last, cap = make(s, m, p);
        const v = quies(alpha, beta, ply + 1, qd + 1);
        unmake(s, m, p, cap, pl);
        if (p === 0) { if (v > best) best = v; if (v > alpha) alpha = v; }
        else { if (v < best) best = v; if (v < beta) beta = v; }
        if (alpha >= beta) break;
      }
      return best;
    }
    function ab(depth, alpha, beta, ply) {
      if (s.win >= 0) return s.win === 0 ? MATE - ply : -MATE + ply;
      if (depth <= 0) return quies(alpha, beta, ply, 0);
      if ((++nodes & 1023) === 0 && now() - t0 > limit) stop = true;
      if (stop) return 0;
      const p = toMove(s);
      const moves = genMoves(s, p, [], false);
      order(moves, ply);
      let best = p === 0 ? -Infinity : Infinity;
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i], pl = s.last, cap = make(s, m, p);
        const v = ab(depth - 1, alpha, beta, ply + 1);
        unmake(s, m, p, cap, pl);
        if (stop) return 0;
        if (p === 0) { if (v > best) best = v; if (v > alpha) alpha = v; }
        else { if (v < best) best = v; if (v < beta) beta = v; }
        if (alpha >= beta) {
          if (!(m & (1 << 14)) && !(m & PASS)) { hist[m & 4095] += depth * depth; killers[ply & 63] = m; }
          break;
        }
      }
      return best;
    }
    const me = toMove(s);
    let root = genMoves(s, me, [], false);
    order(root, 0);
    let scored = root.map(m => ({ m, v: 0 })), best = scored[0], depthDone = 0;
    for (let d = 1; d <= maxD; d++) {
      let alpha = -Infinity, beta = Infinity; const cur = [];
      for (let i = 0; i < scored.length; i++) {
        const m = scored[i].m, pl = s.last, cap = make(s, m, me);
        // full window when noise needs honest scores for every root move
        const v = noise ? ab(d - 1, -Infinity, Infinity, 1) : ab(d - 1, alpha, beta, 1);
        unmake(s, m, me, cap, pl);
        if (stop) break;
        cur.push({ m, v });
        if (me === 0) { if (v > alpha) alpha = v; } else { if (v < beta) beta = v; }
      }
      if (stop && cur.length < scored.length) {
        // partial iteration: the previous best is always searched first, so whatever now sorts ahead of it has beaten it at this deeper depth
        if (cur.length) { cur.sort((a, c) => me === 0 ? c.v - a.v : a.v - c.v); best = cur[0]; }
        break;
      }
      cur.sort((a, c) => me === 0 ? c.v - a.v : a.v - c.v);
      scored = cur; best = cur[0]; depthDone = d;
      if (Math.abs(best.v) > MATE - 100) break;
      if (now() - t0 > limit * 0.55) break;
    }
    if (noise && scored.length > 1 && Math.abs(scored[0].v) < MATE - 100) {   // never dither over a forced win or loss
      const pool = scored.filter(x => Math.abs(x.v - scored[0].v) <= noise);
      best = pool[(Math.random() * pool.length) | 0];
    }
    return { m: best.m, v: best.v, depth: depthDone, nodes };
  }

  g.NK = {
    N, T_DEFAULT, KINDLE, CORE, EMBER, WIND, SMOKE, SPARK, GLYPH, BASE_COST, CENSERS, PASS, CHAR_IDS,
    hash, rng, newGame, clone, pack, unpack, toMove, costOf, genMoves, legal, make, unmake, describe, census, think
  };
})(typeof self !== 'undefined' ? self : this);
