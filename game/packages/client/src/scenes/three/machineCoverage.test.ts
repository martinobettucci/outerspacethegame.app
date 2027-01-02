/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
import { expect, it } from 'vitest';
import { PART_LOOPS, type PartSound, type RoomHit } from '@atg/shared';
import { machineParts } from '../../audio/machineParts';
import type { PlanetBuilding } from '../../api';
import type { Object3D } from 'three';
import { specimen } from '../../../studies/yard/specimen';
import { machineSweeps } from './architecture/motionPlan';
import { disposeTree } from './atelier';
import { machine, placed, productionCases, titleOf } from './productionCases';
import { mechanismFor } from './worksite/site';

function names(model: Object3D) {
  const keys = new Set<string>();
  model.traverse(o => {
    for (const key of machineSweeps(o)?.keys() ?? []) keys.add(key);
  });
  return [...keys];
}


// Exhaustive names from the mounted sweeps, including the open cases of
// the second pad. A new joint must join a known drive or have a reason.
const silent = {
  operator: 'The operator at the controls keeps still. There is no footfall.',
  wind: 'A passive sail or vane bends in the wind already heard from the sky.',
  gauge: 'Pressure moves the liquid or needle in silence. Hear its pump or line.',
  leaves: 'The crop bends in the air of the glasshouse. It has no motor.',
} as const;
type Sound = PartSound | RoomHit | keyof typeof silent;
const truck: [RegExp, Sound][] = [[/^truck\/(chassis|axle-?[\d.]+|charge)$/, 'tyres']];
const match: Record<string, [RegExp, Sound][]> = {
  pitHoist: [
    [/^face\/worker$/, 'operator'], [/^jaw\/(mate|chips)$/, 'crusher'],
    ...truck,
    [/^(winch\/(drum|sheave|fall)|lift\/(skip|rock))$/, 'cable'],
    [/^((drill|collector)\/(bit|dust\d)|flow-collector\/-[\d.]+)$/, 'drill'],
    [/^(belt|hopper|split)\/(wheel[\d.]+|tread-?1\/\d|fines)$/, 'belt'],
    [/^jaw\/roll[01]$/, 'crusher'],
    [/^(hopper|split)\/slide$/, 'slide'],
    [/^(hopper|split)\/stream$/, 'tip'],
  ],
  ionWell: [
    [/^coupler\/worker$/, 'operator'],
    ...truck,
    [/^(compressor|cooler)\/piston$/, 'compressor'],
    [/^(compressor|cooler)\/fan$/, 'fan'],
    [/^relief\/(flare|vapour)\d$/, 'relief'],
    [/^relief\/dial$/, 'gauge'],
    [/^flow-(oxygen|hydrogen|deuterium|column|cooler)\/(feed|return|exchanger|riser-?[\d.]+\/[\d.]+)$/, 'compressor'],
    [/^flow-coupler(\/line)?$/, 'bottle'],
    [/^coupler\/hose$/, 'slide'],
    [/^coupler\/nozzle$/, 'coupling'],
  ],
  traceSeparator: [[/^(bins\/stream\d+|head(\/rotor)?|outlet)$/, 'separator']],
  glassOrchard: [
    [/^gutter\/worker$/, 'operator'],
    [/^shutter\/door$/, 'shutter'], [/^shutter\/tray$/, 'tray'],
    [/^(vent|nursery)\/flap$/, 'vent'],
    [/^flow-tanks\/-[\d.]+$/, 'dose'],
    [/^flow-(gutter\/\d|(vent|nursery)\/supply|crop\/((vent|nursery)\/)?\d\/-?\d)$/, 'irrigation'],
    [/^crop\/((vent|nursery)\/)?\d\/-?\d$/, 'leaves'],
  ],
  waterStation: [
    [/^flow-(channel-\d|riser|main|spire|(drain|feed|branch)--?[\d.]+)$/, 'channel'],
    [/^(fan-[01]|flow-cooling)$/, 'fan'],
    [/^tap--?[\d.]+$/, 'tap'], [/^bridge$/, 'sampler'], [/^probe$/, 'dip'],
    [/^(meter|flow-(draw|outlet|meter))$/, 'draw'], [/^nozzle$/, 'coupling'],
    [/^operator$/, 'tread'], [/^flow-return-(up|down)$/, 'return'],
    [/^feed\/worker$/, 'operator'], [/^flow-pump-1-0$/, 'pump'],
    [/^(pump-[01]|(flow-pump|piston)-[01]--?1)$/, 'pump'],
    [/^(sight--?[\d.]+|pressure)$/, 'gauge'],
    [/^(sail-[\d.]+|vane-\d-\d)$/, 'wind'],
  ],
};

function sounds(b: PlanetBuilding, inspect: boolean) {
  const available = new Set<string>();
  for (let k = 0; k < 32 * 8; k++) {
    const frame = { phase: 0, activity: 1, pressure: 1, seconds: k / 8, engaged: 1 };
    const { sources, contacts } = machineParts(b, frame, {
      inspect, selected: true, detail: 1, project: (x, y) => ({ x, y }),
    });
    for (const point of sources) if (point.weight! > 0) available.add(point.clip);
    for (const item of contacts) if (item.mark > 0) available.add(item.hit);
  }
  return available;
}

it('associates every moving joint of each installation with a recording or its reason for silence', async () => {
  const all = new Set<string>(), matched = new Set<RegExp>();
  let pairs = 0;
  for (const level of [1, 2, 3]) {
    const sites = [...productionCases(level), ...['water','heavy_water'].map(recipe =>
      specimen('waterworks', 'temperate', recipe, level, 1).building)];
    for (const b of sites) {
      const plot = placed(b), station = await machine(b), type = mechanismFor(b);
      try {
        for (const model of [plot, station.group]) {
          const joints = names(model), available = sounds(b, model === station.group);
          expect(joints.length, titleOf(b)).toBeGreaterThan(0);
          for (const key of joints) {
            const id = key.replace(/^food_\d\//, '');
            const rows = match[type]!.filter(([pattern]) => pattern.test(id));
            expect(rows, type + ' ' + key).toHaveLength(1);
            const [rule, sound] = rows[0]!;
            matched.add(rule);
            if (sound in silent) continue;
            expect(available.has(sound), titleOf(b) + '/' + key + ' needs ' + sound).toBe(true);
            all.add(sound);
          }
        }
        pairs++;
      } finally {
        disposeTree(plot);
        station.dispose();
      }
    }
  }
  expect(pairs).toBe(70);
  for (const [pattern] of Object.values(match).flat()) expect(matched.has(pattern), String(pattern)).toBe(true);
  // Factory joints have their own exhaustive table in factoryVoices.test.
  for (const key of ['smelter', 'refinery', 'crystal_extractor', 'fuelcell_plant', 'workshop'] as const) {
    const b = specimen(key, 'temperate', null, 3, 1).building;
    for (const id of sounds(b, true)) all.add(id);
  }
  // Civic sources and hand tools are outside the production drives.
  for (const id of PART_LOOPS) if (!['gate', 'dome', 'orbital', 'platform', 'rake', 'wheel', 'jet'].includes(id)) expect(all.has(id), id).toBe(true);
}, 40000);
