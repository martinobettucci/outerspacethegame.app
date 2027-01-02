/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/BACKLOG.md#O4-2 | docs/COMBAT.md §§2–3,8–9,11 | docs/OVERHAUL.md §O4.2 | docs/DESIGN_SYSTEM_APP.md §14.57 */
/** @verifies docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/BACKLOG.md#O4-2 | docs/COMBAT.md §§2–3,8–9,11 | docs/OVERHAUL.md §O4.2 | docs/DESIGN_SYSTEM_APP.md §14.57 */
import { describe, it, expect } from 'vitest';
import { command, makeDrill, advance, frame, finished, aim } from './drill';
import { drillMs } from './engagement';
const fresh = () => makeDrill('convoy', 0);
const begin = () => command(fresh(), { op: 'start' }, 0);
const configure = () => command(fresh(), { op: 'plan', value: 'strongest' }, 0);

describe('sequential review does not give initiative', () => {
  it('runs unattended for an absent commander and the same result after a slow frame', () => {
    let live = begin();
    for (let n = 100; n <= 6 * drillMs; n += 100) live = advance(live, n);
    const absent = advance(command(begin(), { op: 'link' }, 1), 6 * drillMs);
    expect(finished(live)).toBe('lost');
    expect(live.archive).toEqual(absent.archive);
    expect(live.ships).toEqual(absent.ships);
    expect(absent.pending).toEqual({});
  });
  it('keeps only the final order, once, on exactly the open round', () => {
    let s = command(begin(), { op: 'focus', value: 'B3' }, 10);
    s = command(s, { op: 'focus', value: 'B1' }, drillMs - 1);
    expect(aim(s.ships, s.selected, s.pending)).toBe('B1');
    const late = command(s, { op: 'focus', value: 'B3' }, drillMs);
    expect(late.archive[0]?.report.manual).toEqual({ A1: 'B1' });
    expect(late.archive[0]?.report.shots.filter((hit) => hit.from === 'A1')).toHaveLength(1);
    expect(late.pending).toEqual({});
    expect(late.deadline).toBe(2 * drillMs);
    expect(advance(late, drillMs + 100).archive).toHaveLength(1);
    expect(advance(late, 1)).toBe(late);
  });
  it('replays a sealed hit without altering ongoing results or disclosing the following turn', () => {
    const completed = advance(begin(), drillMs + 20);
    const reviewing = command(completed, { op: 'watch', no: 1 }, 2 * drillMs - 250);
    expect(frame(reviewing)?.ms).toBe(0);
    expect(command(reviewing, { op: 'focus', value: 'B1' }, 2 * drillMs - 240).pending).toEqual({});
    expect(advance(reviewing, 2 * drillMs)).toEqual(advance(completed, 2 * drillMs));
    expect(advance(reviewing, 2 * drillMs).replay).toBeNull();
  });
  it('rejects hostile control, stale contacts and arming an unarmed freighter', () => {
    const s = begin();
    expect(command(s, { op: 'choose', id: 'B2' }, 0)).toEqual(s);
    expect(command(s, { op: 'focus', value: 'A1' }, 0)).toEqual(s);
    const freight = command(s, { op: 'choose', id: 'A3' }, 0);
    expect(command(freight, { op: 'plan', value: 'strongest' }, 0)).toEqual(freight);
    expect(command(freight, { op: 'focus', value: 'B3' }, 0)).toEqual(freight);
    const gone = advance(s, 2 * drillMs);
    expect(command(gone, { op: 'focus', value: 'B2' }, 2 * drillMs)).toEqual(gone);
  });
  it('retains the accepted order over disconnection, uses standing priorities after one turn', () => {
    const queue = command(configure(), { op: 'focus', value: 'B1' }, 0);
    const quiet = command(queue, { op: 'link' }, 0);
    expect(quiet.pending).toEqual({ A1: 'B1' });
    const underway = command(quiet, { op: 'start' }, 0);
    const end = advance(underway, 7 * drillMs);
    expect(finished(end)).toBe('clear');
    expect(end.archive[0]?.report.shots.find((h) => h.from === 'A1')?.to).toEqual('B1');
    expect(command(end, { op: 'start' }, end.clock)).toEqual(end);
  });
  it('a restart clears targets, not the contents of a previous report', () => {
    const p = advance(begin(), drillMs);
    const duel = command(p, { op: 'reset', scenario: 'duel' }, drillMs);
    const last = advance(command(duel, { op: 'start' }, drillMs), drillMs * 2);
    expect(finished(last)).toBe('draw');
    expect(frame(last)?.shots).toHaveLength(2);
    expect(p.archive[0]!.report.shots).toHaveLength(2);
  });
});
