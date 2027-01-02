/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @verifies docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2 | docs/DESIGN_SYSTEM_APP.md §14.108 */
/** @verifies docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2 | docs/DESIGN_SYSTEM_APP.md §14.108 | docs/MANUAL_PLAN.md §10.92 | CLAUDE.md §18 */
/** A confirmation that announces an offer leaves when the offer is over. */
import { afterEach, expect, it, vi } from 'vitest';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { ExchangeDeck } from './ExchangeDeck';

vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: { player: { id: 'seller' }, timeScale: 1 }, setView: () => {}, refreshMe: async () => {} }),
}));

let screen: LiveScreen;
afterEach(() => screen?.close());

const lot = { kind: 'item', id: 'kit', key: 'repair_kit', name: 'Repair kit', bond: 1, blocked: null, relistAt: null, public: true };
const listing = {
  id: 'l1', bodyId: 'home', port: 'Velix', marketId: 'm1', slotIndex: 0, seller: 'Seller', own: true, lot,
  resource: 'ore', reserveT: 1, endsAt: null, myBidT: null, canCancel: true, status: 'open', closedAt: null, paidT: null,
};

it('keeps “Listing published.” while the lot is offered and drops it once it is sold', async () => {
  let listed = false, sold = false;
  const board = () => ({
    serverTime: new Date(Date.now()).toISOString(),
    ports: [{ id: 'home', name: 'Velix', own: true, ships: [] }],
    selected: {
      bodyId: 'home', canTrade: true, publicWarehouse: true, hospitality: null, canBrowse: true, dailyMultiplier: 1,
      listingTerms: { rateSource: 'port', fuelRates: { ore: { fuel_cold: 1, fuel_hot: 2, fuel_gas: 3 } } },
      warehouses: [], stock: { fuel_cells: 10 }, assets: listed ? [] : [lot],
      markets: [{ id: 'm1', name: 'Market', level: 1, slots: [listed && !sold ? { mode: 'listing', index: 0 } : null] }],
      listings: listed && !sold ? [listing] : [],
    },
    contacts: [], proposals: [], history: [], claims: [], positions: [],
  });
  screen = await mountScreen(<ExchangeDeck page="auctions" onPage={() => {}} />, (r) => {
    if (r.method === 'POST' && r.path === '/exchange/list') { listed = true; return { body: { id: 'l1' } }; }
    return r.path.startsWith('/exchange') ? { body: board() } : undefined;
  });
  const status = () => screen.all('.ex-status').map((e) => e.textContent).join('|');
  await screen.press(screen.find('button', 'Sell an asset'));
  await screen.press(screen.find('button', 'List an asset'));
  // The sale terms, then the signature of the review.
  await screen.submit(screen.all('form').at(-1)!);
  await screen.submit(screen.all('form').at(-1)!);
  expect(status()).toBe('Listing published.');
  await screen.wait(15_000);
  expect(status()).toBe('Listing published.');
  sold = true;
  await screen.wait(15_000);
  expect(status()).toBe('');
});
