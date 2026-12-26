/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/DESIGN_SYSTEM_APP.md §§14.3/14.54 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §5 */
import { GAME_DAY_SECONDS, planTrip, type TripPace } from '@atg/shared';
import { asGame, remainingPair, useTimeBasis } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import type { L } from '../i18n/displayUnits';
import { routeValue } from '../i18n/issuedNames';
import { primerLabels } from '../i18n/primerLabels';
import { useLanguage as usePanelLanguage } from '../i18n/session';

/** Where the boost stops on this trip and the speed that follows. Null
 * without a boost. Every change of speed of a group appears in turn. */
export function boostSummary(paces: readonly TripPace[] | undefined, pc: number, lang: L): string | null {
  if (!paces || paces.length < 2) return null;
  const t = primerLabels[lang];
  const { bends } = planTrip(pc, paces);
  if (!bends.length) return t.whole;
  return bends
    .map((bend, i) => {
      const time = asGame(bend.days * GAME_DAY_SECONDS * 1000, lang);
      return t.ends(time, routeValue(bend.share * pc, lang, 2)) + ', ' + t.then(routeValue(paces[i + 1]!.speed, lang, 2));
    })
    .join(' · ');
}

/** Time left on an armed boost. It runs out at rest and in flight alike. */
export function BoostLeft({ until }: { until: number }) {
  const lang = usePanelLanguage();
  const basis = useTimeBasis();
  const now = useGameClock();
  return <>{primerLabels[lang].left} · {remainingPair(Math.max(0, until - now), basis, lang)}</>;
}
