/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 | docs/MANUAL_PLAN.md §10.178 */
/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1/§11.4 */
/**
 * The key that says the deal. When the server would refuse, it cannot be pressed
 * and says why in the place of the deal, with the time left when time is the cure.
 */
import { Hourglass, LockKeyhole, PackageOpen, PackageX } from 'lucide-react';
import { podStoreFigures, type ResourceId } from '@atg/shared';
import { wallNow } from '../hooks/devClock';
import { remainingPair, span, useTimeBasis } from '../hooks/durations';
import { useCalendarClock } from '../hooks/useGameClock';
import { useText } from '../i18n/language';
import { ofGood, tonnes } from './figures';
import { listNow, type PodList } from './usePodList';

export function PodKey({ lang, list, good, heldT, hasWorld, sealed, busy, describedBy, onOpen }: {
  lang: 'en' | 'fr';
  list: PodList;
  good: ResourceId;
  heldT: number;
  hasWorld: boolean;
  /** Every world that could pay is sealed. */
  sealed?: boolean;
  busy: boolean;
  describedBy?: string;
  onOpen: () => void;
}) {
  const t = useText();
  const clock = useCalendarClock();
  const scale = useTimeBasis();
  const price = list.prices[good];
  const missing = podStoreFigures(price, heldT).missingT;
  const young = !list.eligibility.eligible;
  const spent = list.day.left === 0;

  let text = t.market.recruitKey(tonnes(lang, price), ofGood(lang, good));
  let cure: string | null = null;
  let Glyph = PackageOpen;
  if (young) {
    Glyph = LockKeyhole;
    text = t.market.recruitKeyAge;
    const left = Math.max(0, Date.parse(list.eligibility.eligibleAt) - listNow(list, clock));
    cure = t.market.recruitKeyAgeWait(remainingPair(left, scale, lang));
  } else if (spent) {
    Glyph = Hourglass;
    text = t.market.recruitKeyDay;
    const left = list.day.freeInMs == null ? null
      : Math.max(0, list.day.freeInMs - (wallNow() - list.receivedWallMs));
    cure = left == null ? null : t.market.recruitKeyDayNext(span(left, lang));
  } else if (!hasWorld) {
    Glyph = PackageX;
    text = sealed ? t.market.recruitSealed : t.market.recruitNoWorld;
  } else if (missing > 0) {
    Glyph = PackageX;
    text = t.market.recruitKeyMissing(tonnes(lang, missing), ofGood(lang, good));
  }
  const locked = young || spent || !hasWorld || missing > 0;
  return (
    <button type="button" data-use-key className="ops-button ops-button--historic recruit-open"
      data-locked={locked || undefined} data-testid={young ? 'recruit-age-lock' : undefined}
      disabled={locked || busy} aria-describedby={describedBy} onClick={onOpen}>
      <Glyph size={20} aria-hidden />
      <span>
        <strong>{text}</strong>
        {cure && <span>{cure}</span>}
      </span>
    </button>
  );
}
