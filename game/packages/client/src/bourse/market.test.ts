/** @verifies docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @verifies docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { describe, expect, it } from 'vitest';
import { ALL_RESOURCE_IDS, type BoursePlaceRow, type BourseQuoteRow } from '@atg/shared';
import { decimal, depthPaths, fold, formats, pair, placeLabel, rankQuotes, shipLabel, tradable, units } from './market';

describe('Exchange units and direction', () => {
  it.each([
    ['0.001', 3, 1], ['0,1', 3, 100], [' 1.02 ', 3, 1020], ['1010', 3, 1010000],
    ['1000000.000', 3, 1000000000], ['0,000001', 6, 1], ['000002.5', 6, 2500000],
    ['9007199254.740991', 6, Number.MAX_SAFE_INTEGER],
  ] as const)('reads %s with %i fractional digits', (text, digits, expected) => {
    expect(units(text, digits)).toBe(expected);
    for (const lang of ['fr','en'] as const) expect(units(decimal(expected, digits, lang), digits)).toBe(expected);
  });
  it.each(['1,0001', '0', '-0.1', '+1', '.1', '1e3', 'NaN', 'Infinity', '1 234', '3.', '1,2.3', '', '0.000'])
    ('does not round or infer a mass from %s', text => expect(units(text, 3)).toBeNull());
  it('refuses unsafe or overprecise prices', () => {
    expect(units('9007199254.740992', 6)).toBeNull();
    expect(units('0.1234567', 6)).toBeNull();
  });
  it('counts the base for both instructions, including underscores in catalogue keys', () => {
    expect(pair('water','ore')).toEqual({ base:'ore', quote:'water', side:'buy' });
    expect(pair('ore','water')).toEqual({ base:'ore', quote:'water', side:'sell' });
    expect(pair('food_1','fuel_cells')).toEqual({ base:'food_1', quote:'fuel_cells', side:'sell' });
  });
  it('prints every resource in both languages and keeps small values distinct from zero', () => {
    for (const lang of ['fr','en'] as const) {
      const f = formats(lang);
      for (const id of ALL_RESOURCE_IDS) {
        expect(f.resource(id)).not.toMatch(/_|undefined/);
        expect(f.resource(id).length).toBeGreaterThan(0);
      }
      expect(f.quantity(-2500)).toMatch(/^−2[,.]5 T$/);
      expect(f.price(1)).toMatch(/^0[,.]000001$/);
      expect(f.price(0)).toBe('0');
      expect(f.fuel('cold')).toBe(f.resource('fuel_cold'));
    }
  });
});

describe('Authorized selection and depth', () => {
  const place: BoursePlaceRow = { bodyId:'a', name:'Ornév', own:false, open:true, suspended:false, canOpen:false, x:1, y:2 };
  it('distinguishes names and requires a real open place', () => {
    expect(fold('  ORNÉV ')).toBe('ornev');
    expect(placeLabel(place, [place,{...place,bodyId:'b',x:2}])).toBe('Ornév · 1, 2');
    expect(tradable(place)).toBe(true);
    expect(tradable({...place, suspended:true})).toBe(false);
    expect(tradable({...place, open:false})).toBe(false);
    const ship = { id:'V12345AB', name:'One', bodyId:'a', freeContainers:2 };
    expect(shipLabel(ship,[ship])).toBe('One');
    const twin = {...ship,id:'V12345AC'};
    expect(shipLabel(ship,[ship,twin])).not.toBe(shipLabel(twin,[ship,twin]));
    expect(shipLabel(ship,[ship,{...ship,id:'B12345AB'}])).toContain('V12345');
  });
  const quote = (bodyId: string, averagePrice: number | null, distancePc?: number): BourseQuoteRow => ({
    maturityAt:null, bodyId, place:bodyId, averagePrice, executableMt:averagePrice === null ? 0 : 5000, last:null, feeBp:25, feeMt:averagePrice === null ? 0 : 13, netMt:averagePrice === null ? 0 : 4987,
    trip:distancePc === undefined ? null : { distancePc, fuelU:8, fuelType:'cold', days:1, tolls:{} },
  });
  it('sorts numeric quotes independently of route costs, missing entries last either way', () => {
    const rows = [quote('A',null,40),quote('B',110),quote('C',190,0)];
    const order = (by: 'averagePrice' | 'distancePc', ascending: boolean) =>
      rankQuotes(rows,{ by,ascending }).map(row => row.bodyId).join('');
    expect(order('averagePrice',true)).toBe('BCA');
    expect(order('averagePrice',false)).toBe('CBA');
    expect(order('distancePc',true)).toBe('CAB');
    expect(order('distancePc',false)).toBe('ACB');
    expect(rows[0]?.bodyId).toBe('A');
  });
  it('places actual price levels on one cumulative scale, including a one-sided or empty book', () => {
    const bid = {price:1000000, mT:2500};
    const ask = {price:2000000, mT:5000};
    const depth = depthPaths([bid,{price:500000,mT:2500}],[ask]);
    expect(depth.height).toBe(5000);
    expect(depth.asks).toContain('V10H480');
    expect(depth.bids).toContain('V51H32V10H0');
    expect(depthPaths([bid],[]).bids).toBe('M240 92H240V10H0');
    expect(depthPaths([],[])).toMatchObject({bids:'',asks:''});
  });
});
