/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
import { describe, expect, it } from 'vitest';
import { foreignCount, heldSchemas, heldText, inDna, placeLines, printedKey, readerLines, schemaHere, schemaLines, schemaRule, type SchemaWorld } from './schemaHere';

const world = (tech: object = {}, over: object = {}) => ({
  tiles: 3,
  buildings: [{ id: 'l', key: 'artificial_land', tileIndex: null, level: 2, status: 'active' }, { id: 'c', key: 'clinic', tileIndex: 3, level: 1, status: 'active' }],
  land: { limit: 2, buildingId: 'l', plots: 2, used: 1, powered: true, cutAt: null, upkeepCells: 8, restartCells: 1 / 3, outAt: null },
  tech: { available: ['farm', 'artificial_land'], unlocked: ['farm'], maxLevel: { farm: 3 }, ...tech },
  ...over,
}) as unknown as SchemaWorld;

describe('a plan read on a world', () => {
  it('goes anywhere when the DNA has the design', () => {
    expect(schemaHere(world(), 'farm', 3)).toMatchObject({ place: 'dna', gain: null });
    expect(schemaHere(world({ unlocked: [] }), 'farm', 1)).toMatchObject({ place: 'dna', gain: 'learn' });
  });

  it('goes on the shore when the DNA lacks it, with the plots free now', () => {
    expect(schemaHere(world(), 'casino', 2)).toEqual({ place: 'shore', cap: null, gain: 'learn', free: 1, plots: 2 });
    expect(placeLines(world(), 'casino', 'en')).toEqual(['Only on artificial land here.', 'Artificial plots free: 1 of 2.']);
    expect(placeLines(world({}, { land: { plots: 0 }, buildings: [] }), 'casino', 'fr')[1]).toBe('Aucune parcelle artificielle n’est ouverte ici.');
    expect(schemaHere(world({}, { land: null, buildings: [] }), 'casino', 2).place).toBe('refused');
  });

  it('never opens a building that needs natural ground, or one without a plot', () => {
    for (const design of ['mine', 'crystal_extractor', 'probe_pad'] as const) expect(schemaHere(world(), design, 3).place).toBe('never');
    expect(schemaRule('mine', 2, 'en')).toMatch(/natural ground/);
    expect(schemaRule('probe_pad', 2, 'en')).toMatch(/takes no plot/);
    expect(schemaRule('casino', 2, 'fr')).toMatch(/jusqu’à N2, et seulement sur une terre artificielle/);
  });

  it('raises a limit with a better plan and refuses an equal one', () => {
    const read = world({ available: ['farm', 'casino'], unlocked: ['farm', 'casino'], foreign: { casino: 1 } });
    expect(inDna(read, 'casino')).toBe(false);
    expect(foreignCount(read)).toBe(1);
    expect(schemaHere(read, 'casino', 1).gain).toBeNull();
    expect(schemaHere(read, 'casino', 3).gain).toBe('raise');
    expect(schemaLines(read, 'casino', 3, 'en').at(-1)).toBe('Reading it raises the limit from L1 to L3.');
    expect(schemaLines(read, 'casino', 1, 'fr').at(-1)).toBe('Le lire n’apprendrait rien de nouveau ici.');
  });

  it('takes the best copy of a foreign design and the plainest of its own', () => {
    const store = world({ plans: { casino: 3, farm: 2 }, schemas: { casino: { 1: 2, 3: 1 }, farm: { 1: 1, 2: 1 } } });
    expect(heldSchemas(store, 'casino')).toEqual({ levels: [[1, 2], [3, 1]], reads: 3 });
    expect(heldSchemas(store, 'farm')?.reads).toBe(1);
    expect(heldSchemas(store, 'clinic')).toBeUndefined();
    expect(heldText(store, 'casino', 'en')).toBe('L1 × 2, L3 × 1');
    expect(heldText(store, 'clinic', 'en')).toBeUndefined();
    expect(readerLines(store, 'casino', 'en')[0]).toBe('The reader takes the L3 plan.');
  });

  it('prints the limit of its own world', () => {
    expect(printedKey(world(), 'farm')).toBe('plan_farm_l3');
    expect(printedKey(world(), 'casino')).toBe('plan_casino');
  });
});
