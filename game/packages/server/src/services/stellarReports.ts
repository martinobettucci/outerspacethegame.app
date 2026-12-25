/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
import type pg from 'pg';
import { reportCombat } from './combatReports.js';

const heading = 'Starfall';

/** One private report per commander for this event. Do not fetch
 * other owners or encode a position, population or asset name. */
export class DamageList {
  private lost = new Map<string, { ships: number; worlds: number }>();
  constructor(private readonly star: string) {}
  add(player: string | null, kind: 'ships' | 'worlds', count = 1) {
    if (!player || !count) return;
    const losses = this.lost.get(player) ?? { ships: 0, worlds: 0 };
    losses[kind] += count;
    this.lost.set(player, losses);
  }
  async issue(c: pg.PoolClient, when: number) {
    for (const [owner, { ships, worlds }] of this.lost) {
      const summary = [
        ships ? ships + ' ship' + (ships === 1 ? '' : 's') : null,
        worlds ? worlds + ' world' + (worlds === 1 ? '' : 's') : null,
      ]
        .filter(Boolean)
        .join(' and ');
      await reportCombat(c, [owner], {
        incident: this.star,
        when,
        kind: 'hazard',
        title: heading,
        detail:
          summary +
          ' lost to a supernova. Your personal ship is protected. Check outstanding claims in the Exchange.',
      });
    }
  }
}

/** Existing report IDs suffice to confirm an event. A private list
 * has no ability to disclose an unseen location or another crew. */
export async function starfallReports(db: pg.Pool | pg.PoolClient, player: string) {
  const { rows } = await db.query<{ incident_id: string }>(
    `SELECT incident_id FROM combat_reports
  WHERE player_id=$1 AND kind='hazard' AND title=$2
  ORDER BY event_at DESC,id DESC LIMIT 12`,
    [player, heading],
  );
  return rows.map((r) => r.incident_id);
}
