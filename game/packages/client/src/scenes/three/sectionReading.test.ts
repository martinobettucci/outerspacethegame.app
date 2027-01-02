/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @verifies docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { expect, it } from 'vitest';
import { GENERIC_MINE, isGenerator, powerSummary, worldSky } from '@atg/shared';
import { colonyCraft } from '../colonyCraft';
import { isFlight } from './architecture/flightService';
import type { PlanetDetail, ShipView } from '../../api';
import { sections, sectionKeys } from './frontCases';
import { isYard } from './architecture/yardOrders';
import { loaded } from './yardCases';
import { mechanismFor } from './worksite/site';
import { sectionReading } from './sectionReading';

it.each([1, 3600])('reads both real lamp circuits, service and brake at ×%i', async scale => {
  const sky = worldSky({ id: 'W', seed: 'W', artificial: false, climate: 'temperate' }, 1000, scale);
  sky.wind.speed = .8;
  const machines = new Set<string>();
  for (const plant of sections(3)) {
    if (plant.key === 'farm' && plant.lines?.length !== 3) continue;
    const mechanism = mechanismFor(plant);
    if (machines.has(mechanism)) continue;
    machines.add(mechanism);
    for (const active of [true, false]) {
      const b = {
        ...plant, runPct: active ? 100 : 0, effBatchesPerDay: active ? plant.lines?.length ?? 1 : 0,
        lines: plant.lines?.map(l => ({ ...l, effBatchesPerDay: active ? 1 : 0 })),
      };
      if (b.recipe === GENERIC_MINE.recipe && !active) {
        b.runPct = 100;
        b.workforce = 0;
        b.workforceU = 0;
        b.limiting = 'no_team';
      }
      if (isFlight(b.key) && !active) {
        b.runPct = 100;
        b.workforce = 0;
      }
      const power = isGenerator(b.key) ? powerSummary({
        placementStop: null,
        day: [{ sunMinutes: 144, weather: 'cloudy', windSpeed: sky.wind.speed, fromMinute: 0, toMinute: 1440 }],
        sites: [{ buildingId: b.id, key: b.key, level: 3, stop: active ? null : 'paused' }],
      }) : undefined;
      const world = {
        id: 'W', population: 350, tiles: 1, buildings: [b], climate: 'temperate',
        serverNowMs: 1000, power,
        // Only an order gives a workshop something to do.
        machining: b.key === 'workshop' ? [{ status: 'running', hostId: b.id, kind: 'ship' }] : [],
      } as PlanetDetail;
      if (isYard(b.key)) world.orders = loaded(b).map(job => ({
        ...job, asOf: new Date(world.serverNowMs).toISOString(),
      }));
      if (isFlight(b.key)) Object.assign(world, {
        probes: { built: 0, capacity: 15, maxLevel: 3, materialDiscount: 0 },
        stock: { ore: { amount: 120 }, silicon: { amount: 130 } },
      });
      const craft = b.key === 'spaceport' ? colonyCraft(world, [{
        id: 'freighter', name: 'S', status: 'docked', hullCategory: 'cargo', hullSize: 's', dockedBodyId: world.id,
      } as ShipView]) : undefined;
      const reading = await sectionReading(world, b, scale, sky, craft);
      if (isFlight(b.key)) {
        if (!active) {
          expect(reading.flight?.stop).toBe('crew');
          expect(reading.sounds).toEqual([]);
        } else if (b.key === 'probe_pad') expect(reading.flight?.grade).toBe(b.level);
        if (craft) {
          expect(reading.flight?.occupied).toBe(1);
          expect(reading.shafts!.berths.map(n => n > 0)).toEqual([active, false, false, false, false, false]);
          expect(reading.sounds!.filter(s => s.startsWith(b.id + '.berth-'))).toEqual(active ? [b.id + '.berth-0'] : []);
        }
      }
      expect(reading, mechanism).toMatchObject({
        mechanism, equipped: true, match: { copy: false }, faults: [], working: active, held: true,
        mapLights: active, machineLights: active, inspection: reading.load, shaft: reading.load,
        mapWorking: active && b.key !== 'solar_field', mapHeld: true, voiced: active,
      });
      if (b.lines) expect(reading.lines).toEqual(b.lines.map(l => ({
        food: l.recipe, working: active, mapWorking: active, voiced: active,
      })));
    }
    if (plant.key === 'farm') {
      const b = { ...plant, effBatchesPerDay: 2, lines: plant.lines!.map((l, i) => i === 1
        ? { ...l, on: false, effBatchesPerDay: 0, limiting: 'stopped' as const } : l) };
      const world = { id: 'W', population: 350, tiles: 1, buildings: [b], climate: 'temperate', serverNowMs: 1000 } as PlanetDetail;
      const reading = await sectionReading(world, b, scale, sky);
      expect(reading.lines).toEqual(b.lines.map((l, i) => ({
        food: l.recipe, working: i !== 1, mapWorking: i !== 1, voiced: i !== 1,
      })));
    }
  }
  // The mine has three distinct processes.
  expect(machines.size).toBe(sectionKeys.size + 2);
}, 30_000);
