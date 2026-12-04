// Physical objects: straight conductor / long wire, solenoid, current loop, probe
// point and the moving charged particle. Each animates its own charge carriers.
import * as THREE from 'three';
import { dirOf } from '../physics/physics.js';
import { anyPerp, cross } from '../physics/vec.js';
import { Label } from './Label.js';
import { Arrow } from './Arrow.js';

const dotGeo = new THREE.SphereGeometry(1, 12, 8);
const V3 = (a) => new THREE.Vector3(...a);

/** Charge carriers moving along a curve: conventional current (+) and optional electrons (−). */
class Carriers extends THREE.Group {
  constructor() {
    super();
    this.posMat = new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 0.6, transparent: true });
    this.negMat = new THREE.MeshStandardMaterial({ color: '#93c5fd', emissive: '#2563eb', emissiveIntensity: 0.6, transparent: true });
    this.pos = new THREE.InstancedMesh(dotGeo, this.posMat, 600);
    this.neg = new THREE.InstancedMesh(dotGeo, this.negMat, 600);
    this.add(this.pos, this.neg);
    this.phase = 0;
  }

  /** at(u) → point for u in [0,1) along the current direction. */
  update(dt, { at, count, size, speed, running, electrons, conventional = true, fade }) {
    if (running) this.phase += dt * speed;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(size, size, size), p = new THREE.Vector3();
    const n = Math.min(600, count);
    for (let i = 0; i < n; i++) {
      at(((i / n + this.phase) % 1 + 1) % 1, p);
      m.compose(p, q, s); this.pos.setMatrixAt(i, m);
      // electrons drift the opposite way, offset half a spacing
      at(((i / n + 0.5 / n - this.phase * 0.85) % 1 + 1) % 1, p);
      m.compose(p, q, s); this.neg.setMatrixAt(i, m);
    }
    this.pos.count = conventional ? n : 0;
    this.neg.count = electrons ? n : 0;
    this.pos.instanceMatrix.needsUpdate = this.neg.instanceMatrix.needsUpdate = true;
    this.posMat.opacity = this.negMat.opacity = fade;
  }
}

export class Sources extends THREE.Group {
  constructor() {
    super();
    this.copper = new THREE.MeshStandardMaterial({ color: '#c27c4e', metalness: 0.75, roughness: 0.32, transparent: true });
    // straight conductor
    this.rod = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1), this.copper);
    this.rod.castShadow = this.rod.receiveShadow = true;
    this.add(this.rod);
    this.rodCarriers = new Carriers();
    this.add(this.rodCarriers);
    // coil (solenoid helix or single loop)
    this.coil = new THREE.Mesh(new THREE.BufferGeometry(), this.copper);
    this.coil.castShadow = this.coil.receiveShadow = true;
    this.add(this.coil);
    this.coilCarriers = new Carriers();
    this.add(this.coilCarriers);
    this.coilKey = '';
    // probe point
    this.probe = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 16), new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.4, transparent: true }));
    this.probeLabel = new Label('P', { size: 0.3 });
    this.probe.add(this.probeLabel);
    this.probeLabel.position.set(0.18, 0.18, 0);
    this.add(this.probe);
    // charged particle
    this.particle = new THREE.Group();
    this.ballMat = new THREE.MeshPhysicalMaterial({ color: '#ef4444', roughness: 0.25, clearcoat: 0.6, transparent: true });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), this.ballMat);
    this.ball.castShadow = true;
    this.sign = new Label('+', { size: 0.3, italic: false });
    this.particle.add(this.ball, this.sign);
    this.add(this.particle);
    this.trailMat = new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, depthWrite: false });
    this.trail = new THREE.InstancedMesh(dotGeo, this.trailMat, 400);
    this.trail.count = 0;
    this.add(this.trail);
    this.instV = new Arrow('v(t)', 'v');
    this.instF = new Arrow('F(t)', 'F');
    this.add(this.instV, this.instF);
    this.trailPts = [];
    this.resetParticle([0, 0, 0], [1, 0, 0]);
    this.fade = { source: 1, current: 1, probe: 1 };
  }

  resetParticle(origin, dir) {
    this.pPos = V3(origin);
    this.pVel = V3(dir).normalize();
    this.trailPts = [];
    this.pTime = 0;
  }

  update(dt, ctx) {
    const { state, res, running, motionRunning } = ctx;
    const mode = state.mode;
    const f = this.fade;
    const C = state.current;
    // ----- straight conductor / wire
    const straight = mode === 'wire' || mode === 'conductor';
    this.rod.visible = straight && f.source > 0.001;
    if (straight) {
      const u = V3(dirOf(C.dir));
      const mpu = state.scale[mode];
      const L = mode === 'wire' ? 9 : state.conductor.length / mpu;
      const r = (state.conductor.thicknessMM / 1000 / 2) / mpu;
      const center = V3(mode === 'wire' ? res.origin : state.conductor.pos);
      this.rod.position.copy(center);
      this.rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), u);
      this.rod.scale.set(Math.max(r, 0.008), L, Math.max(r, 0.008));
      this.copper.color.set(state.conductor.color);
      this.copper.opacity = f.source;
      const start = center.clone().addScaledVector(u, -L / 2);
      this.rodCarriers.visible = C.flow || C.electronFlow;
      this.rodCarriers.update(dt, {
        at: (t, p) => p.copy(start).addScaledVector(u, t * L),
        count: Math.round(L * 2.2 * C.flowDensity), size: Math.max(r * 1.25, 0.035), speed: C.flowSpeed * 0.9 / L,
        running: running && ctx.flowRunning, electrons: C.electronFlow, conventional: C.flow, fade: f.current,
      });
    } else this.rodCarriers.visible = false;

    // ----- coil: solenoid helix or loop
    const coil = mode === 'solenoid' || mode === 'loop';
    this.coil.visible = coil && f.source > 0.001;
    this.coilCarriers.visible = coil && (C.flow || C.electronFlow);
    if (coil) {
      const K = state[mode];
      const mpu = state.scale[mode];
      const a = dirOf(K.axis);
      const e1 = anyPerp(a), e2 = cross(a, e1);
      const R = K.radius / mpu, len = mode === 'solenoid' ? K.length / mpu : 0;
      const turns = mode === 'solenoid' ? K.turns : 1;
      const wr = Math.max(0.012, (K.wireMM / 1000 / 2) / mpu);
      const sense = K.sense >= 0 ? 1 : -1;
      const c = V3(K.pos);
      // the helix winds counter-clockwise about +axis as it advances; current direction set by `sense`
      const helix = (t, p) => {
        const ang = 2 * Math.PI * turns * t;
        const z = mode === 'solenoid' ? -len / 2 + len * t : 0;
        return p.set(...e1).multiplyScalar(R * Math.cos(ang)).addScaledVector(V3(e2), R * Math.sin(ang)).addScaledVector(V3(a), z).add(c);
      };
      const key = JSON.stringify([mode, a, R, len, turns, wr, K.pos]);
      if (key !== this.coilKey) {
        this.coilKey = key;
        const curve = new THREE.Curve();
        curve.getPoint = (t, out = new THREE.Vector3()) => helix(t, out);
        this.coil.geometry.dispose();
        this.coil.geometry = new THREE.TubeGeometry(curve, Math.min(9000, Math.max(64, turns * 48)), wr, 10, mode === 'loop');
      }
      this.copper.color.set(K.color);
      this.copper.opacity = f.source;
      this.coilCarriers.update(dt, {
        at: (t, p) => helix(sense > 0 ? t : 1 - t, p),
        count: Math.round(turns * 2 * Math.PI * R * 1.6 * C.flowDensity), size: wr * 1.3,
        speed: (C.flowSpeed * 0.9) / Math.max(1, turns * 2 * Math.PI * R),
        running: running && ctx.flowRunning, electrons: C.electronFlow, conventional: C.flow, fade: f.current,
      });
    }

    // ----- probe point (wire: field point P; loop: on-axis point)
    const probeOn = (mode === 'wire' || (mode === 'loop' && Math.abs(state.loop.probeZ) > 1e-9)) && state.probe.visible;
    this.probe.visible = probeOn && f.probe > 0.001;
    if (this.probe.visible) {
      this.probe.position.set(...res.vectors.B.origin);
      this.probe.material.opacity = f.probe;
      this.probeLabel.material.opacity = f.probe;
      this.probeLabel.set('P', ctx.labelColor, ctx.halo);
    }

    // ----- charged particle
    const P = mode === 'particle';
    this.particle.visible = P && f.source > 0.001;
    this.trail.visible = P && state.charge.trail;
    this.instV.visible = this.instF.visible = false;
    if (P) this.updateParticle(dt, ctx, motionRunning);
  }

  /**
   * Motion under F = q v × B. The direction of motion is exact; the radius is drawn
   * at `visualRadius` scene units and one revolution takes 6 s / animSpeed (the real
   * radius and period are reported in the information panel).
   */
  updateParticle(dt, ctx, motionRunning) {
    const { state, res } = ctx;
    const ch = state.charge;
    const q = ch.sign;
    const B = V3(dirOf(state.field.dir));
    const m = res.motion;
    const origin = V3(state.particle.origin);
    if (ctx.resetParticle) this.resetParticle(state.particle.origin, dirOf(state.velocity.dir));
    const sinT = Math.sqrt(Math.max(0, 1 - Math.pow(this.pVel.dot(B), 2)));
    const omega = (2 * Math.PI / 6) * ch.animSpeed;           // visual angular speed
    const speed = sinT > 1e-3 ? (omega * ch.visualRadius) : omega * ch.visualRadius; // scene units / s
    if (motionRunning && !res.forceZero && state.field.mag > 0 && q !== 0) {
      // Ω = −(q/m) B → rotate v about −sign(q) B̂ (exact for a uniform field)
      const axis = B.clone().multiplyScalar(-Math.sign(q));
      const sub = 4;
      for (let i = 0; i < sub; i++) {
        this.pVel.applyAxisAngle(axis, (omega * dt) / sub);
        this.pPos.addScaledVector(this.pVel, (speed * dt) / sub);
      }
    } else if (motionRunning) {
      this.pPos.addScaledVector(this.pVel, speed * dt);       // F = 0: straight line
    }
    if (motionRunning) {
      this.pTime += dt;
      if (this.pPos.distanceTo(origin) > 9 || this.pTime > 60) this.resetParticle(state.particle.origin, dirOf(state.velocity.dir));
      this.trailPts.push(this.pPos.clone());
      if (this.trailPts.length > 360) this.trailPts.shift();
    }
    this.particle.position.copy(this.pPos);
    this.ball.scale.setScalar(ch.radius);
    const col = q >= 0 ? '#ef4444' : '#3b82f6';
    this.ballMat.color.set(col);
    this.ballMat.opacity = this.fade.source;
    this.sign.set(q >= 0 ? '+' : '−', '#ffffff', col);
    this.sign.setSize(ch.radius * 2.2);
    this.sign.position.set(0, 0, 0);
    // trail
    const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), s = new THREE.Vector3();
    const n = this.trailPts.length;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) / n;
      s.setScalar(0.022 + 0.02 * k);
      mm.compose(this.trailPts[i], qq, s);
      this.trail.setMatrixAt(i, mm);
    }
    this.trail.count = n;
    this.trail.instanceMatrix.needsUpdate = true;
    this.trailMat.color.set(col);
    this.trailMat.opacity = 0.55 * this.fade.source;
    // instantaneous v(t) and F(t) = q v(t) × B on the particle itself
    if (ch.showInstant) {
      const vs = { ...state.vectors.v, length: 0.9, labelSize: 0.24, offset: [0, 0, 0] };
      const fs = { ...state.vectors.F, length: 0.9, labelSize: 0.24, offset: [0, 0, 0] };
      const Fd = this.pVel.clone().cross(B).multiplyScalar(Math.sign(q));
      const zero = Fd.lengthSq() < 1e-10 || q === 0 || state.field.mag === 0;
      this.instV.fade = this.instF.fade = this.fade.source * ctx.fadeVF;
      this.instV.update(dt, { dir: this.pVel.toArray(), origin: this.pPos.toArray(), magnitude: 1 }, vs, 0, 'v', ctx.halo);
      this.instF.update(dt, { dir: zero ? [0, 1, 0] : Fd.normalize().toArray(), origin: this.pPos.toArray(), magnitude: 1, zero }, fs, 0, 'F', ctx.halo);
    }
  }
}
