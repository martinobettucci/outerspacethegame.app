/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { bourseRules as rules, type ResourceId } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { ms } from '../services/exchangeBase.js';
import { enqueue } from '../sim/events.js';
import { readLedger, saveAssets, saveForwardLiens, settlePosting } from './ledger.js';
import { claim } from './storage.js';

type Client = pg.PoolClient;

/** A selected tenor with no open series has no depth or last price.
 * Its first resting signature sets the date for all pairs at this place. */
export async function datedBooks(c: Client, bodies: string[], days: rules.BourseTermDays | undefined, now: number) {
  const dates = new Map<string, number>();
  if (days === undefined) return dates;
  const { rows } = await c.query(
    'SELECT body_id,maturity_at FROM bourse_series WHERE body_id=ANY($1::uuid[]) AND days=$2 AND maturity_at>$3',
    [bodies, days, new Date(now)],
  );
  for (const row of rows) dates.set(row.body_id, ms(row.maturity_at));
  return dates;
}

export async function openSeries(c: Client, body: string, days: rules.BourseTermDays, now: number) {
  const due = new Date(rules.bourseTermEnd(now, days, config.TIME_SCALE));
  const { rowCount } = await c.query(
    'INSERT INTO bourse_maturities(body_id,maturity_at) VALUES($1,$2) ON CONFLICT DO NOTHING', [body, due],
  );
  await c.query(
    'INSERT INTO bourse_series(body_id,days,opened_at,maturity_at) VALUES($1,$2,$3,$4)',
    [body, days, new Date(now), due],
  );
  if (rowCount) await enqueue(c, 'bourse_maturity', due, { bodyId: body, maturityMs: due.getTime() });
}

/** Called under the place lock after all orders expiring at this date
 * have been cancelled. Only dated lots are removed. A new spot trip starts
 * at the maturity even if this catch-up was triggered by a later command. */
export async function matureSeries(c: Client, body: string, due: Date, now: number) {
  const maturity = ms(due);
  const { rows } = await c.query<{ resource: ResourceId }>(
    `SELECT resource FROM bourse_titles WHERE body_id=$1 AND maturity_at=$2
     UNION SELECT resource FROM bourse_forward_liens WHERE body_id=$1 AND maturity_at=$2
     UNION SELECT resource FROM bourse_vault WHERE body_id=$1 AND maturity_at=$2 ORDER BY resource`,
    [body, due],
  );
  for (const { resource } of rows) {
    const spot = await readLedger(c, body, resource);
    const forward = await readLedger(c, body, resource, maturity);
    const posting = rules.matureBourse(spot, forward, now, config.TIME_SCALE);
    // Keep the original UUID of each promoted title for FIFO ties.
    const keys = [body, resource, due];
    await c.query('DELETE FROM bourse_titles WHERE body_id=$1 AND resource=$2 AND maturity_at=$3', keys);
    await c.query('DELETE FROM bourse_forward_liens WHERE body_id=$1 AND resource=$2 AND maturity_at=$3', keys);
    await c.query('DELETE FROM bourse_vault WHERE body_id=$1 AND resource=$2 AND maturity_at=$3', keys);
    await settlePosting(c, spot, posting, now, { effectiveAt: maturity, promoting: true });
  }
  await c.query('DELETE FROM bourse_maturities WHERE body_id=$1 AND maturity_at=$2', [body, due]);
}

/** A nova can destroy a single remote depot or the place itself. Until
 * maturity, each date bears only its own losses and title reservations. */
export async function recoverForwards(c: Client, lost: string, now: number) {
  const { rows } = await c.query(
    `SELECT body_id,resource,maturity_at FROM bourse_forward_liens WHERE body_id=$1 OR depot_body_id=$1
     UNION SELECT body_id,resource,maturity_at FROM bourse_titles WHERE body_id=$1 AND maturity_at IS NOT NULL
     ORDER BY body_id,maturity_at,resource`, [lost],
  );
  for (const row of rows) {
    const before = await readLedger(c, row.body_id, row.resource, ms(row.maturity_at));
    const { ledger, claims, vaulted } = rules.recoverBourseForward(before, lost);
    for (const part of claims) await claim(c, lost, part.playerId, row.resource, part.totalMt, 'bourse_default', now);
    for (const title of vaulted) await claim(c, lost, title.playerId, row.resource, title.amountMt, 'bourse_recovery', now);
    await saveAssets(c, before, ledger, now);
    await saveForwardLiens(c, before, ledger);
  }
  await c.query('DELETE FROM bourse_vault WHERE body_id=$1 AND maturity_at IS NOT NULL AND amount_mt=0', [lost]);
  await c.query('DELETE FROM bourse_maturities WHERE body_id=$1', [lost]);
}
