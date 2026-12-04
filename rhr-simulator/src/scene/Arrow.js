// A vector arrow with independently adjustable colour, length, thickness, arrowhead
// size, position offset, label, label size, visibility and opacity. Its direction
// eases toward the physics target so changes animate smoothly.
import * as THREE from 'three';
import { Label } from './Label.js';

const UP = new THREE.Vector3(0, 1, 0);
const shaftGeo = new THREE.CylinderGeometry(1, 1, 1, 24, 1);
shaftGeo.translate(0, 0.5, 0);
const headGeo = new THREE.ConeGeometry(1, 1, 32, 1);
headGeo.translate(0, 0.5, 0);

export class Arrow extends THREE.Group {
  constructor(name, labelText) {
    super();
    this.name = name;
    this.mat = new THREE.MeshStandardMaterial({ color: '#888', roughness: 0.35, metalness: 0.05, transparent: true });
    this.shaft = new THREE.Mesh(shaftGeo, this.mat);
    this.head = new THREE.Mesh(headGeo, this.mat);
    this.shaft.castShadow = this.head.castShadow = true;
    this.body = new THREE.Group();
    this.body.add(this.shaft, this.head);
    this.add(this.body);
    this.label = new Label(labelText);
    this.add(this.label);
    this.dir = new THREE.Vector3(1, 0, 0);
    this.target = new THREE.Vector3(1, 0, 0);
    this.origin = new THREE.Vector3();
    this.len = 1;
    this.targetLen = 1;
    this.fade = 1;          // timeline / step visibility factor 0..1
    this.labelFade = 1;
  }

  /** Called each frame with the physics target and the style settings. */
  update(dt, { dir, origin, magnitude, zero }, style, smoothing, labelText, halo) {
    if (dir) this.target.set(...dir).normalize();
    if (origin) this.origin.set(...origin);
    let L = style.length;
    if (style.scaleWithMagnitude && style.refMagnitude > 0) L = style.length * Math.min(4, Math.abs(magnitude ?? 1) / style.refMagnitude);
    this.targetLen = zero ? 0 : L;
    const k = smoothing > 0 ? 1 - Math.exp(-smoothing * dt) : 1;
    // slerp the direction (handles 180° flips by passing through a perpendicular)
    if (this.dir.dot(this.target) < -0.999) {
      const p = Math.abs(this.dir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      p.projectOnPlane(this.dir).normalize();
      this.dir.lerp(p, 0.15).normalize();
    }
    const q0 = new THREE.Quaternion().setFromUnitVectors(UP, this.dir);
    const q1 = new THREE.Quaternion().setFromUnitVectors(UP, this.target);
    q0.slerp(q1, k);
    this.dir.copy(UP).applyQuaternion(q0);
    this.len += (this.targetLen - this.len) * k;

    const vis = style.visible && this.fade > 0.001 && this.len > 1e-3;
    this.visible = vis;
    if (!vis) return;
    this.position.copy(this.origin).add(new THREE.Vector3(...style.offset));
    this.body.quaternion.copy(q0);
    const headLen = Math.min(this.len * 0.45, 0.32 * style.headSize);
    const headR = 0.12 * style.headSize;
    const shaftLen = Math.max(0.0001, this.len - headLen);
    this.shaft.scale.set(style.thickness, shaftLen, style.thickness);
    this.head.scale.set(headR, headLen, headR);
    this.head.position.y = shaftLen;
    this.mat.color.set(style.color);
    this.mat.opacity = style.opacity * this.fade;
    this.mat.depthWrite = this.mat.opacity > 0.98;
    // label just beyond the tip
    this.label.visible = style.label && this.labelFade > 0.01;
    this.label.position.copy(this.dir).multiplyScalar(this.len + style.labelSize * 0.75);
    this.label.set(labelText, style.color, halo);
    this.label.setSize(style.labelSize);
    this.label.material.opacity = this.fade * this.labelFade;
  }

  snap() { this.dir.copy(this.target); this.len = this.targetLen; }
}
