/* 残り香 — settings that differ per release. Everything here is optional.
   relays : MQTT-over-WebSocket brokers used for online play. Strings, or { url, username, password }.
            The defaults are free public test brokers: no account, no cost, but no uptime promise.
            For a real release, point this at a broker you control (free tiers exist) — no code change needed.
   names  : false hides free-text nicknames (players then see only the character and the rating). */
window.NK_CONFIG = Object.assign({
  relays: ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'],
  names: true
}, window.NK_CONFIG || {});
