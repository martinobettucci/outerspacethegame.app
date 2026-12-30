/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
import { emptyResidents, GAME_DAY_SECONDS, residentNeeds, SUPPLY_FORECAST_DAYS, type ResourceId } from '@atg/shared';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DurationProvider } from '../hooks/durations';
import { resourceName } from '../i18n/terms';
import { codexEn } from '../codex/strings';
import { codexFr } from '../codex/stringsFr';
import { StockUsesContext } from '../stockUses/context';
import { building, reading, unlocked, world } from '../stockUses/world.fixture';
import { mountScreen, type LiveScreen, type Service } from '../testkit/liveScreen';
import { NOW, statsWorld } from '../testkit/statsWorld';
import { CheckFlight } from '../watch/expeditionReadings';
import { HomeWarning } from './FoundingSupplies';
import { ResourceStockDeck } from './InventoryVisuals';
import { TeamAlert, teamAlerts } from './teamWatch';
import { Shortages } from './Shortages';

vi.mock('../scenes/three/VesselStage', () => ({ ObjectStage: () => null }));
vi.mock('../hooks/useGameClock', async importOriginal => ({
  ...await importOriginal<typeof import('../hooks/useGameClock')>(), useCalendarClock: () => NOW,
}));
const setView = vi.hoisted(() => vi.fn());
vi.mock('../state', () => ({ useAppState: () => ({ setView }) }));

const at = (days: number) => new Date(NOW + days * GAME_DAY_SECONDS * 1000).toISOString();
const cause = { resource: 'oxygen' as const, at: at(9) };
function home() {
  const people = statsWorld().peoples;
  const colony = world({ buildings: [building('mine', { workforce: 0, recipe: 'extract:ore' })], tech: unlocked('mine'),
    planet: { deposits: [{ resource: 'oxygen', remainingT: 200 }], peoples: { ...people, next: null },
      survivalForecasts: { water: { family: 'water', state: 'projected', instantDeath: false,
        amountT: 4, ratePerDay: .02, dryAt: at(12), deathAt: at(15), cause }, food: null, oxygen: null } } });
  colony.stock.oxygen = { amount: 18, ratePerDay: -2 };
  return colony;
}
const service: Service = ({ path }) => path.includes('pod')
  ? { body: { prices: {}, eligibility: { eligible: false } } }
  : path === '/diplomacy/assembly' ? { body: { factions: [], seats: [] } } : undefined;
let screen: LiveScreen;
afterEach(async () => { await screen?.close(); setView.mockClear(); });

describe.each(['en', 'fr'] as const)('supply dates in %s', lang => {
  const french = lang === 'fr';
  const oxygen = french ? 'Oxygène' : 'Oxygen';
  const water = french ? 'Eau' : 'Water';
  const first = french ? 'Oxygène · premier manque dans 9 j' : 'Oxygen runs out first in 9 d';
  it('teaches the current horizon and the way to the sources', () => {
    const book = french ? codexFr : codexEn;
    const text = book.efficiency.ledger('').join(' ');
    expect(text).toContain(String(SUPPLY_FORECAST_DAYS));
    expect(text).toContain(french ? 'Où en trouver' : 'Where to get it');
    expect(text).toContain(french ? 'la ferme' : 'the farm');
    expect(book.flight.homeLeft).toContain(french ? 'après le chargement' : 'after loading');
  });
  const open = async (planet = home()) => {
    screen = await mountScreen(<DurationProvider value={1}>
      <StockUsesContext.Provider value={{ reading: reading(planet), go: vi.fn() }}>
        <Shortages planet={planet} lang={lang} />
      </StockUsesContext.Provider>
    </DurationProvider>, service, lang);
  };

  it('names the first missing input once and opens its real stock and sources', async () => {
    await import('./StockMonitor');
    await open();
    expect(screen.all('.shortages li')).toHaveLength(1);
    const line = screen.find('[data-supply="water"]');
    expect(line.textContent).toContain(water);
    expect(line.textContent).toContain(french ? 'Reste 12 j' : '12 d left');
    const key = screen.find('[data-cause="oxygen"]');
    expect(key.textContent).toBe(first);
    expect(key.getAttribute('aria-label')).toContain(french ? 'Examiner le stock' : 'Inspect stock');
    expect(key.querySelectorAll('img')[0]?.getAttribute('src')).toContain('resource-oxygen');
    await screen.press(key);
    expect(screen.find('.sample-name h3').textContent).toContain(oxygen);
    const sources = screen.find('[data-stock="sources"]');
    expect(sources.textContent).toContain(french ? 'Où en trouver' : 'Where to get it');
    await screen.press(sources);
    expect(screen.find('.uses-window h2').textContent).toContain(oxygen);
    expect(screen.find('[data-use="building:mine"]').textContent).toContain(french ? 'Changer de production' : 'Retool');
    expect(screen.orders()).toEqual([]);
  });

  it('keeps both stocks reachable without repeating a shared cause or its date', async () => {
    const planet = home();
    planet.survivalForecasts.food = { ...planet.survivalForecasts.water!, family: 'food', dryAt: at(16), deathAt: at(26) };
    await open(planet);
    expect(screen.all('.shortages li')).toHaveLength(2);
    expect(screen.find('.shortages').textContent.split(first)).toHaveLength(2);
    const keys = screen.all('[data-cause="oxygen"]');
    expect(keys).toHaveLength(2);
    expect(keys[1]!.textContent).toBe('');
    expect(keys[1]!.getAttribute('aria-label')).toContain(first);
  });

  it('keeps a single date for air that the colony also breathes', async () => {
    const planet = home();
    planet.survivalForecasts.oxygen = { family: 'oxygen', state: 'projected', instantDeath: true,
      amountT: 18, ratePerDay: -2, dryAt: at(9), deathAt: at(9) };
    await open(planet);
    expect(screen.all('.shortages li')).toHaveLength(2);
    expect(screen.find('.shortages').textContent.split(french ? '9 j' : '9 d')).toHaveLength(2);
    expect(screen.find('[data-cause="oxygen"]').textContent).toContain(oxygen);
  });

  it('does not repeat that the water for the harvest is already gone', async () => {
    const planet = home(), waterLine = planet.survivalForecasts.water!;
    planet.survivalForecasts.water = { ...waterLine, state: 'countdown', dryAt: at(-1), deathAt: at(2), cause: undefined };
    planet.survivalForecasts.food = { ...waterLine, family: 'food', dryAt: at(3), deathAt: at(13),
      cause: { resource: 'water', at: at(0) } };
    await open(planet);
    expect(screen.all('.shortages li')).toHaveLength(2);
    expect(screen.find('[data-cause="water"]').textContent).toBe(french ? 'Eau · à fournir' : 'Needs Water');
  });

  it.each(['water', 'cells'] as const)('shows which input will put the Forged on standby for lack of %s', async supply => {
    const planet = home(), counts = emptyResidents();
    counts.forged.actives = 100;
    const resource = supply === 'water' ? 'oxygen' : 'crystal_temperate';
    const shortage = { supply, at: at(10), now: false, cause: { resource, at: at(4) } } as const;
    planet.peoples = { ...planet.peoples, counts, needs: residentNeeds(counts, false, 0), next: shortage,
      forged: { awake: 100, standby: 0, maintained: 1, awakeShare: 1, shortages: [shortage] } };
    await open(planet);
    expect(screen.all('.shortages li')).toHaveLength(1);
    const line = screen.find('[data-supply="' + supply + '"]');
    expect(line.textContent).toContain(french ? 'Reste 10 j' : '10 d left');
    expect(line.textContent).toMatch(french ? /veille/i : /standby/i);
    expect(line.textContent).not.toMatch(/perdus|lost|mort|die/i);
    const key = screen.find('[data-cause="' + resource + '"]');
    expect(key.textContent).toContain(resourceName(lang, resource));
    expect(key.textContent).toContain(french ? 'dans 4 j' : 'in 4 d');
  });

  it('leaves a well supplied world unchanged', async () => {
    const planet = home();
    planet.survivalForecasts.water = { family: 'water', state: 'stable', instantDeath: false,
      amountT: 4, ratePerDay: .02, dryAt: null, deathAt: null };
    await open(planet);
    expect(screen.all('.shortages,.supply-cause')).toHaveLength(0);
  });

  it('takes the departure key to the right world and good, without repeating the load', async () => {
    screen = await mountScreen(<DurationProvider value={1}>
      <HomeWarning world="Ryne" planetId="w" amountsShown low={[{ key: 'water', left: 4, days: 12,
        cause: { resource: 'oxygen', days: 9 } }]} />
    </DurationProvider>, service, lang);
    const line = screen.find('.home-warning li');
    expect(line.textContent).toContain(water);
    expect(line.textContent).not.toContain('4 T');
    expect(line.textContent).toContain(first);
    await screen.press(screen.find('[data-cause="oxygen"]'));
    expect(setView).toHaveBeenCalledWith({ kind: 'planet', planetId: 'w', stock: 'oxygen' });
    expect(screen.orders()).toEqual([]);
  });

  it('uses the home of the reviewed fleet to open the stock that feeds its farm', async () => {
    screen = await mountScreen(<DurationProvider value={1}>
      <CheckFlight lang={lang} now={NOW} pursuit={false} plan={{
        label: 'Dawn', from: { x: 0, y: 0 }, to: { x: 4, y: 0 }, distance: 4, speed: 8,
        delayMs: 1000, arrivals: NOW + 1000, expiresAt: NOW + 60_000, charges: [], signature: 's', instant: false,
        home: { id: 'farm-port', name: 'Ryne', low: [{ key: 'food', left: 3, days: 7,
          cause: { resource: 'sulfur', days: 2 } }] },
      }} />
    </DurationProvider>, service, lang);
    const line = screen.find('.wing-check .home-warning li');
    expect(line.textContent).toContain(french ? '7 j' : '7 d');
    const key = screen.find('[data-cause="sulfur"]');
    expect(key.textContent).toContain(resourceName(lang, 'sulfur'));
    expect(key.textContent).toContain(french ? 'dans 2 j' : 'in 2 d');
    await screen.press(key);
    expect(setView).toHaveBeenCalledWith({ kind: 'planet', planetId: 'farm-port', stock: 'sulfur' });
    expect(screen.orders()).toEqual([]);
  });

  it('names the shared ingredient only once beside the two teams that need it', async () => {
    const planet = home(), inspect = vi.fn();
    planet.survivalForecasts.food = { ...planet.survivalForecasts.water!, family: 'food', dryAt: at(16), deathAt: at(26) };
    planet.buildings.push(
      building('waterworks', { recipe: 'water', workforce: 0, limiting: 'no_team' }),
      building('farm', { recipe: 'food_2', workforce: 0, limiting: 'no_team' }),
    );
    const alerts = teamAlerts(planet);
    screen = await mountScreen(<DurationProvider value={1}>
      {alerts.map(row => <TeamAlert key={row.b.id} {...row} lang={lang} locate={vi.fn()} inspect={inspect} />)}
    </DurationProvider>, service, lang);
    const keys = screen.all('[data-cause="oxygen"]');
    expect(keys).toHaveLength(2);
    expect(keys[0]!.textContent).toBe(first);
    expect(keys[1]!.textContent).toBe('');
    expect(keys[1]!.getAttribute('aria-label')).toContain(oxygen);
    await screen.press(keys[1]!);
    expect(inspect).toHaveBeenCalledWith('oxygen');
    expect(screen.orders()).toEqual([]);
  });

  it('recognises a water date already shown on a different crew key', () => {
    const planet = home();
    planet.survivalForecasts.food = { ...planet.survivalForecasts.water!, family: 'food', dryAt: at(16),
      deathAt: at(26), cause: { resource: 'water', at: at(12) } };
    planet.buildings.push(
      building('farm', { recipe: 'food_2', workforce: 0, limiting: 'no_team' }),
      building('waterworks', { recipe: 'water', workforce: 0, limiting: 'no_team' }),
    );
    expect(teamAlerts(planet).find(row => row.good === 'food')?.dated).toBe(true);
  });

  it('keeps the team action and opens the ingredient on an already mounted world', async () => {
    await import('./StockMonitor');
    const planet = home(), locate = vi.fn();
    const pump = building('waterworks', { recipe: 'water', workforce: 0, limiting: 'no_team' });
    planet.buildings.push(pump, { ...pump, id: 'other-pump' });
    const alerts = teamAlerts(planet);
    expect(alerts.filter(row => row.alarm)).toHaveLength(1);
    function Surface() {
      const [requested, inspect] = useState<ResourceId>();
      return <StockUsesContext.Provider value={{ reading: reading(planet), go: vi.fn() }}>
        <TeamAlert {...alerts[0]!} lang={lang} locate={locate} inspect={inspect} />
        <ResourceStockDeck world={planet} requested={requested} />
      </StockUsesContext.Provider>;
    }
    screen = await mountScreen(<Surface />, service, lang);
    await screen.press(screen.find('.site-alarm'));
    expect(locate).toHaveBeenCalledOnce();
    await screen.press(screen.find('[data-cause="oxygen"]'));
    expect(locate).toHaveBeenCalledOnce();
    expect(screen.find('.sample-name h3').textContent).toContain(oxygen);
    expect(screen.orders()).toEqual([]);
  });
});
