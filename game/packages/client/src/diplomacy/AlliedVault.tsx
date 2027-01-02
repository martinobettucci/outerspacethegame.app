/** @spec docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6 | docs/VEHICLE_FREIGHT.md | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §14.104/§14.108 | docs/MANUAL_PLAN.md §10.87/§10.92 */
import { Warehouse } from 'lucide-react';
import type { HullSize, PortBrief } from '@atg/shared';
import { berthLabels } from '../i18n/berthLabels';
import { useLanguage } from '../i18n/session';
import { useFeed } from './orders.js';
import '../components/foundingSupplies.css';

/** A guest sees this only where the host lets allies park. The room and
 * the place are chosen by the server when the order arrives. */
type Offer = { size: HullSize; withoutPort?: boolean; store: () => void };

export function VaultOffer({ brief, size, withoutPort, store }: Offer & { brief: PortBrief | undefined }) {
  const words = berthLabels[useLanguage()];
  if (!brief?.guestPlaces) return null;
  const free = !withoutPort && brief.guestPlaces[size];
  return (
    <div className="allied-vault">
      <button type="button" className="ls-button ls-button--block" disabled={!free} aria-describedby="allied-vault-note" onClick={store}>
        <Warehouse size={14} aria-hidden /> {words.storeAllied}
      </button>
      <small id="allied-vault-note">{withoutPort ? words.storeNeedsPort : free ? words.alliedPlace : words.alliedFull}</small>
    </div>
  );
}

export function AlliedVault({ bodyId, ...offer }: Offer & { bodyId: string }) {
  const { data } = useFeed<PortBrief>('/diplomacy/brief/' + bodyId, 5_000);
  return <VaultOffer brief={data ?? undefined} {...offer} />;
}
