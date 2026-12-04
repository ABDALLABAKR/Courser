// Text labels rendered inside the WebGL scene (canvas-texture sprites), so they are
// included in PNG screenshots and recorded video at any resolution.
import * as THREE from 'three';

const FONT = '600 italic 96px "Cambria Math", "STIX Two Math", "Times New Roman", serif';
const FONT_UP = '600 96px Inter, "Segoe UI", system-ui, sans-serif';

export class Label extends THREE.Sprite {
  constructor(text = '', { color = '#111827', size = 0.32, italic = true } = {}) {
    const canvas = document.createElement('canvas');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    super(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    this.canvas = canvas;
    this.renderOrder = 1000;
    this._italic = italic;
    this._size = size;
    this._halo = '#ffffff';
    this.set(text, color);
  }

  set(text, color = this._color, halo = this._halo) {
    if (text === this._text && color === this._color && halo === this._halo) return;
    this._text = text; this._color = color; this._halo = halo;
    const c = this.canvas, g = c.getContext('2d');
    g.font = this._italic ? FONT : FONT_UP;
    const w = Math.ceil(g.measureText(text).width) + 48;
    c.width = Math.max(64, w); c.height = 140;
    g.font = this._italic ? FONT : FONT_UP;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 18; g.strokeStyle = halo; g.strokeText(text, c.width / 2, 72);
    g.fillStyle = color; g.fillText(text, c.width / 2, 72);
    this.material.map.needsUpdate = true;
    this.aspect = c.width / c.height;
    this.setSize(this._size);
  }

  setSize(s) {
    this._size = s;
    this.scale.set(s * this.aspect, s, 1);
  }

  setHalo(h) { this.set(this._text, this._color, h); }

  dispose() { this.material.map.dispose(); this.material.dispose(); }
}
