// Magnetic field visualisation. Every field type is reduced to a list of directed
// paths (points in scene units, oriented along B), drawn as tubes, with animated
// arrowheads travelling along them. Fields along the viewing axis can be drawn
// as × (into the screen) and • (out of the screen) symbols.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loopField, traceLine } from '../physics/fields.js';
import { dirOf } from '../physics/physics.js';
import { add, scale, sub, cross, unit, anyPerp, len } from '../physics/vec.js';

const UP = new THREE.Vector3(0, 1, 0);
const coneGeo = new THREE.ConeGeometry(1, 2.4, 16);

function symbolTexture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke();
  if (kind === 'out') { g.beginPath(); g.arc(64, 64, 15, 0, Math.PI * 2); g.fill(); }
  else { g.beginPath(); g.moveTo(36, 36); g.lineTo(92, 92); g.moveTo(92, 36); g.lineTo(36, 92); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class FieldViz extends THREE.Group {
  constructor() {
    super();
    this.name = 'MagneticField';
    this.lineMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.5, transparent: true, depthWrite: false });
    this.tubes = new THREE.Mesh(new THREE.BufferGeometry(), this.lineMat);
    this.add(this.tubes);
    this.headMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.4, transparent: true });
    this.heads = new THREE.InstancedMesh(coneGeo, this.headMat, 1);
    this.heads.count = 0;
    this.add(this.heads);
    this.symTex = { in: symbolTexture('in'), out: symbolTexture('out') };
    this.symbols = new THREE.Group();
    this.add(this.symbols);
    this.paths = [];
    this.key = '';
    this.fade = 1;
    this.phase = 0;
  }

  /* ------------------------------------------------------------ path builders */

  uniformPaths(state, res) {
    const b = dirOf(state.field.dir);
    const n = Math.max(2, Math.round(state.field.density));
    const E = 2.4, half = 3.0;
    const c = res.origin || [0, 0, 0];
    const e1 = anyPerp(b), e2 = cross(b, e1);
    const out = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const u = -E + (2 * E * i) / (n - 1), w = -E + (2 * E * j) / (n - 1);
      const p0 = add(add(c, scale(e1, u)), scale(e2, w));
      out.push({ pts: [add(p0, scale(b, -half)), add(p0, scale(b, half))], closed: false });
    }
    return out;
  }

  wirePaths(state, res) {
    const u = dirOf(state.current.dir);
    const d = Math.max(1, state.field.density);
    const nR = Math.min(6, 2 + Math.floor(d / 3));
    const nP = Math.max(1, Math.min(5, Math.round(d / 2)));
    const foot = res.origin;
    const e1 = anyPerp(u), e2 = cross(u, e1);
    const out = [];
    for (let k = 0; k < nP; k++) {
      const along = (k - (nP - 1) / 2) * 1.1;
      const c = add(foot, scale(u, along));
      for (let i = 0; i < nR; i++) {
        const r = 0.45 + i * (1.75 / Math.max(1, nR - 1));
        const pts = [];
        const N = 72;
        for (let s = 0; s <= N; s++) {
          const a = (2 * Math.PI * s) / N;
          pts.push(add(c, add(scale(e1, r * Math.cos(a)), scale(e2, r * Math.sin(a)))));
        }
        out.push({ pts, closed: true });
      }
    }
    return out;
  }

  coilPaths(state, res, kind) {
    const C = kind === 'solenoid' ? state.solenoid : state.loop;
    const mpu = state.scale[kind];
    const a = dirOf(C.axis);
    const I = C.current * (C.sense >= 0 ? 1 : -1);
    const R = C.radius;
    let rings;
    if (kind === 'solenoid') {
      const n = Math.max(2, Math.min(C.turns, 40));   // field-line shape: ≤40 equivalent rings carrying the same ampere-turns
      rings = Array.from({ length: n }, (_, i) => ({ z: -C.length / 2 + (C.length * (i + 0.5)) / n, I: (I * C.turns) / n }));
    } else rings = [{ z: 0, I }];
    const field = (p) => {
      let B = [0, 0, 0];
      for (const r of rings) B = add(B, loopField(p, scale(a, r.z), a, R, r.I));
      return B;
    };
    const size = kind === 'solenoid' ? Math.max(C.length, 2 * R) : 2 * R;
    const bound = size * (kind === 'solenoid' ? 1.15 : 1.9);
    const step = R / (kind === 'solenoid' ? 9 : 14);
    const d = Math.max(1, state.field.density);
    const nAz = d >= 7 ? 4 : 2;
    const nS = Math.max(2, Math.round(d * 0.75));
    const e1 = anyPerp(a);
    const out = [];
    for (let k = 0; k < nAz; k++) {
      const dir = rotateAbout(e1, a, (Math.PI * 2 * k) / nAz);
      for (let i = 0; i < nS; i++) {
        const rho = R * (0.06 + (0.84 * (i + 0.5)) / nS);
        const seed = scale(dir, rho);
        const opts = { step, bound, maxSteps: 2400 };
        const fwd = traceLine(field, seed, { ...opts, dir: 1 });
        let pts, closed = false;
        if (fwd.closed) { pts = fwd; closed = true; } else {
          const bwd = traceLine(field, seed, { ...opts, dir: -1 });
          pts = bwd.slice(1).reverse().concat(fwd);
        }
        out.push({ pts: pts.map((p) => add(C.pos, scale(p, 1 / mpu))), closed });
      }
    }
    return out;
  }

  /* ------------------------------------------------------------ rebuild / update */

  build(paths, thickness) {
    this.paths = paths.filter((p) => p.pts.length > 1).map((p) => {
      const v = p.pts.map((q) => new THREE.Vector3(...q));
      const cum = [0];
      for (let i = 1; i < v.length; i++) cum.push(cum[i - 1] + v[i].distanceTo(v[i - 1]));
      return { v, cum, total: cum[cum.length - 1], closed: p.closed };
    });
    const geos = [];
    for (const p of this.paths) {
      if (p.total < 1e-4) continue;
      let cp = decimate(p.v, 0.05);
      if (p.closed && cp.length > 3 && cp[0].distanceTo(cp[cp.length - 1]) < 0.06) cp = cp.slice(0, -1);
      const curve = p.v.length === 2 ? new THREE.LineCurve3(p.v[0], p.v[1]) : new THREE.CatmullRomCurve3(cp, p.closed, 'centripetal');
      const seg = Math.min(600, Math.max(2, Math.ceil(p.total / 0.05)));
      geos.push(new THREE.TubeGeometry(curve, seg, thickness, 6, p.closed));
    }
    this.tubes.geometry.dispose();
    this.tubes.geometry = geos.length ? mergeGeometries(geos) : new THREE.BufferGeometry();
    geos.forEach((g) => g.dispose());
  }

  /**
   * ctx: { state, res, camera, dt, running (indicators animate), symbolsActive }
   */
  update(ctx) {
    const { state, res, camera, dt } = ctx;
    const F = state.field;
    const mode = state.mode;
    const view = new THREE.Vector3();
    camera.getWorldDirection(view);
    let paths = null, key;
    const uniform = mode === 'conductor' || mode === 'particle';
    // ×/• symbols: automatic when B is within 25° of the viewing axis
    let symbols = false;
    if (uniform) {
      const b = new THREE.Vector3(...dirOf(F.dir));
      symbols = F.symbols === 'always' || (F.symbols === 'auto' && Math.abs(b.dot(view)) > Math.cos(25 * Math.PI / 180));
    }
    if (mode === 'wire') key = JSON.stringify(['w', state.current.dir, res.origin, F.density, F.lineThickness]);
    else if (uniform) key = JSON.stringify(['u', F.dir, res.origin, F.density, F.lineThickness]);
    else key = JSON.stringify([mode, state[mode], state.scale[mode], F.density, F.lineThickness]);
    if (key !== this.key) {
      this.key = key;
      if (mode === 'wire') paths = this.wirePaths(state, res);
      else if (uniform) paths = this.uniformPaths(state, res);
      else paths = this.coilPaths(state, res, mode);
      this.build(paths, F.lineThickness);
    }
    const show = F.showLines && this.fade > 0.001;
    this.lineMat.color.set(F.lineColor);
    this.lineMat.opacity = F.lineOpacity * this.fade;
    this.tubes.visible = show && !symbols;
    // arrowheads travelling along B
    if (ctx.running) this.phase += dt * F.indicatorSpeed * 0.6;
    const spacing = 1.4;
    let count = 0;
    const want = this.tubes.visible && F.indicators;
    if (want) {
      let total = 0;
      for (const p of this.paths) total += Math.max(1, Math.floor(p.total / spacing));
      if (this.heads.instanceMatrix.count < total) {
        this.remove(this.heads);
        this.heads.dispose();
        this.heads = new THREE.InstancedMesh(coneGeo, this.headMat, Math.ceil(total * 1.3));
        this.add(this.heads);
      }
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3(), tan = new THREE.Vector3();
      const hs = 0.055 * F.indicatorSize;
      s.set(hs, hs, hs);
      for (const p of this.paths) {
        const k = Math.max(1, Math.floor(p.total / spacing));
        for (let j = 0; j < k; j++) {
          let t = ((j + (this.phase % 1)) / k) * p.total;
          sampleAt(p, t, pos, tan);
          q.setFromUnitVectors(UP, tan);
          m.compose(pos, q, s);
          this.heads.setMatrixAt(count++, m);
        }
      }
      this.heads.instanceMatrix.needsUpdate = true;
    }
    this.heads.count = count;
    this.heads.visible = want;
    this.headMat.color.set(F.lineColor);
    this.headMat.opacity = Math.min(1, F.lineOpacity * 1.6) * this.fade;
    // symbols in the screen plane
    this.symbols.visible = show && symbols;
    if (this.symbols.visible) this.updateSymbols(state, res, camera, view);
  }

  updateSymbols(state, res, camera, view) {
    const F = state.field;
    const b = new THREE.Vector3(...dirOf(F.dir));
    const into = b.dot(view) > 0;
    const n = Math.max(2, Math.round(F.density) + 1);
    const key = `${n}:${into}:${F.symbolSize}`;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    if (this._symKey !== key) {
      this._symKey = key;
      this.symbols.clear();
      const mat = new THREE.SpriteMaterial({ map: into ? this.symTex.in : this.symTex.out, transparent: true, depthWrite: false });
      this._symMat = mat;
      for (let i = 0; i < n * n; i++) this.symbols.add(new THREE.Sprite(mat));
    }
    const E = 2.6, c = new THREE.Vector3(...(res.origin || [0, 0, 0]));
    // symbols lie in a plane through the field region, behind the objects
    c.addScaledVector(view, 1.2);
    let i = 0;
    for (const sp of this.symbols.children) {
      const a = i % n, bb = Math.floor(i / n); i++;
      sp.position.copy(c).addScaledVector(right, -E + (2 * E * a) / (n - 1)).addScaledVector(up, -E + (2 * E * bb) / (n - 1));
      sp.scale.setScalar(F.symbolSize);
    }
    this._symMat.color.set(F.lineColor);
    this._symMat.opacity = Math.min(1, F.lineOpacity * 1.7) * this.fade;
    this.symbolsInto = into;
  }
}

function sampleAt(p, t, pos, tan) {
  const c = p.cum;
  let lo = 0, hi = c.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (c[mid] <= t) lo = mid; else hi = mid; }
  const segLen = c[hi] - c[lo] || 1;
  const f = (t - c[lo]) / segLen;
  pos.copy(p.v[lo]).lerp(p.v[hi], f);
  tan.copy(p.v[hi]).sub(p.v[lo]).normalize();
}

function decimate(v, minDist) {
  const out = [v[0]];
  for (let i = 1; i < v.length - 1; i++) if (v[i].distanceTo(out[out.length - 1]) >= minDist) out.push(v[i]);
  out.push(v[v.length - 1]);
  return out.length >= 2 ? out : v;
}

function rotateAbout(v, k, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const kv = cross(k, v);
  const kd = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
  return [0, 1, 2].map((i) => v[i] * c + kv[i] * s + k[i] * kd * (1 - c));
}

export { len, sub, unit };
