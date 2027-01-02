/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
/** @spec docs/BACKLOG.md §P1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1 | docs/DAT.md §2/4 */
import { withGameClock } from '../sim/devClock.js';
import { GAME_DAY_SECONDS } from '@atg/shared';
import { config } from '../config.js';
import { createPool } from '../db/pool.js';
import { createPulse, type PulseSummary } from '../operations/pulse.js';
import { runConsumer } from '../operations/runConsumer.js';
import { attachTermination, sleepUntil } from '../operations/termination.js';
import { EventFailure, processDueEvents } from '../sim/events.js';
import { baseHandlers, censusRun, survivalLow } from '../sim/handlers.js';
import { restoreCensus } from './census.js';

const pool = createPool();
const censusIntervalMs = (GAME_DAY_SECONDS * 1000) / config.CENSUS_PER_DAY / config.TIME_SCALE;
const handlers = {
  ...baseHandlers(config.TIME_SCALE),
  census_run: censusRun(censusIntervalMs),
  survival_low: survivalLow(config.TIME_SCALE),
};

function log(level: 'info' | 'error', msg: string, extra: object = {}) {
  console.log(JSON.stringify({ level, service: 'tick-worker', msg, ...extra }));
}
const runtime = () => Math.floor(performance.now());
const pulse = createPulse();
function report(summary: PulseSummary | null) {
  if (summary) log(summary.errors || summary.unknown ? 'error' : 'info', 'activité', summary);
}
pool.on('error', () => log('error', 'pool_error'));
let ready = false;
let tickStart: number | undefined;
const result = await runConsumer({
  onStop(stop) {
    // Keep both listeners until the pool actually closes, including on repeated signals.
    let release!: () => void;
    const finished = new Promise<void>((resolve) => {
      release = resolve;
    });
    const detach = attachTermination((signal) => {
      log('info', 'arrêt demandé', { signal });
      stop();
      return finished;
    });
    return () => {
      detach();
      release();
    };
  },
  idleDelayMs: config.TICK_MS,
  maxConsecutiveFailures: 12,
  sleep(ms, signal) {
    // The regular period includes processing time. Backoff follows the failure.
    return sleepUntil(tickStart == null ? ms : ms - (runtime() - tickStart), signal);
  },
  async drain(signal) {
    try {
      await withGameClock(pool, config, async () => {
        if (!ready) {
          await restoreCensus(pool, censusIntervalMs, signal);
          if (signal.aborted) return;
          ready = true;
          log('info', 'démarrage', { tickMs: config.TICK_MS });
        }
        tickStart = runtime();
        // One horizon per pass. This call already drains every eligible batch,
        // including new events scheduled for an earlier date by a handler.
        await processDueEvents(pool, handlers, {
          signal,
          queued: (link) => log('info', 'enfilement', link),
          afterCommit: (committed, unknown) =>
            report(pulse.record(runtime(), { committed, unknown, errors: 0 })),
        });
      });
      return 0;
    } catch (error) {
      tickStart = undefined;
      if (error instanceof EventFailure) log('error', 'échec du traitement', { eventId: error.eventId });
      report(pulse.record(runtime(), { committed: 0, unknown: 0, errors: 1 }));
      throw error;
    }
  },
  warn: (code, metrics) => log('error', code, metrics),
  close: () => pool.end(),
});
report(pulse.stop(runtime()));
log(result.closed && result.reason === 'stopped' ? 'info' : 'error', 'arrêt', result);
if (!result.closed || result.reason !== 'stopped') process.exitCode = 1;
