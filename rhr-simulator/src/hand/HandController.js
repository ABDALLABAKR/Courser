// Places and poses the hand from the physics result (automatic mode) or from the
// user's joint sliders (manual mode), with smooth transitions.
import * as THREE from 'three';
import { HandRig, relaxedPose, lerpPose, clonePose } from './HandRig.js';
import { MODES } from '../modes/modes.js';

const D2R = Math.PI / 180;
const V3 = (a) => new THREE.Vector3(...a);

export class HandController {
  constructor(rig) {
    this.rig = rig;
    this.cur = relaxedPose();
    this.first = true;
    this.notes = [];
    this.auto = null;
  }

  /** Which rule is in effect (the user's choice, or the mode's natural rule). */
  rule(state, res) {
    let r = state.hand.rule === 'auto' ? MODES[state.mode].rule : state.hand.rule;
    if (r === 'grip' && !res.hand.grip) r = 'three';
    if (r === 'three' && !res.hand.three) r = res.hand.grip ? 'grip' : null;
    return r;
  }

  /** Target pose / rotation / position from the physics (automatic mode). */
  solve(state, res) {
    const rig = this.rig, S = state.hand.scale;
    const rule = this.rule(state, res);
    this.notes = [];
    if (!rule) return null;
    if (rule === 'three') {
      const t = res.hand.three;
      const A = V3(t.thumb), B = V3(t.index);
      let theta = A.angleTo(B) / D2R;
      const parallel = !!t.parallel || theta < 0.5 || theta > 179.5;
      if (parallel) theta = 90;
      const sol = rig.threeFinger(theta, parallel);
      let Bt = B.clone();
      if (parallel) {
        // index points along any direction ⟂ to the thumb; prefer one facing the viewer
        Bt = V3(state.view.toCamera).projectOnPlane(A);
        if (Bt.lengthSq() < 1e-6) Bt = new THREE.Vector3(0, 1, 0).projectOnPlane(A);
        this.notes.push(`${t.names[0]} ∥ ${t.names[1]}: sin θ = 0, so the cross product is zero — the middle finger is folded away.`);
      } else if (!sol.inRange) {
        this.notes.push(`θ = ${theta.toFixed(0)}° is beyond a comfortable thumb–index spread; the index finger lies in the ${t.names[0]}–${t.names[1]} plane on the ${t.names[1]} side and the middle finger still shows the exact ${t.names[0]} × ${t.names[1]} direction.`);
      }
      const q = HandRig.align(sol.dirs.thumb, sol.dirs.index, A, Bt);
      const anchor = V3(t.anchor).add(V3(state.hand.offset));
      const pos = anchor.sub(sol.anchor.clone().multiplyScalar(S).applyQuaternion(q));
      return { rule, pose: sol.pose, q, pos, sol };
    }
    const g = rig.grip();
    const G = res.hand.grip;
    const A = V3(G.axis).normalize();
    // roll about the axis: start from the direction toward the camera, then the user's roll
    let U = V3(state.view.toCamera).projectOnPlane(A);
    if (U.lengthSq() < 1e-6) U = new THREE.Vector3(0, 1, 0).projectOnPlane(A);
    U.normalize().applyAxisAngle(A, (155 + state.hand.gripRoll) * D2R);
    const q = HandRig.align(g.axis, g.wristDir, A, U);
    const pos = V3(G.center).add(V3(state.hand.offset)).sub(g.center.clone().multiplyScalar(S).applyQuaternion(q));
    if (!g.rightHanded) this.notes.push('Warning: the hand model is a left hand; re-rig it with --mirror.');
    return { rule, pose: g.pose, q, pos };
  }

  /**
   * blend: 0 = relaxed open hand, 1 = full right-hand-rule pose (timeline animation)
   */
  update(dt, state, res, blend, fade) {
    const rig = this.rig;
    if (!rig.loaded) return;
    const H = state.hand;
    rig.group.visible = H.visible && fade > 0.001;
    rig.scaler.scale.setScalar(H.scale);
    rig.setStyle({ tint: H.tint, roughness: H.roughness, normalStrength: H.normalStrength, sheen: H.sheen, opacity: H.opacity * fade });
    let target;
    if (H.control === 'manual') {
      if (!H.pose) H.pose = clonePose(this.cur);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(H.rotation[0] * D2R, H.rotation[1] * D2R, H.rotation[2] * D2R, 'XYZ'));
      target = { pose: H.pose, q, pos: V3(H.position) };
      this.notes = [];
    } else {
      const s = this.solve(state, res);
      this.auto = s;
      if (!s) { rig.group.visible = false; return; }
      target = { ...s, pose: lerpPose(relaxedPose(), s.pose, blend) };
    }
    const k = this.first || H.smoothing <= 0 ? 1 : 1 - Math.exp(-H.smoothing * dt);
    this.first = false;
    lerpPose(this.cur, target.pose, k, this.cur);
    rig.applyPose(this.cur);
    rig.group.quaternion.slerp(target.q, k);
    rig.group.position.lerp(target.pos, k);
  }

  /** Copy the current automatic placement into the manual controls. */
  toManual(state) {
    const H = state.hand;
    H.pose = clonePose(this.cur);
    const e = new THREE.Euler().setFromQuaternion(this.rig.group.quaternion, 'XYZ');
    H.rotation = [e.x / D2R, e.y / D2R, e.z / D2R].map((x) => Math.round(x * 10) / 10);
    H.position = this.rig.group.position.toArray().map((x) => Math.round(x * 1000) / 1000);
  }
}
