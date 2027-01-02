/** @verifies docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/DAT.md §14.79 | docs/MANUAL_PLAN.md §10.76 */
/** The review as two screens mount it: the garrison, which reads the world by itself, and a programme paid in deliveries. */
import { afterEach, expect, it, vi } from 'vitest';
import { act, useState } from 'react';
import {
  ALL_RESOURCE_IDS, ALL_TECH_KEYS, BUILDINGS, blueprint,
  type GroundCard, type GroundWorld,
} from '@atg/shared';
import type { PlanetDetail } from '../api';
import { AudioProvider } from '../audio/useAudio';
import { ProductionOrder } from '../combat/Production';
import { ResearchDelivery } from '../engineering/ResearchDelivery';
import { withStore } from '../testkit/fixtures';
import { mountScreen } from '../testkit/liveScreen';

vi.mock('../components/Hardware', () => ({ Analog: () => null }));
vi.mock('../engineering/Gauges', () => ({ ConsentKey: () => null, PaymentMeter: () => null }));
vi.mock('../combat/Instruments', async (base) => ({ ...(await base<object>()), UnitArt: () => null }));

const surface = (stock: Record<string, number>, unlocked: string[], over: object = {}) =>
  withStore({
    id: 'home', name: 'Aube', climate: 'temperate', size: 'm', quality: 'D', tiles: 4, buildings: [], deposits: [], hibernation: null,
    civil: {
      artificial: false, cycle: null, completedAt: null,
      projects: { terraformer: blueprint('terraformer', 1), artificial_planet_yard: blueprint('artificial_planet_yard', 1) },
    },
    colony: { issued: false, stored: 0, port: false, researched: false, cost: { ore: 5 } },
    stock: Object.fromEntries(ALL_RESOURCE_IDS.map((k) => [k, { amount: stock[k] ?? 0, ratePerDay: 0 }])),
    tech: { available: ALL_TECH_KEYS, maskAllowed: ALL_TECH_KEYS, unlocked, maxLevel: {} },
    ...over,
  } as unknown as PlanetDetail);

let screen: Awaited<ReturnType<typeof mountScreen>>;
afterEach(() => screen?.close());
const words = (selector: string) => (screen.all(selector)[0]?.textContent ?? '').replace(/\s/gu, ' ');

it('garrison: says that another window already unlocked the unit', async () => {
  let known = ['mine', 'workshop'];
  const ground = (unlocked: boolean) =>
    ({
      id: 'home', name: 'Aube', own: true, military: true, timeScale: 1, nowMs: 0,
      capacity: { s: 0, m: 0, l: 0 }, stored: { s: 0, m: 0, l: 0 }, lines: [], units: [],
      supplies: { ore: 500, steel_l: 500 },
      cards: [{ key: 'turret_light', available: true, unlocked, unlockCost: { ore: 30, steel_l: 10 }, missing: [] } as unknown as GroundCard],
    }) as unknown as GroundWorld;
  let learn = () => {};
  function Bench() {
    const [unlocked, set] = useState(false);
    learn = () => set(true);
    return (
      <ProductionOrder world={ground(unlocked)} variant={{ key: 'turret_light', level: 1 }} choose={() => {}}
        controls={{ busy: false, send: () => {}, confirm: () => {} }} />
    );
  }
  screen = await mountScreen(<AudioProvider><Bench /></AudioProvider>, (r) =>
    r.path === '/planets/home' ? { body: surface({ ore: 500, steel_l: 500 }, known) } : undefined,
  );
  await screen.press(screen.find('button', 'Unlock card'));
  expect(words('.unlock-confirm')).toBe('Unlock Light turret · 30 T Ore, 10 T Light steel');
  known = [...known, 'unit_turret_light'];
  await act(async () => learn());
  await screen.wait(6_000);
  expect(words('.unlock-review')).not.toContain('Reading the stock');
  expect(words('.unlock-answer')).toBe('Already unlocked on this world. There is nothing to pay.');
});

it('programme: a delivery is not counted again for the construction, and a part payment unlocks nothing', async () => {
  const bill = BUILDINGS.terraformer.placementCost;
  const world = surface(
    { steel_h: 1500, fuel_cells: 5000, crystal_temperate: 5000 },
    ['mine', 'workshop', 'lab'],
  );
  screen = await mountScreen(
    <ResearchDelivery world={world} node="terraformer" close={() => {}} complete={async () => {}} />,
  );
  await screen.press(screen.all('.project-confirm')[0]!);
  // 1,500 T are delivered: nothing is left for the 1,000 T of the building.
  expect(bill.steel_h).toBe(1000);
  expect(words('[data-part=build] li')).toContain('0 T left after this delivery');
  expect(words('.unlock-warning')).toContain('The store will not cover the construction.');
  expect(words('.unlock-warning')).not.toContain('You can unlock it now');
  expect(words('[data-part=grant] h3').trim()).toBe('What the full payment gives');
});
