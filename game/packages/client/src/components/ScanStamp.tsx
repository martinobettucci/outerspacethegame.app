/** @spec docs/BACKLOG.md#O2-42 | docs/GEAR_CATALOG.md §3 | docs/DESIGN_SYSTEM.md §6 | docs/DESIGN_SYSTEM_APP.md §14.102 | docs/MANUAL_PLAN.md §10.85 */
import { Clock } from 'lucide-react';
import type { ScanStamp as Scan } from '@atg/shared';
import { formatDateTime } from '../access/bridgeCopy';
import { remainingPair, useTimeBasis } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { scanLabels } from '../i18n/scanLabels';
import './scanStamp.css';

/** Says, above the part it dates, when a deep scan saw it and how long ago. */
export function ScanStamp({ scan, lang }: { scan: Scan; lang: 'en' | 'fr' }) {
  const now = useGameClock();
  const scale = useTimeBasis();
  const words = scanLabels[lang];
  const age = remainingPair(Math.max(0, now - Date.parse(scan.takenAt)), scale, lang);
  return (
    <div className="scan-stamp" role="note">
      <Clock size={14} aria-hidden />
      <div>
        <strong>
          {words.title}{' '}
          <time dateTime={scan.takenAt}>{formatDateTime(lang, new Date(scan.takenAt), 'UTC')}</time>
        </strong>
        <span>{words.age(age)}</span>
        <span>{scan.from === null ? words.noPicture : scan.from === 1 ? words.all : words.below}</span>
      </div>
    </div>
  );
}
