// Visual effects: instanced voxel particles, tracers, bullet decals, explosions.
import * as THREE from 'three';

const CAP = 1400;

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.density = 1;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);
    const n = CAP;
    this.p = {
      x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n),
      vx: new Float32Array(n), vy: new Float32Array(n), vz: new Float32Array(n),
      life: new Float32Array(n), max: new Float32Array(n), size: new Float32Array(n), size1: new Float32Array(n),
      grav: new Float32Array(n), drag: new Float32Array(n), bounce: new Uint8Array(n),
      r: new Float32Array(n), g: new Float32Array(n), b: new Float32Array(n),
      r1: new Float32Array(n), g1: new Float32Array(n), b1: new Float32Array(n),
    };
    this.cursor = 0;
    this.dummy = new THREE.Object3D();
    this.col = new THREE.Color();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, zero);

    // tracers
    this.tracers = [];
    const tg = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.9, fog: false }));
      m.visible = false; m.frustumCulled = false;
      scene.add(m);
      this.tracers.push({ m, life: 0 });
    }
    this.tcur = 0;
    // decals
    this.decals = [];
    const dg = new THREE.PlaneGeometry(0.16, 0.16);
    for (let i = 0; i < 70; i++) {
      const m = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({
        color: 0x0d0d0d, transparent: true, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, depthWrite: false,
      }));
      m.visible = false;
      scene.add(m);
      this.decals.push({ m, life: 0 });
    }
    this.dcur = 0;
    // lights
    this.flash = new THREE.PointLight(0xffc070, 0, 22, 2);
    scene.add(this.flash);
    this.flashT = 0;
    this.boom = new THREE.PointLight(0xff8a30, 0, 60, 1.6);
    scene.add(this.boom);
    this.boomT = 0;
    this.shake = 0;
  }

  setDensity(d) { this.density = d; }

  emit(x, y, z, vx, vy, vz, size, size1, life, c0, c1, grav, drag, bounce) {
    const p = this.p, i = this.cursor;
    this.cursor = (this.cursor + 1) % CAP;
    p.x[i] = x; p.y[i] = y; p.z[i] = z; p.vx[i] = vx; p.vy[i] = vy; p.vz[i] = vz;
    p.size[i] = size; p.size1[i] = size1; p.life[i] = life; p.max[i] = life;
    p.grav[i] = grav; p.drag[i] = drag; p.bounce[i] = bounce ? 1 : 0;
    this.col.set(c0); p.r[i] = this.col.r; p.g[i] = this.col.g; p.b[i] = this.col.b;
    this.col.set(c1 ?? c0); p.r1[i] = this.col.r; p.g1[i] = this.col.g; p.b1[i] = this.col.b;
  }

  // debris / sparks burst along a normal
  impact(pos, n, color) {
    const cnt = Math.max(2, Math.round(6 * this.density));
    const c = new THREE.Color(color).multiplyScalar(0.8);
    for (let i = 0; i < cnt; i++) {
      const s = 2 + Math.random() * 4;
      this.emit(pos.x, pos.y, pos.z,
        n.x * s + (Math.random() - 0.5) * 3, n.y * s + Math.random() * 2.5, n.z * s + (Math.random() - 0.5) * 3,
        0.05 + Math.random() * 0.05, 0.02, 0.5 + Math.random() * 0.4, c.getHex(), c.getHex(), 18, 0.5, true);
    }
    const sp = Math.max(1, Math.round(2 * this.density));
    for (let i = 0; i < sp; i++) {
      this.emit(pos.x, pos.y, pos.z, n.x * 6 + (Math.random() - 0.5) * 4, n.y * 6 + (Math.random() - 0.5) * 4, n.z * 6 + (Math.random() - 0.5) * 4,
        0.04, 0.01, 0.18, 0xffe9a0, 0xff9030, 5, 0.1, false);
    }
    // dust puff
    this.emit(pos.x, pos.y, pos.z, n.x * 0.8, n.y * 0.8 + 0.3, n.z * 0.8, 0.12, 0.35, 0.5, 0x999990, 0x666660, -0.5, 1.5, false);
  }

  blood(pos, dir, amount = 8) {
    const cnt = Math.max(3, Math.round(amount * this.density));
    for (let i = 0; i < cnt; i++) {
      const s = 1.5 + Math.random() * 3;
      this.emit(pos.x, pos.y, pos.z,
        dir.x * s * 0.4 + (Math.random() - 0.5) * 3, Math.random() * 3, dir.z * s * 0.4 + (Math.random() - 0.5) * 3,
        0.06 + Math.random() * 0.06, 0.03, 0.5 + Math.random() * 0.5, 0xaa1111, 0x550808, 16, 0.4, true);
    }
  }

  explosion(pos) {
    const d = this.density;
    const n = Math.round(46 * d);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * 1.2 - 0.2, s = 3 + Math.random() * 9;
      this.emit(pos.x, pos.y + 0.3, pos.z, Math.cos(a) * s * Math.cos(e), Math.sin(e) * s + 2, Math.sin(a) * s * Math.cos(e),
        0.5 + Math.random() * 0.5, 0.05, 0.45 + Math.random() * 0.45, 0xffe070, 0xe03a10, -1, 2.2, false);
    }
    const sm = Math.round(26 * d);
    for (let i = 0; i < sm; i++) {
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 4;
      this.emit(pos.x, pos.y + 0.5, pos.z, Math.cos(a) * s, 1 + Math.random() * 4, Math.sin(a) * s,
        0.5, 1.6 + Math.random() * 0.8, 1.3 + Math.random() * 1.2, 0x555555, 0x1c1c1c, -0.6, 1.2, false);
    }
    const db = Math.round(30 * d);
    for (let i = 0; i < db; i++) {
      const a = Math.random() * Math.PI * 2, s = 4 + Math.random() * 10;
      this.emit(pos.x, pos.y + 0.3, pos.z, Math.cos(a) * s, 5 + Math.random() * 8, Math.sin(a) * s,
        0.12 + Math.random() * 0.15, 0.08, 1 + Math.random() * 0.8, 0x7a6a50, 0x4a4030, 20, 0.2, true);
    }
    this.boom.position.copy(pos); this.boom.position.y += 1.5;
    this.boom.intensity = 60; this.boomT = 0.35;
  }

  muzzleLight(pos, intensity = 5) {
    this.flash.position.copy(pos);
    this.flash.intensity = intensity; this.flashT = 0.05;
  }

  tracer(a, b, color = 0xffe9a0, width = 0.025) {
    const t = this.tracers[this.tcur]; this.tcur = (this.tcur + 1) % this.tracers.length;
    const len = a.distanceTo(b);
    if (len < 0.5) return;
    t.m.visible = true; t.life = 0.07;
    t.m.position.copy(a).add(b).multiplyScalar(0.5);
    t.m.scale.set(width, width, len);
    t.m.lookAt(b);
    t.m.material.color.setHex(color);
    t.m.material.opacity = 0.85;
  }

  decal(pos, n) {
    const d = this.decals[this.dcur]; this.dcur = (this.dcur + 1) % this.decals.length;
    d.m.visible = true; d.life = 30;
    d.m.position.set(pos.x + n.x * 0.012, pos.y + n.y * 0.012, pos.z + n.z * 0.012);
    d.m.lookAt(pos.x + n.x, pos.y + n.y, pos.z + n.z);
    d.m.rotation.z += Math.random() * 3;
    d.m.material.opacity = 0.75;
  }

  clear() {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this.p.life.fill(0);
    for (let i = 0; i < CAP; i++) this.mesh.setMatrixAt(i, zero);
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const t of this.tracers) t.m.visible = false;
    for (const d of this.decals) d.m.visible = false;
    this.flash.intensity = 0; this.boom.intensity = 0; this.shake = 0;
  }

  update(dt, world) {
    const p = this.p, dm = this.dummy, mesh = this.mesh;
    const ic = mesh.instanceColor.array;
    for (let i = 0; i < CAP; i++) {
      if (p.life[i] <= 0) continue;
      p.life[i] -= dt;
      if (p.life[i] <= 0) {
        dm.position.set(0, -999, 0); dm.scale.set(0, 0, 0); dm.updateMatrix(); mesh.setMatrixAt(i, dm.matrix);
        continue;
      }
      const dr = Math.max(0, 1 - p.drag[i] * dt);
      p.vx[i] *= dr; p.vz[i] *= dr;
      p.vy[i] = p.vy[i] * (p.grav[i] > 0 ? 1 : dr) - p.grav[i] * dt;
      p.x[i] += p.vx[i] * dt; p.y[i] += p.vy[i] * dt; p.z[i] += p.vz[i] * dt;
      if (p.bounce[i] && p.y[i] < 0.03) {
        p.y[i] = 0.03; p.vy[i] = -p.vy[i] * 0.3; p.vx[i] *= 0.6; p.vz[i] *= 0.6;
      }
      const t = 1 - p.life[i] / p.max[i];
      let s = p.size[i] + (p.size1[i] - p.size[i]) * t;
      if (p.size1[i] <= p.size[i]) s = p.size[i] * (1 - t * 0.7);
      dm.position.set(p.x[i], p.y[i], p.z[i]);
      dm.scale.set(s, s, s);
      dm.rotation.set(t * 3 + i, t * 2, 0);
      dm.updateMatrix();
      mesh.setMatrixAt(i, dm.matrix);
      ic[i * 3] = p.r[i] + (p.r1[i] - p.r[i]) * t;
      ic[i * 3 + 1] = p.g[i] + (p.g1[i] - p.g[i]) * t;
      ic[i * 3 + 2] = p.b[i] + (p.b1[i] - p.b[i]) * t;
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    for (const t of this.tracers) {
      if (!t.m.visible) continue;
      t.life -= dt;
      if (t.life <= 0) t.m.visible = false; else t.m.material.opacity = t.life / 0.07 * 0.85;
    }
    for (const d of this.decals) {
      if (!d.m.visible) continue;
      d.life -= dt;
      if (d.life <= 0) d.m.visible = false; else if (d.life < 3) d.m.material.opacity = (d.life / 3) * 0.75;
    }
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.flash.intensity = 0; }
    if (this.boomT > 0) { this.boomT -= dt; this.boom.intensity = Math.max(0, this.boomT / 0.35) * 60; }
    void world;
  }
}
