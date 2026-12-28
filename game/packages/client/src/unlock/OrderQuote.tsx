/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
import { useId } from 'react';
import { remainingPair } from '../hooks/durations';
import { useLanguage } from '../i18n/session';
import { spendCopy } from './spendCopy';
import { spendLines } from './SpendReview';
import { ShortSoon, WorksPrice } from './WorksPrice';
import type { WorksForecast } from './worksForecast';

/** The press and the orbital desk keep their drawing, controls and approvals.
 * Their price and time still come from the same review as any other order. */
export function OrderQuote({ works }: { works: WorksForecast }) {
  const lang = useLanguage(), id = useId();
  return <div className="order-quote">
    <strong>{spendCopy[lang].duration} · {remainingPair(works.totalMs, 86_400_000 / works.dayMs, lang)}</strong>
    <WorksPrice works={works} lines={spendLines(works.cost, works.free)} lang={lang} id={id} />
    <ShortSoon works={works} lang={lang} />
  </div>;
}
