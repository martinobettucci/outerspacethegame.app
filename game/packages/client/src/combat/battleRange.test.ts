/** @spec docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DAT.md §14.91 | docs/DESIGN_SYSTEM_APP.md §14.107 */
/** @verifies docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DAT.md §14.91 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §10.91 */
import { describe, expect, it } from 'vitest';
import * as T from 'three';
import {
  ALL_UNIT_KEYS,
  groundFire,
  type ColonyPost,
  type CombatBoard,
  type CombatReport,
  type CombatWatch,
  type UnitKey,
} from '@atg/shared';
import type { GalaxyBody } from '../api';
import {
  battleRange,
  inRange,
  orbitGround,
  rangeName,
  rangeOf,
  reportRange,
  unitRanges,
  weaponRanges,
} from './battleRange';
import { createBattlefield, localField, fieldGrid } from './battleField';
import { fieldTown } from './fieldTown';
import {
  atRest, FIELD_REACH, HOVER_HEIGHT, HULL_REACH, hoverStation, landingSpots, onScreen, openingView, orbitWorld, RANGE_VIEW,
} from './rangeView';
import { disposeTree } from '../scenes/three/atelier';
import { deckScale } from '../scenes/three/orbitalPlatform';

const guns = [...ALL_UNIT_KEYS];
const fight = (over: object) =>
  ({ id: 'b', mode: 'raid', side: 'attack', ships: [], contacts: [], ground: [], ...over }) as unknown as CombatWatch;
const at = (altitude: string) => fight({ world: { id: 'Velix', name: 'Velix', altitude } });
const gun = (key: UnitKey) => ({ figure: { kind: 'unit', key } });
const hull = (status?: string) => ({ model: { status } });

describe('Field of a battle', () => {
  it('follows the altitude the server gives, and nothing else', () => {
    expect(battleRange(at('hover'))).toBe('hover');
    expect(battleRange(at('landing'))).toBe('landing');
    expect(battleRange(at('landed'))).toBe('landing');
    expect(battleRange(fight({ world: undefined }))).toBe('hover');
    expect(battleRange(fight({ mode: 'duel' }))).toBe('orbit');
  });
  it('puts each weapon exactly where the shared rules let it fire', () => {
    for (const key of guns) {
      const fields = weaponRanges(key);
      expect(fields.includes('hover'), key).toBe(groundFire(key, 1, 'hover', 0) > 0);
      expect(fields.includes('landing'), key).toBe(groundFire(key, 1, 'landed', 0) > 0);
      expect(groundFire(key, 1, 'landing', 0) > 0, key).toBe(groundFire(key, 1, 'landed', 0) > 0);
      expect(fields.length, key).toBeGreaterThan(0);
    }
    expect(weaponRanges('turret_light')).toEqual(['hover']);
    expect(weaponRanges('tank_ground')).toEqual(['landing']);
    expect(weaponRanges('tank_combined')).toEqual(['hover', 'landing']);
  });
  it('separates hulls by status and leads to the field of a chosen unit', () => {
    expect(inRange(hull('hovering'), 'hover')).toBe(true);
    expect(inRange(hull('hovering'), 'landing')).toBe(false);
    expect(inRange(hull('docked'), 'landing')).toBe(true);
    expect(inRange(hull('docked'), 'hover')).toBe(false);
    expect(unitRanges(hull(), 'hover')).toEqual(['hover', 'landing']);
    expect(unitRanges({ figure: { kind: 'planet' } }, 'landing')).toEqual(['hover', 'landing']);
    expect(rangeOf(gun('tank_ground'), 'hover')).toBe('landing');
    expect(rangeOf(gun('tank_combined'), 'landing')).toBe('landing');
    for (const status of ['hovering', 'docked', 'idle', undefined])
      expect(rangeOf(hull(status), 'orbit')).toBe('orbit');
  });
  it('replays an exchange where its ground weapon fires', () => {
    const report = (key?: UnitKey) =>
      ({ hits: [{ replay: key && { from: { kind: 'unit', key }, to: { kind: 'ship' } } }] }) as unknown as CombatReport;
    expect(reportRange(report('tank_ground'), 'hover')).toBe('landing');
    expect(reportRange(report('turret_heavy'), 'landing')).toBe('hover');
    expect(reportRange(report('tank_combined'), 'landing')).toBe('landing');
    expect(reportRange(report(), 'hover')).toBe('hover');
    expect(reportRange(report('turret_light'), 'orbit')).toBe('orbit');
  });
  it('names the three fields in both languages', () => {
    const names = (['orbit', 'hover', 'landing'] as const).flatMap((r) => [rangeName(r, false), rangeName(r, true)]);
    expect(names).toEqual(['Orbit', 'Orbite', 'Hover', 'Survol', 'Landing zone', 'Zone d’atterrissage']);
  });
});

describe('World under a duel', () => {
  const body = (id: string, x: number, over: object = {}) =>
    ({ id, name: id, x, y: 2, bodyType: 'planet', climate: 'hot', size: 'm', ownerId: null, owned: false, annihilated: false, ...over }) as unknown as GalaxyBody;
  const ship = (id: string, x: number, status = 'hovering') => ({ id, x, y: 2, status });
  const duel = fight({ mode: 'duel', ships: ['a'], contacts: ['b', 'c'] });
  const board = (ships: object[], contacts: object[]) => ({ ships, contacts }) as unknown as CombatBoard;
  const chart = [body('sun', 4, { bodyType: 'star' }), body('Ornev', 4, { owned: true }), body('Velix', 9)];

  it('gives the same world to both captains and exposes only its public look', () => {
    const mine = orbitGround(duel, board([ship('a', 4)], [ship('b', 4)]), chart);
    const theirs = orbitGround(
      fight({ mode: 'duel', ships: ['b'], contacts: ['a'] }), board([ship('b', 4)], [ship('a', 4)]), chart,
    );
    expect(mine).toEqual(theirs);
    expect(Object.keys(mine!).sort()).toEqual(
      ['annihilated', 'artificial', 'climate', 'id', 'name', 'settled', 'size', 'x', 'y'],
    );
    expect(mine).toMatchObject({ id: 'Ornev', settled: true, artificial: false });
  });
  it('takes the world with most hulls, then the lowest identifier', () => {
    expect(orbitGround(duel, board([ship('a', 4)], [ship('b', 9), ship('c', 9)]), chart)?.id).toBe('Velix');
    expect(orbitGround(duel, board([ship('a', 9)], [ship('b', 4)]), chart)?.id).toBe('Ornev');
  });
  it('keeps the starfield away from any world, and ignores hulls that are not in this duel', () => {
    expect(orbitGround(duel, board([ship('a', 4, 'idle')], []), chart)).toBeUndefined();
    expect(orbitGround(duel, board([ship('a', 5)], []), chart)).toBeUndefined();
    expect(orbitGround(duel, board([ship('z', 4)], []), chart)).toBeUndefined();
    expect(orbitGround(duel, board([ship('a', 4)], []), [])).toBeUndefined();
    expect(orbitGround(at('hover'), board([ship('a', 4)], []), chart)).toBeUndefined();
    expect(localField(duel)).toBeUndefined();
    const ground = orbitGround(duel, board([ship('a', 4)], []), chart);
    expect(localField(duel, 1, 'orbit', ground)).toEqual({ id: 'Ornev', range: 'orbit', orbit: ground, rate: 1 });
  });
});

describe('Ground of each field', () => {
  const posts: ColonyPost[] = guns.map((key) => ({ id: key, key, powered: true, level: 1 }));
  const terrain = {
    plots: 12, size: 'm' as const, artificial: false, climate: 'temperate' as const,
    plan: { kind: 'local' as const, staffed: true, buildings: [], perimeter: posts },
  };
  const defense = fight({ side: 'defense', world: { id: 'Velix', terrain, altitude: 'hover' }, ground: posts });
  const grid = fieldGrid(terrain);

  it('hands each field its own weapons and leaves the footing of the others', () => {
    expect(localField(defense)?.posts).toEqual(guns.filter((k) => k !== 'tank_ground'));
    expect(localField(defense, 1, 'landing')?.posts).toEqual(['tank_ground', 'tank_antiair', 'tank_combined']);
    const names = (range?: 'hover' | 'landing') => {
      const town = fieldTown(grid, terrain, [], 1, 0, true, range);
      const models: string[] = [];
      town.group.traverse((o) => { if (o.name.startsWith('Emplacement · ')) models.push(o.name.slice(14)); });
      const footing = !!town.group.getObjectByName('Reinforced footings');
      town.dispose();
      disposeTree(town.group);
      return { models: [...new Set(models)].sort(), footing };
    };
    // Weapons that are there but not in the battle still stand on their field.
    expect(names('landing')).toEqual({ models: ['tank_antiair', 'tank_combined', 'tank_ground'], footing: true });
    expect(names('hover').models).not.toContain('tank_ground');
    expect(names().models).toHaveLength(guns.length);
  });
  it('lands every hull on natural ground, clear of the plots, the guns and one another', () => {
    for (const plots of [4, 9, 12, 20])
      for (const artificial of [false, true]) {
        const field = fieldGrid({ ...terrain, plots, artificial });
        const { posts: taken, plot: dome } = fieldTown(field, { ...terrain, plots, artificial }, [], 1);
        const spots = landingSpots(field, 337, artificial, [-1, -1, 1, 1], taken, dome);
        expect(dome).toBeDefined();
        expect(spots).toHaveLength(4);
        for (const [i, spot] of spots.entries()) {
          expect(field.site(spot.x, spot.z)).toBe(-1);
          // On the drum of a platform, on dry ground elsewhere.
          if (artificial) {
            expect(spot.y).toBe(0);
            // The outer drum of the platform ends at 2.78 of its own units.
            expect(Math.hypot(spot.x, spot.z)).toBeLessThan(2.78 * deckScale(field.cols, field.rows) - 0.15);
            // The sea is at -0.51: a crowded small colony lands lower on the slope.
          } else expect(spot.y).toBeGreaterThan(-0.3);
          for (const p of taken) expect(Math.hypot(p.x - spot.x, p.z - spot.z)).toBeGreaterThan(HULL_REACH);
          expect(Math.hypot(dome!.x - spot.x, dome!.z - spot.z)).toBeGreaterThan(dome!.reach);
          for (const q of spots.slice(i + 1))
            expect(Math.hypot(q.x - spot.x, q.z - spot.z)).toBeGreaterThan(HULL_REACH * 1.6);
        }
        expect(landingSpots(field, 337, artificial, [-1, -1, 1, 1], taken, dome)).toEqual(spots);
      }
  });
  it('keeps our hulls on the left and the others on the right, clear of each other', () => {
    const a = T.MathUtils.degToRad(RANGE_VIEW.hover.yaw);
    const right = (p: T.Vector3) => p.x * Math.cos(a) - p.z * Math.sin(a);
    for (const count of [1, 2, 3, 4, 5]) {
      const seats = Array.from({ length: count }, (_, i) => [hoverStation(i, count, -1), hoverStation(i, count, 1)]);
      for (const [mine, theirs] of seats) {
        expect(mine!.y).toBe(HOVER_HEIGHT);
        expect(right(mine!)).toBeCloseTo(-right(theirs!));
        expect(right(theirs!)).toBeGreaterThan(3);
      }
      const ours = seats.map((s) => s[0]!);
      for (const [i, p] of ours.entries())
        for (const q of ours.slice(i + 1)) expect(p.distanceTo(q)).toBeGreaterThan(1.8);
    }
    expect(onScreen('landing', 0, 0, 0).length()).toBeCloseTo(0);
  });
  // Record, survey, field name and camera keys, at 1440, 1152 and on a phone.
  const monitors = [
    { w: 710, h: 555, drop: 50, panels: [[8, 8, 150, 48], [520, 8, 700, 30], [8, 520, 190, 545], [668, 275, 700, 540]] },
    { w: 692, h: 398, drop: 43, panels: [[8, 8, 166, 48], [508, 8, 682, 30], [8, 368, 220, 390], [464, 348, 684, 388]] },
    { w: 555, h: 190, drop: 39, panels: [[8, 8, 130, 48], [385, 8, 545, 26], [8, 162, 160, 184], [352, 140, 546, 180]] },
  ].map((m) => ({ ...m, panels: m.panels.map(([left, top, right, bottom]) => ({ left: left!, top: top!, right: right!, bottom: bottom! })) }));
  type Place = { x: number; y: number };
  /** Units whose tag leaves the picture or goes under a label, in a given view. */
  const hidden = (units: Place[], view: Place & { scale: number }, { w, h, drop, panels }: (typeof monitors)[number]) =>
    units.filter((u) => {
      const x = w / 2 + (u.x - view.x) * view.scale, y = h / 2 + (u.y - view.y) * view.scale + drop;
      const inside = x > 16 && x < w - 16 && y < h && y - drop > 0;
      return !inside || panels.some((b) => x + 16 > b.left && x - 16 < b.right && y > b.top && y - 16 < b.bottom);
    });
  it('frames every landed unit clear of the labels and the keys, wherever it stands', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const monitor of monitors)
      for (let i = 0; i < 150; i++) {
        const units = Array.from({ length: 2 + (i % 3) }, () => ({ x: random() * 6 - 3, y: random() * 1.6 - 0.8 }));
        expect(hidden(units, openingView('landing', units, monitor.panels, monitor), monitor)).toEqual([]);
      }
    const spot = onScreen('landing', 1.3, -0.4, 0.2);
    expect(atRest('landing', spot).x).toBeCloseTo(1.3);
    expect(atRest('landing', spot).y).toBeCloseTo(0.4);
  });
  it('keeps the firing area and the ships in the opening view of a visitor, on a world of any size', () => {
    const phone = monitors[2]!;
    // Past its reach the camera would stop short of the view it was given.
    const reach = (range: 'hover' | 'landing', view: Place) => {
      const centre = onScreen(range, view.x, -view.y, 0);
      return Math.max(Math.abs(centre.x), Math.abs(centre.z));
    };
    for (const size of ['s', 'm', 'l'] as const)
      for (const artificial of [false, true]) {
        const wings = [-1, -1];
        const scene = createBattlefield({ id: 'Velix', range: 'landing', terrain: { climate: 'temperate', size, artificial } }, () => {}, false, wings);
        const area = scene.apron(1);
        const down = wings.map((_, i) => scene.landing(i)!);
        scene.dispose();
        for (const monitor of monitors) {
          const where = size + ' ' + artificial + ' ' + monitor.w;
          for (const count of [1, 2, 3, 4, 5]) {
            const units = [area, ...Array.from({ length: count }, (_, i) => hoverStation(i, count, -1))].map((p) => atRest('hover', p));
            const view = openingView('hover', units, monitor.panels, monitor);
            expect(hidden(units, view, monitor), 'hover ' + where + ' ' + count).toEqual([]);
            expect(reach('hover', view), 'reach of hover ' + where).toBeLessThan(FIELD_REACH);
          }
          const units = [area, ...down].map((p) => atRest('landing', p));
          const view = openingView('landing', units, monitor.panels, monitor);
          expect(hidden(units, view, monitor), 'landing ' + where).toEqual([]);
          expect(reach('landing', view), 'reach of landing ' + where).toBeLessThan(FIELD_REACH);
        }
        // The plain view of the colony loses the firing area of a small world on a phone.
        if (size === 's' && !artificial)
          expect(hidden([atRest('hover', area)], { x: 0, y: 0, scale: phone.h / 11.2 }, phone)).toHaveLength(1);
      }
  });
  it('gives each field a camera and a light of its own', () => {
    const { orbit, hover, landing } = RANGE_VIEW;
    expect(new Set([orbit, hover, landing].map((v) => v.tilt)).size).toBe(3);
    expect(landing.tilt).toBeLessThan(hover.tilt);
    // The sun is high over a colony seen in hover, low at landing.
    const height = (v: { sun: readonly number[] }) => v.sun[1]! / Math.hypot(...v.sun);
    expect(height(landing)).toBeLessThan(height(hover) - 0.2);
  });
  it('sizes the world under a duel and releases it', () => {
    const site = (size: 's' | 'm' | 'l', artificial = false) => ({
      id: 'Ornev', name: 'Ornev', x: 1, y: 2, climate: 'temperate', size, artificial, settled: true, annihilated: false,
    });
    const cover = { get: () => undefined, dispose: () => undefined };
    const radii = (['s', 'm', 'l'] as const).map((size) => {
      const world = orbitWorld(site(size) as never, cover);
      // The crown of the world stays under the hulls, which fly at zero.
      expect(world.root.position.y + world.radius).toBeCloseTo(-2.1);
      disposeTree(world.root);
      return world.radius;
    });
    expect(radii).toEqual([...radii].sort((p, q) => p - q));
    expect(new Set(radii).size).toBe(3);
    const station = orbitWorld(site('m', true) as never, cover);
    station.tick(4, false, new T.OrthographicCamera(), 500);
    disposeTree(station.root);
  });
});
