/** @spec docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
import type { GalaxyBody } from '../api';

/** One extra chart interval accommodates a loss between the two
 * snapshot reads. An unrelated loss of visibility cannot ignite a star.
 * A new chart instance learns existing receipts without replay. */
export function createStarfallWatch() {
  let previous: Map<string, GalaxyBody> | null = null;
  let missing = new Map<string, GalaxyBody>();
  const consumed = new Set<string>();
  return (bodies: readonly GalaxyBody[], heard: readonly string[]) => {
    const stars = new Map(bodies.filter((b) => b.bodyType === 'star').map((b) => [b.id, b]));
    const seen = new Set(heard);
    const result: GalaxyBody[] = [];
    if (previous) {
      for (const id of seen) {
        if (consumed.has(id) || stars.has(id)) continue;
        const contact = previous.get(id) ?? missing.get(id);
        if (contact) result.push(contact);
      }
      missing = new Map([...previous].filter(([id]) => !stars.has(id)));
    }
    // A delayed chart cannot resurrect a confirmed loss. If the star is
    // still visible the receipt can precede its disappearance by one read.
    for (const id of seen) if (!stars.has(id)) consumed.add(id);
    previous = stars;
    return result;
  };
}
