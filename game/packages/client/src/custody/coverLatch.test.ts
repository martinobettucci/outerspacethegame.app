/** @verifies docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { describe, expect, it } from 'vitest';
import {
  CLOSED_COVER,
  COVER_SETTLE_MS,
  advanceCover,
  canDismissCover,
  reconcileCover,
  type CoverEvent,
  type CoverGate,
  type CoverPhase,
  type CoverState,
} from './coverLatch';

const REVEALED = 1_000;
const SETTLED = REVEALED + COVER_SETTLE_MS;

const A: CoverGate = { identity: 'colony-a', disabled: false, pending: false };
const B: CoverGate = { ...A, identity: 'colony-b' };

const open: CoverState = {
  phase: 'open',
  identity: A.identity,
  revealedAt: REVEALED,
  pressedAt: null,
};
const unrevealed: CoverState = { ...open, revealedAt: null };
const latched: CoverState = {
  phase: 'latched',
  identity: A.identity,
  acknowledged: false,
};
const acknowledged: CoverState = { ...latched, acknowledged: true };

const lift = (at: number, clicks = 1, gate = A): CoverEvent => ({
  type: 'lift',
  gate,
  clicks,
  at,
});
const press = (at: number, repeat = false): CoverEvent => ({
  type: 'press',
  at,
  repeat,
});
const confirm = (at: number, clicks = 1, gate = A): CoverEvent => ({
  type: 'confirm',
  gate,
  clicks,
  at,
});
const reveal = (at = REVEALED): CoverEvent => ({ type: 'reveal', at });
const sync = (gate: CoverGate): CoverEvent => ({ type: 'sync', gate });

function run(start: CoverState, events: readonly CoverEvent[]) {
  let state = start;
  let confirmations = 0;
  for (const event of events) {
    const step = advanceCover(state, event);
    state = step.state;
    if (step.confirmed) confirmations += 1;
  }
  return { state, confirmations };
}

describe('owner props', () => {
  const cases: readonly {
    label: string;
    from: CoverState;
    gate: CoverGate;
    to: CoverState;
  }[] = [
    { label: 'closed, ready', from: CLOSED_COVER, gate: A, to: CLOSED_COVER },
    { label: 'closed, pending', from: CLOSED_COVER, gate: { ...A, pending: true }, to: CLOSED_COVER },
    { label: 'open, unchanged', from: open, gate: A, to: open },
    { label: 'open, disabled', from: open, gate: { ...A, disabled: true }, to: CLOSED_COVER },
    { label: 'open, pending elsewhere', from: open, gate: { ...A, pending: true }, to: CLOSED_COVER },
    { label: 'open, other identity', from: open, gate: B, to: CLOSED_COVER },
    { label: 'latched, not yet pending', from: latched, gate: A, to: latched },
    { label: 'latched, pending', from: latched, gate: { ...A, pending: true }, to: acknowledged },
    {
      label: 'latched, disabled without pending',
      from: latched,
      gate: { ...A, disabled: true },
      to: CLOSED_COVER,
    },
    { label: 'latched, other identity', from: latched, gate: B, to: CLOSED_COVER },
    {
      label: 'acknowledged, still pending',
      from: acknowledged,
      gate: { ...A, pending: true },
      to: acknowledged,
    },
    {
      label: 'acknowledged, pending and disabled',
      from: acknowledged,
      gate: { ...A, pending: true, disabled: true },
      to: acknowledged,
    },
    { label: 'acknowledged, pending ended', from: acknowledged, gate: A, to: CLOSED_COVER },
    {
      label: 'acknowledged, other identity pending',
      from: acknowledged,
      gate: { ...B, pending: true },
      to: CLOSED_COVER,
    },
  ];

  it.each(cases)('$label', ({ from, gate, to }) => {
    expect(reconcileCover(from, gate)).toEqual(to);
    expect(advanceCover(from, sync(gate))).toEqual({ state: to, confirmed: false });
  });

  it.each([
    { label: 'closed', state: CLOSED_COVER, gate: A },
    { label: 'open', state: open, gate: A },
    { label: 'latched', state: latched, gate: A },
    { label: 'acknowledged', state: acknowledged, gate: { ...A, pending: true } },
  ])('keeps the $label reference when nothing changes', ({ state, gate }) => {
    expect(reconcileCover(state, gate)).toBe(state);
  });
});

describe('lifting the cover', () => {
  const cases: readonly {
    label: string;
    from: CoverState;
    event: CoverEvent;
    phase: CoverPhase;
  }[] = [
    { label: 'pointer opens', from: CLOSED_COVER, event: lift(0), phase: 'open' },
    { label: 'keyboard opens', from: CLOSED_COVER, event: lift(0, 0), phase: 'open' },
    { label: 'chained click does not open', from: CLOSED_COVER, event: lift(0, 2), phase: 'closed' },
    {
      label: 'disabled does not open',
      from: CLOSED_COVER,
      event: lift(0, 1, { ...A, disabled: true }),
      phase: 'closed',
    },
    {
      label: 'pending does not open',
      from: CLOSED_COVER,
      event: lift(0, 1, { ...A, pending: true }),
      phase: 'closed',
    },
    { label: 'early second activation is ignored', from: open, event: lift(SETTLED - 1), phase: 'open' },
    {
      label: 'unrevealed cover ignores activation',
      from: unrevealed,
      event: lift(SETTLED),
      phase: 'open',
    },
    { label: 'settled activation closes', from: open, event: lift(SETTLED), phase: 'closed' },
    { label: 'latched cover does not move', from: latched, event: lift(SETTLED), phase: 'latched' },
  ];

  it.each(cases)('$label', ({ from, event, phase }) => {
    const step = advanceCover(from, event);
    expect(step.state.phase).toBe(phase);
    expect(step.confirmed).toBe(false);
  });

  it('binds the opening to the current identity', () => {
    expect(advanceCover(CLOSED_COVER, lift(0, 1, B)).state).toEqual({
      phase: 'open',
      identity: B.identity,
      revealedAt: null,
      pressedAt: null,
    });
  });

  it('keeps the first reveal time', () => {
    expect(run(unrevealed, [reveal(), reveal(9_000)]).state).toEqual(open);
  });
});

describe('confirming', () => {
  const cases: readonly {
    label: string;
    from: CoverState;
    events: readonly CoverEvent[];
    confirmations: 0 | 1;
    phase: CoverPhase;
  }[] = [
    {
      label: 'settled pointer press',
      from: open,
      events: [press(SETTLED), confirm(SETTLED + 80)],
      confirmations: 1,
      phase: 'latched',
    },
    {
      label: 'settled key press',
      from: open,
      events: [press(SETTLED), confirm(SETTLED, 0)],
      confirmations: 1,
      phase: 'latched',
    },
    {
      label: 'assistive click without press',
      from: open,
      events: [confirm(SETTLED, 0)],
      confirmations: 1,
      phase: 'latched',
    },
    {
      label: 'assistive click too early',
      from: open,
      events: [confirm(SETTLED - 1, 0)],
      confirmations: 0,
      phase: 'open',
    },
    {
      label: 'press just before the settle limit',
      from: open,
      events: [press(SETTLED - 1), confirm(SETTLED + 80)],
      confirmations: 0,
      phase: 'open',
    },
    {
      label: 'early press held past the limit',
      from: open,
      events: [press(REVEALED + 10), confirm(SETTLED + 5_000)],
      confirmations: 0,
      phase: 'open',
    },
    {
      label: 'pointer click-through without press',
      from: open,
      events: [confirm(SETTLED + 80)],
      confirmations: 0,
      phase: 'open',
    },
    {
      label: 'late double click',
      from: open,
      events: [press(SETTLED), confirm(SETTLED + 80, 2)],
      confirmations: 0,
      phase: 'open',
    },
    {
      label: 'auto-repeated Enter',
      from: open,
      events: [press(SETTLED, true), confirm(SETTLED, 0)],
      confirmations: 0,
      phase: 'open',
    },
    {
      label: 'cover not rendered yet',
      from: unrevealed,
      events: [press(SETTLED), confirm(SETTLED + 80)],
      confirmations: 0,
      phase: 'open',
    },
    {
      label: 'closed cover',
      from: CLOSED_COVER,
      events: [press(SETTLED), confirm(SETTLED + 80)],
      confirmations: 0,
      phase: 'closed',
    },
    {
      label: 'other identity',
      from: open,
      events: [press(SETTLED), confirm(SETTLED + 80, 1, B)],
      confirmations: 0,
      phase: 'closed',
    },
    {
      label: 'disabled meanwhile',
      from: open,
      events: [press(SETTLED), confirm(SETTLED + 80, 1, { ...A, disabled: true })],
      confirmations: 0,
      phase: 'closed',
    },
    {
      label: 'pending meanwhile',
      from: open,
      events: [press(SETTLED), confirm(SETTLED + 80, 1, { ...A, pending: true })],
      confirmations: 0,
      phase: 'closed',
    },
    {
      label: 'invalid timestamp',
      from: open,
      events: [press(Number.NaN), confirm(Number.NaN)],
      confirmations: 0,
      phase: 'open',
    },
    {
      label: 'second confirmation in the same batch',
      from: open,
      events: [press(SETTLED), confirm(SETTLED + 80), press(SETTLED + 900), confirm(SETTLED + 950)],
      confirmations: 1,
      phase: 'latched',
    },
  ];

  it.each(cases)('$label', ({ from, events, confirmations, phase }) => {
    const result = run(from, events);
    expect(result.confirmations).toBe(confirmations);
    expect(result.state.phase).toBe(phase);
  });

  it('accepts a fresh press after a rejected one', () => {
    const result = run(open, [
      press(REVEALED + 10),
      confirm(REVEALED + 90),
      press(SETTLED + 500),
      confirm(SETTLED + 580),
    ]);
    expect(result.confirmations).toBe(1);
  });

  it('does not reuse the press of a rejected click', () => {
    const result = run(open, [press(SETTLED), confirm(SETTLED + 80, 2), confirm(SETTLED + 900)]);
    expect(result.confirmations).toBe(0);
  });
});

describe('dismissing and recovering', () => {
  const cases: readonly {
    label: string;
    from: CoverState;
    dismissible: boolean;
    phase: CoverPhase;
  }[] = [
    { label: 'closed', from: CLOSED_COVER, dismissible: false, phase: 'closed' },
    { label: 'open', from: open, dismissible: true, phase: 'closed' },
    { label: 'unrevealed', from: unrevealed, dismissible: true, phase: 'closed' },
    { label: 'latched, unacknowledged', from: latched, dismissible: true, phase: 'closed' },
    { label: 'latched, acknowledged', from: acknowledged, dismissible: false, phase: 'latched' },
  ];

  it.each(cases)('dismiss from $label', ({ from, dismissible, phase }) => {
    expect(canDismissCover(from)).toBe(dismissible);
    expect(advanceCover(from, { type: 'dismiss' }).state.phase).toBe(phase);
  });

  it('releases the latch when the callback throws', () => {
    expect(advanceCover(latched, { type: 'fault' }).state).toEqual(CLOSED_COVER);
  });

  it('requires both actions again after pending ends', () => {
    const settled = run(open, [
      press(SETTLED),
      confirm(SETTLED + 80),
      sync({ ...A, pending: true }),
      sync(A),
    ]);
    expect(settled).toEqual({ state: CLOSED_COVER, confirmations: 1 });

    const direct = run(settled.state, [press(9_000), confirm(9_080)]);
    expect(direct.confirmations).toBe(0);

    const full = run(settled.state, [
      lift(10_000),
      reveal(10_010),
      press(10_010 + COVER_SETTLE_MS),
      confirm(10_100 + COVER_SETTLE_MS),
    ]);
    expect(full.confirmations).toBe(1);
  });
});

describe('every short event sequence', () => {
  const alphabet: readonly CoverEvent[] = [
    lift(SETTLED),
    lift(SETTLED, 1, B),
    reveal(),
    press(SETTLED),
    confirm(SETTLED),
    confirm(SETTLED, 0),
    confirm(SETTLED, 0, B),
    sync({ ...A, pending: true }),
    sync(A),
    { type: 'dismiss' },
  ];

  it('confirms only the identity last lifted and revealed, once per lift', () => {
    const violations: string[] = [];
    let confirmations = 0;

    const explore = (
      state: CoverState,
      lifted: string | null,
      revealed: boolean,
      path: readonly CoverEvent[],
    ): void => {
      if (path.length === 5) return;
      for (const event of alphabet) {
        const step = advanceCover(state, event);
        const nextPath = [...path, event];
        let nextLifted = lifted;
        let nextRevealed = revealed;

        if (event.type === 'lift') {
          nextLifted = event.gate.identity;
          if (step.state !== state) nextRevealed = false;
        } else if (event.type === 'reveal') {
          nextRevealed = true;
        }

        if (step.confirmed) {
          confirmations += 1;
          const valid = event.type === 'confirm' && revealed && event.gate.identity === lifted;
          if (!valid) violations.push(JSON.stringify(nextPath));
          nextLifted = null;
          nextRevealed = false;
        }
        explore(step.state, nextLifted, nextRevealed, nextPath);
      }
    };

    explore(CLOSED_COVER, null, false, []);
    expect(violations).toEqual([]);
    expect(confirmations).toBeGreaterThan(0);
  });
});
