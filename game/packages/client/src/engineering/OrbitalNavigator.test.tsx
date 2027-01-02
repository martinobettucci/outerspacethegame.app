/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @verifies docs/BACKLOG.md#O2-57 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2/§3 | docs/DESIGN_SYSTEM_APP.md §14.122 | docs/MANUAL_PLAN.md §10.103 */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blankHabitat, habitatManifest, residentsOf, residentTotals } from '@atg/shared';
import type { PlanetDetail, ShipView } from '../api';
import { LanguageScope } from '../i18n/session';
import { CabinSupplies } from './CabinSupplies';
import { statsWorld, NOW } from '../testkit/statsWorld';
import { OrbitalNavigator } from './OrbitalNavigator';
import { readProject, tellProject } from './projectNotice';

vi.mock('react-dom', async (base) => ({ ...(await base<typeof import('react-dom')>()), createPortal: (content: ReactNode) => content }));
afterEach(() => { vi.unstubAllGlobals(); });

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/[\s\u00a0\u202f]+/g, ' ');
/** A real passenger list, from a home of 600 actives of these peoples. */
function passengers(forged = 0, vess = 0, cells = 400) {
  const home = residentsOf({ children: 0, actives: 600, seniors: 0 }, { forged: { actives: forged }, vess: { actives: vess } });
  const { residents, peoples, supplies } = habitatManifest(residentTotals(home),
    { food_1: 500, food_3: 100, silicon: 5, water: 500, fuel_cells: cells }, 'temperate', home);
  return { residents, peoples, supplies, issue: null };
}
const world = (orbital: object = {}, x = 5000) => ({
  id: 'yard', name: 'Rysh', x, y: 7000, buildings: [{ id: 'slip', status: 'active' }], stock: { fuel_cells: { amount: 900 } },
  survivalForecasts: {}, tech: { maskAllowed: ['artificial_planet_yard'] },
  orbital: {
    hull: { ...blankHabitat(), id: 'hull', readyAt: '2026-01-01T00:00:00.000Z' }, course: null, stoppedAt: null,
    cabins: passengers(), ...orbital,
  },
}) as unknown as PlanetDetail;
const mule = {
  id: 'a', name: 'Mule', hullCategory: 'cargo', hullSize: 's', engineType: 'cold', fuelType: 'cold', status: 'docked',
  dockedBodyId: 'yard', hoverBodyId: null, followShipId: null, x: 5000, y: 7000, fuel: { cold: 40 }, tankU: 40, containers: 10,
  cargo: {}, itemCargo: {}, vehicleContainers: 0, upgrades: {}, accessories: [], conversions: {},
  crewPeople: { human: 1, vess: 0, forged: 0 }, survival: { water: 60, food_1: 60 },
} as unknown as ShipView;

function show(lang: 'en' | 'fr', props: { yard?: string; fleet?: ShipView[]; orbital?: object; x?: number }) {
  vi.stubGlobal('document', { body: {} });
  const done = async () => undefined;
  return renderToStaticMarkup(
    <LanguageScope lang={lang}>
      <OrbitalNavigator world={world(props.orbital, props.x)} yard={props.yard} fleet={props.fleet ?? null} scale={4} close={done} complete={done} />
    </LanguageScope>,
  );
}

describe('preparing a deployment', () => {
  it('has a chart that takes the keyboard and keys for the finger', () => {
    const html = show('en', { yard: 'slip' });
    expect(html).toMatch(/<canvas[^>]*tabindex="0"/i);
    for (const name of ['Zoom out', 'Zoom in', 'Center on this world', 'Show everything I see']) expect(html).toContain(`aria-label="${name}"`);
    expect(show('fr', { yard: 'slip' })).toContain('aria-label="Montrer tout ce que je vois"');
  });

  it('reads the distance, the supplies with their days, and the flight of a ship stationed there', () => {
    const en = text(show('en', { yard: 'slip', fleet: [mule] }));
    expect(en).toContain('From Rysh 10 pc');
    expect(en).toMatch(/Humans 200k 0 Children 200k Adults 0 Seniors .*Humans Staple rations 66\.7 T Water 50\.0 T Lasts 250 d in game · /);
    expect(en).toMatch(/Drive fuel cells 200 T · 1 d under way/);
    expect(en).toContain('Mule');
    expect(en).toMatch(/Flight time .+ in game · .+ real time/);
    expect(en).toMatch(/Fuel needed [\d.]+ U of 40 U/);
    const fr = text(show('fr', { yard: 'slip', fleet: [mule] }));
    expect(fr).toMatch(/Durée du vol .+ en jeu · .+ en temps réel/);
    expect(fr).toMatch(/Carburant requis [\d,]+ U sur 40 U/);
  });

  it('says what each people takes and how long it lasts for that people, in both languages', () => {
    const cabins = passengers(120, 90, 200 + 2);
    const en = text(show('en', { yard: 'slip', orbital: { cabins } }));
    // Each people is counted once, on its line of ages.
    for (const total of ['Humans 130k', 'Forged 40k', 'Vess 30k']) expect(en.split(total)).toHaveLength(2);
    expect(en).toMatch(/Humans 130k .*Forged 40k 40k In service 0 Worn out Vess 30k /);
    expect(en).toMatch(/Humans Staple rations 43\.3 T Water 32\.5 T Lasts 250 d in game · /);
    expect(en).toMatch(/Forged Fuel cells 2\.0 T Water 3\.0 T Fuel cells: 200 d in game · .{0,40}Water: 250 d in game · /);
    expect(en).toMatch(/Vess Cultured meals 6\.0 T Water 6\.0 T Lasts 250 d in game · /);
    expect(en).toContain('When their cells run out, the Forged use the cells of the drive.');
    const fr = text(show('fr', { yard: 'slip', orbital: { cabins } }));
    expect(fr).toMatch(/Humains 130k .*Humains Rations de base 43,3 T Eau 32,5 T Durée : 250 j en jeu · /);
    expect(fr).toMatch(/Forgés 40k 40k En service 0 Usés .*Forgés Piles à combustible 2,0 T Eau 3,0 T Piles à combustible : 200 j en jeu/);
    expect(fr).toMatch(/Vess Repas de culture 6,0 T Eau 6,0 T/);
    expect(fr).toContain('Une fois leurs piles épuisées, les Forgés puisent dans celles de la propulsion.');
    const humans = text(show('en', { yard: 'slip' }));
    expect(humans).not.toMatch(/Forged|Vess/);
  });

  it.each(['en', 'fr'] as const)('shows only coolant for a dry Forged home port · %s', lang => {
    vi.stubGlobal('document', { body: {} });
    const readings = statsWorld({ climate: 'hot' });
    const cabins = passengers(600), home = world({ cabins });
    const counts = cabins.peoples, at = new Date(NOW).toISOString();
    home.peoples = { ...readings.peoples, counts, forged: { awake: 0, standby: 200, maintained: 1,
      shortages: [{ supply: 'water', at, now: true }] }, next: { supply: 'water', at, now: true } };
    home.survivalForecasts = { ...readings.survivalForecasts, water: { ...readings.survivalForecasts.water!,
      dryAt: at, deathAt: null, ratePerDay: 0, state: 'projected' } };
    const done = async () => undefined;
    const html = renderToStaticMarkup(<LanguageScope lang={lang}><OrbitalNavigator world={home} yard="slip"
      scale={4} close={done} complete={done} /></LanguageScope>);
    expect(html).not.toContain('orbit-display--life');
    expect(html).toContain('data-supply="water"');
    expect(html).not.toMatch(/data-supply="(food|oxygen|cells)"/);
    expect(text(html)).toMatch(lang === 'fr' ? /passent en veille/ : /go on standby/);
    const cabin = html.match(/<ul class="orbit-peoples".*?<\/ul>/)![0]!;
    expect(text(cabin)).toMatch(lang === 'fr' ? /Eau de refroidissement/ : /Coolant water/);
  });

  it('writes one line when food and water show the same number of days', () => {
    const line = { people: 'human' as const, count: 200, ration: { takes: { food_3: 50 }, days: 315.02 }, water: { tons: 50, days: 315.4 } };
    const html = text(renderToStaticMarkup(<CabinSupplies lines={[line]} lang="en" duration={(days) => `${Math.floor(days)} d`} />));
    expect(html).toContain('Lasts 315 d');
    expect(html).not.toMatch(/(Food|Water): 315 d/);
    const apart = { ...line, water: { tons: 50, days: 316 } };
    expect(text(renderToStaticMarkup(<CabinSupplies lines={[apart]} lang="en" duration={(days) => `${Math.floor(days)} d`} />)))
      .toMatch(/Food: 315 d Water: 316 d/);
  });

  it('rounds the position of the header to two decimals, on both worlds that open this window', () => {
    const x = 511_812.142_959_7;
    for (const props of [{ yard: 'slip', x }, { x }]) {
      expect(text(show('en', props))).toContain('Position 511812.14 · 7000.00');
      expect(text(show('fr', props))).toContain('Position 511812,14 · 7000,00');
    }
  });

  it('repeats the reason of a refused place on the chart, which stays in view on a small screen', () => {
    const reason = 'Choose a place inside the galaxy, at least 1\\spc from this world[.]';
    const html = show('en', { yard: 'slip', x: 999_995 });
    expect(html).toMatch(new RegExp(`class="place-chart__why" aria-hidden="true">${reason}<`));
    expect(html.match(/role="alert"/g)).toHaveLength(1);
    expect(show('en', { yard: 'slip' })).not.toContain('place-chart__why');
  });

  it('asks no fuel for a ship that burns none', () => {
    const sovereign = { ...mule, id: 's', hullCategory: 'personal', hullSize: null, tankU: 0, fuel: {}, engineType: null } as unknown as ShipView;
    expect(text(show('en', { yard: 'slip', fleet: [sovereign] }))).toMatch(/Fuel needed None/);
    expect(text(show('fr', { yard: 'slip', fleet: [sovereign] }))).toMatch(/Carburant requis Aucun/);
  });

  it('says when no ship is there, and says nothing while the fleet is unread', () => {
    expect(text(show('en', { yard: 'slip', fleet: [] }))).toContain('No ship is stationed at Rysh.');
    expect(text(show('en', { yard: 'slip' }))).not.toContain('stationed');
  });
});

describe('a course stopped by an obstacle', () => {
  const stoppedAt = '2026-12-26T05:40:10.000Z';
  it('says when, with the neutral words of the refusal', () => {
    const en = text(show('en', { orbital: { stoppedAt } }));
    expect(en).toContain('The last course stopped on Dec 26, 2026, 05:40 UTC. Survey this place first.');
    expect(text(show('fr', { orbital: { stoppedAt } }))).toMatch(/s’est arrêté le 26 déc\. 2026, 05:40 UTC\. Explorez d’abord cet endroit\./);
    expect(text(show('en', {}))).not.toContain('stopped on');
  });
});

it('uses the words of the control for a place that is not seen', () => {
  expect(readProject('en', tellProject('unseen'))).toBe('Survey this place first.');
  expect(readProject('fr', tellProject('unseen'))).toBe('Explorez d’abord cet endroit.');
});
