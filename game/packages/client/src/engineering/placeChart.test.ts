/** @verifies docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2/§3 | docs/GAME_BOOK.md §25 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.122 | docs/MANUAL_PLAN.md §10.103 */
import { describe, expect, it } from 'vitest';
import type { ShipView } from '../api';
import { chartRig, chartStep, farthestSight, frameSight, placeAt, steerRig } from './placeChart';
import { stationedHulls } from './reachReview';

const yard = { x: 5000, y: 7000 };

describe('the chart of the navigator', () => {
  it('opens on the yard world, north up, with its own sky in view', () => {
    const rig = chartRig(yard, 380, 250);
    const c = rig.project(yard.x, yard.y);
    expect(c.x).toBeCloseTo(190, 6);
    expect(c.y).toBeCloseTo(125, 6);
    expect(rig.project(yard.x, yard.y + 60).y).toBeLessThan(250);
    expect(rig.project(yard.x + 10, yard.y).x).toBeGreaterThan(c.x);
    expect(rig.project(yard.x + 10, yard.y).y).toBeCloseTo(c.y, 6);
  });

  it('gives the pointed place, no finer than the picture shows', () => {
    const rig = chartRig(yard, 380, 250);
    rig.set({ x: 5930, z: 7000, zoom: 2 });
    const p = rig.project(5931.4, 6990.2);
    expect(placeAt(rig, p.x, p.y)).toEqual({ x: 5931.4, y: 6990.2 });
    rig.set({ zoom: 0.05 });
    const far = placeAt(rig, 201.3, 99.7);
    expect(Number.isInteger(far.x) && Number.isInteger(far.y)).toBe(true);
    rig.set({ x: 0, z: 0 });
    expect(placeAt(rig, 0, 0)).toEqual({ x: 0, y: 0 });
  });

  it('moves and zooms from the keyboard and never turns', () => {
    const rig = chartRig(yard, 380, 250);
    const { x, zoom } = rig.view;
    expect(steerRig(rig, 'ArrowRight', false)).toBe(true);
    expect(rig.view.x).toBeGreaterThan(x);
    expect(steerRig(rig, '+', false)).toBe(true);
    expect(rig.view.zoom).toBeGreaterThan(zoom);
    for (const key of ['q', 'e', 'PageUp']) expect(steerRig(rig, key, false)).toBe(false);
    steerRig(rig, 'ArrowLeft', true);
    expect(rig.view.yaw).toBe(0);
    steerRig(rig, 'Home', false);
    expect(rig.view).toMatchObject({ x: yard.x, z: yard.y });
  });

  it('frames every seen area and measures the farthest one', () => {
    const rig = chartRig(yard, 380, 250);
    const sight = [{ ...yard, radius: 60 }, { x: 5900, y: 7000, radius: 60 }];
    frameSight(rig, yard, sight);
    for (const [x, y] of [[4940, 7000], [5960, 7000], [5900, 7060]] as const) {
      const p = rig.project(x, y);
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(380 - 56); // clear of the keys
      expect(p.y).toBeLessThan(250);
    }
    expect(farthestSight(yard, sight)).toBe(959);
    expect(farthestSight(yard, null)).toBe(60);
  });

  it('keeps a readable scale bar at every zoom', () => {
    for (let zoom = 0.01; zoom < 40; zoom *= 1.3) {
      const width = chartStep(zoom) * zoom;
      expect(width).toBeGreaterThanOrEqual(36);
      expect(width).toBeLessThan(100);
    }
  });
});

describe('the flight from the yard world', () => {
  const hull = (over: object) => ({
    id: 'a', name: 'Mule', hullCategory: 'cargo', hullSize: 's', engineType: 'cold', fuelType: 'cold', status: 'docked',
    dockedBodyId: 'yard', hoverBodyId: null, followShipId: null, x: yard.x, y: yard.y, fuel: { cold: 40 }, tankU: 40,
    containers: 10, cargo: {}, itemCargo: {}, vehicleContainers: 0, upgrades: {}, accessories: [], conversions: {},
    crewPeople: { human: 1, vess: 0, forged: 0 }, survival: { water: 60, food: 60 }, ...over,
  }) as unknown as ShipView;
  const world = { id: 'yard', ...yard, stock: {} };

  it('offers only the ships stationed there and gives time and fuel for the distance', () => {
    const fleet = [
      hull({}), hull({ id: 'b', status: 'hovering', dockedBodyId: null, hoverBodyId: 'yard' }),
      hull({ id: 'c', status: 'transit', dockedBodyId: null }), hull({ id: 'd', dockedBodyId: 'other' }),
      hull({ id: 'e', status: 'warehoused' }), hull({ id: 'f', followShipId: 'a' }),
    ];
    const near = stationedHulls(world, fleet, [], 20, 1), far = stationedHulls(world, fleet, [], 4000, 1);
    expect(near.map((f) => f.id)).toEqual(['a', 'b']);
    expect(near[0]!.days).toBeGreaterThan(0);
    expect(near[0]!.burn).toBeCloseTo(far[0]!.burn / 200, 9);
    expect(near[0]!.enough).toBe(true);
    expect(far[0]!.enough).toBe(false);
  });

  it('counts the fuel that the port adds to a docked ship', () => {
    const dry = [hull({ fuel: { cold: 0 } })];
    expect(stationedHulls(world, dry, [], 20, 1)[0]!.usable).toBe(0);
    const port = { ...world, stock: { fuel_cold: { amount: 12 } } };
    expect(stationedHulls(port, dry, [], 20, 1)[0]!.usable).toBeCloseTo(12, 6);
  });
});
