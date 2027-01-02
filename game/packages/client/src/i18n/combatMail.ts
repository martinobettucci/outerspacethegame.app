/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §7 | docs/DAT.md §§14.33, 14.64 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.83 | docs/MANUAL_PLAN.md §10.33 */
import type { CombatOperation, CombatReport, CombatShip, CombatSilhouette } from '@atg/shared';
import type { Language } from './terms';

/** Read a report in the language of the bridge. The server supplies the French
 * reading, and names only what the game named. A hull keeps its own name. */
export function localReport(report: CombatReport, lang: Language): CombatReport {
  const { french } = report;
  if (lang !== 'fr' || !french) return report;
  const name = (stored: string, ship: boolean) => (!ship && french.names?.[stored]) || stored;
  return {
    ...report, title: french.title, detail: french.detail,
    hits: report.hits.map((hit) => ({
      ...hit,
      source: name(hit.source, hit.replay?.from.kind === 'ship'),
      target: name(hit.target, hit.replay?.to.kind === 'ship'),
    })),
  };
}

/** The alarm and the countdown name a hull of the reader as their roster does. */
export function localOperation(
  operation: CombatOperation, ships: readonly Pick<CombatShip, 'id' | 'name'>[],
): CombatOperation {
  const named = (id: string | undefined, stored: string) => ships.find((ship) => ship.id === id)?.name ?? stored;
  return {
    ...operation,
    actorName: named(operation.actorId, operation.actorName),
    targetName: named(operation.targetId, operation.targetName),
  };
}

/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83. A shot names a hull of the reader as their roster does. */
export function shotName(
  shape: CombatSilhouette | undefined, stored: string, ships: readonly Pick<CombatShip, 'id' | 'name'>[],
): string {
  const own = shape?.kind === 'ship' ? shape.ownId : undefined;
  return (own && ships.find((ship) => ship.id === own)?.name) || stored;
}
