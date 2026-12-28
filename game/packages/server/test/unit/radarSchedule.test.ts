/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
/** @verifies docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
import type pg from 'pg';
import { expect, it } from 'vitest';
import { advanceRadar, type RadarPair } from '../../src/sim/radarSchedule.js';
import { viewReport } from '../../src/services/combatReports.js';

const at = 1_800_000_000_000;
const optics = { telescope: 0, rates: {} };
const ship = { x: -100, y: 0, flight: { to: { x: 100, y: 0 }, departMs: at, arriveMs: at + 100, bends: [] } };
const pair: RadarPair = { radar: '1', contact: '2', observer: { x: 0, y: 0 },
  ship, scope: optics, start_ms: at, end_ms: null };

it('does no spatial work and reads no path on a quiet wake', async () => {
  const calls: string[] = [];
  const c = { async query(sql: string) {
    calls.push(sql);
    return { rows: [{}] };
  } } as unknown as pg.PoolClient;
  expect(await advanceRadar(c, at)).toBe(0);
  expect(calls).toHaveLength(1);
  expect(calls[0]).not.toMatch(/join|cursor|update|delete|insert|\.path|\.bounds/i);
});

// Model only the database boundary. The 300 disjoint lanes each return ten
// candidates from the spatial index. Planning, serialisation, queueing,
// coverage, grouping, mail and batch boundaries are the production functions.
async function lanes(wing = false) {
  const changes = Array.from({ length: 3300 }, (_, i) =>
    ({ seq: String(i + 1), scope: i < 300 ? optics : null }));
  const calls: string[] = [];
  let pairs: RadarPair[] = [];
  const events: { contact: string; radar: string; crossing: number }[] = [];
  const reports: { title: string; detail: string; radar: { crossing: number; x: number; count: number } }[] = [];
  let cursor = 0;
  const c = { async query(sql: string, args: unknown[]) {
    calls.push(sql);
    if (sql.startsWith('SELECT\n    EXISTS')) return { rows: [{ changed: true }] };
    if (sql.startsWith('UPDATE radar_tracks')) return { rows: changes.splice(0, Number(args[1])) };
    if (sql.startsWith('DECLARE radar_pairs')) {
      pairs = (args[0] as string[]).filter(n => Number(n) > 300)
        .map(n => ({ ...pair, contact: n, radar: String(1 + (Number(n) - 301) % 300) }));
      return {};
    }
    const size = Number(sql.match(/FETCH FORWARD (\d+)/)?.[1]);
    if (sql.startsWith('FETCH') && sql.includes('radar_pairs')) return { rows: pairs.splice(0, size) };
    if (sql.startsWith('INSERT INTO events')) {
      const queued: typeof events = JSON.parse(String(args[0]));
      events.push(...queued);
      return { rows: queued.map(e => ({ id: e.contact })) };
    }
    if (sql.startsWith('CLOSE') || sql.startsWith('DECLARE radar_entries')) return {};
    if (sql.startsWith('FETCH') && sql.includes('radar_entries')) {
      const rows = events.slice(cursor, cursor + size).map(e => ({
        ...e, viewer: 'me', owner: 'other', instrument: 'Moon', ship: e.contact, name: 'Swan',
        captain: 'Ada', formation: wing && ['812', '813', '814'].includes(e.contact) ? 'team' : null,
        path: ship, start_ms: at,
      }));
      cursor += rows.length;
      return { rows };
    }
    if (sql.startsWith('SELECT d.slot')) {
      const data: { slot: number; ship: string }[] = JSON.parse(String(args[0]));
      return { rows: data.map(({ slot, ship }) => ({
        slot, last_ms: wing && ship === '301' ? at : null,
        ...(wing && ship === '302'
          ? { path: { x: -40, y: 0 }, scope: optics, start_ms: at }
          : { path: null }),
      })) };
    }
    if (sql.startsWith('WITH letters')) {
      reports.push(...JSON.parse(String(args[0])));
      return {};
    }
    if (sql.startsWith('UPDATE events')) return { rowCount: events.length };
    throw new Error(sql);
  } } as unknown as pg.PoolClient;
  const start = performance.now();
  const total = await advanceRadar(c, at + 1000, 1);
  const elapsed = performance.now() - start;
  return { calls, reports, total, elapsed };
}

it('bounds worker calls for 3,000 hulls crossing 300 separate watches', async () => {
  const { calls, reports, total, elapsed } = await lanes();
  expect(total).toBe(3000);
  expect(reports).toHaveLength(total);
  expect(reports[0]!.radar).toEqual({ name: 'Swan', captain: 'Ada', instrument: 'Moon',
    count: 1, crossing: at + 20, x: -60, y: 0 });
  const reply = viewReport({ ...reports[0], hits: [] });
  expect(reply.french?.title).toContain('Swan · Ada');
  expect(reply.french?.detail).toContain('Moon');
  expect(reply.eventAt).toBe(at + 20);
  expect(calls.length).toBeLessThan(80);
  expect(calls.filter(s => s.startsWith('INSERT INTO events')).length).toBeLessThan(10);
  expect(calls.join('\n')).not.toMatch(/FROM (ships|bodies)\b/i);
  const search = calls.find(s => s.startsWith('DECLARE radar_pairs'))!;
  expect(search.match(/q.bounds && box/g)).toHaveLength(2);
  expect(search).toContain('q.seq<>ALL');
  expect(elapsed).toBeLessThan(5000);
  console.info(`Radar, 3000/300, worker with simulated query results: ${calls.length} calls, ${elapsed.toFixed(1)} ms`);
});

it('carries a formation across fetches and suppresses a quiet return and a prior watch in the same drain', async () => {
  // Hull 812 ends the first fetch. Hulls 813 and 814 start the second.
  const { calls, reports, total } = await lanes(true);
  expect(total).toBe(3000);
  expect(reports).toHaveLength(2996);
  const formations = reports.filter(r => r.radar.count > 1);
  expect(formations).toHaveLength(1);
  expect(formations[0]!.radar.count).toBe(3);
  const selection = calls.find(s => s.startsWith('DECLARE radar_entries'))!;
  expect(selection).toContain("l.family='friend'");
  expect(selection).toContain('l.end_ms>d.at_ms');
  expect(selection).toContain("a.family='faction'");
  expect(selection).toContain('b.start_ms<=d.at_ms');
});
