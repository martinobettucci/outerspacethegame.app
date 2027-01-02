/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { notices } from '../messages/catalogue.js';
import { type Reader, unavailable } from '../services/exchangeBase.js';

export type MobileKind = 'ship' | 'unit' | 'npc';
export function mobileKind(kind: string): kind is MobileKind {
  return kind === 'ship' || kind === 'unit' || kind === 'npc';
}

/** Check AFTER locking the underlying subject. A competing reservation may
 * have become visible since a statement that waited on its row lock. */
export async function assertMovable(c: Reader, kind: MobileKind, id: string) {
  const { rowCount } = await c.query(
    "SELECT 1 FROM custody_receipts WHERE kind=$1 AND subject_id=$2 AND phase IN ('packing','sealed')",
    [kind, id],
  );
  if (rowCount) unavailable(notices.reserveUnderSealCheckCustody);
}

export async function assertUnreservedStore(c: Reader, building: string) {
  const { rowCount } = await c.query(
    `
 SELECT 1 FROM custody_receipts r WHERE r.phase IN ('packing','sealed') AND (
   (r.kind='ship' AND EXISTS (SELECT 1 FROM ships s WHERE s.id=r.subject_id AND s.warehouse_id=$1)) OR
   (r.kind='unit' AND EXISTS (SELECT 1 FROM ground_units g WHERE g.id=r.subject_id AND g.warehouse_id=$1)) OR
   (r.kind IN ('article','card') AND EXISTS (SELECT 1 FROM planet_items p WHERE p.id=r.subject_id AND p.warehouse_id=$1))
 ) LIMIT 1`,
    [building],
  );
  if (rowCount) unavailable(notices.releaseSealedReservesChangingWarehouse);
}

/** Used after all selected rows were locked. Public and private trade
 * have the same prohibition, even for an unpublished manual sale. */
export async function activeSubjects(c: Reader, ids: string[], kind?: MobileKind) {
  if (!ids.length) return new Set<string>();
  const { rows } = await c.query<{ subject_id: string; kind: MobileKind }>(
    `
 SELECT kind,subject_id FROM custody_receipts WHERE subject_id=ANY($1::uuid[])
   AND ($2::text IS NULL OR kind=$2) AND phase IN ('packing','sealed')`,
    [ids, kind ?? null],
  );
  return new Set(rows.map((r) => r.kind + ':' + r.subject_id));
}
