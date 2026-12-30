/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { expect, it } from 'vitest';
import { Box3, Vector3, type Object3D } from 'three';
import { HABITAT } from '@atg/shared';
import { machineMotion } from './architecture/motionPlan';
import type { CivicKey } from './architecture/civicWork';
import { Atelier, disposeTree, paint } from './atelier';
import { equipment } from './worksite/equipment';
import { mechanisms } from './worksite/site';
import { civicCases } from './civicCases';
import { civicBodies, civicFaults } from './civicEnvelope';
import { buildStructure } from './colonyModels';

it.each(civicCases)('sweeps the plot of $key L$level against the entire building', ({ key, level }) => {
  const model = buildStructure(key, level);
  try {
    expect(civicFaults(model, false)).toEqual([]);
  } finally { disposeTree(model); }
}, 30_000);

it.each(civicCases)('sweeps the open $key L$level including its workpiece', async ({ key, level }) => {
  const actor = (await equipment[mechanisms[key]]())(35, undefined, level);
  try {
    expect(civicFaults(actor.group.children[0]!, true)).toEqual([]);
  } finally { actor.dispose(); }
}, 30_000);

/** Validate the analytical limits against the transformed, packed
 * vertices. The aperture of a vanished fitting has zero area. Use a
 * fully occupied berth here, including the last seat, for worst reach. */
function exercise(root: Object3D, key: CivicKey, opening: boolean) {
  const bodies = civicBodies(root).filter(b => b.part.mobile);
  const step = machineMotion(root)!;
  const piece = key === 'terraformer' ? 'field' : key === 'artificial_planet_yard' ? 'lift' : undefined;
  const run = (seconds: number) => step({ phase: 0, seconds, engaged: 1, pressure: 1, activity: 1,
    civic: { load: 1, piece, cores: key === 'artificial_planet_yard' ? HABITAT.price.cores : 0 } }, 1, false);
  const actual = new Box3(), point = new Vector3();
  const moved = new Map<string, number>();
  for (const body of bodies) {
    body.box.expandByScalar(2e-6);
    moved.set(body.part.name, 0);
  }
  for (let k=0; k<=320; k++) {
    run(k / 10);
    for (const { part, box } of bodies) {
      const corners = part.geometry.getAttribute('position').array.subarray(part.first*3,(part.first+part.count)*3);
      actual.setFromArray(corners);
      if (!box.containsBox(actual)) throw new Error(part.name + ' outside sweep at ' + k/10);
      if (!moved.get(part.name)) {
        const rest = part.rest!;
        for (let i=0; i<corners.length; i++) if (Math.abs(rest[i]!-corners[i]!) > 1e-5) {
          moved.set(part.name, 1);
          break;
        }
      }
    }
  }
  const fittings = /^(plasma|civicDesk\/worker|hullFrame|airField|hullCores\/\d+|reactorPod)$/;
  expect([...moved].filter(([id, n]) => !n && !fittings.test(id))).toEqual([]);
  // Put a real foreign body through the skin of every moving assembly
  // at an intermediate pose. The same test must now report every one.
  run(4.137);
  const pins = new Atelier(8, 3.8);
  for (const name of moved.keys()) {
    const { part } = bodies.find(b => b.part.name === name)!;
    point.fromBufferAttribute(part.geometry.getAttribute('position'), part.first);
    pins.mark('obstacle-' + name, () => pins.box(paint.carbon, point.toArray(), [.006,.006,.006]));
  }
  const block = pins.finish('obstructions');
  root.add(block);
  const errors = civicFaults(root, opening);
  for (const name of moved.keys()) expect(errors.some(v =>
    v.startsWith(name + '@') && v.includes(' against obstacle-' + name + '@')), name).toBe(true);
}

it.each(civicCases)('checks the actual strokes and rejects planted obstacles · $key L$level', async ({ key, level }) => {
  const plot = buildStructure(key, level), actor = (await equipment[mechanisms[key]]())(35, undefined, level);
  try {
    exercise(plot, key, false);
    exercise(actor.group.children[0]!, key, true);
  } finally { disposeTree(plot); actor.dispose(); }
}, 30_000);

it.each(['hot', 'cold', 'poison'] as const)('leaves the same clearances in the %s finish', async climate => {
  for (const { key, level } of civicCases) {
    const plot = buildStructure(key, level, climate);
    const actor = (await equipment[mechanisms[key]]())(35, undefined, level, climate);
    try {
      expect(civicFaults(plot, false), key + level).toEqual([]);
      expect(civicFaults(actor.group.children[0]!, true), key + level).toEqual([]);
    } finally { disposeTree(plot); actor.dispose(); }
  }
}, 30_000);
