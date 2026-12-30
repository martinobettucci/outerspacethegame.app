/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { Box3, Mesh, Vector3, type Group } from 'three';
import {
  ALL_BUILDING_KEYS,
  ALL_UNIT_KEYS,
  ALL_GEAR_KEYS, GEAR,
  ALL_HULL_KEYS,
  ALL_RESOURCE_IDS,
  UNITS,
} from '@atg/shared';
import { buildVessel } from './vessels';
import { modelCatalogue } from './catalogue';
import { machineMotion, machineSweeps } from './architecture/motionPlan';
import { YardShafts } from './architecture/yardOrders';
import { buildStructure, buildUnit } from './colonyModels';
import { disposeTree } from './atelier';

function measure(group: Group) {
  const box = new Box3().setFromObject(group);
  const reach = box.getSize(new Vector3()).length();
  let vertices = 0;
  group.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const pos = part.geometry.getAttribute('position');
    vertices += pos.count;
    for (const attribute of ['position', 'normal', 'uv', 'color']) {
      const data = part.geometry.getAttribute(attribute);
      if (!data) continue;
      if (!data.array.every(Number.isFinite)) throw Error('Nonfinite ' + attribute + ' in ' + group.name);
    }
  });
  return { vertices, reach, box };
}

describe('Three-dimensional artwork', () => {
  it('ships a distinct transparent portrait for every design and grade', () => {
    const folder = new URL('../../../public/generated/models/', import.meta.url);
    const expected = [...modelCatalogue().keys()].map((key) => key + '.webp').sort();
    expect(
      readdirSync(folder)
        .filter((name) => name.endsWith('.webp'))
        .sort(),
    ).toEqual(expected);
    const seen = new Map<string, string>();
    for (const name of expected) {
      const image = readFileSync(new URL(name, folder));
      expect(image.toString('ascii', 8, 16), name).toBe('WEBPVP8X');
      expect(image[20]! & 16, name).toBe(16);
      const width = image.readUIntLE(24, 3) + 1;
      expect(width, name).toBeGreaterThanOrEqual(192);
      expect(image.readUIntLE(27, 3) + 1, name).toBe(width);
      const digest = createHash('sha256').update(image).digest('hex');
      expect(seen.get(digest), name).toBeUndefined();
      seen.set(digest, name);
    }
  });
  it('covers the whole catalogue with finite model geometry', () => {
    const catalogue = modelCatalogue();
    const counts =
      ALL_BUILDING_KEYS.length * 3 +
      3 * 3 + 1 +
      ALL_UNIT_KEYS.reduce((s, k) => s + UNITS[k].levels, 0) +
      ALL_GEAR_KEYS.filter((k) => (GEAR[k]!.designLevel ?? 1) === 1).length +
      ALL_RESOURCE_IDS.length +
      ALL_HULL_KEYS.length +
      4;
    expect(catalogue.has('generic-mine-3')).toBe(true);
    expect(catalogue.size).toBe(counts);
    for (const [name, build] of catalogue) {
      const shape = build();
      try {
        const { vertices, reach } = measure(shape);
        expect(vertices, name).toBeGreaterThan(30);
        expect(reach, name).toBeGreaterThan(0.005);
        expect(reach, name).toBeLessThan(30);
      } finally {
        disposeTree(shape);
      }
    }
  }, 70_000);
  it('changes the actual structure when a mine is retooled for gas', () => {
    for (const level of [1, 2, 3]) {
      const gas = buildStructure('mine', level, 'temperate', 'active', 'extract:hydrogen');
      const dry = buildStructure('mine', level, 'temperate', 'active', 'extract:carbon');
      try {
        expect(measure(gas).vertices).not.toEqual(measure(dry).vertices);
        const box = new Box3().setFromObject(gas, true);
        expect(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z)).toBeLessThan(0.5);
      } finally {
        disposeTree(gas);
        disposeTree(dry);
      }
    }
  });
  it('preserves the tile footprint and moving pivots for each climate', () => {
    for (const climate of ['hot', 'cold', 'temperate', 'poison']) {
      for (const key of ['telescope', 'stargate_yard', 'artificial_planet_yard'] as const) {
        const model = buildStructure(key, 3, climate);
        try {
          const pivot = model.getObjectByName('pivot');
          if (key === 'artificial_planet_yard') {
            expect(pivot).toBeUndefined();
            expect(machineSweeps(model)?.get('shell')).toMatchObject({ kind: 'turn', axis: [0,1,0] });
          } else if (key === 'stargate_yard') {
            expect(pivot).toBeUndefined();
            expect(machineSweeps(model)?.get('former')).toMatchObject({ kind: 'turn', axis: [0, 0, 1] });
          } else {
            expect(pivot!.userData.angularSpeed).toBeGreaterThan(0);
            expect(pivot!.userData.axis).toBe('y');
          }
          for (const angle of [0, 0.9, 1.63, 3.8]) {
            if (pivot) pivot.rotation.y = angle;
            else if (key === 'artificial_planet_yard') {
              machineMotion(model)!({ phase: 0, seconds: angle / .26, activity: 1, pressure: 1, engaged: 1,
                civic: { load: 1, piece: 'lift' } }, 0, false);
            } else {
              const yard = new YardShafts();
              yard.mainOn = 1;
              yard.main = angle * 12 / (2 * Math.PI);
              machineMotion(model)!({ phase: 0, seconds: yard.main, activity: 1, pressure: 1, engaged: 1, yard }, 0, false);
            }
            const box = new Box3().setFromObject(model, true);
            expect(box.min.y).toBeGreaterThan(-0.025);
            expect(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z), key).toBeLessThan(0.5);
          }
        } finally {
          disposeTree(model);
        }
      }
    }
    // A retooling telescope keeps its full model, stopped; a building site has nothing that turns.
    const stopped = buildStructure('telescope', 1, 'hot', 'retooling');
    const site = buildStructure('telescope', 1, 'hot', 'constructing');
    try {
      expect(stopped.getObjectByName('pivot')?.userData.angularSpeed).toBe(0);
      expect(site.getObjectByName('pivot')?.userData.angularSpeed ?? 0).toBe(0);
    } finally {
      disposeTree(stopped);
      disposeTree(site);
    }
  }, 15_000);
  it('keeps the muzzle on the articulated cannon as the mounting rotates', () => {
    for (const key of ALL_UNIT_KEYS)
      for (let level = 1; level <= UNITS[key].levels; level++) {
        const actor = buildUnit(key, level);
        try {
          const barrel = actor.getObjectByName('barrel')!;
          const tip = actor.getObjectByName('muzzle')!;
          expect(tip.parent).toBe(barrel);
          const first = tip.getWorldPosition(new Vector3());
          barrel.rotation.z += 0.1;
          const second = tip.getWorldPosition(new Vector3());
          expect(second.y).toBeGreaterThan(first.y);
          actor.getObjectByName('turret')!.rotation.y += 0.8;
          expect(tip.getWorldPosition(new Vector3()).z).toBeLessThan(second.z);
        } finally {
          disposeTree(actor);
        }
      }
  });
});

describe('Workshop finishes', () => {
  it('batches matched surfaces on the working models with finite texture coordinates', () => {
    const catalogue = modelCatalogue();
    const expected = {
      'hull-cargo_s': ['freight-steel', 'heat-shield'],
      'hull-cargo_m': ['freight-steel'],
      'hull-cargo_l': ['freight-steel', 'habitat-ceramic'],
      'hull-civil_m': ['habitat-ceramic'],
      'hull-combat_l': ['combat-armour', 'heat-shield'],
      'building-residential-3': ['habitat-ceramic'],
      'building-military_district-3': ['combat-armour'],
      'building-spaceport-3': ['pad-concrete'],
      'building-probe_pad-2': ['pad-concrete'],
      'building-warehouse-3': ['freight-steel'],
      'unit-tank_ground-3': ['combat-armour'],
    };
    for (const [key, finishes] of Object.entries(expected)) {
      const root = catalogue.get(key)!();
      try {
        const seen = new Set<string>();
        root.traverse((part) => {
          if (!(part instanceof Mesh) || !finishes.includes(part.userData.skin)) return;
          const uv = part.geometry.getAttribute('uv');
          expect(uv.count, key).toBe(part.geometry.getAttribute('position').count);
          expect(uv.array.every(Number.isFinite), key).toBe(true);
          expect(part.parent!.children.filter((o) => o.userData.skin === part.userData.skin)).toHaveLength(1);
          seen.add(part.userData.skin);
        });
        expect([...seen].sort(), key).toEqual([...finishes].sort());
      } finally {
        disposeTree(root);
      }
    }
  });

  it('keeps the small chart models independent of close-up maps', () => {
    const chart = buildVessel({ hullCategory: 'cargo', hullSize: 'l' }, false);
    try {
      chart.traverse((part) => {
        if (part instanceof Mesh) expect(part.userData.skin).toBeUndefined();
      });
    } finally {
      disposeTree(chart);
    }
  });
});
