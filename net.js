/* 残り香 — transport. Every player publishes only their own absolute seat state;
   the game is rebuilt by interleaving both move lists. Idempotent, so we fan out
   over every channel that happens to work: public MQTT relays, same-browser
   BroadcastChannel, and (inside a Claude artifact) room presence + db. */
window.NKNet = (function () {
  'use strict';
  const ROOT = 'nokoriga/v1/';
  const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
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
    bc = new BroadcastChannel('nokoriga-v1'); up.bc = true;
    bc.onmessage = (e) => {
      const d = e.data || {};
      if (d.k === 'seat' && d.code === code) route(d.seat, d.obj);
      else if (d.k === 'hello' && d.code === code) { for (const k in mine) bc.postMessage({ k: 'seat', code, seat: +k, obj: mine[k] }); }
      else if (d.k === 'seek') lobby(d.msg);
    };
  } catch (e) { bc = null; }

  // ---- MQTT relays (the public road)
  const clients = [];
  let mqttLoading = null;
  function loadMqtt() {
    if (inArtifact) return Promise.resolve(false);   // sockets to other hosts are blocked there
    if (window.mqtt) return Promise.resolve(true);
    if (mqttLoading) return mqttLoading;
    mqttLoading = new Promise((res) => {
      const s = document.createElement('script');
      s.src = 'https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js';
      s.onload = () => res(!!window.mqtt); s.onerror = () => res(false);
      document.head.appendChild(s);
    });
    return mqttLoading;
  }
  function subAll(c) {
    if (code) c.subscribe(ROOT + 'm/' + code + '/#', { qos: 1 });
    c.subscribe(ROOT + 'lobby', { qos: 0 });
    for (const k in mine) c.publish(ROOT + 'm/' + code + '/s' + k, JSON.stringify(mine[k]), { retain: true, qos: 1 });
  }
  async function startMqtt() {
    if (clients.length || !(await loadMqtt())) return;
    BROKERS.forEach((url) => {
      let c;
      try { c = window.mqtt.connect(url, { clientId: 'nk_' + Math.random().toString(36).slice(2, 12), clean: true, reconnectPeriod: 4000, connectTimeout: 9000, keepalive: 30 }); }
      catch (e) { return; }
      c._up = false;
      c.on('connect', () => { if (!c._up) { c._up = true; up.mqtt++; stat(); } subAll(c); });
      c.on('close', () => { if (c._up) { c._up = false; up.mqtt--; stat(); } });
      c.on('error', () => {});
      c.on('message', (topic, payload) => {
        let d; try { d = JSON.parse(payload.toString()); } catch (e) { return; }
        if (!d || typeof d !== 'object') return;
        if (topic === ROOT + 'lobby') return lobby(d);
        const m = topic.match(/\/m\/([A-Za-z0-9]+)\/s([01])$/);
        if (m && m[1] === code) route(+m[2], d);
      });
      clients.push(c);
    });
  }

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
  function listen(cb) { onLobby = cb; if (cb) startMqtt(); }
  return { open, publish, close, seek, listen, status: () => Object.assign({}, up), onStatus: (f) => { onStatus = f; stat(); }, inArtifact };
})();
