/* 残り香 — transport. Every player publishes only their own absolute seat state;
   the game is rebuilt by interleaving both move lists. Idempotent, so we fan out
   over every channel that happens to work: public MQTT relays, same-browser
   BroadcastChannel, and (inside a Claude artifact) room presence + db. */
window.NKNet = (function () {
  'use strict';
  const ROOT = 'nokoriga/v1/';
  // Relays are plain MQTT-over-WebSocket brokers. Override with window.NK_CONFIG.relays = ['wss://…', { url, username, password }].
  const CFG = window.NK_CONFIG || {};
  const BROKERS = Array.isArray(CFG.relays) && CFG.relays.length ? CFG.relays : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const inArtifact = typeof window.claude !== 'undefined' && window.claude && typeof window.claude.use === 'function';
  let code = null, onSeat = null, onLobby = null, onStatus = null;
  const mine = {};           // seat -> last published obj (for re-announce)
  let seekMsg = null, seekTimer = 0;
  const up = { mqtt: 0, bc: false, room: false, db: false };
  const stat = () => { if (onStatus) try { onStatus(Object.assign({}, up)); } catch (e) {} };
  const route = (seat, obj) => { if (onSeat && obj && (seat === 0 || seat === 1)) try { onSeat(seat, obj); } catch (e) { console.error(e); } };
  const lobby = (m) => { if (onLobby && m && typeof m.code === 'string') try { onLobby(m); } catch (e) {} };

  // ---- BroadcastChannel (other tabs of this browser)
  let bc = null;
  try {
    bc = new BroadcastChannel('nokoriga-v1'); up.bc = !window.NK_NATIVE;   // an app has no second window to talk to
    bc.onmessage = (e) => {
      const d = e.data || {};
      if (d.k === 'seat' && d.code === code) route(d.seat, d.obj);
      else if (d.k === 'hello' && d.code === code) { for (const k in mine) bc.postMessage({ k: 'seat', code, seat: +k, obj: mine[k] }); }
      else if (d.k === 'seek') lobby(d.msg);
    };
  } catch (e) { bc = null; }

  // ---- MQTT relays (the public road). A small MQTT 3.1.1 client lives here, so nothing is loaded from other sites.
  function MiniMqtt(relay) {
    const self = this, H = {}, enc = new TextEncoder(), dec = new TextDecoder();
    const url = typeof relay === 'string' ? relay : relay.url;
    let ws = null, buf = new Uint8Array(0), pid = 1, ping = 0, dead = false, backoff = 2000, wait = 0, rx = 0, seen = 0, skip = 0, probe = 0;
    const str = (t) => { const b = enc.encode(t), o = new Uint8Array(b.length + 2); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
    const pkt = (h, parts) => {
      let n = 0; parts.forEach((x) => { n += x.length; });
      const len = []; let x = n; do { let d = x % 128; x = Math.floor(x / 128); if (x > 0) d |= 128; len.push(d); } while (x > 0);
      const o = new Uint8Array(1 + len.length + n); o[0] = h; o.set(len, 1); let off = 1 + len.length; parts.forEach((q) => { o.set(q, off); off += q.length; }); return o;
    };
    const nextId = () => { const id = pid; pid = pid >= 65535 ? 1 : pid + 1; return new Uint8Array([id >> 8, id & 255]); };
    const send = (u8) => { if (ws && ws.readyState === 1) { try { ws.send(u8); return true; } catch (e) {} } return false; };
    const emit = (ev, a, b) => { (H[ev] || []).forEach((f) => { try { f(a, b); } catch (e) { console.error(e); } }); };
    this._up = false;
    this.on = (ev, f) => { (H[ev] = H[ev] || []).push(f); return self; };
    this.subscribe = (t) => send(pkt(0x82, [nextId(), str(t), new Uint8Array([0])]));
    this.unsubscribe = (t) => send(pkt(0xA2, [nextId(), str(t)]));
    this.publish = (t, payload, o) => send(pkt(0x30 | (o && o.retain ? 1 : 0), [str(t), enc.encode(payload)]));
    // Anything received proves the line is alive. A socket can look open long after the other end is gone
    // (a phone coming back from the background, Wi-Fi with no upstream), so silence is checked, not assumed.
    function drop() { const old = ws; ws = null; clearInterval(ping); clearTimeout(probe); if (self._up) { self._up = false; emit('close'); } if (old) { try { old.close(); } catch (e) {} } }
    function reopen() { if (dead) return; drop(); clearTimeout(wait); backoff = 2000; open(); }
    this.kick = () => {
      if (dead) return;
      if (!ws || ws.readyState > 1) return reopen();
      if (ws.readyState !== 1 || !self._up) return;
      const before = rx; send(new Uint8Array([0xC0, 0])); clearTimeout(probe);
      probe = setTimeout(() => { if (rx === before) reopen(); }, 4000);
    };
    this.stop = () => { dead = true; clearTimeout(wait); drop(); };
    function retry() { if (dead) return; clearTimeout(wait); wait = setTimeout(open, backoff); backoff = Math.min(15000, backoff * 1.6); }
    function open() {
      if (dead) return;
      let sock; try { sock = new WebSocket(url, 'mqtt'); } catch (e) { return retry(); }
      clearInterval(ping); if (self._up) { self._up = false; emit('close'); }
      ws = sock; sock.binaryType = 'arraybuffer'; buf = new Uint8Array(0); skip = 0;
      const guard = setTimeout(() => { if (sock === ws && !self._up) { try { sock.close(); } catch (e) {} } }, 9000);
      sock.onopen = () => {
        const user = relay.username, pass = relay.password, parts = [str('MQTT'), new Uint8Array([4, 2 | (user ? 0x80 : 0) | (user && pass ? 0x40 : 0), 0, 30]), str('nk_' + Math.random().toString(36).slice(2, 12))];
        if (user) { parts.push(str(user)); if (pass) parts.push(str(pass)); }
        send(pkt(0x10, parts));
      };
      sock.onmessage = (e) => {
        if (sock !== ws) return; rx++; seen = Date.now();
        let inb = new Uint8Array(e.data);
        if (skip) { const k = Math.min(skip, inb.length); skip -= k; inb = inb.subarray(k); if (!inb.length) return; }
        const nb = new Uint8Array(buf.length + inb.length); nb.set(buf); nb.set(inb, buf.length); buf = nb; parse();
      };
      sock.onclose = () => { clearTimeout(guard); if (sock !== ws) return; clearInterval(ping); if (self._up) { self._up = false; emit('close'); } retry(); };
      sock.onerror = () => {};
    }
    function parse() {
      for (;;) {
        if (buf.length < 2) return;
        let mul = 1, len = 0, i = 1, b = 0;
        do { if (i >= buf.length) return; b = buf[i++]; len += (b & 127) * mul; mul *= 128; } while ((b & 128) && i < 5);
        if (b & 128) { try { ws.close(); } catch (e) {} return; }
        if (len > 262144) {                       // far too big to be ours: step over it rather than drop the line
          const total = i + len; if (buf.length >= total) { buf = buf.slice(total); continue; }
          skip = total - buf.length; buf = new Uint8Array(0); return;
        }
        if (buf.length < i + len) return;
        const h = buf[0], body = buf.slice(i, i + len); buf = buf.slice(i + len);
        const type = h >> 4;
        if (type === 2) {
          if (body[1] === 0) {
            self._up = true; backoff = 2000; seen = Date.now(); clearInterval(ping);
            ping = setInterval(() => { if (Date.now() - seen > 70000) return reopen(); send(new Uint8Array([0xC0, 0])); }, 25000);
            emit('connect');
          }
          else { try { ws.close(); } catch (e) {} }
        } else if (type === 3 && body.length >= 2) {
          const tl = (body[0] << 8) | body[1]; if (2 + tl > body.length) continue;
          const topic = dec.decode(body.subarray(2, 2 + tl)), qos = (h >> 1) & 3; let off = 2 + tl;
          if (qos) { if (qos === 1 && off + 2 <= body.length) send(new Uint8Array([0x40, 2, body[off], body[off + 1]])); off += 2; }
          emit('message', topic, dec.decode(body.subarray(Math.min(off, body.length))));
        }
      }
    }
    open();
  }
  const clients = [];
  function subAll(c) {
    if (code) c.subscribe(ROOT + 'm/' + code + '/#');
    if (onLobby) c.subscribe(ROOT + 'lobby');
    for (const k in mine) c.publish(ROOT + 'm/' + code + '/s' + k, JSON.stringify(mine[k]), { retain: true });
  }
  async function startMqtt() {
    if (clients.length || inArtifact || typeof WebSocket === 'undefined') return;   // inside an artifact, sockets to other hosts are blocked
    BROKERS.forEach((relay) => {
      const c = new MiniMqtt(relay);
      c.on('connect', () => { up.mqtt++; stat(); subAll(c); });
      c.on('close', () => { up.mqtt = Math.max(0, up.mqtt - 1); stat(); });
      c.on('message', (topic, payload) => {
        let d; try { d = JSON.parse(payload); } catch (e) { return; }
        if (!d || typeof d !== 'object') return;
        if (topic === ROOT + 'lobby') return lobby(d);
        const m = topic.match(/\/m\/([A-Za-z0-9]+)\/s([01])$/);
        if (m && m[1] === code) route(+m[2], d);
      });
      clients.push(c);
    });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) clients.forEach((c) => c.kick()); });

  // ---- Claude artifact: room presence (live) + db (lasting)
  let room = null, db = null, named = null, unsubs = [], dbBusy = {}, dbNext = {};
  if (inArtifact) {
    window.claude.use('room').then((r) => {
      if (!r) return; room = r; up.room = true; stat();
      r.onPeers((ch) => { for (const p of ch.peers) { const sk = p.presence && p.presence.seek; if (sk && !p.sameTab) lobby(sk); } }, () => { up.room = false; stat(); });
      if (code) joinNamed();
      if (seekMsg) r.presence({ seek: seekMsg }).catch(() => {});
    }).catch(() => {});
    window.claude.use('db').then((d) => { if (!d) return; db = d; up.db = true; stat(); if (code) watchDb(); }).catch(() => {});
  }
  function joinNamed() {
    if (!room || !code) return;
    const want = code;
    room.join('m-' + code.toLowerCase()).then((nr) => {
      if (want !== code) { nr.leave().catch(() => {}); return; }
      named = nr;
      unsubs.push(nr.onPeers((ch) => { for (const p of ch.peers) { const o = p.presence && p.presence.s; if (o && !p.sameTab) route(o.seat, o); } }, () => {}));
      for (const k in mine) nr.presence({ s: mine[k] }).catch(() => {});
    }).catch(() => {});
  }
  function watchDb() {
    if (!db || !code) return;
    try {
      unsubs.push(db.collection('matches/' + code + '/seats').onSnapshot((snap) => {
        snap.docs.forEach((d) => { const o = d.data(); if (o) route(o.seat, JSON.parse(JSON.stringify(o))); });
      }, () => {}));
    } catch (e) {}
  }
  function dbWrite(seat, obj) {
    if (!db || !code) return;
    if (dbBusy[seat]) { dbNext[seat] = obj; return; }
    dbBusy[seat] = true;
    let ref; try { ref = db.doc('matches/' + code + '/seats/s' + seat); } catch (e) { dbBusy[seat] = false; return; }
    ref.set(obj).catch(() => {}).then(() => { dbBusy[seat] = false; const n = dbNext[seat]; if (n) { dbNext[seat] = null; dbWrite(seat, n); } });
  }

  // ---- public surface
  function open(c, cb) {
    close(); code = c; onSeat = cb;
    if (bc) bc.postMessage({ k: 'hello', code });
    startMqtt().then(() => clients.forEach((cl) => { if (cl._up) cl.subscribe(ROOT + 'm/' + code + '/#', { qos: 1 }); }));
    joinNamed(); watchDb();
  }
  function publish(seat, obj) {
    if (!code) return;
    obj = JSON.parse(JSON.stringify(obj)); mine[seat] = obj;
    if (bc) bc.postMessage({ k: 'seat', code, seat, obj });
    const js = JSON.stringify(obj);
    clients.forEach((cl) => { if (cl._up) cl.publish(ROOT + 'm/' + code + '/s' + seat, js, { retain: true, qos: 1 }); });
    if (named) named.presence({ s: obj }).catch(() => {});
    dbWrite(seat, obj);
  }
  function close(clear) {
    // leaving for good: wipe our retained seat so the room does not linger on the relay
    if (clear && code) for (const k in mine) clients.forEach((cl) => { if (cl._up) cl.publish(ROOT + 'm/' + code + '/s' + k, '', { retain: true, qos: 1 }); });
    clients.forEach((cl) => { if (code && cl._up) cl.unsubscribe(ROOT + 'm/' + code + '/#'); });
    unsubs.forEach((u) => { try { u(); } catch (e) {} }); unsubs = [];
    if (named) { named.leave().catch(() => {}); named = null; }
    for (const k in mine) delete mine[k];
    code = null; onSeat = null;
  }
  function seek(msg) {            // msg = {code,id,t} or null to stop
    seekMsg = msg; clearInterval(seekTimer);
    if (room) room.presence({ seek: msg }).catch(() => {});
    if (!msg) return;
    startMqtt();
    const beat = () => {
      const m = Object.assign({}, seekMsg, { t: Date.now() });
      if (room) room.presence({ seek: m }).catch(() => {});
      if (bc) bc.postMessage({ k: 'seek', msg: m });
      clients.forEach((cl) => { if (cl._up) cl.publish(ROOT + 'lobby', JSON.stringify(m), { qos: 0 }); });
    };
    beat(); seekTimer = setInterval(beat, 1500);
  }
  function listen(cb) {
    const had = !!onLobby; onLobby = cb;
    if (cb) { startMqtt(); if (!had) clients.forEach((c) => { if (c._up) c.subscribe(ROOT + 'lobby'); }); }
    else if (had) clients.forEach((c) => { if (c._up) c.unsubscribe(ROOT + 'lobby'); });
  }
  return { open, publish, close, seek, listen, status: () => Object.assign({}, up), onStatus: (f) => { onStatus = f; stat(); }, inArtifact };
})();
