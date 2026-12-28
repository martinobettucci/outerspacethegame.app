/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @verifies docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1, 11.2, 11.5, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import {
  ALL_RESOURCE_IDS, CHARTER_CELLS, CHARTER_FOUNDERS, FUEL_RATE_MAX, FUEL_RATE_MIN, STAR_FUELS, type FuelRates, type FuelTerms,
  type ResourceId,
} from '@atg/shared';
import type { GalaxyBody, StargateView } from '../api';
import { ExchangeCodexSection } from '../codex/exchange';
import { Charters } from '../diplomacy/Charters';
import { GatePassage } from '../diplomacy/GatePassage';
import { Council, useOrders } from '../diplomacy/orders';
import { DecisionDialog } from '../diplomacy/Pieces';
import { Report } from '../diplomacy/Report';
import { fuelLabels } from '../i18n/fuelLabels';
import { routeValue } from '../i18n/issuedNames';
import { hull } from '../testkit/fixtures';
import { mountScreen, type LiveScreen, type Request } from '../testkit/liveScreen';
import { AutoOrders } from '../exchange/AutoOrders';
import { ExchangeDeck } from '../exchange/ExchangeDeck';
import { exchangeText } from '../exchange/en';
import { marketFr } from '../exchange/fr';
import { packAfter } from '../exchange/desk';
import { purseOf, quoteFuels } from './tender';
import type { ExchangeShip } from '@atg/shared';

vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: { player: { id: 'seller' }, planets: [], timeScale: 1 }, setView: () => {}, refreshMe: async () => {} }),
}));

const rates = (value: number) => Object.fromEntries(ALL_RESOURCE_IDS.map((id: ResourceId) =>
  [id, Object.fromEntries(STAR_FUELS.map((fuel, i) => [fuel, value * (i + 1)]))])) as FuelRates;
const guarded = { body: { limits: {}, byLoadU: [1, 2, 3], reserveU: 1 } };
const terms: FuelTerms = { bodyId: 'home', rates: rates(0.5) };

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

const radio = (fuel: (typeof STAR_FUELS)[number]) => screen!.all('.fuel-tender input')[STAR_FUELS.indexOf(fuel)]!;
/** A browser marks the radio before the click event reaches the page. */
const choose = (fuel: (typeof STAR_FUELS)[number]) => {
  const field = radio(fuel);
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'checked')!.set!.call(field, true);
  return screen!.press(field);
};

describe('the cost of the missing part', () => {
  const purse = purseOf({ cargo: { ore: 4, fuel_hot: 3 }, fuel: { cold: 10 }, fuelType: 'cold' });

  it('converts only what the hold lacks, each type at its own rate', () => {
    const [cold, hot, gas] = quoteFuels({ terms, purse, resource: 'ore', dueT: 10 });
    expect(cold!.parts).toMatchObject({ goodT: 4, replacedT: 6, fuelT: 3, fromHoldT: 0, fromTankT: 3, shortT: 0 });
    expect(hot!.parts).toMatchObject({ fuelT: 6, fromHoldT: 3, fromTankT: 0, shortT: 3 });
    expect(gas!.parts).toMatchObject({ fuelT: 9, shortT: 9 });
  });

  it('marks the type that is being bought, and counts an asked fuel one for one', () => {
    const quotes = quoteFuels({ terms, purse, resource: 'fuel_cold', dueT: 4, buying: 'fuel_gas' });
    expect(quotes.map((q) => q.buying)).toEqual([false, false, true]);
    expect(quotes[0]).toMatchObject({ rate: 1, parts: { fuelT: 4, fromTankT: 4 } });
  });

  it('counts the fuel that leaves the hold in the containers after the trade', () => {
    const ship = { cargo: { ore: 4, fuel_hot: 3 }, items: [], occupied: 7 } as unknown as ExchangeShip;
    const ore = { kind: 'resource', key: 'ore', tons: 4 } as const, water = { kind: 'resource', key: 'water', tons: 2 } as const;
    expect(packAfter(ship, ore, water)).toBe(5);
    expect(packAfter(ship, ore, water, { fuel_hot: 3 })).toBe(2);
  });
});

describe('a toll that the hold cannot cover', () => {
  const gate = {
    id: 'g', aBodyId: 'home', bBodyId: 'far', ownerId: 'other', status: 'active', tollResource: 'ore', tollAmount: 10,
    stakeholder: false, admitted: true, lostBodyId: null,
  } as unknown as StargateView;
  const bodies = [{ id: 'home', name: 'Aube' }, { id: 'far', name: 'Velix' }] as GalaxyBody[];
  const passage = (cargo: object, notes: string[] = []) => <GatePassage
    ship={hull({ status: 'docked', dockedBodyId: 'home', cargo, fuel: { cold: 10, hot: 0, gas: 0 } } as never)}
    fleet={[]} gates={[gate]} bodies={bodies} onNotice={() => undefined} onPassed={() => notes.push('passed')} />;
  const crossing = () => screen!.find('button', /→ Velix/);
  let raised = false;
  const service = ({ method, path }: Request) => {
    if (path.endsWith('/fuel-limits?gateId=g')) return guarded;
    if (path === '/bodies/home/fuel-rates') return { body: { bodyId: 'home', rates: rates(raised ? 0.9 : 0.5) } };
    if (method === 'POST' && raised) return { status: 409, body: { error: 'not_available' } };
    return { body: {} };
  };

  it('stays as it was when the hold covers it: no reading, no plate', async () => {
    raised = false;
    screen = await mountScreen(passage({ ore: 10 }), service);
    expect(screen.all('.fuel-tender')).toHaveLength(0);
    expect(screen.requests).toHaveLength(0);
    await screen.press(crossing());
    expect(screen.orders()[0]!.body).toEqual({ gateId: 'g' });
  });

  it('chooses no type for the captain, then signs the exact cost of the chosen one', async () => {
    raised = false;
    const notes: string[] = [];
    screen = await mountScreen(passage({ ore: 4 }, notes), service);
    expect(crossing().disabled).toBe(true);
    expect(screen.all('.fuel-tender')[0]!.textContent).toContain('Missing · 6 T');
    expect(screen.all('.fuel-tender dl')).toHaveLength(0);
    // Color never stands alone: the two types that this ship lacks carry a named mark.
    expect(screen.all('.fuel-tender svg').filter((mark) => mark.getAttribute('aria-label') === 'Not enough')).toHaveLength(2);
    await choose(('fuel_cold'));
    const plate = screen.all('.fuel-tender dl')[0]!.textContent;
    expect(plate).toContain('From the tank3 T');
    expect(plate).toContain('Left in the tank7 u');
    expect(crossing().disabled).toBe(false);
    await screen.press(crossing());
    expect(screen.orders()).toEqual([{ method: 'POST', path: `/ships/${hull().id}/traverse`,
      body: { gateId: 'g', fuel: { resource: 'fuel_cold', maxT: 3 } } }]);
    expect(notes).toContain('passed');
  });

  it('holds the crossing when the chosen type is short', async () => {
    raised = false;
    screen = await mountScreen(passage({ ore: 4 }), service, 'fr');
    await choose(('fuel_gas'));
    expect(crossing().disabled).toBe(true);
    expect(crossing().textContent).toContain('À charger');
  });

  it('reads the rates again after a refusal, and shows the new cost', async () => {
    raised = false;
    screen = await mountScreen(passage({ ore: 4 }), service);
    await choose(('fuel_cold'));
    raised = true;
    await screen.press(crossing());
    expect(screen.requests.filter((r) => r.path.endsWith('/fuel-rates'))).toHaveLength(2);
    expect(screen.requests.filter((r) => r.path.endsWith('/fuel-limits?gateId=g'))).toHaveLength(2);
    expect(screen.all('.fuel-tender dl')[0]!.textContent).toContain('From the tank5.4 T');
  });

  it('says that the rates are out of reach and offers to read again', async () => {
    let up = false;
    screen = await mountScreen(passage({ ore: 4 }), (r) => up ? service(r) : { status: 503, body: { error: 'unavailable' } });
    expect(screen.all('.fuel-tender [role="alert"]')).toHaveLength(1);
    up = true; raised = false;
    await screen.press(screen.find('button', 'Read again'));
    expect(screen.all('.fuel-tender input')).toHaveLength(3);
  });
});

describe('a price that a world pays to the game', () => {
  /** The owner asks visitors for almost nothing. The game asks for its proposal. */
  const readings = { bodyId: 'home', rates: rates(0.001), proposed: rates(0.5) };
  const stock = { fuel_cells: 1, fuel_cold: 40 };

  it('takes the proposed rate and leaves no room for a tank', () => {
    const cold = quoteFuels({ terms: { ...readings, rates: readings.proposed }, purse: { cargo: stock }, resource: 'fuel_cells', dueT: 5 })[0]!;
    expect(cold.parts).toMatchObject({ goodT: 1, replacedT: 4, fuelT: 2, fromHoldT: 2, fromTankT: 0 });
  });

  // The world eats its cells while the owner reads: a signature to the gram would always be refused.
  it('lists an object with a bond paid in cells, then in fuel', async () => {
    const lot = { kind: 'item', id: 'kit', key: 'repair_kit', name: 'Repair kit', bond: 5, blocked: null, relistAt: null, public: true };
    const board = {
      serverTime: new Date(Date.now()).toISOString(), ports: [{ id: 'home', name: 'Velix', own: true, ships: [] }],
      selected: {
        bodyId: 'home', canTrade: true, publicWarehouse: true, hospitality: null, canBrowse: true, dailyMultiplier: 1,
        listingTerms: { rateSource: 'port', fuelRates: readings.rates },
        warehouses: [], stock, assets: [lot], markets: [{ id: 'm1', name: 'Market', level: 1, slots: [null] }], listings: [],
      },
      contacts: [], proposals: [], history: [], claims: [], positions: [],
    };
    screen = await mountScreen(<ExchangeDeck page="auctions" onPage={() => {}} />, (r) =>
      r.path.endsWith('/fuel-rates') ? { body: readings } : r.method === 'POST' ? { body: { id: 'l1' } } : { body: board });
    await screen.press(screen.find('button', 'Sell an asset'));
    expect(screen.all('.ex-caution')[0]!.textContent).toContain('Star-fuel can pay the rest');
    await screen.press(screen.find('button', 'List an asset'));
    expect(screen.find('button', 'Review listing').disabled).toBe(true);
    await choose('fuel_cold');
    const plate = screen.all('.fuel-tender dl')[0]!.textContent;
    expect(plate).toContain('From the stock2 T');
    expect(plate).toContain('Left in the stock38 T');
    expect(plate).not.toContain('tank');
    expect(screen.all('form').at(-1)!.textContent).toContain('The seller owns this port');
    await screen.submit(screen.all('form').at(-1)!);
    const review = screen.all('.ex-receipt')[0]!.textContent;
    expect(review).toContain('The seller owns this port');
    expect(review).toContain('0.001 T');
    await screen.submit(screen.all('form').at(-1)!);
    expect(screen.orders()).toEqual([{ method: 'POST', path: '/exchange/list',
      body: expect.objectContaining({ bond: 5, fuel: { resource: 'fuel_cold', maxT: 2.04 } }) }]);
  });
});

describe('the council desk', () => {
  function Desk({ children }: { children: ReactNode }) {
    const orders = useOrders();
    return <Council.Provider value={{
      peerId: 'bo', drafts: new Map(), navigate: () => {}, issue: orders.issue, run: orders.run, busy: orders.busy,
      channels: [] as never, allowance: { pings: 0, maxPings: 5, shares: 0, maxShares: 5 },
    }}>{children}{orders.decision && <DecisionDialog decision={orders.decision} />}</Council.Provider>;
  }

  it('ratifies a charter with the cells of the seat, then with its fuel', async () => {
    const seat = { id: 'home', name: 'Aube', cells: CHARTER_CELLS - 100, fuel: { fuel_cold: 60 } };
    const roster = Array.from({ length: CHARTER_FOUNDERS }, (_, i) => ({ id: `p${i}`, name: `P${i}`, role: i ? 'founder' : 'owner' }));
    const group = { id: 'f1', name: 'Ark', tag: 'ARK', crest: 'orbit', charter: '', role: 'owner', ownerName: 'P0',
      seatId: 'home', seatName: 'Aube', mintedAt: null, roster, invites: [] };
    screen = await mountScreen(<Desk><Charters /></Desk>, (r) => r.path.endsWith('/fuel-rates')
      ? { body: { bodyId: 'home', rates: rates(0.001), proposed: rates(0.5) } }
      : r.path === '/diplomacy/assembly' ? { body: { factions: [group], seats: [seat], banner: null } } : { body: { ok: true } });
    const seal = () => screen!.find('button', 'Ratify charter');
    expect(seal().disabled).toBe(true);
    await choose('fuel_hot');
    expect(screen.all('.dip-founding')[0]!.textContent).toContain('The stock of this world is short of 100 T Hot star-fuel.');
    await choose('fuel_cold');
    expect(seal().disabled).toBe(false);
    await screen.press(seal());
    const decision = screen.all('.dip-dialog')[0]!;
    expect(decision.textContent).toContain('400 T Fuel cells and up to 51 T Cold star-fuel');
  });

  it('buys a scan report with the hold, then with the tank', async () => {
    const copy = {
      id: 'r1', targetName: 'Velix', portName: 'Aube', portId: 'home', outgoing: false, otherName: 'Bo',
      createdAt: '2026-01-02T03:04:05Z', resource: 'ore', tons: 4, offered: true, report: null,
      ships: [{ id: 's1', name: 'Sloop', held: 1, cargo: { ore: 1 }, fuel: { cold: 9, hot: 0, gas: 0 }, fuelType: 'cold' }],
    } as never;
    let raised = false;
    screen = await mountScreen(<Desk><Report copy={copy} /></Desk>, (r) => {
      if (r.path.endsWith('/fuel-limits')) return guarded;
      if (r.path.endsWith('/fuel-rates')) return { body: { bodyId: 'home', rates: rates(raised ? 0.9 : 0.5) } };
      return raised ? { status: 409, body: { error: 'not_available' } } : { body: { ok: true } };
    });
    const buy = () => screen!.find('button', 'Buy report');
    expect(buy().disabled).toBe(true);
    expect(screen.all('.dip-sheet')[0]!.textContent).toContain('Load 3 T more');
    await choose('fuel_cold');
    expect(screen.all('.dip-sheet')[0]!.textContent).not.toContain('Load 3 T more');
    expect(buy().disabled).toBe(false);
    await screen.press(buy());
    await screen.submit(screen.all('.dip-dialog form')[0]!);
    expect(screen.orders()).toEqual([{ method: 'POST', path: '/diplomacy/orders',
      body: { kind: 'settle', id: 'r1', action: 'buy', shipId: 's1', fuel: { resource: 'fuel_cold', maxT: 1.5 } } }]);
    // The port raises its rate: the order is refused and the new cost is read.
    raised = true;
    await screen.press(buy());
    await screen.submit(screen.all('.dip-dialog form')[0]!);
    expect(screen.all('.fuel-tender dl')[0]!.textContent).toContain('From the tank2.7 T');
  });
});

describe('automatic orders', () => {
  const ship = {
    id: 'one', name: 'Sloop', autoTrade: [{ resource: 'water', belowT: 1, buyT: 2 }], tankFuel: 'cold',
    autoTradeRefusals: { water: { at: '2026-01-02T03:04:05Z',
      detail: { key: 'notices.fuelReserveKept' } } },
  } as never;
  it.each(['en', 'fr'] as const)('says why the last attempt bought nothing · %s', async (lang) => {
    screen = await mountScreen(<AutoOrders ship={ship} review={() => undefined} />, undefined, lang);
    const line = screen.all('.ex-last-try');
    expect(line).toHaveLength(1);
    expect(line[0]!.textContent).toContain(fuelLabels[lang].lastTry);
    expect(line[0]!.textContent.length).toBeGreaterThan(fuelLabels[lang].lastTry.length + 25);
  });
});

describe('the words of a payment in fuel', () => {
  it.each(['en', 'fr'] as const)('give the live bounds and never say how a proposal is made · %s', async (lang) => {
    screen = await mountScreen(<ExchangeCodexSection.Body />, undefined, lang);
    const text = screen.all('div')[0]!.textContent.replace(/\s/g, ' ');
    const from = text.indexOf(lang === 'en' ? 'Every world accepts star-fuel' : 'Chaque monde accepte le carburant');
    const part = text.slice(from, text.indexOf(lang === 'en' ? 'Automatic orders' : 'Ordres automatiques', from));
    expect(from).toBeGreaterThan(-1);
    expect(part).toContain(routeValue(FUEL_RATE_MIN, lang));
    expect(part).toContain(String(FUEL_RATE_MAX));
    const plate = Object.values(fuelLabels[lang]).filter((v) => typeof v === 'string').join(' ');
    for (const words of [part, plate]) expect(words).not.toMatch(/census|recensement|share|parts? mondiale|rarity|rareté/i);
  });
  it('fills every line in both languages', () => {
    expect(Object.keys(fuelLabels.fr)).toEqual(Object.keys(fuelLabels.en));
    expect(exchangeText.ratesSaved).not.toBe(marketFr.ratesSaved);
  });
});

describe.each(['en', 'fr'] as const)('the sale quote in %s', (lang) => {
  it.each([false, true])('quotes the fair rate through signature, sealed=%s', async (sealed) => {
    const lot = { kind: 'item', id: 'kit', key: 'repair_kit', name: 'Repair kit' };
    const listing = {
      id: 'sale', bodyId: 'home', seller: 'Farhold', lot, status: 'open', slotIndex: 0,
      resource: 'ore', reserveT: 5, myBidT: null, endsAt: sealed ? new Date(Date.now() + 86400000).toISOString() : null,
      rateSource: 'fair', fuelRates: terms.rates.ore,
    };
    const ship = { id: 'ship', name: 'Tern', key: 'cargo_m', autoTrade: [], docked: true, capacity: 10, occupied: 1,
      cargo: { ore: 1 }, items: [], hull: { hullCategory: 'cargo', hullSize: 'm' },
      reserves: { fuelType: 'cold', fuel: { cold: 10 } } };
    const board = {
      serverTime: new Date().toISOString(), ports: [{ id: 'home', name: 'Velix', own: false, ships: [ship] }],
      selected: { bodyId: 'home', canTrade: true, warehouses: [], stock: {}, assets: [], markets: [], listings: [listing] },
      contacts: [], proposals: [], history: [], claims: [], positions: [],
    };
    let refused = false;
    screen = await mountScreen(<ExchangeDeck page="auctions" onPage={() => {}} />, (r) => {
      if (r.path.endsWith('/fuel-limits')) return guarded;
      if (r.path.endsWith('/fuel-rates')) return { body: { ...terms, rates: rates(0.001) } };
      if (!sealed && r.method === 'POST' && !refused) {
        refused = true;
        listing.fuelRates = rates(0.75).ore;
        return { status: 409, body: { error: 'not_available' } };
      }
      return { body: structuredClone(board) };
    }, lang);
    const t = lang === 'fr' ? marketFr : exchangeText;
    await screen.press(screen.find('button', sealed ? t.bid : t.buyNow));
    const reason = lang === 'fr' ? 'Le vendeur ne possède pas ce port' : 'The seller does not own this port';
    expect(screen.all('form').at(-1)!.textContent).toContain(reason);
    expect(screen.requests.some((r) => r.path.endsWith('/fuel-rates'))).toBe(false);
    await choose('fuel_cold');
    await screen.submit(screen.all('form').at(-1)!);
    const receipt = screen.all('.ex-receipt')[0]!.textContent;
    expect(receipt).toContain(reason);
    expect(receipt).toContain(lang === 'fr' ? '0,5 T' : '0.5 T');
    await screen.submit(screen.all('form').at(-1)!);
    expect(screen.orders()[0]!.body).toMatchObject({
      action: sealed ? 'bid' : 'buy', amountT: 5, fuel: { resource: 'fuel_cold', maxT: 2 },
    });
    if (!sealed) {
      await screen.press(screen.find('button', t.previousStep));
      expect(screen.all('form').at(-1)!.textContent).toContain(lang === 'fr' ? '0,75 T' : '0.75 T');
      expect(screen.orders()).toHaveLength(1);
      expect(screen.requests.some((r) => r.path.endsWith('/fuel-rates'))).toBe(false);
    }
  });
});
