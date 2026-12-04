// Renderer, cameras (perspective / orthographic), orbit controls with animated
// transitions, lighting & shadows, backgrounds, grid & axes, aspect framing and
// off-screen high-resolution rendering for export.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Label } from './Label.js';

export const BACKGROUNDS = { white: '#ffffff', black: '#000000', green: '#00b140', light: '#f4f6fb', dark: '#0b1020' };

export const VIEWS = {
  front: { pos: [0, 0, 1], up: [0, 1, 0] },
  back: { pos: [0, 0, -1], up: [0, 1, 0] },
  top: { pos: [0, 1, 0], up: [0, 0, -1] },
  bottom: { pos: [0, -1, 0], up: [0, 0, 1] },
  right: { pos: [1, 0, 0], up: [0, 1, 0] },
  left: { pos: [-1, 0, 0], up: [0, 1, 0] },
  iso: { pos: [0.62, 0.42, 0.66], up: [0, 1, 0] },
};

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class Stage {
  constructor(host) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.canvas = this.renderer.domElement;
    host.appendChild(this.canvas);

    this.scene = new THREE.Scene();
    this.world = new THREE.Group();
    this.scene.add(this.world);

    this.persp = new THREE.PerspectiveCamera(38, 1, 0.05, 200);
    this.ortho = new THREE.OrthographicCamera(-5, 5, 5, -5, -100, 200);
    this.camera = this.persp;
    this.persp.position.set(6.5, 4.6, 8.5);
    this.controls = new OrbitControls(this.persp, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = true;
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 60;

    // lights
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a94a8, 0.75);
    this.key = new THREE.DirectionalLight(0xffffff, 2.2);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    Object.assign(this.key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 60 });
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.02;
    this.fill = new THREE.DirectionalLight(0xdfe8ff, 0.55);
    this.fill.position.set(-6, 2, -4);
    this.scene.add(this.hemi, this.key, this.key.target, this.fill);

    // ground shadow catcher, grid, axes
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.16 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -3.2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
    this.grid = new THREE.GridHelper(16, 16, 0x9aa3b5, 0xd5dae4);
    this.grid.position.y = -3.19;
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.55;
    this.scene.add(this.grid);
    this.axes = this.makeAxes();
    this.scene.add(this.axes);

    this.tween = null;
    this.aspect = 'free';
    this.resize();
    new ResizeObserver(() => this.resize()).observe(host);
  }

  makeAxes() {
    const g = new THREE.Group();
    g.name = 'Axes';
    const mat = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.7 });
    const defs = [['X', [1, 0, 0], '#b91c1c'], ['Y', [0, 1, 0], '#15803d'], ['Z', [0, 0, 1], '#1d4ed8']];
    this.axisLabels = [];
    for (const [n, d, c] of defs) {
      const dir = new THREE.Vector3(...d);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 6.4, 8), mat(c));
      shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 16), mat(c));
      head.quaternion.copy(shaft.quaternion);
      head.position.copy(dir).multiplyScalar(3.28);
      const lab = new Label(n, { color: c, size: 0.3, italic: false });
      lab.position.copy(dir).multiplyScalar(3.62);
      const neg = new Label(`−${n}`, { color: c, size: 0.24, italic: false });
      neg.position.copy(dir).multiplyScalar(-3.5);
      this.axisLabels.push(lab, neg);
      g.add(shaft, head, lab, neg);
    }
    return g;
  }

  /* ------------------------------------------------------------- appearance */

  applyAppearance(a) {
    const bg = a.background === 'custom' ? a.customBg : BACKGROUNDS[a.background];
    this.transparent = a.background === 'transparent';
    this.scene.background = this.transparent ? null : new THREE.Color(bg);
    this.renderer.setClearColor(0x000000, this.transparent ? 0 : 1);
    this.host.classList.toggle('checker', this.transparent);
    this.bgColor = this.transparent ? '#ffffff' : bg;
    this.grid.visible = a.grid;
    this.axes.visible = a.axes;
    this.axisLabels.forEach((l) => (l.visible = a.axisLabels));
    this.hemi.intensity = a.ambient;
    this.key.intensity = a.key;
    const az = (a.keyAz * Math.PI) / 180, el = (a.keyEl * Math.PI) / 180;
    this.key.position.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(14);
    this.key.castShadow = a.shadows;
    this.ground.visible = a.ground && a.shadows;
    this.renderer.toneMappingExposure = a.exposure;
    if (a.aspect !== this.aspect) { this.aspect = a.aspect; this.resize(); }
  }

  /** Luminance-based label halo so labels read on any background. */
  get dark() {
    const c = new THREE.Color(this.bgColor);
    return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b < 0.4;
  }

  /* ------------------------------------------------------------- cameras */

  setProjection(kind, fov) {
    const target = this.controls.target.clone();
    const from = this.camera;
    const to = kind === 'orthographic' ? this.ortho : this.persp;
    this.persp.fov = fov;
    this.persp.updateProjectionMatrix();
    if (to === from) return;
    to.position.copy(from.position);
    to.up.copy(from.up);
    to.quaternion.copy(from.quaternion);
    this.camera = to;
    this.controls.object = to;
    this.controls.target.copy(target);
    this.fitOrtho();
    this.resize();
  }

  /** Match the orthographic frustum to what the perspective camera sees at the target. */
  fitOrtho() {
    const d = this.camera.position.distanceTo(this.controls.target);
    const h = Math.tan((this.persp.fov * Math.PI) / 360) * d;
    const asp = this.size ? this.size.w / this.size.h : 1;
    Object.assign(this.ortho, { top: h, bottom: -h, left: -h * asp, right: h * asp, zoom: 1 });
    this.ortho.updateProjectionMatrix();
  }

  getCameraState() {
    return { pos: this.camera.position.toArray(), target: this.controls.target.toArray(), up: this.camera.up.toArray(), zoom: this.camera.zoom };
  }

  /** Smoothly move to a camera state over `duration` seconds. */
  flyTo({ pos, target, up = [0, 1, 0], zoom = 1 }, duration = 0.9) {
    const c = this.camera;
    if (duration <= 0) {
      c.position.set(...pos); this.controls.target.set(...target); c.up.set(...up); c.zoom = zoom;
      c.updateProjectionMatrix(); this.controls.update();
      return;
    }
    // interpolate in spherical coordinates about the target for a natural arc
    this.tween = {
      t: 0, d: duration,
      p0: c.position.clone(), p1: new THREE.Vector3(...pos),
      t0: this.controls.target.clone(), t1: new THREE.Vector3(...target),
      u0: c.up.clone(), u1: new THREE.Vector3(...up),
      z0: c.zoom, z1: zoom,
    };
  }

  viewPreset(name, distance, duration) {
    const v = VIEWS[name];
    const t = this.controls.target.clone();
    const d = distance ?? Math.max(6, this.camera.position.distanceTo(t));
    const pos = new THREE.Vector3(...v.pos).normalize().multiplyScalar(d).add(t);
    this.flyTo({ pos: pos.toArray(), target: t.toArray(), up: v.up, zoom: this.camera.zoom }, duration);
  }

  /** Custom angles: azimuth about +Y from +Z, elevation above the XZ plane. */
  viewAngles(azDeg, elDeg, distance, duration) {
    const az = (azDeg * Math.PI) / 180, el = (elDeg * Math.PI) / 180;
    const t = this.controls.target.clone();
    const pos = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(distance).add(t);
    this.flyTo({ pos: pos.toArray(), target: t.toArray(), up: [0, 1, 0], zoom: this.camera.zoom }, duration);
  }

  stepTween(dt) {
    const tw = this.tween;
    if (!tw) return;
    tw.t = Math.min(1, tw.t + dt / tw.d);
    const k = ease(tw.t);
    const c = this.camera;
    const tgt = tw.t0.clone().lerp(tw.t1, k);
    // spherical blend of offsets
    const o0 = tw.p0.clone().sub(tw.t0), o1 = tw.p1.clone().sub(tw.t1);
    const r = THREE.MathUtils.lerp(o0.length(), o1.length(), k);
    const dir = slerpVec(o0.normalize(), o1.normalize(), k);
    c.position.copy(tgt).addScaledVector(dir, r);
    c.up.copy(slerpVec(tw.u0, tw.u1, k));
    c.zoom = THREE.MathUtils.lerp(tw.z0, tw.z1, k);
    c.updateProjectionMatrix();
    this.controls.target.copy(tgt);
    if (tw.t >= 1) this.tween = null;
  }

  /* ------------------------------------------------------------- sizing & render */

  resize() {
    if (this.lockSize) return; // fixed export size while recording
    const W = this.host.clientWidth || 1, H = this.host.clientHeight || 1;
    let w = W, h = H;
    const ratio = this.aspect === '16:9' ? 16 / 9 : this.aspect === '9:16' ? 9 / 16 : this.aspect === '1:1' ? 1 : null;
    if (ratio) { if (W / H > ratio) w = Math.round(H * ratio); else h = Math.round(W / ratio); }
    this.size = { w, h };
    this.renderer.setSize(w, h);
    Object.assign(this.canvas.style, { position: 'absolute', left: `${(W - w) / 2}px`, top: `${(H - h) / 2}px` });
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    const asp = w / h, hh = this.ortho.top;
    Object.assign(this.ortho, { left: -hh * asp, right: hh * asp });
    this.ortho.updateProjectionMatrix();
    this.onResize?.(w, h);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  /** Render one frame at an exact pixel size (export). Returns a canvas. */
  renderAt(width, height, transparent) {
    const r = this.renderer;
    const prev = { size: r.getSize(new THREE.Vector2()), ratio: r.getPixelRatio(), bg: this.scene.background, alpha: r.getClearAlpha(), grid: this.grid.visible };
    const cam = this.camera;
    const prevAspect = cam.aspect, prevOrtho = [this.ortho.left, this.ortho.right];
    r.setPixelRatio(1);
    r.setSize(width, height, false);
    if (cam.isPerspectiveCamera) { cam.aspect = width / height; } else {
      const hh = this.ortho.top; this.ortho.left = -hh * width / height; this.ortho.right = hh * width / height;
    }
    cam.updateProjectionMatrix();
    if (transparent) { this.scene.background = null; r.setClearColor(0, 0); this.ground.material.visible = false; this.grid.visible = false; }
    r.render(this.scene, cam);
    const out = document.createElement('canvas');
    out.width = width; out.height = height;
    out.getContext('2d').drawImage(this.canvas, 0, 0, width, height);
    // restore
    this.scene.background = prev.bg;
    r.setClearColor(0, prev.alpha);
    this.ground.material.visible = true;
    this.grid.visible = prev.grid;
    r.setPixelRatio(prev.ratio);
    r.setSize(prev.size.x, prev.size.y);
    if (cam.isPerspectiveCamera) cam.aspect = prevAspect; else [this.ortho.left, this.ortho.right] = prevOrtho;
    cam.updateProjectionMatrix();
    return out;
  }
}

function slerpVec(a, b, t) {
  const d = THREE.MathUtils.clamp(a.dot(b), -1, 1);
  if (d > 0.9995) return a.clone().lerp(b, t).normalize();
  const th = Math.acos(d) * t;
  const rel = b.clone().sub(a.clone().multiplyScalar(d));
  if (rel.lengthSq() < 1e-10) { // opposite: pick any perpendicular
    rel.set(0, 1, 0).projectOnPlane(a);
    if (rel.lengthSq() < 1e-6) rel.set(1, 0, 0).projectOnPlane(a);
  }
  rel.normalize();
  return a.clone().multiplyScalar(Math.cos(th)).add(rel.multiplyScalar(Math.sin(th)));
}
