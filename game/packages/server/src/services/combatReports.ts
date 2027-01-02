/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 | docs/DAT.md §14.151 */
/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §7 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §3–§7 | docs/DESIGN_GUIDE.md §9/§10 | docs/MANUAL_PLAN.md §6 */
import type pg from 'pg';
import type { CombatHit, CombatReport, CombatSilhouette, HitPair, ReportKind } from '@atg/shared';
import { radarMail } from '../messages/radarMail.js';
import { frenchLineMail } from '../messages/lineMail.js';
import { frenchReport } from '../messages/combatMail.js';
import { type CombatReader, combatMs } from './combatRules.js';

export interface Incident {
  incident: string;
  when: number;
  kind: ReportKind;
  title: string;
  detail: string;
  round?: number;
  hits?: CombatHit[];
}

export interface SalvoSubject {
  owner: string;
  shape: CombatSilhouette;
  floating?: CombatHit['floating'];
  name: string;
}

/** Project before saving. A garrison owner sees the local model. An
 * attacker hitting a concealed screen does not learn unit levels, and a
 * blind strike does not act as a free, permanent strategic scan. */
export function projectSalvo(
  observer: string, host: string | undefined, subjects: ReadonlyMap<string, SalvoSubject>,
  hits: CombatHit[], pairs: HitPair[], lost: ReadonlySet<string>,
) {
  // A fan may hit several opponents. The return shot belongs to a pair,
  // not to the last victim of the emitting battery.
  const index = new Map(pairs.map((pair,n) => [pair.sourceId+'/'+pair.targetId,n]));
  const project = (id: string): { name: string; shape: CombatSilhouette } => {
    const subject = subjects.get(id)!;
    if (subject.shape.kind === 'ship' || subject.shape.kind === 'unit') {
      if (subject.owner === observer) return { name: subject.name, shape: { ...subject.shape, ownId: id } };
      if (subject.shape.kind === 'unit' && host !== observer) {
        return { name: 'Defense screen', shape: { kind: 'screen' } };
      }
    } else if (host !== observer) {
      return { name: 'Surface structure', shape: { kind: 'structure' } };
    }
    return { name: subject.name, shape: subject.shape };
  };
  const reported = new Set<string>();
  const visible = hits.map((hit,n): CombatHit => {
    const { sourceId, targetId } = pairs[n]!;
    const source = project(sourceId);
    const target = project(targetId);
    const counter = index.get(targetId+'/'+sourceId);
    const returnDamage = counter !== undefined && pairs[counter]?.targetId === sourceId ? hits[counter]!.damage : 0;
    // Several hits may name the same wreck. A second reader gets a fresh projection.
    const floating = lost.has(targetId) && target.shape.kind === 'ship' && !reported.has(targetId)
      ? subjects.get(targetId)?.floating : undefined;
    if (floating) reported.add(targetId);
    // What a shot spent is told to the owner of the world and of the gun.
    const paid = hit.ammo && (observer === host || observer === subjects.get(sourceId)!.owner);
    return {
      source: source.name, target: target.name, damage: hit.damage,
      ...(paid && { ammo: hit.ammo }),
      ...(floating && Object.keys(floating).length > 0 && { floating }),
      replay: {
        from: source.shape, to: target.shape, returnDamage,
        sourceLost: lost.has(sourceId), targetLost: lost.has(targetId),
      },
    };
  });
  return { hits: visible, losses: [...lost].map((id) => project(id).name) };
}

/** Take a copy before destroying transient engagement state. An owner's
 * mailbox survives the loss of their last ship or settlement. */
export async function reportCombat(
  c: pg.PoolClient, players: Iterable<string | null | undefined>, event: Incident,
) {
  const ids = [...new Set([...players].filter((id): id is string => !!id))];
  if (!ids.length) return;
  await c.query(
    `INSERT INTO combat_reports(player_id,incident_id,event_at,kind,title,detail,round_no,hits)
     SELECT recipient, $2, $3, $4, $5, $6, $7, $8::jsonb
       FROM unnest($1::uuid[]) AS recipient`,
    [ids, event.incident, new Date(event.when), event.kind, event.title, event.detail,
      event.round ?? null, JSON.stringify(event.hits ?? [])],
  );
}

export async function combatReports(
  c: CombatReader, playerId: string, before?: string,
): Promise<CombatReport[]> {
  const { rows } = await c.query(
    `SELECT id,incident_id,event_at,kind,title,detail,round_no,hits,radar FROM combat_reports
      WHERE player_id=$1
        AND ($2::bigint IS NULL OR (event_at,id) <
          (SELECT event_at,id FROM combat_reports WHERE player_id=$1 AND id=$2))
      ORDER BY event_at DESC,id DESC LIMIT 40`,
    [playerId, before ?? null],
  );
  return rows.map(viewReport);
}

export function viewReport(row: pg.QueryResultRow): CombatReport {
  const french = row.radar ? radarMail(row.radar, 'fr') : frenchReport({ title: row.title, detail: row.detail, hits: row.hits });
  return {
    ...(row.kind === 'world' && frenchLineMail(row.title, row.detail) && { stopShipId: row.incident_id }),
    ...(row.radar && { radar: row.radar }),
    id: String(row.id), incident: row.incident_id, eventAt: row.radar?.crossing ?? combatMs(row.event_at),
    kind: row.kind, title: row.title, detail: row.detail, round: row.round_no, hits: row.hits,
    ...(french && { french }),
  };
}

/** Small wall-time display window only. Simulation clocks use the
 * deployment scale, while a viewer can replay an older salvo in Reports. */
export async function recentSalvo(
  c: CombatReader, playerId: string, nowMs: number,
): Promise<CombatReport | undefined> {
  const { rows } = await c.query(
    `SELECT id,incident_id,event_at,kind,title,detail,round_no,hits FROM combat_reports
       WHERE player_id=$1 AND event_at BETWEEN $2 AND $3 AND kind IN ('round','lost')
       ORDER BY event_at DESC,id DESC LIMIT 1`,
    [playerId, new Date(nowMs - 7_000), new Date(nowMs)],
  );
  return rows[0] ? viewReport(rows[0]) : undefined;
}
