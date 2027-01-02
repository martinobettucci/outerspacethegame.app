/** @spec docs/BACKLOG.md#O4-25 | docs/DESIGN_GUIDE.md §10.1.1 | docs/COMBAT.md §30 | docs/DAT.md §14.151 */
/**
 * The store of the world behind its garrison: read, charged and shown. The
 * rule of a shot is in `@atg/shared`; nothing here repeats it.
 */
import {
  AMMO_GOODS, ammunition, term,
  type AmmoStock, type CombatHit, type GarrisonFire, type GroundAmmo, type ResourceId, type ShotBill,
  type ShotReceipt, type UnitKey,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { evalLazy } from '../sim/lazy.js';
import { combatMs, gameHoursMs, type CombatReader } from './combatRules.js';
import { recomputePlanetRates } from '../sim/rebase.js';

export interface AmmoStore {
  stock: AmmoStock;
  /** The latest write of one of these goods. A shot is never charged before it. */
  writtenMs: number;
}

/** The goods of a shot with their flow at `atMs`, or as a later write left
 * them. A shot locks the lines after the world, the hulls and the units. */
export async function ammoStore(c: CombatReader, bodyId: string, atMs: number, lock = false): Promise<AmmoStore> {
  const { rows } = await c.query(
    `SELECT resource,amount_t,rate_t_per_day,as_of FROM planet_stock
       WHERE body_id=$1 AND resource=ANY($2::text[]) ORDER BY resource${lock ? ' FOR UPDATE' : ''}`,
    [bodyId, [...AMMO_GOODS]],
  );
  const stock: AmmoStock = {};
  let writtenMs = atMs;
  for (const r of rows) {
    const asOfMs = combatMs(r.as_of);
    stock[r.resource as keyof AmmoStock] = evalLazy(
      { amount: r.amount_t, ratePerDay: r.rate_t_per_day, asOfMs }, atMs, config.TIME_SCALE, { min: 0 });
    writtenMs = Math.max(writtenMs, asOfMs);
  }
  return { stock, writtenMs };
}

/** Takes one shot out of the store and computes the rates of the world again,
 * as the daily service of a unit does. The lines are already locked. */
export async function chargeShot(c: pg.PoolClient, bodyId: string, bill: ShotBill, atMs: number) {
  const store = await ammoStore(c, bodyId, atMs, true);
  const writtenMs = Math.max(atMs, store.writtenMs);
  for (const [resource, tons] of Object.entries(bill)) {
    await c.query(
      'UPDATE planet_stock SET amount_t=$3,as_of=greatest(as_of,$4) WHERE body_id=$1 AND resource=$2',
      [bodyId, resource, Math.max(0, store.stock[resource as keyof AmmoStock]! - tons!), new Date(writtenMs)],
    );
  }
  await recomputePlanetRates(c, bodyId, writtenMs);
}

/** What one reader learns of a unit. Only the owner of the world learns a
 * figure of his stock; a guest learns the share and what is lacking. */
export function ammoView(stock: AmmoStock, key: UnitKey, level: number, ownWorld: boolean): GroundAmmo {
  const { power, missing, shots, atPower } = ammunition(stock, key, level);
  if (ownWorld) return { power, missing, shots, atPower };
  return { power, missing: missing && { resource: missing.resource, power: missing.power } };
}

/** Tonnes in a report, to the kilogram. */
const tonnes = (value: number) => String(Math.round(value * 1000) / 1000);

export interface DryBattery { id: string; owner: string; key: UnitKey; level: number }

/** The sentences that a report adds for one reader. `combatMail` reads them. */
export function dryNote(dry: readonly DryBattery[]): string | undefined {
  if (!dry.length) return undefined;
  return `No ore left for: ${dry.map((d) => `${term('en', d.key)} L${d.level}`).join(', ')}.`;
}

export function spentNote(receipts: readonly ShotReceipt[]): string | undefined {
  const total = new Map<string, number>();
  for (const { spent } of receipts) {
    for (const [resource, tons] of Object.entries(spent)) total.set(resource, (total.get(resource) ?? 0) + tons!);
  }
  if (!total.size) return undefined;
  const parts = AMMO_GOODS.flatMap((good) => total.has(good)
    ? [`${tonnes(total.get(good)!)} T ${term('en', good)}`] : []);
  return `Garrison fire spent ${parts.join(', ')}.`;
}

export function withNotes(detail: string, ...notes: (string | undefined)[]) {
  const added = notes.filter(Boolean);
  return added.length ? [detail.endsWith('.') ? detail : detail + '.', ...added].join(' ') : detail;
}

/** Receipts that each reader holds for one engagement or descent. Only the
 * owner of the world and the owner of a unit ever hold one. */
export async function heldReceipts(
  c: CombatReader, players: readonly string[], incident: string, sinceMs: number,
): Promise<Map<string, ShotReceipt[]>> {
  const { rows } = await c.query<{ player_id: string; hits: CombatHit[] }>(
    `SELECT player_id,hits FROM combat_reports
       WHERE player_id=ANY($1::uuid[]) AND event_at>=$2 AND incident_id=$3 ORDER BY event_at,id`,
    [players, new Date(sinceMs), incident],
  );
  const held = new Map<string, ShotReceipt[]>();
  for (const row of rows) {
    const list = held.get(row.player_id) ?? [];
    list.push(...row.hits.flatMap((hit) => hit.ammo ? [hit.ammo] : []));
    held.set(row.player_id, list);
  }
  return held;
}

/** What the fire of the garrison of one world took over the last game day,
 * from the receipts of its owner. */
export async function firedToday(
  c: CombatReader, owner: string, bodyId: string, nowMs: number,
): Promise<Partial<Record<ResourceId, GarrisonFire>>> {
  const { rows } = await c.query<{ hits: CombatHit[] }>(
    'SELECT hits FROM combat_reports WHERE player_id=$1 AND event_at>$2 AND event_at<=$3',
    [owner, new Date(nowMs - gameHoursMs(24)), new Date(nowMs)],
  );
  const fired: Partial<Record<ResourceId, GarrisonFire>> = {};
  for (const { ammo } of rows.flatMap((row) => row.hits)) {
    if (ammo?.world !== bodyId) continue;
    for (const [resource, tons] of Object.entries(ammo.spent)) {
      const sum = fired[resource as ResourceId] ??= { tonnes: 0, shots: 0 };
      // To the kilogram: a sum of tenths is not exact in binary.
      sum.tonnes = Math.round((sum.tonnes + tons!) * 1000) / 1000;
      sum.shots += 1;
    }
  }
  return fired;
}
