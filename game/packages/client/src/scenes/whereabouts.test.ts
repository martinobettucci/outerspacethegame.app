/** @verifies docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§7, 9, 14, 17, 21 | docs/DAT.md §§14.77, 14.230 | docs/DESIGN_SYSTEM_APP.md §§14.92, 14.241 | docs/MANUAL_PLAN.md §§10.74, 10.217 */
import type { CombatShip } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { chartStations, combatCraft, contactCraft, placeWord, stateWord, whereabouts, worldRoster, type Craft } from './whereabouts';

const craft = (id: string, over: Partial<Craft> = {}): Craft & { name: string } => ({
  id,
  name: id,
  status: 'docked',
  hullCategory: 'cargo',
  hullSize: 's',
  dockedBodyId: null,
  hoverBodyId: null,
  followShipId: null,
  ...over,
});
const home = { dockedBodyId: 'home' };

describe('where one craft is', () => {
  it.each([
    [{ status: 'transit' }, 'flight', null],
    [{ status: 'idle' }, 'anchor', null],
    [{ status: 'stranded' }, 'anchor', null],
    [{ status: 'hovering', hoverBodyId: 'home' }, 'orbit', 'home'],
    [{ status: 'docked', ...home }, 'dock', 'home'],
    [{ status: 'docked', ...home, hullCategory: 'personal', hullSize: null }, 'ground', 'home'],
    [{ status: 'docked', ...home, hullCategory: 'combat' }, 'ground', 'home'],
    [{ status: 'docked', ...home, hullCategory: 'combat', hullSize: 'm' }, 'dock', 'home'],
    [{ status: 'colonizing', ...home, hullCategory: 'civil' }, 'ground', 'home'],
    [{ status: 'warehoused', ...home }, 'warehouse', 'home'],
    [{ status: 'docked', followShipId: 'carrier' }, 'aboard', null],
    [{ status: 'cargo' }, 'aboard', null],
    [{ status: 'docked' }, 'anchor', null],
    [{ status: 'warehoused' }, 'anchor', null],
    [{ status: 'something new' }, 'anchor', null],
  ] as const)('%o reads as %s', (state, place, bodyId) => {
    expect(whereabouts(craft('a', state))).toEqual({ place, bodyId });
  });

  it('puts a docked hull on bare ground only when the world is known to have no port', () => {
    const ship = craft('a', home);
    expect(whereabouts(ship, new Map(), new Map([['home', false]])).place).toBe('ground');
    expect(whereabouts(ship, new Map(), new Map([['home', true]])).place).toBe('dock');
    expect(whereabouts(ship, new Map(), new Map([['other', false]])).place).toBe('dock');
  });

  it('gives an escort the state of its flagship, but never loops', () => {
    const lead = craft('lead', { status: 'hovering', hoverBodyId: 'home' });
    const wing = craft('wing', { status: 'idle', followShipId: 'lead' });
    expect(whereabouts(wing, new Map([['lead', lead]]))).toEqual({ place: 'orbit', bodyId: 'home' });
    expect(whereabouts(wing).place).toBe('anchor');
    const self = craft('self', { status: 'idle', followShipId: 'self' });
    expect(whereabouts(self, new Map([['self', self]])).place).toBe('anchor');
  });
});

describe('the chart', () => {
  const fleet = [
    craft('sovereign', { ...home, hullCategory: 'personal', hullSize: null }),
    craft('berthed', home),
    craft('stored', { ...home, status: 'warehoused' }),
    craft('flying', { status: 'transit' }),
    craft('circling', { status: 'hovering', hoverBodyId: 'home' }),
    craft('lost', { dockedBodyId: 'unseen' }),
    craft('carrier', { status: 'idle', hullCategory: 'combat', hullSize: 'l' }),
    craft('guest', { followShipId: 'carrier' }),
    craft('orphan', { followShipId: 'gone' }),
  ];
  it('drops only what its worlds or carriers hold, and counts it', () => {
    const { drawn, stations, held } = chartStations(fleet, new Set(['home']));
    expect(drawn.map((s) => s.id)).toEqual(['flying', 'circling', 'lost', 'carrier', 'orphan']);
    expect([...held]).toEqual([['home', 3]]);
    expect(stations.size).toBe(fleet.length);
    // No disc to stand on: the craft keeps its own marker.
    expect(stations.get('lost')).toEqual({ place: 'anchor', bodyId: null });
  });
  it('lists every craft of a world once, in reading order', () => {
    const groups = worldRoster(fleet, 'home');
    expect(groups.map((g) => [g.place, g.craft.map((s) => s.id)])).toEqual([
      ['ground', ['sovereign']],
      ['dock', ['berthed']],
      ['warehouse', ['stored']],
      ['orbit', ['circling']],
    ]);
    expect(worldRoster(fleet, 'elsewhere')).toEqual([]);
  });
});

describe('the port that the sheet names', () => {
  it('puts a berth hull on the ground of a world without a standing port', () => {
    expect(whereabouts(craft('a', { ...home, standingPort: false })).place).toBe('ground');
    expect(whereabouts(craft('a', { ...home, standingPort: true })).place).toBe('dock');
  });
  it('lets a reading of the buildings win over the sheet', () => {
    const ship = craft('a', { ...home, standingPort: false });
    expect(whereabouts(ship, new Map(), new Map([['home', true]])).place).toBe('dock');
  });
  it('counts the same craft on the ground in the chart and in the roster', () => {
    const fleet = [craft('field', { ...home, standingPort: false })];
    expect(worldRoster(fleet, 'home').map((g) => g.place)).toEqual(['ground']);
  });
});

const languages = ['en', 'fr'] as const;
const words = {
  en: { ground: 'on the ground', dock: 'at the dock', warehouse: 'in the warehouse', aboard: 'aboard', orbit: 'in orbit', flight: 'in flight', idle: 'idle' },
  fr: { ground: 'au sol', dock: 'à quai', warehouse: 'en entrepôt', aboard: 'à bord', orbit: 'en orbite', flight: 'en vol', idle: 'en attente' },
};
/** The eleven kinds of craft, and whether each takes a berth. */
const kinds = [
  ['combat_s', 'combat', 's', false], ['combat_m', 'combat', 'm', true], ['combat_l', 'combat', 'l', true],
  ['cargo_s', 'cargo', 's', true], ['cargo_m', 'cargo', 'm', true], ['cargo_l', 'cargo', 'l', true],
  ['civil_s', 'civil', 's', true], ['civil_m', 'civil', 'm', true], ['civil_l', 'civil', 'l', true],
  ['personal', 'personal', null, false], ['probe', 'probe', null, false],
] as const;

describe.each(kinds)('the word for the place of %s', (_, hullCategory, hullSize, berths) => {
  const places = [
    ['on a world with a port', { ...home, standingPort: true }, berths ? 'dock' : 'ground'],
    ['on a world without a port', { ...home, standingPort: false }, 'ground'],
    ['in storage', { ...home, status: 'warehoused' }, 'warehouse'],
    ['aboard', { followShipId: 'carrier' }, 'aboard'],
    ['around a world', { status: 'hovering', hoverBodyId: 'home' }, 'orbit'],
    ['flying', { status: 'transit' }, 'flight'],
    ['at anchor', { status: 'idle' }, 'idle'],
  ] as const;
  it.each(places)('%s', (_name, state, key) => {
    const ship = craft('a', { ...state, hullCategory, hullSize });
    for (const lang of languages) expect(placeWord(ship, lang)).toBe(words[lang][key]);
  });
});

describe('what the word keeps', () => {
  it('keeps the word of a state that says more than a place', () => {
    for (const status of ['stranded', 'derelict', 'colonizing'])
      for (const lang of languages) {
        const ship = craft('a', { ...home, status });
        expect(placeWord(ship, lang)).toBe(stateWord(status, lang));
      }
    expect(stateWord('stranded', 'fr')).toBe('en panne');
    expect(stateWord('sealed', 'fr')).toBe('sous scellés');
    expect(stateWord('colonizing', 'en')).toBe('colonizing');
  });
  it('gives an escort the place of its leader', () => {
    const lead = craft('lead', { status: 'transit' });
    const wing = craft('wing', { status: 'idle', followShipId: 'lead' });
    expect(placeWord(wing, 'en', [wing, lead])).toBe('in flight');
    expect(placeWord(wing, 'en')).toBe('idle');
  });
  it.each(languages)('reads another captain from the hull alone, %s', (lang) => {
    const seen = (status: string, category: CombatShip['category'], size: CombatShip['size']) =>
      placeWord(contactCraft({ status, category, size }), lang);
    expect(seen('docked', 'combat', 's')).toBe(words[lang].ground);
    expect(seen('docked', 'probe', null)).toBe(words[lang].ground);
    expect(seen('docked', 'cargo', 'm')).toBe(words[lang].dock);
    expect(seen('hovering', 'cargo', 'm')).toBe(words[lang].orbit);
    expect(seen('transit', 'cargo', 'm')).toBe(words[lang].flight);
    expect(seen('idle', 'cargo', 'm')).toBe(words[lang].idle);
  });
  it('reads the defence sheet, which names one world for both fixes', () => {
    const sheet = (over: Partial<CombatShip>) => combatCraft({ id: 'a', status: 'docked', category: 'cargo', size: 'm',
      bodyId: 'home', ...over } as CombatShip);
    expect(placeWord(sheet({ standingPort: true }), 'en')).toBe('at the dock');
    expect(placeWord(sheet({ standingPort: false }), 'en')).toBe('on the ground');
    expect(placeWord(sheet({ bodyId: null, followShipId: 'carrier' }), 'en')).toBe('aboard');
    expect(placeWord(sheet({ status: 'hovering' }), 'en')).toBe('in orbit');
    expect(placeWord(sheet({ status: 'warehoused' }), 'en')).toBe('in the warehouse');
  });
});
