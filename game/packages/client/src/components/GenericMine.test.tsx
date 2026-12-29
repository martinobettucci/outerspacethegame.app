/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM_APP.md §14.198 */
/** @verifies docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM_APP.md §14.198 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 */
/** @verifies docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/DESIGN_GUIDE.md §§3.3, 6.0 */
/** @verifies docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BASIC_RESOURCES, BUILDINGS, GENERIC_MINE, constructionPace, emptyResidents, gatherFlows, refusals, resourceName, settleShift,
  type IndustryState, type Language, type ShiftInput,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { durationPair } from '../hooks/durations';
import { formatPeople } from '../i18n/displayUnits';
import { PlanetSpends } from '../scenes/PlanetSpends';
import { withStore } from '../testkit/fixtures';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { pressCheck } from '../testkit/pressCheck';
import { LanguageScope } from '../i18n/session';
import { noTeam } from '../i18n/noTeam';
import { mineWords } from '../i18n/genericMine';
import { readWorksite } from '../scenes/three/worksite/site';
import { BuildingPanel } from './BuildingPanel';
import { routeResources } from './route';
import { ResourceLedger } from './ResourceLedger';
import { ShiftForecast } from './ShiftForecast';
import { shiftScope } from './shiftScope';

/** A game day at the clock of these reviews, one game hour a second. */
const DAY_MS = 24_000;
const world = (recipe = 'extract:ore', runPct = 100, left = 0, stock = 0, workforce = 175, attending = 0) => {
  const post: IndustryState = { buildingId: 'site', key: 'mine', level: 3, recipe, workforce, runPct, baseBatchesPerDay: 40 };
  const shift: ShiftInput = {
    world: { population: 1000, planetMultiplier: 1, stocks: { ore: stock, silicon: 24, carbon: 24 },
      deposits: { ore: left }, residents: { ...emptyResidents(), human: { children: 0, actives: 1000, seniors: 0 } } },
    posts: [post], services: [], repairs: [], storageBaseT: 1000, depotBonusT: 0, actives: 1000, assigned: workforce, attending,
  };
  const { rates } = settleShift(shift);
  const building: PlanetBuilding = { ...post, ...rates.industries[0]!, key: 'mine', id: 'site', status: 'active', workforceOptimal: 250,
    tileIndex: 0, completesAt: null, landing: null, dwellHours: null, reservedForSelf: null,
    visibility: null, marketSlots: null, lines: null };
  return withStore({
    id: 'world', name: 'Étoile', population: 1000, machining: [], buildings: [building], shift, idle: [], climate: 'temperate', tiles: 7, storageU: rates.storageU,
    deposits: [{ resource: 'ore', remainingT: left }], tech: { worksFactor: 0.75, governingArchetypes: [], unlocked: ['mine'] },
    stock: Object.fromEntries(BASIC_RESOURCES.map(good => [good, { amount: shift.world.stocks[good] ?? 0,
      ratePerDay: rates.stockRates[good] ?? 0 }])), ledger: gatherFlows(rates.flows),
  } as unknown as PlanetDetail, { dayMs: DAY_MS });
};

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });
const text = (selector: string) => screen!.all(selector).map(e => e.textContent).join(' ').replace(/\s/gu, ' ');
async function confirmConversion() {
  const field = screen!.all('[data-part="mine-confirmation"] input')[0]!;
  expect(confirm().getAttribute('aria-disabled')).toBe('true');
  for (const closed of ['false', 'true', 'false']) {
    await pressCheck(screen!, field);
    expect(confirm().getAttribute('aria-disabled')).toBe(closed);
  }
}
const confirm = () => screen!.all('.unlock-confirm')[0]!;
async function open(planet: PlanetDetail, lang: Language) {
  const accepted = vi.fn();
  screen = await mountScreen(<PlanetSpends planet={planet} asked={{ kind: 'generic', buildingId: 'site' }}
    scale={3600} close={() => {}} accepted={accepted} />, () => ({ body: { completesAt: null } }), lang);
  return accepted;
}

const changing = () => {
  const planet = world();
  const b = planet.buildings[0]!;
  b.status = 'constructing';
  b.works = {
    id: 'job', kind: 'generic', state: 'waiting', totalMs: 72000, doneMs: 36000, asOf: new Date().toISOString(),
    price: GENERIC_MINE.cost, taken: { ore: 24, carbon: 12, silicon: 12 }, returns: { ore: 12, carbon: 6, silicon: 6 },
    perDay: { ore: 16, silicon: 8, carbon: 8 }, stop: null, endsAt: null, prepaid: false, waitingFor: ['ore'],
  };
  planet.idle = [{ ...planet.shift!.posts[0]!, recipe: GENERIC_MINE.recipe }];
  planet.shift = { ...planet.shift!, posts: [] };
  return planet;
};
async function panel(planet: PlanetDetail, lang: Language) {
  const building = planet.buildings[0]!, idle = () => {}, ask = vi.fn();
  screen = await mountScreen(
    <LanguageScope lang={lang}><BuildingPanel lang={lang} bodyId={planet.id} refresh={async () => {}} world={planet}
      site={readWorksite(planet, building, 3600)} building={building} scale={3600} ore={0} repairBlocked={false}
      gearInventory={{ items: [], capacity: 50, privateFree: 50, fabricating: [] }}
      storage={{ storageUsedT: 48, storageCapT: 1000, storagePooledT: 0, storageU: 0.048, storageNext: null }}
      workforceAssignable={1000} workforceAssigned={building.workforce} maxLevelBySeed={3} onApply={idle} onLocate={idle}
      onRepair={async () => {}} onLevelUp={idle} onDemolish={idle} onClose={idle} onAbandon={idle}
      onGenericMine={ask} onRetool={idle}
      colony={{ researched: true, issued: false, stored: 0, port: true, cost: {} }}
      onFabricate={idle} onStudy={idle} onBuildShip={idle} /></LanguageScope>, undefined, lang);
  return ask;
}

describe.each(['en', 'fr'] as const)('generic mine, %s', lang => {
  it.each([[0, 0], [175, 175], [175, 50], [250, 0]] as const)(
    'compares the live roster (%s posted, %s in class) with the recommendation before confirmation',
    async (workers, pupils) => {
      const planet = world('extract:ore', 100, 300, 48, workers, pupils);
      await open(planet, lang);
      const change = text('[data-part="mine-change"]');
      // The review keeps the figure. The panel behind it says the rule.
      expect(text('.mine-crew')).toContain(formatPeople(lang, 175));
      expect(change).not.toContain(mineWords[lang].rule(formatPeople(lang, 175)));
      const listed = screen!.all('[data-part="mine-change"] tbody tr');
      expect(listed).toHaveLength(3);
      expect(screen!.all('[data-part="mine-change"] p').map(p => p.textContent)).not.toContain(mineWords[lang].name);
      expect(change).toContain(mineWords[lang].permanent);
      expect(listed[1]!.textContent).toContain(formatPeople(lang, workers - pupils));
      const none = workers === pupils;
      if (none) expect(change).toContain(noTeam[lang].stop);
      if (pupils === 175) expect(change).toContain(noTeam[lang].away);
      const daily = none ? '0' : workers === 250 ? '3.25' : '20.38';
      // The total stands in the comparison alone, the goods below it.
      expect(screen!.all('[data-part="mine-change"] tbody tr')[0]!.children[2]!.textContent.replace(/\s/gu, ' '))
        .toBe((lang === 'fr' ? daily.replace('.', ',') : daily) + ' T');
      expect(screen!.all('.mine-yield p')).toHaveLength(0);
      expect(screen!.all('.mine-yield li')).toHaveLength(BASIC_RESOURCES.length);
      expect(screen!.orders()).toHaveLength(0);
    },
  );

  it('keeps today’s attendance distinct when the new silicon supplies cells for the posted Forged', async () => {
    const planet = world();
    const residents = emptyResidents();
    residents.forged.actives = 250;
    const shift = planet.shift!;
    planet.population = shift.world.population = shift.actives = 250;
    shift.world.residents = residents;
    shift.world.stocks = { water: 10, crystal_hot: 10 };
    shift.assigned = 225;
    shift.posts = [...shift.posts, { buildingId: 'cells', key: 'fuelcell_plant', recipe: 'cells_from_hot',
      level: 1, workforce: 50, runPct: 100, baseBatchesPerDay: BUILDINGS.fuelcell_plant.batchesPerDayByLevel![0]! }];
    const current = settleShift(shift);
    expect(current.hands).toBe(0);
    Object.assign(planet.buildings[0]!, current.rates.industries[0]);
    planet.ledger = gatherFlows(current.rates.flows);
    await open(planet, lang);
    const rows = screen!.all('[data-part="mine-change"] tbody tr');
    const people = (row: number) => Array.from(rows[row]!.children).slice(1).map(cell => cell.textContent);
    expect(text('.mine-crew')).toContain(formatPeople(lang, 175));
    expect(people(1)).toEqual([formatPeople(lang, 0), formatPeople(lang, 175)]);
    expect(rows[0]!.children[2]!.textContent).toMatch(/^24\sT$/u);
    expect(screen!.orders()).toHaveLength(0);
  });

  it('names the staffed separator in the shift chart and removes its marker at zero attendance', () => {
    const view = (attending: number) => shiftScope({
      ...world(GENERIC_MINE.recipe, 100, 0, 0, 175, attending),
      workforceAssignable: 1000, planetEfficiency: 1,
    }, lang);
    expect(view(0).markers).toMatchObject([{ id: 'site', name: mineWords[lang].name + ' · 1', u: 0.7, e: 1 }]);
    expect(view(50).markers[0]?.u).toBe(0.5);
    expect(view(175).markers).toEqual([]);
  });

  it('shows a stopped separator on the curve, with the direct route to its crew', async () => {
    await panel(world(GENERIC_MINE.recipe, 100, 0, 0, 0), lang);
    expect(text('.ls-limiting-line')).toContain(noTeam[lang].stop);
    expect(text('.crew-slider')).toContain(formatPeople(lang, 175));
    expect(text('.ls-efficiency')).toMatch(/(Output|Rendement) ?0/);
    expect(text('.mine-yield li b')).toMatch(lang === 'fr' ? /^(0,00 T ?)+$/ : /^(0\.00 T ?)+$/);
    const edit = screen!.all('[data-action="assign-crew"]')[0]!;
    await screen!.press(edit);
    expect(screen!.focused()).toBe(screen!.all('.production-workforce input')[0]);
    expect(screen!.orders()).toHaveLength(0);
  });

  it('shows the last worker leaving on the total before Apply', async () => {
    const planet = world(GENERIC_MINE.recipe);
    screen = await mountScreen(<ShiftForecast shift={planet.shift!} idle={[]} buildingId="site"
      order={{ workforce: 0, runPct: 100 }} limit={1000} />, undefined, lang);
    expect(text('.shift-forecast__why')).toContain(noTeam[lang].stop);
    const forecast = screen.all('.shift-forecast tbody tr');
    expect(forecast).toHaveLength(1);
    for (const row of forecast) expect(Array.from(row.children).slice(1).map(cell => cell.textContent)).toEqual(['24', '0', '−24']);
  });

  it('offers the full cost on dry ground, even with no ore', async () => {
    const ask = await panel(world(), lang);
    const key = screen!.all('[data-testid="generic-mine-review"]')[0]!;
    expect(text('.mine-order')).not.toContain(mineWords[lang].permanent);
    for (const [good, n] of Object.entries(GENERIC_MINE.cost)) {
      expect(text('.mine-order')).toContain(resourceName(lang, good));
      expect(text('.mine-order')).toContain(n + ' T');
    }
    await screen!.press(key);
    expect(ask).toHaveBeenCalledOnce();
  });

  it('names the blocked work, its stage and the reason and forecasts its total', async () => {
    await panel(changing(), lang);
    const key = screen!.all('[data-testid="generic-mine-review"]')[0]!;
    expect(key.hasAttribute('disabled')).toBe(true);
    expect(text('.mine-refusal')).toContain(refusals.notices.siteBeActiveFreeStructural[lang]);
    expect(text('.site-stage [aria-live]')).toContain(mineWords[lang].name);
    expect(screen!.all('.shift-forecast tbody tr')).toHaveLength(1);
  });

  it('gives the old mine back on abandonment, with a receipt for the actual half', async () => {
    const planet = changing();
    screen = await mountScreen(<PlanetSpends planet={planet} asked={{ kind: 'abandon', buildingId: 'site', workId: 'job' }}
      scale={3600} close={() => {}} accepted={() => {}} />, undefined, lang);
    expect(text('.unlock-review')).toContain(mineWords[lang].cancelWork);
    expect(text('[data-part="refund"]')).toContain('12 T');
  });

  it('names all the goods with their own rates, with no level, conversion or retool key left', async () => {
    await panel(world(GENERIC_MINE.recipe, 50), lang);
    expect(screen!.all('[data-block=generic], [data-use-target=level], [data-use-target=recipe]')).toHaveLength(0);
    expect(screen!.all('[data-block=change] button')).toHaveLength(1);
    expect(text('.cmd-building-title')).toContain(mineWords[lang].name);
    expect(screen!.all('.mine-yield li')).toHaveLength(BASIC_RESOURCES.length);
    for (const good of BASIC_RESOURCES) expect(text('.mine-yield')).toContain(resourceName(lang, good));
    expect(text('.mine-yield')).not.toContain(lang === 'fr' ? '12,00 T' : '12.00 T');
    // The forecast of the setting compares the total, never the goods a second time.
    expect(screen!.all('.shift-forecast tbody tr')).toHaveLength(1);
    for (const good of BASIC_RESOURCES) expect(text('.shift-forecast')).not.toContain(resourceName(lang, good));
  });

  it('forecasts the stop before Apply and the loss on the total', async () => {
    const planet = world(GENERIC_MINE.recipe);
    screen = await mountScreen(<ShiftForecast shift={planet.shift!} idle={[]} buildingId="site"
      order={{ workforce: 175, runPct: 0 }} />, undefined, lang);
    const forecast = screen.all('.shift-forecast tbody tr');
    expect(forecast).toHaveLength(1);
    for (const row of forecast) expect(Array.from(row.children).slice(1).map(cell => cell.textContent)).toEqual(['24', '0', '−24']);
  });

  it('reviews the stopped mine, real team, permanent change, deposit, goods and both clocks, even with no ore', async () => {
    const accepted = await open(world('extract:ore', 50, 400), lang);
    expect(screen!.focused()).toBe(screen!.all('.unlock-cancel')[0]);
    expect(text('.unlock-review')).toContain(lang === 'fr' ? 'définitive' : 'permanent');
    // What comes back is said once, with the price of the works.
    expect(text('.unlock-review').match(lang === 'fr' ? /moitié/g : /\bhalf\b/gi)).toHaveLength(1);
    const before = text('[data-part="mine-change"]');
    expect(before).toContain(resourceName(lang, 'ore'));
    expect(before).toContain('400 T');
    expect(before).toContain('20 T');
    expect(before).toContain('12 T');
    expect(before).toContain(formatPeople(lang, 175).replace(/\s/gu, ' '));
    expect(text('.unlock-review')).toContain(durationPair(54 * 3_600_000, 3600, lang).replace(/\s/gu, ' '));
    for (const resource of BASIC_RESOURCES) expect(text('.mine-outputs')).toContain(resourceName(lang, resource));
    // The old mine currently covers its price per day, but it will stop at the order.
    expect(text('[data-testid="works-short"]')).toContain(resourceName(lang, 'ore'));
    expect(text('.unlock-confirm')).toContain('48 T');
    expect(screen!.all('.unlock-bill li')).toHaveLength(3);
    await screen!.press(confirm());
    expect(screen!.orders()).toHaveLength(0);
    await confirmConversion();
    await screen!.press(confirm());
    await screen!.press(confirm());
    expect(screen!.orders()).toMatchObject([{ method: 'POST', path: '/planets/world/buildings/site/generic-mine' }]);
    expect(accepted).toHaveBeenCalledTimes(1);
  });

  /** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 */
  it('takes a crew on the conversion and sends it with the permanent order', async () => {
    const planet = world('extract:ore', 100, 300, 48);
    withStore(planet, { dayMs: DAY_MS, freeWorkers: 200 });
    await open(planet, lang);
    const dial = screen!.all('input[type=range]')[0]!;
    expect(dial.getAttribute('max')).toBe('100');
    await screen!.type(dial, '100');
    const time = (hours: number) => durationPair(hours * 3_600_000, 3600, lang).replace(/\s/gu, ' ');
    const terms = { industry: 0.75, engineer: 0, trade: 0, rank: 0, agreed: true };
    expect(text('[data-testid=construction-pace]'))
      .toContain(time(constructionPace(3, terms, 100, undefined, 'generic').hours));
    await confirmConversion();
    await screen!.press(confirm());
    expect(screen!.orders()).toMatchObject([{ path: '/planets/world/buildings/site/generic-mine', body: { workers: 100 } }]);
  });

  it('shows a dry seam at zero and the reason a second conversion cannot go ahead', async () => {
    const planet = world();
    planet.buildings.push({ ...planet.buildings[0]!, id: 'other', recipe: GENERIC_MINE.recipe });
    await open(planet, lang);
    expect(text('[data-part="mine-change"]')).toContain('0 T');
    expect(text('.unlock-answer')).toContain(refusals.notices.genericMineTaken[lang]);
    await pressCheck(screen!, screen!.all('[data-part="mine-confirmation"] input')[0]!);
    expect(confirm().getAttribute('aria-disabled')).toBe('true');
    await screen!.press(confirm());
    expect(screen!.orders()).toHaveLength(0);
  });

  it('keeps the names and zero lines of the paused mine in the ledger and forecasts', async () => {
    const planet = world(GENERIC_MINE.recipe, 0);
    expect(routeResources(GENERIC_MINE.recipe)).toEqual(BASIC_RESOURCES);
    screen = await mountScreen(<>
      <ResourceLedger world={planet} lang={lang} />
      <ShiftForecast shift={planet.shift!} idle={[]} buildingId="site" order={{ workforce: 175, runPct: 50 }} />
    </>, undefined, lang);
    const forecast = screen.all('.shift-forecast tbody tr');
    expect(forecast).toHaveLength(1);
    expect(screen.all('.shift-forecast__why')).toHaveLength(0);
    expect(Array.from(forecast[0]!.children).slice(1).map(cell => cell.textContent)).toEqual(['0', '12', '+12']);
    for (const good of BASIC_RESOURCES) {
      const name = resourceName(lang, good);
      const entry = screen.all('.ledger-row').find(node => node.textContent.includes(name))!;
      await screen.press(entry);
      expect(text('.ledger-source').toLowerCase()).toContain(lang === 'fr' ? 'mine générique' : 'generic mine');
    }
  });
});
