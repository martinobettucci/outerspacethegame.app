/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/BACKLOG.md#O4-2 | docs/COMBAT.md §§2–3,8–9,11 | docs/OVERHAUL.md §O4.2 | docs/DESIGN_SYSTEM_APP.md §14.57 */
import { tacticBlock, type FleetTactic } from '@atg/shared';
import {
  available,
  drillMs,
  initial,
  resolve,
  sequence,
  type Unit,
  type Id,
  type Intent,
  type Orders,
  type Maneuvers,
  type Plan,
  type Scenario,
  type Salvo,
} from './engagement';

export type LogEntry = { report: Salvo; at: number };
export interface Drill {
  scenario: Scenario;
  clock: number;
  ships: Unit[];
  deadline: number | null;
  archive: LogEntry[];
  selected: Id;
  pending: Orders;
  tactics: Maneuvers;
  linked: boolean;
  replay: LogEntry | null;
}
export type Control =
  | { op: 'link' | 'start' | 'tick' | 'now' | 'review' }
  | { op: 'choose'; id: Id }
  | { op: 'tactic' | 'standing'; value: FleetTactic }
  | { op: 'plan'; value: Plan }
  | { op: 'focus'; value: Id | null }
  | { op: 'reset'; scenario: Scenario }
  | { op: 'watch'; no: number };

export const STEP_MS = 760;
export const playbackMs = (r: Salvo) =>
  Math.max(1, new Set(r.shots.map((x) => x.from)).size) * STEP_MS + 1400;
export const makeDrill = (scenario: Scenario, clock: number): Drill => ({
  scenario,
  clock,
  ships: initial(scenario),
  deadline: null,
  archive: [],
  selected: 'A1',
  pending: {},
  tactics: {},
  linked: true,
  replay: null,
});
export const finished = (s: Drill) => s.archive.at(-1)?.report.result ?? null;

/** Work from the scheduled boundary, never the number of animation frames.
 * A late click cannot re-open a completed shot or queue itself for another round. */
export function advance(s: Drill, now: number) {
  if (!Number.isFinite(now) || now <= s.clock) return s;
  let state = { ...s, clock: now };
  while (state.deadline !== null && state.deadline <= now) {
    const at = state.deadline;
    const report = resolve(state.ships, state.archive.length + 1, state.pending, state.tactics);
    const due = report.result
      ? null
      : resolve(report.after, report.no + 1).actions.find((a) => a.side === 'defense')?.id;
    const next =
      report.after.find((u) => u.id === due) ??
      report.after.find((u) => u.id === state.selected && available(u)) ??
      report.after.find((u) => u.wing === -1 && available(u));
    state = {
      ...state,
      deadline: report.result ? null : at + drillMs,
      ships: report.after,
      pending: {},
      tactics: {},
      selected: next?.id ?? state.selected,
      replay: null,
      archive: [...state.archive, { at, report }],
    };
  }
  return state;
}

export function command(prev: Drill, action: Control, now: number): Drill {
  const state = advance(prev, now);
  if (action.op === 'tick') return state;
  if (action.op === 'reset') return makeDrill(action.scenario, state.clock);
  if (action.op === 'start')
    return state.deadline !== null || finished(state)
      ? state
      : { ...state, deadline: state.clock + drillMs };
  if (action.op === 'review') return { ...state, replay: null };
  if (action.op === 'watch') {
    const entry = state.archive[action.no - 1];
    if (!entry) return state;
    // Replay never blocks new orders or starts a parallel battle.
    return { ...state, replay: { report: entry.report, at: state.clock } };
  }
  if (action.op === 'choose') {
    return state.ships.some((u) => u.wing === -1 && u.id === action.id && available(u))
      ? { ...state, selected: action.id, replay: null }
      : state;
  }
  if (finished(state)) return state;
  if (action.op === 'link') return { ...state, linked: !state.linked, replay: null };
  const u = state.ships.find((item) => item.id === state.selected);
  if (!u || !available(u) || !state.linked || state.replay || state.archive.length !== prev.archive.length)
    return state;
  if (action.op === 'tactic' || action.op === 'standing') {
    if (!u.stats.canFire || tacticBlock(u.station, action.value)) return state;
    if (action.op === 'standing')
      return {
        ...state,
        ships: state.ships.map((h) =>
          h.id === u.id ? { ...u, station: { ...u.station, standing: action.value } } : h,
        ),
      };
    if (nextActor(state) !== u.id) return state;
    return { ...state, tactics: { ...state.tactics, [u.id]: action.value } };
  }
  if (action.op === 'plan') {
    if (!u.stats.canFire && action.value !== 'evade') return state;
    const pending = { ...state.pending };
    delete pending[u.id];
    return {
      ...state,
      pending,
      ships: state.ships.map((h) => (h.id === u.id ? { ...u, plan: action.value } : h)),
    };
  }
  if (action.op !== 'focus' || !u.stats.canFire || nextActor(state) !== u.id) return state;
  const pending = { ...state.pending };
  if (action.value === null) delete pending[u.id];
  else if (state.ships.some((h) => h.id === action.value && h.wing === 1 && available(h)))
    pending[u.id] = action.value;
  else return state;
  return { ...state, pending };
}

export function frame(s: Drill) {
  const last = s.replay ?? s.archive.at(-1);
  if (!last) return null;
  const ms = s.clock - last.at;
  const report = last.report;
  const shots = sequence(report);
  const index = ms >= STEP_MS && shots.length > 1 && shots[0]!.from !== shots[1]!.from ? 1 : 0;
  return { report, shots, index, ms, playing: ms < playbackMs(report) };
}

export function nextActor(s: Drill) {
  if (finished(s)) return null;
  return (
    resolve(s.ships, s.archive.length + 1, s.pending, s.tactics).actions.find((a) => a.side === 'defense')
      ?.id ?? null
  );
}
export function aim(ships: Unit[], id: Id, orders: Orders, no = 1, tactics: Maneuvers = {}) {
  // A read-only local exercise with known synthetic actors. Only the friendly
  // target is drawn before the order boundary. No enemy intent is displayed.
  return resolve(ships, no, orders, tactics).shots.find((x) => x.from === id)?.to;
}
