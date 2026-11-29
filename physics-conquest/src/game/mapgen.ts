import { Delaunay } from 'd3-delaunay';
import { mulberry32 } from './rng';
import type { Difficulty, Territory } from '../types';

export const MAP_W = 1400;
export const MAP_H = 900;
export const TERRITORY_COUNT = 60;

type Pt = [number, number];

const NAMES = [
  'Newton Ridge', 'Kepler Bay', 'Galileo Plains', 'Curie Highlands', 'Faraday Coast',
  'Joule Valley', 'Watt Steppe', 'Pascal Heights', 'Hooke Basin', 'Ohm Delta',
  'Tesla Peaks', 'Maxwell Fjord', 'Boyle Marsh', 'Archimedes Isle', 'Volta Mesa',
  'Planck Tundra', 'Bohr Lagoon', 'Kelvin Glacier', 'Hertz Canyon', 'Coulomb Shore',
  'Ampère Forest', 'Doppler Dunes', 'Huygens Cape', 'Fermi Crater', 'Rutherford Moor',
  'Hubble Plateau', 'Lorentz Gulf', 'Bernoulli Falls', 'Torricelli Pass', 'Celsius Lakes',
  'Einstein Reach', 'Noether Vale', 'Hawking Expanse', 'Meitner Hills', 'Dalton Barrens',
  'Leibniz Wilds', 'Euler Heath', 'Snell Strait', 'Young Meadows', 'Ørsted Bluffs',
  'Avogadro Shoals', 'Brahe Point', 'Cavendish Grove', 'Descartes Ridge', 'Fourier Sands',
  'Gauss Fields', 'Henry Wetlands', 'Joliot Ford', 'Laplace Rise', 'Mach Flats',
  'Millikan Range', 'Ohm Terraces', 'Pauli Cove', 'Raman Valley', 'Rayleigh Bay',
  'Salam Oasis', 'Stokes Weald', 'Thomson Isle', 'Weber Plains', 'Zeeman Point',
];

/** The coastline: a noisy superellipse so the continent has four real corners. */
function continent(): Pt[] {
  const pts: Pt[] = [];
  const cx = MAP_W / 2;
  const cy = MAP_H / 2;
  const a = MAP_W / 2 - 40;
  const b = MAP_H / 2 - 34;
  const n = 3.4;
  const N = 220;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    const y = Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
    const k =
      1 +
      0.035 * Math.sin(3 * t + 0.7) +
      0.03 * Math.sin(5 * t + 2.1) +
      0.022 * Math.sin(9 * t + 0.3) +
      0.014 * Math.sin(17 * t + 1.3) -
      0.075 * Math.exp(-Math.pow((t - 1.62) * 5, 2)) - // southern bay
      0.06 * Math.exp(-Math.pow((t - 4.72) * 6, 2)) - // northern gulf
      0.05 * Math.exp(-Math.pow((t - 0.02) * 7, 2)) - // eastern inlet
      0.05 * Math.exp(-Math.pow((t - 3.16) * 7, 2)); // western inlet
    pts.push([cx + a * x * k, cy + b * y * k]);
  }
  return pts;
}

function pointInPolygon(p: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function signedArea(poly: Pt[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

function centroid(poly: Pt[]): Pt {
  let a = 0, x = 0, y = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    const f = x1 * y2 - x2 * y1;
    a += f;
    x += (x1 + x2) * f;
    y += (y1 + y2) * f;
  }
  a /= 2;
  return [x / (6 * a), y / (6 * a)];
}

/** Sutherland–Hodgman: clip an arbitrary subject polygon by a convex clip polygon. */
function clip(subject: Pt[], clipPoly: Pt[]): Pt[] {
  const orient = Math.sign(signedArea(clipPoly)) || 1;
  const inside = (p: Pt, a: Pt, b: Pt) => orient * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) >= 0;
  const intersect = (p: Pt, q: Pt, a: Pt, b: Pt): Pt => {
    const a1 = b[1] - a[1], b1 = a[0] - b[0], c1 = a1 * a[0] + b1 * a[1];
    const a2 = q[1] - p[1], b2 = p[0] - q[0], c2 = a2 * p[0] + b2 * p[1];
    const det = a1 * b2 - a2 * b1;
    return [(b2 * c1 - b1 * c2) / det, (a1 * c2 - a2 * c1) / det];
  };
  let output = subject;
  for (let i = 0; i < clipPoly.length; i++) {
    const a = clipPoly[i];
    const b = clipPoly[(i + 1) % clipPoly.length];
    const input = output;
    output = [];
    if (!input.length) break;
    let s = input[input.length - 1];
    for (const e of input) {
      if (inside(e, a, b)) {
        if (!inside(s, a, b)) output.push(intersect(s, e, a, b));
        output.push(e);
      } else if (inside(s, a, b)) {
        output.push(intersect(s, e, a, b));
      }
      s = e;
    }
  }
  return output;
}

/** Smooth, position-only displacement → shared borders stay identical, but look hand-drawn. */
function warp([x, y]: Pt): Pt {
  const dx = 7 * Math.sin(x * 0.021 + Math.cos(y * 0.017) * 1.9) + 3.5 * Math.sin(y * 0.047 + x * 0.011);
  const dy = 7 * Math.cos(y * 0.019 + Math.sin(x * 0.023) * 1.7) + 3.5 * Math.cos(x * 0.043 - y * 0.013);
  return [x + dx, y + dy];
}

function densify(poly: Pt[], step = 9): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

function toPath(poly: Pt[]): string {
  return 'M' + poly.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L') + 'Z';
}

export interface WorldMap {
  territories: Territory[];
  coast: string;
  corners: { capital: number; second: number }[]; // index = team
}

export function generateMap(seed = 20261129): WorldMap {
  const rand = mulberry32(seed);
  const coast = continent();
  // Poisson-ish seeding inside the continent
  const seeds: Pt[] = [];
  let guard = 0;
  while (seeds.length < TERRITORY_COUNT && guard++ < 100000) {
    const p: Pt = [rand() * MAP_W, rand() * MAP_H];
    if (!pointInPolygon(p, coast)) continue;
    if (seeds.some((s) => Math.hypot(s[0] - p[0], s[1] - p[1]) < 92)) continue;
    seeds.push(p);
  }
  while (seeds.length < TERRITORY_COUNT) {
    const p: Pt = [rand() * MAP_W, rand() * MAP_H];
    if (pointInPolygon(p, coast)) seeds.push(p);
  }

  let cells: Pt[][] = [];
  let pts = seeds;
  let delaunay = Delaunay.from(pts);
  for (let iter = 0; iter < 6; iter++) {
    delaunay = Delaunay.from(pts);
    const vor = delaunay.voronoi([0, 0, MAP_W, MAP_H]);
    cells = pts.map((_, i) => {
      const cell = vor.cellPolygon(i) as Pt[] | null;
      if (!cell) return [];
      return clip(coast, cell.slice(0, -1));
    });
    if (iter < 5) pts = cells.map((c, i) => (c.length > 2 ? centroid(c) : pts[i]));
  }

  // adjacency: delaunay neighbours that actually share a border on land
  const near = (a: Pt, b: Pt) => Math.abs(a[0] - b[0]) < 0.5 && Math.abs(a[1] - b[1]) < 0.5;
  const neighbors: number[][] = pts.map(() => []);
  for (let i = 0; i < pts.length; i++) {
    for (const j of delaunay.neighbors(i)) {
      if (j <= i) continue;
      const shared = cells[i].filter((p) => cells[j].some((q) => near(p, q)));
      let longest = 0;
      for (let a = 0; a < shared.length; a++)
        for (let b = a + 1; b < shared.length; b++)
          longest = Math.max(longest, Math.hypot(shared[a][0] - shared[b][0], shared[a][1] - shared[b][1]));
      if (longest > 10) {
        neighbors[i].push(j);
        neighbors[j].push(i);
      }
    }
  }

  const territories: Territory[] = cells.map((cell, i) => {
    const warped = densify(cell).map(warp);
    const c = centroid(warped);
    return {
      id: i,
      name: NAMES[i % NAMES.length],
      path: toPath(warped),
      cx: c[0],
      cy: c[1],
      neighbors: neighbors[i].sort((a, b) => a - b),
      area: Math.abs(signedArea(warped)),
      difficulty: 'easy' as Difficulty,
    };
  });

  // Corners: red TL, blue TR, green BL, yellow BR
  const cornerPts: Pt[] = [[0, 0], [MAP_W, 0], [0, MAP_H], [MAP_W, MAP_H]];
  const used = new Set<number>();
  const corners = cornerPts.map((cp) => {
    const d = (t: Territory) => Math.hypot(t.cx - cp[0], t.cy - cp[1]);
    const capital = territories.filter((t) => !used.has(t.id)).sort((a, b) => d(a) - d(b))[0];
    used.add(capital.id);
    const second = capital.neighbors
      .map((n) => territories[n])
      .filter((t) => !used.has(t.id))
      .sort((a, b) => d(a) - d(b))[0];
    used.add(second.id);
    return { capital: capital.id, second: second.id };
  });

  // Each territory's question difficulty is fixed by how far it is from the nearest starting territory:
  // close to home = easy, the middle ring = moderate, the heartland of the continent = hard.
  const dist = territories.map(() => Infinity);
  const queue: number[] = [];
  for (const c of corners) for (const id of [c.capital, c.second]) { dist[id] = 0; queue.push(id); }
  while (queue.length) {
    const id = queue.shift()!;
    for (const n of territories[id].neighbors) if (dist[n] > dist[id] + 1) { dist[n] = dist[id] + 1; queue.push(n); }
  }
  // Rank by distance (ties: closer to the centre = harder): ~40 % easy, ~35 % moderate, ~25 % hard.
  const centre = (t: Territory) => Math.hypot(t.cx - MAP_W / 2, (t.cy - MAP_H / 2) * 1.4);
  const ranked = territories.filter((t) => dist[t.id] > 0).sort((a, b) => dist[a.id] - dist[b.id] || centre(b) - centre(a));
  ranked.forEach((t, i) => {
    const f = i / ranked.length;
    t.difficulty = f < 0.4 ? 'easy' : f < 0.75 ? 'moderate' : 'hard';
  });

  return { territories, coast: toPath(densify(coast, 9).map(warp)), corners };
}

export const WORLD = generateMap();
