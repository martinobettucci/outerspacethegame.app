/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/**
 * The contract between a thrown refusal and the sentence on the bridge: each entry survives the
 * network, says the same thing in both languages and sends nothing that it does not show.
 */
import { describe, expect, it } from 'vitest';
import { readRefusal, refusalDetail, refusals, refusalText, type Notice } from './index.js';

type Maker = (...args: unknown[]) => Notice;
const { flights, fittings, notices } = refusals;
const inner = notices.missingStock('water', '2.50', 6);
/** Entries whose arguments are not plain names or quantities. Two values for each argument. */
const special: Record<string, [unknown[], unknown[]]> = {
  'checks.amountPositive': [['requested'], ['offered']],
  'checks.reduceAmount': [['requested'], ['offered']],
  'notices.fittingReason': [[inner], [fittings.cargoOnly]],
  'fittings.noSlot': [['engine'], ['armor']],
  'fittings.slotsFull': [['engine', 208, 47], ['armor', 71, 52]],
  'flights.fleetMember': [['Meridian', inner], ['Aube', fittings.cargoOnly]],
  'flights.unmetCheck': [
    [{ kind: 'stock', port: 'home', resource: 'ore', floor: 40 }, { read: 'value', value: 12.5 }],
    [{ kind: 'toll', ceiling: 2 }, { read: 'unknown' }],
  ],
};
const plain: [unknown[], unknown[]] = [[13, 208, 47, 19], [90_000_013, 71_000_208, 52_000_047, 33_000_019]];
const all = Object.entries(refusals).flatMap(([group, entries]) =>
  Object.entries(entries as Record<string, Notice | Maker>).map(([id, entry]) => [group + '.' + id, entry] as const));
const constants = all.filter((e): e is [string, Notice] => typeof e[1] !== 'function');
const makers = all.filter((e): e is [string, Maker] => typeof e[1] === 'function');
/** What the client receives. */
const travel = (notice: Notice) => JSON.parse(JSON.stringify(refusalDetail(notice))) as unknown;

/** The number of arguments of an entry: with one too few or too many, the client refuses to write. */
function arity(key: string) {
  const sample = (special[key] ?? plain)[0];
  for (let n = 1; n <= sample.length; n++) if (refusalText({ key, args: sample.slice(0, n) as never }, 'en')) return n;
  throw Error('No sample for ' + key);
}

describe('A named refusal', () => {
  it('covers the whole catalogue', () => {
    expect(constants.length).toBeGreaterThan(800);
    expect(makers.length).toBeGreaterThan(80);
    expect(new Set(all.map(([key]) => key)).size).toBe(all.length);
  });
  it('keeps every fixed sentence across the network, without an empty argument list', () => {
    for (const [key, notice] of constants) {
      expect(refusalDetail(notice)).toEqual({ key });
      expect(notice.en + notice.fr, key).not.toMatch(/undefined|NaN|\[object/u);
      for (const lang of ['en', 'fr'] as const) expect(refusalText(travel(notice), lang), key).toBe(notice[lang]);
    }
  });
  it.each(makers)('writes %s again from its arguments, and sends none that it hides', (key, make) => {
    const count = arity(key);
    const [first, second] = (special[key] ?? plain).map((s) => s.slice(0, count)) as [unknown[], unknown[]];
    const notice = make(...first);
    for (const lang of ['en', 'fr'] as const) {
      expect(notice[lang]).not.toMatch(/undefined|NaN|\[object|null/u);
      expect(refusalText(travel(notice), lang)).toBe(notice[lang]);
    }
    expect(readRefusal(refusalDetail(notice))).toMatchObject({ en: notice.en, fr: notice.fr, key });
    first.forEach((_, i) => {
      const changed = make(...first.map((value, j) => (i === j ? second[j] : value)));
      expect(changed.en, 'argument ' + i + ' does not show in English').not.toBe(notice.en);
      expect(changed.fr, 'argument ' + i + ' does not show in French').not.toBe(notice.fr);
    });
  });
  it('uses the names and numbers of each language', () => {
    const short = travel(notices.missingStock('steel_h', '0.00', 5000));
    expect(refusalText(short, 'en')).toBe('Not enough heavy steel in stock (0.00/5000 T).');
    expect(refusalText(short, 'fr')).toBe('Stock insuffisant pour cette ressource · Acier lourd (0,00/5\u202f000\u00a0T).');
    for (const [resource, words] of [['gold', 'd’or'], ['steel_h', 'd’acier lourd'], ['ore', 'de minerai']] as const) {
      expect(refusalText(travel(notices.podStock(0, 5, resource)), 'fr')).toContain('T ' + words + ')');
      expect(refusalText(travel(refusals.manifest.toll(2, resource)), 'fr')).toContain('T ' + words + ' ');
    }
    // An engine name follows the noun it qualifies. A technology name has no article.
    for (const [engine, words] of [['hot', 'moteur chaud'], ['cold', 'moteur froid'], ['gas', 'moteur à gaz']] as const) {
      expect(refusalText(travel(notices.retoolForEngine(engine)), 'fr')).toContain(' ' + words + '.');
    }
    expect(refusalText(travel(notices.missingPrerequisite('crystal_extractor')), 'fr')).toBe('Débloquez d’abord cette technologie · extracteur de cristaux.');
    const batch = travel(notices.pendingBatch('cryo_stasis_pod'));
    expect(refusalText(batch, 'en')).toContain('(cryo stasis pod)');
    expect(refusalText(batch, 'fr')).toContain('(capsule de cryostase)');
    const member = travel(flights.fleetMember('hot <Meridian>', inner));
    expect(refusalText(member, 'fr')).toBe('hot <Meridian> · ' + inner.fr);
    const check = flights.unmetCheck({ kind: 'stock', port: 'home', resource: 'steel_h', floor: 5 }, { read: 'value', value: 1.25 });
    expect(check.en).toBe('Home port stock: at least 5 heavy steel · 1.25');
    expect(check.fr).toContain('Acier lourd) · 1,25');
  });
  it.each([
    null, undefined, 'notices.shipDestroyed', [], {}, { key: 4 }, { key: 'missingStock' }, { key: 'unknown.any' },
    { key: 'notices.unknown' }, { key: 'notices.constructor' }, { key: '__proto__.toString' }, { key: 'constructor.name' },
    { key: 'notices.missingStock' }, { key: 'notices.missingStock', args: ['ore'] },
    { key: 'notices.missingStock', args: ['ore', 1, 2, 3] }, { key: 'notices.missingStock', args: 'ore' },
    { key: 'guards.noTarget', args: ['extra'] }, { key: 'flights.fleetMember', args: ['Aube', { key: 'notices.unknown' }] },
    { key: 'flights.unmetCheck', args: [null, null] },
    // The right number of arguments, in a shape that the sentence cannot show.
    { key: 'flights.fleetMember', args: ['Aube', 'late'] }, { key: 'notices.fittingReason', args: ['late'] },
    { key: 'notices.missingStock', args: ['ore', null, 2] }, { key: 'notices.missingStock', args: [{ id: 'ore' }, 1, 2] },
    { key: 'notices.missingStock', args: [{ key: 'guards.noTarget' }, 1, 2] }, { key: 'notices.missingStock', args: [['ore'], 1, true] },
    { key: 'flights.unmetCheck', args: [{ kind: 'tide', height: 3 }, { read: 'value', value: 4 }] },
    { key: 'flights.unmetCheck', args: [{ kind: 'toll', ceiling: 2 }, { read: 'value' }] },
    { key: 'flights.unmetCheck', args: [{ kind: 'toll', ceiling: 2 }, { read: 'contact', pc: null }] },
    { key: 'flights.unmetCheck', args: [{ kind: 'toll', ceiling: 2 }, { read: 'smell' }] },
    { key: 'checks.amountPositive', args: ['borrowed'] },
  ])('writes nothing from an unexpected detail %j', (detail) => {
    expect(refusalText(detail, 'en')).toBeNull();
    expect(refusalText(detail, 'fr')).toBeNull();
  });
  it('bounds nested reasons', () => {
    let nest: unknown = { key: 'guards.noTarget' };
    for (let i = 0; i < 50; i++) nest = { key: 'flights.fleetMember', args: ['A', nest] };
    expect(refusalText(nest, 'en')).toBeNull();
  });
});
