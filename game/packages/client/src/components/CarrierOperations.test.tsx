/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @verifies docs/BACKLOG.md#O2-57 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @verifies docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DESIGN_SYSTEM_APP.md §14.118 */
/** @verifies docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM.md §6/8/9 | docs/DESIGN_SYSTEM_APP.md §14.118 | docs/MANUAL_PLAN.md §10.99 */
import { afterEach, describe, expect, it } from 'vitest';
import { ALL_GEAR_KEYS, ALL_UNIT_KEYS, BUILD_FUEL_FRACTION, GEAR, PROBE, crusaderVehicleCapacity } from '@atg/shared';
import type { ShipView } from '../api';
import { titleTerm } from '../i18n/catalogue';
import { formatPeople } from '../i18n/displayUnits';
import { ledgerLabels } from '../i18n/ledgerLabels';
import { peopleLabels } from '../i18n/peopleLabels';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { CarrierOperations } from './CarrierOperations';

const places = crusaderVehicleCapacity();
const probeLoad = PROBE.tankU * BUILD_FUEL_FRACTION;
const plenty = { ore: 300, silicon: 300, steel_l: 300, steel_h: 300, gold: 300, fuel_cold: 40, oxygen: 5, water: 5, food_1: 5 };
type Colony = NonNullable<ShipView['crusader']>;
const ark = (patch: Partial<Colony> = {}, ship: Partial<ShipView> = {}) => ({
  id: 'ark', name: 'Ark Royal', hullCategory: 'combat', hullSize: 'l', status: 'idle', x: 0, y: 0, engineType: 'cold',
  followShipId: null, fuel: {}, ...ship,
  crusader: {
    docks: { s: 0, m: 0, l: 0 }, stock: plenty, orders: [], items: {}, pop: { children: 0, actives: 10, seniors: 0 },
    vehicles: [], vehiclePlaces: { s: 0, m: 0, l: 0 }, probes: { built: 0, capacity: 5, maxLevel: 3, nextAt: null }, ...patch,
  },
}) as unknown as ShipView;

let screen: LiveScreen;
afterEach(() => screen?.close());
const sent: string[] = [];
const open = (ship: ShipView, lang: 'en' | 'fr' = 'en', fleet: ShipView[] = []) => {
  sent.length = 0;
  return mountScreen(() => (
    <CarrierOperations ship={ship} fleet={[ship, ...fleet]} openHull={() => {}} choose={() => {}} scale={1}
      sendProbe={(id) => sent.push(id)} feedback={() => {}} refresh={async () => {}} />
  ), () => ({ body: { ok: true, orderId: 'o', probeId: 'p1' } }), lang);
};
const values = () => screen.all('option').map((o) => o.getAttribute('value'));
const off = (name: string) => screen.find('button', name).getAttribute('disabled') !== null;

describe('What a Crusader can build', () => {
  it('offers every building plan and every ground vehicle, never a colonizer nor another Crusader', async () => {
    screen = await open(ark());
    const offered = values();
    // No world signs a plan printed aboard: it stays at level 1.
    const plans = ALL_GEAR_KEYS.filter((k) => GEAR[k]?.designLevel === 1);
    expect(offered.filter((k) => /^plan_.*_l[23]$/.test(k ?? ''))).toEqual([]);
    expect(plans.length).toBeGreaterThan(5);
    for (const key of [...plans, ...ALL_UNIT_KEYS]) expect(offered, key).toContain(key);
    const refused = ALL_GEAR_KEYS.filter((k) => GEAR[k]?.freightOnly && !GEAR[k]?.design);
    expect(refused).toContain('colonizer');
    for (const key of refused) expect(offered, key).not.toContain(key);
    expect(screen.all('select').find((s) => s.getAttribute('aria-label') === 'Lay a hull aboard — size')!.textContent).toBe('SML');
    expect(screen.all('optgroup').map((g) => g.getAttribute('label'))).toEqual(['Articles', 'Building plans']);
  });

  it.each([['en', 'Build vehicle'], ['fr', 'Construire le véhicule']] as const)('orders one vehicle (%s)', async (lang, label) => {
    screen = await open(ark(), lang);
    await screen.press(screen.find('button', label));
    // Nothing leaves before the review is confirmed.
    expect(screen.orders()).toEqual([]);
    await screen.press(screen.all('.unlock-confirm')[0]!);
    expect(screen.orders()).toEqual([
      expect.objectContaining({ method: 'POST', body: { unit: 'turret_light', level: 1 } }),
    ]);
    expect(screen.orders()[0]!.path).toMatch(/\/ships\/ark\/units$/);
  });

  it('counts the places by size and closes the key when a size is full', async () => {
    screen = await open(ark({ vehiclePlaces: { ...places } }));
    const text = screen.all('section')[0]!.textContent;
    for (const size of ['s', 'm', 'l'] as const) expect(text).toContain(`${size.toUpperCase()} · ${places[size]}/${places[size]}`);
    expect(off('Build vehicle')).toBe(true);
    expect(text).toContain('All places of this size are taken');
  });

  it('builds a probe from its own stores and hands it over for a flight', async () => {
    const probe = { id: 'p0', hullCategory: 'probe', hullSize: null, probeLevel: 1, status: 'idle', x: 1, y: 0, fuel: { fuel_cold: 9 } } as unknown as ShipView;
    screen = await open(ark(), 'en', [probe, { ...probe, id: 'far', x: 900 }]);
    expect(screen.all('.probe-rack')[0]!.textContent).toContain('1 beside the ship');
    await screen.press(screen.find('button', 'Send probe'));
    expect(sent).toEqual(['p0']);
    await screen.press(screen.find('button', 'Build probe'));
    expect(screen.orders()).toEqual([]);
    await screen.press(screen.all('.unlock-confirm')[0]!);
    expect(screen.orders()).toHaveLength(1);
    expect(screen.orders()[0]!.path).toMatch(/\/ships\/ark\/probes$/);
  });

  it.each([
    ['in flight', ark({}, { status: 'moving' }), 'Stop the ship to build a probe.'],
    ['without fuel', ark({ stock: { ore: 300, silicon: 300, fuel_cells: 60 } }), 'Not enough star-fuel in the stores for a new probe.'],
  ] as const)('explains why no probe can be built %s', async (_, ship, reason) => {
    screen = await open(ship);
    expect(screen.all('.probe-rack')[0]!.textContent).toContain(reason);
    expect(off('Build probe')).toBe(true);
  });

  it('stops the probe just under the birth load and says why', async () => {
    screen = await open(ark({ stock: { ...plenty, fuel_cold: probeLoad - 0.001 } }));
    expect(screen.all('.probe-rack')[0]!.textContent).toContain('Not enough star-fuel in the stores for a new probe.');
    expect(off('Build probe')).toBe(true);
  });

  it('opens the probe with exactly the birth load', async () => {
    screen = await open(ark({ stock: { ...plenty, fuel_cold: probeLoad } }));
    const rack = screen.all('.probe-rack')[0]!.textContent;
    expect(rack).toContain(`The probe leaves with exactly ${probeLoad} T of star-fuel from the stores.`);
    expect(rack).not.toContain('Not enough star-fuel');
    expect(off('Build probe')).toBe(false);
  });

  it('closes the probe key when the five places of the day are used', async () => {
    screen = await open(ark({ probes: { built: 5, capacity: 5, maxLevel: 3, nextAt: '2300-01-01T00:00:00.000Z' } as Colony['probes'] }));
    expect(screen.all('.probe-rack')[0]!.textContent).toContain('0 / 5');
    expect(off('Build probe')).toBe(true);
  });
});

describe('An order aboard before its materials are in the stores', () => {
  const words = {
    en: { item: 'Fabricate', vehicle: 'Build vehicle', hull: 'Lay the keel', later: 'Taken while it is built',
      ship: 'does not cover the first hour', now: 'Paid now', short: 'The store is short' },
    fr: { item: 'Fabriquer', vehicle: 'Construire le véhicule', hull: 'Poser la quille', later: 'Pris pendant les travaux',
      ship: 'ne couvre pas la première heure', now: 'Payé maintenant', short: 'Le stock ne suffit pas' },
  };
  it.each((['en', 'fr'] as const).flatMap((lang) => (['item', 'vehicle', 'hull'] as const).map((what) => [lang, what] as const)))(
    'can be confirmed and warns about the missing first hour (%s, %s)', async (lang, what) => {
      const w = words[lang];
      screen = await open(ark({ stock: {} }), lang);
      if (what === 'hull') await screen.type(screen.find('input'), 'Swift');
      await screen.press(screen.find('button', w[what]));
      const review = screen.find('[data-testid="spend-review"]').textContent;
      expect(review).toContain(w.later);
      expect(review).toContain(w.ship);
      expect(review).not.toContain(w.now);
      expect(review).not.toContain(w.short);
      expect(screen.orders()).toEqual([]);
      const key = screen.find('.unlock-confirm');
      expect(key.getAttribute('disabled')).toBeNull();
      await screen.press(key);
      expect(screen.orders()).toHaveLength(1);
    });
});

describe('The census of a Crusader', () => {
  it.each([['en', 'Seniors'], ['fr', 'Seniors']] as const)('names the oldest cohort in its own dictionary (%s)', async (lang, word) => {
    screen = await open(ark({ pop: { children: 1000, actives: 10000, seniors: 3000 } }), lang);
    const oldest = screen.find('.carrier-ledger [data-age="seniors"]').textContent;
    expect(oldest).toBe(`${formatPeople(lang, 3000)} ${word}`);
  });
});

describe.each(['en', 'fr'] as const)('the stores of a Crusader in %s', (lang) => {
  const words = ledgerLabels[lang];
  const ledger: Colony['ledger'] = {
    water: { made: [], daily: [], used: [{ source: { kind: 'people', people: 'human' }, tPerDay: 0.5 },
      { source: { kind: 'hoverCrew', people: 'vess' }, tPerDay: 0.25 }] },
    fuel_cold: { made: [], daily: [], used: [{ source: { kind: 'hoverFuel' }, tPerDay: 1 }] },
    ore: { made: [], daily: [], used: [{ source: { kind: 'order', id: 'o1' }, tPerDay: 0 }] },
  };
  const orders = [{ id: 'o1', kind: 'item', name: 'cargo_netting', status: 'starved', hostId: null, targetId: null,
    factoryId: null, stepsDone: 0, stepsTotal: 20, position: 1, nextCost: { ore: 1 } }] as Colony['orders'];
  const row = (resource: string) => screen.all(`[data-resource="${resource}"]`)[0]!;
  const unfold = async (resource: string) => {
    await screen.press(screen.all(`[data-resource="${resource}"]`)[0]!.querySelector('button')!);
    return row(resource).textContent;
  };

  it('reads like a world, with the words of the ships with the colony', async () => {
    screen = await open(ark({ ledger, orders }), lang);
    const text = screen.all('section')[0]!.textContent;
    expect(text).toContain(words.title);
    expect(text).toContain(words.aboard.stillHint);
    expect(text).not.toContain(words.stillHint);
    expect(text).not.toContain(words.missing);
    const water = await unfold('water');
    expect(water).toContain(words.noSource);
    expect(water).toContain(words.aboard.hoverCrew(peopleLabels[lang].names.vess));
    expect(water).toContain(peopleLabels[lang].names.human);
    expect(await unfold('fuel_cold')).toContain(words.aboard.hoverFuel);
    const ore = await unfold('ore');
    expect(ore).toContain(words.aboard.order(titleTerm(lang, 'cargo_netting')));
    expect(ore).toContain(words.aboard.waiting);
    expect(screen.all('[data-source="other"]')).toHaveLength(0);
    expect(row('steel_l').textContent).toContain('300');
  });

  it('says that the detail is missing when the server serves none', async () => {
    screen = await open(ark(), lang);
    expect(screen.all('section')[0]!.textContent).toContain(words.missing);
  });
});

it.each(['en', 'fr'] as const)('shows worn residents aboard apart from the eligible shift · %s', async lang => {
  screen = await open(ark({ pop: { children: 2, actives: 42.3, seniors: 41.7 }, shift: { human: 20, forged: 15, vess: 0 },
    peoples: { human: 32, forged: 54, vess: 0 }, forgedCensus: { actives: 22.3, seniors: 31.7, worn: 0.15 } }), lang);
  const reading = screen.find('.carrier-ledger').textContent;
  expect(reading).toMatch(lang === 'fr'
    ? /Humains 32k.*20k Adultes.*10k Seniors.*Forgés 54k.*22,3k En service.*0,15k s’usent.*31,7k Usés/
    : /Humans 32k.*20k Adults.*10k Seniors.*Forged 54k.*22\.3k In service.*0\.15k wear out.*31\.7k Worn out/);
  expect(screen.requests).toEqual([]);
});

it.each(['en', 'fr'] as const)('warns for coolant and cells alone in Forged quarters · %s', async lang => {
  screen = await open(ark({ stock: {}, peoples: { human: 0, forged: 10, vess: 0 },
    forgedCensus: { actives: 10, seniors: 0, worn: 0 } }), lang);
  const text = screen.find('.carrier-ledger').textContent;
  expect(text).not.toMatch(/oxygen|oxygène|food|nourriture|vivres|die|mort/i);
  expect(text).toMatch(lang === 'en' ? /coolant|cooling water/i : /refroidissement/i);
  expect(text).toMatch(lang === 'en' ? /fuel cells/i : /piles/i);
  expect(text).toMatch(lang === 'en' ? /standby/i : /veille/i);
});
