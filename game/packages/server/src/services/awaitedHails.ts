/** @spec docs/BACKLOG.md#O1-119 | docs/DIPLOMACY.md §1 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.207 */
import type { HailKind } from '@atg/shared';
import type { Db } from './diplomacyCore.js';

/** The hails of one sender that still await a reply, in one reading. The rule of
 * one pending hail for a pair and every screen that says so read it here. */
export async function awaitedHails(db: Db, from: string) {
  const { rows } = await db.query<{ to_player: string; target_kind: HailKind }>(
    "SELECT to_player,target_kind FROM pings WHERE from_player=$1 AND status='sent'", [from],
  );
  return {
    /** Any hail to this captain. */
    captain: (id: string) => rows.some(r => r.to_player === id),
    /** The hail of the faction that this captain minted: a player mints one for life. */
    faction: (founder: string) => rows.some(r => r.to_player === founder && r.target_kind === 'faction'),
  };
}
