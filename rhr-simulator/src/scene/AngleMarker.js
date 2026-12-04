// Curved θ marker between two vectors that share an origin.
import * as THREE from 'three';
import { Label } from './Label.js';

export class AngleMarker extends THREE.Group {
  constructor() {
    super();
    this.mat = new THREE.MeshBasicMaterial({ color: '#7c3aed', transparent: true, depthWrite: false });
    this.arc = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
    this.add(this.arc);
    this.label = new Label('θ');
    this.add(this.label);
    this.fade = 1;
    this._key = '';
  }

  /** a, b: current (smoothed) unit directions as THREE.Vector3. */
  update({ a, b, origin, show, deg }, style, halo) {
    const ang = a.angleTo(b);
    this.visible = show && style.visible && this.fade > 0.001 && ang > 0.01 && ang < Math.PI - 0.01;
    if (!this.visible) return;
    this.position.copy(origin);
    const key = [a.x, a.y, a.z, b.x, b.y, b.z, style.radius, style.thickness].map((x) => x.toFixed(4)).join();
    if (key !== this._key) {
      this._key = key;
      const n = new THREE.Vector3().crossVectors(a, b).normalize();
      const pts = [];
      const N = Math.max(8, Math.ceil(ang * 40));
      for (let i = 0; i <= N; i++) pts.push(a.clone().applyAxisAngle(n, (ang * i) / N).multiplyScalar(style.radius));
      this.arc.geometry.dispose();
      this.arc.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, style.thickness, 8, false);
      const mid = a.clone().applyAxisAngle(n, ang / 2).multiplyScalar(style.radius + style.labelSize * 0.9);
      this.label.position.copy(mid);
    }
    this.mat.color.set(style.color);
    this.mat.opacity = this.fade;
    this.label.visible = style.label;
    // the label always shows the exact physics angle, the arc eases toward it
    this.label.set(`θ = ${(deg ?? ang * 180 / Math.PI).toFixed(1)}°`, style.color, halo);
    this.label.setSize(style.labelSize);
    this.label.material.opacity = this.fade;
  }
}
