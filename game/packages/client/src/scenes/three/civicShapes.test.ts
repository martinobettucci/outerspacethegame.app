/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import type { Object3D } from 'three';
import { afterAll, expect, it } from 'vitest';
import { disposeTree } from './atelier';
import { BuildingDrive } from './architecture/buildingDrive';
import { civicWork } from './architecture/civicWork';
import { machineMotion } from './architecture/motionPlan';
import { civicCases, civicPlant, civicWorld } from './civicCases';
import { compareLevels, compareShapes } from './frontDifference';
import { machine, placed } from './productionCases';
import { dockMachine } from './worksite/mount';

type Case = (typeof civicCases)[number];
const cache = new Map<Case, { front: Object3D; plot: Object3D; free(): void }>();
const name = (f: Case) => f.key + '/' + f.level;

async function models(f: Case) {
  const prior = cache.get(f);
  if (prior) return prior;
  const b = civicPlant(f.key, f.level);
  const plot = placed(b), actor = await machine(b), front = dockMachine(actor);
  const pair = { plot, front, free() { actor.dispose(); disposeTree(plot); } };
  cache.set(f, pair);
  return pair;
}
afterAll(() => { for (const pair of cache.values()) pair.free(); });

it.each(civicCases)('recognises the level and the job of $key L$level by shape alone', async f => {
  const pair = await models(f);
  expect(compareShapes(pair.plot, pair.front).copy).toBe(false);
  for (const other of civicCases) {
    if (name(other) >= name(f)) continue;
    const second = await models(other);
    if (other.key === f.key) {
      for (const view of ['plot', 'front'] as const) {
        const match = compareLevels(second[view], pair[view]);
        expect.soft(match.same, view + ' ' + name(other) + ' / ' + name(f) + ' ' + JSON.stringify(match)).toBe(false);
      }
    } else {
      const match = compareShapes(second.front, pair.front);
      expect.soft(match.copy, name(other) + ' / ' + name(f) + ' ' + JSON.stringify(match)).toBe(false);
    }
  }
  const b = civicPlant(f.key, f.level);
  const actor = await machine(b), plot = placed(b), front = dockMachine(actor);
  try {
    const active = civicWork(b, civicWorld(b));
    const reading = new BuildingDrive(.071).sample(0, active.load, false, b, undefined, undefined, active);
    machineMotion(plot)!(reading, .5, false);
    actor.tick(0, active.load, false, undefined, reading);
    const match = compareShapes(plot, front);
    expect(match.copy, 'running ' + name(f) + ' ' + JSON.stringify(match)).toBe(false);
  } finally { disposeTree(plot); actor.dispose(); }
}, 30_000);

it.each(civicCases)('rejects a disguised plot, borrowed front and repeated stage of $key L$level', async f => {
  const { plot, front } = await models(f);
  for (const model of [plot, front]) {
    const other = model.clone(true);
    other.name = 'different';
    other.scale.multiplyScalar(.47);
    other.rotateY(-Math.PI/2);
    other.position.set(-1.3, .7, .58);
    expect(compareShapes(model, other).copy).toBe(true);
    expect(compareLevels(model, model).same).toBe(true);
  }
}, 30_000);
