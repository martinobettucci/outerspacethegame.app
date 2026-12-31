/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 */
/** @spec docs/BACKLOG.md#O1-94 | docs/VARIANTS.md */
/** @verifies docs/BACKLOG.md#O1-94 | docs/VARIANTS.md */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ALL_BUILDING_KEYS } from './buildings.js';
import { fitRefusal, GEAR } from './items.js';
import { ALL_HULL_KEYS, HULLS } from './ships.js';
import { ALL_UNIT_KEYS } from './units.js';
import { buildingNames, gearNames, hullNames, unitNames } from './vocabulary/names.js';

const PAGE = readFileSync(new URL('../../../../docs/VARIANTS.md', import.meta.url), 'utf-8');
const WORDS: Record<string, number> = { nine: 9 };

/** The number written in the title of a section, and the cells of its first table without the header. */
function section(name: string) {
  const [title = '', ...body] = (PAGE.split(/^## /m).find((part) => part.startsWith(`${name}: `)) ?? '').split('\n');
  const start = body.findIndex((line) => line.startsWith('|'));
  const length = body.slice(start).findIndex((line) => !line.startsWith('|'));
  const rows = start < 0 ? [] : body.slice(start + 2, length < 0 ? undefined : start + length);
  const count = /: (\w+)/.exec(title)?.[1] ?? '';
  return {
    title,
    count: WORDS[count] ?? Number(count || NaN),
    rows: rows.map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim())),
  };
}

const isPlan = (key: string) => key.startsWith('plan_');
const gear = (kind: 'upgrade' | 'accessory') =>
  Object.keys(GEAR).filter((key) => GEAR[key]?.kind === kind && !isPlan(key));
const gearName = (key: string) => (gearNames.en as Record<string, string>)[key] ?? key;

describe('docs/VARIANTS.md matches the catalogue', () => {
  const lists: [string, string[]][] = [
    ['Buildings', ALL_BUILDING_KEYS.map((key) => buildingNames.en[key])],
    ['Hulls', ALL_HULL_KEYS.map((key) => hullNames.en[key])],
    ['Upgrades', gear('upgrade').map(gearName)],
    ['Combat units', ALL_UNIT_KEYS.map((key) => unitNames.en[key])],
  ];

  it.each(lists)('%s: one row for each name, no other row, true count in the title', (name, names) => {
    const { title, count, rows } = section(name);
    expect(rows.map(([cell]) => cell).sort()).toEqual([...names].sort());
    expect(count, title).toBe(names.length);
  });

  it('Hulls: the slots of each row are those of the hull', () => {
    const { rows } = section('Hulls');
    for (const key of ALL_HULL_KEYS) {
      const { engine, armor, fuel, obs, weapon, accessory, cargo } = HULLS[key].slots;
      const row = rows.find(([cell]) => cell === hullNames.en[key]);
      expect(row?.slice(1, 8).map(Number), hullNames.en[key])
        .toEqual([engine, armor, fuel, obs, weapon, accessory, cargo]);
    }
  });

  it('Upgrades: the hulls of each row are those the server lets take it', () => {
    const { rows } = section('Upgrades');
    for (const key of gear('upgrade')) {
      const takes = ALL_HULL_KEYS.filter((hull) =>
        !fitRefusal(GEAR[key]!, [], {}, HULLS[hull].slots, HULLS[hull].category)).map((hull) => hullNames.en[hull]);
      const row = rows.find(([cell]) => cell === gearName(key));
      expect(row?.[1]?.split(', ').sort(), gearName(key)).toEqual(takes.sort());
    }
  });

  /* An enhanced accessory has no row of its own: it is the last cell of the standard one. */
  it('Accessories: one row for each standard one, its enhanced grade, true counts in the title', () => {
    const keys = gear('accessory');
    const enhanced = keys.filter((key) => key.endsWith('_enhanced'));
    const { title, count, rows } = section('Accessories');
    const expected = keys.filter((key) => !key.endsWith('_enhanced'))
      .map((key) => `${gearName(key)}: ${keys.includes(`${key}_enhanced`)}`);
    expect(rows.map((row) => `${row[0]}: ${row.at(-1) !== 'none in the catalogue'}`).sort()).toEqual(expected.sort());
    expect(count, title).toBe(keys.length);
    expect(Number(/of which (\d+) enhanced/.exec(title)?.[1]), title).toBe(enhanced.length);
  });

  it('Printed plans: every plan is listed, true count in the title', () => {
    // The three level limits of a design share its token.
    const plans = Object.values(GEAR).filter((def) => def.design && def.designLevel === 1)
      .map((def) => buildingNames.en[def.design!]);
    const { title, count } = section('Printed plans');
    const list = /in the hold\. ([^.]+)\. State/.exec(PAGE)?.[1]?.split(', ') ?? [];
    expect(list.sort()).toEqual(plans.sort());
    expect(count, title).toBe(plans.length);
  });
});
