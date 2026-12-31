/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** Every hull that a yard can build, with every engine, at every step of its work. */
import type { EngineType, HullCategory, HullSize } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { HULL_STAGES, type HullStep } from '../../../interior/yard';
import type { Matter } from './matter';
import { whole } from './pace';
import { HULL_METRES } from './sidePlan';
import { cutSkin, keelUnder, modelOf, outlineAt, ribOf, shellOf, yardHull } from './yardHull';
import { lengthOf, Relief, seamOf, SHORTEST } from './yardMoves';
import { beamOf, KEEL, reachOf, SLIP, TORCH_LONG } from './yardPlan';

const categories = ['combat', 'cargo', 'civil'] as const satisfies readonly HullCategory[], sizes = ['s', 'm', 'l'] as const satisfies readonly HullSize[], engines = ['cold', 'hot', 'gas'] as const satisfies readonly EngineType[];
const kinds = sizes.flatMap((size) => categories.map((category) => [size, category] as const)), levelFor = (size: HullSize) => (size === 'l' ? 3 : 1);
const steps: HullStep[] = HULL_STAGES.flatMap(({ stage, steps: n }) => Array.from({ length: n }, (_, i) => ({ stage, step: i + 1 })));
/** The skin and the seam of a hull, without its frames. */
function built(category: HullCategory, size: HullSize, at: HullStep, engine: EngineType = 'cold') {
  const root = new T.Group(), made = whole(yardHull({ mesh: () => new T.Group() } as unknown as Matter, root, levelFor(size), { category, size, ...at }, engine, () => undefined));
  return { made, skin: root.children[0]! };
}
const boxOf = (o: T.Object3D) => { const b = new T.Box3(), v = new T.Vector3(); o.updateMatrixWorld(true); o.traverse((m) => { if (!(m instanceof T.Mesh)) return; const p = m.geometry.getAttribute('position') as T.BufferAttribute; for (let i = 0; i < p.count; i++) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); }); return b; };
const areaOf = (g: T.BufferGeometry) => { const p = g.getAttribute('position') as T.BufferAttribute, [a, b, c] = [0, 1, 2].map(() => new T.Vector3()) as [T.Vector3, T.Vector3, T.Vector3], n = g.index ? g.index.count : p.count, id = (i: number) => (g.index ? g.index.getX(i) : i); let sum = 0; for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, id(i)); b.fromBufferAttribute(p, id(i + 1)).sub(a); c.fromBufferAttribute(p, id(i + 2)).sub(a); sum += b.cross(c).length() / 2; } return sum; };

describe('the model on the slip', () => {
  it.each(kinds)('%s %s: lies at its true length with its bow at the mark, over its blocks, with nothing that burns', (size, category) => {
    for (const engine of engines) {
      const model = modelOf(category, size, engine), box = boxOf(model);
      expect(box.min.x).toBeCloseTo(SLIP.bow, 2);
      expect(box.max.x - box.min.x).toBeCloseTo(HULL_METRES[size], 2);
      expect(box.min.y).toBeCloseTo(KEEL[size], 2);
      expect((box.min.z + box.max.z) / 2).toBeCloseTo(SLIP.z, 1);
      expect(box.max.y).toBeLessThan(beamOf(levelFor(size)));
      const names: string[] = []; model.traverse((o) => { names.push(o.name); expect(o).not.toBeInstanceOf(T.Sprite); });
      expect(names).not.toContain('plume');
    }
  }, 60_000);
  it.each(categories)('%s: wears the engine that the yard is set to', (category) => {
    const look = (engine: EngineType) => { const colours: number[] = []; modelOf(category, 'm', engine).traverse((o) => { if (o instanceof T.Mesh) { const c = o.geometry.getAttribute('color') as T.BufferAttribute | undefined, p = o.geometry.getAttribute('position') as T.BufferAttribute; let sum = 0; for (let i = 0; i < p.count; i++) sum += p.getX(i) * ((i % 5) + 1) + (c ? c.getX(i) * 3 + c.getY(i) * 5 + c.getZ(i) * 7 : 0); colours.push(Math.round(sum * 100)); } }); return colours.join(); };
    expect(new Set(engines.map(look)).size).toBe(3);
  });
});

describe('a hull that grows', () => {
  it.each(kinds)('%s %s: shows more skin at each step, and the head always has a seam to follow', (size, category) => {
    const level = levelFor(size), { low, high } = reachOf(level), whole = boxOf(modelOf(category, size, 'cold'));
    let covered = 0;
    for (const at of steps) {
      const { made, skin } = built(category, size, at), box = skin.children.length ? boxOf(skin) : null, long = box ? box.max.x - box.min.x : 0, name = `${at.stage} ${at.step}`;
      if (at.stage === 'keel' || at.stage === 'frames') expect(box, name).toBeNull();
      if (at.stage === 'plates') { expect(long, name).toBeGreaterThan(covered + 0.5); covered = long; }
      if (at.stage === 'closed') { expect(long, name).toBeCloseTo(HULL_METRES[size], 2); expect(box!.max.y, name).toBeCloseTo(whole.max.y, 2); }
      if (at.stage === 'keel') { expect(made.run).toEqual([]); continue; }
      expect(lengthOf(made.run), name).toBeGreaterThan(SHORTEST);
      for (const [z, y] of made.run) { expect(z, name).toBeGreaterThan(0); expect(y, name).toBeGreaterThanOrEqual(low); expect(y, name).toBeLessThanOrEqual(high + 0.05); }
      expect(made.seam, name).toBeGreaterThan(SLIP.bow - 0.1); expect(made.seam, name).toBeLessThan(SLIP.bow + HULL_METRES[size]);
      // At rest the head stands over the highest part of the seam: it goes back over the hull in the air.
      expect(beamOf(level) - TORCH_LONG, name).toBeGreaterThan(Math.max(...made.run.map((p) => p[1])));
    }
  }, 120_000);
  it('brings the stern closer at each step of the engine, and joins it at the last stage', () => {
    const ends = [1, 2, 3].map((step) => boxOf(built('cargo', 'm', { stage: 'engine', step }).skin).max.x), closed = boxOf(built('cargo', 'm', { stage: 'closed', step: 1 }).skin).max.x;
    expect(ends[0]).toBeGreaterThan(ends[1]!); expect(ends[1]).toBeGreaterThan(ends[2]!); expect(ends[2]).toBeGreaterThan(closed);
  });
});

describe('the cut', () => {
  const shell = shellOf(modelOf('civil', 's', 'cold'));
  it('loses no piece of the skin and keeps its colours, wherever it cuts', () => {
    for (const x of [16, 20.33, 25.7]) for (const s of shell) {
      const parts = [cutSkin(s, -Infinity, x), cutSkin(s, x, Infinity)].filter((g): g is T.BufferGeometry => !!g);
      expect(parts.reduce((n, g) => n + areaOf(g), 0)).toBeCloseTo(areaOf(s.g), 2);
      for (const g of parts) expect(Object.keys(g.attributes).sort()).toEqual(Object.keys(s.g.attributes).sort());
    }
  });
  it('gives nothing where the hull is not', () => { for (const s of shell) expect(cutSkin(s, 100, 120)).toBeNull(); expect(outlineAt(shell, 100, 3)).toBeNull(); });
});

describe('frames and keel', () => {
  const middle = 5, round = (r: (i: number) => number) => Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [middle + Math.sin(a) * r(i), SLIP.z + Math.cos(a) * r(i)] as const; });
  const radii = (ring: ReturnType<typeof ribOf>) => ring.map(([y, z]) => Math.hypot(y - middle, z - SLIP.z));
  it('trims a spike, fills a hollow and leaves a round rib as it is', () => {
    for (const r of radii(ribOf(round(() => 2), middle))) expect(r).toBeCloseTo(2);
    expect(Math.max(...radii(ribOf(round((i) => (i === 6 ? 6 : 2)), middle)))).toBeLessThan(2.5);
    expect(Math.min(...radii(ribOf(round((i) => (i === 6 ? 0.8 : 2)), middle)))).toBeGreaterThan(1.9);
  });
  it('hangs the keel under every frame, with no hump', () => {
    const lows = [3, 2, 2.6, 4, 2.2, 3.5].map((y, x) => ({ x, y })), keel = keelUnder(lows);
    for (const { x, y } of lows) expect(keel(x)).toBeLessThanOrEqual(y + 1e-9);
    const slopes = [0, 1, 2, 3, 4].map((x) => keel(x + 1) - keel(x));
    slopes.slice(1).forEach((s, i) => expect(s).toBeGreaterThanOrEqual(slopes[i]! - 1e-9));
  });
});

describe('the seam', () => {
  it('stops at a step, stays clear of what stands beside it, and keeps to the reach of the mast', () => {
    const plain = new Relief(); plain.edge(-3, 4, 3, 4);
    expect(lengthOf(seamOf(plain, { low: 1, high: 8 }))).toBeGreaterThan(2.5);
    expect(seamOf(plain, { low: 5, high: 8 })).toEqual([]);
    const mast = new Relief(); mast.edge(-3, 4, 3, 4); mast.edge(1, 6, 1.2, 6);
    for (const [z] of seamOf(mast, { low: 1, high: 8 })) expect(Math.abs(z - 1.1)).toBeGreaterThan(0.3);
  });
});
