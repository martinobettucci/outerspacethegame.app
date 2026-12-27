/** @verifies docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { describe, it, expect } from 'vitest';
import type { ShipView, GalaxyBody } from '../../api';
import {
  chartFootprints,
  freeCentre,
  stationLeaders,
  chartLabels,
  frameHeight,
  interpolatedShip,
  prepareChart,
} from './chartLayout';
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
describe('Close contacts under the helm', () => {
  const pair = [
    world('Rysh', 511812.1429597, 488122.1267364, true),
    { ...world('Kepler Reach', 511822.3929597, 488122.1267364, true), artificial: true },
  ];
  it('leaves centres exact and both planets clear through changes in perspective', () => {
    for (const tilt of [24, 43, 78]) {
      const rig = prepareChart(pair, 1.7);
      rig.resize(1237, 790, 8);
      for (let yaw = 0; yaw < 360; yaw += 7) {
        for (const zoom of [1, 1.55, 2]) {
          rig.set({ yaw, tilt, zoom });
          const [p, q] = chartFootprints(rig, pair);
          for (const [i, d] of [p, q].entries()) {
            const b = pair[i]!;
            expect(d).toMatchObject(rig.project(b.x, b.y));
          }
          expect(Math.hypot(p!.x - q!.x, p!.y - q!.y)).toBeGreaterThan(p!.r + q!.r + 8.99);
          const badges = chartLabels(rig, pair, pair[0]!.id);
          expect(badges).toHaveLength(2);
        }
      }
    }
  });
  it('avoids the actual helm and preserves the full accessible contact name', () => {
    const long = 'Kepler Reach Far Hinterland — Upper Dock / 陸地';
    const contacts = [{ ...pair[0]!, name: long }, pair[1]!];
    const rig = prepareChart(contacts, 1.65);
    rig.resize(941, 664, 6);
    rig.focus(contacts[0]!.x, contacts[0]!.y);
    const panel = { x: 0, y: 0, w: 455, h: 655 };
    const labels = chartLabels(rig, contacts, contacts[0]!.id, undefined, [panel]);
    expect(labels).toHaveLength(2);
    expect(labels[0]?.name).toBe(long);
    for (const l of labels) {
      expect(l.captionX - l.captionWidth * 0.5).toBeGreaterThanOrEqual(panel.w);
      expect(l.captionX + l.captionWidth * 0.5).toBeLessThan(941);
    }
    expect(labels.some((b) => !!b.leader)).toBe(true);
  });
  it('leaves isolated symbols alone and suppresses offscreen badges', () => {
    const near = pair[0]!;
    const rig = prepareChart([near], 1.7);
    rig.resize(1120, 680, 8);
    const contacts = [near, world('Outside', near.x + 59000, near.y)];
    expect(chartFootprints(rig, contacts)[0]?.r).toBeCloseTo(6.1 * rig.scale);
    expect(chartLabels(rig, contacts, null).map((l) => l.id)).toEqual([near.id]);
    const [a, b] = chartFootprints(rig, [near, { ...near, id: 'same place' }]);
    expect(a!.r).toBe(1.5);
    expect(b!.r).toBe(a!.r);
  });
});

describe('centre of the part of the chart that the open panel leaves free', () => {
  /** The ship panel stands 15 px from the left edge, the sheet of a world 18 px from the right. */
  const ship = (w: number) => ({ x: 15, y: 15, w, h: 600 });
  const sheet = (chart: number) => ({ x: chart - 336, y: 18, w: 318, h: 500 });

  it.each([
    ['desk', 1290, 900, 374],
    ['tablet', 1002, 720, 344],
    ['phone', 1130, 530, 344],
  ])('lies between the ship panel and the edge of the chart on %s', (_, width, height, panel) => {
    const free = freeCentre(width, height, [ship(panel)]);
    expect(free.x).toBe((15 + panel + width) / 2);
    expect(free.y).toBe(height / 2);
    expect(free.width).toBe(width - 15 - panel);
    expect(free.x).toBeGreaterThan(15 + panel);
  });
  it('lies left of the sheet of a world', () => {
    expect(freeCentre(1290, 900, [sheet(1290)])).toEqual({ x: 477, y: 450, width: 954 });
  });
  it('is the centre of the chart when no panel is open', () => {
    expect(freeCentre(1290, 900, [])).toEqual({ x: 645, y: 450, width: 1290 });
  });
  it('keeps the centre of the chart when a panel leaves nothing free', () => {
    expect(freeCentre(360, 640, [{ x: 0, y: 0, w: 360, h: 640 }])).toEqual({ x: 180, y: 320, width: 360 });
  });
});
