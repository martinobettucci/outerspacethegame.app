/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 | docs/MANUAL_PLAN.md §10.178 */
/** The time left on the prices shown, with the bar that empties until the count. */
import { wallDelay } from '../hooks/devClock';
import { span } from '../hooks/durations';
import { useCalendarClock } from '../hooks/useGameClock';
import { pauseWords } from '../i18n/devClock';
import { useText } from '../i18n/language';
import { listNow, type PodList } from './usePodList';

export function PodCount({ list, lang }: { list: PodList; lang: 'en' | 'fr' }) {
  const t = useText();
  const clock = useCalendarClock();
  if (!list.nextCensusAt) return null;
  const next = Date.parse(list.nextCensusAt);
  const left = Math.max(0, next - listNow(list, clock));
  const whole = next - Date.parse(list.censusTakenAt);
  const wait = wallDelay(left);
  return (
    <div className="pod-count" data-testid="pod-count">
      <span>{left <= 0 ? t.market.recruitCountDue
        : t.market.recruitCount(wait == null ? pauseWords[lang] : span(wait, lang))}</span>
      <span className="pod-count__bar" aria-hidden="true">
        <i style={{ width: `${whole > 0 ? Math.min(100, (left / whole) * 100) : 0}%` }} />
      </span>
    </div>
  );
}
