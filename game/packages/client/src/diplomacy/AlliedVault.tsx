/** @spec docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6 | docs/VEHICLE_FREIGHT.md | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
import { Warehouse } from 'lucide-react';
import type { HullSize, PortBrief } from '@atg/shared';
import { berthLabels } from '../i18n/berthLabels';
import { useLanguage } from '../i18n/session';
import { useFeed } from './orders.js';
import '../components/foundingSupplies.css';

/** A guest sees this only where the host lets allies park. The room and
 * the place are chosen by the server when the order arrives. */
export function VaultOffer({ brief, size, store }: { brief: PortBrief | undefined; size: HullSize; store: () => void }) {
  const words = berthLabels[useLanguage()];
  if (!brief?.guestPlaces) return null;
  const free = brief.guestPlaces[size];
  return (
    <div className="allied-vault">
      <button type="button" className="ls-button ls-button--block" disabled={!free} aria-describedby="allied-vault-note" onClick={store}>
        <Warehouse size={14} aria-hidden /> {words.storeAllied}
      </button>
      <small id="allied-vault-note">{free ? words.alliedPlace : words.alliedFull}</small>
    </div>
  );
}

export function AlliedVault({ bodyId, size, store }: { bodyId: string; size: HullSize; store: () => void }) {
  const { data } = useFeed<PortBrief>('/diplomacy/brief/' + bodyId, 5_000);
  return <VaultOffer brief={data ?? undefined} size={size} store={store} />;
}
