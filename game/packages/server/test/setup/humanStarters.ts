/** @spec docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | docs/DESIGN_GUIDE.md §3.2-v2 l | CLAUDE.md §15 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 */
import { vi } from 'vitest';

/** A starting world draws its peoples from its seed, and most suites measure
 * the rations and births of a world of humans. They start on one, as they
 * already fix the people of a pilot. A suite about the draw itself sets
 * `globalThis.mixedStarters` before it registers a player. */
vi.mock('@atg/shared', async (original) => {
  const shared = await original<typeof import('@atg/shared')>();
  return { ...shared, starterResidents: (...input: Parameters<typeof shared.starterResidents>) =>
    ((globalThis as { mixedStarters?: boolean }).mixedStarters
      ? shared.starterResidents(...input) : shared.residentsOf(input[0], null)) };
});
