/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
import { DoorOpen, LogOut } from 'lucide-react';
import { HelpMark } from '../codex/help';
import { interiorLabels } from '../i18n/interiorLabels';
import { useLanguage } from '../i18n/session';
import type { PanelInterior } from './useInterior';

/** The way in and out, at the top of the building panel. */
export function RoomKey({ interior }: { interior?: PanelInterior }) {
  const t = interiorLabels[useLanguage()];
  if (!interior) return null;
  const { inside, enter, leave } = interior;
  const Icon = inside ? LogOut : DoorOpen;
  return (
    <div className="ls-help-row">
      <button type="button" data-room-key className="ls-button ls-button--block" onClick={inside ? leave : enter}>
        <Icon size={16} aria-hidden /> {inside ? t.leave : t.enter}
      </button>
      <HelpMark topic="interior" />
    </div>
  );
}
