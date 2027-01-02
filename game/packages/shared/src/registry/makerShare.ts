/** @spec docs/BACKLOG.md#O5-24 | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §7.7 | docs/DAT.md §14.103 */
import type { Language } from '../vocabulary/terms.js';

/** What an account that made an article receives on each resale of its claim,
 * in basis points: 500 is 5 % [TUNE]. A receipt keeps the value of its day. */
export const MAKER_SHARE_BP = 500;

/** `none`: nobody made it. `unrecorded`: made before makers were recorded. */
export const MAKER_STATES = ['account', 'none', 'unrecorded'] as const;
export type MakerState = (typeof MAKER_STATES)[number];

/** What a captain reads of a maker. No account identifier leaves the server. */
export interface MakerTerms {
  state: MakerState;
  /** Name of the account, only with `account`. */
  name: string | null;
  own: boolean;
  shareBp: number;
}

export const shareFor = (state: MakerState): number => (state === 'account' ? MAKER_SHARE_BP : 0);

export function sharePercent(basisPoints: number, lang: Language): string {
  return (basisPoints / 10_000).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    style: 'percent', maximumFractionDigits: 2,
  });
}
