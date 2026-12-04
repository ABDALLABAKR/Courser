// Information panel: given quantities, equations, substitutions, results, directions
// and angles, typeset with KaTeX. Every row can be hidden individually (eye button);
// whole categories are switched in Appearance → Information panel.
import katex from 'katex';
import { MODES } from '../modes/modes.js';

const GROUP_TITLES = { given: 'Given', equation: 'Equations', substitution: 'Substitution', result: 'Results', direction: 'Directions', angle: 'Angle' };
const ORDER = ['given', 'angle', 'equation', 'substitution', 'result', 'direction'];
const EYE = '<svg viewBox="0 0 24 24" width="15" height="15"><path fill="currentColor" d="M12 5C6.5 5 2.7 9.4 1.5 12c1.2 2.6 5 7 10.5 7s9.3-4.4 10.5-7C21.3 9.4 17.5 5 12 5zm0 11.5A4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 0 1 0 9zm0-7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>';
const EYE_OFF = '<svg viewBox="0 0 24 24" width="15" height="15"><path fill="currentColor" d="M3.3 2 2 3.3l3.2 3.2C3.3 7.9 2.1 9.9 1.5 12c1.2 2.6 5 7 10.5 7 1.9 0 3.6-.5 5.1-1.3l3.6 3.6 1.3-1.3L3.3 2zM12 16.5A4.5 4.5 0 0 1 7.5 12c0-.8.2-1.5.6-2.2l1.5 1.5c0 .2-.1.5-.1.7a2.5 2.5 0 0 0 2.5 2.5c.2 0 .5 0 .7-.1l1.5 1.5c-.7.4-1.4.6-2.2.6zm10.5-4.5C21.3 9.4 17.5 5 12 5c-1.3 0-2.5.2-3.6.6l2 2c.5-.1 1-.1 1.6-.1a4.5 4.5 0 0 1 4.5 4.5c0 .6-.1 1.1-.3 1.6l2.8 2.8c1.7-1.3 2.9-2.9 3.5-4.4z"/></svg>';

export class InfoPanel {
  constructor(el, state) {
    this.el = el;
    this.state = state;
    this.cache = new Map();
    this.lastHtml = '';
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-toggle]');
      if (b) {
        const id = b.dataset.toggle;
        const H = this.state.appearance.info.hidden;
        const i = H.indexOf(id);
        if (i >= 0) H.splice(i, 1); else H.push(id);
        this.lastHtml = '';
        this.render(this.res, true);
      }
      if (e.target.closest('[data-showall]')) { this.state.appearance.info.hidden.length = 0; this.lastHtml = ''; this.render(this.res, true); }
      if (e.target.closest('[data-collapse]')) { this.el.classList.toggle('collapsed'); }
    });
  }

  tex(src) {
    if (!this.cache.has(src)) {
      if (this.cache.size > 800) this.cache.clear();
      this.cache.set(src, katex.renderToString(src, { throwOnError: false, displayMode: false, output: 'html' }));
    }
    return this.cache.get(src);
  }

  render(res, force = false) {
    this.res = res;
    const I = this.state.appearance.info;
    const presenting = document.body.classList.contains('presenting');
    this.el.hidden = !I.show;
    if (!I.show || !res) return;
    const hidden = new Set(I.hidden);
    const parts = [];
    parts.push(`<header><div><b>${MODES[res.mode].title}</b></div><button class="icon" data-collapse title="Collapse panel">▾</button></header>`);
    let anyHidden = false;
    for (const g of ORDER) {
      if (!I[g]) continue;
      const rows = res.rows.filter((r) => r.group === g);
      if (!rows.length) continue;
      const items = [];
      for (const r of rows) {
        const h = hidden.has(r.id);
        if (h) anyHidden = true;
        if (h && presenting) continue;
        items.push(`<div class="row${h ? ' off' : ''}"><span class="lab">${r.label}</span><span class="math">${h ? '<i>hidden</i>' : this.tex(r.tex)}</span><button class="icon eye" data-toggle="${r.id}" title="${h ? 'Show' : 'Hide'} this line">${h ? EYE_OFF : EYE}</button></div>`);
      }
      if (items.length) parts.push(`<section><h4>${GROUP_TITLES[g]}</h4>${items.join('')}</section>`);
    }
    const notes = [...res.notes, ...(res.handNotes || []), ...res.warnings];
    if (I.notes && notes.length) parts.push(`<section class="notes">${notes.map((n) => `<p>${escapeHtml(n)}</p>`).join('')}</section>`);
    if (anyHidden && !presenting) parts.push(`<footer><button class="link" data-showall>Show all hidden lines</button></footer>`);
    const html = parts.join('');
    if (html !== this.lastHtml || force) { this.el.innerHTML = html; this.lastHtml = html; }
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
