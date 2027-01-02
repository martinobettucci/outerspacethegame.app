/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 | docs/AUDIO_PLAN.md §18 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 | docs/AUDIO_PLAN.md §18 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @verifies docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { describe, it, expect } from 'vitest';
import {
  BUILDINGS, GENERATOR_KEYS, powerSummary, type PowerStop,
  isActorSound,
  ALL_ACTOR_SOUNDS,
  MACHINE_LOOPS,
  machineSources,
  PROGRAM_COUNT,
  programSources,
} from '@atg/shared';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { engineNoise, localIndustry, project, hullSound } from './locations';
import type { PlanetDetail } from '../api';
import { receipt } from './orders';
import { ListeningDesk } from './listeningDesk';
import type { Burn } from '../scenes/three/burn';

const world = (over: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
  ({
    population: 310,
    planetEfficiency: 1,
    popCap: 600,
    tiles: 3,
    machining: [],
    buildings: [
      { id: 'one', key: 'telescope', status: 'active', level: 1,
        workforce: 7, workforceOptimal: 10, workforceU: 0.7, runPct: 100, tileIndex: 0, ...over },
    ],
    ...extra,
  }) as unknown as PlanetDetail;
const pins = [
  { x: 100, y: 300, top: 2 },
  { x: 500, y: 300, top: 3 },
];
const locate = (p: PlanetDetail, now = 0) => localIndustry(p, pins, 600, 600, 'one', now, 3600);
const pose = (over: Partial<Burn> = {}) =>
  ({ heat: 0, thrust: 0, brake: 0, phase: 'hover', ...over }) as Burn;
const ship = { id: 'crane', hullCategory: 'cargo', hullSize: 's', status: 'hovering', crewCount: 2 };
describe('The heard scene follows the public view', () => {
  it('resolves a unique pair of files for every building, ground unit, drive state and ship', () => {
    expect(machineSources('artificial_land')).toEqual(machineSources('platform'));
    const clips = [...Object.keys(BUILDINGS).filter((k) => k !== 'artificial_land'), ...MACHINE_LOOPS];
    expect(ALL_ACTOR_SOUNDS.size).toBe(49);
    expect(clips).toHaveLength(90);
    const paths = new Set<string>();
    const add = (pair: string[]) => {
      expect(pair.map((p) => p.slice(-3)).sort()).toEqual(['mp3', 'ogg']);
      for (const path of pair) {
        expect(paths.has(path)).toBe(false);
        expect(existsSync(fileURLToPath(new URL('../../public' + path, import.meta.url))), path).toBe(
          true,
        );
        paths.add(path);
      }
    };
    for (const k of clips) {
      if (!isActorSound(k) && !MACHINE_LOOPS.some((v) => v === k)) throw Error(k);
      add(machineSources(k as Parameters<typeof machineSources>[0]));
    }
    for (const m of ['trade', 'battle', 'work', 'release'] as const)
      for (let i = 0; i < PROGRAM_COUNT; i++) add(programSources(m, i));
    expect(() => programSources('work', PROGRAM_COUNT)).toThrow();
    expect(paths.size).toBe(204);
  });
  it.each(GENERATOR_KEYS)('hears %s in proportion to power and stops when the store fills', key => {
    const site = { key, workforce: 0, workforceOptimal: 0, workforceU: 0, runPct: 100 };
    const read = (fraction: number, stop: PowerStop) => locate(world(site, {
      power: powerSummary({ placementStop: null, sites: [{ buildingId: 'one', key, level: 1, stop }],
        day: [{ sunMinutes: 360 * fraction, windSpeed: fraction, weather: 'clear', fromMinute: 0, toMinute: 1440 }] }),
    })).sources[0]!;
    expect(read(.5, null)).toMatchObject({ clip: key, id: 'one' });
    expect(read(.5, null).power).toBeGreaterThan(0);
    expect(read(.5, null).power).toBeLessThan(read(1, null).power);
    expect(read(1, 'storage_full').power).toBe(0);
    expect(read(1, 'stopped').power).toBe(0);
  });

  it('keeps two installations of one type as two voices, using the received shift', () => {
    const p = world();
    const first = p.buildings[0]!;
    const second = { ...first, tileIndex: 1, id: 'two', workforce: 2, workforceU: 0.2 };
    const {
      sources: [a, b],
    } = locate({ ...p, buildings: [first, second] });
    expect(a).toMatchObject({ selected: true, id: 'one', clip: 'telescope' });
    expect(a!.x).toBeCloseTo(-2 / 3);
    expect(b!.x).toBeCloseTo(2 / 3);
    expect(a!.rate).toBeCloseTo(0.972);
    expect(b!.power).toBeLessThan(a!.power);
    expect(locate(world({ workforce: 0 })).sources[0]!.power).toBe(0);
    expect(locate(world({ runPct: 0 })).sources[0]!.power).toBe(0);
    expect(b!.selected).toBe(false);
    expect(locate(world({ tileIndex: 2 })).sources).toEqual([]);
    expect(locate(world({ tileIndex: null }, { tiles: 1 })).sources[0]!.x).toBeCloseTo(2 / 3);
    expect(project({ x: 10, y: 15 }, 20, 30)).toEqual({ x: 0, y: 0 });
  });
  it('requires a current paid shift and follows crew, shock and extinguishing in game time', () => {
    const condition = { incidentAt: 0, hp: 1050, maxHp: 1500, repairDueAt: 2000, abandoned: false };
    const p = world({ condition });
    expect(locate(p, 1000).sources.map((s) => s.clip)).toEqual(['telescope', 'fire', 'repair']);
    expect(locate(p, 2000).sources.map((s) => s.clip)).toEqual(['telescope', 'fire']);
    expect(locate(p, 6000).sources.map((s) => s.clip)).toEqual(['telescope']);
    expect(locate(p, 6000).working).toBe(false);
    expect(locate(world({ condition: { ...condition, abandoned: true } })).sources[0]!.power).toBe(0);
    expect(locate(world({}, { population: 0 })).sources[0]!.power).toBe(0);
    const job = (status: string) =>
      locate(
        world(
          { status: 'constructing', completesAt: status === 'running' ? 1500 : null, works: { state: status } },
        ),
      );
    expect(job('waiting').working).toBe(false);
    expect(job('waiting').sources.some((s) => s.power > 0)).toBe(false);
    expect(job('running').sources.map((s) => s.clip)).toEqual(['telescope', 'building']);
  });
  // @verifies docs/BACKLOG.md#O1-90 | docs/DESIGN_SYSTEM_APP.md §14.143
  it('keeps a world dock audible and silences a guest even in its own monitor', () => {
    const listen = (status: string, monitor = false) =>
      engineNoise({ ...ship, status, followShipId: 'host' }, pose(), { x: 0, y: 0 }, false, monitor);
    for (const status of ['docked', 'stranded', 'warehoused']) expect(listen(status)).toHaveLength(0);
    expect(listen('docked', true)[0]).toMatchObject({ clip: 'cargo_s' });
    expect(listen('docked', true)[0]!.power).toBe(0);
    expect(engineNoise({ ...ship, status: 'docked' }, pose(), { x: 0, y: 0 }, false, true)[0]!.power).toBeGreaterThan(0);
    // Dark and silent: the monitor keeps the voice at zero, so that it winds down.
    for (const status of ['stranded', 'warehoused'])
      expect(listen(status, true)).toMatchObject([{ clip: 'cargo_s', power: 0 }]);
    expect(hullSound({ ...ship, hullCategory: 'probe' })).toBe('probe');
    expect(hullSound({ ...ship, hullCategory: 'unknown' })).toBeUndefined();
    const burn = (state: Partial<Burn>) =>
      engineNoise(ship, pose(state), { x: 0, y: 0 }, true).map((s) => s.clip);
    expect(burn({ phase: 'preheat', heat: 1 })).toEqual(['cargo_s']);
    expect(burn({ phase: 'launch', heat: 1, thrust: 0.9 })).toEqual(['cargo_s', 'hot']);
    expect(burn({ phase: 'brake', heat: 1, brake: 0.6 })).toEqual(['cargo_s', 'coast']);
    expect(burn({ phase: 'hover' })).toEqual(['cargo_s']);
  });
  it('the winch cues use the position of the moving vessel and die on release',()=>{
    const order={id:'q',world:'w',started:5000,due:10000,target:2,delivered:1}
    const sound=(at:number,running=true)=>engineNoise({...ship,status:'hovering',noxWork:running?order:null},
     pose(),{x:-.43,y:.12},true,false,at)
    const start=sound(5000).at(-1)
    expect(start).toMatchObject({clip:'crystal_extractor',x:-.43,y:.12,selected:true})
    expect(start!.rate!).toBeGreaterThan(sound(7500).at(-1)!.rate!)
    expect(sound(9999).at(-1)!.rate!).toBeCloseTo(start!.rate!)
    expect(sound(10000)).toHaveLength(1)
    expect(sound(7500,false)).toHaveLength(1)
    expect(receipt('/ships/wing/nox',{action:'lower'})).toEqual({id:'wing',mood:'work'})
  })
  it('gives a detail view priority and releases only the departing scene', () => {
    let n = 0;
    const desk = new ListeningDesk(() => n++);
    const chart = {},
      bay = {},
      cast = {};
    desk.register(cast, new Map([['s', { actor: 'cargo_m', voice: { people: 'forged', gender: 'he' } }]]));
    desk.field(chart, locate(world()).sources, 1, 1);
    expect(desk.ambience).toEqual(['telescope']);
    expect(desk.identify('one').pan).toBeCloseTo(-2 / 3);
    desk.field(bay, engineNoise(ship, pose(), { x: 3, y: 0 }, true), 1, 3);
    desk.field(chart, locate(world()).sources, 2, 1);
    expect(desk.ambience).toEqual([]);
    expect(desk.identify('one').actor).toBeUndefined();
    expect(desk.identify('crane')).toEqual({ actor: 'cargo_s', pan: 1 });
    desk.clear(bay);
    expect(desk.identify('s')).toEqual({ actor: 'cargo_m', pan: 0, voice: { people: 'forged', gender: 'he' } });
    expect(desk.ambience).toEqual(['telescope']);
    expect(n).toBe(3);
    desk.clear(cast);
    expect(desk.identify('s').actor).toBeUndefined();
    desk.dispose();
    expect(desk.identify('one').actor).toBeUndefined();
  });
});
describe('Local acknowledgements', () => {
  it('passes no messages, trade quantities, names or preview information', () => {
    for (const p of [
      '/auth/create',
      '/test/grant',
      '/ships/a/preview',
      '/planets/x/governors/preview',
      '/exchange/quote',
      '/channels/a/messages',
    ])
      expect(receipt(p, { body: 'private' })).toBe(null);
    expect(receipt('/combat/orders', { action: 'raid', shipIds: ['s', 'b'], targetId: 'x' })).toEqual({
      id: 's',
      mood: 'battle',
    });
    expect(receipt('/combat/orders', { action: 'unit_build', key: 'turret_heavy' })).toEqual({
      actor: 'turret_heavy',
      mood: 'work',
    });
    expect(receipt('/planets/x/buildings/r/repair', { ore: 77 })).toEqual({ id: 'r', mood: 'work' });
    expect(receipt('/planets/x/build', { building: 'depot', tileIndex: 1 })).toEqual({
      mood: 'work',
      actor: 'depot',
    });
    expect(receipt('/planets/x/probes/send', { x: 72, y: 100 })).toEqual({ actor: 'probe' });
    expect(receipt('/planets/x/ships', { category: 'cargo', size: 'm', name: 'private' })).toEqual({
      mood: 'work',
      actor: 'cargo_m',
    });
    expect(receipt('/ships/xyz/move', { x: 3 })).toEqual({ id: 'xyz' });
    expect(receipt('/exchange/offers', { shipId: 's', units: 3000 })).toEqual({ id: 's', mood: 'trade' });
  });
});
