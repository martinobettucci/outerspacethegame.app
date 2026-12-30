/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
import type { ResourceId } from '@atg/shared';
import { statsLabels } from '../i18n/statsLabels';
import { resourceName, type Language } from '../i18n/terms';
import { ResourceIcon } from './InventoryVisuals';
import './shortages.css';

export interface CauseProps {
  resource: ResourceId;
  lang: Language;
  /** Null if the ingredient is already missing. */
  interval: string | null;
  deadline?: string;
  /** The dated ingredient or its complete explanation already has a row. */
  dated?: boolean;
  compact?: boolean;
}

/** One destination, also when the first cause is shared by two supplies.
 * Keep the full accessible name on the second, icon-only key. */
export function SupplyCauseKey({ resource, lang, interval, deadline, dated, compact, inspect }:
  CauseProps & { inspect: (good: ResourceId) => void }) {
  const words = statsLabels[lang], name = resourceName(lang, resource);
  const label = dated ? words.needs(name) : interval ? words.first(name, interval) : words.missing(name);
  return (
    <button type="button" className="supply-cause" data-cause={resource} aria-haspopup="dialog"
      aria-label={label + ' · ' + words.inspect} title={[label, deadline].filter(Boolean).join(' · ')}
      onClick={() => inspect(resource)}>
      <ResourceIcon resource={resource} size={22} decorative />
      {!compact && <span>{label}</span>}
    </button>
  );
}
