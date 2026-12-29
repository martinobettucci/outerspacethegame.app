/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.194 | docs/MANUAL_PLAN.md §10.172 */
/** @verifies docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 | docs/DESIGN_SYSTEM_APP.md §14.194 | docs/MANUAL_PLAN.md §10.172 */
import { afterEach, describe, expect, it } from 'vitest';
import { emptyResidents, jobsOptimal, settleShift, type ShiftInput } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, WorkReading } from '../api';
import { BurnRule, BurnStockNote } from '../codex/BurnGuide';
import { OrderAccount } from '../components/OrderAccount';
import { driveDemand } from '../scenes/three/architecture/buildingDrive';
import { StockUsesContext } from '../stockUses/context';
import { withStore } from '../testkit/fixtures';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { BurnKey } from './BurnReview';
import { burnChoices, burnForecast } from './burnWorld';

const CREW = jobsOptimal('smelter', 1, 0) * 0.7;
const smelter = (change: Partial<PlanetBuilding> = {}) => ({
  id: 'hearth', key: 'smelter', level: 1, status: 'active', tileIndex: 0, recipe: 'steel_l', workforce: CREW,
  runPct: 100, limiting: 'ok', ...change,
}) as unknown as PlanetBuilding;

const planet = ({ buildings = [smelter()], stock = { ore: 200, carbon: 100, fuel_cold: 50 } as Record<string, number>,
  orders = [] as WorkReading[], workforce = CREW } = {}) => {
  const shift: ShiftInput = {
    world: { population: 1000, planetMultiplier: 1, stocks: stock, deposits: {},
      residents: { ...emptyResidents(), human: { children: 0, actives: 1000, seniors: 0 } } },
    posts: [{ buildingId: 'hearth', key: 'smelter', level: 1, recipe: 'steel_l', workforce, runPct: 100, baseBatchesPerDay: 10 }],
    services: [], repairs: [], storageBaseT: 1000, depotBonusT: 0, actives: 1000, assigned: workforce, attending: 0,
  };
  return withStore({
    id: 'world', name: 'Ember', buildings, shift, orders, tiles: 7,
    stock: Object.fromEntries(Object.entries(stock).map(([good, amount]) => [good, { amount, ratePerDay: 0 }])),
  }) as unknown as PlanetDetail;
};

const work = (change: Partial<WorkReading> = {}) => ({
  id: 'fire', kind: 'burn', state: 'running', totalMs: 86_400_000, doneMs: 21_600_000, asOf: new Date().toISOString(),
  price: { ore: 40, fuel_cold: 4 }, taken: { ore: 10, fuel_cold: 1 }, returns: {}, perDay: { ore: 40, fuel_cold: 4 },
  stop: null, endsAt: new Date(Date.now() + 64_800_000).toISOString(), prepaid: false, waitingFor: [],
  subject: { name: 'ore', hostId: 'hearth' }, ...change,
}) as unknown as WorkReading;

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });
const all = (selector: string) => screen!.all(selector);
const text = (selector: string) => all(selector).map((e) => e.textContent).join(' ').replace(/\s+/gu, ' ');
const confirm = () => all('.unlock-confirm')[0]!;

async function stockKey(world: PlanetDetail, lang: 'en' | 'fr' = 'en', good: 'ore' | 'water' = 'ore') {
  screen = await mountScreen(
    <StockUsesContext.Provider value={{ reading: { planet: world } as never, go: () => {} }}>
      <BurnKey good={good} stock={world.stock} />
    </StockUsesContext.Provider>,
    () => ({ body: { orderId: 'fire' } }), lang);
}
async function review(world = planet(), lang: 'en' | 'fr' = 'en') {
  await stockKey(world, lang);
  await screen!.press(all('.burn-key')[0]!);
}

describe('which smelter burns and at what pace', () => {
  it('offers the free smelters at work, the highest level first', () => {
    const world = planet({ buildings: [smelter(), smelter({ id: 'high', level: 3, tileIndex: 2 }),
      smelter({ id: 'busy', level: 2, tileIndex: 3 }), smelter({ id: 'site', status: 'constructing', tileIndex: 4 })],
      orders: [work({ subject: { name: 'ore', hostId: 'busy' } as never })] });
    expect(burnChoices(world).free.map((s) => s.id)).toEqual(['high', 'hearth']);
    expect(burnChoices(planet({ buildings: [] }))).toEqual({ any: false, free: [] });
  });

  it('reads the crew’s pace and the steel that is not made', () => {
    const forecast = burnForecast(planet().shift!, 'hearth');
    expect(forecast.pace).toBeCloseTo(1, 9);
    const made = settleShift(planet().shift!).rates.flows.filter((f) => f.made);
    expect(forecast.notMade.map((f) => f.resource)).toEqual(['steel_l']);
    expect(forecast.notMade[0]!.tPerDay).toBeCloseTo(made[0]!.tPerDay, 9);
    expect(burnForecast(planet({ workforce: 0 }).shift!, 'hearth').pace).toBe(0);
  });
});

describe('the key of the stock window', () => {
  it('is absent without a smelter, or with nothing free to burn', async () => {
    await stockKey(planet({ buildings: [] }));
    expect(all('.burn-key')).toHaveLength(0);
    await screen!.close();
    await stockKey(planet(), 'en', 'water');
    expect(all('.burn-key')).toHaveLength(0);
  });

  it.each([['en', 'No smelter free'], ['fr', 'Aucune fonderie libre']] as const)(
    'says in %s that the only smelter is taken', async (lang, words) => {
      await stockKey(planet({ orders: [work()] }), lang);
      expect(all('.burn-key')[0]!.disabled).toBe(true);
      expect(text('.burn-key')).toContain(words);
    });
});

describe('the review before the order', () => {
  it.each([['en', 'Burn · Ore', 'Nothing comes back'], ['fr', 'Incinérer · Minerai', 'Rien ne revient']] as const)(
    'shows in %s what is lost, the fuel, the time and what is not made, then orders one day', async (lang, title, final) => {
      await review(planet(), lang);
      expect(text('[role="dialog"]')).toContain(title);
      expect(all('[data-part="burn"] li').map((li) => li.getAttribute('data-good'))).toEqual(['ore', 'fuel_cold']);
      expect(text('[data-part="burn"] li strong')).toMatch(/^40\sT 4\sT$/u);
      expect(all('[data-fuel]').map((b) => b.getAttribute('data-fuel'))).toEqual(['fuel_cold', 'fuel_hot', 'fuel_gas']);
      expect(all('[data-smelter]')).toHaveLength(0);
      expect(text('[role="dialog"]')).toContain(final);
      expect(all('.burn-warning')).toHaveLength(0);
      expect(screen!.orders()).toHaveLength(0);
      await screen!.press(confirm());
      expect(screen!.orders()).toEqual([{ method: 'POST', path: '/planets/world/burns',
        body: { buildingId: 'hearth', resource: 'ore', fuel: 'fuel_cold', tonnes: 40 } }]);
    });

  it('follows the amount, refuses more than the store and warns of short fuel', async () => {
    await review(planet({ stock: { ore: 200.7, carbon: 100, fuel_cold: 1 } }));
    const amount = all('[data-part="burn"] input')[1]!;
    await screen!.type(amount, '201');
    expect(confirm().getAttribute('aria-disabled')).toBe('true');
    expect(text('[role="dialog"]')).toContain('up to 200');
    await screen!.press(screen!.find('button', 'All'));
    expect(text('[data-part="burn"] li strong')).toMatch(/^200\sT 20\sT$/u);
    expect(text('.burn-warning')).toContain('runs short');
    expect(confirm().getAttribute('aria-disabled')).not.toBe('true');
  });

  it('warns when nobody works at the smelter and still takes the order', async () => {
    await review(planet({ workforce: 0 }));
    expect(text('.burn-warning')).toContain('Nobody works at the smelter');
    expect(confirm().getAttribute('aria-disabled')).not.toBe('true');
  });
});

describe('a burning under way', () => {
  const account = async (order: WorkReading, lang: 'en' | 'fr' = 'en', compact = false) => {
    screen = await mountScreen(
      <OrderAccount work={order} owner={{ id: 'world', name: 'Ember' }} world={planet({ orders: [order] })}
        refresh={async () => {}} compact={compact} />, () => ({ body: {} }), lang);
  };

  it.each([['en', 'Burning', '40 T a day', 'Stop burning'], ['fr', 'Incinère', '40 T par jour', 'Arrêter l’incinération']] as const)(
    'says in %s what burns, at what pace and holds the stop key', async (lang, state, pace, stop) => {
      await account(work(), lang);
      expect(all('[data-order="burn"] li').map((li) => li.getAttribute('data-good'))).toEqual(['ore', 'fuel_cold']);
      expect(text('.burn-account__state')).toContain(state);
      expect(text('.burn-account__state').replace(/\s/gu, ' ')).toContain(pace);
      expect(all('[data-order="burn"] li strong')[0]!.textContent.replace(/\s/gu, ' '))
        .toBe(lang === 'fr' ? 'Reste 30 T sur 40 T' : '30 T left of 40 T');
      expect(all('[data-crew], input[type="range"]')).toHaveLength(0);
      await screen!.press(screen!.find('button', stop));
      expect(screen!.orders()).toHaveLength(0);
      await screen!.press(confirm());
      expect(screen!.orders()).toHaveLength(1);
      expect(screen!.orders()[0]!.path).toContain('fire');
    });

  it('names what it waits for', async () => {
    await account(work({ state: 'waiting', waitingFor: ['fuel_cold'], perDay: {}, endsAt: null }));
    expect(all('[data-order="burn"]')[0]!.getAttribute('data-state')).toBe('waiting');
    expect(text('.burn-account__state')).toContain('Waits for');
    expect(text('.burn-account__state')).not.toContain('a day');
  });

  it('holds one line with its stop key in the works of the world', async () => {
    await account(work(), 'en', true);
    expect(text('.work-row')).toContain('Burn · Ore');
    expect(text('.work-row')).toContain('25% burned');
    expect(all('.work-row .crew-keys button')).toHaveLength(1);
  });
});

describe('the furnace of a burning smelter', () => {
  const demand = (change: Partial<PlanetBuilding>) =>
    driveDemand(smelter({ runPct: 0, effBatchesPerDay: null, ...change }), 1);

  it('turns at the pace of the burning, whatever the run setting of its recipe', () => {
    expect(demand({ burn: { pace: 1 }, limiting: 'burning' })).toBe(1);
    expect(demand({ burn: { pace: 0.25 }, limiting: 'burning' })).toBeCloseTo(0.5, 12);
    expect(demand({ burn: { pace: 0 }, limiting: 'burning' })).toBe(0);
    expect(demand({ burn: null })).toBe(0);
  });
});

describe('the handbook', () => {
  it.each([['en', '40, 80, and 160'], ['fr', '40, 80 et 160']] as const)('reads the rates in %s from the rule', async (lang, rates) => {
    screen = await mountScreen(<BurnRule lang={lang} />, undefined, lang);
    expect(text('[data-part="burn"]')).toContain(rates);
    expect(text('[data-part="burn"]').replace(/\s/gu, ' ')).toContain(lang === 'fr' ? 'lot de 10 T' : 'Each 10 T');
  });

  it('names the key of the stock window only once a smelter stands', async () => {
    for (const buildings of [[], [smelter()]]) {
      screen = await mountScreen(<BurnStockNote planetId="world" lang="en" />, () => ({ body: { id: 'world', buildings } }));
      expect(all('[data-part="burn-stock"]')).toHaveLength(buildings.length);
      await screen.close();
      screen = undefined;
    }
  });
});
