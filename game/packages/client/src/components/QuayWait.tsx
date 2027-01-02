/** @spec docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
/** The crew of the port still prepares the quay. Gone once it is open. */
import { useGameClock } from '../hooks/useGameClock';
import { colonyLabels } from '../i18n/colonyLabels';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { OperationTimer } from './OperationTimer';

export function QuayWait({ at }: { at?: string }) {
  const lang = usePanelLanguage();
  const now = useGameClock();
  if (!at || Date.parse(at) <= now) return null;
  return <OperationTimer className="quay-wait" compact completesAt={at} label={colonyLabels[lang].quayPreparing} />;
}
