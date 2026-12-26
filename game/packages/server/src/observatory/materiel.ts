/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import type pg from 'pg';
import { GEAR, HULLS, installedUpgradeKeys, PROBE, unitBuildCost } from '@atg/shared';
import { observe } from './journal.js';
import type { ItemClass } from './fieldMeasures.js';
type Row = pg.QueryResultRow;
type Bundle = Record<string, number>;
const itemFamily = (key: string): ItemClass =>
  GEAR[key]?.slot === 'weapon' ? 'armament' : GEAR[key]?.freightOnly ? 'freight' : 'module';

export function article(
  c: pg.PoolClient,
  at: number,
  id: string,
  kind: 'produced' | 'destroyed' | 'dismantled',
  key: string,
  quantity = 1,
  cause = 'fabrication',
) {
  return observe(c, 'gear', kind + ':' + id, at, {
    kind,
    key,
    quantity,
    itemClass: itemFamily(key),
    cause,
    foundry: GEAR[key]?.fabricator === 'weapon_foundry',
  });
}

/** A fitting waiting for assembly already left its store. A fitting
 * awaiting disassembly still appears in the manifest, count it once. */
function attachments(s: Row) {
  return [...(s.accessories ?? []), ...installedUpgradeKeys(s.upgrades)];
}

export async function hullLoss(c: pg.PoolClient, s: Row, at: number, cause: string) {
  const counts = new Map<string, number>();
  const add = (key: string, n = 1) => counts.set(key, (counts.get(key) ?? 0) + n);
  for (const key of [...attachments(s), ...(s.item_cargo ?? [])]) add(key);
  if (s.installing_item && GEAR[s.installing_item]) add(s.installing_item);
  for (const [key, n] of Object.entries(s.crusader_items ?? {})) if (Number(n) > 0) add(key, Number(n));
  for (const [key, n] of counts)
    await article(c, at, 'hull:' + s.id + ':' + key, 'destroyed', key, n, cause);
}

function combine(...bundles: (null | undefined | Readonly<Partial<Bundle>>)[]): Bundle | null {
  const out: Bundle = {};
  for (const bundle of bundles) {
    if (!bundle) return null;
    for (const [key, value] of Object.entries(bundle)) {
      if (value && value > 0) out[key] = (out[key] ?? 0) + value;
    }
  }
  return out;
}

/** One declared replacement basis on both sides. Exclude freight,
 * population, personnel and consumable stores from deployed value. */
function armament(s: Row) {
  const frame = HULLS[(s.hull_category + '_' + s.hull_size) as keyof typeof HULLS];
  const hull =
    s.hull_category === 'probe'
      ? combine(
          PROBE.buildCost,
          s.probe_level >= 2 ? PROBE.l2Surcost : {},
          s.probe_level >= 3 ? PROBE.l3Surcost : {},
        )
      : frame?.buildCost;
  return combine(hull, ...attachments(s).map((key) => GEAR[key]?.fabricationCost));
}

export function openingSalvo(
  c: pg.PoolClient,
  at: number,
  id: string,
  fleet: { row: Row }[],
  screen: { row: Row; protected: boolean }[],
) {
  const defense = screen
    .filter((u) => !u.protected)
    .map((u) => unitBuildCost(u.row.unit_key, u.row.level));
  const attack = fleet.filter((s) => s.row.side === 'attack').map((s) => armament(s.row));
  return observe(c, 'engagement', id, at, { attack, defense });
}
