/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
/** @verifies docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { ALL_BUILDING_KEYS, type BuildingKey } from '@atg/shared';
import { buildStructure, surveyed } from '../colonyModels';
import { disposeTree } from '../atelier';
import { parkedMachines, siteOf, type Works } from './stages';
import { PLOT } from './sorting';

const STAGES = ['grounds', 'structure', 'semi'] as const;
const designs: [string, BuildingKey, string | null][] = [
  ...ALL_BUILDING_KEYS.map((k): [string, BuildingKey, string | null] => [k, k, null]),
  ...['hydrogen', 'oxygen', 'deuterium'].map((g): [string, BuildingKey, string | null] => ['well ' + g, 'mine', 'extract:' + g]),
];
const works = (key: BuildingKey, level: number, recipe: string | null, stage: Works['stage'], kept: number | null = null, demolishing = false) =>
  siteOf({ stage, goal: surveyed(key, level, recipe), kept: kept ? surveyed(key, kept, recipe) : null, demolishing, colour: 0xdad7c7 });

const V = [new T.Vector3(), new T.Vector3(), new T.Vector3()] as const, Q = new T.Vector3();
const CELL = 0.011, W = 96, H = 128, grid = new Uint8Array(W * H * W);
/** An independent reading of the final triangles: the matter is cut in cells, and
 * what no chain of cells ties to the ground hangs in the air. */
function hanging(model: T.Group) {
  grid.fill(0);
  const queue: number[] = [];
  let reach = 0, total = 0;
  const mark = (x: number, y: number, z: number) => {
    const j = Math.max(0, Math.round(y / CELL) + 2), c = ((Math.round(x / CELL) + W / 2) * H + j) * W + Math.round(z / CELL) + W / 2;
    if (grid[c]) return;
    grid[c] = 1; total++;
    if (j <= 3) queue.push(c);
  };
  model.updateMatrixWorld(true);
  model.traverse((m) => {
    if (!(m instanceof T.Mesh)) return;
    const pos = m.geometry.getAttribute('position'), index = m.geometry.index, n = index?.count ?? pos.count;
    for (let i = 0; i < n; i += 3) {
      for (let k = 0; k < 3; k++) {
        V[k]!.fromBufferAttribute(pos, index ? index.getX(i + k) : i + k).applyMatrix4(m.matrixWorld);
        reach = Math.max(reach, Math.abs(V[k]!.x), Math.abs(V[k]!.z));
      }
      const steps = Math.max(1, Math.ceil(Math.max(V[0].distanceTo(V[1]), V[1].distanceTo(V[2]), V[2].distanceTo(V[0])) / (CELL * 0.9)));
      for (let a = 0; a <= steps; a++) for (let b = 0; a + b <= steps; b++) {
        const v = a / steps, w = b / steps, u = 1 - v - w;
        mark(u * V[0].x + v * V[1].x + w * V[2].x, u * V[0].y + v * V[1].y + w * V[2].y, u * V[0].z + v * V[1].z + w * V[2].z);
      }
    }
  });
  let tied = 0;
  for (const c of queue) grid[c] = 2;
  while (queue.length) {
    const c = queue.pop()!;
    tied++;
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const d = c + (x * H + y) * W + z;
      if (grid[d] === 1) { grid[d] = 2; queue.push(d); }
    }
  }
  // Where the loose matter is, for the message of a failure.
  let where = '';
  if (tied < total) {
    const box = new T.Box3();
    for (let c = 0; c < grid.length; c++) if (grid[c] === 1) box.expandByPoint(Q.set(Math.floor(c / W / H) - W / 2, (Math.floor(c / W) % H) - 2, (c % W) - W / 2).multiplyScalar(CELL));
    where = [...box.min.toArray(), ...box.max.toArray()].map((v) => v.toFixed(2)).join(' ');
  }
  return { loose: total - tied, total, reach, where };
}

describe('a building site, over every type and every level', () => {
  it('grounds the generic mine at every stage, including the finished rotating head', () => {
    for (const stage of [...STAGES, 'finished'] as const) {
      const model = buildStructure('mine', 3, 'temperate', stage === 'finished' ? 'active' : 'constructing', 'generic_mine', { stage });
      const { loose, where, reach } = hanging(model);
      expect(loose, stage + ' ' + where).toBe(0);
      expect(reach).toBeLessThanOrEqual(PLOT + 0.001);
      disposeTree(model);
    }
  });
  it.each(designs)('%s: nothing floats and nothing leaves the plot', (_, key, recipe) => {
    const floats: string[] = [];
    for (const level of [1, 2, 3]) for (const stage of STAGES) {
      const model = buildStructure(key, level, 'temperate', 'constructing', recipe, { stage });
      const { loose, total, reach, where: at } = hanging(model);
      const where = `${key} L${level} ${stage}`;
      if (loose) floats.push(`${where}: ${loose} cells in ${at}`);
      expect(total, where).toBeGreaterThan(500);
      expect(reach, where + ' leaves the plot').toBeLessThanOrEqual(PLOT + 0.001);
      disposeTree(model);
    }
    expect(floats).toEqual([]);
  });

  it.each(designs)('%s: each stage holds more of the building than the one before', (_, key, recipe) => {
    for (const level of [1, 2, 3]) {
      const goal = surveyed(key, level, recipe).pieces, own = new Set(goal.map((s) => s.piece.key));
      const done = STAGES.map((stage) => new Set(works(key, level, recipe, stage).pieces.map((p) => p.key).filter((k) => own.has(k))));
      expect(done[0]!.size, 'the ground is bare').toBe(0);
      expect(done[1]!.size).toBeGreaterThan(0);
      expect(done[2]!.size, `${key} L${level}`).toBeGreaterThan(done[1]!.size);
      expect(own.size).toBeGreaterThan(done[2]!.size);
      const lost = [...done[1]!].filter((k) => !done[2]!.has(k));
      expect(lost, `${key} L${level} loses parts`).toEqual([]);
    }
  });

  it.each(designs)('%s: the standing level stays while the next one rises', (_, key, recipe) => {
    for (const level of [1, 2]) {
      const standing = surveyed(key, level, recipe).pieces.map((s) => s.piece.key), next = new Set(surveyed(key, level + 1, recipe).pieces.map((s) => s.piece.key));
      for (const stage of STAGES) {
        const laid = new Set(works(key, level + 1, recipe, stage, level).pieces.map((p) => p.key));
        // Only what the new level replaces may leave, and not before its successor.
        expect(standing.filter((k) => !laid.has(k) && (stage !== 'semi' || next.has(k))), `${key} ${level} ${stage}`).toEqual([]);
      }
    }
  });

  it.each(designs)('%s: the last stage is the finished building, vertex for vertex', (_, key, recipe) => {
    const read = (g: T.Group) => { const out: Buffer[] = []; g.traverse((m) => { if (m instanceof T.Mesh) for (const a of ['position', 'normal', 'color']) { const v = m.geometry.getAttribute(a)!.array as Float32Array; out.push(Buffer.from(v.buffer, v.byteOffset, v.byteLength)); } }); return Buffer.concat(out); };
    for (const level of [1, 2, 3]) {
      const real = buildStructure(key, level, 'temperate', 'active', recipe);
      const last = buildStructure(key, level, 'temperate', 'active', recipe, { stage: 'finished' });
      expect(read(last).equals(read(real)), `${key} L${level}`).toBe(true);
      expect(read(real).length).toBeGreaterThan(1000);
      disposeTree(real); disposeTree(last);
    }
  });
});

/** Every finish of a plot is drawn once for the picture and once for its shadow. */
describe('the price of a colony under works', () => {
  const price = (level: number, stage?: Works['stage'], goal?: number) => {
    let draws = 0, corners = 0;
    for (const [, key, recipe] of designs) {
      const model = buildStructure(key, level, 'temperate', stage ? 'constructing' : 'active', recipe, stage && { stage, goal, live: true });
      model.traverse((m) => { if (m instanceof T.Mesh) { draws++; corners += (m.geometry as T.BufferGeometry).getAttribute('position').count; } });
      disposeTree(model);
    }
    return { draws, corners };
  };
  it.each([1, 2])('stays within the finished colony, first works and new level (%i)', (level) => {
    const now = price(level), next = price(level + 1);
    for (const stage of STAGES) {
      const first = price(level, stage), raised = price(level, stage, level + 1);
      expect(first.draws, stage).toBeLessThanOrEqual(now.draws);
      expect(first.corners, stage).toBeLessThanOrEqual(now.corners);
      expect(raised.draws, stage).toBeLessThanOrEqual(next.draws);
      // The standing building and its site are there together: a few more bars.
      expect(raised.corners, stage).toBeLessThanOrEqual(next.corners * 1.1);
    }
  });
});

describe('the yard', () => {
  it('keeps the crane on the plot while it turns, and gives every stage its machine', () => {
    for (const [, key, recipe] of designs) for (const level of [1, 3]) for (const stage of STAGES) {
      const { machines } = works(key, level, recipe, stage);
      if (stage === 'grounds') expect(machines.digger, key).not.toBeNull();
      else expect(machines.crane, key).not.toBeNull();
      for (const p of parkedMachines(machines, stage)) for (const v of [p.box.min.x, p.box.min.z, p.box.max.x, p.box.max.z]) expect(Math.abs(v), `${key} ${stage}`).toBeLessThanOrEqual(PLOT);
    }
  });
  it('draws the same site twice', () => {
    const keys = () => works('market', 2, null, 'semi').pieces.map((p) => p.key);
    expect(keys()).toEqual(keys());
  });
  it('covers the ground with rubble when a building comes down', () => {
    expect(works('farm', 1, null, 'grounds', null, true).pieces.length).toBeGreaterThan(works('farm', 1, null, 'grounds').pieces.length);
  });
});
