// Voxel soldiers: model, animation and tactical AI.
import * as THREE from 'three';

export const DIFFICULTY = {
  recruit: { name: 'Recruit', hp: 70, dmg: 0.55, spread: 1.9, react: 0.95, turn: 3.2, view: 45, cover: 0.2, grenades: false, fire: 1.35, pause: 1.4, speed: 0.9 },
  regular: { name: 'Regular', hp: 100, dmg: 0.9, spread: 1.0, react: 0.55, turn: 5.0, view: 60, cover: 0.45, grenades: true, fire: 1.1, pause: 1.0, speed: 1.0 },
  veteran: { name: 'Veteran', hp: 130, dmg: 1.25, spread: 0.6, react: 0.25, turn: 8.0, view: 75, cover: 0.7, grenades: true, fire: 1.0, pause: 0.7, speed: 1.12 },
  hard: { name: 'Hard', hp: 115, dmg: 1.08, spread: 0.78, react: 0.36, turn: 6.5, view: 68, cover: 0.58, grenades: true, fire: 1.04, pause: 0.85, speed: 1.05 },
  expert: { name: 'Expert', hp: 125, dmg: 1.18, spread: 0.68, react: 0.28, turn: 7.2, view: 72, cover: 0.68, grenades: true, fire: 1.0, pause: 0.78, speed: 1.08 },
};

const AIW = {
  rifle: { name: 'M4-X', dmg: 13, pellets: 1, interval: 0.11, burst: [3, 6], pause: [0.5, 1.2], mag: 30, reload: 2.4, spread: 0.022, min: 9, max: 34, sound: 'enemyShot' },
  smg: { name: 'MP7', dmg: 9, pellets: 1, interval: 0.075, burst: [4, 8], pause: [0.4, 1.0], mag: 35, reload: 2.0, spread: 0.032, min: 4, max: 20, sound: 'enemyShot' },
  shotgun: { name: 'M870', dmg: 7, pellets: 8, interval: 0.95, burst: [1, 2], pause: [0.5, 1.1], mag: 6, reload: 3.0, spread: 0.07, min: 2, max: 11, sound: 'shotgun' },
  sniper: { name: 'AX-50', dmg: 55, pellets: 1, interval: 1.6, burst: [1, 1], pause: [0.8, 1.6], mag: 5, reload: 3.0, spread: 0.008, min: 30, max: 75, sound: 'sniper' },
  lmg: { name: 'LMG', dmg: 12, pellets: 1, interval: 0.105, burst: [7, 13], pause: [0.35, 0.8], mag: 60, reload: 3.4, spread: 0.026, min: 12, max: 42, sound: 'enemyShot' },
  pistol: { name: 'P9', dmg: 18, pellets: 1, interval: 0.24, burst: [1, 2], pause: [0.2, 0.45], mag: 12, reload: 1.5, spread: 0.025, min: 2, max: 28, sound: 'enemyShot' },
};


// Bot weapon variants share the same balanced AI behavior profiles as their class.
Object.assign(AIW, {
  ak: { ...AIW.rifle, name: 'AK-47', dmg: 15, interval: 0.12, mag: 30 },
  scar: { ...AIW.rifle, name: 'SCAR-H', dmg: 17, interval: 0.13, mag: 20 },
  burst: { ...AIW.rifle, name: 'M16 Burst', dmg: 14, interval: 0.22, mag: 30, burst: [3,3] },
  mp5: { ...AIW.smg, name: 'MP5', dmg: 10, mag: 30 },
  vector: { ...AIW.smg, name: 'Vector', dmg: 8, interval: 0.055, mag: 25 },
  p90: { ...AIW.smg, name: 'P90', dmg: 9, mag: 50 },
  marksman: { ...AIW.sniper, name: 'DMR', dmg: 28, interval: 0.48, mag: 10, spread: 0.015 },
  semi_sniper: { ...AIW.sniper, name: 'SVD', dmg: 36, interval: 0.55, mag: 10, spread: 0.02 },
  heavy_sniper: { ...AIW.sniper, name: 'Heavy Sniper', dmg: 65, interval: 1.8, mag: 5 },
  auto_shotgun: { ...AIW.shotgun, name: 'AA-12', dmg: 5, interval: 0.22, mag: 12 },
  pump_shotgun: { ...AIW.shotgun, name: 'Pump', dmg: 8, interval: 0.85, mag: 8 },
  lmg: { ...AIW.lmg, name: 'RPK', dmg: 12, mag: 60 },
  heavy_pistol: { ...AIW.pistol, name: 'Magnum', dmg: 30, interval: 0.4, mag: 7 },
  machine_pistol: { ...AIW.pistol, name: 'Auto-9', dmg: 8, interval: 0.09, mag: 20 },
  standard_pistol: { ...AIW.pistol, name: 'Sidearm', dmg: 14, mag: 15 },
});

const geoCache = {};
function bgeo(w, h, d, oy = 0) {
  const k = `${w},${h},${d},${oy}`;
  if (!geoCache[k]) { geoCache[k] = new THREE.BoxGeometry(w, h, d); geoCache[k].translate(0, oy, 0); }
  return geoCache[k];
}
const matCache = {};
function mat(c) {
  if (!matCache[c]) matCache[c] = new THREE.MeshLambertMaterial({ color: c });
  return matCache[c];
}
const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd060 });

export const TEAM_LOOK = {
  blue: { uniform: 0x35557f, vest: 0x1b2b45, helmet: 0x24385a, pants: 0x2a3446, accent: 0x4a90e2 },
  red: { uniform: 0x86342e, vest: 0x40201c, helmet: 0x55231f, pants: 0x3a2a26, accent: 0xe24a3a },
};
const FFA_PALETTE = [0x7a5a2a, 0x3a7a4a, 0x6a3a7a, 0x2a7a7a, 0x8a7a2a, 0x7a3a5a, 0x5a6a2a, 0x4a4a8a];

function makeLook(team, idx) {
  if (TEAM_LOOK[team]) return TEAM_LOOK[team];
  const c = FFA_PALETTE[idx % FFA_PALETTE.length];
  return { uniform: c, vest: 0x2a2a2a, helmet: c - 0x101010, pants: 0x30302a, accent: c };
}

function buildModel(look) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const add = (parent, geo, color, x, y, z) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const legL = new THREE.Group(); legL.position.set(-0.13, 0.8, 0); body.add(legL);
  const legR = new THREE.Group(); legR.position.set(0.13, 0.8, 0); body.add(legR);
  for (const l of [legL, legR]) {
    add(l, bgeo(0.22, 0.62, 0.24, -0.31), look.pants, 0, 0, 0);
    add(l, bgeo(0.24, 0.18, 0.3, -0.09), 0x1a1a1a, 0, -0.62, -0.03);
  }
  add(body, bgeo(0.54, 0.64, 0.3), look.uniform, 0, 1.12, 0);
  add(body, bgeo(0.58, 0.42, 0.34), look.vest, 0, 1.2, 0);
  add(body, bgeo(0.1, 0.12, 0.08), look.accent, 0.12, 1.28, -0.2);
  add(body, bgeo(0.3, 0.1, 0.06), 0x222222, 0, 0.84, -0.18);
  const head = new THREE.Group(); head.position.set(0, 1.45, 0); body.add(head);
  add(head, bgeo(0.3, 0.3, 0.3), 0xd2a077, 0, 0.17, 0);
  add(head, bgeo(0.36, 0.14, 0.36), look.helmet, 0, 0.36, 0);
  add(head, bgeo(0.38, 0.06, 0.38), look.helmet, 0, 0.3, 0.01);
  add(head, bgeo(0.06, 0.04, 0.02), 0x111111, -0.07, 0.2, -0.155);
  add(head, bgeo(0.06, 0.04, 0.02), 0x111111, 0.07, 0.2, -0.155);
  const armR = new THREE.Group(); armR.position.set(0.37, 1.4, 0); armR.rotation.order = 'YXZ'; body.add(armR);
  const armL = new THREE.Group(); armL.position.set(-0.37, 1.4, 0); armL.rotation.order = 'YXZ'; body.add(armL);
  for (const a of [armR, armL]) {
    add(a, bgeo(0.17, 0.5, 0.17, -0.25), look.uniform, 0, 0, 0);
    add(a, bgeo(0.15, 0.14, 0.15, -0.0), 0x1c1c1e, 0, -0.55, 0);
  }
  const gun = new THREE.Group(); gun.position.set(0.05, 1.25, -0.32); body.add(gun);
  add(gun, bgeo(0.08, 0.12, 0.5), 0x25272b, 0, 0, 0);
  add(gun, bgeo(0.05, 0.05, 0.3), 0x1a1b1e, 0, 0.02, -0.38);
  add(gun, bgeo(0.06, 0.1, 0.18), 0x333333, 0, -0.02, 0.32);
  add(gun, bgeo(0.05, 0.16, 0.07), 0x1c1c1e, 0, -0.12, -0.05);
  const flash = new THREE.Mesh(bgeo(0.22, 0.22, 0.2), flashMat);
  flash.position.set(0, 0.02, -0.65); flash.visible = false; gun.add(flash);
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  flash.castShadow = false;
  return { root, body, legL, legR, armL, armR, head, gun, flash };
}

function makeTag(name, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.strokeText(name, 128, 32);
  g.fillStyle = color; g.fillText(name, 128, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(1.8, 0.45, 1); s.renderOrder = 999;
  return s;
}

const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

export class Soldier {
  constructor(G, name, team, idx) {
    this.G = G;
    this.name = name;
    this.team = team;
    this.isPlayer = false;
    this.idx = idx;
    const roles = ['sniper', 'assault', 'smg', 'heavy', 'shotgun'];
    this.role = roles[idx % roles.length];
    this.personality = {
      aggression: [0.35, 0.65, 0.9, 0.3, 0.8][idx % 5] + rand(-0.12, 0.12),
      accuracy: rand(0.82, 1.18), reaction: rand(0.82, 1.22),
      intelligence: rand(0.75, 1.2), preferred: [34, 19, 8, 24, 5][idx % 5],
    };
    this.weaponAmmo = {}; this.secondaryAmmo = 12; this.weaponSwitchCd = 0;
    this.kills = 0; this.deaths = 0;
    this.pos = new THREE.Vector3();
    this.look = makeLook(team, idx);
    this.m = buildModel(this.look);
    this.root = this.m.root;
    G.scene.add(this.root);
    this.alive = false;
    this.root.visible = false;
    this.tag = null;
    this.info = {};
    this.respawnT = 0;
    this.hunt = false;
  }

  setWeapon(key) {
    if (!AIW[key]) key = 'rifle';
    if (this.wkey && this.wkey !== key) this.weaponAmmo[this.wkey] = this.ammo;
    this.wkey = key; this.w = AIW[key];
    this.ammo = this.weaponAmmo[key] ?? this.w.mag;
    this.weaponSwitchCd = 1.8;
  }

  chooseCombatWeapon(dist) {
    this.weaponSwitchCd = Math.max(0, this.weaponSwitchCd - (this._dt || 0));
    if (this.ammo <= 0 && this.secondaryAmmo > 0 && this.wkey !== 'pistol' && this.weaponSwitchCd <= 0) {
      this.weaponAmmo[this.wkey] = 0; this.reloadT = 0; this.setWeapon('pistol'); this.secondaryAmmo -= 1; return;
    }
    if (this.reloadT > 0 || this.weaponSwitchCd > 0 || !this.target) return;
    const candidates = dist > 32 ? ['sniper', 'rifle', 'lmg'] : dist > 13 ? ['rifle', 'lmg', 'sniper'] : dist > 6 ? ['smg', 'rifle', 'shotgun'] : ['shotgun', 'smg', 'pistol'];
    let best = this.wkey, score = -Infinity;
    for (const key of candidates) {
      const def = AIW[key], ammo = this.weaponAmmo[key] ?? (key === this.wkey ? this.ammo : def.mag);
      if (ammo <= 0) continue;
      const rangeFit = Math.max(0, 1 - Math.abs(dist - (def.min + def.max) * 0.5) / Math.max(8, def.max));
      const roleFit = ({ sniper: key === 'sniper', assault: key === 'rifle', smg: key === 'smg', heavy: key === 'lmg', shotgun: key === 'shotgun' })[this.role] ? 0.5 : 0;
      const ammoFit = Math.min(1, ammo / def.mag) * 0.25;
      const situational = key === 'lmg' && dist > 12 ? 0.18 : 0;
      const value = rangeFit + roleFit + ammoFit + situational;
      if (value > score) { score = value; best = key; }
    }
    if (best !== this.wkey && score > 0.35) this.setWeapon(best);
  }

  spawn(x, z, yaw, hunt = false) {
    const G = this.G, d = G.diff;
    this.pos.set(x, 0, z);
    this.yaw = yaw; this.alive = true; this.root.visible = true;
    this.maxHp = Math.round(d.hp * (G.mode === 'survival' ? 1 + 0.08 * (G.wave - 1) : 1));
    this.hp = this.maxHp;
    this.state = 'patrol'; this.target = null; this.visible = false;
    this.lastKnown = null; this.path = null; this.pi = 0; this.goal = null; this.pauseT = rand(0.5, 2);
    this.repathT = 0; this.scanT = Math.random() * 0.3; this.reactT = 0; this.lostT = 0;
    this.burstLeft = randInt(...this.w.burst); this.burstPause = 0; this.fireCd = 0; this.reloadT = 0;
    this.crouchT = 0; this.crouch = false; this.holdT = 0; this.coverPt = null; this.waitT = 0; this.coverCd = 0;
    this.strafeDir = 1; this.strafeT = 0; this.grenadeCd = rand(6, 14);
    this.walkPhase = Math.random() * 6; this.speed = 0; this.flinch = 0; this.aim = 0; this.recoil = 0; this.flashT = 0;
    this.deathT = 0; this.stuckT = 0; this.lastX = x; this.lastZ = z; this.stuckCheck = 0; this.sidestepT = 0;
    this.hunt = hunt; this.huntT = 0;
    this.ammo = this.w.mag;
    this.root.rotation.set(0, yaw, 0);
    this.root.position.copy(this.pos);
    this.m.body.scale.y = 1; this.root.scale.setScalar(1);
    if (hunt && G.player.alive) { this.lastKnown = { x: G.player.pos.x, z: G.player.pos.z }; this.state = 'search'; }
  }

  get heightScale() { return 1 - 0.28 * this.crouchT; }

  // hit boxes in world space
  headBox() {
    const s = this.heightScale, p = this.pos;
    return [p.x - 0.22, p.y + 1.42 * s, p.z - 0.22, p.x + 0.22, p.y + 1.86 * s, p.z + 0.22];
  }
  bodyBox() {
    const s = this.heightScale, p = this.pos;
    return [p.x - 0.36, p.y, p.z - 0.36, p.x + 0.36, p.y + 1.42 * s, p.z + 0.36];
  }
  chestY() { return this.pos.y + 1.15 * this.heightScale; }
  eyeY() { return this.pos.y + 1.62 * this.heightScale; }

  takeHit(dmg, attacker, headshot) {
    this.hp -= dmg;
    this.flinch = 0.25;
    if (this.hp > 0 && attacker && attacker !== this && attacker.alive && this.G.isHostile(this, attacker)) {
      const cur = this.target;
      const dNew = attacker.pos.distanceTo(this.pos);
      if (!cur || !cur.alive || !this.visible || dNew < cur.pos.distanceTo(this.pos) * 0.6) {
        this.target = attacker; this.reactT = Math.min(this.reactT || 0.3, 0.3);
        this.lastKnown = { x: attacker.pos.x, z: attacker.pos.z };
        if (this.state === 'patrol' || this.state === 'search') this.state = 'engage';
      }
    }
    void headshot;
  }

  die() {
    this.alive = false; this.deathT = 0; this.deaths++;
    this.state = 'dead';
    this.m.flash.visible = false;
    if (this.tag) this.tag.visible = false;
  }

  // ------------------------------------------------------------------
  update(dt) {
    if (!this.alive) { this.updateDead(dt); return; }
    const G = this.G, w = G.world, d = G.diff;
    this._dt = dt;
    this.coverCd -= dt; this.grenadeCd -= dt; this.flinch = Math.max(0, this.flinch - dt);
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 8);
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.m.flash.visible = false; }

    // target scan (staggered)
    this.scanT -= dt;
    if (this.scanT <= 0) { this.scanT = rand(0.18, 0.32); this.scan(); }
    if (this.target && !this.target.alive) {
      this.target = null; this.visible = false;
      this.state = this.hunt ? 'search' : (this.lastKnown ? 'search' : 'patrol');
      if (this.state === 'search' && !this.hunt) this.lastKnown = null, this.state = 'patrol';
    }
    // survival waves hunt the player
    if (this.hunt && G.player.alive) {
      this.huntT -= dt;
      if (this.huntT <= 0) { this.huntT = rand(4, 7); if (!this.visible && !this.lastKnown) this.lastKnown = { x: this.pos.x + rand(-10, 10), z: this.pos.z + rand(-10, 10) }; }
    }

    let wantMove = null, moveSpeed = 0, aiming = false, strafe = 0, retreat = false;
    const runSp = 4.6 * d.speed * (this.role === 'heavy' ? 0.82 : this.personality.aggression > 0.78 ? 1.08 : 1), walkSp = 2.2;

    switch (this.state) {
      case 'patrol': {
        this.setCrouch(false, dt);
        if (this.target && this.visible) { this.state = 'engage'; break; }
        if (this.hunt && this.lastKnown) { this.state = 'search'; break; }
        if (!this.goal) {
          this.pauseT -= dt;
          this.yaw += dt * 0.4 * Math.sin(G.time * 0.7 + this.idx);
          if (this.pauseT <= 0) {
            const p = w.randomFreePoint(Math.random, this.pos, 12);
            this.goal = p; this.path = null;
          }
        } else {
          if (this.moveToward(this.goal[0], this.goal[1], walkSp, dt)) { this.goal = null; this.pauseT = rand(1, 3.5); }
          wantMove = true;
        }
        break;
      }
      case 'search': {
        this.setCrouch(false, dt);
        if (this.target && this.visible) { this.state = 'engage'; break; }
        if (!this.lastKnown) { this.state = 'patrol'; break; }
        this.searchT = (this.searchT || 0) + dt;
        const arrived = this.moveToward(this.lastKnown.x, this.lastKnown.z, runSp * 0.85, dt);
        wantMove = true;
        if (arrived || this.searchT > 10) {
          this.searchT = 0;
          if (this.hunt) { this.lastKnown = { x: G.player.pos.x + rand(-8, 8), z: G.player.pos.z + rand(-8, 8) }; }
          else { this.lastKnown = null; this.state = 'patrol'; this.goal = null; this.pauseT = 1; }
        }
        break;
      }
      case 'cover': {
        if (!this.coverPt) { this.state = 'engage'; break; }
        const cp = this.coverPt;
        if (!this.atCover) {
          this.setCrouch(false, dt);
          if (this.moveToward(cp.x, cp.z, runSp * 1.1, dt) || (this.coverTravel = (this.coverTravel || 0) + dt) > 7) {
            this.atCover = true; this.waitT = rand(1.2, 2.8) * (d.pause + 0.3); this.coverTravel = 0;
          }
          wantMove = true;
        } else {
          this.setCrouch(true, dt);
          this.waitT -= dt;
          if (this.ammo < this.w.mag * 0.5 && this.reloadT <= 0) this.startReload();
          if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.ammo = this.w.mag; }
          if (this.waitT <= 0 && this.reloadT <= 0) {
            this.state = 'engage'; this.holdT = rand(1.8, 3.2); this.atCover = false; this.coverCd = rand(4, 8);
            this.burstLeft = randInt(...this.w.burst);
          }
          // peek while visible and ready
          if (this.visible && this.target && this.waitT < 0.6 && this.reloadT <= 0) { aiming = true; this.faceTarget(dt); }
        }
        break;
      }
      case 'engage': {
        const tg = this.target;
        if (!tg) { this.state = 'patrol'; break; }
        if (this.visible) {
          this.lostT = 0;
          this.lastKnown = { x: tg.pos.x, z: tg.pos.z };
          const dist = Math.hypot(tg.pos.x - this.pos.x, tg.pos.z - this.pos.z);
          this.chooseCombatWeapon(dist);
          aiming = true;
          this.faceTarget(dt);
          const lowHp = this.hp < this.maxHp * 0.35;
          this.setCrouch(this.holdT > 0 && this.coverPt && Math.random() < 0.0, dt);
          // decide to retreat to cover
          if (this.coverCd <= 0 && (lowHp || (this.ammo <= 0 && this.reloadT <= 0) || (this.burstPause > 0 && Math.random() < dt * d.cover * 1.2))) {
            if (this.pickCover(tg)) { this.state = 'cover'; this.atCover = false; break; }
            this.coverCd = 3;
          }
          // grenade
          if (d.grenades && this.grenadeCd <= 0 && dist > 9 && dist < 28 && Math.random() < dt * 0.5) {
            this.throwGrenade(tg.pos.x, tg.pos.z); this.grenadeCd = rand(14, 26);
          }
          if (this.holdT > 0) { this.holdT -= dt; }
          else if (dist > this.w.max) { wantMove = this.moveToward(tg.pos.x, tg.pos.z, runSp, dt) || true; }
          else if (dist < this.w.min && this.wkey !== 'shotgun') { retreat = true; }
          else if (this.wkey !== 'sniper') {
            this.strafeT -= dt;
            if (this.strafeT <= 0) { this.strafeT = rand(0.7, 2.0); this.strafeDir = Math.random() < 0.2 ? 0 : (Math.random() < 0.5 ? -1 : 1); }
            strafe = this.strafeDir;
          }
          if (this.wkey === 'shotgun' && dist > this.w.min + 3) wantMove = this.moveToward(tg.pos.x, tg.pos.z, runSp, dt) || true;
          this.tryFire(dt);
        } else {
          this.lostT += dt;
          this.setCrouch(false, dt);
          if (this.holdT > 0) this.holdT -= dt;
          if (this.lastKnown) {
            const arrived = this.moveToward(this.lastKnown.x, this.lastKnown.z, runSp, dt);
            wantMove = true;
            if (arrived && this.lostT > 1.5) {
              // flank: look around from a random spot near last known
              this.lastKnown = { x: this.lastKnown.x + rand(-8, 8), z: this.lastKnown.z + rand(-8, 8) };
            }
          }
          if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.ammo = this.w.mag; }
          else if (this.ammo < this.w.mag * 0.4) this.startReload();
          if (this.lostT > 12) { this.target = null; this.state = this.hunt ? 'search' : 'patrol'; this.goal = null; }
        }
        break;
      }
      default: break;
    }

    // lateral / retreat movement (direct, collision-resolved)
    let vx = 0, vz = 0;
    if (aiming && this.target && (strafe || retreat)) {
      const tg = this.target;
      let dx = tg.pos.x - this.pos.x, dz = tg.pos.z - this.pos.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      if (strafe) { vx += -dz * strafe * 2.4; vz += dx * strafe * 2.4; }
      if (retreat) { vx -= dx * 3.0; vz -= dz * 3.0; }
      this.stepMove(vx, vz, dt);
      this.speed = Math.hypot(vx, vz);
    } else if (!wantMove) {
      this.speed *= 0.8; if (this.speed < 0.05) this.speed = 0;
      this.stepMove(0, 0, dt);
    }
    void moveSpeed;

    // stuck detection
    this.stuckCheck += dt;
    if (this.stuckCheck > 0.6) {
      this.stuckCheck = 0;
      const moved = Math.hypot(this.pos.x - this.lastX, this.pos.z - this.lastZ);
      if (wantMove && moved < 0.12) { this.stuckT++; this.path = null; this.repathT = 0; if (this.stuckT >= 2) { this.sidestepT = 0.6; this.sideDir = Math.random() < 0.5 ? 1 : -1; this.stuckT = 0; } }
      else this.stuckT = 0;
      this.lastX = this.pos.x; this.lastZ = this.pos.z;
    }

    this.animate(dt, aiming);
  }

  setCrouch(c, dt) {
    this.crouch = c;
    this.crouchT += ((c ? 1 : 0) - this.crouchT) * Math.min(1, dt * 10);
  }

  faceTarget(dt) {
    const tg = this.target;
    const want = Math.atan2(-(tg.pos.x - this.pos.x), -(tg.pos.z - this.pos.z));
    const diff = angDiff(this.yaw, want);
    const maxT = this.G.diff.turn * dt;
    this.yaw += Math.max(-maxT, Math.min(maxT, diff));
    this.aimErr = Math.abs(angDiff(this.yaw, want));
  }

  scan() {
    const G = this.G, w = G.world;
    const ey = this.eyeY();
    const view = this.wkey === 'sniper' ? G.diff.view + 25 : G.diff.view;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    let best = null, bd = 1e9;
    const ents = G.entities;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (!e.alive || e === this || !G.isHostile(this, e)) continue;
      const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > view || dist >= bd) continue;
      if (this.target !== e && dist > 6) {
        const c = (dx * fx + dz * fz) / dist;
        if (c < 0.2) continue;
      }
      if (e.isPlayer && e.crouch && dist > 35) continue;
      if (w.los(this.pos.x, ey, this.pos.z, e.pos.x, G.chestY(e), e.pos.z)) { best = e; bd = dist; }
    }
    if (best) {
      if (this.target !== best) { if (!this.target || !this.visible) this.reactT = G.diff.react * this.personality.reaction * (0.7 + Math.random() * 0.6); this.target = best; }
      this.visible = true;
    } else {
      this.visible = false;
    }
  }

  pickCover(threat) {
    const G = this.G, cov = G.world.cover;
    const tx = threat.pos.x, tz = threat.pos.z;
    const K = 10, best = [];
    for (let i = 0; i < cov.length; i++) {
      const p = cov[i];
      const dx = p.x - this.pos.x, dz = p.z - this.pos.z, dd = dx * dx + dz * dz;
      if (dd > 28 * 28 || dd < 2) continue;
      const tdx = p.x - tx, tdz = p.z - tz;
      if (tdx * tdx + tdz * tdz < 25) continue;
      if (best.length < K || dd < best[best.length - 1].dd) {
        best.push({ p, dd });
        best.sort((a, b) => a.dd - b.dd);
        if (best.length > K) best.pop();
      }
    }
    for (const c of best) {
      if (!G.world.los(tx, 1.55, tz, c.p.x, 0.95, c.p.z)) { this.coverPt = c.p; this.path = null; this.coverTravel = 0; return true; }
    }
    return false;
  }

  startReload() {
    if (this.reloadT > 0) return;
    this.reloadT = this.w.reload;
  }

  tryFire(dt) {
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.ammo = this.w.mag; return; }
    this.fireCd -= dt;
    if (this.burstPause > 0) { this.burstPause -= dt; return; }
    if (this.reactT > 0) { this.reactT -= dt; return; }
    if (this.ammo <= 0) { this.startReload(); return; }
    if (this.fireCd > 0) return;
    if (this.aimErr > 0.2) return;
    this.shoot();
    this.ammo--;
    this.fireCd = this.w.interval * this.G.diff.fire;
    this.burstLeft--;
    if (this.burstLeft <= 0) {
      this.burstPause = rand(...this.w.pause) * this.G.diff.pause;
      this.burstLeft = randInt(...this.w.burst);
    }
  }

  shoot() {
    const G = this.G, tg = this.target, wp = this.w;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const ox = this.pos.x + fx * 0.6 - fz * 0.12, oz = this.pos.z + fz * 0.6 + fx * 0.12, oy = this.pos.y + 1.3 * this.heightScale;
    const ty = G.chestY(tg) + rand(-0.15, 0.2);
    let dx = tg.pos.x - ox, dy = ty - oy, dz = tg.pos.z - oz;
    const dist = Math.hypot(dx, dy, dz);
    dx /= dist; dy /= dist; dz /= dist;
    const sp = wp.spread * G.diff.spread * this.personality.accuracy * (0.7 + dist / 45) * (this.speed > 1 ? 1.35 : 1);
    for (let i = 0; i < wp.pellets; i++) {
      const ddx = dx + (Math.random() - 0.5) * 2 * sp, ddy = dy + (Math.random() - 0.5) * 2 * sp, ddz = dz + (Math.random() - 0.5) * 2 * sp;
      const l = Math.hypot(ddx, ddy, ddz);
      G.hitscan(ox, oy, oz, ddx / l, ddy / l, ddz / l, this, wp.dmg * G.diff.dmg, 200, null, i === 0);
    }
    if (!this.alertT || G.time - this.alertT > 1.5) { this.alertT = G.time; G.alert(this.pos, 30, this); }
    this.m.flash.visible = true; this.flashT = 0.05; this.recoil = 1;
    G.play3D(wp.sound, this.pos, wp.sound === 'enemyShot' ? 0.9 : 1.0);
  }

  throwGrenade(tx, tz) {
    const G = this.G;
    const dx = tx - this.pos.x, dz = tz - this.pos.z, dist = Math.hypot(dx, dz);
    const v = Math.sqrt(dist * 20) * 1.02;
    const vh = v * 0.7071, vy = v * 0.7071;
    G.spawnGrenade(this, this.pos.x, this.pos.y + 1.6, this.pos.z, (dx / dist) * vh, vy, (dz / dist) * vh);
    this.throwT = 0.4;
  }

  // Path following. Returns true when arrived.
  moveToward(gx, gz, speed, dt) {
    const G = this.G, w = G.world;
    const dx = gx - this.pos.x, dz = gz - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.9) return true;
    let tx = gx, tz = gz;
    if (d > 3 || !w.walkable(this.pos.x, this.pos.z, gx, gz)) {
      this.repathT -= dt;
      const stale = !this.path || this.pi >= this.path.length || Math.hypot(this.pathGX - gx, this.pathGZ - gz) > 3;
      if (stale && this.repathT <= 0 && G.pathBudget > 0) {
        G.pathBudget--;
        this.path = w.findPath(this.pos.x, this.pos.z, gx, gz);
        this.pi = 0; this.pathGX = gx; this.pathGZ = gz;
        this.repathT = rand(0.5, 1.1);
        if (!this.path) { this.noPath = true; }
      }
      if (this.path && this.pi < this.path.length) {
        let wp = this.path[this.pi];
        while (this.pi < this.path.length - 1 && Math.hypot(wp[0] - this.pos.x, wp[1] - this.pos.z) < 0.7) { this.pi++; wp = this.path[this.pi]; }
        tx = wp[0]; tz = wp[1];
        if (this.pi === this.path.length - 1 && Math.hypot(wp[0] - this.pos.x, wp[1] - this.pos.z) < 0.7) return true;
      }
    }
    let vx = tx - this.pos.x, vz = tz - this.pos.z;
    const l = Math.hypot(vx, vz) || 1;
    vx = (vx / l) * speed; vz = (vz / l) * speed;
    if (this.sidestepT > 0) { this.sidestepT -= dt; vx += -vz * 0.8 * this.sideDir; vz += vx * 0.8 * this.sideDir; }
    this.stepMove(vx, vz, dt);
    this.speed = Math.hypot(vx, vz);
    this.moveYaw = Math.atan2(-vx, -vz);
    return false;
  }

  stepMove(vx, vz, dt) {
    const G = this.G;
    // separation
    const sol = G.soldiers;
    for (let i = 0; i < sol.length; i++) {
      const o = sol[i];
      if (o === this || !o.alive) continue;
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, dd = dx * dx + dz * dz;
      if (dd < 0.81 && dd > 0.0001) { const l = Math.sqrt(dd); vx += (dx / l) * 1.5; vz += (dz / l) * 1.5; }
    }
    G.world.moveBody(this.pos, vx * dt, -12 * dt, vz * dt, 0.3, 1.8 * this.heightScale, 0.6, this._info || (this._info = {}));
  }

  animate(dt, aiming) {
    const m = this.m;
    // facing
    if (!aiming && this.speed > 0.3 && this.moveYaw !== undefined) {
      const diff = angDiff(this.yaw, this.moveYaw);
      const mt = 7 * dt;
      this.yaw += Math.max(-mt, Math.min(mt, diff));
    }
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.walkPhase += this.speed * dt * 2.4;
    const stepIdx = Math.floor(this.walkPhase / Math.PI);
    if (stepIdx !== this._stepIdx) {
      this._stepIdx = stepIdx;
      if (this.speed > 1.5 && Math.abs(this.pos.x - this.G.player.pos.x) < 22 && Math.abs(this.pos.z - this.G.player.pos.z) < 22) this.G.play3D('step', this.pos, 0.3);
    }
    const amp = Math.min(1, this.speed / 3) * 0.75;
    const sw = Math.sin(this.walkPhase);
    m.legL.rotation.x = sw * amp; m.legR.rotation.x = -sw * amp;
    const aimT = aiming && this.reloadT <= 0 ? 1 : 0;
    this.aim += (aimT - this.aim) * Math.min(1, dt * 9);
    const lowReady = 0.85, up = 1.5;
    const reloading = this.reloadT > 0;
    const rk = this.recoil * 0.12;
    m.armR.rotation.x = (reloading ? 0.6 : lowReady + (up - lowReady) * this.aim) + rk - (this.aim < 0.5 ? sw * amp * 0.1 : 0);
    m.armL.rotation.x = (reloading ? 0.35 : 0.95 + (1.56 - 0.95) * this.aim) + rk;
    m.armR.rotation.y = 0.3; m.armL.rotation.y = -0.45;
    m.gun.rotation.x = -rk * 0.8 + (reloading ? 0.6 : (1 - this.aim) * 0.18);
    m.gun.position.z = -0.32 + this.recoil * 0.06;
    m.gun.position.y = reloading ? 1.05 : 1.25 + (1 - this.aim) * -0.06;
    m.body.scale.y = this.heightScale;
    m.body.rotation.x = -this.flinch * 0.9;
    m.head.rotation.x = aiming && this.target ? 0 : 0;
    // tag
    if (this.tag) {
      const show = this.G.mode === 'tdm' && this.team === this.G.player.team;
      this.tag.visible = show;
    }
    this.root.rotation.x = 0;
  }

  updateDead(dt) {
    if (!this.root.visible) return;
    this.deathT += dt;
    const k = Math.min(1, this.deathT / 0.55);
    const e = 1 - (1 - k) * (1 - k);
    this.root.rotation.x = e * (Math.PI / 2) * 0.98;
    this.root.position.y = this.pos.y + e * 0.1;
    if (this.deathT > 6) { this.root.scale.setScalar(Math.max(0.01, 1 - (this.deathT - 6) * 2)); if (this.deathT > 6.5) this.root.visible = false; }
  }

  ensureTag() {
    if (this.tag) return;
    const hex = '#' + new THREE.Color(this.look.accent).getHexString();
    this.tag = makeTag(this.name, hex);
    this.tag.position.set(0, 2.45, 0);
    this.root.add(this.tag);
  }

  dispose() {
    this.G.scene.remove(this.root);
    if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); }
  }
}

export function randomWeaponKey(mode, idx) {
  const r = Math.random();
  if (r < 0.22) return ['rifle','ak','scar','burst'][idx % 4];
  if (r < 0.48) return ['smg','mp5','vector','p90'][idx % 4];
  if (r < 0.68) return ['shotgun','pump_shotgun','auto_shotgun'][idx % 3];
  if (r < 0.88) return ['sniper','marksman','semi_sniper','heavy_sniper'][idx % 4];
  return idx % 2 ? 'lmg' : 'rifle';
}
