/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
import { formatWatch } from '@atg/shared';
import { useClockSetting, wallDeadline } from '../hooks/devClock';
import { pauseWords } from '../i18n/devClock';

/** A predicted UTC date has a machine-readable value only while it exists. */
export function DueTime({ lang, at, seconds, year = true }: {
  lang: 'en' | 'fr'; at: string | number; seconds: boolean; year?: boolean;
}) {
  useClockSetting();
  const ms = typeof at === 'number' ? at : Date.parse(at);
  if (!Number.isFinite(ms)) return <>{formatWatch(lang, ms, seconds, year)}</>;
  const due = wallDeadline(ms);
  if (due == null) return <>{pauseWords[lang]}</>;
  const value = typeof at === 'string' && due === ms ? at : new Date(due).toISOString();
  return <time dateTime={value}>{formatWatch(lang, due, seconds, year)}</time>;
}
