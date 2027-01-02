/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** @verifies docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
import { describe, expect, it } from 'vitest';
import { emptyResidents, type TableLine } from '@atg/shared';
import { readCount, readMass, readPeople, writeMass, type Drafts } from './tableAmounts';
import { tableGone, withLine, withoutLine } from './tableLink';

describe('the amounts typed at the table', () => {
  it('reads kilograms and tonnes with either separator', () => {
    expect(readMass('250', 'kg', 1.4)).toBe(0.25);
    expect(readMass('1,25', 'T', 1.4)).toBe(1.25);
    expect(readMass(' 1.25 ', 'T', 1.4)).toBe(1.25);
    for (const bad of ['', '0', '-1', '1e2', '1,2,3', 'x', '1.5', '1401']) expect(readMass(bad, 'T', 1.4)).toBeNull();
    expect(readMass('1401', 'kg', 1.4)).toBeNull();
  });
  it('gives the whole stock when the field shows it, crumbs included', () => {
    const most = 1.39987654321;
    for (const unit of ['kg', 'T'] as const) for (const lang of ['en', 'fr'] as const)
      expect(readMass(writeMass(most, unit, lang), unit, most)).toBe(most);
    expect(writeMass(most, 'T', 'fr')).toBe('1,399');
    expect(readMass('1.4', 'T', most)).toBeNull();
  });
  it('preserves every charged gram and never silently offers more for a rescue', () => {
    const most = 3.780414;
    expect(writeMass(most, 'T', 'fr', true)).toBe('3,780414');
    expect(readMass('3.78', 'T', most, true)).toBe(3.78);
    expect(readMass('3.780413', 'T', most, true)).toBe(3.780413);
    expect(readMass('3780,414', 'kg', most, true)).toBe(most);
    expect(readMass('3.7804141', 'T', most, true)).toBeNull();
    expect(readMass('0.0001', 'kg', most, true)).toBeNull();
    expect(readMass('0', 'T', 0.000001, true)).toBeNull();
    for (const n of [1e-6, 0.000113, 1.006546, most, 999999.999999, 1000000])
      for (const unit of ['T', 'kg'] as const) for (const lang of ['en', 'fr'] as const)
        expect(readMass(writeMass(n, unit, lang, true), unit, n, true)).toBe(n);
  });
  it('counts whole pieces and whole people only', () => {
    expect(readCount('3', 3)).toBe(3);
    for (const bad of ['0', '4', '1.5', '', '-1']) expect(readCount(bad, 3)).toBeNull();
    const aboard = emptyResidents();
    aboard.human = { children: 6, actives: 30, seniors: 4 };
    expect(readPeople({ 'human/actives': '12', 'human/children': '' }, aboard)?.human).toEqual({ children: 0, actives: 12, seniors: 0 });
    const wrong: Drafts[] = [{}, { 'human/actives': '31' }, { 'human/actives': '1.5' }, { 'vess/actives': '1' }, { 'human/actives': 'x' }];
    for (const bad of wrong)
      expect(readPeople(bad, aboard)).toBeNull();
  });
});

describe('my side of the table', () => {
  const ore = { kind: 'resource', ship: 'a', key: 'ore', tons: 1 } as const satisfies TableLine;
  const unit = { kind: 'unit', ship: 'a', id: 'u' } as const satisfies TableLine;
  it('replaces the line of one source in its place and removes one line', () => {
    expect(withLine([ore, unit], { ...ore, tons: 2 })).toEqual([{ ...ore, tons: 2 }, unit]);
    expect(withLine([ore], { ...ore, ship: 'b' })).toHaveLength(2);
    expect(withoutLine([ore, unit], 'resource:a:ore')).toEqual([unit]);
  });
  it('closes on the end of the docking only', () => {
    expect(tableGone({ status: 409, detail: { key: 'tableClosed' } })).toBe(true);
    expect(tableGone({ status: 403 })).toBe(true);
    for (const passing of [{ status: 409, detail: { key: 'tableChanged' } }, { status: 503 }, new TypeError('offline'), undefined])
      expect(tableGone(passing)).toBe(false);
  });
});
