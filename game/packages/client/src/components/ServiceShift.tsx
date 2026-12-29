/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-43 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/** @spec docs/BACKLOG.md#O5-26 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.153 | docs/MANUAL_PLAN.md §10.132 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§5, 14.51, 14.81 | docs/MANUAL_PLAN.md §§4–6 */
/** @spec docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { crewSliderWords } from '../i18n/crewSlider';
import { EFFICIENCY_MU, SERVICE_EFFECTS, isService } from '@atg/shared';
import { formatPeople } from '../i18n/displayUnits';
import { UsersRound } from 'lucide-react';
import { CrewSlider, shiftBudget } from './CrewSlider';
import { useRefusedKey } from './refusal';
import { textFor } from '../i18n/language';
import { PanelBlock } from './panel/PanelBlock';
import type { HelpTopic } from '../codex/help';
import type { ReactNode } from 'react';

/** How a building without a recipe answers to hands above the recommended staff. */
export function serviceRule(key: string): 'capped' | 'curve' | 'free' {
  const effect = isService(key) ? SERVICE_EFFECTS[key] : null;
  return effect === 'clock' ? 'curve' : effect === 'none' ? 'free' : 'capped';
}

export function ServiceShift({
  current,
  optimal,
  assigned,
  adults,
  value,
  edit,
  commit,
  warning,
  rule = 'capped',
  pooled = false,
  reading,
  help = 'shift',
}: {
  current: number;
  optimal: number;
  assigned: number;
  adults: number;
  value: number;
  edit: (n: number) => void;
  commit: () => void;
  /** The crew is too small for the service. */
  warning?: boolean;
  /** What hands above the recommended staff do: nothing on a service, a slower
   * work on a military line; `free` when the staff changes nothing at all. */
  rule?: 'capped' | 'curve' | 'free';
  /** Some of the crew sleep, or another building shares the service: the idle
   * hands of this one cannot be counted from its own setting. */
  pooled?: boolean;
  /** What the service gives with its crew, above the slider. */
  reading?: ReactNode;
  /** The one `?` of the block: the part that explains this crew the most. */
  help?: HelpTopic;
}) {
  const lang = usePanelLanguage();
  const words = crewSliderWords[lang];
  const { limit, free } = shiftBudget(current, assigned, adults);
  // A service is full from the whole hands of the recommended crew, as the server counts them.
  const fit = rule === 'capped' ? Math.floor(optimal * EFFICIENCY_MU + 1e-9) : Math.round(optimal * EFFICIENCY_MU);
  const nothing = rule === 'free';
  const possible = Number.isSafeInteger(value) && value >= 0 && value <= limit;
  const applyKey = useRefusedKey(!possible, value);
  return (
    <PanelBlock id="shift" icon={UsersRound} open help={help} warn={!!warning || free < 0} figure={formatPeople(lang, current)}>
      {reading}
      <CrewSlider current={current} assigned={assigned} adults={adults} value={value} edit={edit}
        room="shift" fieldClass="production-workforce" best={nothing ? 0 : fit}>
        {nothing ? <p className="crew-slider__note">{words.free}</p>
          : value > fit && <p className="crew-slider__note" data-warn="true">
            {rule === 'curve' ? words.pastLine : pooled ? words.pastService : words.idle(formatPeople(lang, value - fit))}</p>}
      </CrewSlider>
      <button
        ref={applyKey}
        className="ls-button ls-button--block"
        type="button"
        data-use-key
        data-preview={value !== current}
        disabled={!possible || value === current}
        onClick={commit}
      >
        {textFor(lang).planet.apply}
      </button>
    </PanelBlock>
  );
}
