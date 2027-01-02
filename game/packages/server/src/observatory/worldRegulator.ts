/** @spec docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 | docs/OBSERVATORY.md §2 */
import type pg from 'pg';
import { CELLS_TOLERANCE_PERCENT, DEPOSIT_WINDOW_DAYS, depositShare } from '@atg/shared';
import { config } from '../config.js';
import { observeSupply } from './moneySupply.js';
import { DAY } from './timeline.js';

export interface RegulatorCensus {
  readonly cells: number;
  readonly residents: number;
  readonly complete: boolean;
}

export interface RegulatorReading {
  readonly universe: string;
  /** Instants of the two censuses, in real milliseconds. */
  readonly from: number;
  readonly until: number;
  readonly opening: RegulatorCensus | null;
  readonly closing: RegulatorCensus | null;
  /** A whole window of history exists before the opening census. */
  readonly seasoned: boolean;
  /** The clock of the universe kept one speed since then. */
  readonly steady: boolean;
  readonly sold: readonly { id: string; at: number; deposits: Record<string, number> }[];
}

export interface Regulation {
  readonly percent: number;
  readonly state: 'unknown' | 'no-sale' | 'whole' | 'reduced';
  /** Growth of the cells per resident in percent, when M1 can establish it. */
  readonly growth: number | null;
}

const UNKNOWN: Regulation = Object.freeze({ percent: 100, state: 'unknown', growth: null });

/** Decides from measure M1 alone. A growth that is not established reduces nothing. */
export function regulate(r: RegulatorReading): Regulation {
  if (!r.seasoned || !r.steady) return UNKNOWN;
  const { universe, from, until } = r;
  const supply = observeSupply({
    universe,
    from,
    until,
    opening: r.opening && { universe, at: from, ...r.opening },
    closing: r.closing && { universe, at: until, ...r.closing },
    worlds: r.sold.map((world) => ({ universe, ...world })),
    tolerancePercent: CELLS_TOLERANCE_PERCENT,
  });
  if (!supply.driftPercent.available || !supply.alert.available || !supply.registeredWorlds.available)
    return UNKNOWN;
  const growth = Number(supply.driftPercent.value);
  if (supply.registeredWorlds.value === 0) return { percent: 100, state: 'no-sale', growth };
  if (supply.alert.value !== 'above-tolerance') return { percent: 100, state: 'whole', growth };
  const percent = depositShare(growth);
  return { percent, state: percent < 100 ? 'reduced' : 'whole', growth };
}

/** Reads the regulator at `now`, from the censuses and registrations already in the journal. */
export async function readRegulator(
  c: pg.PoolClient,
  now: number,
  scale = config.TIME_SCALE,
): Promise<Regulation> {
  const window = Math.round((DEPOSIT_WINDOW_DAYS * DAY) / scale);
  const last = async (at: number) => {
    const { rows } = await c.query<{ at: string; evidence: RegulatorCensus }>(
      `SELECT effective_ms AS at,evidence FROM economic_observations
       WHERE stream='census' AND effective_ms<=$1 ORDER BY effective_ms DESC,sequence DESC LIMIT 1`,
      [Math.trunc(at)],
    );
    return rows[0] && { at: Number(rows[0].at), ...rows[0].evidence };
  };
  const closing = await last(now);
  const opening = closing && (await last(closing.at - window));
  const eldest = opening && (await last(opening.at - window));
  if (!closing || !opening || !eldest) return UNKNOWN;
  const {
    rows: [origin],
  } = await c.query<{ universe: string; steady: boolean }>(
    `SELECT universe,NOT EXISTS(SELECT 1 FROM economic_observations
       WHERE stream='census' AND effective_ms BETWEEN $1 AND $2 AND time_scale<>$3) AS steady
     FROM observation_origin WHERE singleton`,
    [eldest.at, closing.at, scale],
  );
  if (!origin) return UNKNOWN;
  const { rows: sold } = await c.query<{ id: string; at: string; deposits: Record<string, number> }>(
    `SELECT source_key AS id,effective_ms AS at,evidence->'deposits' AS deposits FROM economic_observations
     WHERE stream='registration' AND effective_ms>=$1 AND effective_ms<$2 ORDER BY sequence`,
    [opening.at, closing.at],
  );
  return regulate({
    universe: origin.universe,
    from: opening.at,
    until: closing.at,
    opening,
    closing,
    seasoned: true,
    steady: origin.steady,
    sold: sold.map((world) => ({ ...world, at: Number(world.at) })),
  });
}
