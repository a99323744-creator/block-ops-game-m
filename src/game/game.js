// BLOCK OPS: Voxel Warfare – main game module.
import './style.css';
import * as THREE from 'three';
import { audio } from './audio.js';
import { createMap, MAP_INFO } from './maps.js';
import { WEAPONS, buildWeaponModel, buildGrenadeModel } from './weapons.js';
import { Soldier, DIFFICULTY, randomWeaponKey } from './soldier.js';
import { FX } from './fx.js';
import { rayAABB } from './world.js';
import { MultiplayerClient } from './multiplayer.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const rand = (a, b) => a + Math.random() * (b - a);

const QUALITY = {
  low: { pr: 0.75, shadow: 0, range: 40, fogFar: 120, density: 0.4 },
  medium: { pr: 1, shadow: 1024, range: 38, fogFar: 165, density: 0.7 },
  high: { pr: 1.5, shadow: 2048, range: 48, fogFar: 185, density: 1 },
};
const MODE_NAMES = { tdm: 'TEAM DEATHMATCH', ffa: 'FREE FOR ALL', survival: 'SURVIVAL' };
const CALLSIGNS = ['Ghost', 'Viper', 'Reaper', 'Falcon', 'Cobra', 'Hunter', 'Raven', 'Maverick', 'Bishop', 'Nomad', 'Titan', 'Havoc', 'Rogue', 'Striker', 'Echo', 'Phantom', 'Wolf', 'Anvil'];

let started = false;
const settings = Object.assign(
  { sens: 1, fov: 75, master: 0.7, music: 0.35, quality: 'medium', fps: 0, diff: 'regular', mode: 'tdm', map: 'base', resolution: 'auto', performance: false, brightness: 100, uiScale: 100, effects: true, fireAimHold: false },
  (() => { try { return JSON.parse(localStorage.getItem('blockops-settings') || '{}'); } catch (e) { return {}; } })()
);
function saveSettings() { try { localStorage.setItem('blockops-settings', JSON.stringify(settings)); } catch (e) { /* ignore */ } }

// ============================================================
// Renderer / scenes
// ============================================================
let renderer, scene, camera, viewScene, viewCam, sun, hemi, sky, fx;
const G = {
  state: 'menu', time: 0, mode: 'tdm', world: null, soldiers: [], entities: [], pathBudget: 3, diff: DIFFICULTY.regular,
  score: { blue: 0, red: 0 }, wave: 0, noLock: false, grenades: [], pickups: [], matchTime: 0, ended: false,
  settingsFrom: 'main', scene: null, player: null,
};
const keys = {};
let mouseL = false, mouseR = false, mouseDX = 0, mouseDY = 0;
let mobileCrouchOnly = false;
let mobileSprintToggle = false;
let mobileCrouchToggle = false;
let mobileAimToggle = false;

// Synchronize mobile toggle state and its visual indicators after game-state changes.
function resetMobileToggleStates(options = {}) {
  const resetAim = options.aim !== false;
  const resetSprint = options.sprint !== false;
  const resetCrouch = options.crouch !== false;
  if (resetAim) { mobileAimToggle = false; mouseR = false; }
  if (resetSprint) { mobileSprintToggle = false; keys.ShiftLeft = false; keys.ShiftRight = false; }
  if (resetCrouch) {
    mobileCrouchToggle = false;
    mobileCrouchOnly = false;
    keys.KeyC = false;
    keys.ControlLeft = false;
    keys.ControlRight = false;
  }
  document.querySelectorAll('#mobile-controls [data-mobile]').forEach((button) => {
    const action = button.dataset.mobile;
    if ((action === 'aim' && resetAim) || (action === 'sprint' && resetSprint) || (action === 'crouch' && resetCrouch)) {
      button.classList.remove('pressed');
      button.setAttribute('aria-pressed', 'false');
    }
  });
}


function initRenderer() {
  const Renderer = globalThis.__TEST_RENDERER__ || THREE.WebGLRenderer;
  renderer = new Renderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.domElement.className = 'main';
  $('game').insertBefore(renderer.domElement, $('game').firstChild);
  renderer.autoClear = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  scene = new THREE.Scene();
  G.scene = scene;
  camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 520);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  scene.fog = new THREE.Fog(0xbfd0dc, 40, 170);

  hemi = new THREE.HemisphereLight(0xbcd4f0, 0x4a4a3a, 1.2);
  scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff1d6, 2.3);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 220;
  scene.add(sun); scene.add(sun.target);

  viewScene = new THREE.Scene();
  viewCam = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.01, 5);
  viewScene.add(new THREE.HemisphereLight(0xffffff, 0x667766, 1.8));
  const vl = new THREE.DirectionalLight(0xffffff, 2.2); vl.position.set(1, 2, 1.5); viewScene.add(vl);

  fx = new FX(scene);
  G.fx = fx;
  window.addEventListener('resize', resize);
  resize();
}

function resize() {
  const q = QUALITY[settings.quality];
  const perf = settings.performance ? 0.72 : 1;
  const scale = settings.resolution === 'auto' ? 1 : Number(settings.resolution.split('x')[0]) / Math.max(1, innerWidth);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pr) * perf);
  renderer.setSize(Math.max(320, Math.round(innerWidth * Math.min(1, scale))), Math.max(240, Math.round(innerHeight * Math.min(1, scale))), false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.filter = `brightness(${Math.max(50, Math.min(150, Number(settings.brightness) || 100)) / 100})`;
  document.documentElement.style.setProperty('--ui-scale', String(Math.max(75, Math.min(125, Number(settings.uiScale) || 100)) / 100));
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  viewCam.aspect = innerWidth / innerHeight; viewCam.updateProjectionMatrix();
}

function applyQuality() {
  const q = QUALITY[settings.quality];
  resize();
  sun.castShadow = q.shadow > 0;
  if (q.shadow > 0 && sun.shadow.mapSize.x !== q.shadow) {
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  const c = sun.shadow.camera;
  c.left = -q.range; c.right = q.range; c.top = q.range; c.bottom = -q.range; c.updateProjectionMatrix();
  scene.fog.far = q.fogFar;
  fx.setDensity(settings.effects === false ? 0 : (settings.performance ? Math.min(0.25, q.density) : q.density));
}

// ---------- Sky ----------
function buildSky(info) {
  if (sky) { scene.remove(sky); sky.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
  sky = new THREE.Group();
  const R = 450;
  const geo = new THREE.SphereGeometry(R, 24, 16);
  const top = new THREE.Color(info.skyTop), hor = new THREE.Color(info.skyHorizon), c = new THREE.Color();
  const pos = geo.attributes.position, cols = [];
  for (let i = 0; i < pos.count; i++) {
    const t = clamp(pos.getY(i) / R, 0, 1);
    c.copy(hor).lerp(top, Math.pow(t, 0.55));
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.renderOrder = -10;
  sky.add(dome);
  // sun
  const sd = new THREE.Vector3(...info.sunDir).normalize();
  const sunMesh = new THREE.Mesh(new THREE.BoxGeometry(36, 36, 4), new THREE.MeshBasicMaterial({ color: 0xfff6d0, fog: false }));
  sunMesh.position.copy(sd).multiplyScalar(400); sunMesh.lookAt(0, 0, 0); sunMesh.renderOrder = -9;
  sky.add(sunMesh);
  // clouds (instanced)
  const cg = new THREE.Group();
  const cloudCount = 90;
  const clouds = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.88, depthWrite: false }), cloudCount);
  const d = new THREE.Object3D();
  let n = 0;
  for (let k = 0; k < 16 && n < cloudCount; k++) {
    const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 230, cy = 95 + Math.random() * 60;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const parts = 4 + Math.floor(Math.random() * 3);
    for (let p = 0; p < parts && n < cloudCount; p++) {
      d.position.set(cx + p * 16 - parts * 8 + Math.random() * 8, cy + Math.random() * 4, cz + Math.random() * 14);
      d.scale.set(22 + Math.random() * 20, 5 + Math.random() * 3, 16 + Math.random() * 10);
      d.updateMatrix(); clouds.setMatrixAt(n++, d.matrix);
    }
  }
  for (; n < cloudCount; n++) { d.scale.set(0, 0, 0); d.updateMatrix(); clouds.setMatrixAt(n, d.matrix); }
  clouds.frustumCulled = false; clouds.renderOrder = -8;
  cg.add(clouds);
  sky.userData.clouds = cg;
  sky.add(cg);
  scene.add(sky);
}

function applyMapTheme(info) {
  scene.fog.color.setHex(info.fog);
  scene.fog.near = info.fogNear;
  sun.color.setHex(info.sunColor); sun.intensity = info.sunIntensity;
  hemi.color.setHex(info.hemiSky); hemi.groundColor.setHex(info.hemiGround); hemi.intensity = info.hemiIntensity * 1.25;
  G.sunDir = new THREE.Vector3(...info.sunDir).normalize();
  buildSky(info);
  applyQuality();
}

// ============================================================
// Viewmodels
// ============================================================
let vms = [], vmRoot, grenModel;
const DEFAULT_LOADOUT = { primary: 'ar', secondary: 'pistol' };
function readLoadout() { try { return { ...DEFAULT_LOADOUT, ...JSON.parse(localStorage.getItem('blockops-loadout') || '{}') }; } catch { return { ...DEFAULT_LOADOUT }; } }
let savedLoadout = readLoadout();
function activeWeaponIndices() { const a = WEAPONS.findIndex(w => w.id === savedLoadout.primary && w.slot === 'primary'); const b = WEAPONS.findIndex(w => w.id === savedLoadout.secondary && w.slot === 'secondary'); return [a >= 0 ? a : 0, b >= 0 ? b : WEAPONS.findIndex(w => w.id === 'pistol')]; }
function initViewmodels() {
  vmRoot = new THREE.Group();
  viewScene.add(vmRoot);
  vms = WEAPONS.map((d) => {
    const m = buildWeaponModel(d.id);
    m.group.rotation.order = 'YXZ';
    m.group.visible = false;
    vmRoot.add(m.group);
    return m;
  });
  grenModel = buildGrenadeModel();
  grenModel.rotation.order = 'YXZ';
  grenModel.visible = false;
  vmRoot.add(grenModel);
}

// ============================================================
// Player
// ============================================================
const P = {
  isPlayer: true, name: 'YOU', team: 'blue', pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0,
  onGround: true, crouch: false, crouchT: 0, alive: true, hp: 100, maxHp: 100, kills: 0, deaths: 0, score: 0,
  ws: [], activeIndices: activeWeaponIndices(), cur: 0, pendingWeapon: -1, drawK: 0, grenades: 3, fireCd: 0, reloading: false, reloadT: 0, shellPhase: '',
  aim: 0, sprintK: 0, sprinting: false, kick: 0, bloom: 0, recAccum: 0, bobT: 0, stepAcc: 0, lastHit: -99, spawnProt: 0,
  throwT: -1, cycleT: 99, fireBuffer: 0, flashT: 0, sway: { x: 0, y: 0 }, shake: 0, deadT: 0, respawnT: 0, shots: 0, hits: 0, headshots: 0,
  eye: 1.65, slide: false, slideT: 0, slideCooldown: 0, crouchInputPrev: false, slideDir: new THREE.Vector3(), speed2d: 0, snd: {}, lastHurtSnd: 0, landDip: 0, height: 1.8, reloadSnd: 0,
};
G.player = P;
let mp = null;
let onlineStarting = false;
const remotePlayers = new Map();
let onlineRoster = [];
let onlineScore = { blue: 0, red: 0 };
let onlineClock = 600;
let onlineMoveTimer = 0;
let loadoutReturnScreen = 'screen-main';

function serverWeaponId(def) {
  if (!def) return 'rifle';
  if (def.type === 'sniper' || def.modelType === 'sniper') return 'sniper';
  if (def.type === 'shotgun' || def.modelType === 'shotgun') return 'shotgun';
  if (def.type === 'smg' || def.modelType === 'smg') return 'smg';
  if (def.slot === 'secondary' || def.type === 'pistol' || def.modelType === 'pistol') return 'pistol';
  return 'rifle';
}
function serverLoadout() {
  const primary = WEAPONS[P.activeIndices[0]];
  const secondary = WEAPONS[P.activeIndices[1]];
  return {
    primary: serverWeaponId(primary),
    secondary: serverWeaponId(secondary),
    melee: 'knife',
    attachments: [],
    equipment: 'smoke'
  };
}
function onlineStatus(text, bad = false) {
  const el = $('mp-status');
  if (el) { el.textContent = text; el.style.color = bad ? '#ff7770' : '#9ee7b0'; }
}
function addOnlineButton() {
  const menu = document.querySelector('#screen-main .menu-list');
  if (menu && !document.querySelector('[data-act="multiplayer"]')) {
    const b = document.createElement('button');
    b.className = 'mbtn'; b.dataset.act = 'multiplayer'; b.innerHTML = '<i>◎</i> MULTIPLAYER';
    menu.insertBefore(b, menu.children[1] || null);
  }
}
function setupMultiplayerScreen() {
  if ($('screen-multiplayer')) return;
  const section = document.createElement('section');
  section.id = 'screen-multiplayer'; section.className = 'screen';
  section.innerHTML = `
    <div class="panel mp-panel">
      <h2>ONLINE MULTIPLAYER</h2>
      <p class="loadout-sub">Join a BLOCK OPS server over the internet or your local network. For Render, use the server hostname and port 443.</p>
      <label class="mp-label">PLAYER NAME<input id="mp-name" maxlength="16" value="Player" autocomplete="off"></label>
      <label class="mp-label">SERVER ADDRESS<input id="mp-host" maxlength="160" value="block-ops-server-1.onrender.com" autocomplete="off" placeholder="hostname or wss://hostname"></label>
      <label class="mp-label">PORT<input id="mp-port" type="number" min="1" max="65535" value="443"></label>
      <label class="mp-label">TEAM<select id="mp-team"><option value="auto">AUTO BALANCE</option><option value="blue">BLUE TEAM</option><option value="red">RED TEAM</option></select></label>
      <details class="mp-create">
        <summary>CREATE / HOST A SERVER</summary>
        <label class="mp-label">SERVER NAME<input id="mp-server-name" maxlength="48" value="BLOCK OPS LAN SERVER"></label>
        <label class="mp-label">SERVER PORT<input id="mp-server-port" type="number" min="1024" max="65535" value="3001"></label>
        <label class="mp-label">MAX PLAYERS<select id="mp-server-slots"><option>4</option><option selected>12</option><option>16</option><option>24</option><option>32</option></select></label>
        <label class="mp-label">SCORE LIMIT<input id="mp-server-score" type="number" min="1" max="1000" value="30"></label>
        <label class="mp-label">MATCH TIME (MINUTES)<input id="mp-server-time" type="number" min="1" max="120" value="10"></label>
        <button class="btn primary" data-act="create-server">START SERVER</button>
        <button class="btn ghost" data-act="stop-hosted-server">STOP HOSTED SERVER</button>
        <div id="host-server-status" class="mp-status">Local server manager not detected</div>
      </details>
      <div id="mp-status" class="mp-status">Not connected</div>
      <div id="mp-roster" class="mp-roster">No players connected</div>
      <div class="actions">
        <button class="btn ghost" data-act="back-main">BACK</button>
        <button class="btn ghost" data-act="multiplayer-disconnect">DISCONNECT</button>
        <button class="btn primary" data-act="multiplayer-connect">CONNECT ▶</button>
      </div>
    </div>`;
  $('screens').appendChild(section);
}
function clearRemotePlayers() {
  for (const s of remotePlayers.values()) {
    const i = G.soldiers.indexOf(s); if (i >= 0) G.soldiers.splice(i, 1);
    s.dispose();
  }
  remotePlayers.clear(); onlineRoster = [];
}
function makeRemotePlayer(data) {
  if (!data || data.id === mp?.selfId) return null;
  let s = remotePlayers.get(data.id);
  if (!s) {
    s = new Soldier(G, data.name || 'Player', data.team || 'red', 1000 + Number(data.id || 0));
    s.isRemote = true; s.serverId = data.id; s.kills = 0; s.deaths = 0;
    s.setWeapon(data.weapon || 'rifle');
    s.spawn(0, 0, 0, false); // initialise the soldier model, hitboxes and animation state
    s.ensureTag();
    s.alive = true; s.root.visible = true;
    remotePlayers.set(data.id, s); G.soldiers.push(s);
  }
  if (data.name) { s.name = data.name; if (s.tag) { s.tag.parent.remove(s.tag); s.tag = null; s.ensureTag(); } }
  if (data.team) s.team = data.team;
  if (data.weapon) s.setWeapon(data.weapon);
  if (Array.isArray(data.pos)) {
    s.netTarget = { x: data.pos[0], y: data.pos[1], z: data.pos[2], yaw: Number(data.yaw) || 0, pitch: Number(data.pitch) || 0 };
    if (!s.netInitialised) {
      s.pos.set(data.pos[0], data.pos[1], data.pos[2]); s.yaw = s.netTarget.yaw;
      s.root.position.copy(s.pos); s.root.rotation.y = s.yaw; s.netInitialised = true;
    }
  }
  if (data.alive === false) { s.alive = false; s.root.visible = false; }
  else if (data.alive === true) { s.alive = true; s.root.visible = true; }
  return s;
}
function updateRemotePlayers(dt) {
  for (const s of remotePlayers.values()) {
    if (!s.netTarget || !s.alive) continue;
    const k = Math.min(1, dt * 13);
    s.pos.x += (s.netTarget.x - s.pos.x) * k;
    s.pos.y += (s.netTarget.y - s.pos.y) * k;
    s.pos.z += (s.netTarget.z - s.pos.z) * k;
    let dy = s.netTarget.yaw - s.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    s.yaw += dy * k;
    s.root.position.copy(s.pos); s.root.rotation.y = s.yaw;
  }
}
function updateOnlineRoster(players = onlineRoster) {
  onlineRoster = Array.isArray(players) ? players : onlineRoster;
  const el = $('mp-roster');
  if (el) {
    el.innerHTML = onlineRoster.length ? onlineRoster.map(p => `<div><b>${String(p.name || 'Player').replace(/[<>&"]/g, '')}</b><span>${String(p.team || '').toUpperCase()} · ${p.ping || 0} ms</span></div>`).join('') : 'No players connected';
  }
  if ($('mp-status') && mp?.joined) onlineStatus(`CONNECTED · ${onlineRoster.length} PLAYER(S) · ${mp.rtt || 0} ms`);
}
function applyOnlineState(d) {
  if (typeof d.health === 'number') P.hp = d.health;
  if (typeof d.alive === 'boolean') P.alive = d.alive;
  if (d.equipment && Number.isFinite(d.equipment.count)) P.grenades = d.equipment.count;
  if (typeof d.mag === 'number') curState().ammo = d.mag;
  if (typeof d.reserve === 'number') curState().reserve = d.reserve;
  if (d.weapon) {
    const ix = P.activeIndices.findIndex(i => serverWeaponId(WEAPONS[i]) === d.weapon);
    if (ix >= 0) { P.cur = ix; P.pendingWeapon = -1; }
  }
  if (d.ammo) {
    for (let i = 0; i < P.activeIndices.length; i++) {
      const slot = i === 0 ? d.ammo.primary : d.ammo.secondary;
      if (slot) { const st = P.ws[P.activeIndices[i]]; st.ammo = slot.mag; st.reserve = slot.reserve; }
    }
  }
}
function startOnlineMatch() {
  G.multiplayer = true;
  onlineStarting = true;
  settings.mode = 'tdm'; settings.map = 'base';
  startMatch();
  onlineStarting = false;
  P.team = mp.selfTeam;
  $('mode-label').textContent = 'LAN TEAM DEATHMATCH';
  $('objective').textContent = 'TEAM DEATHMATCH · LAN SERVER';
  onlineStatus(`JOINED AS ${mp.selfTeam.toUpperCase()} · ${mp.url}`);
}
function handleMultiplayerEvent(type, d) {
  if (type === 'connecting') { onlineStatus(`CONNECTING TO ${d.url}...`); return; }
  if (type === 'error' || type === 'server:error') { onlineStatus(d.message || 'Connection error', true); return; }
  if (type === 'server:welcome') { onlineStatus(`SERVER FOUND · ${d.serverName || 'BLOCK OPS SERVER'}`); return; }
  if (type === 'closed') {
    if (G.state === 'playing') pauseGame();
    onlineStatus(`DISCONNECTED (${d.code || 'connection closed'})`, true);
    G.multiplayer = false; clearRemotePlayers(); return;
  }
  if (type === 'player:joined' && d.self) {
    P.team = d.team; startOnlineMatch();
    if (d.player) makeRemotePlayer(d.player);
  } else if (type === 'player:joined' && d.player) {
    makeRemotePlayer(d.player);
  } else if (type === 'player:left') {
    const s = remotePlayers.get(d.id);
    if (s) { const i = G.soldiers.indexOf(s); if (i >= 0) G.soldiers.splice(i, 1); s.dispose(); remotePlayers.delete(d.id); }
  } else if (type === 'player:list') {
    updateOnlineRoster(d.players || []);
    for (const p of d.players || []) if (p.id !== mp.selfId) makeRemotePlayer(p);
    const live = new Set((d.players || []).map(p => p.id));
    for (const [id, s] of remotePlayers) if (!live.has(id)) { const i = G.soldiers.indexOf(s); if (i >= 0) G.soldiers.splice(i, 1); s.dispose(); remotePlayers.delete(id); }
  } else if (type === 'player:moved') {
    for (const row of d.p || []) {
      const [id, x, y, z, yaw, pitch, flags] = row;
      if (id === mp.selfId) continue;
      const s = remotePlayers.get(id) || makeRemotePlayer({ id, team: 'red', name: `Player ${id}`, pos: [x,y,z], yaw });
      if (s) {
        s.netTarget = { x, y, z, yaw, pitch };
        s.crouchT = (flags & 2) ? 1 : 0;
        s.m.body.scale.y = 1 - 0.28 * s.crouchT;
      }
    }
  } else if (type === 'player:state') {
    applyOnlineState(d);
  } else if (type === 'player:corrected') {
    if (Array.isArray(d.pos)) P.pos.set(d.pos[0], d.pos[1], d.pos[2]);
  } else if (type === 'game:respawn') {
    if (d.id === mp.selfId) {
      if (Array.isArray(d.pos)) P.pos.set(d.pos[0], d.pos[1], d.pos[2]);
      P.yaw = d.yaw || 0; P.pitch = 0; P.hp = d.health || 100; P.alive = true; P.respawnT = 0; P.deadT = 0;
      P.vel.set(0,0,0); P.spawnProt = (d.protectedMs || 0) / 1000;
      P.slide = false; P.crouch = false; P.crouchT = 0; P.reloading = false; P.aim = 0;
      resetMobileToggleStates();
      P.activeIndices = activeWeaponIndices(); P.cur = 0; P.pendingWeapon = -1;
      $('vignette').style.opacity = '0';
      $('deathscreen').classList.remove('on'); hideScreens(); $('hud').classList.remove('hidden');
      if (G.state !== 'playing') { G.state = 'playing'; requestLock(); }
    } else {
      const s = remotePlayers.get(d.id) || makeRemotePlayer({ id: d.id, name: `Player ${d.id}`, team: d.team });
      if (s) { s.team = d.team || s.team; s.alive = true; s.root.visible = true; if (Array.isArray(d.pos)) { s.pos.set(...d.pos); s.netTarget = { x:d.pos[0], y:d.pos[1], z:d.pos[2], yaw:d.yaw||0, pitch:0 }; } }
    }
  } else if (type === 'game:state') {
    if (Array.isArray(d.pickups)) {
      for (const item of d.pickups) {
        const pickup = G.pickups[item.index];
        if (pickup) { pickup.active = !!item.active; pickup.pending = false; pickup.mesh.visible = pickup.active; }
      }
    }
    onlineScore = d.scores || onlineScore; onlineClock = d.timeLeft || onlineClock;
    G.score = { blue: onlineScore.blue || 0, red: onlineScore.red || 0 };
    G.matchTime = onlineClock;
    for (const row of d.stats || []) {
      const [id, kills, deaths, ping, alive] = row;
      const rosterEntry = onlineRoster.find(p => p.id === id);
      if (rosterEntry) rosterEntry.ping = ping;
      if ($('scoreboard')?.classList.contains('on')) updateScoreboard();
      if (id === mp.selfId) { P.kills = kills; P.deaths = deaths; }
      else { const s = remotePlayers.get(id); if (s) { s.kills = kills; s.deaths = deaths; s.alive = !!alive; s.root.visible = !!alive; } }
    }
  } else if (type === 'game:scoreUpdate') {
    onlineScore = d.scores || onlineScore; G.score = { blue: onlineScore.blue || 0, red: onlineScore.red || 0 };
  } else if (type === 'game:kill') {
    if (d.victimId === mp.selfId) {
      P.alive = false; P.deaths++; P.respawnT = Math.max(0, Number(d.respawnMs ?? 3000) / 1000); P.vel.set(0,0,0); mouseL = false;
      resetMobileToggleStates();
      P.slide = false; P.crouch = false; P.crouchT = 0;
      $('ds-by').textContent = d.killerName ? `ELIMINATED BY ${d.killerName}` : 'YOU WERE ELIMINATED';
      $('deathscreen').classList.add('on');
    } else if (d.killerId === mp.selfId) { P.kills++; P.score += 100; hitMarker('kill'); }
    const victim = remotePlayers.get(d.victimId);
    if (victim) { victim.alive = false; victim.root.visible = false; victim.deaths++; }
    if (d.killerId && remotePlayers.has(d.killerId)) remotePlayers.get(d.killerId).kills++;
    addKillFeed({ name: d.killerName || 'WORLD', team: d.killerTeam, isPlayer: d.killerId === mp.selfId }, { name: d.victimName || 'Player', team: d.victimTeam, isPlayer: d.victimId === mp.selfId }, d.weapon, d.headshot);
  } else if (type === 'player:hitConfirm') {
    P.hits++; if (d.headshot) P.headshots++; hitMarker(d.killed ? 'kill' : d.headshot ? 'head' : 'hit');
  } else if (type === 'player:weaponChanged') {
    if (d.id === mp.selfId) applyOnlineState(d);
    else { const s = remotePlayers.get(d.id); if (s) s.setWeapon(d.weapon); }
  } else if (type === 'player:reloaded') {
    if (d.id === mp.selfId) { const st = curState(); st.ammo = d.mag; st.reserve = d.reserve; }
  } else if (type === 'player:damaged') {
    if (typeof d.health === 'number') P.hp = d.health;
  } else if (type === 'game:explosion' && d.kind === 'smoke' && Array.isArray(d.pos)) {
    const [x, y, z] = d.pos;
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 1.2;
      fx.emit(x + Math.cos(a) * r, y + Math.random() * 0.8, z + Math.sin(a) * r,
        Math.cos(a) * 0.7, 0.7 + Math.random() * 0.8, Math.sin(a) * 0.7,
        0.28, 0.55, 2.8, 0x9a9a9a, 0x555555, 24, 2.6, false);
    }
  } else if (type === 'game:pickup') {
    const pickup = G.pickups[d.index];
    if (pickup) {
      pickup.active = !!d.active;
      pickup.pending = false;
      pickup.mesh.visible = pickup.active;
      if (d.playerId === mp.selfId) {
        notify(d.kind === 'health' ? '+50 HEALTH' : 'AMMO RESUPPLIED', d.kind === 'health' ? 'good' : 'gold');
        audio.play('pickup');
      }
    }
  } else if (type === 'game:ended') {
    if (G.state === 'playing') { G.state = 'ended'; try { document.exitPointerLock(); } catch {} showScreen('screen-end'); $('end-title').textContent = d.winner?.name === mp.selfTeam.toUpperCase() ? 'VICTORY' : 'MATCH ENDED'; $('end-sub').textContent = 'LAN TEAM DEATHMATCH'; }
  }
}


function resetPlayerLoadout() {
  P.activeIndices = activeWeaponIndices();
  P.ws = WEAPONS.map((d) => ({ ammo: d.mag, reserve: d.reserve }));
  P.cur = 0; P.pendingWeapon = -1; P.drawK = 0; P.grenades = 3; P.reloading = false; P.throwT = -1;
  P.fireCd = 0.4; P.aim = 0; P.kick = 0; P.bloom = 0; P.cycleT = 99;
}

function spawnPlayer() {
  const sp = pickSpawn(P);
  P.pos.set(sp[0], 0, sp[1]);
  P.vel.set(0, 0, 0);
  P.yaw = Math.atan2(sp[0], sp[1]); // face map centre
  P.pitch = 0; P.hp = P.maxHp; P.alive = true; P.slide = false; P.slideCooldown = 0; P.crouchInputPrev = false; P.crouch = false; P.crouchT = 0; P.height = 1.8;
  P.spawnProt = 3; P.lastHit = -99; P.deadT = 0; P.recAccum = 0;
  resetMobileToggleStates();
  resetPlayerLoadout();
  $('deathscreen').classList.remove('on');
  audio.play('draw');
}

// ============================================================
// Entities, spawning, hostility
// ============================================================
G.isHostile = (a, b) => a.team !== b.team;
G.chestY = (e) => (e.isPlayer ? e.pos.y + lerp(1.2, 0.75, e.crouchT) : e.chestY());

function pickSpawn(ent) {
  const sp = G.world.spawns;
  let list;
  if (G.mode === 'tdm') list = sp[ent.team === 'blue' ? 'blue' : 'red'];
  else list = [...sp.any, ...sp.blue, ...sp.red];
  let best = list[0], bs = -1;
  const ents = [P, ...G.soldiers];
  for (const p of list) {
    let md = 1e9;
    for (const e of ents) {
      if (e === ent || !e.alive || !G.isHostile(ent, e)) continue;
      md = Math.min(md, Math.hypot(e.pos.x - p[0], e.pos.z - p[1]));
    }
    if (G.mode === 'survival' && !ent.isPlayer && md < 28) md *= 0.2;
    const s = md + Math.random() * 10;
    if (s > bs) { bs = s; best = p; }
  }
  return [best[0] + rand(-1.2, 1.2), best[1] + rand(-1.2, 1.2)];
}

function createBot(name, team, idx) {
  const s = new Soldier(G, name, team, idx);
  s.setWeapon(randomWeaponKey(G.mode, idx));
  G.soldiers.push(s);
  if (team === 'blue' && G.mode === 'tdm') s.ensureTag();
  return s;
}

function respawnBot(s, hunt = false) {
  const sp = pickSpawn(s);
  s.setWeapon(G.mode === 'survival' ? waveWeapon() : randomWeaponKey(G.mode, s.idx));
  s.spawn(sp[0], sp[1], Math.atan2(sp[0], sp[1]), hunt);
  s.spawnProt = G.mode === 'survival' ? 0.3 : 1.8;
}

function clearSoldiers() {
  for (const s of G.soldiers) s.dispose();
  G.soldiers = [];
  G.entities.length = 0;
}

function waveWeapon() {
  const w = G.wave, r = Math.random();
  if (w >= 5 && r < 0.12) return 'sniper';
  if (w >= 3 && r < 0.35) return 'shotgun';
  if (r < 0.65) return 'rifle';
  return 'smg';
}

// ============================================================
// Match flow
// ============================================================
function disposeWorld() {
  if (G.world) { G.world.dispose(); G.world = null; }
  for (const p of G.pickups) scene.remove(p.mesh);
  G.pickups = [];
}

function loadMap(id) {
  disposeWorld();
  G.world = createMap(id, scene);
  G.mapInfo = MAP_INFO[id];
  G.mapId = id;
  applyMapTheme(G.mapInfo);
  createPickups();
}

function createPickups() {
  const mk = (c, w, h, d, x, y, z, parent) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c }));
    m.position.set(x, y, z); parent.add(m); return m;
  };
  for (const p of G.world.pickups) {
    const g = new THREE.Group();
    if (p.type === 'ammo') {
      mk(0x4a5a2a, 0.8, 0.5, 0.55, 0, 0, 0, g); mk(0xffc030, 0.82, 0.1, 0.57, 0, 0.05, 0, g);
      for (let i = 0; i < 3; i++) mk(0xc89a30, 0.1, 0.22, 0.1, -0.2 + i * 0.2, 0.33, 0, g);
    } else {
      mk(0xf2f2f2, 0.65, 0.5, 0.65, 0, 0, 0, g); mk(0xd02020, 0.5, 0.04, 0.16, 0, 0.26, 0, g); mk(0xd02020, 0.16, 0.04, 0.5, 0, 0.26, 0, g);
    }
    g.position.set(p.x, 0.6, p.z);
    scene.add(g);
    // glow beacon
    const b = mk(p.type === 'ammo' ? 0xffd040 : 0x60ff80, 0.08, 1.4, 0.08, 0, 0.9, 0, g);
    b.material = new THREE.MeshBasicMaterial({ color: p.type === 'ammo' ? 0xffd040 : 0x60ff80, transparent: true, opacity: 0.45 });
    G.pickups.push({ type: p.type, x: p.x, z: p.z, mesh: g, active: true, respawn: 0 });
  }
}

function clearMatchObjects() {
  clearSoldiers();
  for (const g of G.grenades) scene.remove(g.mesh);
  G.grenades = [];
  fx.clear();
}

function startMatch() {
  clearMatchObjects();
  if (!G.world || G.mapId !== settings.map) loadMap(settings.map);
  G.mode = settings.mode;
  G.baseDiff = DIFFICULTY[settings.diff];
  G.diff = { ...G.baseDiff };
  G.score = { blue: 0, red: 0 };
  G.wave = 0; G.waveState = 'intro'; G.waveT = 4; G.toSpawn = 0; G.spawnT = 0; G.waveKills = 0; G.gameOverT = -1;
  G.ended = false; G.matchElapsed = 0;
  G.matchTime = G.mode === 'tdm' ? 600 : G.mode === 'ffa' ? 480 : 0;
  P.kills = 0; P.deaths = 0; P.score = 0; P.shots = 0; P.hits = 0; P.headshots = 0;
  P.team = mp?.joined ? mp.selfTeam : (G.mode === 'ffa' ? 'ffa-0' : 'blue');
  for (const p of G.pickups) { p.active = true; p.mesh.visible = true; }
  const names = [...CALLSIGNS].sort(() => Math.random() - 0.5);
  if (!onlineStarting) {
    if (G.mode === 'tdm') {
      for (let i = 0; i < 5; i++) createBot(names.pop(), 'blue', i);
      for (let i = 0; i < 6; i++) createBot(names.pop(), 'red', i + 5);
    } else if (G.mode === 'ffa') {
      for (let i = 0; i < 7; i++) createBot(names.pop(), 'ffa-' + (i + 1), i);
    }
  }
  G.entities = [P, ...G.soldiers];
  spawnPlayer();
  for (const s of G.soldiers) respawnBot(s);
  P.alive = true;
  G.entities = [P, ...G.soldiers];
  // hide corpses of respawns
  for (const s of G.soldiers) s.spawnProt = 2.5;

  buildWeaponSlots();
  hideScreens();
  $('hud').classList.remove('hidden');
  $('scoreboard').classList.remove('on');
  $('mode-label').textContent = MODE_NAMES[G.mode];
  const tl = $('tb-left-label'), tr = $('tb-right-label');
  if (G.mode === 'tdm') { tl.textContent = 'ALLIES'; tr.textContent = 'ENEMY'; }
  else if (G.mode === 'ffa') { tl.textContent = 'YOU'; tr.textContent = 'LEADER'; }
  else { tl.textContent = 'WAVE'; tr.textContent = 'HOSTILES'; }
  $('killfeed').innerHTML = ''; $('notify').innerHTML = ''; $('dmg-ind').innerHTML = '';
  G.state = 'playing';
  G.lastFrameKeys = 0;
  requestLock();
  audio.init(); audio.play('start'); audio.startMusic('game');
  showCenter(G.mode === 'survival' ? 'SURVIVE' : MODE_NAMES[G.mode]);
  $('objective').textContent = mp?.joined ? 'TEAM DEATHMATCH · LAN SERVER' : G.mode === 'tdm' ? 'FIRST TO 30 KILLS' : G.mode === 'ffa' ? 'FIRST TO 15 KILLS' : 'HOLD THE LINE';
  setTimeout(() => { if (G.state === 'playing') $('objective').textContent = ''; }, 5000);
}

function endMatch(result) {
  if (G.ended) return;
  G.ended = true;
  G.state = 'ended';
  mouseL = mouseR = false;
  try { document.exitPointerLock(); } catch (e) { /* ignore */ }
  $('scoreboard').classList.remove('on');
  const win = result === 'win';
  const title = $('end-title');
  title.textContent = G.mode === 'survival' ? 'MISSION OVER' : win ? 'VICTORY' : result === 'draw' ? 'DRAW' : 'DEFEAT';
  title.className = win ? 'win' : 'lose';
  $('end-sub').textContent = `${MODE_NAMES[G.mode]} • ${G.mapInfo.name.toUpperCase()} • ${DIFFICULTY[settings.diff].name.toUpperCase()}`;
  const acc = P.shots ? Math.round((P.hits / P.shots) * 100) : 0;
  const stats = [
    ['KILLS', P.kills], ['DEATHS', P.deaths], ['K/D', (P.kills / Math.max(1, P.deaths)).toFixed(2)],
    ['ACCURACY', acc + '%'], ['HEADSHOTS', P.headshots], [G.mode === 'survival' ? 'WAVE REACHED' : 'SCORE', G.mode === 'survival' ? G.wave : P.score],
  ];
  $('end-stats').innerHTML = stats.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('');
  showScreen('screen-end');
  audio.play(win ? 'win' : 'lose');
}

function checkWin() {
  if (G.ended || G.mode === 'survival') return;
  if (G.mode === 'tdm') {
    if (G.score.blue >= 30) endMatch('win');
    else if (G.score.red >= 30) endMatch('lose');
  } else if (G.mode === 'ffa') {
    if (P.kills >= 15) endMatch('win');
    else if (G.soldiers.some((s) => s.kills >= 15)) endMatch('lose');
  }
}

function timeUp() {
  if (G.mode === 'tdm') endMatch(G.score.blue > G.score.red ? 'win' : G.score.blue < G.score.red ? 'lose' : 'draw');
  else if (G.mode === 'ffa') {
    const top = Math.max(...G.soldiers.map((s) => s.kills));
    endMatch(P.kills >= top ? 'win' : 'lose');
  }
}

// ---------- Survival waves ----------
function activeEnemies() { let n = 0; for (const s of G.soldiers) if (s.alive) n++; return n; }
function startWave() {
  G.wave++;
  const w = G.wave, b = G.baseDiff;
  G.diff = {
    ...b,
    dmg: b.dmg * (1 + 0.06 * (w - 1)),
    spread: b.spread * Math.max(0.5, 1 - 0.04 * (w - 1)),
    react: Math.max(0.15, b.react * (1 - 0.04 * (w - 1))),
    turn: b.turn * (1 + 0.03 * (w - 1)),
    speed: b.speed * Math.min(1.25, 1 + 0.02 * (w - 1)),
    view: b.view + Math.min(25, w * 2),
  };
  G.toSpawn = 5 + w * 2;
  G.maxActive = Math.min(6 + w, 14);
  G.waveState = 'active'; G.spawnT = 0; G.waveKills = 0;
  showCenter('WAVE ' + w);
  notify(`WAVE ${w} – ${G.toSpawn} HOSTILES`, 'gold');
  audio.play('wave');
}
function updateSurvival(dt) {
  if (G.waveState === 'intro') {
    G.waveT -= dt;
    if (G.waveT <= 0) startWave();
  } else if (G.waveState === 'active') {
    G.spawnT -= dt;
    const act = activeEnemies();
    if (G.toSpawn > 0 && act < G.maxActive && G.spawnT <= 0) {
      let s = G.soldiers.find((x) => !x.alive && x.deathT > 6.6);
      if (!s && G.soldiers.length < 34) s = createBot('Hostile ' + (G.soldiers.length + 1), 'red', G.soldiers.length);
      if (s) { respawnBot(s, true); G.toSpawn--; G.spawnT = rand(0.8, 1.6); }
    }
    if (G.toSpawn <= 0 && act === 0) {
      G.waveState = 'intro'; G.waveT = 8;
      showCenter('WAVE CLEARED');
      const bonus = 250 + G.wave * 50;
      P.score += bonus;
      notify(`WAVE CLEARED +${bonus}`, 'good');
      P.hp = Math.min(P.maxHp, P.hp + 50);
      P.ws.forEach((st, i) => { st.reserve = Math.min(WEAPONS[i].reserve * 2, st.reserve + Math.ceil(WEAPONS[i].reserve * 0.5)); });
      P.grenades = Math.min(5, P.grenades + 2);
      audio.play('pickup');
    }
  }
}

// ============================================================
// Combat
// ============================================================
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
G.muzzleWorld = new THREE.Vector3();

G.play3D = (name, pos, vol = 1) => {
  const dx = pos.x - camera.position.x, dz = pos.z - camera.position.z;
  const dist = Math.hypot(dx, dz, pos.y - camera.position.y);
  const v = vol * Math.pow(clamp(1 - dist / 100, 0, 1), 1.4);
  if (v < 0.02) return;
  const pan = clamp((dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / Math.max(dist, 1), -1, 1) * 0.85;
  audio.play(name, v, pan);
};

G.alert = (pos, radius, source) => {
  for (const s of G.soldiers) {
    if (!s.alive || s === source || !G.isHostile(s, source)) continue;
    if (s.state !== 'patrol' && s.state !== 'search') continue;
    if (s.target && s.visible) continue;
    const d = Math.hypot(s.pos.x - pos.x, s.pos.z - pos.z);
    if (d < radius) { s.lastKnown = { x: pos.x + rand(-4, 4), z: pos.z + rand(-4, 4) }; s.state = 'search'; s.searchT = 0; s.path = null; }
  }
};

let lastImpactSnd = 0;
G.hitscan = (ox, oy, oz, dx, dy, dz, shooter, dmg, range, wdef, tracer, wname) => {
  const w = G.world;
  let best = range, kind = 0, ent = null, head = false, nx = 0, ny = 1, nz = 0, col = 0x888888;
  const wh = w.raycast(ox, oy, oz, dx, dy, dz, range);
  if (wh) { best = wh.t; kind = 1; nx = wh.nx; ny = wh.ny; nz = wh.nz; col = wh.box ? wh.box.color : w.groundColor; }
  const idx = 1 / (dx || 1e-9), idy = 1 / (dy || 1e-9), idz = 1 / (dz || 1e-9);
  const sol = G.soldiers;
  for (let i = 0; i < sol.length; i++) {
    const s = sol[i];
    if (!s.alive || s === shooter || !G.isHostile(shooter, s)) continue;
    const hb = s.headBox(), bb = s.bodyBox();
    const th = rayAABB(ox, oy, oz, idx, idy, idz, hb[0], hb[1], hb[2], hb[3], hb[4], hb[5], null);
    const tb = rayAABB(ox, oy, oz, idx, idy, idz, bb[0], bb[1], bb[2], bb[3], bb[4], bb[5], null);
    if (th >= 0 && th < best && (tb < 0 || th <= tb)) { best = th; kind = 2; ent = s; head = true; }
    else if (tb >= 0 && tb < best) { best = tb; kind = 2; ent = s; head = false; }
  }
  if (shooter !== P && P.alive && G.isHostile(shooter, P)) {
    const h = P.height;
    const t = rayAABB(ox, oy, oz, idx, idy, idz, P.pos.x - 0.33, P.pos.y, P.pos.z - 0.33, P.pos.x + 0.33, P.pos.y + h, P.pos.z + 0.33, null);
    if (t >= 0 && t < best) { best = t; kind = 3; ent = P; }
  }
  const hx = ox + dx * best, hy = oy + dy * best, hz = oz + dz * best;
  if (tracer) {
    const from = shooter === P ? G.muzzleWorld : _v1.set(ox, oy, oz);
    if (kind || shooter === P) fx.tracer(from, _v2.set(hx, hy, hz), shooter === P ? 0xffeaa0 : 0xffb070);
  }
  if (wdef) {
    const [a, b, m] = wdef.falloff;
    if (best > a) dmg *= 1 - (1 - m) * Math.min(1, (best - a) / (b - a));
  }
  wname = wname || (shooter.w && shooter.w.name) || 'Weapon';
  if (kind === 1) {
    const dcam = Math.hypot(hx - camera.position.x, hz - camera.position.z);
    if (dcam < 70) {
      _v3.set(hx, hy, hz);
      fx.impact(_v3, _v1.set(nx, ny, nz), col);
      fx.decal(_v3, _v1);
      if (dcam < 40 && G.time - lastImpactSnd > 0.04) { lastImpactSnd = G.time; G.play3D('impact', _v3, 0.5); }
    }
  } else if (kind === 2) {
    if (head) dmg *= wdef ? wdef.headMul : 1.8;
    _v3.set(hx, hy, hz);
    damageSoldier(ent, dmg, shooter, head, _v3, wname);
  } else if (kind === 3) {
    damagePlayer(dmg, shooter, shooter.pos, wname);
  }
  return { kind, head, dist: best };
};

function damageSoldier(s, dmg, attacker, head, point, wname) {
  if (!s.alive || s.spawnProt > 0) return;
  s.takeHit(dmg, attacker, head);
  _v1.set(s.pos.x - attacker.pos.x, 0, s.pos.z - attacker.pos.z).normalize();
  fx.blood(point, _v1, head ? 10 : 6);
  const killed = s.hp <= 0;
  if (attacker === P) {
    hitMarker(killed ? 'kill' : head ? 'head' : 'hit');
    audio.play(killed ? 'kill' : head ? 'headshot' : 'hit', 0.8);
    if (head) P.headshots += killed ? 1 : 0;
  }
  if (killed) killSoldier(s, attacker, head, wname);
}

function killSoldier(s, attacker, head, wname) {
  s.die(); s.respawnT = 5;
  G.play3D('death', s.pos, 0.6);
  fx.blood(_v1.set(s.pos.x, s.pos.y + 1.2, s.pos.z), _v2.set(0, 0, 0), 16);
  if (attacker && attacker !== s) {
    attacker.kills++;
    if (G.mode === 'tdm') G.score[attacker.team] = (G.score[attacker.team] || 0) + 1;
    if (attacker === P) {
      const pts = head ? 150 : 100;
      P.score += pts;
      notify(`ENEMY ELIMINATED  +${pts}`, 'gold');
      if (head) notify('HEADSHOT!', 'head');
    }
  }
  addKillFeed(attacker, s, wname, head);
  if (G.mode === 'survival') G.waveKills++;
  checkWin();
}

function damagePlayer(dmg, attacker, src, wname) {
  if (!P.alive || P.spawnProt > 0 || G.state !== 'playing') return;
  P.hp -= dmg;
  P.lastHit = G.time;
  $('vignette').style.opacity = '0.9';
  P.shake = Math.min(1, P.shake + dmg / 60);
  if (attacker && attacker !== P) addDamageIndicator(src);
  if (G.time - P.lastHurtSnd > 0.3) { P.lastHurtSnd = G.time; audio.play('hurt', 0.8); }
  if (P.hp <= 0) { P.hp = 0; playerDie(attacker, wname); }
}

function playerDie(attacker, wname) {
  P.alive = false; P.deaths++; P.deadT = 0; P.respawnT = 3.5;
  mouseL = false;
  resetMobileToggleStates();
  P.slide = false; P.crouch = false; P.crouchT = 0;
  P.reloading = false; P.aim = 0;
  audio.play('death');
  addKillFeed(attacker && attacker !== P ? attacker : null, P, wname, false);
  $('ds-by').textContent = attacker && attacker !== P ? `KILLED BY ${attacker.name.toUpperCase()}` : 'YOU DIED';
  $('deathscreen').classList.add('on');
  $('scope').classList.remove('on');
  if (G.mode === 'survival') G.gameOverT = 3;
  if (attacker && attacker !== P) {
    if (G.mode === 'tdm') G.score[attacker.team]++;
    attacker.kills++;
  }
  checkWin();
}

// ---------- Grenades ----------
const grenGeo = new THREE.BoxGeometry(0.2, 0.26, 0.2);
const grenMat = new THREE.MeshLambertMaterial({ color: 0x3a5a2a });
G.spawnGrenade = (owner, x, y, z, vx, vy, vz) => {
  const mesh = new THREE.Mesh(grenGeo, grenMat);
  mesh.castShadow = false;
  scene.add(mesh);
  G.grenades.push({ mesh, pos: new THREE.Vector3(x, y - 0.1, z), vel: new THREE.Vector3(vx, vy, vz), fuse: 2.6, owner, info: {} });
};
function updateGrenades(dt) {
  const w = G.world;
  for (let i = G.grenades.length - 1; i >= 0; i--) {
    const g = G.grenades[i];
    g.fuse -= dt;
    g.vel.y -= 20 * dt;
    w.moveBody(g.pos, g.vel.x * dt, g.vel.y * dt, g.vel.z * dt, 0.1, 0.2, 0, g.info);
    const sp = g.vel.length();
    if (g.info.hitX) { g.vel.x *= -0.45; if (sp > 3) G.play3D('bounce', g.pos, 0.8); }
    if (g.info.hitZ) { g.vel.z *= -0.45; if (sp > 3) G.play3D('bounce', g.pos, 0.8); }
    if (g.info.hitY === 'down') {
      if (g.vel.y < -2.5 && sp > 3) G.play3D('bounce', g.pos, 0.8);
      g.vel.y = Math.abs(g.vel.y) < 2.5 ? 0 : -g.vel.y * 0.4;
      g.vel.x *= 0.78; g.vel.z *= 0.78;
    } else if (g.info.hitY === 'up') g.vel.y = -Math.abs(g.vel.y) * 0.3;
    g.mesh.position.set(g.pos.x, g.pos.y + 0.13, g.pos.z);
    g.mesh.rotation.x += dt * sp * 0.8; g.mesh.rotation.z += dt * sp * 0.5;
    if (g.fuse <= 0) {
      explode(g.pos, g.owner);
      scene.remove(g.mesh);
      G.grenades.splice(i, 1);
    }
  }
}
function explode(pos, owner) {
  const R = 9.5;
  const cx = pos.x, cy = pos.y + 0.4, cz = pos.z;
  fx.explosion(_v1.set(cx, pos.y, cz));
  G.play3D('explosion', pos, 1.5);
  const dcam = Math.hypot(cx - camera.position.x, cz - camera.position.z);
  if (dcam < 40) P.shake = Math.min(1.4, P.shake + (1 - dcam / 40) * 1.2);
  const ents = [P, ...G.soldiers];
  for (const e of ents) {
    if (!e.alive) continue;
    const self = e === owner;
    if (!self && !G.isHostile(owner, e)) continue;
    const ty = G.chestY(e);
    const d = Math.hypot(e.pos.x - cx, ty - cy, e.pos.z - cz);
    if (d > R) continue;
    if (d > 1.6 && !G.world.los(cx, cy + 0.3, cz, e.pos.x, ty, e.pos.z)) continue;
    let dmg = 170 * Math.pow(1 - d / R, 1.25);
    if (self) dmg *= 0.55;
    if (dmg < 3) continue;
    if (e.isPlayer) damagePlayer(dmg, owner === P ? null : owner, pos, 'Grenade');
    else { _v2.set(e.pos.x, ty, e.pos.z); damageSoldier(e, dmg, owner, false, _v2, 'Grenade'); }
  }
  // debris wake on soldiers' alert
  G.alert(pos, 30, owner);
}

// ============================================================
// Player weapon logic
// ============================================================
function curDef() { return WEAPONS[P.activeIndices[P.cur] ?? P.activeIndices[0]]; }
function curState() { return P.ws[P.activeIndices[P.cur] ?? P.activeIndices[0]]; }

function switchWeapon(i) {
  if (i < 0 || i >= P.activeIndices.length || i === P.cur || !P.alive || P.throwT >= 0) return;
  P.pendingWeapon = i;
  if (mp?.joined) {
    const def = WEAPONS[P.activeIndices[i]];
    mp.switchWeapon(i === 0 ? 'primary' : 'secondary', serverWeaponId(def));
  }
}
function cycleWeapon(dir) {
  let i = P.cur;
  i = (i + dir + P.activeIndices.length) % P.activeIndices.length;
  switchWeapon(i);
}

function startReload() {
  const def = curDef(), st = curState();
  if (P.reloading || P.throwT >= 0 || P.pendingWeapon >= 0 || P.drawK > 0.3) return;
  if (st.ammo >= def.mag || st.reserve <= 0) return;
  P.reloading = true; P.reloadT = 0; P.reloadSnd = 0;
  if (mp?.joined) mp.reload();
  P.shellPhase = def.shell ? 'start' : '';
  P.shellT = 0;
}
function cancelReload() { P.reloading = false; P.reloadT = 0; P.shellPhase = ''; }

function updateReload(dt) {
  const def = curDef(), st = curState();
  P.reloadT += dt;
  if (def.shell) {
    if (P.shellPhase === 'start') {
      if (P.reloadT >= 0.4) { P.shellPhase = 'load'; P.reloadT = 0; }
    } else if (P.shellPhase === 'load') {
      if (P.reloadT >= def.reload) {
        P.reloadT = 0; st.ammo++; st.reserve--; audio.play('shell');
        if (st.ammo >= def.mag || st.reserve <= 0) P.shellPhase = 'end';
      }
    } else if (P.shellPhase === 'end') {
      if (P.reloadT >= 0.4) { cancelReload(); }
    }
    return;
  }
  const t = P.reloadT / def.reload;
  if (P.reloadSnd < 1 && t >= 0.14) { P.reloadSnd = 1; audio.play('reload_out'); }
  if (P.reloadSnd < 2 && t >= 0.62) { P.reloadSnd = 2; audio.play('reload_in'); }
  if (P.reloadSnd < 3 && t >= 0.88 && def.cycleSound) { P.reloadSnd = 3; audio.play(def.cycleSound, 0.8); }
  if (t >= 1) {
    const need = def.mag - st.ammo, take = Math.min(need, st.reserve);
    st.ammo += take; st.reserve -= take;
    cancelReload();
  }
}

function currentSpread(def) {
  const aimE = ease(P.aim);
  let s = lerp(def.spreadHip, def.spreadAds, aimE);
  s *= 1 + Math.min(1.2, P.speed2d / 6) * (1 - aimE * 0.5);
  if (!P.onGround) s *= 2.6;
  if (P.crouch) s *= 0.7;
  s += P.bloom;
  return s;
}

function playerFire() {
  const def = curDef(), st = curState();
  st.ammo--;
  P.fireCd = def.interval;
  P.shots++;
  P.cycleT = 0;
  const spread = currentSpread(def);
  camera.updateMatrixWorld();
  const fwd = _v1.set(0, 0, -1).applyQuaternion(camera.quaternion).clone();
  const right = _v2.set(1, 0, 0).applyQuaternion(camera.quaternion).clone();
  const up = _v3.set(0, 1, 0).applyQuaternion(camera.quaternion).clone();
  const aimE = ease(P.aim);
  G.muzzleWorld.copy(camera.position)
    .addScaledVector(right, lerp(0.16, 0.0, aimE)).addScaledVector(up, lerp(-0.12, -0.04, aimE)).addScaledVector(fwd, 0.9);
  let hitAny = false;
  if (mp && mp.joined) {
    // Online damage is calculated by the server. The client only submits aim direction and a wall-distance hint.
    const dx = fwd.x + right.x * Math.cos(Math.random() * Math.PI * 2) * spread * 0.35;
    const dy = fwd.y + up.y * spread * 0.35;
    const dz = fwd.z + right.z * Math.sin(Math.random() * Math.PI * 2) * spread * 0.35;
    const len = Math.hypot(dx, dy, dz) || 1;
    const dir = [dx / len, dy / len, dz / len];
    const wallHit = G.world.raycast(camera.position.x, camera.position.y, camera.position.z, dir[0], dir[1], dir[2], 400);
    mp.shoot(serverWeaponId(def), [camera.position.x, camera.position.y, camera.position.z], dir, wallHit ? wallHit.t : null);
  } else {
    for (let i = 0; i < def.pellets; i++) {
      const a = Math.random() * Math.PI * 2, r = spread * Math.sqrt(Math.random());
      const dx = fwd.x + right.x * Math.cos(a) * r + up.x * Math.sin(a) * r;
      const dy = fwd.y + right.y * Math.cos(a) * r + up.y * Math.sin(a) * r;
      const dz = fwd.z + right.z * Math.cos(a) * r + up.z * Math.sin(a) * r;
      const l = Math.hypot(dx, dy, dz);
      const res = G.hitscan(camera.position.x, camera.position.y, camera.position.z, dx / l, dy / l, dz / l, P, def.dmg, 400, def, i < 3, def.short);
      if (res.kind === 2) hitAny = true;
    }
    if (hitAny) P.hits++;
  }
  // recoil
  const rv = def.recoilV * (1 - 0.35 * aimE) * (P.crouch ? 0.8 : 1);
  P.pitch += rv; P.recAccum += rv;
  P.yaw += (Math.random() - 0.5) * 2 * def.recoilH * (1 - 0.3 * aimE);
  P.bloom = Math.min(0.025, P.bloom + def.bloom);
  P.kick = Math.min(1.8, P.kick + 1);
  P.shake = Math.min(1, P.shake + def.kick * 0.5);
  // flash
  const fl = vms[P.activeIndices[P.cur]].parts.flash;
  fl.visible = true; fl.rotation.z = Math.random() * Math.PI; fl.scale.setScalar(0.8 + Math.random() * 0.5);
  P.flashT = 0.045;
  _v3.copy(camera.position).addScaledVector(fwd, 1.4);
  fx.muzzleLight(_v3, 6 * def.muzzleSize);
  audio.play(def.sound, 1.0);
  // brass
  if (def.id !== 'sniper') {
    _v3.copy(camera.position).addScaledVector(right, 0.2).addScaledVector(up, -0.12).addScaledVector(fwd, 0.4);
    fx.emit(_v3.x, _v3.y, _v3.z, right.x * 2.5 + rand(-0.5, 0.5), 1.8 + Math.random(), right.z * 2.5 + rand(-0.5, 0.5), 0.035, 0.03, 0.9, def.id === 'shotgun' ? 0xc02a2a : 0xe0b040, 0xe0b040, 14, 0.3, true);
  }
  G.alert(P.pos, def.id === 'sniper' ? 70 : def.id === 'pistol' ? 35 : 50, P);
  if (st.ammo <= 0) P.autoReloadT = 0.35;
}

function throwGrenade() {
  if (mp?.joined) {
    if (P.grenades <= 0 || P.throwT >= 0 || !P.alive || P.drawK > 0.3) return;
    if (P.reloading) cancelReload();
    P.throwT = 0; P.thrown = false;
    audio.play('pin');
    return;
  }
  if (P.grenades <= 0 || P.throwT >= 0 || !P.alive || P.drawK > 0.3) return;
  if (P.reloading) cancelReload();
  P.throwT = 0; P.thrown = false;
  audio.play('pin');
}

function updateWeapon(dt) {
  const def = curDef(), st = curState();
  P.fireCd -= dt;
  P.cycleT += dt;
  P.kick *= Math.exp(-dt * 13);
  P.bloom *= Math.exp(-dt * 5);
  P.fireBuffer -= dt;
  if (P.flashT > 0) { P.flashT -= dt; if (P.flashT <= 0) vms.forEach((v) => (v.parts.flash.visible = false)); }
  // cycle sound (bolt/pump)
  if (def.cycleSound && P.cycleT - dt < def.cycleDelay && P.cycleT >= def.cycleDelay) audio.play(def.cycleSound, 0.9);
  // recoil recovery
  if (P.recAccum > 0.0001) {
    const rec = P.recAccum * (1 - Math.exp(-dt * 5));
    P.pitch -= rec * 0.45; P.recAccum -= rec;
  }
  // weapon swap
  if (P.pendingWeapon >= 0) {
    P.drawK += dt / 0.13;
    if (P.drawK >= 1) {
      if (P.reloading) cancelReload();
      P.cur = P.pendingWeapon; P.pendingWeapon = -1; P.burstRemaining = 0; P.cycleT = 99;
      audio.play('draw');
      updateWeaponSlots();
    }
  } else if (P.drawK > 0) P.drawK = Math.max(0, P.drawK - dt / 0.2);
  // grenade throw
  if (P.throwT >= 0) {
    P.throwT += dt;
    if (!P.thrown && P.throwT >= 0.32) {
      P.thrown = true; P.grenades--;
      camera.updateMatrixWorld();
      const fwd = _v1.set(0, 0, -1).applyQuaternion(camera.quaternion).clone();
      const origin = [camera.position.x + fwd.x * 0.5, camera.position.y - 0.1 + fwd.y * 0.5, camera.position.z + fwd.z * 0.5];
      const velocity = [fwd.x * 18 + P.vel.x * 0.5, fwd.y * 18 + 3.2, fwd.z * 18 + P.vel.z * 0.5];
      if (mp?.joined) {
        // LAN equipment is a harmless smoke canister; no blast or player damage.
        mp.throwEquipment('smoke', origin, velocity);
      } else {
        G.spawnGrenade(P, origin[0], origin[1], origin[2], velocity[0], velocity[1], velocity[2]);
      }
    }
    if (P.throwT >= 0.85) P.throwT = -1;
  }
  if (P.reloading) updateReload(dt);
  if (P.autoReloadT > 0) { P.autoReloadT -= dt; if (P.autoReloadT <= 0 && curState().ammo <= 0) startReload(); }

  const canAct = P.drawK < 0.25 && P.pendingWeapon < 0 && P.throwT < 0 && P.alive;
  const burstActive = (P.burstRemaining || 0) > 0;
  const wantFire = burstActive || (def.auto ? mouseL : P.fireBuffer > 0);
  if (canAct && wantFire && !P.sprintBlock) {
    if (P.reloading && def.shell && st.ammo > 0) cancelReload();
    if (!P.reloading && P.fireCd <= 0) {
      if (st.ammo > 0) {
        playerFire();
        if (def.burst) {
          if (!burstActive) P.burstRemaining = 2;
          else P.burstRemaining = Math.max(0, P.burstRemaining - 1);
        } else if (!def.auto) P.fireBuffer = 0;
      } else {
        audio.play('click');
        P.fireCd = 0.25; P.fireBuffer = 0;
        if (st.reserve > 0) startReload();
      }
    }
  }
}

// ============================================================
// Player movement
// ============================================================
function updatePlayer(dt) {
  const w = G.world, def = curDef();
  P.spawnProt = Math.max(0, P.spawnProt - dt);
  // regen
  if (!mp?.joined && P.hp < P.maxHp && G.time - P.lastHit > 5) P.hp = Math.min(P.maxHp, P.hp + 20 * dt);
  const fwdK = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), strK = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  // Slide / crouch. Collision uses the shortened capsule throughout the slide.
  const wantCrouch = keys.ControlLeft || keys.ControlRight || keys.KeyC;
  const canSprint = keys.ShiftLeft || keys.ShiftRight;
  const crouchPressed = wantCrouch && !P.crouchInputPrev;
  P.crouchInputPrev = !!wantCrouch;
  P.slideCooldown = Math.max(0, P.slideCooldown - dt);
  const inputMoving = Math.hypot(fwdK, strK) > 0;
  P.slideJumpReady = !!(P.slide && keys.Space && P.onGround);
  // Trigger only on a fresh crouch press; holding Ctrl crouches after the slide.
  if (P.slide && (keys.Space || !P.onGround || P.slideT <= 0)) {
    P.slide = false;
    P.slideCooldown = 1.0;
    resetMobileToggleStates({ aim: false, sprint: false, crouch: true });
  }
  if (!P.slide && crouchPressed && canSprint && !mobileCrouchOnly && inputMoving && P.onGround && !P.reloading && P.throwT < 0 && P.slideCooldown <= 0 && P.speed2d > 5.2) {
    P.slide = true; P.slideT = 1.65;
    P.slideDir.set(P.vel.x, 0, P.vel.z).normalize();
    if (P.slideDir.lengthSq() < 0.01) P.slideDir.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw));
  }
  if (P.slide) {
    P.slideT -= dt;
    P.crouch = true;
  } else {
    P.crouch = !!wantCrouch;
    if (!wantCrouch && P.crouch && w.overlapsAt(P.pos.x, P.pos.y + 1.2, P.pos.z, 0.35, 0.62)) P.crouch = true;
  }
  P.crouchT += ((P.crouch ? 1 : 0) - P.crouchT) * Math.min(1, dt * (P.slide ? 8 : 12));
  P.height = P.crouch ? 1.2 : 1.8;
  P.eye = lerp(1.65, P.slide ? 0.72 : 1.1, P.crouchT);
  P.sprinting = !!(canSprint && fwdK > 0 && !P.crouch && !mouseR && !mouseL && P.throwT < 0 && P.onGround);
  P.sprintBlock = P.sprinting && P.sprintK > 0.5;
  P.sprintK += ((P.sprinting ? 1 : 0) - P.sprintK) * Math.min(1, dt * 9);
  const wantAim = mouseR && !P.sprinting && P.throwT < 0 && P.pendingWeapon < 0 && P.drawK < 0.3 && !(P.reloading && !def.shell ? true : false);
  P.aim = clamp(P.aim + (wantAim ? 1 : -1.4) * dt / def.adsTime, 0, 1);
  // wish dir
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  let wx = -sy * fwdK + cy * strK, wz = -cy * fwdK - sy * strK;
  const wl = Math.hypot(wx, wz);
  if (wl > 0) { wx /= wl; wz /= wl; }
  let speed = P.crouch ? 2.7 : P.sprinting ? 8.4 : 5.4;
  speed *= def.moveMul * lerp(1, 0.62, ease(P.aim));
  if (P.slide) {
    const slideSpeed = 15.0 * (0.62 + 0.38 * Math.max(0, P.slideT / 1.65));
    P.vel.x = lerp(P.vel.x, P.slideDir.x * slideSpeed, Math.min(1, dt * 9));
    P.vel.z = lerp(P.vel.z, P.slideDir.z * slideSpeed, Math.min(1, dt * 9));
    const friction = Math.exp(-0.72 * dt);
    P.vel.x *= friction; P.vel.z *= friction;
    if (P.slideT <= 0 || Math.hypot(P.vel.x, P.vel.z) < 2.2) {
      P.slide = false;
      P.slideCooldown = Math.max(P.slideCooldown, 1.0);
      resetMobileToggleStates({ aim: false, sprint: false, crouch: true });
    }
  }
  if (fwdK < 0 && !P.crouch) speed *= 0.85;
  const tvx = wx * speed, tvz = wz * speed;
  const accel = P.onGround ? (wl > 0 ? 62 : 48) : 12;
  const dvx = tvx - P.vel.x, dvz = tvz - P.vel.z, dl = Math.hypot(dvx, dvz);
  const stp = accel * dt;
  if (!P.slide) { if (dl <= stp) { P.vel.x = tvx; P.vel.z = tvz; } else { P.vel.x += (dvx / dl) * stp; P.vel.z += (dvz / dl) * stp; } }
  // jump / gravity
  if (keys.Space && P.onGround && (!P.crouch || P.slideJumpReady)) { P.vel.y = 8.4; P.onGround = false; P.jumped = true; P.crouch = false; P.slide = false; P.slideJumpReady = false; }
  P.vel.y -= 26 * dt;
  const was = P.onGround, prevVy = P.vel.y;
  const info = P._info || (P._info = {});
  w.moveBody(P.pos, P.vel.x * dt, P.vel.y * dt, P.vel.z * dt, 0.35, P.height, was ? 0.55 : 0, info);
  if (info.hitX) P.vel.x = 0;
  if (info.hitZ) P.vel.z = 0;
  if (info.hitY === 'down') {
    if (!was && prevVy < -8) { audio.play('land', clamp(-prevVy / 18, 0.3, 1)); P.landDip = clamp(-prevVy / 40, 0.05, 0.3); }
    P.vel.y = 0; P.onGround = true;
  } else if (info.hitY === 'up') { P.vel.y = Math.min(0, P.vel.y); P.onGround = false; } else P.onGround = false;
  P.speed2d = Math.hypot(P.vel.x, P.vel.z);
  // footsteps + bob
  if (P.onGround && P.speed2d > 1) {
    P.stepAcc += P.speed2d * dt;
    P.bobT += P.speed2d * dt * (P.sprinting ? 1.25 : 1.6);
    const thr = P.sprinting ? 2.5 : 2.0;
    if (P.stepAcc > thr) {
      P.stepAcc = 0;
      audio.play('step', P.crouch ? 0.12 : P.sprinting ? 0.55 : 0.35, rand(-0.1, 0.1));
    }
  }
  P.landDip *= Math.exp(-dt * 8);
  updateWeapon(dt);
}

function updateCamera(dt) {
  const t = G.time;
  const moveK = P.onGround ? Math.min(1, P.speed2d / 5.4) : 0;
  let bobY = Math.sin(P.bobT * 2) * 0.035 * moveK * (1 - ease(P.aim) * 0.7);
  let bobX = Math.cos(P.bobT) * 0.025 * moveK * (1 - ease(P.aim) * 0.7);
  const def = curDef();
  const aimE = ease(P.aim);
  const scoped = !!def.scope && aimE > 0.92 && P.alive;
  let sw = 0;
  if (scoped) sw = Math.sin(t * 1.3) * 0.0012 + Math.sin(t * 2.7) * 0.0006;
  P.shake = Math.max(0, P.shake - dt * 3);
  const sh = P.shake * P.shake * 0.05;
  if (P.alive) {
    camera.position.set(P.pos.x, P.pos.y + P.eye + bobY - P.landDip, P.pos.z);
    camera.rotation.set(P.pitch + sw * 0.7 + (Math.random() - 0.5) * sh, P.yaw + sw + (Math.random() - 0.5) * sh, bobX * 0.03 - strafeLean() * 0.02);
  } else {
    P.deadT += dt;
    const k = Math.min(1, P.deadT / 0.7);
    camera.position.set(P.pos.x, P.pos.y + lerp(P.eye, 0.35, ease(k)), P.pos.z);
    camera.rotation.set(lerp(P.pitch, -0.4, ease(k)), P.yaw, lerp(0, 0.7, ease(k)));
  }
  // fov
  const base = settings.fov;
  const zoom = lerp(1, def.adsZoom, aimE);
  const fov = (base + P.sprintK * 5) / zoom;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  // scope overlay
  const scopeEl = $('scope');
  if (scoped !== scopeEl.classList.contains('on')) scopeEl.classList.toggle('on', scoped);
  P.scoped = scoped;
}
function strafeLean() { return ((keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)) * Math.min(1, P.speed2d / 5); }

// ---------- Viewmodel ----------
function reloadPose(p) {
  let tilt, magOff = 0, magVis = true;
  if (p < 0.2) tilt = ease(p / 0.2); else if (p < 0.8) tilt = 1; else tilt = 1 - ease((p - 0.8) / 0.2);
  if (p < 0.15) magOff = 0;
  else if (p < 0.35) magOff = -ease((p - 0.15) / 0.2) * 0.3;
  else if (p < 0.55) { magOff = -0.3; magVis = false; }
  else if (p < 0.75) magOff = -0.3 + ease((p - 0.55) / 0.2) * 0.3;
  return { tilt, magOff, magVis };
}

function updateViewmodel(dt) {
  const def = curDef(), vm = vms[P.activeIndices[P.cur]];
  const aimE = ease(P.aim);
  const scoped = P.scoped;
  for (let i = 0; i < vms.length; i++) vms[i].group.visible = i === P.activeIndices[P.cur] && !scoped && P.alive;
  const g = vm.group, parts = vm.parts;
  const [hx, hy, hz] = def.hip, [ax, ay, az] = def.ads;
  let x = lerp(hx, ax, aimE), y = lerp(hy, ay, aimE), z = lerp(hz, az, aimE);
  let rx = 0, ry = 0, rz = 0;
  const t = G.time;
  const moveK = P.onGround ? Math.min(1, P.speed2d / 5.4) : 0;
  const bobAmt = 1 - aimE * 0.85;
  x += Math.sin(P.bobT) * 0.012 * moveK * bobAmt * (P.sprinting ? 1.7 : 1);
  y += -Math.abs(Math.cos(P.bobT)) * 0.014 * moveK * bobAmt + Math.sin(t * 1.4) * 0.0015;
  if (!P.onGround) y += clamp(P.vel.y * -0.004, -0.03, 0.03);
  // sway
  const sk = 1 - aimE * 0.7;
  const tx = clamp(-mouseDX * 0.0012, -0.04, 0.04) * sk, ty = clamp(mouseDY * 0.0012, -0.04, 0.04) * sk;
  P.sway.x += (tx - P.sway.x) * Math.min(1, dt * 10);
  P.sway.y += (ty - P.sway.y) * Math.min(1, dt * 10);
  x += P.sway.x; y += P.sway.y; ry += P.sway.x * 2.2; rx += P.sway.y * 2.2;
  // sprint pose
  const sp = ease(P.sprintK);
  x += -0.09 * sp; y += -0.05 * sp; z += -0.02 * sp; ry += 0.75 * sp; rx += -0.35 * sp; rz += 0.1 * sp;
  // kick
  const kk = P.kick * def.kick;
  z += kk; y += kk * 0.12; rx += kk * 2.4;
  // draw / swap
  const dk = ease(clamp(P.drawK, 0, 1));
  y -= 0.4 * dk; rx -= 0.9 * dk; ry += 0.3 * dk;
  // reload
  if (parts.mag) { parts.mag.position.y = parts.magBase.y; parts.mag.visible = true; }
  if (P.reloading) {
    if (def.shell) {
      let k = P.shellPhase === 'start' ? ease(P.reloadT / 0.4) : P.shellPhase === 'end' ? 1 - ease(P.reloadT / 0.4) : 1;
      rz += 0.4 * k; rx += 0.25 * k; y -= 0.03 * k;
      if (P.shellPhase === 'load') { const u = P.reloadT / def.reload; y += Math.sin(u * Math.PI) * 0.025; x += Math.sin(u * Math.PI) * 0.02; }
    } else {
      const rp = reloadPose(P.reloadT / def.reload);
      rz += 0.5 * rp.tilt; rx += 0.18 * rp.tilt; y -= 0.05 * rp.tilt; x -= 0.03 * rp.tilt;
      if (parts.mag) { parts.mag.position.y = parts.magBase.y + rp.magOff; parts.mag.visible = rp.magVis; }
    }
  }
  // throw
  if (P.throwT >= 0) {
    const u = P.throwT / 0.85;
    const k = Math.sin(clamp(u, 0, 1) * Math.PI);
    y -= 0.5 * k; rx -= 0.8 * k; x += 0.1 * k;
    const gv = P.throwT < 0.32;
    grenModel.visible = gv && P.alive;
    if (gv) {
      const gu = P.throwT / 0.32;
      grenModel.position.set(0.16 - gu * 0.04, -0.3 + gu * 0.12 + Math.sin(gu * 3) * 0.04, -0.4 - gu * 0.3);
      grenModel.rotation.set(-gu * 1.0, 0, 0);
    }
  } else grenModel.visible = false;
  // pump / bolt cycle
  if (parts.pump) {
    const u = (P.cycleT - def.cycleDelay) / def.cycleTime;
    parts.pump.position.z = parts.pumpBase + (u >= 0 && u <= 1 ? Math.sin(u * Math.PI) * 0.13 : 0);
  }
  if (parts.bolt) {
    const u = (P.cycleT - def.cycleDelay) / def.cycleTime;
    const s = u >= 0 && u <= 1 ? Math.sin(u * Math.PI) : 0;
    parts.bolt.position.z = parts.boltBase + s * 0.1;
    parts.bolt.rotation.z = -Math.min(1, s * 2.2) * 1.0;
  }
  g.position.set(x, y, z);
  g.rotation.set(rx, ry, rz);
  mouseDX = 0; mouseDY = 0;
}

// ============================================================
// Pickups
// ============================================================
function updatePickups(dt) {
  if (mp?.joined) {
    // Multiplayer pickup rewards and respawns are server-authoritative.
    for (let i = 0; i < G.pickups.length; i++) {
      const p = G.pickups[i];
      if (!p.active) continue;
      p.mesh.rotation.y += dt * 1.6;
      p.mesh.position.y = 0.65 + Math.sin(G.time * 2 + p.x) * 0.08;
      if (p.pending || !P.alive) continue;
      const close = Math.abs(P.pos.x - p.x) < 1.8 && Math.abs(P.pos.z - p.z) < 1.8 && Math.abs(P.pos.y) < 2.2;
      if (!close) continue;
      let useful = false;
      if (p.type === 'health') useful = P.hp < P.maxHp;
      else {
        useful = P.activeIndices.some((wi) => {
          const st = P.ws[wi], cap = WEAPONS[wi].reserve * 1.5;
          return st.reserve < cap;
        });
      }
      if (useful && mp.collectPickup(i)) p.pending = true;
    }
    return;
  }
  for (const p of G.pickups) {
    if (!p.active) {
      p.respawn -= dt;
      if (p.respawn <= 0) { p.active = true; p.mesh.visible = true; }
      continue;
    }
    p.mesh.rotation.y += dt * 1.6;
    p.mesh.position.y = 0.65 + Math.sin(G.time * 2 + p.x) * 0.08;
    if (!P.alive) continue;
    if (Math.abs(P.pos.x - p.x) < 1.3 && Math.abs(P.pos.z - p.z) < 1.3 && Math.abs(P.pos.y - 0) < 2.2) {
      if (p.type === 'health') {
        if (P.hp >= P.maxHp) continue;
        P.hp = Math.min(P.maxHp, P.hp + 50);
        notify('+50 HEALTH', 'good');
      } else {
        let any = false;
        P.ws.forEach((st, i) => {
          const cap = WEAPONS[i].reserve * 1.5;
          if (st.reserve < cap) { st.reserve = Math.min(cap, st.reserve + Math.ceil(WEAPONS[i].reserve * 0.6)); any = true; }
        });
        if (P.grenades < 4) { P.grenades++; any = true; }
        if (!any) continue;
        notify('AMMO RESUPPLIED', 'gold');
      }
      audio.play('pickup');
      p.active = false; p.mesh.visible = false; p.respawn = 30;
    }
  }
}

// ============================================================
// HUD
// ============================================================
const cache = {};
function setText(id, v) {
  if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; }
}
function setStyle(id, prop, v) {
  const k = id + prop;
  if (cache[k] !== v) {
    cache[k] = v;
    if (prop.startsWith('--')) $(id).style.setProperty(prop, v); else $(id).style[prop] = v;
  }
}
function setClass(id, cls, on) {
  const k = id + '.' + cls;
  if (cache[k] !== on) { cache[k] = on; $(id).classList.toggle(cls, on); }
}

function buildWeaponSlots() {
  $('wslots').innerHTML = P.activeIndices.map((weaponIndex, slot) => {
    const w = WEAPONS[weaponIndex];
    return `<div class="ws" id="ws${slot}">${slot + 1} ${w.short}</div>`;
  }).join('');
  Object.keys(cache).forEach((k) => delete cache[k]);
  updateWeaponSlots();
}
function updateWeaponSlots() {
  P.activeIndices.forEach((weaponIndex, slot) => {
    const el = $('ws' + slot), state = P.ws[weaponIndex];
    if (!el) return;
    el.classList.toggle('sel', slot === P.cur);
    el.classList.toggle('empty', state.ammo + state.reserve <= 0);
  });
}

function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function updateHUD(dt) {
  const def = curDef(), st = curState();
  if (mp?.joined) {
    const ownScore = P.team === 'red' ? (G.score.red || 0) : (G.score.blue || 0);
    const enemyScore = P.team === 'red' ? (G.score.blue || 0) : (G.score.red || 0);
    setText('tb-left', String(ownScore));
    setText('tb-right', String(enemyScore));
    const mm = Math.floor(G.matchTime / 60), ss = Math.floor(G.matchTime % 60);
    setText('timer', `${mm}:${String(ss).padStart(2, '0')}`);
  }

  setText('wname', def.name.toUpperCase());
  setText('ammo-cur', String(st.ammo));
  setText('ammo-res', String(st.reserve));
  setClass('ammo-cur', 'low', st.ammo <= Math.ceil(def.mag * 0.25));
  setText('gren-num', String(P.grenades));
  const hp = Math.max(0, Math.ceil(P.hp));
  setText('hp-num', String(hp));
  setStyle('hp-fill', 'width', (P.hp / P.maxHp) * 100 + '%');
  setStyle('hp-ghost', 'width', (P.hp / P.maxHp) * 100 + '%');
  setClass('hp-fill', 'low', P.hp < 30);
  const vig = P.hp < 40 ? (1 - P.hp / 40) * 0.8 : 0;
  const vcur = parseFloat($('vignette').style.opacity || '0');
  $('vignette').style.opacity = String(Math.max(vig * (0.7 + 0.3 * Math.sin(G.time * 6)), vcur - dt * 2.5, 0));
  setText('stance', P.sprinting ? 'SPRINTING' : P.crouch ? 'CROUCHING' : !P.onGround ? 'AIRBORNE' : 'STANDING');
  setText('kills-num', String(P.kills));
  setText('deaths-num', String(P.deaths));
  // reload bar
  const rl = P.reloading && !def.shell;
  setClass('reload-bar', 'on', P.reloading);
  if (rl) setStyle('reload-fill', 'width', (P.reloadT / def.reload) * 100 + '%');
  else if (P.reloading) setStyle('reload-fill', 'width', ((st.ammo / def.mag) * 100) + '%');
  // crosshair
  const spread = currentSpread(def);
  const gap = 5 + spread * 420;
  setStyle('crosshair', '--gap', gap.toFixed(1) + 'px');
  const aimE = ease(P.aim);
  const chOp = P.alive && !P.scoped ? clamp(1 - aimE * 1.4, def.id === 'shotgun' ? 0.25 : 0, 1) : 0;
  setStyle('crosshair', 'opacity', String(chOp.toFixed(2)));
  // top bar
  if (G.mode === 'tdm') {
    setText('tb-left', String(G.score.blue)); setText('tb-right', String(G.score.red));
    setText('timer', fmtTime(G.matchTime));
  } else if (G.mode === 'ffa') {
    setText('tb-left', String(P.kills));
    let lead = null;
    for (const s of G.soldiers) if (!lead || s.kills > lead.kills) lead = s;
    setText('tb-right', String(lead ? Math.max(lead.kills, 0) : 0));
    setText('timer', fmtTime(G.matchTime));
  } else {
    setText('tb-left', String(G.wave));
    setText('tb-right', String(activeEnemies() + G.toSpawn));
    setText('timer', fmtTime(G.matchElapsed));
  }
  setClass('timer', 'low', G.mode !== 'survival' && G.matchTime < 30);
  setText('fps', settings.fps ? fpsText : '');
}

let fpsText = '';
let fpsAcc = 0, fpsN = 0;

function updateScoreboard() {
  const rows = [P, ...G.soldiers].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  const tcls = (t) => (t === 'blue' ? 'tb' : t === 'red' ? 'tr' : 'tf');
  const tname = (t) => (t === 'blue' ? 'ALLIES' : t === 'red' ? (G.mode === 'survival' ? 'HOSTILE' : 'ENEMY') : 'SOLO');
  $('sb-body').innerHTML = rows.slice(0, 16).map((e, i) =>
    `<tr class="${e.isPlayer ? 'me' : ''} ${e.alive ? '' : 'dead'}"><td>${i + 1}</td><td>${e.name}</td><td class="${tcls(e.team)}">${tname(e.team)}</td><td>${e.kills}</td><td>${e.deaths}</td><td>${G.multiplayer ? `${e.isPlayer ? (mp?.rtt || 0) : (onlineRoster.find(p => p.id === e.serverId)?.ping ?? 0)} ms` : '—'}</td></tr>`
  ).join('');
}

function notify(text, cls = '') {
  const el = document.createElement('div');
  el.className = 'nt ' + cls; el.textContent = text;
  const box = $('notify');
  box.appendChild(el);
  while (box.children.length > 3) box.removeChild(box.firstChild);
  setTimeout(() => el.remove(), 2000);
}
function showCenter(text) {
  const el = $('center-msg');
  el.textContent = text;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}
function hitMarker(kind) {
  const el = $('hitmarker');
  el.className = '';
  void el.offsetWidth;
  el.className = 'hit ' + (kind === 'kill' ? 'kill' : kind === 'head' ? 'head' : '');
}
function addKillFeed(killer, victim, wname, head) {
  const cls = (e) => (e.isPlayer ? 'w' : e.team === 'blue' ? 'b' : e.team === 'red' ? 'r' : 'y');
  const el = document.createElement('div');
  el.className = 'kf' + (killer && killer.isPlayer ? ' me' : '');
  el.innerHTML = `${killer ? `<span class="${cls(killer)}">${killer.name}</span>` : ''} <span class="d">[${wname || 'Fall'}${head ? ' ⌖' : ''}]</span> <span class="${cls(victim)}">${victim.name}</span>`;
  const box = $('killfeed');
  box.appendChild(el);
  while (box.children.length > 5) box.removeChild(box.firstChild);
  setTimeout(() => el.remove(), 6000);
}
function addDamageIndicator(src) {
  const box = $('dmg-ind');
  if (box.children.length > 6) box.removeChild(box.firstChild);
  const el = document.createElement('div');
  el.className = 'dmg-arc';
  el.style.transition = 'opacity 1.6s ease-out';
  box.appendChild(el);
  const rec = { el, src: { x: src.x, z: src.z }, t: 1.8 };
  indicators.push(rec);
  requestAnimationFrame(() => { el.style.opacity = '0'; });
  setTimeout(() => { el.remove(); const i = indicators.indexOf(rec); if (i >= 0) indicators.splice(i, 1); }, 1800);
}
const indicators = [];
function updateIndicators() {
  for (const r of indicators) {
    const dx = r.src.x - P.pos.x, dz = r.src.z - P.pos.z;
    const fx_ = -Math.sin(P.yaw), fz_ = -Math.cos(P.yaw), rx_ = Math.cos(P.yaw), rz_ = -Math.sin(P.yaw);
    const f = dx * fx_ + dz * fz_, rr = dx * rx_ + dz * rz_;
    r.el.style.transform = `rotate(${Math.atan2(rr, f)}rad)`;
  }
}

// ---------- Minimap ----------
const mmCtx = () => $('minimap').getContext('2d');
let mmC = null;
function drawMinimap() {
  const w = G.world;
  if (!w || !w.minimapCanvas) return;
  mmC = mmC || mmCtx();
  const c = mmC, S = w.minimapScale, W = 170, H = 170;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#10150f'; c.fillRect(0, 0, W, H);
  c.save();
  c.translate(W / 2, H / 2);
  c.rotate(P.yaw);
  const px = (P.pos.x + w.half) * S, pz = (P.pos.z + w.half) * S;
  c.drawImage(w.minimapCanvas, -px, -pz);
  // pickups
  for (const p of G.pickups) {
    if (!p.active) continue;
    c.fillStyle = p.type === 'ammo' ? '#ffc030' : '#60ff80';
    c.fillRect((p.x - P.pos.x) * S - 3, (p.z - P.pos.z) * S - 3, 6, 6);
  }
  for (const s of G.soldiers) {
    if (!s.alive) continue;
    const dx = (s.pos.x - P.pos.x), dz = (s.pos.z - P.pos.z);
    const hostile = G.isHostile(P, s);
    if (hostile && dx * dx + dz * dz > 32 * 32 && !(s.flashT > 0)) continue;
    c.fillStyle = hostile ? '#ff4a3a' : '#4a9cff';
    c.beginPath(); c.arc(dx * S, dz * S, 4, 0, Math.PI * 2); c.fill();
    // facing tick
    c.strokeStyle = c.fillStyle; c.lineWidth = 2;
    c.beginPath(); c.moveTo(dx * S, dz * S); c.lineTo(dx * S - Math.sin(s.yaw) * 9, dz * S - Math.cos(s.yaw) * 9); c.stroke();
  }
  c.restore();
  // player arrow
  c.fillStyle = '#ffffff';
  c.beginPath(); c.moveTo(W / 2, H / 2 - 8); c.lineTo(W / 2 + 6, H / 2 + 6); c.lineTo(W / 2, H / 2 + 3); c.lineTo(W / 2 - 6, H / 2 + 6); c.closePath(); c.fill();
}

// ============================================================
// Screens / menus
// ============================================================
function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
}
function hideScreens() {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
}

function requestLock() {
  const el = renderer.domElement;
  try {
    const r = el.requestPointerLock && el.requestPointerLock();
    if (r && r.catch) r.catch(() => { G.noLock = true; });
  } catch (e) { G.noLock = true; }
}

function pauseGame() {
  if (G.state !== 'playing') return;
  G.state = 'paused';
  mouseL = mouseR = false;
  for (const k in keys) keys[k] = false;
  $('scoreboard').classList.remove('on');
  $('pause-note').textContent = G.noLock ? 'Pointer lock unavailable – move the mouse over the game to aim.' : '';
  showScreen('screen-pause');
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { /* ignore */ }
}
function resumeGame() {
  if (G.state !== 'paused') return;
  G.state = 'playing';
  hideScreens();
  requestLock();
}
function toMainMenu() {
  if (mp?.joined) mp.leave();
  clearRemotePlayers();
  G.multiplayer = false;
  G.state = 'menu';
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { /* ignore */ }
  clearMatchObjects();
  $('hud').classList.add('hidden');
  $('deathscreen').classList.remove('on');
  $('scope').classList.remove('on');
  showScreen('screen-main');
  audio.startMusic('menu');
  camera.fov = 62; camera.updateProjectionMatrix();
  P.alive = true;
}

function syncSettingsUI() {
  $('set-sens').value = settings.sens; $('v-sens').textContent = Number(settings.sens).toFixed(2);
  $('set-fov').value = settings.fov; $('v-fov').textContent = settings.fov;
  $('set-master').value = settings.master; $('v-master').textContent = Math.round(settings.master * 100);
  $('set-music').value = settings.music; $('v-music').textContent = Math.round(settings.music * 100);
  $('set-resolution').value = settings.resolution || 'auto';
  $('set-brightness').value = settings.brightness ?? 100; $('v-brightness').textContent = `${settings.brightness ?? 100}%`;
  $('set-ui-scale').value = settings.uiScale ?? 100; $('v-ui-scale').textContent = `${settings.uiScale ?? 100}%`;
  $('set-performance').checked = !!settings.performance;
  $('set-effects').checked = settings.effects !== false;
  $('set-fire-aim-hold').checked = !!settings.fireAimHold;
  document.querySelectorAll('#quality-seg button').forEach((b) => b.classList.toggle('sel', b.dataset.q === settings.quality));
  document.querySelectorAll('#fps-seg button').forEach((b) => b.classList.toggle('sel', Number(b.dataset.fps) === Number(settings.fps)));
  document.querySelectorAll('#mode-cards .card').forEach((b) => b.classList.toggle('sel', b.dataset.mode === settings.mode));
  document.querySelectorAll('#map-cards .card').forEach((b) => b.classList.toggle('sel', b.dataset.map === settings.map));
  document.querySelectorAll('#diff-seg button').forEach((b) => b.classList.toggle('sel', b.dataset.diff === settings.diff));
}

function renderLoadoutStats(id, target) {
  const w = WEAPONS.find(x => x.id === id);
  if (!w) return;
  const rows = [
    ['DAMAGE', w.dmg], ['FIRE RATE', `${(1 / w.interval).toFixed(1)}/s`],
    ['MAGAZINE', w.mag], ['RELOAD', `${w.reload.toFixed(2)}s`],
    ['ACCURACY', `${Math.round((1 - w.spreadHip) * 100)}%`],
    ['RANGE', `${w.falloff[1]} units`],
  ];
  $(target).innerHTML = rows.map(([k,v]) => `<span>${k}<b>${v}</b></span>`).join('');
}
function updateLoadoutDetails() {
  const primary = $('loadout-primary'), secondary = $('loadout-secondary');
  if (!primary || !secondary) return;
  renderLoadoutStats(primary.value, 'primary-stats');
  renderLoadoutStats(secondary.value, 'secondary-stats');
  $('primary-preview').textContent = WEAPONS.find(w => w.id === primary.value)?.short || 'PRIMARY';
  $('secondary-preview').textContent = WEAPONS.find(w => w.id === secondary.value)?.short || 'SIDEARM';
}
function renderLoadoutWeaponCards(slot, containerId, selectId) {
  const container = $(containerId), select = $(selectId);
  if (!container || !select) return;
  const weapons = WEAPONS.filter(w => w.slot === slot);
  container.innerHTML = weapons.map(w => {
    const selected = w.id === select.value;
    const image = `./assets/weapons/${w.id}.svg`;
    return `<button type="button" class="weapon-choice${selected ? ' selected' : ''}" data-weapon-id="${w.id}" aria-pressed="${selected}">
      <img src="${image}" alt="${w.name}" loading="lazy"><span class="weapon-choice-name">${w.name}</span>
      <span class="weapon-choice-meta">${w.mag ? `${w.mag} MAG · ${w.reserve} RESERVE` : 'MELEE'}</span>
    </button>`;
  }).join('');
  container.querySelectorAll('.weapon-choice').forEach((card) => {
    card.addEventListener('click', () => {
      const id = card.dataset.weaponId;
      if (!weapons.some(w => w.id === id)) return;
      select.value = id;
      renderLoadoutWeaponCards(slot, containerId, selectId);
      updateLoadoutDetails();
    });
  });
}
function refreshLoadoutUI() {
  const primary = $('loadout-primary'), secondary = $('loadout-secondary');
  if (!primary || !secondary) return;
  const primaries = WEAPONS.filter(w => w.slot === 'primary');
  const secondaries = WEAPONS.filter(w => w.slot === 'secondary');
  if (!primary.options.length) primary.innerHTML = primaries.map(w => `<option value="${w.id}">${w.name}</option>`).join('');
  if (!secondary.options.length) secondary.innerHTML = secondaries.map(w => `<option value="${w.id}">${w.name}</option>`).join('');
  primary.value = savedLoadout.primary;
  secondary.value = savedLoadout.secondary;
  renderLoadoutWeaponCards('primary', 'primary-weapon-cards', 'loadout-primary');
  renderLoadoutWeaponCards('secondary', 'secondary-weapon-cards', 'loadout-secondary');
  updateLoadoutDetails();
}
function persistLoadout() {
  const primary = $('loadout-primary'), secondary = $('loadout-secondary');
  if (!primary || !secondary) return;
  const selectedPrimary = WEAPONS.find(w => w.id === primary.value && w.slot === 'primary');
  const selectedSecondary = WEAPONS.find(w => w.id === secondary.value && w.slot === 'secondary');
  if (!selectedPrimary || !selectedSecondary) {
    notify('INVALID LOADOUT SELECTION', 'bad');
    return;
  }
  savedLoadout = { primary: selectedPrimary.id, secondary: selectedSecondary.id };
  try { localStorage.setItem('blockops-loadout', JSON.stringify(savedLoadout)); } catch {}
  if (mp?.joined) {
    mp.changeLoadout(serverLoadout());
    notify('LOADOUT SAVED · WILL APPLY ON RESPAWN', 'good');
  } else {
    P.activeIndices = activeWeaponIndices();
    P.cur = 0; P.pendingWeapon = -1; P.reloading = false; P.aim = 0;
    notify('LOADOUT SAVED', 'good');
  }
}


async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      const gameElement = $('game');
      if (!gameElement?.requestFullscreen) throw new Error('Fullscreen unsupported');
      await gameElement.requestFullscreen();
      if (isTouchDevice() && screen.orientation?.lock) {
        try { await screen.orientation.lock('landscape'); } catch (_) { /* browser may not allow orientation lock */ }
      }
    } else {
      await document.exitFullscreen();
      try { screen.orientation?.unlock?.(); } catch (_) { /* ignore */ }
    }
    requestAnimationFrame(() => resize());
  } catch (err) {
    notify('FULLSCREEN IS NOT AVAILABLE — TRY YOUR BROWSER MENU');
  }
}

async function createHostedServer() {
  const status = $('host-server-status');
  const payload = {
    serverName: $('mp-server-name')?.value || 'BLOCK OPS LAN SERVER',
    port: Number($('mp-server-port')?.value || 3001),
    maxPlayers: Number($('mp-server-slots')?.value || 12),
    scoreLimit: Number($('mp-server-score')?.value || 30),
    timeLimitSeconds: Number($('mp-server-time')?.value || 10) * 60,
    gameMode: 'team-deathmatch',
    map: 'base'
  };
  if (!Number.isInteger(payload.port) || payload.port < 1024 || payload.port > 65535 ||
      !Number.isInteger(payload.maxPlayers) || payload.maxPlayers < 2 || payload.maxPlayers > 32 ||
      !Number.isInteger(payload.scoreLimit) || payload.scoreLimit < 1 || payload.scoreLimit > 1000 ||
      !Number.isInteger(payload.timeLimitSeconds) || payload.timeLimitSeconds < 60 || payload.timeLimitSeconds > 7200) {
    if (status) status.textContent = 'Invalid server settings';
    return;
  }
  if (status) status.textContent = 'Starting local server...';
  try {
    const response = await fetch('http://127.0.0.1:3002/api/server/start', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || `Manager returned HTTP ${response.status}`);
    if (status) status.textContent = `SERVER RUNNING · 127.0.0.1:${payload.port}`;
    $('mp-host').value = '127.0.0.1';
    $('mp-port').value = String(payload.port);
    onlineStatus('SERVER STARTED · CONNECTING...');
    mp.connect({
      host: '127.0.0.1', port: payload.port,
      name: $('mp-name')?.value || 'Player',
      team: $('mp-team')?.value || 'auto',
      loadout: serverLoadout()
    });
  } catch (error) {
    if (status) status.textContent = `Could not start server: ${error.message}. Run start-all.bat first.`;
  }
}

async function stopHostedServer() {
  const status = $('host-server-status');
  try {
    const response = await fetch('http://127.0.0.1:3002/api/server/stop', { method: 'POST' });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || `HTTP ${response.status}`);
    if (status) status.textContent = 'Hosted server stopped';
  } catch (error) {
    if (status) status.textContent = `Could not stop server: ${error.message}`;
  }
}

function bindUI() {
  syncSettingsUI();
  refreshLoadoutUI();
  $('loadout-primary').addEventListener('change', updateLoadoutDetails);
  $('loadout-secondary').addEventListener('change', updateLoadoutDetails);
  const screens = $('screens');
  screens.addEventListener('mouseover', (e) => { if (e.target.closest('button')) audio.play('hover', 0.6); });
  screens.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    audio.init();
    audio.play('ui');
    if (b.dataset.mode) { settings.mode = b.dataset.mode; saveSettings(); syncSettingsUI(); return; }
    if (b.dataset.map) { settings.map = b.dataset.map; saveSettings(); syncSettingsUI(); return; }
    if (b.dataset.diff) { settings.diff = b.dataset.diff; saveSettings(); syncSettingsUI(); return; }
    if (b.dataset.q) { settings.quality = b.dataset.q; saveSettings(); syncSettingsUI(); applyQuality(); return; }
    if (b.dataset.fps !== undefined) { settings.fps = Number(b.dataset.fps); saveSettings(); syncSettingsUI(); return; }
    switch (b.dataset.act) {
      case 'play': showScreen('screen-play'); break;
      case 'multiplayer': showScreen('screen-multiplayer'); break;
      case 'multiplayer-connect': {
        const host = $('mp-host')?.value || '127.0.0.1';
        const port = Number($('mp-port')?.value || 3001);
        const name = $('mp-name')?.value || 'Player';
        const team = $('mp-team')?.value || 'auto';
        onlineStatus('CONNECTING...');
        mp.connect({ host, port, name, team, loadout: serverLoadout() });
        break;
      }
      case 'multiplayer-disconnect':
        if (mp) mp.leave();
        clearRemotePlayers(); G.multiplayer = false;
        onlineStatus('DISCONNECTED');
        showScreen('screen-main');
        break;
      case 'loadout':
        loadoutReturnScreen = 'screen-main'; refreshLoadoutUI(); showScreen('screen-loadout'); break;
      case 'pause-loadout':
        loadoutReturnScreen = 'screen-pause'; refreshLoadoutUI(); showScreen('screen-loadout'); break;
      case 'loadout-save':
        persistLoadout(); showScreen(loadoutReturnScreen); break;
      case 'loadout-back':
        showScreen(loadoutReturnScreen); break;
      case 'loadout-reset':
        savedLoadout = { ...DEFAULT_LOADOUT };
        refreshLoadoutUI();
        persistLoadout();
        break;
      case 'back-main': showScreen('screen-main'); break;
      case 'settings': G.settingsFrom = G.state === 'paused' ? 'pause' : 'main'; showScreen('screen-settings'); break;
      case 'controls': G.settingsFrom = G.state === 'paused' ? 'pause' : 'main'; showScreen('screen-controls'); break;
      case 'credits': G.settingsFrom = 'main'; showScreen('screen-credits'); break;
      case 'exit':
        try { window.close(); } catch (err) { /* browsers may block closing tabs they did not open */ }
        notify('TO EXIT THE GAME, CLOSE THIS BROWSER TAB');
        break;
      case 'settings-back': showScreen(G.settingsFrom === 'pause' ? 'screen-pause' : 'screen-main'); break;
      case 'start': startMatch(); break;
      case 'resume': resumeGame(); break;
      case 'fullscreen': toggleFullscreen(); break;
      case 'create-server': createHostedServer(); break;
      case 'stop-hosted-server': stopHostedServer(); break;
      case 'restart': startMatch(); break;
      case 'quit': toMainMenu(); break;
      default: break;
    }
  });
  const bindRange = (id, key, vid, fmt, after) => {
    $(id).addEventListener('input', () => {
      settings[key] = Number($(id).value);
      $(vid).textContent = fmt(settings[key]);
      saveSettings();
      if (after) after();
    });
  };
  bindRange('set-sens', 'sens', 'v-sens', (v) => v.toFixed(2));
  bindRange('set-fov', 'fov', 'v-fov', (v) => String(v));
  bindRange('set-master', 'master', 'v-master', (v) => String(Math.round(v * 100)), () => audio.setVolumes(settings.master, settings.music));
  bindRange('set-music', 'music', 'v-music', (v) => String(Math.round(v * 100)), () => audio.setVolumes(settings.master, settings.music));
  const bindExtraRange = (id, key, valueId, suffix) => {
    $(id).addEventListener('input', () => {
      settings[key] = Number($(id).value);
      $(valueId).textContent = `${settings[key]}${suffix}`;
      saveSettings(); resize();
    });
  };
  bindExtraRange('set-brightness', 'brightness', 'v-brightness', '%');
  bindExtraRange('set-ui-scale', 'uiScale', 'v-ui-scale', '%');
  $('set-resolution').addEventListener('change', () => { settings.resolution = $('set-resolution').value; saveSettings(); resize(); });
  $('set-performance').addEventListener('change', () => { settings.performance = $('set-performance').checked; saveSettings(); applyQuality(); });
  $('set-effects').addEventListener('change', () => { settings.effects = $('set-effects').checked; saveSettings(); applyQuality(); });
  $('set-fire-aim-hold').addEventListener('change', () => { settings.fireAimHold = $('set-fire-aim-hold').checked; saveSettings(); });
  $('set-fullscreen').addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', () => {
    resize();
    if (!document.fullscreenElement && G.state === 'playing') {
      notify('BROWSER EXITED FULLSCREEN — RE-ENTER USING SETTINGS');
    }
  });

}

// ============================================================
// Input
// ============================================================
const GAME_KEYS = new Set(['Escape', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'KeyC', 'KeyR', 'KeyG', 'Tab', 'Digit1', 'Digit2']);

function isTouchDevice() {
  return window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
}

function createMobileControls() {
  if (!isTouchDevice() || $('mobile-controls')) return;
  const root = document.createElement('div');
  root.id = 'mobile-controls';
  root.innerHTML = `
    <div class="mobile-look-zone" aria-label="Look around"></div>
    <div class="mobile-stick-area" data-layout-id="stick">
      <div class="mobile-stick-base"><div class="mobile-stick-knob"></div></div>
      <span class="mobile-hint">MOVE</span>
    </div>
    <div class="mobile-actions">
      <button type="button" data-mobile="jump" data-layout-id="jump">JUMP</button>
      <button type="button" data-mobile="sprint" data-layout-id="sprint">RUN</button>
      <button type="button" data-mobile="crouch" data-layout-id="crouch">CROUCH</button>
      <button type="button" data-mobile="slide" data-layout-id="slide">SLIDE</button>
      <button type="button" data-mobile="scoreboard" data-layout-id="scoreboard">TAB</button>
      <button type="button" data-mobile="pause" data-layout-id="pause">PAUSE</button>
      <button type="button" data-mobile="reload" data-layout-id="reload">RELOAD</button>
      <button type="button" data-mobile="aim" data-layout-id="aim">AIM</button>
      <button type="button" data-mobile="fire" data-layout-id="fire" class="mobile-fire">FIRE</button>
    </div>
    <div class="mobile-edit-bar"><span>DRAG TO MOVE</span><label class="mobile-size-control">SIZE <input type="range" min="60" max="160" step="5" value="100" data-mobile-size><b data-mobile-size-value>100%</b></label><button type="button" data-mobile-edit-done>DONE</button></div>`;
  $('game').appendChild(root);

  const stickArea = root.querySelector('.mobile-stick-area');
  const stickBase = root.querySelector('.mobile-stick-base');
  const stickKnob = root.querySelector('.mobile-stick-knob');
  const lookZone = root.querySelector('.mobile-look-zone');
  const activePointers = new Map();
  let movePointer = null;
  let lookPointer = null;
  let moveX = 0, moveY = 0;
  let layoutEdit = false;
  let dragTarget = null;
  let selectedControl = null;
  let dragPointer = null;
  let dragOffsetX = 0, dragOffsetY = 0;
  let dragStartX = 0, dragStartY = 0;

  let savedLayout = {};
  try { savedLayout = JSON.parse(localStorage.getItem('blockops-mobile-layout') || '{}') || {}; } catch (_) {}
  const applySavedLayout = () => {
    root.querySelectorAll('[data-layout-id]').forEach((el) => {
      const pos = savedLayout[el.dataset.layoutId];
      if (!pos) return;
      if (Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
        el.style.left = `${clamp(pos.x, 0, 100)}%`;
        el.style.top = `${clamp(pos.y, 0, 100)}%`;
        el.style.right = 'auto'; el.style.bottom = 'auto';
        // Action buttons use viewport coordinates so they can be placed anywhere,
        // not only inside the old right-side button cluster.
        if (el.dataset.layoutId !== 'stick') el.style.position = 'fixed';
      }
      if (Number.isFinite(pos.scale)) {
        el.style.setProperty('--mobile-size', String(clamp(pos.scale, 60, 160) / 100));
      }
    });
  };
  const saveLayout = () => {
    try { localStorage.setItem('blockops-mobile-layout', JSON.stringify(savedLayout)); } catch (_) {}
  };
  applySavedLayout();

  const setKey = (code, down) => { keys[code] = down; };
  const updateMoveKeys = () => {
    const dead = 0.22;
    setKey('KeyA', moveX < -dead);
    setKey('KeyD', moveX > dead);
    setKey('KeyW', moveY < -dead);
    setKey('KeyS', moveY > dead);
  };
  const resetStick = () => {
    movePointer = null; moveX = moveY = 0;
    stickKnob.style.transform = 'translate(0, 0)';
    updateMoveKeys();
  };
  const updateStick = (e) => {
    if (movePointer !== e.pointerId) return;
    const p = activePointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.cx, dy = e.clientY - p.cy;
    const max = 43, len = Math.hypot(dx, dy), scale = len > max ? max / len : 1;
    const x = dx * scale, y = dy * scale;
    stickKnob.style.transform = `translate(${x}px, ${y}px)`;
    moveX = x / max; moveY = y / max;
    updateMoveKeys();
  };

  stickArea.addEventListener('pointerdown', (e) => {
    if (layoutEdit || G.state !== 'playing' || movePointer !== null) return;
    e.preventDefault();
    movePointer = e.pointerId;
    try { stickArea.setPointerCapture(e.pointerId); } catch (_) {}
    const rect = stickBase.getBoundingClientRect();
    activePointers.set(e.pointerId, { type: 'move', cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2 });
    updateStick(e);
  });
  stickArea.addEventListener('pointermove', updateStick);
  window.addEventListener('pointermove', updateStick, { passive: false });
  const endMove = (e) => {
    if (movePointer === e.pointerId) resetStick();
    activePointers.delete(e.pointerId);
  };
  stickArea.addEventListener('pointerup', endMove);
  stickArea.addEventListener('pointercancel', endMove);
  stickArea.addEventListener('lostpointercapture', endMove);
  window.addEventListener('pointerup', endMove);
  window.addEventListener('pointercancel', endMove);

  lookZone.addEventListener('pointerdown', (e) => {
    if (layoutEdit || G.state !== 'playing' || lookPointer !== null) return;
    e.preventDefault();
    lookPointer = e.pointerId;
    try { lookZone.setPointerCapture(e.pointerId); } catch (_) {}
    activePointers.set(e.pointerId, { type: 'look', x: e.clientX, y: e.clientY });
  });
  const updateLook = (e) => {
    if (layoutEdit || lookPointer !== e.pointerId || G.state !== 'playing' || !P.alive) return;
    const p = activePointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    const k = 0.0042 * settings.sens * (camera.fov / settings.fov);
    P.yaw -= dx * k;
    P.pitch = clamp(P.pitch - dy * k, -1.5, 1.5);
  };
  lookZone.addEventListener('pointermove', updateLook);
  window.addEventListener('pointermove', updateLook, { passive: false });
  const endLook = (e) => {
    if (lookPointer === e.pointerId) lookPointer = null;
    activePointers.delete(e.pointerId);
  };
  lookZone.addEventListener('pointerup', endLook);
  lookZone.addEventListener('pointercancel', endLook);
  lookZone.addEventListener('lostpointercapture', endLook);
  window.addEventListener('pointerup', endLook);
  window.addEventListener('pointercancel', endLook);

  const releaseAction = (action) => {
    // RUN, CROUCH and AIM are tap-to-toggle controls. They stay active after
    // the finger is lifted and turn off on the next tap.
    if (action === 'fire') {
      mouseL = false;
      if (settings.fireAimHold) {
        mouseR = mobileAimToggle;
        if (!mobileAimToggle) root.querySelector('[data-mobile=\"aim\"]')?.classList.remove('pressed');
      }
    }
    else if (action === 'jump') setKey('Space', false);
    else if (action === 'slide') { setKey('KeyC', false); setKey('ShiftLeft', false); mobileCrouchOnly = false; mobileCrouchToggle = false; }
    else if (action === 'scoreboard') $('scoreboard').classList.remove('on');
  };

  root.querySelectorAll('[data-mobile]').forEach((button) => {
    const action = button.dataset.mobile;
    const down = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (layoutEdit) return;
      if (G.state !== 'playing' && action !== 'pause') return;
      if (!['sprint', 'crouch', 'aim'].includes(action)) button.classList.add('pressed');
      try { button.setPointerCapture(e.pointerId); } catch (_) {}
      if (action === 'fire') {
        mouseL = true; P.fireBuffer = 0.15;
        if (settings.fireAimHold) { mouseR = true; button.classList.add('fire-aim-active'); }
      }
      else if (action === 'aim') {
        mobileAimToggle = !mobileAimToggle;
        mouseR = mobileAimToggle;
        button.classList.toggle('pressed', mobileAimToggle);
        button.setAttribute('aria-pressed', String(mobileAimToggle));
      }
      else if (action === 'jump') setKey('Space', true);
      else if (action === 'sprint') {
        mobileSprintToggle = !mobileSprintToggle;
        setKey('ShiftLeft', mobileSprintToggle);
        button.classList.toggle('pressed', mobileSprintToggle);
        button.setAttribute('aria-pressed', String(mobileSprintToggle));
      }
      else if (action === 'crouch') {
        mobileCrouchToggle = !mobileCrouchToggle;
        mobileCrouchOnly = mobileCrouchToggle;
        setKey('KeyC', mobileCrouchToggle);
        button.classList.toggle('pressed', mobileCrouchToggle);
        button.setAttribute('aria-pressed', String(mobileCrouchToggle));
      }
      else if (action === 'slide') {
        resetMobileToggleStates({ aim: false, sprint: false, crouch: true });
        setKey('KeyC', true); setKey('ShiftLeft', true);
      }
      else if (action === 'reload') startReload();
      else if (action === 'scoreboard') { updateScoreboard(); $('scoreboard').classList.add('on'); }
      else if (action === 'pause') { if (G.state === 'playing') pauseGame(); else if (G.state === 'paused') resumeGame(); }
    };
    const up = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!['sprint', 'crouch', 'aim'].includes(action)) button.classList.remove('pressed');
      if (action === 'fire') button.classList.remove('fire-aim-active');
      else {
        const active = action === 'sprint' ? mobileSprintToggle : action === 'crouch' ? mobileCrouchToggle : mobileAimToggle;
        button.classList.toggle('pressed', active);
      }
      releaseAction(action);
    };
    button.addEventListener('pointerdown', down);
    button.addEventListener('pointerup', up);
    button.addEventListener('pointercancel', up);
    button.addEventListener('lostpointercapture', up);
    button.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  const setEditMode = (enabled) => {
    layoutEdit = !!enabled;
    root.classList.toggle('layout-edit', layoutEdit);
    root.style.zIndex = layoutEdit ? '90' : '';
    if (!layoutEdit) {
      dragTarget = null; dragPointer = null;
      notify('TOUCH LAYOUT SAVED', 'good');
    }
  };
  const sizeSlider = root.querySelector('[data-mobile-size]');
  const sizeValue = root.querySelector('[data-mobile-size-value]');
  const selectForSizing = (el) => {
    if (!el) return;
    selectedControl = el;
    const saved = savedLayout[el.dataset.layoutId] || {};
    const value = Number(saved.scale) || 100;
    sizeSlider.value = String(value);
    sizeValue.textContent = `${value}%`;
  };
  sizeSlider.addEventListener('input', () => {
    if (!layoutEdit || !selectedControl) return;
    const value = Number(sizeSlider.value);
    selectedControl.style.setProperty('--mobile-size', String(value / 100));
    const id = selectedControl.dataset.layoutId;
    savedLayout[id] = { ...(savedLayout[id] || {}), scale: value };
    saveLayout();
    sizeValue.textContent = `${value}%`;
  });
  sizeSlider.addEventListener('pointerdown', (e) => e.stopPropagation());
  sizeSlider.addEventListener('click', (e) => e.stopPropagation());
  root.querySelector('[data-mobile-edit-done]').addEventListener('click', () => setEditMode(false));
  $('mobile-layout-edit')?.addEventListener('click', () => {
    setEditMode(true);
    notify('DRAG THE JOYSTICK AND BUTTONS, THEN PRESS DONE');
  });
  $('mobile-layout-reset')?.addEventListener('click', () => {
    savedLayout = {};
    try { localStorage.removeItem('blockops-mobile-layout'); } catch (_) {}
    root.querySelectorAll('[data-layout-id]').forEach((el) => { el.style.left = ''; el.style.top = ''; el.style.right = ''; el.style.bottom = ''; el.style.position = ''; el.style.removeProperty('--mobile-size'); });
    setEditMode(false);
    notify('TOUCH LAYOUT RESET', 'good');
  });

  // Capture-phase dragging is active only while editing the touch layout.
  root.addEventListener('pointerdown', (e) => {
    if (!layoutEdit) return;
    const target = e.target.closest('[data-layout-id]');
    if (!target) return;
    e.preventDefault(); e.stopPropagation();
    selectForSizing(target);
    dragTarget = target; dragPointer = e.pointerId;
    const rect = target.getBoundingClientRect();
    dragOffsetX = e.clientX - rect.left; dragOffsetY = e.clientY - rect.top;
    dragStartX = rect.left; dragStartY = rect.top;
    try { target.setPointerCapture(e.pointerId); } catch (_) {}
  }, true);
  root.addEventListener('pointermove', (e) => {
    if (!layoutEdit || !dragTarget || dragPointer !== e.pointerId) return;
    e.preventDefault();
    const isStick = dragTarget.dataset.layoutId === 'stick';
    const parentRect = isStick ? root.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    const maxX = Math.max(0, parentRect.width - dragTarget.offsetWidth);
    const maxY = Math.max(0, parentRect.height - dragTarget.offsetHeight);
    const x = clamp(e.clientX - parentRect.left - dragOffsetX, 0, maxX);
    const y = clamp(e.clientY - parentRect.top - dragOffsetY, 0, maxY);
    if (!isStick) dragTarget.style.position = 'fixed';
    dragTarget.style.left = `${(x / Math.max(1, parentRect.width)) * 100}%`;
    dragTarget.style.top = `${(y / Math.max(1, parentRect.height)) * 100}%`;
    dragTarget.style.right = 'auto'; dragTarget.style.bottom = 'auto';
  }, true);
  const finishDrag = (e) => {
    if (!dragTarget || dragPointer !== e.pointerId) return;
    const isStick = dragTarget.dataset.layoutId === 'stick';
    const parentRect = isStick ? root.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    const elRect = dragTarget.getBoundingClientRect();
    const previous = savedLayout[dragTarget.dataset.layoutId] || {};
    savedLayout[dragTarget.dataset.layoutId] = {
      ...previous,
      x: (elRect.left - parentRect.left) / Math.max(1, parentRect.width) * 100,
      y: (elRect.top - parentRect.top) / Math.max(1, parentRect.height) * 100,
    };
    saveLayout(); dragTarget = null; dragPointer = null;
  };
  root.addEventListener('pointerup', finishDrag, true);
  root.addEventListener('pointercancel', finishDrag, true);

  root.querySelector('[data-mobile-edit-done]').addEventListener('pointerdown', (e) => { e.stopPropagation(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      resetStick(); lookPointer = null;
      mouseL = mouseR = false;
      setKey('ShiftLeft', false); setKey('KeyC', false); mobileCrouchOnly = false; setKey('Space', false);
      mobileSprintToggle = false; mobileCrouchToggle = false; mobileAimToggle = false; mouseR = false;
      $('scoreboard').classList.remove('on');
      root.querySelectorAll('[data-mobile]').forEach((b) => b.classList.remove('pressed'));
    }
  });
  window.addEventListener('resize', () => {
    if (movePointer !== null) resetStick();
  });
}
function bindInput() {
  createMobileControls();
  document.addEventListener('keydown', (e) => {
    if (e.code === 'F11') {
      e.preventDefault();
      toggleFullscreen();
      return;
    }
    if (G.state === 'playing' || G.state === 'paused') { if (GAME_KEYS.has(e.code)) e.preventDefault(); }
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (G.state === 'playing') { pauseGame(); return; }
      if (G.state === 'paused') { resumeGame(); return; }
    }
    if (G.state !== 'playing') return;
    keys[e.code] = true;
    if (e.code === 'KeyR') startReload();
    else if (e.code === 'KeyG') throwGrenade();
    else if (e.code === 'Tab') { updateScoreboard(); $('scoreboard').classList.add('on'); }
    else if (e.code.startsWith('Digit')) { const n = Number(e.code.slice(5)); if (n >= 1 && n <= 2) switchWeapon(n - 1); }
  });
  document.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'Tab') $('scoreboard').classList.remove('on');
  });
  document.addEventListener('mousedown', (e) => {
    audio.init();
    if (G.state !== 'playing') return;
    if (!document.pointerLockElement && !G.noLock) requestLock();
    if (e.button === 0) { mouseL = true; P.fireBuffer = 0.15; }
    if (e.button === 2) mouseR = true;
  });
  document.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouseL = false;
    if (e.button === 2) mouseR = false;
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('wheel', (e) => {
    if (G.state !== 'playing' || !P.alive) return;
    cycleWeapon(e.deltaY > 0 ? 1 : -1);
  }, { passive: true });
  document.addEventListener('mousemove', (e) => {
    if (G.state !== 'playing' || !P.alive) return;
    if (!document.pointerLockElement && !G.noLock) return;
    const mx = e.movementX || 0, my = e.movementY || 0;
    if (Math.abs(mx) > 400 || Math.abs(my) > 400) return;
    const k = 0.0022 * settings.sens * (camera.fov / settings.fov);
    P.yaw -= mx * k;
    P.pitch = clamp(P.pitch - my * k, -1.5, 1.5);
    mouseDX += mx; mouseDY += my;
  });
  document.addEventListener('pointerlockchange', () => {
    if (isTouchDevice()) return;
    const locked = document.pointerLockElement === renderer.domElement;
    if (locked) G.noLock = false;
    else if (G.state === 'playing' && !G.noLock) pauseGame();
  });
  document.addEventListener('pointerlockerror', () => { G.noLock = true; });
  window.addEventListener('blur', () => { if (G.state === 'playing') pauseGame(); for (const k in keys) keys[k] = false; mouseL = mouseR = false; });
  document.addEventListener('pointerdown', () => {
    if (!audio.ctx) audio.init();
    if (G.state === 'menu' && audio.ctx && !audio.timer) audio.startMusic('menu');
  }, { once: false });
}

// ============================================================
// Main loop
// ============================================================
let last = 0, mmT = 0, sbT = 0;
function updateGame(dt) {
  G.entities.length = 0;
  G.entities.push(P);
  for (const s of G.soldiers) G.entities.push(s);
  G.pathBudget = 3;
  G.matchElapsed += dt;

  if (P.alive) updatePlayer(dt);
  else {
    P.respawnT = Math.max(0, P.respawnT - dt);
    P.vel.set(0, 0, 0);
    setText('ds-timer', G.mode === 'survival' ? '' : `RESPAWN IN ${Math.max(0, Math.ceil(P.respawnT))}`);
    if (G.mode !== 'survival' && P.respawnT <= 0 && !mp?.joined) { spawnPlayer(); }
    P.kick *= Math.exp(-dt * 10);
    updateReloadIdle(dt);
  }
  for (const s of G.soldiers) {
    if (s.isRemote) continue;
    s.spawnProt = Math.max(0, (s.spawnProt || 0) - dt);
    s.update(dt);
    if (!s.alive && G.mode !== 'survival') {
      s.respawnT -= dt;
      if (s.respawnT <= 0 && !G.ended) respawnBot(s);
    }
  }
  updateRemotePlayers(dt);
  if (mp?.joined) mp.update(P, dt);
  updateGrenades(dt);
  fx.update(dt, G.world);
  updatePickups(dt);

  if (G.mode === 'survival') {
    updateSurvival(dt);
    if (!P.alive && G.gameOverT > 0) { G.gameOverT -= dt; if (G.gameOverT <= 0) endMatch('lose'); }
  } else if (!G.ended && !mp?.joined) {
    G.matchTime -= dt;
    if (G.matchTime <= 0) { G.matchTime = 0; timeUp(); }
  }
  updateCamera(dt);
  updateViewmodel(dt);
  updateHUD(dt);
  updateIndicators();
  mmT -= dt; if (mmT <= 0) { mmT = 0.05; drawMinimap(); }
  if ($('scoreboard').classList.contains('on')) { sbT -= dt; if (sbT <= 0) { sbT = 0.4; updateScoreboard(); } }
}
function updateReloadIdle() { /* nothing – weapons inactive while dead */ }

function updateMenu(dt) {
  const t = G.time * 0.06;
  const r = 78, h = 30;
  camera.position.set(Math.cos(t) * r, h + Math.sin(t * 2) * 3, Math.sin(t) * r);
  camera.lookAt(0, 4, 0);
  camera.fov = 62;
  camera.updateProjectionMatrix();
  G.pathBudget = 0;
  void dt;
}

function updateShadowLight() {
  if (!G.sunDir) return;
  sun.position.copy(camera.position).addScaledVector(G.sunDir, 90);
  sun.target.position.copy(camera.position);
  sun.target.updateMatrixWorld();
  if (sky) {
    sky.position.copy(camera.position);
    if (!settings.performance) sky.userData.clouds.rotation.y += 0.0002;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (!(dt > 0)) dt = 0.016;
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { fpsText = Math.round(fpsN / fpsAcc) + ' FPS'; fpsAcc = 0; fpsN = 0; }
  dt = Math.min(dt, 0.05);
  G.time += dt;
  if (G.state === 'playing') updateGame(dt);
  else if (G.state === 'menu') updateMenu(dt);
  else if (G.state === 'ended') fx.update(dt, G.world);
  updateShadowLight();
  renderer.clear();
  renderer.render(scene, camera);
  if (G.state !== 'menu') {
    renderer.clearDepth();
    renderer.render(viewScene, viewCam);
  }
}

// ============================================================
// Boot
// ============================================================
export function startGame() {
  if (started) return;
  started = true;
  try {
    initRenderer();
  } catch (err) {
    const el = $('screen-loading');
    el.innerHTML = '<div class="loader"><p>WebGL is not available in this browser.</p></div>';
    showScreen('screen-loading');
    console.error(err);
    return;
  }
  initViewmodels();
  applyQuality();
  audio.setVolumes(settings.master, settings.music);
  bindUI();
  bindInput();
  setupMultiplayerScreen();
  addOnlineButton();
  mp = new MultiplayerClient(handleMultiplayerEvent);
  G.multiplayer = false;
  loadMap('base');
  G.mode = 'tdm';
  G.matchTime = 600; G.matchElapsed = 0; G.toSpawn = 0;
  resetPlayerLoadout();
  buildWeaponSlots();
  showScreen('screen-main');
  window.__game = G;
  window.__blockops = { startMatch, settings, P, pauseGame, resumeGame, toMainMenu, switchWeapon, startReload, throwGrenade, keys, setMouse: (l, r) => { mouseL = l; mouseR = r; if (l) P.fireBuffer = 0.15; }, endMatch };
  requestAnimationFrame((t) => { last = t; frame(t); });
}
