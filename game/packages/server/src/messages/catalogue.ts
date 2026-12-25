/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { settlements } from './settlements.js';
import { remoteExchange } from './remoteExchange.js';
import { deposits } from './deposits.js';
import { details } from './details.js';
import { combat } from './combat.js';
import { diplomacy } from './diplomacy.js';
import { gear } from './gear.js';
import { storage } from './storage.js';
import { trade } from './trade.js';
import { navigation } from './navigation.js';
import { ships } from './ships.js';
import { freight } from './freight.js';
export { type Description } from './facts.js';

/** Stable names used at the decision site. English stays the default public wording. */
export const notices = {
  ...settlements,
  ...remoteExchange,
  ...deposits,
  ...details,
  ...combat,
  ...diplomacy,
  ...gear,
  ...storage,
  ...trade,
  ...navigation,
  ...ships,
  ...freight,
} as const;
