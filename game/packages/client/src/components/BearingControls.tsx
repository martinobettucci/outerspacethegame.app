/** @spec docs/BACKLOG.md#O1-47 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81 | docs/DAT.md §14.61 | docs/MANUAL_PLAN.md §10.62 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { bridgeLabels } from '../i18n/bridgeLabels';
import { ChevronUp, ChevronDown, RotateCcw, RotateCw, Focus } from 'lucide-react';

export function BearingControls({ turn, name }: { turn: (key: string) => void; name: string }) {
  const lang = usePanelLanguage(),
    fr = lang === 'fr';
  const legends = bridgeLabels[lang];
  return (
    <div
      className="bearing-controls"
      role="group"
      aria-label={
        fr
          ? name === 'Galaxy'
            ? 'Caméra de la galaxie'
            : 'Caméra de surface'
          : name + ` ${legends.camera}`
      }
    >
      {(
        [
          ['q', fr ? 'Tourner à gauche' : 'Rotate left', 'Q', RotateCcw],
          ['PageUp', fr ? 'Incliner vers le haut' : 'Tilt up', fr ? 'Page préc.' : 'Page Up', ChevronUp],
          ['Home', fr ? 'Réinitialiser la vue' : 'Reset view', fr ? 'Début' : 'Home', Focus],
          [
            'PageDown',
            fr ? 'Incliner vers le bas' : 'Tilt down',
            fr ? 'Page suiv.' : 'Page Down',
            ChevronDown,
          ],
          ['e', fr ? 'Tourner à droite' : 'Rotate right', 'E', RotateCw],
        ] as const
      ).map(([key, label, shortcut, Icon]) => (
        <button
          key={key}
          type="button"
          onClick={() => turn(key)}
          aria-label={label}
          title={label + ' · ' + shortcut}
        >
          <Icon size={18} aria-hidden />
        </button>
      ))}
    </div>
  );
}
