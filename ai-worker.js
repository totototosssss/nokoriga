importScripts('engine.js');
self.onmessage = function (e) {
  const d = e.data;
  try {
    const s = self.NK.unpack(d.state);
    const r = self.NK.think(s, d.opt);
    self.postMessage({ id: d.id, m: r.m, v: r.v, depth: r.depth, nodes: r.nodes });
  } catch (err) {
    self.postMessage({ id: d.id, error: String(err) });
  }
};
