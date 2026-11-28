// Weapon definitions and blocky first-person viewmodels.
import * as THREE from 'three';

export const WEAPONS = [
  {
    id: 'ar', name: 'M4-X Assault Rifle', short: 'M4-X', auto: true, dmg: 27, pellets: 1, interval: 0.092,
    mag: 30, reserve: 120, reload: 2.1, recoilV: 0.0085, recoilH: 0.0035, kick: 0.045, bloom: 0.0025,
    spreadHip: 0.02, spreadAds: 0.0012, adsZoom: 1.35, adsTime: 0.14, moveMul: 0.95,
    falloff: [35, 110, 0.6], headMul: 2.0, sound: 'ar', hip: [0.17, -0.17, -0.44], ads: [0, -0.071, -0.52],
    muzzleSize: 1.0, type: 'ar',
  },
  {
    id: 'sniper', name: 'AX-50 Sniper Rifle', short: 'AX-50', auto: false, dmg: 100, pellets: 1, interval: 1.25,
    mag: 5, reserve: 25, reload: 3.0, recoilV: 0.034, recoilH: 0.006, kick: 0.12, bloom: 0,
    spreadHip: 0.09, spreadAds: 0.0, adsZoom: 4.2, adsTime: 0.28, moveMul: 0.82,
    falloff: [200, 400, 1], headMul: 3.0, sound: 'sniper', hip: [0.17, -0.18, -0.40], ads: [0, -0.12, -0.4],
    muzzleSize: 1.4, scope: true, type: 'sniper', cycleSound: 'bolt', cycleDelay: 0.45, cycleTime: 0.7,
  },
  {
    id: 'shotgun', name: 'M870 Combat Shotgun', short: 'M870', auto: false, dmg: 13, pellets: 9, interval: 0.85,
    mag: 6, reserve: 36, reload: 0.5, shell: true, recoilV: 0.05, recoilH: 0.012, kick: 0.14, bloom: 0,
    spreadHip: 0.055, spreadAds: 0.038, adsZoom: 1.2, adsTime: 0.18, moveMul: 0.98,
    falloff: [7, 26, 0.22], headMul: 1.5, sound: 'shotgun', hip: [0.17, -0.18, -0.40], ads: [0, -0.066, -0.48],
    muzzleSize: 1.5, type: 'shotgun', cycleSound: 'pump', cycleDelay: 0.3, cycleTime: 0.45,
  },
  {
    id: 'smg', name: 'MP7 Submachine Gun', short: 'MP7', auto: true, dmg: 19, pellets: 1, interval: 0.062,
    mag: 35, reserve: 140, reload: 1.8, recoilV: 0.0055, recoilH: 0.0045, kick: 0.03, bloom: 0.003,
    spreadHip: 0.03, spreadAds: 0.004, adsZoom: 1.25, adsTime: 0.11, moveMul: 1.05,
    falloff: [16, 55, 0.5], headMul: 1.8, sound: 'smg', hip: [0.16, -0.16, -0.42], ads: [0, -0.066, -0.46],
    muzzleSize: 0.8, type: 'smg',
  },
  {
    id: 'pistol', name: 'P9 Pistol', short: 'P9', auto: false, dmg: 32, pellets: 1, interval: 0.2,
    mag: 12, reserve: 84, reload: 1.4, recoilV: 0.018, recoilH: 0.004, kick: 0.07, bloom: 0.004,
    spreadHip: 0.014, spreadAds: 0.003, adsZoom: 1.2, adsTime: 0.09, moveMul: 1.1,
    falloff: [20, 60, 0.55], headMul: 2.2, sound: 'pistol', hip: [0.14, -0.15, -0.38], ads: [0, -0.062, -0.40],
    muzzleSize: 0.7, type: 'pistol',
  },
];


// Additional voxel weapons. The original five weapon definitions remain unchanged.
const EXTRA_WEAPONS = [
  ['ak','AK-47 Assault Rifle','AK-47','ar',31,0.105,30,120,2.35,0.012,0.018,0.0018,0.95,1.2,0.14,'primary','ar'],
  ['scar','SCAR-H Assault Rifle','SCAR-H','ar',34,0.115,20,100,2.25,0.014,0.017,0.0014,1.0,1.15,0.15,'primary','ar'],
  ['burst','M16 Burst Rifle','M16','ar',29,0.19,30,120,2.15,0.012,0.015,0.0013,1.0,1.2,0.16,'primary','ar'],
  ['mp5','MP5 Submachine Gun','MP5','smg',21,0.075,30,150,1.75,0.007,0.027,0.003,1.05,1.25,0.11,'primary','smg'],
  ['vector','Vector SMG','VECTOR','smg',17,0.045,25,150,1.9,0.006,0.034,0.004,1.05,1.2,0.1,'primary','smg'],
  ['p90','P90 Personal Defense Weapon','P90','smg',19,0.058,50,200,2.25,0.008,0.03,0.003,1.05,1.2,0.12,'primary','smg'],
  ['marksman','DMR Marksman Rifle','DMR','ar',48,0.32,10,60,2.4,0.022,0.012,0.0008,0.92,1.35,0.2,'primary','sniper'],
  ['semi_sniper','Semi-auto Sniper Rifle','SVD','sniper',72,0.42,10,50,2.8,0.026,0.022,0.001,0.88,1.55,0.24,'primary','sniper'],
  ['heavy_sniper','Heavy Sniper Rifle','HEAVY','sniper',120,1.5,5,25,3.3,0.045,0.035,0.0001,0.78,2.1,0.32,'primary','sniper'],
  ['auto_shotgun','Automatic Shotgun','AA-12','shotgun',9,0.19,12,48,2.8,0.04,0.07,0.04,0.92,1.15,0.18,'primary','shotgun'],
  ['heavy_pistol','Heavy Pistol','MAGNUM','pistol',52,0.38,7,56,1.65,0.03,0.02,0.002,1.08,1.3,0.12,'secondary','pistol'],
  ['machine_pistol','Machine Pistol','AUTO-9','pistol',15,0.075,20,100,1.8,0.009,0.04,0.006,1.08,1.15,0.1,'secondary','pistol'],
  ['lmg','Light Machine Gun','RPK','ar',24,0.095,60,180,3.4,0.015,0.03,0.0025,0.82,1.35,0.22,'primary','ar'],
  ['pump_shotgun','Pump-action Shotgun','PUMP','shotgun',14,0.78,8,40,2.6,0.05,0.06,0.035,0.96,1.2,0.2,'primary','shotgun'],
  ['standard_pistol','Service Pistol','SIDEARM','pistol',25,0.22,15,90,1.35,0.015,0.018,0.003,1.1,1.15,0.09,'secondary','pistol'],
];
for (const [id,name,short,modelType,dmg,interval,mag,reserve,reload,recoilV,spreadHip,spreadAds,moveMul,adsZoom,adsTime,slot,model] of EXTRA_WEAPONS) {
  WEAPONS.push({
    id,name,short,auto: interval < 0.16 && id !== 'burst', burst: id === 'burst', pellets: id.includes('shotgun') ? 8 : 1,
    dmg,interval,mag,reserve,reload,recoilV,recoilH: recoilV * 0.42,kick: recoilV * 5,bloom: spreadHip * 0.1,
    spreadHip,spreadAds,adsZoom,adsTime,moveMul,falloff: modelType === 'sniper' ? [100,300,0.7] : modelType === 'shotgun' ? [8,28,0.2] : [28,95,0.55],
    headMul: modelType === 'sniper' ? 2.5 : 1.8,sound: modelType === 'shotgun' ? 'shotgun' : modelType === 'sniper' ? 'sniper' : modelType === 'pistol' ? 'pistol' : modelType === 'smg' ? 'smg' : 'ar',
    hip: modelType === 'pistol' ? [0.14,-0.15,-0.38] : [0.17,-0.17,-0.44],
    ads: modelType === 'pistol' ? [0,-0.062,-0.4] : [0,-0.071,-0.52], muzzleSize: modelType === 'shotgun' ? 1.4 : 1,
    scope: modelType === 'sniper', type: modelType, modelType, slot,
    ...(id === 'pump_shotgun' ? { shell: true, cycleSound: 'pump', cycleDelay: 0.28, cycleTime: 0.42 } : {})
  });
}
for (const d of WEAPONS) { if (!d.modelType) d.modelType = d.id === 'ar' ? 'ar' : d.id === 'smg' ? 'smg' : d.id === 'shotgun' ? 'shotgun' : d.id === 'sniper' ? 'sniper' : 'pistol'; d.slot ||= d.id === 'pistol' ? 'secondary' : 'primary'; }

const matCache = {};
function mat(color) {
  if (!matCache[color]) matCache[color] = new THREE.MeshLambertMaterial({ color });
  return matCache[color];
}
const unit = new THREE.BoxGeometry(1, 1, 1);

function bx(parent, w, h, d, x, y, z, color, rot) {
  const m = new THREE.Mesh(unit, mat(color));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  if (rot) { m.rotation.order = 'YXZ'; m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0); }
  parent.add(m);
  return m;
}

const GLOVE = 0x1c1c1e, SLEEVE = 0x4a5538, SKIN = 0xd2a077;

function arms(g, rhand, lhand, opts = {}) {
  const arm = new THREE.Group();
  g.add(arm);
  // right
  bx(arm, 0.06, 0.07, 0.1, rhand[0], rhand[1], rhand[2], GLOVE);
  bx(arm, 0.045, 0.02, 0.06, rhand[0], rhand[1] + 0.045, rhand[2] + 0.02, SKIN);
  bx(arm, 0.075, 0.075, 0.55, rhand[0] + 0.02, rhand[1] - 0.03, rhand[2] + 0.34, SLEEVE, [0.28, -0.05, 0]);
  // left
  bx(arm, 0.07, 0.07, 0.1, lhand[0], lhand[1], lhand[2], GLOVE);
  bx(arm, 0.075, 0.075, 0.6, lhand[0] - (opts.lx ?? 0.08), lhand[1] - 0.06, lhand[2] + 0.36, SLEEVE, [0.3, -0.3, 0]);
  return arm;
}

// Added weapons receive individual silhouettes. The five launch weapons below
// keep their original hand-built models unchanged.
const EXTRA_MODEL_SHAPES = {
  ak:             { body:[.075,.105,.34], barrel:.42, stock:.29, mag:.19, grip:.12, color:0x76502d, magColor:0x242629, sight:'iron', feature:'curved-mag' },
  scar:           { body:[.075,.095,.31], barrel:.48, stock:.25, mag:.14, grip:.11, color:0x6b6049, magColor:0x25282b, sight:'rail', feature:'angled-stock' },
  burst:          { body:[.07,.095,.32], barrel:.46, stock:.28, mag:.17, grip:.12, color:0x343b43, magColor:0x242629, sight:'carry', feature:'burst-block' },
  mp5:            { body:[.07,.095,.27], barrel:.27, stock:.25, mag:.2, grip:.12, color:0x34383e, magColor:0x202327, sight:'ring', feature:'smg-stock' },
  vector:         { body:[.08,.105,.25], barrel:.22, stock:.18, mag:.22, grip:.13, color:0x272b30, magColor:0x242629, sight:'rail', feature:'angled-mag' },
  p90:            { body:[.095,.11,.32], barrel:.22, stock:.30, mag:.27, grip:.13, color:0x45494b, magColor:0x202327, sight:'holo', feature:'top-mag' },
  marksman:       { body:[.07,.095,.36], barrel:.52, stock:.31, mag:.12, grip:.12, color:0x575342, magColor:0x242629, sight:'scope', feature:'dmr' },
  semi_sniper:    { body:[.075,.10,.35], barrel:.50, stock:.28, mag:.13, grip:.12, color:0x4b5147, magColor:0x202327, sight:'scope', feature:'side-mag' },
  heavy_sniper:   { body:[.09,.12,.40], barrel:.68, stock:.34, mag:.12, grip:.14, color:0x343b40, magColor:0x202327, sight:'large-scope', feature:'heavy-bipod' },
  auto_shotgun:   { body:[.085,.11,.32], barrel:.40, stock:.24, mag:.20, grip:.13, color:0x383c40, magColor:0x242629, sight:'holo', feature:'drum' },
  heavy_pistol:   { body:[.07,.075,.25], barrel:.23, stock:.10, mag:.11, grip:.15, color:0x4b4e52, magColor:0x202327, sight:'iron', feature:'pistol-heavy' },
  machine_pistol:{ body:[.06,.075,.21], barrel:.20, stock:.08, mag:.24, grip:.13, color:0x34383d, magColor:0x202327, sight:'rail', feature:'pistol-auto' },
  lmg:            { body:[.09,.12,.38], barrel:.52, stock:.32, mag:.27, grip:.14, color:0x3b423a, magColor:0x242629, sight:'rail', feature:'box-mag' },
  pump_shotgun:   { body:[.075,.10,.33], barrel:.58, stock:.32, mag:.10, grip:.13, color:0x76502d, magColor:0x242629, sight:'bead', feature:'pump' },
  standard_pistol:{ body:[.055,.065,.22], barrel:.19, stock:.08, mag:.12, grip:.13, color:0x383d43, magColor:0x202327, sight:'iron', feature:'pistol-standard' },
};

function buildExtraWeaponShape(id, g, parts) {
  const c = EXTRA_MODEL_SHAPES[id];
  if (!c) return null;
  const dark = 0x202327, metal = 0x555b61, accent = id === 'ak' || id === 'pump_shotgun' ? 0x8a5a2d : 0x68717a;
  const pistol = id === 'heavy_pistol' || id === 'machine_pistol' || id === 'standard_pistol';
  const bodyZ = pistol ? 0 : 0;
  bx(g, ...c.body, 0, 0, bodyZ, c.color);
  // Barrel and muzzle block
  bx(g, .035, .035, c.barrel, 0, .015, -(.17 + c.barrel/2), dark);
  bx(g, .052, .052, .065, 0, .015, -(.17 + c.barrel), metal);
  bx(g, .018, .018, .10, 0, .055, -(.17 + c.barrel*.45), dark);
  // Rear stock / pistol grip
  if (!pistol) {
    bx(g, .07, .085, c.stock, 0, -.005, .22 + c.stock/2, c.color);
    bx(g, .045, .12, .065, 0, -.105, .10, dark, [.22,0,0]);
  } else {
    bx(g, .055, .12, .075, 0, -.085, .07, dark, [.18,0,0]);
  }
  // Distinct magazine placement and silhouette
  const mag = new THREE.Group();
  if (c.feature === 'top-mag') {
    mag.position.set(0,.075,-.02); g.add(mag);
    bx(mag,.075,.055,.29,0,0,0,c.magColor);
    bx(mag,.065,.012,.25,0,.033,0,accent);
  } else if (c.feature === 'drum') {
    mag.position.set(0,-.11,.02); g.add(mag);
    bx(mag,.13,.13,.13,0,0,0,c.magColor);
    bx(mag,.135,.025,.135,0,-.055,0,metal);
  } else {
    mag.position.set(0,-.105,-.025); g.add(mag);
    bx(mag, pistol?.045:.055, c.mag, pistol?.055:.085, 0,0,0,c.magColor);
    bx(mag, pistol?.042:.05,.018,pistol?.052:.08,0,c.mag/2,0,accent);
    if (c.feature === 'curved-mag' || c.feature === 'angled-mag') {
      mag.rotation.x = c.feature === 'curved-mag' ? -.18 : .25;
      bx(mag,.058,.06,.09,0,-c.mag*.38,.035,0x25282b);
    }
  }
  parts.mag = mag;
  // Weapon-specific upper receiver, sights and signature parts
  if (c.sight === 'scope' || c.sight === 'large-scope') {
    const scale = c.sight === 'large-scope' ? 1.35 : 1;
    bx(g,.045*scale,.045*scale,.27*scale,0,.095,-.10,dark);
    bx(g,.065*scale,.065*scale,.045,0,.095,-.24*scale,metal);
    bx(g,.065*scale,.065*scale,.045,0,.095,.035,metal);
  } else if (c.sight === 'holo') {
    bx(g,.09,.012,.13,0,.085,-.10,dark);
    bx(g,.012,.075,.012,0,.12,-.10,0x8c969e);
  } else if (c.sight === 'carry') {
    bx(g,.045,.07,.13,0,.09,-.04,dark);
    bx(g,.018,.035,.02,0,.14,-.04,metal);
  } else {
    bx(g,.018,.035,.025,0,.075,-.08,dark);
    bx(g,.018,.035,.025,0,.075,-.32,dark);
    if (c.sight === 'rail') bx(g,.035,.018,.20,0,.065,-.12,metal);
    if (c.sight === 'ring') bx(g,.065,.012,.065,0,.075,-.30,metal);
  }
  if (c.feature === 'burst-block') bx(g,.055,.06,.09,0,.08,.04,0x7a858c);
  if (c.feature === 'angled-stock') bx(g,.035,.04,.16,.045,-.055,.34,dark,[0,0,-.35]);
  if (c.feature === 'smg-stock') { bx(g,.06,.025,.19,0,.055,.30,metal); bx(g,.055,.06,.05,0,.02,.40,dark); }
  if (c.feature === 'dmr') bx(g,.018,.018,.16,.045,.025,.08,metal);
  if (c.feature === 'side-mag') bx(g,.035,.10,.10,.055,-.07,-.03,accent);
  if (c.feature === 'heavy-bipod') {
    bx(g,.012,.16,.018,.045,-.11,-.56,metal,[0,0,-.18]);
    bx(g,.012,.16,.018,-.045,-.11,-.56,metal,[0,0,.18]);
  }
  if (c.feature === 'box-mag') bx(g,.085,.11,.12,0,-.13,-.02,0x303633);
  if (c.feature === 'pump') {
    const pump = new THREE.Group(); pump.position.set(0,-.035,-.38); g.add(pump);
    bx(pump,.09,.075,.19,0,0,0,0x76502d);
    bx(pump,.095,.018,.18,0,-.045,0,dark);
    parts.pump = pump; parts.pumpBase = pump.position.z;
  }
  if (c.feature === 'pistol-heavy') bx(g,.075,.018,.14,0,.055,-.03,metal);
  if (c.feature === 'pistol-auto') bx(g,.035,.035,.11,0,.075,-.07,0x17191c);
  if (c.feature === 'pistol-standard') bx(g,.012,.02,.03,0,.065,-.10,metal);
  const handR = pistol ? [0,-.14,.08] : [0,-.15,.10];
  const handL = pistol ? [0,-.16,-.12] : [0,-.07,-.34];
  const a = arms(g, handR, handL);
  if (c.feature === 'pump') { parts.arms = a; parts.leftHandFollow = true; }
  return new THREE.Vector3(0,.015,-(.17+c.barrel+.04));
}

function mkFlash(size) {
  const f = new THREE.Group();
  const m1 = new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.95, depthWrite: false });
  const m2 = new THREE.MeshBasicMaterial({ color: 0xfff6d0, transparent: true, opacity: 0.95, depthWrite: false });
  const a = new THREE.Mesh(unit, m1); a.scale.set(0.2 * size, 0.02, 0.1 * size);
  const b = new THREE.Mesh(unit, m1); b.scale.set(0.02, 0.2 * size, 0.1 * size);
  const c = new THREE.Mesh(unit, m2); c.scale.set(0.07 * size, 0.07 * size, 0.1 * size);
  const d = new THREE.Mesh(unit, m1); d.scale.set(0.14 * size, 0.14 * size, 0.02); d.rotation.z = Math.PI / 4;
  f.add(a, b, c, d);
  f.visible = false;
  return f;
}

export function buildWeaponModel(id) {
  const def = WEAPONS.find((w) => w.id === id);
  const g = new THREE.Group();
  const parts = {};
  let muzzle;
  const DK = 0x26282c, DK2 = 0x1a1b1e, GR = 0x3c3f45, TAN = 0x6f5d3d, WOOD = 0x6a4527;
  const originalModelIds = new Set(['ar','sniper','shotgun','smg','pistol']);
  if (!originalModelIds.has(id)) {
    muzzle = buildExtraWeaponShape(id, g, parts);
  } else if ((def.modelType || id) === 'ar') {
    bx(g, 0.07, 0.1, 0.36, 0, 0, 0, DK);
    bx(g, 0.05, 0.03, 0.2, 0, 0.065, -0.02, DK2);
    bx(g, 0.07, 0.07, 0.26, 0, -0.005, -0.31, TAN);
    bx(g, 0.074, 0.02, 0.26, 0, 0.038, -0.31, DK2);
    bx(g, 0.022, 0.022, 0.2, 0, 0.01, -0.54, DK2);
    bx(g, 0.04, 0.04, 0.07, 0, 0.01, -0.66, DK2);
    bx(g, 0.012, 0.04, 0.012, 0, 0.065, -0.58, DK2);
    bx(g, 0.01, 0.03, 0.012, 0.018, 0.07, 0.1, DK2); bx(g, 0.01, 0.03, 0.012, -0.018, 0.07, 0.1, DK2);
    bx(g, 0.035, 0.04, 0.12, 0, 0.012, 0.22, DK2);
    bx(g, 0.055, 0.1, 0.2, 0, -0.015, 0.32, GR);
    bx(g, 0.045, 0.11, 0.05, 0, -0.1, 0.1, DK2, [0.3, 0, 0]);
    const mag = new THREE.Group(); mag.position.set(0, -0.13, -0.08); g.add(mag);
    bx(mag, 0.045, 0.16, 0.075, 0, 0, 0, 0x202225, [-0.12, 0, 0]);
    bx(mag, 0.04, 0.02, 0.07, 0, 0.08, 0, 0x8a6a2a);
    parts.mag = mag; muzzle = new THREE.Vector3(0, 0.01, -0.72);
    arms(g, [0.0, -0.15, 0.1], [0, -0.07, -0.34]);
  } else if ((def.modelType || id) === 'smg') {
    bx(g, 0.06, 0.09, 0.28, 0, 0, 0, DK);
    bx(g, 0.052, 0.055, 0.15, 0, 0, -0.22, GR);
    bx(g, 0.02, 0.02, 0.1, 0, 0.005, -0.35, DK2);
    bx(g, 0.032, 0.032, 0.05, 0, 0.005, -0.41, DK2);
    bx(g, 0.012, 0.035, 0.012, 0, 0.06, -0.3, DK2);
    bx(g, 0.01, 0.03, 0.012, 0.016, 0.06, 0.08, DK2); bx(g, 0.01, 0.03, 0.012, -0.016, 0.06, 0.08, DK2);
    bx(g, 0.04, 0.07, 0.17, 0, 0.0, 0.22, GR);
    bx(g, 0.04, 0.1, 0.045, 0, -0.085, 0.09, DK2, [0.25, 0, 0]);
    bx(g, 0.04, 0.08, 0.04, 0, -0.07, -0.22, DK2);
    const mag = new THREE.Group(); mag.position.set(0, -0.14, -0.04); g.add(mag);
    bx(mag, 0.036, 0.2, 0.05, 0, 0, 0, 0x202225);
    bx(mag, 0.032, 0.02, 0.045, 0, 0.1, 0, 0xc2762a);
    parts.mag = mag; muzzle = new THREE.Vector3(0, 0.005, -0.44);
    arms(g, [0, -0.145, 0.09], [0, -0.12, -0.22]);
  } else if ((def.modelType || id) === 'shotgun') {
    bx(g, 0.065, 0.09, 0.3, 0, 0, 0, DK);
    bx(g, 0.04, 0.04, 0.6, 0, 0.022, -0.44, DK2);
    bx(g, 0.034, 0.034, 0.46, 0, -0.025, -0.38, DK2);
    bx(g, 0.012, 0.025, 0.012, 0, 0.055, -0.72, DK2);
    bx(g, 0.06, 0.1, 0.3, 0, -0.025, 0.3, WOOD, [-0.06, 0, 0]);
    bx(g, 0.045, 0.1, 0.05, 0, -0.095, 0.1, WOOD, [0.3, 0, 0]);
    bx(g, 0.05, 0.015, 0.1, 0, 0.05, 0.04, DK2);
    const pump = new THREE.Group(); pump.position.set(0, -0.03, -0.32); g.add(pump);
    bx(pump, 0.06, 0.055, 0.17, 0, 0, 0, WOOD);
    bx(pump, 0.064, 0.02, 0.17, 0, -0.03, 0, DK2);
    parts.pump = pump; parts.pumpBase = pump.position.z;
    muzzle = new THREE.Vector3(0, 0.022, -0.76);
    const a = arms(g, [0, -0.15, 0.1], [0, -0.04, -0.32]);
    parts.arms = a;
    parts.leftHandFollow = true;
  } else if ((def.modelType || id) === 'sniper') {
    bx(g, 0.06, 0.09, 0.42, 0, 0, 0, DK);
    bx(g, 0.03, 0.03, 0.62, 0, 0.01, -0.52, DK2);
    bx(g, 0.05, 0.05, 0.14, 0, 0.01, -0.86, DK2);
    bx(g, 0.07, 0.025, 0.1, 0, 0.01, -0.86, GR);
    // scope
    bx(g, 0.05, 0.05, 0.3, 0, 0.095, -0.06, 0x111214);
    bx(g, 0.062, 0.062, 0.05, 0, 0.095, -0.2, 0x111214);
    bx(g, 0.07, 0.07, 0.04, 0, 0.095, 0.1, 0x111214);
    bx(g, 0.05, 0.05, 0.008, 0, 0.095, -0.226, 0x3a6aa0);
    bx(g, 0.03, 0.03, 0.04, 0, 0.055, -0.15, DK2); bx(g, 0.03, 0.03, 0.04, 0, 0.055, 0.0, DK2);
    bx(g, 0.065, 0.11, 0.4, 0, -0.01, 0.36, 0x4a5236, [-0.04, 0, 0]);
    bx(g, 0.045, 0.1, 0.05, 0, -0.1, 0.11, DK2, [0.3, 0, 0]);
    bx(g, 0.01, 0.12, 0.01, 0.03, -0.1, -0.5, DK2, [0, 0, 0.4]); bx(g, 0.01, 0.12, 0.01, -0.03, -0.1, -0.5, DK2, [0, 0, -0.4]);
    const mag = new THREE.Group(); mag.position.set(0, -0.08, -0.02); g.add(mag);
    bx(mag, 0.04, 0.08, 0.07, 0, 0, 0, 0x202225);
    parts.mag = mag;
    const bolt = new THREE.Group(); bolt.position.set(0.04, 0.03, 0.08); g.add(bolt);
    bx(bolt, 0.07, 0.016, 0.016, 0.035, 0, 0, GR);
    bx(bolt, 0.03, 0.03, 0.03, 0.08, -0.01, 0, 0x888888);
    parts.bolt = bolt; parts.boltBase = bolt.position.z;
    muzzle = new THREE.Vector3(0, 0.01, -0.94);
    arms(g, [0, -0.15, 0.11], [0, -0.06, -0.3]);
  } else {
    // pistol
    bx(g, 0.045, 0.055, 0.24, 0, 0.03, -0.02, 0x3a3d44);
    bx(g, 0.04, 0.04, 0.22, 0, -0.01, -0.01, DK);
    bx(g, 0.022, 0.022, 0.04, 0, 0.032, -0.155, DK2);
    bx(g, 0.04, 0.12, 0.06, 0, -0.07, 0.085, DK2, [0.18, 0, 0]);
    bx(g, 0.01, 0.02, 0.012, 0, 0.065, -0.12, 0x111111);
    bx(g, 0.01, 0.02, 0.012, 0.014, 0.065, 0.085, 0x111111); bx(g, 0.01, 0.02, 0.012, -0.014, 0.065, 0.085, 0x111111);
    bx(g, 0.035, 0.015, 0.05, 0, -0.035, -0.04, DK2);
    const mag = new THREE.Group(); mag.position.set(0, -0.11, 0.095); g.add(mag);
    bx(mag, 0.032, 0.09, 0.045, 0, 0, 0, 0x202225, [0.18, 0, 0]);
    parts.mag = mag;
    muzzle = new THREE.Vector3(0, 0.032, -0.18);
    bx(g, 0.06, 0.07, 0.1, 0, -0.1, 0.1, GLOVE);
    bx(g, 0.045, 0.02, 0.06, 0, -0.06, 0.12, SKIN);
    bx(g, 0.075, 0.075, 0.55, 0.02, -0.14, 0.42, SLEEVE, [0.3, -0.05, 0]);
    bx(g, 0.07, 0.07, 0.09, -0.04, -0.12, 0.02, GLOVE);
    bx(g, 0.075, 0.075, 0.55, -0.1, -0.2, 0.3, SLEEVE, [0.3, -0.35, 0]);
  }
  const flash = mkFlash(def.muzzleSize);
  flash.position.copy(muzzle);
  g.add(flash);
  parts.flash = flash;
  parts.magBase = parts.mag ? parts.mag.position.clone() : null;
  return { group: g, parts, muzzle, def };
}

export function buildGrenadeModel() {
  const g = new THREE.Group();
  bx(g, 0.07, 0.1, 0.07, 0, 0, 0, 0x3a4a2a);
  bx(g, 0.075, 0.02, 0.075, 0, 0.04, 0, 0x555555);
  bx(g, 0.02, 0.04, 0.02, 0, 0.07, 0, 0x888888);
  bx(g, 0.03, 0.01, 0.07, 0.03, 0.065, 0, 0x888888);
  bx(g, 0.07, 0.07, 0.1, 0, -0.07, 0.04, GLOVE);
  bx(g, 0.075, 0.075, 0.5, 0.03, -0.14, 0.34, SLEEVE, [0.3, 0, 0]);
  return g;
}
