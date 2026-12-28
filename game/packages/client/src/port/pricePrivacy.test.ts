/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
import { expect, it } from 'vitest';
import { checkPricePrivacy } from '../../pricePrivacy';

it.each([
  '/game/packages/server/src/services/fairValue.ts',
  'C:\\work\\server\\dist\\services\\fuelRates.js',
  '/server/src/observatory/census.ts?raw',
  '/shared/dist/balance/portPriceRound.js',
])('rejects a private pricing module even when its output is minified (%s)', id => {
  expect(() => checkPricePrivacy([id], 'let x=1')).toThrow(/private/i);
});

it.each(['referenceDays', 'balancedRates', 'WORK_WEIGHT', 'BASKET_RANGE', 'census_snapshots', 'censusTotals'])(
  'rejects %s even in an unrelated chunk', name => {
    expect(() => checkPricePrivacy(['/client/src/index.ts'], 'const t="' + name + '"')).toThrow(/private/i);
  },
);

it('allows the visible price and the existing separate market report', () => {
  expect(() => checkPricePrivacy(['/shared/dist/portServices.js'], 'census,prices,proposed,rates')).not.toThrow();
});
