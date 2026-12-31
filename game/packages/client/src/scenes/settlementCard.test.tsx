/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O1-58 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/MANUAL_PLAN.md §10.81 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import type { Desk } from '../components/SettlementCard';
import { GENERIC_MINE } from '@atg/shared';
import { limitingText } from '../components/ResourceLedger';
import { term } from '../i18n/catalogue';
import { ColonyBoard } from './ColonyBoard';
import { DOME, type SurfaceWorld } from './settlement';

const quiet = vi.hoisted(() => ({
  manager: { listener: { field: () => {}, clear: () => {} }, action: { visible: () => {} } },
}));
vi.mock('../audio/useAudio', () => ({ useAudio: () => quiet }));
type Events = { view: (...args: unknown[]) => void; pick: (index: number) => void; aim: (index: number) => void };
const optics = vi.hoisted(() => ({ open: (_events: unknown): unknown => ({}) }));
vi.mock('./three/surfaceRuntime', () => ({
  surfaceLimits: { minZoom: 0.5, maxZoom: 4.5 },
  createSurface: (_host: unknown, _planet: unknown, events: never) => optics.open(events),
}));

const world = (changes: Partial<SurfaceWorld> = {}) =>
  ({
    id: 'velix', name: 'Velix', climate: 'temperate', tiles: 3, buildings: [], population: 243, popCap: 400,
    colonizedAt: '2026-12-01', ...changes,
  }) as SurfaceWorld;
function PictureClock({ children }: { children: ReactNode }) {
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, 0));
  return children;
}
const board = (planet: SurfaceWorld, affairs?: (desk: Desk) => void, card: 'mine' | null = null) => (
  <PictureClock><ColonyBoard planet={planet} card={card} selected={null} closeUp={null} scale={1} affairs={affairs}
    craft={null} command={() => {}} inspect={() => {}} place={() => {}} cancel={() => {}} /></PictureClock>
);
let screen: LiveScreen;
let events: Events | undefined;
const focus = vi.fn();
function picture() {
  optics.open = (given) => {
    events = given as Events;
    const live = { reconcile: () => events!.view([], { x: 0, z: 0, zoom: 1, yaw: 45, tilt: 30 }, [], [], { x: 300, y: 260, top: 210 }) };
    return { ...live, focus, aim: () => {}, rest: () => {}, leaveSite: () => {}, dispose: () => {} };
  };
}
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

it.each(['en', 'fr'] as const)('shows the separator and the correct mine name when the camera is offline in %s', async lang => {
  const b = { id: 'm', tileIndex: 0, key: 'mine', level: 3, recipe: GENERIC_MINE.recipe, status: 'active' };
  const buildings = [b] as SurfaceWorld['buildings'];
  screen = await mountScreen(board(world({ buildings })), undefined, lang);
  await screen.wait(20);
  const image = screen.all('.surface-fallback img')[0]!;
  expect(image.getAttribute('src')).toBe('/generated/models/generic-mine-3.webp');
  expect(image.parentElement!.textContent).toContain(lang === 'fr' ? 'Mine générique autonome' : 'Autonomous Generic Mine');
});

describe('settlement dome on the surface', () => {
  it('carries one marker named in both languages and opens the four desks', async () => {
    picture();
    const affairs = vi.fn();
    screen = await mountScreen(board(world(), affairs));
    await screen.wait(20);
    expect(names('.settlement-mark')).toEqual(['Settlement of Velix: 243k residents']);
    await screen.press(screen.all('.settlement-mark')[0]!);
    expect(names('.settlement-card')).toEqual(['Settlement dome · Velix']);
    expect(screen.all('.settlement-desks button').map((b) => b.textContent!.trim())).toEqual(['Population', 'Supplies', 'Government', 'Statistics']);
    expect(screen.all('.settlement-card .station-card__gauge')[0]!.textContent).toContain('243k / 400k');
    await screen.press(screen.all('.settlement-desks button')[3]!);
    expect(affairs).toHaveBeenLastCalledWith('statistics');
    expect(screen.all('.settlement-card')).toHaveLength(1);
    await screen.press(screen.all('.settlement-desks button')[1]!);
    expect(affairs).toHaveBeenLastCalledWith('supplies');
    expect(screen.all('.settlement-card')).toHaveLength(0);
  });
  it('opens from the picture itself', async () => {
    picture();
    screen = await mountScreen(board(world()));
    await screen.wait(20);
    events!.pick(DOME);
    await screen.wait(5);
    expect(screen.all('.settlement-card')).toHaveLength(1);
    // Without a way to the desks there is nothing to press but Close.
    expect(screen.all('.settlement-card button')).toHaveLength(1);
  });
  it('explains a derelict dome in one sentence and offers no order', async () => {
    picture();
    screen = await mountScreen(board(world({ population: 0, colonizedAt: null, ruins: true })));
    await screen.wait(20);
    expect(names('.settlement-mark')).toEqual(['Derelict dome on Velix']);
    await screen.press(screen.all('.settlement-mark')[0]!);
    const card = screen.all('.settlement-card')[0]!;
    expect([...card.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['People lived under this dome. They are gone, and nobody runs this world.']);
    expect(card.querySelectorAll('button')).toHaveLength(1);
  });
  it('shows nothing on a wild world, nor while a building waits for a place', async () => {
    picture();
    screen = await mountScreen(board(world({ population: 0, colonizedAt: null })));
    await screen.wait(20);
    expect(screen.all('.settlement-mark')).toHaveLength(0);
    await screen.close();
    screen = await mountScreen(board(world(), undefined, 'mine'));
    await screen.wait(20);
    expect(screen.all('.settlement-mark')).toHaveLength(0);
  });
  it('heads the parcels when the picture is down', async () => {
    screen = await mountScreen(board(world()));
    await screen.wait(20);
    expect(screen.all('.surface-fallback button')[0]!.getAttribute('aria-label')).toBe('Settlement of Velix: 243k residents');
    await screen.press(screen.all('.surface-settlement')[0]!);
    expect(screen.all('.settlement-card')).toHaveLength(1);
  });

  it.each(['en', 'fr'] as const)('shows limiting text for stopped buildings in the surface plot in %s', async lang => {
    picture();
    const stops = ['no_team', 'paused', 'stopped', 'storage_full', 'deposit_dry'];
    for (const limiting of stops) {
      const buildings = [{ id: 'f', tileIndex: 0, key: 'fuelcell_plant', level: 3, status: 'active', limiting }] as SurfaceWorld['buildings'];
      screen = await mountScreen(board(world({ buildings })), undefined, lang);
      await screen.wait(20);
      events!.aim(0);
      await screen.wait(5);
      const plot = screen.all('.surface-plot')[0]!;
      const text = plot.textContent!;
      expect(text).toContain(limitingText(lang, limiting));
      expect(text).not.toContain(term(lang, 'active'));
      await screen.close();
    }
    for (const limiting of ['ok', 'understaffed']) {
      const buildings = [{ id: 'f', tileIndex: 0, key: 'fuelcell_plant', level: 3, status: 'active', limiting }] as SurfaceWorld['buildings'];
      screen = await mountScreen(board(world({ buildings })), undefined, lang);
      await screen.wait(20);
      events!.aim(0);
      await screen.wait(5);
      const plot = screen.all('.surface-plot')[0]!;
      const text = plot.textContent!;
      expect(text).toContain(term(lang, 'active'));
      await screen.close();
    }
  });
});
