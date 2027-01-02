/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import type { Object3D } from 'three';
import { expect, it, vi } from 'vitest';
import { disposeTree, type XYZ } from './atelier';
import { dosing } from './architecture/stationCycles';
import { machineSweeps } from './architecture/motionPlan';
import { factoryFaults } from './factoryCheck';
import { partsOf } from './jointSkin';
import { machine, placed } from './productionCases';
import { stationClearance } from './tradeEnvelope';
import { tradeCases, tradePlant, type TradeKey } from './tradeCases';

it.each(tradeCases)('clears every moving solid inside $key $recipe level $level', async ({ key, level, recipe }) => {
  const actor = await machine(tradePlant(key, recipe, level)), base = actor.group.children[0]!;
  try {
    expect(machineSweeps(base)!.size).toBeGreaterThan(1);
    expect(factoryFaults(base)).toEqual([]);
    expect(stationClearance(base)).toEqual([]);
  } finally { actor.dispose(); }
}, 30_000);

it.each(tradeCases)('clears every moving solid on the plot of $key $recipe level $level', ({ key, level, recipe }) => {
  const climates = level === 3 && (!recipe || recipe === 'med_3') ? ['temperate', 'hot', 'cold', 'poison'] : ['temperate'];
  for (const climate of climates) {
    const plot = placed(tradePlant(key, recipe, level), climate);
    try {
      expect(machineSweeps(plot)!.size).toBeGreaterThan(0);
      expect(factoryFaults(plot, { inspect: false }), climate).toEqual([]);
      expect(stationClearance(plot), climate).toEqual([]);
    } finally { disposeTree(plot); }
  }
}, 30_000);

function shift(root: Object3D, name: string, delta: XYZ) {
  const pieces = partsOf(root).filter(p => p.name === name);
  expect(pieces.length, name).toBeGreaterThan(0);
  for (const p of pieces) {
    // A turn leaves its axis untouched and a slide may leave a coordinate
    // untouched too. Displace both the live vertices and the seat they read.
    const live = p.geometry.getAttribute('position').array.subarray(3 * p.first, 3 * (p.first + p.count));
    for (const seat of p.mobile ? [p.rest!, live] : [live])
      for (let i = 0; i < seat.length; i++) seat[i]! += delta[i % 3]!;
  }
}

const faults: [TradeKey, string, XYZ, string, XYZ][] = [
  ['market', 'priceBeam/arm', [0, 0, .02], 'marketGlobe', [0, -.029, 0]],
  ['commerce_district', 'limitReader/head', [0, -.014, 0], 'train', [0, -.016, 0]],
  ['clinic', 'examArch/bridge', [0, -.021, 0], 'ward-1', [0, -.016, 0]],
  ['research_center', 'studyLens/reader', [0, -.031, 0], 'pane-2', [0, 0, -.012]],
  ['lab', 'cleanGate/leaf', [0, -.119, 0], 'plunger-0', [0, -.045, 0]],
];
it.each(faults)('catches a deliberate intrusion in both views of %s', async (key, tool, first, street, second) => {
  const b = tradePlant(key, key === 'lab' ? 'med_3' : null, 3);
  const plot = placed(b), actor = await machine(b), base = actor.group.children[0]!;
  try {
    for (const [model, name, delta] of [[base, tool, first], [plot, street, second]] as const) {
      shift(model, name, delta);
      expect(stationClearance(model).join(), name).toContain(name);
      const found = factoryFaults(model, { inspect: model === base });
      expect(found.some(x => x.includes(name) && x.includes('depth')), name + ' ' + found.join('\n')).toBe(true);
    }
  } finally { actor.dispose(); disposeTree(plot); }
}, 60_000);
it('catches a shutter opening three seconds too late in front of the rack', async () => {
  const gate = dosing.gate;
  const late = vi.spyOn(dosing, 'gate').mockImplementation(t => gate((t + 13) % 16));
  const actor = await machine(tradePlant('lab', 'med_3', 3));
  try {
    const fault = stationClearance(actor.group.children[0]!).join();
    expect(fault).toContain('cleanGate/leaf');
    expect(fault).toMatch(/doseTray\/runner|advancedCartridges\/rack/);
  } finally { late.mockRestore(); actor.dispose(); }
});

it('catches a longer fan blade in the filter rim, even between stops', async () => {
  const actor = await machine(tradePlant('lab', 'med_1', 3)), model = actor.group.children[0]!;
  try {
    const fan = partsOf(model).filter(p => p.name === 'cleanHood/fan');
    // Only the two far corners of the first blade are out of gauge.
    for (const piece of fan) {
      const rest = piece.rest!;
      for (let i = 0; i < rest.length; i += 3) if (rest[i]! > .18) rest[i]! += .018;
    }
    const fault = stationClearance(model).join();
    expect(fault).toContain('cleanHood/fan');
    expect(fault).toMatch(/cleanHood[ @]/);
  } finally { actor.dispose(); }
});

it('rejects a train end stop that takes the nose over the plot edge', () => {
  const model = placed(tradePlant('commerce_district', null, 3));
  try {
    const travel = machineSweeps(model)!.get('train')!;
    if (travel.kind !== 'travel') throw Error('missing train limits');
    travel.low[0] -= .15;
    expect(stationClearance(model).join()).toContain('train beyond deck');
  } finally { disposeTree(model); }
});
it('catches a tab blocking only the pool end of a market selector', async () => {
  const actor = await machine(tradePlant('market', null, 2)), model = actor.group.children[0]!;
  try {
    let count = 0;
    for (const p of partsOf(model)) if (p.name === 'counterA') {
      const pos = p.geometry.getAttribute('position');
      for (let i = p.first; i < p.first + p.count; i++) {
        if (Math.abs(pos.getX(i) + .247) > .0141 || Math.abs(pos.getY(i) - .111) > .0031 ||
            Math.abs(pos.getZ(i) - .373) > .0021) continue;
        pos.setY(i, pos.getY(i) + .02);
        pos.setZ(i, pos.getZ(i) + .003);
        count++;
      }
    }
    expect(count).toBeGreaterThan(0);
    expect(stationClearance(model).join()).toContain('counterA/selector');
  } finally { actor.dispose(); }
});
it('refuses a declared rail shorter than the actual train stroke', () => {
  const model = placed(tradePlant('commerce_district', null, 2));
  try {
    const travel = machineSweeps(model)!.get('train')!;
    if (travel.kind !== 'travel') throw Error('missing train limits');
    travel.low[0] += .008;
    expect(stationClearance(model).join()).toContain('train outside declared sweep');
  } finally { disposeTree(model); }
});
