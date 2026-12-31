/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
import { Check } from 'lucide-react';
import { ALL_RESOURCE_IDS, resourceName, type ResourceBundle, type ResourceId } from '@atg/shared';
import { useLanguage } from '../i18n/session';
import { cargoWords } from '../i18n/debrisLabels';
import { cargoMass } from './freight';
import { ResourceIcon } from './InventoryVisuals';

/** The report and field are readings. Only the ship offers an order. */
export function FloatingGoods({ goods, lost, selected, choose, disabled }: {
  goods: ResourceBundle;
  lost?: string;
  selected?: ResourceId;
  choose?: (resource: ResourceId) => void;
  disabled?: boolean;
}) {
  const lang = useLanguage();
  const words = cargoWords[lang];
  const piles = ALL_RESOURCE_IDS.filter(key => (goods[key] ?? 0) > 0);
  if (!piles.length) return null;
  return <div className="drift-goods">
    <strong>{lost ? words.report(lost) : words.closed}</strong>
    <div className="drift-piles">
      {piles.map(key => {
        const content = <>
          <ResourceIcon resource={key} size={32} decorative />
          <span>{resourceName(lang, key)}<b>{cargoMass(goods[key]!, lang)} T</b></span>
        </>;
        return choose ? (
          <button type="button" className="chart-key drift-pile" key={key} disabled={disabled}
            aria-pressed={selected === key} onClick={() => choose(key)}>
            {content}
            {selected === key && <Check size={16} aria-hidden />}
          </button>
        ) : <div className="drift-pile" key={key}>{content}</div>;
      })}
    </div>
  </div>;
}
