// Top bar (modes and transport) and the timeline bar (scrubber and keyframes).
import { MODES, MODE_ORDER } from '../modes/modes.js';

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v);
  }
  for (const k of kids) e.append(k);
  return e;
};

const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 4.5h4.5v15H6zM13.5 4.5H18v15h-4.5z"/></svg>',
  restart: '<svg viewBox="0 0 24 24"><path d="M12 5V1.5L7 6.5l5 5V8a5 5 0 1 1-5 5H5a7 7 0 1 0 7-8z"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M6 5h2.5v14H6zM20 5v14L9.5 12z"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M15.5 5H18v14h-2.5zM4 5l10.5 7L4 19z"/></svg>',
  freeze: '<svg viewBox="0 0 24 24"><path d="M11 2h2v4.2l2.6-2.6 1.4 1.4-4 4V11h2.1l4-4 1.4 1.4-2.6 2.6H22v2h-4.1l2.6 2.6-1.4 1.4-4-4H13v2.1l4 4-1.4 1.4-2.6-2.6V22h-2v-4.1l-2.6 2.6L7 19.1l4-4V13H8.9l-4 4-1.4-1.4L6.1 13H2v-2h4.1L3.5 8.4 4.9 7l4 4H11V8.9l-4-4L8.4 3.5 11 6.1z"/></svg>',
  hide: '<svg viewBox="0 0 24 24"><path d="M3 4h18v12H3zm2 2v8h14V6zM8 18h8v2H8z"/></svg>',
  present: '<svg viewBox="0 0 24 24"><path d="M3 3h7v2H5v5H3zm11 0h7v7h-2V5h-5zM3 14h2v5h5v2H3zm16 0h2v7h-7v-2h5z"/></svg>',
  rec: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/></svg>',
  steps: '<svg viewBox="0 0 24 24"><path d="M3 18h5v-4h5v-4h5V6h3v2h-1v4h-5v4H10v4H3z"/></svg>',
  key: '<svg viewBox="0 0 24 24"><path d="M12 3l9 9-9 9-9-9z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7z"/></svg>',
};

const iconBtn = (name, title, onclick, extra = {}) => {
  const b = h('button', { class: 'ibtn', title, 'aria-label': title, onclick, ...extra });
  b.innerHTML = ICON[name];
  return b;
};

export class TopBar {
  constructor(el, app) {
    this.app = app;
    this.tabs = {};
    const brand = h('div', { class: 'brand' }, h('span', { class: 'logo' }, 'RHR'), h('span', {}, 'Right-Hand Rule Simulator'));
    const tabs = h('nav', { class: 'tabs', role: 'tablist' });
    MODE_ORDER.forEach((m, i) => {
      const b = h('button', { role: 'tab', title: `${MODES[m].title} (${i + 1})`, onclick: () => app.setMode(m) }, MODES[m].name);
      this.tabs[m] = b;
      tabs.append(b);
    });
    this.play = iconBtn('pause', 'Play / pause (Space)', () => app.togglePlay());
    this.stepsBtn = iconBtn('steps', 'Step-by-step mode', () => app.setSteps(!app.state.steps.active));
    this.prev = iconBtn('prev', 'Previous step (←)', () => app.step(-1));
    this.next = iconBtn('next', 'Next step (→)', () => app.step(1));
    this.stepLabel = h('span', { class: 'steplabel' });
    this.freeze = iconBtn('freeze', 'Freeze frame', () => app.setFrozen(!app.timeline.frozen));
    this.rec = iconBtn('rec', 'Start / stop video recording', () => app.toggleRecording(), { class: 'ibtn rec' });
    const transport = h('div', { class: 'transport' },
      iconBtn('restart', 'Restart (R)', () => app.restart()), this.play, this.freeze,
      h('span', { class: 'sep' }), this.stepsBtn, this.prev, this.stepLabel, this.next);
    const right = h('div', { class: 'right' }, this.rec,
      iconBtn('hide', 'Hide interface (H)', () => app.setHideUI(true)),
      iconBtn('present', 'Presentation mode — full screen (F)', () => app.presentation()));
    el.append(brand, tabs, transport, right);
  }

  update() {
    const s = this.app.state;
    for (const [m, b] of Object.entries(this.tabs)) b.setAttribute('aria-selected', m === s.mode);
    const playing = s.anim.playing;
    if (this._playing !== playing) { this._playing = playing; this.play.innerHTML = playing ? ICON.pause : ICON.play; }
    this.freeze.classList.toggle('on', this.app.timeline.frozen);
    this.stepsBtn.classList.toggle('on', s.steps.active);
    const n = MODES[s.mode].steps.length;
    this.stepLabel.textContent = s.steps.active ? `${s.steps.index + 1} / ${n}` : '';
    this.prev.disabled = !s.steps.active || s.steps.index === 0;
    this.next.disabled = s.steps.active && s.steps.index >= n - 1;
    this.rec.classList.toggle('on', this.app.recorder.active);
  }
}

export class TimelineBar {
  constructor(el, app) {
    this.app = app;
    this.time = h('span', { class: 'time' });
    this.track = h('div', { class: 'track', title: 'Click or drag to scrub. Drag a ◆ keyframe to move it.' });
    this.fill = h('div', { class: 'fill' });
    this.head = h('div', { class: 'playhead' });
    this.kfLayer = h('div', { class: 'kfs' });
    this.marks = h('div', { class: 'marks' });
    this.track.append(this.marks, this.fill, this.kfLayer, this.head);
    this.play = iconBtn('pause', 'Play / pause (Space)', () => app.togglePlay());
    const add = iconBtn('key', 'Add keyframe at the playhead (K)', () => app.addKeyframe());
    const del = iconBtn('trash', 'Delete the selected keyframe (Delete)', () => app.deleteKeyframe());
    this.speed = h('select', { title: 'Playback speed', onchange: (e) => { app.state.anim.speed = +e.target.value; } });
    for (const v of [0.25, 0.5, 0.75, 1, 1.5, 2, 3]) this.speed.append(h('option', { value: v }, `${v}×`));
    this.loop = h('input', { type: 'checkbox', onchange: (e) => { app.state.anim.loop = e.target.checked; } });
    el.append(this.play, this.time, this.track, add, del, h('label', { class: 'mini' }, 'Speed ', this.speed), h('label', { class: 'mini' }, this.loop, ' Loop'));
    this.bindTrack();
    this._kfKey = '';
  }

  tAt(clientX) {
    const r = this.track.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * this.app.state.anim.duration;
  }

  bindTrack() {
    const app = this.app;
    let drag = null;
    this.track.addEventListener('pointerdown', (e) => {
      const kf = e.target.closest('.kf');
      this.track.setPointerCapture(e.pointerId);
      if (kf) {
        const i = +kf.dataset.i;
        app.timeline.selected = i;
        drag = { kind: 'kf', i, moved: false };
      } else {
        drag = { kind: 'scrub' };
        app.scrub(this.tAt(e.clientX));
      }
      this._kfKey = '';
    });
    this.track.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (drag.kind === 'kf') {
        app.timeline.moveKeyframe(drag.i, this.tAt(e.clientX));
        drag.i = app.timeline.selected;
        drag.moved = true;
        this._kfKey = '';
      } else app.scrub(this.tAt(e.clientX));
    });
    const end = () => {
      if (drag?.kind === 'kf' && !drag.moved) {
        const k = app.state.anim.keyframes[drag.i];
        if (k) app.scrub(k.t);
      }
      drag = null;
    };
    this.track.addEventListener('pointerup', end);
    this.track.addEventListener('pointercancel', end);
  }

  update() {
    const s = this.app.state, A = s.anim;
    const f = Math.min(1, A.time / A.duration);
    this.fill.style.width = `${f * 100}%`;
    this.head.style.left = `${f * 100}%`;
    this.time.textContent = `${A.time.toFixed(1)} / ${A.duration.toFixed(1)} s`;
    if (this._playing !== A.playing) { this._playing = A.playing; this.play.innerHTML = A.playing ? ICON.pause : ICON.play; }
    if (+this.speed.value !== A.speed) {
      if (![...this.speed.options].some((o) => +o.value === A.speed)) this.speed.append(h('option', { value: A.speed }, `${A.speed}×`));
      this.speed.value = A.speed;
    }
    this.loop.checked = A.loop;
    const key = JSON.stringify([A.keyframes.map((k) => k.t), A.duration, this.app.timeline.selected, A.keyframesEnabled, s.mode, A.seq]);
    if (key !== this._kfKey) {
      this._kfKey = key;
      this.kfLayer.replaceChildren(...A.keyframes.map((k, i) => {
        const d = h('div', { class: `kf${i === this.app.timeline.selected ? ' sel' : ''}${A.keyframesEnabled ? '' : ' off'}`, 'data-i': i, title: `Keyframe at ${k.t.toFixed(2)} s` });
        d.style.left = `${(k.t / A.duration) * 100}%`;
        return d;
      }));
      // ticks where each object appears, so the sequence is visible on the timeline
      this.marks.replaceChildren(...this.app.sequenceMarks().map(({ t, label }) => {
        const m = h('div', { class: 'mark', title: `${label} at ${t.toFixed(1)} s` });
        m.style.left = `${(Math.min(t, A.duration) / A.duration) * 100}%`;
        return m;
      }));
    }
  }
}
