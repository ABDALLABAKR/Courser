// Rigged right hand: loading, forward kinematics for every joint, right-hand-rule
// poses and the small inverse-kinematics solves that fit the hand to the vectors.
//
// Rig contract (produced by tools/rig_hand.py, documented in README):
//   bones named like WebXR hand joints, identity rest rotations, metres,
//   wrist at the origin, palm normal / finger axis / thumb side in asset.extras.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const FINGERS = ['index', 'middle', 'ring', 'pinky'];
const D2R = Math.PI / 180;

/** Joint ranges (degrees) used by the manual sliders and clamped in FK. */
export const LIMITS = {
  wrist: { flex: [-70, 80], dev: [-25, 35] },
  thumb: { abd: [-30, 80], opp: [-25, 75], roll: [-45, 70], mcp: [-15, 75], ip: [-20, 90] },
  finger: { spread: [-22, 22], mcp: [-30, 100], pip: [-5, 115], dip: [-10, 85] },
};

export function openPose() {
  const p = { wrist: { flex: 0, dev: 0 }, thumb: { abd: 0, opp: 0, roll: 0, mcp: 0, ip: 0 } };
  for (const f of FINGERS) p[f] = { spread: 0, mcp: 0, pip: 0, dip: 0 };
  return p;
}

export function relaxedPose() {
  const p = openPose();
  p.thumb = { abd: 5, opp: 10, roll: 0, mcp: 8, ip: 10 };
  FINGERS.forEach((f, i) => Object.assign(p[f], { mcp: 12 + i * 4, pip: 16 + i * 5, dip: 8 + i * 3 }));
  return p;
}

export const clonePose = (p) => JSON.parse(JSON.stringify(p));

export function lerpPose(a, b, t, out = clonePose(a)) {
  for (const k of Object.keys(b)) for (const j of Object.keys(b[k])) out[k][j] = a[k][j] + (b[k][j] - a[k][j]) * t;
  return out;
}

const V = (a) => new THREE.Vector3(...a);

export class HandRig {
  constructor() {
    this.group = new THREE.Group();      // world placement (position / rotation)
    this.group.name = 'Hand';
    this.scaler = new THREE.Group();     // uniform scale
    this.group.add(this.scaler);
    this.loaded = false;
    this.cache = new Map();
    this.pose = relaxedPose();
  }

  /** src: URL of a .glb, or the .glb bytes as an ArrayBuffer. */
  async load(src, onProgress) {
    const loader = new GLTFLoader();
    const gltf = src instanceof ArrayBuffer ? await loader.parseAsync(src, '') : await loader.loadAsync(src, onProgress);
    this.root = gltf.scene;
    this.scaler.add(this.root);
    const extras = gltf.parser.json.asset?.extras || {};
    this.n = V(extras.palmNormal || [0, 0, -1]).normalize();     // palm faces this way
    this.f = V(extras.fingerAxis || [0, 1, 0]).normalize();      // fingers point this way
    this.s = V(extras.thumbSide || [-1, 0, 0]).normalize();      // thumb side
    this.bones = {};
    this.root.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (o.isSkinnedMesh || o.isMesh) {
        this.mesh = o;
        o.frustumCulled = false;
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    const need = ['wrist', 'thumb-metacarpal', 'thumb-tip', ...FINGERS.map((f) => `${f}-finger-tip`)];
    for (const b of need) if (!this.bones[b]) throw new Error(`Hand model is missing bone "${b}". See README → Using your own hand model.`);
    this.setupMaterial();
    this.setupAxes();
    this.loaded = true;
    this.applyPose(this.pose);
    return this;
  }

  setupMaterial() {
    const old = this.mesh.material;
    const m = new THREE.MeshPhysicalMaterial({
      map: old.map || null,
      normalMap: old.normalMap || null,
      roughnessMap: old.roughnessMap || old.metalnessMap || null,
      metalness: 0,              // skin is a dielectric; the Meshy export marks it metallic
      roughness: 0.62,
      sheen: 0.35,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color('#ffd9c8'),
      specularIntensity: 0.45,
      side: THREE.FrontSide,
    });
    // The rig is a mirrored scan (left → right hand); mirroring flips the tangent
    // frame's handedness, so the normal map's X must flip too.
    m.normalScale = new THREE.Vector2(-1, 1);
    if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
    this.mesh.material = m;
    this.material = m;
    old.dispose?.();
  }

  setStyle({ tint, roughness, normalStrength, sheen, opacity }) {
    const m = this.material;
    if (!m) return;
    m.color.set(tint);
    m.roughness = roughness;
    m.normalScale.set(-normalStrength, normalStrength);
    m.sheen = sheen;
    m.transparent = opacity < 0.999;
    m.opacity = opacity;
    m.depthWrite = opacity > 0.98;
  }

  /** Rotation axes for every joint, in the rest (= parent) frame of each bone. */
  setupAxes() {
    const n = this.n, f = this.f, s = this.s, B = this.bones;
    const childDir = (bone) => {
      const c = bone.children.find((x) => x.isBone);
      return c ? c.position.clone().normalize() : f.clone();
    };
    const flexAxis = (d) => new THREE.Vector3().crossVectors(d, n).normalize();
    this.ax = { wristFlex: new THREE.Vector3().crossVectors(f, n).normalize(), wristDev: new THREE.Vector3().crossVectors(f, s).normalize() };
    for (const fi of FINGERS) {
      const p = B[`${fi}-finger-phalanx-proximal`], i = B[`${fi}-finger-phalanx-intermediate`], d = B[`${fi}-finger-phalanx-distal`];
      this.ax[fi] = { spread: s.clone().cross(n).negate().normalize(), mcp: flexAxis(childDir(p)), pip: flexAxis(childDir(i)), dip: flexAxis(childDir(d)) };
      // spread axis: positive spread moves the finger toward the thumb side
      const test = childDir(p).applyAxisAngle(this.ax[fi].spread, 0.1);
      if (test.dot(s) < childDir(p).dot(s)) this.ax[fi].spread.negate();
    }
    const tm = B['thumb-metacarpal'], tp = B['thumb-phalanx-proximal'], td = B['thumb-phalanx-distal'];
    const dm = childDir(tm), dp = childDir(tp), dd = childDir(td);
    // thumb flexion curls the tip across the palm toward the little finger
    const flexDir = n.clone().multiplyScalar(0.75).add(s.clone().multiplyScalar(-0.65)).normalize();
    const abd = n.clone().negate();
    const testA = dm.clone().applyAxisAngle(abd, 0.1);
    if (testA.dot(s) < dm.dot(s)) abd.negate();       // + abduction opens the thumb away from the index
    this.ax.thumb = {
      abd,
      opp: new THREE.Vector3().crossVectors(dm, n).normalize(),
      roll: dm.clone(),
      mcp: new THREE.Vector3().crossVectors(dp, flexDir).normalize(),
      ip: new THREE.Vector3().crossVectors(dd, flexDir).normalize(),
    };
  }

  /** Forward kinematics: write the joint angles (degrees) into the bones. */
  applyPose(p) {
    if (!this.loaded) return;
    const B = this.bones, A = this.ax, q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
    const clampv = (v, r) => Math.min(r[1], Math.max(r[0], v));
    B.wrist.quaternion.setFromAxisAngle(A.wristFlex, clampv(p.wrist.flex, LIMITS.wrist.flex) * D2R)
      .multiply(q.setFromAxisAngle(A.wristDev, clampv(p.wrist.dev, LIMITS.wrist.dev) * D2R));
    for (const f of FINGERS) {
      const a = A[f], j = p[f], L = LIMITS.finger;
      B[`${f}-finger-phalanx-proximal`].quaternion.setFromAxisAngle(a.spread, clampv(j.spread, L.spread) * D2R)
        .multiply(q.setFromAxisAngle(a.mcp, clampv(j.mcp, L.mcp) * D2R));
      B[`${f}-finger-phalanx-intermediate`].quaternion.setFromAxisAngle(a.pip, clampv(j.pip, L.pip) * D2R);
      B[`${f}-finger-phalanx-distal`].quaternion.setFromAxisAngle(a.dip, clampv(j.dip, L.dip) * D2R);
    }
    const t = p.thumb, L = LIMITS.thumb, at = A.thumb;
    B['thumb-metacarpal'].quaternion.setFromAxisAngle(at.abd, clampv(t.abd, L.abd) * D2R)
      .multiply(q.setFromAxisAngle(at.opp, clampv(t.opp, L.opp) * D2R))
      .multiply(q2.setFromAxisAngle(at.roll, clampv(t.roll, L.roll) * D2R));
    B['thumb-phalanx-proximal'].quaternion.setFromAxisAngle(at.mcp, clampv(t.mcp, L.mcp) * D2R);
    B['thumb-phalanx-distal'].quaternion.setFromAxisAngle(at.ip, clampv(t.ip, L.ip) * D2R);
    this.pose = p;
  }

  /** Model-space (metres) positions of the named bones for a pose, without moving the visible hand. */
  measure(pose, names) {
    const keep = this.pose;
    this.applyPose(pose);
    this.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    const out = {};
    const m = new THREE.Matrix4();
    for (const n of names) out[n] = new THREE.Vector3().setFromMatrixPosition(m.multiplyMatrices(inv, this.bones[n].matrixWorld));
    this.applyPose(keep);
    return out;
  }

  /* -------------------------------------------------------- right-hand-rule poses */

  /**
   * Three-finger rule: thumb, index and middle finger mutually arranged so that
   * thumb × index ∥ middle. `theta` (deg) is the angle wanted between thumb and index;
   * the thumb abduction is solved so the angle matches when anatomy allows.
   */
  threeFinger(theta, parallel = false) {
    const key = `3:${Math.round(theta * 2) / 2}:${parallel}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const pose = openPose();
    for (const f of ['ring', 'pinky']) Object.assign(pose[f], { mcp: 82, pip: 100, dip: 55 });
    pose.thumb = { abd: 20, opp: 8, roll: 0, mcp: 0, ip: 0 };
    // share wide angles between the index (spreads away) and the thumb, as real hands do
    pose.index.spread = -Math.max(0, Math.min(18, (theta - 55) * 0.55));
    pose.middle.spread = pose.index.spread * 0.4;
    const names = ['thumb-phalanx-proximal', 'thumb-tip', 'index-finger-phalanx-proximal', 'index-finger-tip', 'middle-finger-phalanx-proximal', 'middle-finger-tip'];
    const dirs = (P) => ({
      thumb: P['thumb-tip'].clone().sub(P['thumb-phalanx-proximal']).normalize(),
      index: P['index-finger-tip'].clone().sub(P['index-finger-phalanx-proximal']).normalize(),
      middle: P['middle-finger-tip'].clone().sub(P['middle-finger-phalanx-proximal']).normalize(),
    });
    // 1-D search on thumb abduction for the thumb–index angle
    let best = null;
    for (let a = LIMITS.thumb.abd[0]; a <= LIMITS.thumb.abd[1]; a += 1.5) {
      pose.thumb.abd = a;
      const d = dirs(this.measure(pose, names));
      const ang = d.thumb.angleTo(d.index) / D2R;
      const err = Math.abs(ang - theta);
      if (!best || err < best.err) best = { err, a, ang };
    }
    pose.thumb.abd = best.a;
    // middle finger: flex at the MCP until it points along thumb × index (the IK target)
    const D0 = dirs(this.measure(pose, names));
    const target = new THREE.Vector3().crossVectors(D0.thumb, D0.index).normalize();
    let bm = null;
    if (parallel) {
      Object.assign(pose.middle, { mcp: 85, pip: 100, dip: 55 });   // no force: middle finger tucked away
    } else {
      for (let m = 0; m <= 100; m += 2) {
        pose.middle.mcp = m;
        const d = dirs(this.measure(pose, names));
        const sc = d.middle.dot(target);
        if (!bm || sc > bm.sc) bm = { sc, m };
      }
      pose.middle.mcp = bm.m;
    }
    const P = this.measure(pose, names);
    const res = { pose, dirs: dirs(P), anchor: P['index-finger-phalanx-proximal'].clone(), achieved: best.ang, inRange: best.err < 2 };
    this.cache.set(key, res);
    return res;
  }

  /** Grip rule: fingers wrapped round an axis, thumb along it. */
  grip() {
    if (this.cache.has('grip')) return this.cache.get('grip');
    const pose = openPose();
    Object.assign(pose.index, { mcp: 70, pip: 98, dip: 55 });
    Object.assign(pose.middle, { mcp: 74, pip: 100, dip: 55 });
    Object.assign(pose.ring, { mcp: 78, pip: 102, dip: 55 });
    Object.assign(pose.pinky, { mcp: 82, pip: 104, dip: 55 });
    const chainNames = [];
    for (const f of FINGERS) for (const j of ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']) chainNames.push(`${f}-finger-${j}`);
    const all = [...chainNames, 'wrist', 'thumb-phalanx-proximal', 'thumb-tip'];
    const P = this.measure(pose, all);
    const axis = P['index-finger-phalanx-proximal'].clone().sub(P['pinky-finger-phalanx-proximal']).normalize();
    // circle fit (Kåsa) of the curled index/middle/ring joints in the plane ⟂ axis
    const u = new THREE.Vector3().copy(this.f).projectOnPlane(axis).normalize();
    const w = new THREE.Vector3().crossVectors(axis, u);
    const pts = [];
    for (const f of ['index', 'middle', 'ring']) for (const j of ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']) {
      const q = P[`${f}-finger-${j}`];
      pts.push([q.dot(u), q.dot(w), q.dot(axis)]);
    }
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0;
    for (const [x, y] of pts) { const z = x * x + y * y; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sxz += x * z; syz += y * z; sz += z; }
    const n = pts.length;
    const M = new THREE.Matrix3().set(sxx, sxy, sx, sxy, syy, sy, sx, sy, n);
    const sol = new THREE.Vector3(sxz, syz, sz).applyMatrix3(M.clone().invert());
    const cx = sol.x / 2, cy = sol.y / 2;
    const radius = Math.sqrt(sol.z + cx * cx + cy * cy);
    const along = pts.reduce((a, p) => a + p[2], 0) / n;
    const center = u.clone().multiplyScalar(cx).add(w.clone().multiplyScalar(cy)).add(axis.clone().multiplyScalar(along));
    // handedness check: curled fingers must circulate counter-clockwise about the thumb axis
    let circ = 0;
    const chain = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((j) => P[`index-finger-${j}`]);
    for (let k = 0; k < chain.length - 1; k++) {
      circ += new THREE.Vector3().crossVectors(chain[k].clone().sub(center), chain[k + 1].clone().sub(chain[k])).dot(axis);
    }
    this.isRightHand = circ > 0;
    if (!this.isRightHand) console.warn('[HandRig] curled fingers circulate clockwise about the thumb axis: the model is a LEFT hand. Re-run tools/rig_hand.py with --mirror.');
    // thumb IK: abduction / opposition so the thumb points along the grip axis
    pose.thumb = { abd: 0, opp: 0, roll: 25, mcp: 10, ip: 5 };
    let best = null;
    for (let a = LIMITS.thumb.abd[0]; a <= LIMITS.thumb.abd[1]; a += 3) {
      for (let o = LIMITS.thumb.opp[0]; o <= LIMITS.thumb.opp[1]; o += 3) {
        pose.thumb.abd = a; pose.thumb.opp = o;
        const T = this.measure(pose, ['thumb-phalanx-proximal', 'thumb-tip']);
        const d = T['thumb-tip'].clone().sub(T['thumb-phalanx-proximal']).normalize();
        // keep the thumb out of the fist: penalise a tip inside the grip cylinder
        const tipRel = T['thumb-tip'].clone().sub(center).projectOnPlane(axis).length();
        const sc = d.dot(axis) - (tipRel < radius * 0.9 ? 0.6 : 0);
        if (!best || sc > best.sc) best = { sc, a, o };
      }
    }
    pose.thumb.abd = best.a; pose.thumb.opp = best.o;
    const wristDir = P.wrist.clone().sub(center).projectOnPlane(axis).normalize();
    const res = { pose, axis, center, radius, wristDir, rightHanded: this.isRightHand };
    this.cache.set('grip', res);
    return res;
  }

  /**
   * World rotation mapping hand directions (a1, b1) onto world directions (a2, b2):
   * a1 → a2 exactly, b1 into the a2–b2 plane on the b2 side.
   */
  static align(a1, b1, a2, b2) {
    const basis = (a, b) => {
      const e1 = a.clone().normalize();
      const e2 = b.clone().sub(e1.clone().multiplyScalar(b.dot(e1)));
      if (e2.lengthSq() < 1e-10) e2.copy(new THREE.Vector3(0, 1, 0).cross(e1).lengthSq() > 1e-6 ? new THREE.Vector3(0, 1, 0).cross(e1) : new THREE.Vector3(1, 0, 0).cross(e1));
      e2.normalize();
      const e3 = new THREE.Vector3().crossVectors(e1, e2);
      return new THREE.Matrix4().makeBasis(e1, e2, e3);
    };
    const H = basis(a1, b1), W = basis(a2, b2);
    const R = W.multiply(H.transpose());
    return new THREE.Quaternion().setFromRotationMatrix(R);
  }
}
