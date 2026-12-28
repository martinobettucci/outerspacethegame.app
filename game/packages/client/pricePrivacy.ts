/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
import type { Plugin } from 'vite';

// Check source identities too: minification removes the names of the functions
// and a numeric literal by itself would identify neither a weight nor a cost.
const privateModule = /(?:^|\/)(?:server\/(?:src|dist)\/|shared\/(?:src|dist)\/balance\/portPriceRound\.)/;
const privateName = /\b(?:referenceDays|balancedRates|WORK_WEIGHT|BASKET_RANGE|census_snapshots|censusTotals)\b/;

export function checkPricePrivacy(ids: readonly string[], code: string) {
  const found = ids.find(id => privateModule.test(id.replaceAll('\\', '/'))) ?? privateName.exec(code)?.[0];
  if (found) throw new Error('Private pricing data in the client build: ' + found);
}

/** Build only. No part of this check is shipped. */
export function pricePrivacy(): Plugin {
  return {
    name: 'port-price-privacy',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type === 'chunk') checkPricePrivacy(output.moduleIds, output.code);
        else if (typeof output.source === 'string') checkPricePrivacy([], output.source);
      }
    },
  };
}
