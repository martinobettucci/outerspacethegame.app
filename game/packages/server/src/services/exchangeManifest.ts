/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §4.1/§6 | docs/SCHEMA.md §071_exchange_manifest | docs/MASTER_PLAN.md §W6 | docs/DESIGN_GUIDE.md §6/§11 */
/** All helpers act on a locked ship row. Item keys and quantities remain
 * authoritative. Sidecars preserve provenance without making a ship's
 * private inventory identifiers part of its public trade projection. */
type Row = Record<string, unknown>;
type ItemId = string | null;
type QueueMap = Record<string, ItemId[]>;

function align(count: number, stored: unknown): ItemId[] {
  return Array.from({ length: count }, (_, i) =>
    Array.isArray(stored) && typeof stored[i] === 'string' ? stored[i] : null);
}

/** Access by original cargo index, including when consuming a colonizer. */
export function cargoItemIds(ship: Row): ItemId[] {
  return align(Array.isArray(ship.item_cargo) ? ship.item_cargo.length : 0, ship.item_cargo_ids);
}

/** Fabrication increases a Crusader count without an inventory ID. Fill any
 * gap at the tail with null before appending or taking a physical copy. */
function storeQueue(host: Row, key: string) {
  const count = Number((host.crusader_items as Record<string, number> | undefined)?.[key] ?? 0);
  const stores = { ...(host.crusader_item_ids as QueueMap | undefined) };
  return { stores, queue: align(count, stores[key]) };
}

export function takeStoredItem(host: Row, key: string) {
  const { stores, queue } = storeQueue(host, key);
  const itemId = queue.shift() ?? null;
  if (queue.some(Boolean)) stores[key] = queue;
  else delete stores[key];
  return { stores, itemId };
}

export function addStoredItem(host: Row, key: string, itemId: ItemId) {
  const { stores, queue } = storeQueue(host, key);
  queue.push(itemId);
  if (queue.some(Boolean)) stores[key] = queue;
  else delete stores[key];
  return stores;
}

/** One copy of each removable fitting can be mounted on a hull.
 * The same identifier follows accessories and hold extensions back to storage. */
export function mountAccessory(ship: Row, key: string, itemId: ItemId) {
  const accessories = { ...(ship.accessory_ids as Record<string, string> | undefined) };
  if (itemId) accessories[key] = itemId;
  else delete accessories[key];
  return accessories;
}
