/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-58 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O4-19 | docs/COMBAT.md §§4, 26 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { PlanetDetail } from '../api';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { WinterSurface } from '../custody/WinterSurface';
import { ColonyBoard } from './ColonyBoard';
import { stationedUnits } from './garrisonPosts';

const quiet = vi.hoisted(() => ({
  manager: { listener: { field: () => {}, clear: () => {} }, action: { visible: () => {} } },
}));
vi.mock('../audio/useAudio', () => ({ useAudio: () => quiet }));
const bridge = vi.hoisted(() => ({ setView: vi.fn() }));
vi.mock('../state', () => ({ useAppState: () => ({ me: { timeScale: 1 }, setView: bridge.setView }) }));
vi.mock('../custody/SurfaceWatch', () => ({ SurfaceWatch: () => null }));
vi.mock('../custody/SleepWork', () => ({ SleepWork: () => null }));
const optics = vi.hoisted(() => ({ open: (_events: { view: (...args: unknown[]) => void }): unknown => ({}) }));
vi.mock('./three/surfaceRuntime', () => ({
  surfaceLimits: { minZoom: 0.5, maxZoom: 4.5 },
  createSurface: (_host: unknown, _planet: unknown, events: never) => optics.open(events),
}));

const units: NonNullable<PlanetDetail['groundUnits']> = [
  { id: 'c', key: 'tank_combined', level: 3, powered: false },
  { id: 'a', key: 'turret_light', level: 1, powered: true },
  { id: 'b', key: 'cannon', level: 2, powered: true },
];
const world = (changes: Partial<PlanetDetail> = {}) =>
  ({
    id: 'velix', name: 'Velix', climate: 'temperate', tiles: 4, buildings: [], machining: [], groundUnits: units, ...changes,
  }) as unknown as PlanetDetail;
/** The test document has no picture clock. Give the board one before its first effect. */
function PictureClock({ children }: { children: ReactNode }) {
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, 0));
  return children;
}
const board = (planet: PlanetDetail, defend?: (id: string) => void, card: 'mine' | null = null) => (
  <PictureClock><ColonyBoard planet={planet} card={card} selected={null} closeUp={null} scale={1} defend={defend}
    craft={null} command={() => {}} inspect={() => {}} place={() => {}} cancel={() => {}} /></PictureClock>
);

let screen: LiveScreen;
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  optics.open = () => {
    throw Error('No picture');
  };
});
afterEach(async () => {
  await screen?.close();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const names = (selector: string) => screen.all(selector).map((e) => e.getAttribute('aria-label'));

describe('numbers of the installed units', () => {
  it('do not depend on the order of the reading', () => {
    const read = (list: typeof units) => stationedUnits(world({ groundUnits: list })).map((u) => [u.id, u.code, u.powered]);
    expect(read(units)).toEqual([['a', 'G1', true], ['b', 'G2', true], ['c', 'G3', false]]);
    expect(read([...units].reverse())).toEqual(read(units));
    expect(stationedUnits(world({ groundUnits: undefined }))).toEqual([]);
  });
});

describe('surface radar', () => {
  it('lists each installed unit before the plots, in both languages, and opens its station', async () => {
    const defend = vi.fn();
    screen = await mountScreen(board(world(), defend));
    await screen.wait(20);
    expect(names('.surface-guard')).toEqual([
      'Garrison · G1 · Light turret L1 · Powered',
      'Garrison · G2 · Orbital cannon L2 · Powered',
      'Garrison · G3 · Combined tank L3 · Offline',
    ]);
    expect(screen.all('.surface-fallback button').slice(0, 3)).toEqual(screen.all('.surface-guard'));
    expect(screen.all('.surface-guard img').map((e) => e.getAttribute('src'))).toEqual([
      '/generated/models/unit-turret_light-1.webp',
      '/generated/models/unit-cannon-2.webp',
      '/generated/models/unit-tank_combined-3.webp',
    ]);
    await screen.press(screen.all('.surface-guard')[2]!);
    expect(defend.mock.calls).toEqual([['c']]);
    await screen.speak('fr');
    expect(names('.surface-guard')[0]).toBe('Garnison · G1 · Tourelle légère N1 · Alimenté');
    expect(names('.surface-guard')[2]).toMatch(/Hors ligne$/);
  });

  it('leaves only the plots while a building waits for a place', async () => {
    screen = await mountScreen(board(world(), vi.fn(), 'mine'));
    await screen.wait(20);
    expect(screen.all('.surface-fallback button')).toHaveLength(4);
    expect(screen.all('.surface-guard')).toHaveLength(0);
  });
});

it('keeps the units of a sealed world in reach with the power their station reports', async () => {
  const sealed = world({
    size: 'm', quality: 'D', population: 0, stock: {},
    hibernation: { mode: 'sealed', dueMs: 0, sealedMs: 0, calendar: { groups: [] } } as never,
  });
  screen = await mountScreen(<PictureClock><WinterSurface world={sealed} lang="en" craft={null} /></PictureClock>);
  await screen.wait(20);
  // The seal stops the domestic clocks. A powered defense still fires.
  expect(names('.surface-guard').map((n) => n!.split(' · ').at(-1))).toEqual(['Powered', 'Powered', 'Offline']);
  expect(screen.all('.surface-guard').map((e) => e.getAttribute('data-power'))).toEqual(['on', 'on', 'off']);
  await screen.press(screen.all('.surface-guard')[0]!);
  expect(bridge.setView).toHaveBeenCalledWith({ kind: 'combat', bodyId: 'velix', tab: 'garrison', unitId: 'a' });
});

it('gives the same number and the power state on the live picture', async () => {
  optics.open = (events) => {
    const still = () => {};
    return {
      reconcile: () => events.view([], { x: 0, z: 0, zoom: 1, yaw: 45, tilt: 30 }, ['a', 'b', 'c'].map((id, i) => ({ id, x: 50 * i, y: 40 }))),
      dispose: still, zoom: still, key: still, focus: still, focusGuard: still, aim: still, inspect: still, rest: still,
    };
  };
  const defend = vi.fn();
  screen = await mountScreen(board(world(), defend));
  await screen.wait(20);
  expect(screen.all('.surface-guard')).toHaveLength(0);
  expect(names('.planet-post')).toEqual([
    'Garrison · G1 · Light turret L1 · Powered',
    'Garrison · G2 · Orbital cannon L2 · Powered',
    'Garrison · G3 · Combined tank L3 · Offline',
  ]);
  await screen.press(screen.all('.planet-post')[1]!);
  expect(defend.mock.calls).toEqual([['b']]);
});

it.each(['en', 'fr'] as const)('inspects a sealed separator by name without a workforce figure · %s', async lang => {
  const sealed = world({
    size: 'm', quality: 'D', population: 0, stock: {},
    buildings: [{ id: 'one', key: 'mine', level: 3, recipe: 'generic_mine', tileIndex: 0,
      status: 'active', workforce: 0, runPct: 100, effBatchesPerDay: 0 }] as PlanetDetail['buildings'],
    hibernation: { mode: 'sealed', dueMs: 0, sealedMs: 0, calendar: { groups: [] } } as never,
  });
  screen = await mountScreen(<PictureClock><WinterSurface world={sealed} lang={lang} craft={null} /></PictureClock>, undefined, lang);
  await screen.wait(20);
  await screen.press(screen.all('.surface-fallback button').find(node => /Mine générique autonome|Autonomous Generic Mine/.test(node.textContent))!);
  const reading = screen.all('.winter-lab section[aria-live]')[0]!.textContent;
  expect(reading).toContain(lang === 'fr' ? 'Mine générique autonome' : 'Autonomous Generic Mine');
  expect(reading).not.toMatch(/Assigned staff|Personnel affecté/);
});
