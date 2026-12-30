/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @verifies docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** The colony passes its own readings to the stock window, which hands the
 * choice back to the real panel. Only the sky, sound and network are absent. */
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ResourceId } from '@atg/shared';
import { PlanetView } from '../scenes/PlanetView';
import { pilot } from '../testkit/fixtures';
import { mountScreen, type LiveScreen, type Service } from '../testkit/liveScreen';
import { statsWorld } from '../testkit/statsWorld';
import { building, unlocked, world } from './world.fixture';

const bridge = vi.hoisted(() => ({ scale: 1, setView: vi.fn() }));
vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: { ...pilot, timeScale: bridge.scale }, view: { kind: 'planet', planetId: 'w' },
    setView: bridge.setView, refreshMe: async () => {}, groundEntries: new Map() }),
}));
vi.mock('../scenes/ColonyBoard', () => ({ ColonyBoard: () => null }));
vi.mock('../scenes/three/VesselStage', async (original) => ({
  ...await original<typeof import('../scenes/three/VesselStage')>(), ObjectStage: () => null,
}));
const silent = vi.hoisted(() => ({ manager: {
  setSpace: () => {}, respond: () => {}, playEffect: () => {}, listener: { identify: () => ({ pan: 0 }) },
} }));
vi.mock('../audio/useAudio.tsx', () => ({ useAudio: () => silent }));

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; bridge.setView.mockClear(); });

function service(): Service {
  const town = world({
    buildings: [
      building('mine', { tileIndex: 0, recipe: 'extract:ore' }),
      building('smelter', { tileIndex: 1, recipe: 'steel_l' }),
      building('warehouse', { tileIndex: 2, visibility: 'private' }),
    ],
    planet: { deposits: [{ resource: 'ore', initialT: 12000, remainingT: 12000, ratePerDay: 0, dryAt: null }],
      vehicles: { capacity: { s: 9, m: 9, l: 9 }, stored: { s: 0, m: 0, l: 0 } },
      governance: { fullyGoverned: true, governors: [], required: 1, max: 1, g: 1 } },
    tech: { ...unlocked('mine', 'smelter', 'gear_arc_furnace', 'warehouse'), governingArchetypes: ['mercantile'] },
  });
  const planet = statsWorld({ ...town, peoples: statsWorld().peoples, ledger: undefined, power: undefined });
  return ({ path }) => {
    if (path === '/planets/w') return { body: planet };
    if (path === '/me') return { body: { ...pilot, planets: [{ id: town.id, name: town.name }] } };
    if (path === '/galaxy') return { body: { bodies: [], stargates: [], junkFields: [] } };
    if (path === '/fleet') return { body: { ships: [] } };
    if (path === '/planets/w/items') return { body: { items: [{ itemKey: 'cargo_l1', count: 1 }],
      capacity: 50, privateFree: 49, fabricating: [] } };
    if (path === '/planets/w/manual-offers') return { body: { offers: [{ id: 'm', bodyId: 'w', buyerName: 'Jo',
      giveResource: 'steel_l', giveTons: 7, getResource: 'ore', getTons: 4, status: 'open' }] } };
    if (path.endsWith('/innate-offers')) return { body: { offers: [] } };
    if (path.endsWith('/ship-builds')) return { body: { builds: [] } };
    if (path.includes('/npcs/pods')) return { body: { prices: {}, eligibility: { eligible: false } } };
    if (path === '/npcs') return { body: { npcs: [] } };
    if (path === '/diplomacy/assembly') return { body: { factions: [], seats: [] } };
    if (path.endsWith('/proposals')) return { body: { incoming: [] } };
  };
}

async function follow(good: ResourceId, id: string, mark?: string) {
  const ui = screen!;
  await ui.press(ui.find('.cmd-resource-cell[data-resource="' + good + '"]'));
  await act(async () => { await vi.dynamicImportSettled(); });
  await ui.press(ui.find('[data-stock="sources"]'));
  await ui.press(ui.find('.uses-tile[data-use="' + id + '"]'));
  await ui.wait(1200);
  expect(ui.all('.uses-window,.sample-screen')).toHaveLength(0);
  expect(ui.orders()).toEqual([]);
  if (mark) expect(ui.focused().closest('[data-use-target="' + mark + '"]')).not.toBeNull();
}

describe.each([1, 3600])('stock navigation at ×%i', (scale) => {
  const start = async () => {
    bridge.scale = scale;
    screen = await mountScreen((lang) => <PlanetView planetId="w" lang={lang} />, service());
    return screen;
  };

  it('arrives at a working mine, a converter in its smelter, and a study', async () => {
    const ui = await start();
    await follow('ore', 'building:mine', 'pace');
    await ui.press(ui.find('.ls-inspector-header > button.ls-icon-button'));
    await follow('steel_l', 'gear:arc_furnace', 'make:arc_furnace');
    await ui.press(ui.find('.ls-inspector-header > button.ls-icon-button'));
    await follow('steel_l', 'gear:smelting_run', 'tech:gear_smelting_run');
  });

  it('reopens the same piece without asking for disassembly', async () => {
    const ui = await start();
    await ui.speak('fr');
    for (let visit = 0; visit < 2; visit++) {
      await follow('steel_l', 'disassemble:cargo_l1', 'disassemble:cargo_l1');
      expect(ui.all('[role=dialog]')).toHaveLength(1);
      await ui.press(ui.find('.cmd-warehouse-modal .ls-icon-button'));
      await ui.press(ui.find('.ls-inspector-header > button.ls-icon-button'));
    }
  });

  it('reaches the offer and asks for water on the receiving side of the merchant form', async () => {
    const ui = await start();
    await follow('steel_l', 'offer:m', 'offer:m');
    await follow('water', 'hospitality', 'hospitality');
    await ui.press(ui.focused());
    expect(ui.orders()).toEqual([{ method: 'POST', path: '/planets/w/innate-offers',
      body: { offers: [{ sell: expect.not.stringMatching(/^water$/), want: 'water', price: 2, keepFloorT: 10 }] } }]);
  });

  it('opens the exchange for this port and the requested good', async () => {
    await start();
    await follow('steel_l', 'bourse');
    expect(bridge.setView).toHaveBeenCalledWith({ kind: 'bourse', bodyId: 'w', get: 'steel_l' });
  });
});
