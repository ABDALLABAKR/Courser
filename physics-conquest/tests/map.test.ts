import { describe, it, expect } from 'vitest';
import { WORLD, TERRITORY_COUNT } from '../src/game/mapgen';

describe('map', () => {
  it('has all territories with valid shapes', () => {
    expect(WORLD.territories).toHaveLength(TERRITORY_COUNT);
    for (const t of WORLD.territories) {
      expect(t.path.length).toBeGreaterThan(20);
      expect(t.neighbors.length).toBeGreaterThan(0);
      expect(Number.isFinite(t.cx) && Number.isFinite(t.cy)).toBe(true);
    }
  });
  it('is fully connected', () => {
    const seen = new Set([0]);
    const q = [0];
    while (q.length) for (const n of WORLD.territories[q.shift()!].neighbors) if (!seen.has(n)) { seen.add(n); q.push(n); }
    expect(seen.size).toBe(TERRITORY_COUNT);
  });
  it('gives each team two adjacent, distinct start territories', () => {
    const ids = WORLD.corners.flatMap((c) => [c.capital, c.second]);
    expect(new Set(ids).size).toBe(8);
    for (const c of WORLD.corners) expect(WORLD.territories[c.capital].neighbors).toContain(c.second);
  });
});
