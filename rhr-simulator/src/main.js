// Application entry: wires the physics, the scene, the hand, the timeline and the UI
// together and runs the frame loop.
import 'katex/dist/katex.min.css';
import './styles.css';
import * as THREE from 'three';
import { defaults, switchMode, resetMode, serialize, deserialize, MODE_PRESETS, merge, clone } from './state.js';
import { compute } from './physics/physics.js';
import { MODES, MODE_ORDER } from './modes/modes.js';
import { Stage } from './scene/Stage.js';
import { FieldViz } from './scene/FieldViz.js';
import { Sources } from './scene/Sources.js';
import { Arrow } from './scene/Arrow.js';
import { AngleMarker } from './scene/AngleMarker.js';
import { HandRig } from './hand/HandRig.js';
import { HandController } from './hand/HandController.js';
import { Timeline } from './anim/Timeline.js';
import { InfoPanel } from './ui/InfoPanel.js';
import { Panels } from './ui/Panels.js';
import { TopBar, TimelineBar } from './ui/Bars.js';
import { Recorder, exportSize, saveBlob, readTextFile } from './export/Exporter.js';

const $ = (id) => document.getElementById(id);

/** Fetch {"glb": base64} and decode it; reports megabytes received. Null if absent. */
async function fetchGlbJson(url, onMB) {
  const r = await fetch(url);
  if (!r.ok) return null;
  const reader = r.body.getReader();
  const parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); n += value.length;
    onMB?.(n / 1048576);
  }
  const text = new TextDecoder().decode(await new Blob(parts).arrayBuffer());
  const bin = atob(JSON.parse(text).glb);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}
const DEG = 180 / Math.PI;

/** Which timeline group each vector belongs to. */
const VECTOR_GROUP = { I: 'current', B: 'bvec', F: 'force', v: 'velocity', r: 'probe', vxB: 'vxB' };
const VECTOR_LABEL = { I: 'I', B: 'B', F: 'F', v: 'v', r: 'r', vxB: 'v × B' };

class App {
  constructor() {
    this.state = defaults();
    this.stage = new Stage($('viewport'));
    this.timeline = new Timeline(this.state, this.stage);
    this.recorder = new Recorder(this.stage);

    const w = this.stage.world;
    this.field = new FieldViz();
    this.sources = new Sources();
    this.arrows = {};
    for (const k of Object.keys(VECTOR_GROUP)) { this.arrows[k] = new Arrow(k, VECTOR_LABEL[k]); w.add(this.arrows[k]); }
    this.angle = new AngleMarker();
    w.add(this.field, this.sources, this.angle);

    this.rig = new HandRig();
    w.add(this.rig.group);
    this.hand = new HandController(this.rig);

    this.info = new InfoPanel($('info'), this.state);
    this.panels = new Panels($('panel'), this);
    this.topbar = new TopBar($('topbar'), this);
    this.tlbar = new TimelineBar($('timeline'), this);

    this.timeline.onLoop = () => { this.resetParticle(); this.timeline.stepFade = {}; if (this.recordingTimeline) this.stopRecording(); };
    this.timeline.onEnd = () => { if (this.recordingTimeline) this.stopRecording(); };

    this.applyCameraForMode(0);
    this.bindKeys();
    this.bindPresentation();
    this.loadHand();
    this.clock = new THREE.Clock();
    this.lastSlow = 0;
    this.renderer = this.stage.renderer;
    this.renderer.setAnimationLoop(() => this.frame());
    window.app = this; // handy for the browser console
  }

  /* ------------------------------------------------------------ loading */

  async loadHand() {
    const el = $('loading');
    const base = import.meta.env.BASE_URL;
    const pct = el.querySelector('span');
    try {
      try {
        await this.rig.load(`${base}models/right-hand.glb`, (e) => { if (e.total) pct.textContent = `${Math.round((e.loaded / e.total) * 100)} %`; });
      } catch (glbErr) {
        // hosts that cannot serve .glb get the same bytes as base64 JSON: {"glb": "..."}
        const buf = await fetchGlbJson(`${base}models/right-hand.glb.json`, (mb) => { pct.textContent = `${mb.toFixed(1)} MB`; });
        if (!buf) throw glbErr;
        await this.rig.load(buf);
      }
      el.hidden = true;
    } catch (err) {
      el.classList.add('error');
      el.innerHTML = `<b>The hand model could not be loaded.</b><br>Expected <code>public/models/right-hand.glb</code> (see README → “Hand model”).<br><small>${String(err.message || err)}</small>`;
      console.error(err);
    }
  }

  /* ------------------------------------------------------------ actions used by the UI */

  changed() { this.dirty = true; }

  readout(folder, label, get) {
    const o = {};
    Object.defineProperty(o, 'v', { get, set() {}, enumerable: true });
    return folder.add(o, 'v').name(label).disable();
  }

  setMode(m) {
    if (!MODES[m] || this.recorder.active) return;
    if (m !== this.state.mode) switchMode(this.state, m);
    this.state.steps.index = 0;
    this.restart();
    this.applyCameraForMode(this.state.camera.transition);
    this.panels.build();
    document.title = `${MODES[m].name} — Right-Hand Rule Simulator`;
  }

  applyCameraForMode(duration) {
    const c = MODES[this.state.mode].camera;
    const d = new THREE.Vector3(...c.pos).sub(new THREE.Vector3(...c.target)).normalize();
    this.state.view.toCamera = d.toArray();
    this.stage.flyTo({ pos: c.pos, target: c.target, up: [0, 1, 0], zoom: 1 }, duration);
    if (this.state.camera.projection === 'orthographic') setTimeout(() => this.stage.fitOrtho(), duration * 1000 + 30);
  }

  modeView() { this.applyCameraForMode(this.state.camera.transition); }

  /** Re-aim the hand (and the markers on coils) at the current viewing direction. */
  faceCamera() {
    const c = this.stage.camera.position.clone().sub(this.stage.controls.target).normalize();
    this.state.view.toCamera = c.toArray();
  }

  togglePlay() {
    const A = this.state.anim;
    if (!A.playing && !A.loop && A.time >= A.duration - 1e-6) A.time = 0;
    A.playing = !A.playing;
    if (A.playing) this.setFrozen(false);
  }

  restart() {
    this.state.anim.time = 0;
    this.state.anim.playing = true;
    this.timeline.stepFade = {};
    this.setFrozen(false);
    this.resetParticle();
  }

  scrub(t) {
    this.state.anim.time = Math.max(0, Math.min(this.state.anim.duration, t));
    this.scrubbed = true;
    if (this.state.steps.active) this.setSteps(false);
  }

  setFrozen(v) {
    this.timeline.frozen = v;
    this.stage.controls.enabled = !v;
  }

  setSteps(v) {
    this.state.steps.active = v;
    this.state.steps.index = 0;
    this.timeline.stepFade = {};
    this.resetParticle();
    if (v) this.state.anim.playing = true;
  }

  step(d) {
    if (!this.state.steps.active) { this.setSteps(true); if (d < 0) return; return; }
    this.timeline.setStep(this.state.steps.index + d);
  }

  resetParticle() { this.pendingReset = true; }

  addKeyframe() { this.timeline.addKeyframe(this.state.anim.time); this.state.anim.keyframesEnabled = true; this.toast(`Keyframe added at ${this.state.anim.time.toFixed(2)} s`); }

  updateKeyframe() {
    const k = this.selectedKeyframe();
    if (!k) return this.toast('Select a keyframe on the timeline first.');
    k.values = this.timeline.capture();
    this.toast(`Keyframe at ${k.t.toFixed(2)} s updated`);
  }

  deleteKeyframe() {
    const i = this.timeline.selected;
    if (i < 0) return this.toast('Select a keyframe on the timeline first.');
    this.timeline.removeKeyframe(i);
  }

  selectedKeyframe() { return this.state.anim.keyframes[this.timeline.selected]; }

  /** Times at which objects of the current mode appear (ticks on the timeline). */
  sequenceMarks() {
    const out = [];
    const names = { source: 'Source', current: 'Current', field: 'Field', bvec: 'B', probe: 'P', velocity: 'v', angle: 'θ', hand: 'Hand', force: 'F', vxB: 'v × B', particleMotion: 'Motion' };
    for (const g of MODES[this.state.mode].groups) {
      const q = this.state.anim.seq[g];
      if (!q) continue;
      const t = q.appear ?? q.start;
      if (t !== undefined) out.push({ t, label: names[g] ?? g });
    }
    return out;
  }

  handToManual(rebuild) {
    this.hand.toManual(this.state);
    this.state.hand.control = 'manual';
    if (rebuild) this.panels.build();
  }

  setHideUI(v) {
    document.body.classList.toggle('hide-ui', v);
    this.stage.resize();
    if (v) this.toast('Interface hidden — press H to show it again', 2600);
  }

  presentation() {
    document.body.classList.add('presenting', 'hide-ui');
    const el = document.documentElement;
    el.requestFullscreen?.().catch(() => {});
    this.info.lastHtml = '';
    this.stage.resize();
  }

  exitPresentation() {
    document.body.classList.remove('presenting', 'hide-ui');
    if (document.fullscreenElement) document.exitFullscreen?.();
    this.info.lastHtml = '';
    this.stage.resize();
  }

  bindPresentation() {
    $('exit-present').addEventListener('click', () => this.exitPresentation());
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && document.body.classList.contains('presenting')) this.exitPresentation();
    });
  }

  /* ------------------------------------------------------------ export */

  exportSizeText() {
    const [w, h] = exportSize(this.stage, this.state.export.resolution, this.state.appearance.aspect);
    return `${w} × ${h} px`;
  }

  fileSaved(url, blob, name) {
    this.toast(`Saved <b>${name}</b> — <a href="${url}" download="${name}" target="_blank" rel="noopener">open the file</a> if your browser did not download it.`, 8000, true);
  }

  screenshot() {
    const [w, h] = exportSize(this.stage, this.state.export.resolution, this.state.appearance.aspect);
    const transparent = this.state.export.transparent || this.state.appearance.background === 'transparent';
    const canvas = this.stage.renderAt(w, h, transparent);
    canvas.toBlob((blob) => {
      if (!blob) return this.toast('This browser could not create the image.');
      saveBlob(blob, `rhr-${this.state.mode}-${w}x${h}.png`, (u, b, n) => this.fileSaved(u, b, n), (m) => this.toast(m, 5000));
    }, 'image/png');
  }

  toggleRecording() { if (this.recorder.active) this.stopRecording(); else this.startRecording(); }

  startRecording() {
    const E = this.state.export;
    let [w, h] = exportSize(this.stage, E.resolution, this.state.appearance.aspect);
    w -= w % 2; h -= h % 2;
    try {
      if (E.recordTimeline) { this.restart(); this.state.steps.active = false; this.recordingTimeline = true; }
      this.recorder.start({
        width: w, height: h, fps: E.fps, bitrateMbps: E.bitrate,
        onStop: (blob, ext) => {
          this.recordingTimeline = false;
          document.body.classList.remove('recording');
          saveBlob(blob, `rhr-${this.state.mode}-${w}x${h}.${ext}`, (u, b, n) => this.fileSaved(u, b, n), (m) => this.toast(m, 5000));
          this.panels.build();
        },
      });
      document.body.classList.add('recording');
      this.toast(`Recording ${w} × ${h} at ${E.fps} fps${E.recordTimeline ? ' — stops at the end of the timeline' : ''}…`, 3000);
      this.panels.build();
    } catch (err) {
      this.recordingTimeline = false;
      this.toast(String(err.message || err), 6000);
    }
  }

  stopRecording() { this.recordingTimeline = false; this.recorder.stop(); }

  saveConfig() {
    this.state.camera.current = { ...this.stage.getCameraState() };
    const text = serialize(this.state);
    saveBlob(new Blob([text], { type: 'application/json' }), `rhr-${this.state.mode}.json`, (u, b, n) => this.fileSaved(u, b, n), (m) => this.toast(m, 5000));
  }

  loadConfig() {
    const input = $('file');
    input.value = '';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      try {
        const next = deserialize(await readTextFile(f));
        this.replaceState(next);
        if (next.camera.current) this.stage.flyTo(next.camera.current, this.state.camera.transition);
        this.toast(`Loaded ${f.name}`);
      } catch (err) {
        this.toast(`Could not load ${f.name}: ${err.message}`, 6000);
      }
    };
    input.click();
  }

  /** Swap in a whole new state while keeping every component's reference valid. */
  replaceState(next) {
    const s = this.state;
    for (const k of Object.keys(s)) delete s[k];
    Object.assign(s, next);
    if (!s.view) s.view = { toCamera: [0.5, 0.35, 1] };
    this.stage.setProjection(s.camera.projection, s.camera.fov);
    this.timeline.selected = -1;
    this.timeline.stepFade = {};
    this.hand.first = true;
    this.resetParticle();
    this.panels.build();
    const c = MODES[s.mode].camera;
    this.state.view.toCamera = new THREE.Vector3(...c.pos).sub(new THREE.Vector3(...c.target)).normalize().toArray();
  }

  resetModeValues() { resetMode(this.state); this.resetParticle(); this.panels.build(); }

  resetAll() {
    const mode = this.state.mode;
    const next = defaults();
    switchMode(next, mode);
    merge(next, clone(MODE_PRESETS[mode]));
    next.modeMemory = {};
    this.replaceState(next);
    this.applyCameraForMode(this.state.camera.transition);
    this.restart();
  }

  /* ------------------------------------------------------------ UI helpers */

  toast(html, ms = 2400, sticky = false) {
    const t = $('toast');
    t.innerHTML = html;
    t.hidden = false;
    clearTimeout(this._toastT);
    if (!sticky || ms) this._toastT = setTimeout(() => { t.hidden = true; }, ms);
  }

  bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, select, textarea, [contenteditable]')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (k === ' ') { e.preventDefault(); this.togglePlay(); }
      else if (k === 'h' || k === 'H') { this.setHideUI(!document.body.classList.contains('hide-ui')); if (document.body.classList.contains('presenting')) this.exitPresentation(); }
      else if (k === 'f' || k === 'F') { if (document.body.classList.contains('presenting')) this.exitPresentation(); else this.presentation(); }
      else if (k === 'Escape' && document.body.classList.contains('presenting')) this.exitPresentation();
      else if (k === 'ArrowRight') { e.preventDefault(); if (this.state.steps.active) this.step(1); else this.scrub(this.state.anim.time + 0.5); }
      else if (k === 'ArrowLeft') { e.preventDefault(); if (this.state.steps.active) this.step(-1); else this.scrub(this.state.anim.time - 0.5); }
      else if (k === 'k' || k === 'K') this.addKeyframe();
      else if (k === 'p' || k === 'P') this.screenshot();
      else if (k === 'r' || k === 'R') this.restart();
      else if (k === 'Delete' || k === 'Backspace') { if (this.timeline.selected >= 0) this.deleteKeyframe(); }
      else if (/^[1-5]$/.test(k)) this.setMode(MODE_ORDER[+k - 1]);
    });
  }

  /** Caption for the current moment: the step caption, or the last revealed stage of the sequence. */
  caption() {
    const s = this.state, steps = MODES[s.mode].steps;
    if (s.steps.active) return `<b>Step ${s.steps.index + 1} / ${steps.length}.</b> ${steps[s.steps.index].caption}`;
    let t0 = 0, cap = '';
    for (const st of steps) {
      let t = -1;
      for (const g of st.show) {
        const q = s.anim.seq[g];
        if (!q) continue;
        t = Math.max(t, g === 'hand' ? q.start + q.poseTime * 0.5 : (q.appear ?? q.start ?? 0));
      }
      if (t < 0) t = t0 + 1.6;
      t0 = t;
      if (s.anim.time + 1e-6 >= t) cap = st.caption;
    }
    return cap;
  }

  /* ------------------------------------------------------------ frame loop */

  frame() {
    const dt = Math.min(0.1, this.clock.getDelta());
    const s = this.state, st = this.stage, tl = this.timeline;

    const appKey = JSON.stringify(s.appearance);
    if (appKey !== this._appKey) { this._appKey = appKey; st.applyAppearance(s.appearance); this.info.lastHtml = ''; }

    if (tl.frozen) {                       // freeze frame: hold the image exactly
      st.render();
      this.slowUpdates();
      return;
    }

    st.stepTween(dt);
    st.controls.autoRotate = s.camera.autoRotate;
    st.controls.autoRotateSpeed = s.camera.autoRotateSpeed;
    if (!st.tween) st.controls.update(dt);

    const running = s.anim.playing;
    tl.tick(dt);
    if (s.anim.keyframesEnabled && s.anim.keyframes.length && (running || this.scrubbed)) tl.applyKeyframes();
    this.scrubbed = false;

    const res = compute(s);
    this.res = res;

    // visibility of each group (timeline sequence or step-by-step)
    const fade = {};
    for (const g of ['source', 'current', 'field', 'bvec', 'probe', 'velocity', 'angle', 'hand', 'force', 'vxB', 'labels']) fade[g] = tl.fade(g, dt);

    const dark = st.dark;
    const A = s.appearance;
    const labelColor = A.labelColor === 'auto' ? (dark ? '#f1f5f9' : '#111827') : A.labelColor;
    const halo = dark ? '#0b1020' : '#ffffff';

    // particle motion resets
    const pKey = JSON.stringify([s.velocity.dir, s.field.dir, s.charge.sign, s.particle.origin, s.mode]);
    const motionStarted = tl.started('particleMotion');
    let reset = this.pendingReset || pKey !== this._pKey || (s.mode === 'particle' && !motionStarted);
    this._pKey = pKey;
    this.pendingReset = false;

    this.field.fade = fade.field;
    this.field.update({ state: s, res, camera: st.camera, dt, running: running && tl.started('field') });

    this.sources.fade = { source: fade.source, current: fade.current, probe: fade.probe };
    this.sources.update(dt, {
      state: s, res, running, motionRunning: running && motionStarted, flowRunning: tl.started('current'),
      labelColor, halo, fadeVF: Math.min(fade.velocity, fade.force), resetParticle: reset,
    });

    // vectors
    const smoothing = s.hand.smoothing > 0 ? 9 : 0;
    for (const [k, arrow] of Object.entries(this.arrows)) {
      const vec = res.vectors[k];
      const group = VECTOR_GROUP[k];
      arrow.fade = vec ? fade[group] : 0;
      arrow.labelFade = fade.labels;
      if (!vec) { arrow.visible = false; continue; }
      let style = s.vectors[k];
      if (k === 'r' && vec.lengthScene) style = { ...style, length: vec.lengthScene };
      arrow.update(dt, vec, style, smoothing, VECTOR_LABEL[k], halo);
    }

    // angle θ
    const th = res.theta;
    this.angle.fade = fade.angle;
    if (th && this.arrows[th.a] && this.arrows[th.b]) {
      this.angle.update({ a: this.arrows[th.a].dir, b: this.arrows[th.b].dir, origin: new THREE.Vector3(...th.origin), show: true, deg: th.rad * DEG }, s.angle, halo);
    } else this.angle.visible = false;

    // hand
    this.hand.update(dt, s, res, tl.handBlend(dt), fade.hand);
    res.handNotes = this.hand.notes;

    st.render();
    this.slowUpdates();
  }

  /** UI updates that do not need to run every frame. */
  slowUpdates() {
    const now = performance.now();
    this.topbar.update();
    this.tlbar.update();
    if (now - this.lastSlow < 120 && !this.dirty) return;
    this.lastSlow = now;
    this.dirty = false;
    this.info.render(this.res);
    this.panels.refresh();
    const cap = $('caption');
    const text = this.state.appearance.caption ? this.caption() : '';
    if (cap.innerHTML !== text) cap.innerHTML = text;
    cap.hidden = !text;
  }
}

new App();
