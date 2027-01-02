/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
/** @verifies docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
import type pg from 'pg';
import { expect, it } from 'vitest';
import { advanceProbeJournals, combineVisits, planWindows, type Crossing, type Reading } from '../../src/sim/probeJournal.js';

const route: Crossing = {
  observer: '1', target: '2', level: 1, start_ms: 0, end_ms: null,
  probe: { x: -500, y: 0, flight: { to: { x: 500, y: 0 }, departMs: 0, arriveMs: 1000, bends: [] } },
  other: { x: 0, y: 0 }, debris: null,
};

it('plans only physical contacts, respecting the level, onset of the target and early end of an order', () => {
  expect(planWindows(route)).toEqual([{ observer: '1', target: '2', entry_ms: 440, exit_ms: 560 }]);
  for (const level of [2, 3]) expect(planWindows({ ...route, level, start_ms: 300, end_ms: 490 }))
    .toEqual([{ observer: '1', target: '2', entry_ms: 300, exit_ms: 490 }]);
  expect(planWindows({ ...route, end_ms: 250 })).toEqual([]);
  expect(planWindows({ ...route, debris: { amount: 0.01, asOfMs: 0 } })).toEqual([]);
});

const visit = (first_ms: number, last_ms: number, name: string, probe_id = 'one'): Reading => ({
  probe_id, family: 'body', subject: '7', first_ms, last_ms,
  picture: { id: '7', x: last_ms, y: 42, name, kind: 'black_hole' },
});

it('keeps the first sight and replaces the whole picture per probe, independent of edge order', () => {
  const later = visit(5, 6, 'Renamed');
  const same = visit(1, 2, 'Original');
  const second = visit(3, 4, 'Another', 'two');
  for (const batch of [[later, same, second], [same, later, second, same]]) {
    expect(combineVisits(batch)).toEqual([{ ...later, first_ms: 1 }, second]);
  }
  expect(later.first_ms).toBe(5);
});

it('does not replace the last reading with a new version starting exactly at the outgoing rim', () => {
  expect(planWindows({ ...route, start_ms: 560 })).toEqual([]);
  expect(planWindows({ ...route, end_ms: 440 })).toEqual([]);
  expect(planWindows({ ...route, other: { x: 0, y: 60 } })).toEqual([
    { observer: '1', target: '2', entry_ms: 500, exit_ms: 500 },
  ]);
});

it('checks only for work on a quiet wake, even with active observers', async () => {
  const calls: string[] = [];
  const c = { async query(sql: string) {
    calls.push(sql);
    return { rows: [{ changed: false, retired: false, due: false, watching: true }] };
  } } as unknown as pg.PoolClient;
  await advanceProbeJournals(c, 12345);
  expect(calls).toHaveLength(1);
  expect(calls[0]).not.toMatch(/join|cursor|update|delete|insert|\.path|\.facts|\.bounds/i);
});
