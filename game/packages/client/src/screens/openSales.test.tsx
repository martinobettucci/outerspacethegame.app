/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** A lot in the room of a market leads to the open sales, an object to sell to its own list. */
import { afterEach, expect, it, vi } from 'vitest';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { MarketScreen } from './MarketScreen';

const asked = vi.hoisted(() => ({ view: {} as object }));
vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: { player: { id: 'seller' }, timeScale: 1 }, view: asked.view, setView: () => {}, refreshMe: async () => {} }),
}));

let screen: LiveScreen;
afterEach(() => screen?.close());

const board = {
  serverTime: new Date(Date.now()).toISOString(), ports: [{ id: 'home', name: 'Velix', own: true, ships: [] }],
  selected: {
    bodyId: 'home', canTrade: true, publicWarehouse: false, hospitality: null, canBrowse: true, dailyMultiplier: 1,
    warehouses: [], stock: {}, assets: [], listings: [], markets: [{ id: 'm1', name: 'Market', level: 2, slots: [null, null] }],
  },
  contacts: [], proposals: [], history: [], claims: [], positions: [],
};

it.each([['live', { sale: 'live' }, 'Open sales'], ['sell', {}, 'Sell an asset']])('opens the auctions on the panel asked: %s', async (_, more, title) => {
  asked.view = { kind: 'market', tab: 'auctions', bodyId: 'home', ...more };
  screen = await mountScreen(<MarketScreen />, (r) => (r.path.startsWith('/exchange') ? { body: board } : undefined));
  const chosen = screen.all('[role="tab"]').filter((tab) => tab.getAttribute('aria-selected') === 'true').map((tab) => tab.textContent);
  expect(chosen).toEqual([title]);
});
