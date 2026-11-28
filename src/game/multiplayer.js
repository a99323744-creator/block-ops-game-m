// BLOCK OPS LAN multiplayer client. Server remains authoritative for health, ammo and hit results.
export class MultiplayerClient {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.ws = null;
    this.connected = false;
    this.joined = false;
    this.selfId = null;
    this.selfTeam = 'blue';
    this.lastMove = 0;
    this.pingTimer = 0;
    this.rtt = 0;
    this.players = new Map();
    this.url = '';
  }
  connect({ host, port = 3001, name = 'Player', team = 'auto', loadout }) {
    this.disconnect(false);

    // Accept a hostname, ws(s):// URL, or http(s):// URL.
    // Secure game pages must use WSS or browsers will block the connection as mixed content.
    const rawHost = String(host || '127.0.0.1').trim();
    let endpoint;
    try {
      if (/^(wss?|https?):\/\//i.test(rawHost)) {
        const parsed = new URL(rawHost);
        if (parsed.protocol === 'https:') parsed.protocol = 'wss:';
        if (parsed.protocol === 'http:') parsed.protocol = 'ws:';
        if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') throw new Error('Unsupported server URL');
        endpoint = parsed;
      } else {
        const securePage = globalThis.location?.protocol === 'https:';
        const scheme = securePage ? 'wss:' : 'ws:';
        const cleanHost = rawHost.replace(/^\/+|\/+$/g, '');
        const portNumber = Number(port);
        const portPart = Number.isInteger(portNumber) && portNumber > 0 ? `:${portNumber}` : '';
        endpoint = new URL(`${scheme}//${cleanHost}${portPart}`);
      }
      endpoint.hash = '';
      this.url = endpoint.toString();
    } catch (e) {
      this.onEvent('error', { message: `Invalid server address: ${e.message}` });
      return;
    }

    let ws;
    try { ws = new WebSocket(this.url); } catch (e) { this.onEvent('error', { message: e.message }); return; }
    this.ws = ws;
    ws.addEventListener('open', () => {
      this.connected = true;
      let clientId = '';
      try {
        clientId = localStorage.getItem('blockops-client-id') || '';
        if (!clientId) {
          clientId = (globalThis.crypto?.randomUUID?.() || `client-${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48);
          localStorage.setItem('blockops-client-id', clientId);
        }
      } catch { clientId = `client-${Date.now()}-${Math.random().toString(36).slice(2)}`; }
      this.send('player:join', { name, clientId, teamPreference: team, loadout });
      this.onEvent('connecting', { url: this.url });
    });
    ws.addEventListener('message', (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (!msg || typeof msg.type !== 'string') return;
      const d = msg.data || {};
      if (msg.type === 'player:joined' && d.self) {
        this.joined = true; this.selfId = d.id; this.selfTeam = d.team;
      }
      if (msg.type === 'server:pong') this.rtt = Math.max(0, performance.now() - (d.ts || performance.now()));
      this.onEvent(msg.type, d);
    });
    ws.addEventListener('close', (ev) => {
      this.connected = false; this.joined = false;
      this.onEvent('closed', { code: ev.code, reason: ev.reason });
    });
    ws.addEventListener('error', () => this.onEvent('error', { message: 'WebSocket connection failed' }));
  }
  send(type, data = {}) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify({ type, data }));
    return true;
  }
  update(player, dt) {
    if (!this.joined || !this.connected) return;
    this.lastMove += dt; this.pingTimer += dt;
    if (this.lastMove >= 0.05) {
      this.lastMove = 0;
      const flags = (player.sprinting ? 1 : 0) | (player.crouch ? 2 : 0) | (!player.onGround ? 4 : 0) | (player.slide ? 8 : 0);
      this.send('player:move', { pos: [player.pos.x, player.pos.y, player.pos.z], yaw: player.yaw, pitch: player.pitch, flags });
    }
    if (this.pingTimer >= 2) {
      this.pingTimer = 0;
      const ts = performance.now();
      this.send('player:ping', { ts, rtt: this.rtt });
    }
  }
  shoot(weapon, origin, dir, wall = null) {
    return this.send('player:shoot', { weapon, origin, dir, wall });
  }
  reload() { return this.send('player:reload', {}); }
  switchWeapon(slot, weapon) { return this.send('player:switchWeapon', { slot, weapon }); }
  changeLoadout(loadout) { return this.send('player:changeLoadout', loadout); }
  collectPickup(index) { return this.send('player:collectPickup', { index }); }
  throwEquipment(kind, origin, velocity) { return this.send('player:throwEquipment', { kind, origin, velocity }); }
  leave() { this.send('player:leave', {}); this.disconnect(false); }
  disconnect(sendLeave = true) {
    if (sendLeave && this.joined) this.send('player:leave', {});
    const old = this.ws; this.ws = null;
    this.connected = false; this.joined = false; this.selfId = null; this.players.clear();
    if (old) { try { old.close(); } catch {} }
  }
}
