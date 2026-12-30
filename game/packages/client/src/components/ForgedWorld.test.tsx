/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @verifies docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 */
import { emptyResidents, headcount, homeAfterLaunch, residentNeeds, residentTotals, type Residents } from '@atg/shared';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import type { PlanetDetail } from '../api';
import { peoplesCopy } from '../codex/peoplesCopy';
import { LanguageScope } from '../i18n/session';
import { foundingLoad } from '../i18n/berthLabels';
import { homesFacts } from '../interior/homes';
import { LandfallChecklist } from '../registry/LandfallChecklist';
import { partyNeeds } from '../registry/partyNeeds';
import { SustainPanel } from '../registry/SustainPanel';
import { labelledFigures, twice } from '../testkit/labelledFigures';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { NOW, statsWorld } from '../testkit/statsWorld';
import { HomeWarning, reservesOf, SupplyTable } from './FoundingSupplies';
import { PlanetStats } from './PlanetStats';
import { shortagesOf } from './Shortages';
import { teamAlerts } from './teamWatch';
import { YardReadout, launchEstimate } from './YardReadout';

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });
const forged = (): Residents => ({ ...emptyResidents(), forged: { children: 0, actives: 100, seniors: 14 } });
const target = { civilian: 70, engineer: 30, medic: 0, official: 0, soldier: 0 };

function home(counts = forged()): PlanetDetail {
  const planet = statsWorld({ climate: 'hot' });
  const pyramid = residentTotals(counts), population = headcount(pyramid);
  const needs = residentNeeds(counts, true, 0);
  const { water, oxygen, food } = planet.survivalForecasts;
  const empty = { dryAt: new Date(NOW).toISOString(), state: 'projected' as const };
  // Old readings can still be on screen at the instant the last family leaves.
  const deathAt = new Date(NOW + 1000).toISOString();
  return { ...planet, population, pyramid, table: { needs: needs.meals, guests: { human: 0, vess: 0 }, arrivals: {} },
    stock: Object.fromEntries(['water', 'oxygen', 'food_2'].map(key =>
      [key, { amount: key === 'oxygen' ? 8 : 12, ratePerDay: -1 }])),
    survivalForecasts: { water: { ...water!, ...empty, deathAt }, oxygen: { ...oxygen!, ...empty, deathAt }, food },
    peoples: { ...planet.peoples, counts, needs, forged: { awake: 0, standby: 100, maintained: 1,
      shortages: [{ supply: 'water', at: new Date(NOW).toISOString(), now: true },
        { supply: 'cells', at: new Date(NOW).toISOString(), now: true }] },
      next: { supply: 'water', at: new Date(NOW).toISOString(), now: true },
      trades: { target, active: { engineer: 30 }, senior: { engineer: 4 } } },
    ageForecast: { movements: planet.ageForecast.movements,
      points: planet.ageForecast.points.map(p => ({ day: p.day, residents: counts, population })) } };
}

describe.each(['en', 'fr'] as const)('Forged alone · %s', lang => {
  const coolant = lang === 'en' ? /cool(ant|ing water)/i : /refroidissement/i;
  const standby = lang === 'en' ? /standby/i : /veille/i;
  const instant = lang === 'en' ? /instantly|immediately|at once/i : /immédiat|tout de suite/i;
  const course = /training|class|lessons|once trained|housing|extra ration|retired|formation|classe|cours|logement|ration|retraite/i;
  const open = async (world: PlanetDetail) => {
    screen = await mountScreen(<PlanetStats planet={world} lang={lang} first="population" onClose={() => undefined} />, undefined, lang);
    return screen;
  };

  it('keeps chassis flows and their forecast, without a second total or a line about life', async () => {
    const page = await open(home());
    expect(page.all('[data-testid="births-health"]').length).toBe(0);
    expect(page.all('[data-testid="residents"] [data-pass]').map(e => e.getAttribute('data-pass')))
      .toEqual(['built', 'worn', 'overhauled']);
    expect(page.all('[data-testid="population-ages"] .ages-chart').map(e => e.getAttribute('data-folk'))).toEqual(['forged']);
    expect(page.all('[data-testid="population-ages"] .ages-key li').length).toBe(2);
    expect(page.all('[data-testid="residents"]')[0]!.textContent.match(/114k/g)).toHaveLength(1);
    expect(page.all('[data-testid="needs"]')[0]!.textContent).toMatch(coolant);
    expect(page.all('[data-testid="needs"]')[0]!.textContent).not.toMatch(/meals|oxygen|repas|oxygène/i);
    await page.press(page.all('[role="tab"]')[2]!);
    expect(page.all('[data-site="home"]')[0]!.textContent).not.toMatch(/births|naissances/i);
  });

  it.each(['water', 'cells'] as const)('marks only the cause of standby when %s runs out', async supply => {
    const world = home();
    // Nothing is drawn once all chassis are on standby. The other tanks are full.
    world.ledger = {};
    world.peoples.forged.shortages = [{ supply, at: new Date(NOW).toISOString(), now: true }];
    world.peoples.next = world.peoples.forged.shortages[0]!;
    if (supply === 'cells') world.survivalForecasts.water = null;
    const page = await open(world);
    expect(page.all('[data-testid="needs"] [data-short]').map(e => e.getAttribute('data-need'))).toEqual([supply]);
    expect(page.all('[data-supply]').map(e => e.getAttribute('data-supply'))).toEqual([supply]);
  });

  it('calls the water taken by the flying colony coolant and explains standby', () => {
    const world = home();
    world.carrierMigration = { children: 0, actives: 30, seniors: 4, total: 34 };
    const html = renderToStaticMarkup(<LanguageScope lang={lang}><YardReadout world={world} category="combat" size="l" /></LanguageScope>);
    expect(html).toMatch(coolant);
    expect(html).toMatch(standby);
    expect(html).not.toMatch(/food|vivres|oxygen|oxygène|meals|repas/i);
  });

  it('keeps the mixed yard estimate on the same whole seats after a fractional count', () => {
    const mixed = forged();
    mixed.vess.actives = 12;
    const world = home(mixed);
    world.carrierMigration = { children: 0, actives: 34, seniors: 4, total: 38 };
    const exact = structuredClone(mixed);
    exact.vess.actives += 0.125;
    const next = structuredClone(world);
    next.ageForecast.points[0]!.residents = exact;
    expect(launchEstimate(next).stores).toEqual(launchEstimate(world).stores);
  });

  it('sets shares without housing and never quotes lessons, even while drawing a new order', async () => {
    const world = home();
    world.buildings = [];
    const page = await open(world);
    const desk = page.all('[data-testid="trade-school"]')[0]!;
    expect(desk.textContent).toMatch(instant);
    expect(desk.textContent).toMatch(lang === 'en' ? /free|no cost/i : /gratuit|sans frais/i);
    expect(desk.textContent).not.toMatch(course);
    expect(twice(labelledFigures(desk))).toEqual([]);
    const handle = page.all('[data-trade="engineer"]')[0]!;
    await act(async () => { handle.dispatchEvent({ type: 'keydown', key: 'End', target: handle, bubbles: true, defaultPrevented: false }); });
    expect(handle.getAttribute('aria-valuenow')).toBe('100');
    expect(handle.getAttribute('aria-valuetext')).not.toMatch(course);
    expect(desk.textContent).not.toMatch(course);
    expect(page.all('[data-testid="trade-state"]').length).toBe(0);
    expect(page.all('[role="progressbar"]').length).toBe(0);
    expect(page.all('[data-testid="trade-send"]')[0]!.getAttribute('aria-disabled')).toBe('false');
    await page.press(page.all('[data-testid="trade-reset"]')[0]!);
    expect(handle.getAttribute('aria-valuenow')).toBe('30');
  });

  it('names the real shortages once and rejects stale death dates and false team alarms', async () => {
    const planet = home();
    const lines = shortagesOf(planet, lang, NOW);
    expect(lines.map(l => l.supply)).toEqual(['water', 'cells']);
    for (const line of lines) {
      expect(line.tone).toBe('warning');
      expect(line.who).toMatch(standby);
    }
    const page = await open(planet);
    expect(page.all('[data-supply="water"]')[0]!.textContent).toMatch(coolant);
    expect(page.all('[data-testid="survival-alarms"]')[0]!.textContent).not.toMatch(/lost|die|death|mort|perdu|meurt/i);
    const tasks = planet.buildings.slice(0, 3).map((b, i) => ({ ...b, limiting: 'no_team', recipe: i === 2 ? 'extract:oxygen' : b.recipe }));
    expect(teamAlerts({ ...planet, buildings: tasks }).map(a => a.good)).toEqual(['water']);
    const building = planet.buildings.find(b => b.key === 'residential')!;
    planet.clockDeadlines = { water: new Date(NOW).toISOString(), food: new Date(NOW).toISOString() };
    expect(homesFacts({ planet, building, craft: null, gear: null, vehicles: null }, 1).short).toEqual([]);
  });

  it('keeps mixed alarms, births and the class, even with one small Vess child', async () => {
    const actual = forged();
    actual.vess.children = 0.001;
    const mixed = home(actual);
    mixed.peoples.counts = forged(); // Whole seats hide the child.
    const page = await open(mixed);
    expect(page.all('[data-testid="births-health"]').length).toBe(1);
    expect(page.all('[data-testid="trade-school"]')[0]!.textContent).toMatch(course);
    expect(page.all('[data-testid="trade-state"]').length).toBe(1);
    expect(page.all('[data-supply="food"]')[0]!.textContent).toMatch(/Vess/);
    expect(page.all('[data-supply="oxygen"]')[0]!.textContent).toMatch(/Vess/);
  });

  it('distinguishes the party from those left at home, including on the flight review', () => {
    const base = home(), counts = base.peoples.counts;
    base.shift = { world: { population: base.population, residents: counts, stocks: { food_2: 12, oxygen: 8, water: 12 },
      deposits: {}, planetMultiplier: 1, breathesOxygen: true }, posts: [], services: [], repairs: [],
      storageBaseT: 800, depotBonusT: 0, actives: base.pyramid.actives, assigned: 0, attending: 0 };
    const low = homeAfterLaunch(reservesOf(base), { expeditions: 1 });
    const text = renderToStaticMarkup(<LanguageScope lang={lang}>
      <HomeWarning world="Delta" low={low} />
      <SupplyTable stock={{}} expeditions={[forged()]} />
    </LanguageScope>);
    expect(text).toMatch(coolant);
    expect(text).toMatch(standby);
    expect(text).not.toMatch(/oxygen|oxygène|food|nourriture|repas|meals/i);
  });

  it('distinguishes coolant in the fleet load from water also taken by living passengers', () => {
    const water = { key: 'water' as const, tons: 1 };
    expect(foundingLoad(lang, [water])).toMatch(coolant);
    expect(foundingLoad(lang, [water, { key: 'cells', tons: 2 }])).toMatch(coolant);
    expect(foundingLoad(lang, [{ key: 'food', tons: 2 }, water])).not.toMatch(coolant);
    // A previous mixed order only gave the now short amount and the time left.
    const mixed = renderToStaticMarkup(<LanguageScope lang={lang}>
      <HomeWarning world="Delta" low={[{ key: 'cells', left: 0, days: 0 }]} />
    </LanguageScope>);
    expect(mixed).not.toMatch(standby);
  });

  it('keeps fuel cells and spare parts in the first reserves of an all-Forged landing', () => {
    const day = partyNeeds([forged()]);
    const view = (cellsT: number, partsT: number) => renderToStaticMarkup(<SustainPanel lang={lang} residents={114} hostile
      waterT={1} oxygenT={0} foodT={0} overheadT={0} cellsT={cellsT} partsT={partsT} day={day} />);
    const cells = lang === 'en' ? /Fuel cells/ : /Piles/;
    const wear = lang === 'en' ? /wear out faster/ : /s’usent plus vite/;
    expect(view(0, 1)).toMatch(cells);
    expect(view(0, 1)).toMatch(standby);
    expect(view(1, 0)).toMatch(wear);
    expect(view(1, 0)).not.toMatch(standby);
    expect(view(1, 1)).not.toMatch(wear);
    expect(view(1, 1)).not.toMatch(/O₂|oxygen|oxygène|food|nourriture|repas|meals|rations/i);
  });

  it('does not ask for a missing air reading or meals when the settlers are Forged', () => {
    const nothing = () => undefined;
    const html = renderToStaticMarkup(<LandfallChecklist world="Delta" lang={lang} climate="hot"
      minimum={20} present={0} aboard={100} hasCivilian waterKg={0} oxygenKg={0} foodKg={0}
      dayWaterKg={30} dayFoodKg={0} dayOxygenKg={0} forgedOnly
      onFleet={nothing} onFreight={nothing} onHelp={nothing} />);
    expect(html).toMatch(coolant);
    expect(html).not.toMatch(/oxygen|oxygène|food|nourriture|repas|meals/i);
  });

  it('reads the selected landing group while keeping the oxygen of crews in orbit', () => {
    const view = (overheadT: number) => renderToStaticMarkup(<SustainPanel lang={lang} residents={114} hostile
      waterT={0} oxygenT={0} foodT={0} overheadT={overheadT} day={partyNeeds([forged()])} />);
    expect(view(0)).toContain('data-supplies="forged"');
    const mixed = forged();
    mixed.vess.actives = 1;
    const mixedPanel = renderToStaticMarkup(<SustainPanel lang={lang} residents={115} hostile
      waterT={0} oxygenT={0} foodT={0} overheadT={0} day={partyNeeds([mixed])} />);
    expect(mixedPanel).not.toContain('data-supplies="forged"');
    expect(mixedPanel).toMatch(/O₂/);
    expect(view(0)).toMatch(coolant);
    expect(view(0)).toMatch(standby);
    expect(view(0)).not.toMatch(/O₂|oxygen|oxygène|food|nourriture|repas|meals|rations/i);
    expect(view(1)).toMatch(/O₂/);
  });

  it('explains who dies first and how to change the trades without giving away another screen', () => {
    const reading = peoplesCopy(lang).paragraphs.join(' ');
    expect(reading).toMatch(lang === 'en' ? /children and seniors.{0,140}adults/i : /enfants et (?:les )?seniors.{0,140}adultes/i);
    expect(reading).toMatch(instant);
    expect(reading).toMatch(lang === 'en' ? /oxygen.{0,90}at once/i : /oxygène.{0,90}aussitôt/i);
    expect(reading).toMatch(lang === 'en' ? /0\.30?\s*kg of coolant water/ : /0,30?\s*kg d’eau de refroidissement/);
    expect(reading).toMatch(lang === 'en' ? /0\.25\s*kg of fuel cells/ : /0,25\s*kg de piles/);
    expect(reading).not.toMatch(/Crusader|Croiseur/i);
  });
});
