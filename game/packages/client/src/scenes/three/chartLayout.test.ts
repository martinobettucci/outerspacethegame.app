/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { describe, it, expect } from 'vitest';
import type { ShipView, GalaxyBody } from '../../api';
import { stationLeaders, chartLabels, frameHeight, interpolatedShip, prepareChart } from './chartLayout';
import { berth } from './chartTraffic';

const world = (key: string, x: number, y: number, owned = false): GalaxyBody => ({
  id: key,
  name: key,
  x,
  y,
  bodyType: key === 'Sun' ? 'star' : 'planet',
  size: 's',
  climate: 'temperate',
  quality: 'A',
  ownerId: null,
  ownerName: null,
  isStarter: owned,
  owned,
  starClass: 's',
  starFuelType: null,
  starFieldPc: null,
  annihilated: false,
  flaring: false,
});
const origin = world('Meridian', 500000, 600000, true);
const bodies = [
  origin,
  world('Sun', 500026, 600035),
  world('Silt', 500036, 599983),
  world('Mist', 499979, 599995),
];
describe('Tactical framing', () => {
  it('displays the home contact at the sector scale and restores it after a complex orbit', () => {
    for (const [w, h] of [
      [1129, 744],
      [1275, 844],
      [1776, 1024],
    ] as const) {
      const rig = prepareChart(bodies, w / h);
      rig.resize(w, h, h / frameHeight);
      const chart = () => chartLabels(rig, bodies, origin.id);
      const labels = chart();
      const p = rig.project(origin.x, origin.y);
      expect(labels[0]).toMatchObject({ id: origin.id, ...p });
      rig.turn(77, -5);
      rig.magnify(1.7);
      rig.pan(78, -32);
      for (const l of chart()) {
        const b = bodies.find((q) => q.id === l.id)!;
        expect(l).toMatchObject(rig.project(b.x, b.y));
        expect(l.y + l.lift).toBeGreaterThan(0);
        expect(l.y + l.lift).toBeLessThan(h - 30);
      }
      rig.reset();
      expect(chart()).toEqual(labels);
    }
  });
  it('keeps berthed markers clear of a neighbouring world', () => {
    const center = { x: 305, y: 510 };
    const obstacle = { x: 373, y: 456, r: 45 };
    const at = berth(center, 48, 32, 0, [obstacle]);
    expect(Math.hypot(at.x - obstacle.x, at.y - obstacle.y)).toBeGreaterThanOrEqual(77);
    expect(center).toEqual({ x: 305, y: 510 });
  });
  it('keeps mission time separate from display time', () => {
    const s = {
      x: 4,
      y: 7,
      mission: {
        originX: 0,
        originY: 1,
        destX: 22,
        destY: 43,
        destBodyId: null,
        departedAt: new Date(100).toISOString(),
        arrivesAt: new Date(500).toISOString(),
      },
    };
    expect(interpolatedShip(s, 80)).toEqual({ x: 0, y: 1 });
    expect(interpolatedShip(s, 300)).toEqual({ x: 11, y: 22 });
    expect(interpolatedShip(s, 850)).toEqual({ x: 22, y: 43 });
  });
});

it('places a manifest behind its moving leader even between polls, without inventing a mission', () => {
  const guest = { id: 'guest', followShipId: 'parent', mission: null, x: 1, y: 5 } as ShipView;
  const parent = {
    id: 'parent',
    followShipId: null,
    mission: {
      departedAt: new Date(100).toISOString(),
      arrivesAt: new Date(1100).toISOString(),
      originX: 1,
      originY: 5,
      destX: 17,
      destY: 7,
    },
  } as ShipView;
  const raw = [guest, parent];
  const { ordered, leaders } = stationLeaders(raw);
  expect(ordered).toEqual([parent, guest]);
  expect(raw[0]).toBe(guest);
  expect(interpolatedShip(leaders.get(guest.id)!, 600)).toEqual({ x: 9, y: 6 });
  expect(guest.mission).toBeNull();
  expect(stationLeaders([guest]).leaders.size).toBe(0);
});
