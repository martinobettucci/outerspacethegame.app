/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 */
/** @spec docs/BACKLOG.md#O5-20 | docs/OPTIONAL_SERVICES.md §5.5 | docs/OVERHAUL.md §O6.1 | docs/DAT.md §14.108 */
/**
 * One ordinary history whose fuel cells outgrow its people while a world is
 * sold. A visitor meets a reduced quote. The sale leaves the window ten game
 * days after the end of the history, and the worlds on offer are whole again.
 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { DEPOSIT_WINDOW_DAYS, reviewedDocket } from '@atg/shared';
import { config } from '../config.js';
import { readRegulator } from '../observatory/worldRegulator.js';
import { requestCharter, resolveCharter } from '../services/charters.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { beginLocalCareer, careers, Settlement } from './proofIndustry.js';

const HISTORY_DAYS = 175;
/** The sale stays this long in the window after the last day of the history. */
const SALE_DAYS_LEFT = 10;
const CELLS_BEFORE = 100;
const CELLS_AFTER = 180;

const days = (n: number) => gameDaysToRealMs(n, config.TIME_SCALE);

export async function seedRegulator(pool: pg.Pool): Promise<void> {
  const end = Date.now();
  // The founding world of this player has the deposits that the first industry needs.
  const host = await beginLocalCareer(pool, careers.diplomacy, end, HISTORY_DAYS);
  const work = new Settlement(pool, host, 'diplomacy', end, 'regulator');
  const hold = async (until: number) => {
    while (host.nowMs < until) {
      await work.run(await work.world, {}, 1);
      await work.pass(Math.min(days(5), until - host.nowMs));
    }
  };
  const sale = Math.trunc(end - days(DEPOSIT_WINDOW_DAYS - SALE_DAYS_LEFT));

  await work.start();
  await work.produce({ fuel_cells: CELLS_BEFORE });
  await work.mark('first stock of cells');
  await hold(sale);
  const { docket } = await requestCharter(
    pool,
    host.playerId,
    { worlds: 1, minimumGrade: null, requestId: randomUUID() },
    sale,
  );
  await resolveCharter(pool, host.playerId, reviewedDocket(docket), 'confirm', sale);
  await work.produce({ fuel_cells: CELLS_AFTER });
  await work.mark('second stock of cells');
  host.arrived?.();
  await hold(end);

  const client = await pool.connect();
  try {
    const reading = await readRegulator(client, end);
    console.info(JSON.stringify({ career: 'regulator', reading }));
    if (reading.state !== 'reduced' || reading.percent >= 100)
      throw new Error('This history does not reach the reduction that it must show.');
  } finally {
    client.release();
  }
}
