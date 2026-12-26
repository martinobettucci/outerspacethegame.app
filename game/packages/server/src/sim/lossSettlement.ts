/** @spec docs/BACKLOG.md#O6-73 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** A deposit of debris settles every stopped hull of its cell, and a lost hull
 * recalculates the world below it. A group of losses owes each of them once,
 * after its last loss. Outside a group both happen at once. */
import type pg from 'pg';
import { junkCellOf } from '@atg/shared';
import { recomputePlanetRates } from './rebase.js';
import { refreshCell } from './stoppedHazards.js';

/** What a group still owes, all of it at the same instant. */
interface Owed {
  at: number;
  cells: Map<string, { x: number; y: number }>;
  worlds: Set<string>;
}
const groups = new WeakMap<pg.PoolClient, Owed>();

async function settle(c: pg.PoolClient, owed: Owed) {
  const at = owed.at;
  const cells = [...owed.cells.values()], worlds = [...owed.worlds];
  owed.cells.clear();
  owed.worlds.clear();
  for (const { x, y } of cells) await refreshCell(c, x, y, at);
  for (const id of worlds) await recomputePlanetRates(c, id, at);
}

/** Runs the losses of one transaction as a group. A group inside a group joins it. */
export async function groupedLosses<T>(c: pg.PoolClient, losses: () => Promise<T>): Promise<T> {
  if (groups.has(c)) return losses();
  const owed: Owed = { at: 0, cells: new Map(), worlds: new Set() };
  groups.set(c, owed);
  try {
    const result = await losses();
    groups.delete(c);
    await settle(c, owed);
    return result;
  } finally {
    // A failed transaction returns its client to the pool: nothing stays on it.
    groups.delete(c);
  }
}

/** Call before a field is written. What an earlier instant owes is settled now,
 * while the field still stands as it did then. */
export async function beforeDeposit(c: pg.PoolClient, nowMs: number) {
  const owed = groups.get(c);
  if (!owed) return;
  if (owed.at !== nowMs) await settle(c, owed);
  owed.at = nowMs;
}

/** The stopped hulls of the cell of (x, y), after its field changed. */
export async function settleCell(c: pg.PoolClient, x: number, y: number, nowMs: number) {
  await beforeDeposit(c, nowMs);
  const owed = groups.get(c);
  if (!owed) return refreshCell(c, x, y, nowMs);
  owed.cells.set(`${junkCellOf(x)},${junkCellOf(y)}`, { x, y });
}

/** The accounts of a world, after it lost a hull or a building. */
export async function settleWorld(c: pg.PoolClient, bodyId: string, nowMs: number) {
  await beforeDeposit(c, nowMs);
  const owed = groups.get(c);
  if (!owed) return void await recomputePlanetRates(c, bodyId, nowMs);
  owed.worlds.add(bodyId);
}

/** A world about to disappear is settled while it still stands. */
export async function settleWorldNow(c: pg.PoolClient, bodyId: string) {
  const owed = groups.get(c);
  if (owed?.worlds.delete(bodyId)) await recomputePlanetRates(c, bodyId, owed.at);
}
