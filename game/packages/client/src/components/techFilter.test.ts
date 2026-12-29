/** @spec docs/BACKLOG.md#O1-109 | docs/DESIGN_SYSTEM_APP.md §14.192 | docs/MANUAL_PLAN.md §10.170 */
/** @verifies docs/BACKLOG.md#O1-109 | docs/DESIGN_SYSTEM_APP.md §14.192 */
import { ALL_TECH_KEYS, TECH_NODES, type TechNodeKey } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { TechState } from '../i18n/technologyLabels';
import {
  filterTechnologies, FILTER_KINDS, isFiltering, kindOf, technologyWords, type FilterKind, type TechFilter,
} from './techFilter';
import { chartLinks, layoutChart } from './TechTree';

const none: TechFilter = { query: '', kinds: new Set(), states: new Set() };
const unlocked = new Set<TechNodeKey>(['mine', 'workshop', 'solar_field']);
const state = (key: TechNodeKey): TechState => (unlocked.has(key) ? 'unlocked' : 'prereq-blocked');
const run = (filter: Partial<TechFilter>, lang: 'en' | 'fr' = 'en', stateOf = state) =>
  filterTechnologies(ALL_TECH_KEYS, { ...none, ...filter }, { state: stateOf, words: (key) => technologyWords(lang, key) });
const found = (filter: Partial<TechFilter>, lang: 'en' | 'fr' = 'en') => {
  const { kept, dimmed } = run(filter, lang);
  return ALL_TECH_KEYS.filter((key) => kept.has(key) && !dimmed.has(key));
};
const kinds = (...held: FilterKind[]) => new Set(held);
const states = (...held: TechState[]) => new Set(held);
const accessories = ALL_TECH_KEYS.filter((key) => TECH_NODES[key].kind === 'accessory');
const hostOf = (key: TechNodeKey) => TECH_NODES[key].prerequisites[0]!;

describe('the filter of the technology tree', () => {
  it('keeps every key, none dimmed, when nothing is held or typed', () => {
    const { kept, dimmed } = run({ query: '   ' });
    expect(kept.size).toBe(ALL_TECH_KEYS.length);
    expect(dimmed.size).toBe(0);
    expect(isFiltering({ ...none, query: '  ' })).toBe(false);
    expect(isFiltering({ ...none, query: 'a' })).toBe(true);
    expect(isFiltering({ ...none, kinds: kinds('study') })).toBe(true);
    expect(isFiltering({ ...none, states: states('unlocked') })).toBe(true);
  });

  it('files every key under one of four kinds, programmes with the studies', () => {
    expect(FILTER_KINDS).toEqual(['building', 'unit_card', 'accessory', 'study']);
    expect(ALL_TECH_KEYS.every((key) => FILTER_KINDS.includes(kindOf(key)))).toBe(true);
    expect(kindOf('colony_program')).toBe('study');
    expect(kindOf('prefabrication_1')).toBe('study');
    expect(found({ kinds: kinds('study') })).toContain('colony_program');
  });

  it.each([
    ['en', 'TeLeScOpE', 'telescope'],
    ['fr', 'telescope', 'telescope'],
    ['fr', 'TÉLÉSCOPE', 'telescope'],
    ['fr', 'eolienne', 'wind_turbine'],
    ['fr', 'DEPOT', 'depot'],
  ] as const)('reads a name without accents or capitals (%s: %s)', (lang, query, key) => {
    expect(found({ query }, lang)).toContain(key);
  });

  it('reads the sentence of purpose, in the language of the screen only', () => {
    expect(found({ query: 'sunlight' }, 'en')).toEqual(['solar_field']);
    expect(found({ query: 'grâce au soleil' }, 'fr')).toEqual(['solar_field']);
    expect(found({ query: 'sunlight' }, 'fr')).toEqual([]);
    expect(found({ query: 'soleil' }, 'en')).toEqual([]);
    expect(found({ query: 'chantier' }, 'fr')).toEqual(expect.arrayContaining(['shipyard', 'stargate_yard']));
    // A study and a programme say what they do too.
    expect(found({ query: 'free colonizer' })).toEqual(['colony_program']);
  });

  it('asks for every word typed, in any order', () => {
    const both = found({ query: 'wind  fuel' });
    expect(both).toContain('wind_turbine');
    expect(both).not.toContain('solar_field');
  });

  it('holds two kinds together', () => {
    const held = found({ kinds: kinds('unit_card', 'study') });
    expect(held).toEqual(ALL_TECH_KEYS.filter((key) => ['unit_card', 'study', 'program'].includes(TECH_NODES[key].kind)));
  });

  it('adds up a kind, a state and the words', () => {
    expect(found({ kinds: kinds('building'), states: states('unlocked') })).toEqual(
      ALL_TECH_KEYS.filter((key) => unlocked.has(key)));
    expect(found({ kinds: kinds('building'), states: states('unlocked'), query: 'sunlight' })).toEqual(['solar_field']);
    expect(found({ kinds: kinds('study'), states: states('unlocked'), query: 'sunlight' })).toEqual([]);
    // Two states are held together like two kinds.
    expect(found({ states: states('unlocked', 'prereq-blocked') })).toHaveLength(ALL_TECH_KEYS.length);
  });

  it('keeps, dimmed, the building that makes a found accessory', () => {
    const { kept, dimmed } = run({ kinds: kinds('accessory') });
    const hosts = new Set(accessories.map(hostOf));
    expect([...dimmed].sort()).toEqual([...hosts].sort());
    expect(kept.size).toBe(accessories.length + hosts.size);
  });

  it('does not dim a building that matches in its own right', () => {
    const { kept, dimmed } = run({ kinds: kinds('accessory', 'building') });
    expect(dimmed.size).toBe(0);
    expect(accessories.every((key) => kept.has(hostOf(key)))).toBe(true);
  });

  it('keeps the host of an accessory that a state alone finds', () => {
    const piece = accessories.find((key) => hostOf(key) === 'workshop')!;
    const { kept, dimmed } = run({ states: states('unlockable') }, 'en', (key) => (key === piece ? 'unlockable' : 'unlocked'));
    expect([...kept].sort()).toEqual([piece, 'workshop'].sort());
    expect([...dimmed]).toEqual(['workshop']);
  });

  it('keeps nothing when nothing matches', () => {
    const { kept, dimmed } = run({ query: 'zzzz' });
    expect(kept.size).toBe(0);
    expect(dimmed.size).toBe(0);
  });
});

describe('the chart that closes up', () => {
  const glasses = [320, 780, 830, 1010, 1600];
  const overlaps = (nodes: ReturnType<typeof layoutChart>['nodes']) => nodes.filter((a, i) => nodes.some((b, j) =>
    i < j && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height));
  const filters: Partial<TechFilter>[] = [
    { kinds: kinds('accessory') }, { kinds: kinds('unit_card', 'study') }, { query: 'sunlight' }, { query: 'fuel' },
    { kinds: kinds('building') },
  ];

  it.each(glasses)('keeps the columns and places only the kept keys, never one over another (%i)', (glass) => {
    const full = layoutChart(glass);
    for (const filter of filters) {
      const { kept } = run(filter);
      const chart = layoutChart(glass, kept);
      expect(chart.columns).toEqual(full.columns);
      expect(chart.width).toBe(full.width);
      expect(chart.nodes.map((n) => n.key).sort()).toEqual([...kept].sort());
      expect(overlaps(chart.nodes)).toEqual([]);
      for (const node of chart.nodes) {
        // Its own column, under the building that makes it when it is an accessory.
        expect(node.x).toBe(full.at.get(node.key)!.x);
        expect(node.width).toBe(full.at.get(node.key)!.width);
        expect(node.y).toBeGreaterThan(0);
        expect(node.y + node.height).toBeLessThanOrEqual(chart.height);
        if (node.host) expect(node.y).toBeGreaterThan(chart.at.get(node.host)!.y);
      }
    }
  });

  it('brings the results to the top of the chart', () => {
    const full = layoutChart(1010);
    const chart = layoutChart(1010, run({ query: 'sunlight' }).kept);
    expect(chart.nodes).toHaveLength(1);
    expect(chart.nodes[0]!.y).toBeLessThan(80);
    expect(chart.height).toBeLessThan(160);
    expect(chart.height).toBeLessThan(full.height);
  });

  it('has one column mark for each tier, kept or not', () => {
    const full = layoutChart(1010);
    expect(full.columns).toHaveLength(6);
    for (const node of full.nodes) if (!node.host) expect(node.x).toBe(full.columns[TECH_NODES[node.key].tier]);
  });

  it('joins only the keys that stay', () => {
    const everything = chartLinks(layoutChart(1010));
    expect(everything).toContainEqual(['mine', 'workshop']);
    // An accessory hangs from a branch, not from a link.
    expect(everything.every(([, child]) => TECH_NODES[child].kind !== 'accessory')).toBe(true);
    const { kept } = run({ kinds: kinds('accessory') });
    const links = chartLinks(layoutChart(1010, kept));
    expect(links.length).toBeGreaterThan(0);
    expect(links.every(([parent, child]) => kept.has(parent) && kept.has(child))).toBe(true);
    expect(links).toEqual(everything.filter(([parent, child]) => kept.has(parent) && kept.has(child)));
    expect(chartLinks(layoutChart(1010, run({ query: 'sunlight' }).kept))).toEqual([]);
  });
});
