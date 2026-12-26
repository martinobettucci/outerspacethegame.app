/** @spec docs/BACKLOG.md#O4-15 | docs/DAT.md §14.55 */
/** The lots of a colony. The server only records a building on a lot of the
 * grid. A record that says otherwise stands nowhere and takes no lot. */
export const onLot = (tileIndex: number | null, tiles: number): tileIndex is number =>
  tileIndex !== null && tileIndex >= 0 && tileIndex < tiles;

export const occupiedLots = (buildings: readonly { tileIndex: number | null }[], tiles: number) =>
  new Set(buildings.map((b) => b.tileIndex).filter((i) => onLot(i, tiles)));
