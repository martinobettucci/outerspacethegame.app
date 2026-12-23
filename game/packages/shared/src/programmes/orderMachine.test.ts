/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/** @verifies docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
import { describe, expect, it } from 'vitest';
import {
  advance,
  createOrder,
  currentStep,
  inspectOrder,
  phaseOf,
  routeOf,
  select,
} from './orderMachine.js';
import type {
  Action,
  AlarmName,
  Effect,
  EndReason,
  FlightToken,
  Manifest,
  Mission,
  NextSlot,
  Observed,
  OpenState,
  Order,
  OrderState,
  PatrolOrder,
  Receipt,
  ShuttleOrder,
  StepKind,
  Token,
} from './orderMachine.js';

const START = 1_000;
const FLIGHT = 500;
const SLOT = 10_000;

const everySlot: NextSlot = (after) => (Math.floor(after / SLOT) + 1) * SLOT;
const forbiddenSlot: NextSlot = () => {
  throw new Error('The slot helper must stay unused');
};

const shuttle: ShuttleOrder = {
  kind: 'shuttle',
  home: 'home',
  destination: 'mine',
  outbound: [{ good: 'tools', amount: 4 }],
  backhaul: [{ good: 'ore', amount: 9 }],
};
const oneWay: ShuttleOrder = { ...shuttle, backhaul: null };
const patrol: PatrolOrder = { kind: 'patrol', targets: ['a', 'b', 'c'] };

function makeToken(over: Partial<FlightToken> = {}): FlightToken {
  return { ship: 'kestrel', owner: 'mara', revision: 3, sequence: 0, due: START, ...over };
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

function open(order: Order, location: string | null = 'home'): OpenState {
  const result = createOrder(order, makeToken(), location);
  if (!result.ok) throw new Error(`Unexpected issues ${result.issues.join(' ')}`);
  return deepFreeze(result.state);
}

function asOpen(state: OrderState): OpenState {
  if (state.status !== 'open') throw new Error('Expected an open order');
  return state;
}

function observe(state: OrderState, now: number, over: Partial<Observed> = {}): Observed {
  return {
    now,
    ship: state.token.ship,
    owner: state.token.owner,
    revision: state.token.revision,
    destroyed: false,
    emergency: false,
    combat: false,
    mission: null,
    ...over,
  };
}

function done(step: StepKind, token: Token, at: number, arrivesAt = at + FLIGHT): Receipt {
  return step === 'fly' ? { type: 'done', step, token, at, arrivesAt } : { type: 'done', step, token, at };
}

function refused(step: StepKind, token: Token, at: number): Receipt {
  return { type: 'refused', step, token, at, detail: 'No fuel' };
}

function alarm(name: AlarmName, active: boolean, serial: number, at = START): Receipt {
  return { type: 'alarm', alarm: name, active, serial, ship: 'kestrel', revision: 3, at };
}

function ending(reason: EndReason, at = START, revision = 3): Receipt {
  return { type: 'end', reason, ship: 'kestrel', revision, at };
}

type Entry = { before: OpenState; receipt: Receipt; after: OrderState };

type World = {
  state: OrderState;
  now: number;
  mission: Mission | null;
  clock: NextSlot;
  flights: number;
  log: string[];
  trace: Entry[];
};

function makeWorld(state: OpenState, clock: NextSlot = everySlot): World {
  return { state, now: START, mission: null, clock, flights: 0, log: [], trace: [] };
}

function apply(world: World, receipt: Receipt): void {
  const before = asOpen(world.state);
  const after = deepFreeze(advance(before, deepFreeze(receipt), world.clock));
  world.trace.push({ before, receipt, after });
  world.state = after;
}

function label(effect: Effect): string {
  return effect.kind === 'fly' ? `fly ${effect.to}` : `${effect.kind} ${effect.place}`;
}

/** Plays one worker wake against a small simulated host. */
function tick(world: World): Action {
  const { mission } = world;
  if (mission !== null && mission.status === 'flying' && mission.arrivesAt <= world.now) {
    world.mission = { ...mission, status: 'arrived' };
  }
  const action = select(world.state, observe(world.state, world.now, { mission: world.mission }));
  if (action.type === 'wait' && action.until !== null) world.now = action.until;
  if (action.type === 'settle') {
    world.log.push(action.receipt.type === 'done' ? action.receipt.step : action.receipt.type);
    apply(world, action.receipt);
  }
  if (action.type === 'perform') {
    const { effect, token, effectiveAt } = action;
    world.log.push(label(effect));
    if (effect.kind === 'fly') {
      world.flights += 1;
      world.mission = { token, status: 'flying', arrivesAt: effectiveAt + FLIGHT };
    }
    apply(world, done(effect.kind, token, effectiveAt));
  }
  return action;
}

function finishLap(world: World): void {
  const { cycle } = world.state;
  for (let count = 0; count < 60; count += 1) {
    if (world.state.cycle > cycle) return;
    tick(world);
  }
  throw new Error('The lap did not finish');
}

function lapOf(order: Order, location = 'home'): World {
  const world = makeWorld(open(order, location));
  finishLap(world);
  return world;
}

function entryAt(world: World, index: number): Entry {
  const entry = world.trace[index];
  if (entry === undefined) throw new Error(`No trace entry ${index}`);
  return entry;
}

function lastEntry(world: World): Entry {
  return entryAt(world, world.trace.length - 1);
}

function replay(start: OrderState, receipts: readonly Receipt[]): OrderState {
  return receipts.reduce<OrderState>((state, receipt) => advance(state, receipt, everySlot), start);
}

describe('order validation', () => {
  it('checks every ordered pair of places for both order kinds', () => {
    const places = ['a', 'b', 'c'];
    for (const first of places) {
      for (const second of places) {
        const expected = first === second ? ['same-place'] : [];
        expect(inspectOrder({ ...shuttle, home: first, destination: second })).toEqual(expected);
        expect(inspectOrder({ kind: 'patrol', targets: [first, second] })).toEqual(expected);
      }
    }
  });

  it('rejects a patrol whose last target equals its first', () => {
    expect(inspectOrder({ kind: 'patrol', targets: ['a', 'b', 'a'] })).toEqual(['same-place']);
  });

  it('allows a target to return when its neighbors differ', () => {
    expect(inspectOrder({ kind: 'patrol', targets: ['a', 'b', 'a', 'c'] })).toEqual([]);
  });

  it('accepts only two to six targets', () => {
    const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    for (let count = 0; count <= names.length; count += 1) {
      const issues = inspectOrder({ kind: 'patrol', targets: names.slice(0, count) });
      expect(issues).toEqual(count >= 2 && count <= 6 ? [] : ['target-count']);
    }
  });

  it('rejects blank or padded places', () => {
    expect(inspectOrder({ ...shuttle, destination: '' })).toEqual(['invalid-place']);
    expect(inspectOrder({ kind: 'patrol', targets: ['a', ' b'] })).toEqual(['invalid-place']);
  });

  it('rejects malformed cargo in either direction', () => {
    const manifests: Manifest[] = [
      [],
      [{ good: '', amount: 1 }],
      [{ good: 'ore', amount: 0 }],
      [{ good: 'ore', amount: 1.5 }],
      [{ good: 'ore', amount: Number.NaN }],
      [
        { good: 'ore', amount: 1 },
        { good: 'ore', amount: 2 },
      ],
    ];
    for (const manifest of manifests) {
      expect(inspectOrder({ ...shuttle, outbound: manifest })).toEqual(['invalid-cargo']);
      expect(inspectOrder({ ...shuttle, backhaul: manifest })).toEqual(['invalid-cargo']);
    }
  });

  it('rejects malformed tokens', () => {
    const changes: Partial<FlightToken>[] = [
      { ship: '' },
      { owner: ' mara' },
      { revision: -1 },
      { sequence: 1.5 },
      { due: Number.NaN },
      { due: Number.POSITIVE_INFINITY },
    ];
    for (const change of changes) {
      expect(createOrder(shuttle, makeToken(change), 'home')).toEqual({
        ok: false,
        issues: ['invalid-token'],
      });
    }
  });

  it('requires a shuttle to start at home', () => {
    for (const location of ['mine', null]) {
      expect(createOrder(shuttle, makeToken(), location)).toEqual({
        ok: false,
        issues: ['not-at-home'],
      });
    }
  });

  it('keeps its own copy of the order and token', () => {
    const targets = ['a', 'b'];
    const token = makeToken();
    const result = createOrder({ kind: 'patrol', targets }, token, null);
    targets.push('c');
    token.sequence = 99;
    if (!result.ok) throw new Error('Expected a valid order');
    expect(routeOf(result.state.order)).toHaveLength(4);
    expect(result.state.token.sequence).toBe(0);
  });
});

describe('shuttle', () => {
  it('completes a full trip and schedules the next slot', () => {
    const world = lapOf(shuttle);
    expect(world.log).toEqual([
      'load home',
      'fly mine',
      'arrive',
      'land mine',
      'unload mine',
      'load mine',
      'fly home',
      'arrive',
      'land home',
      'unload home',
    ]);
    expect(world.flights).toBe(2);
    expect(world.now).toBe(START + 2 * FLIGHT);
    expect(world.state).toMatchObject({
      status: 'open',
      position: 0,
      cycle: 1,
      flight: null,
      pause: null,
      token: makeToken({ sequence: 10, due: SLOT }),
    });
  });

  it('skips only the return load without backhaul', () => {
    const world = lapOf(oneWay);
    expect(world.log).toEqual([
      'load home',
      'fly mine',
      'arrive',
      'land mine',
      'unload mine',
      'fly home',
      'arrive',
      'land home',
      'unload home',
    ]);
    expect(world.state.token.sequence).toBe(9);
  });

  it('passes the correct manifest to each load', () => {
    const loads = routeOf(shuttle).filter((step) => step.kind === 'load');
    expect(loads).toEqual([
      { kind: 'load', place: 'home', cargo: shuttle.outbound },
      { kind: 'load', place: 'mine', cargo: shuttle.backhaul },
    ]);
  });

  it('starts the second lap at the slot', () => {
    const world = lapOf(shuttle);
    expect(tick(world)).toEqual({ type: 'wait', reason: 'not-due', until: SLOT });
    expect(tick(world)).toMatchObject({
      type: 'perform',
      effect: { kind: 'load', place: 'home' },
      effectiveAt: SLOT,
    });
  });
});

describe('patrol', () => {
  it('visits every target without landing and repeats at once', () => {
    const names = ['a', 'b', 'c', 'd', 'e', 'f'];
    for (let count = 2; count <= names.length; count += 1) {
      const targets = names.slice(0, count);
      const world = makeWorld(open({ kind: 'patrol', targets }), forbiddenSlot);
      finishLap(world);
      expect(world.log).toEqual(targets.flatMap((target) => [`fly ${target}`, 'arrive']));
      expect(world.flights).toBe(count);
      expect(world.state).toMatchObject({ position: 0, cycle: 1 });
      expect(world.state.token.due).toBe(world.now);
      expect(tick(world)).toMatchObject({ effect: { kind: 'fly', to: 'a' } });
    }
  });

  it('skips the first target when the ship is already there', () => {
    const world = lapOf(patrol, 'a');
    expect(world.log).toEqual(['fly b', 'arrive', 'fly c', 'arrive']);
  });
});

describe('effective dates', () => {
  it('waits for the due date', () => {
    const state = open(shuttle);
    expect(select(state, observe(state, START - 1))).toEqual({
      type: 'wait',
      reason: 'not-due',
      until: START,
    });
  });

  it('continues from the real date of a delayed wake', () => {
    const world = makeWorld(open(shuttle));
    tick(world);
    tick(world);
    world.now = 1_777;
    expect(tick(world)).toMatchObject({ type: 'settle', receipt: { step: 'arrive', at: 1_777 } });
    expect(tick(world)).toMatchObject({
      type: 'perform',
      effect: { kind: 'land', place: 'mine' },
      effectiveAt: 1_777,
      token: { due: 1_777 },
    });
  });

  it('skips missed slots after a long delay', () => {
    const { before } = lastEntry(lapOf(shuttle));
    const after = advance(before, done('unload', before.token, 25_000), everySlot);
    expect(after).toMatchObject({ cycle: 1, token: { due: 30_000 } });
  });

  it('waits for a real arrival after the planned date', () => {
    const { before } = entryAt(lapOf(shuttle), 2);
    const flight = before.flight;
    if (flight === null) throw new Error('Expected a flight');
    const at = before.token.due;
    const look = (mission: Mission | null): Action => select(before, observe(before, at, { mission }));

    expect(look(null)).toEqual({ type: 'wait', reason: 'awaiting-arrival', until: null });
    expect(look({ token: flight, status: 'flying', arrivesAt: at + 50 })).toEqual({
      type: 'wait',
      reason: 'awaiting-arrival',
      until: at + 50,
    });
    expect(look({ token: flight, status: 'flying', arrivesAt: at })).toEqual({
      type: 'wait',
      reason: 'awaiting-arrival',
      until: null,
    });
    expect(look({ token: before.token, status: 'arrived', arrivesAt: at })).toEqual({
      type: 'wait',
      reason: 'awaiting-arrival',
      until: null,
    });
    expect(look({ token: flight, status: 'arrived', arrivesAt: at })).toMatchObject({
      type: 'settle',
      receipt: { step: 'arrive' },
    });
  });
});

describe('receipt identity', () => {
  it('ignores every receipt that belongs to another step of the trip', () => {
    for (const order of [shuttle, oneWay, patrol]) {
      const { trace } = lapOf(order);
      trace.forEach(({ before }, row) => {
        trace.forEach(({ receipt }, column) => {
          if (row !== column) expect(advance(before, receipt, everySlot)).toBe(before);
        });
      });
    }
  });

  it('stops at the gap for every swapped pair, then recovers on redelivery', () => {
    for (const order of [shuttle, oneWay, patrol]) {
      const world = lapOf(order);
      const start = entryAt(world, 0).before;
      const receipts = world.trace.map((entry) => entry.receipt);
      for (let first = 0; first < receipts.length; first += 1) {
        for (let second = first + 1; second < receipts.length; second += 1) {
          const swapped = receipts.map((receipt, index) => {
            if (index === first) return entryAt(world, second).receipt;
            if (index === second) return entryAt(world, first).receipt;
            return receipt;
          });
          const partial = replay(start, swapped);
          expect(partial).toEqual(entryAt(world, first).after);
          expect(replay(partial, receipts)).toEqual(world.state);
        }
      }
    }
  });

  it('ignores a receipt with any changed token field', () => {
    for (const { before } of lapOf(shuttle).trace) {
      const { token } = before;
      const step = currentStep(before).kind;
      const variants: Token[] = [
        { ...token, ship: 'other' },
        { ...token, owner: 'other' },
        { ...token, revision: token.revision + 1 },
        { ...token, sequence: token.sequence + 1 },
        { ...token, due: token.due + 1 },
      ];
      for (const variant of variants) {
        expect(advance(before, done(step, variant, token.due + 1), everySlot)).toBe(before);
        expect(advance(before, refused(step, variant, token.due + 1), everySlot)).toBe(before);
      }
    }
  });

  it('ignores every mismatched step kind under the current token', () => {
    const kinds: StepKind[] = ['load', 'fly', 'arrive', 'land', 'unload'];
    for (const { before } of lapOf(shuttle).trace) {
      const { token } = before;
      for (const kind of kinds) {
        if (kind === currentStep(before).kind) continue;
        expect(advance(before, done(kind, token, token.due), everySlot)).toBe(before);
        expect(advance(before, refused(kind, token, token.due), everySlot)).toBe(before);
      }
    }
  });

  it('replays to the same state and ignores a second replay', () => {
    const world = lapOf(shuttle);
    const receipts = world.trace.map((entry) => entry.receipt);
    const result = replay(open(shuttle), receipts);
    expect(result).toEqual(world.state);
    expect(replay(result, receipts)).toBe(result);
  });

  it('selects the same action for the same input', () => {
    for (const { before } of lapOf(shuttle).trace) {
      const observed = deepFreeze(observe(before, before.token.due));
      expect(select(before, observed)).toEqual(select(before, observed));
    }
  });
});

describe('invalid dates', () => {
  const malformed = [Number.NaN, Number.POSITIVE_INFINITY, -1, 0.5];

  it('ignores malformed or early receipts at every step', () => {
    for (const { before } of lapOf(shuttle).trace) {
      const step = currentStep(before).kind;
      for (const at of [...malformed, before.token.due - 1]) {
        expect(advance(before, done(step, before.token, at), everySlot)).toBe(before);
        expect(advance(before, refused(step, before.token, at), everySlot)).toBe(before);
      }
    }
  });

  it('ignores malformed control dates', () => {
    const state = open(shuttle);
    for (const at of malformed) {
      expect(advance(state, alarm('combat', true, 1, at), everySlot)).toBe(state);
      expect(advance(state, ending('manual', at), everySlot)).toBe(state);
      expect(select(state, observe(state, at))).toEqual({
        type: 'wait',
        reason: 'unusable-observation',
        until: null,
      });
    }
  });

  it('pauses after a paid flight with a malformed arrival date', () => {
    const { before } = entryAt(lapOf(shuttle), 1);
    for (const arrivesAt of malformed) {
      const paused = asOpen(advance(before, done('fly', before.token, START, arrivesAt), everySlot));
      expect(paused).toMatchObject({
        position: 2,
        flight: before.token,
        pause: { cause: 'invalid-arrival' },
      });

      const resumed = advance(paused, { type: 'retry', token: paused.token, at: 1_200 }, everySlot);
      const mission: Mission = { token: before.token, status: 'arrived', arrivesAt: 1_200 };
      expect(select(resumed, observe(resumed, 1_200))).toMatchObject({
        reason: 'awaiting-arrival',
      });
      expect(select(resumed, observe(resumed, 1_200, { mission }))).toMatchObject({
        type: 'settle',
        receipt: { step: 'arrive' },
      });
    }
  });

  it('pauses on an unusable slot without repeating the unload', () => {
    const { before } = lastEntry(lapOf(shuttle));
    const clocks: NextSlot[] = [
      (after) => after,
      (after) => after - 1,
      (after) => after + 0.5,
      () => Number.NaN,
      () => Number.POSITIVE_INFINITY,
    ];
    for (const clock of clocks) {
      const paused = advance(before, done('unload', before.token, 2_000), clock);
      expect(paused).toMatchObject({ position: 0, cycle: 1, pause: { cause: 'invalid-slot' } });
      expect(select(paused, observe(paused, 2_500))).toMatchObject({ reason: 'paused' });

      const resumed = advance(paused, { type: 'retry', token: paused.token, at: 2_500 }, everySlot);
      expect(select(resumed, observe(resumed, 2_500))).toMatchObject({
        type: 'perform',
        effect: { kind: 'load', place: 'home' },
      });
    }
  });
});

describe('refusal and retry', () => {
  it('pauses at every step until an explicit retry', () => {
    for (const { before, receipt } of lapOf(shuttle).trace) {
      const step = currentStep(before);
      const at = before.token.due;
      const denial = refused(step.kind, before.token, at);
      const paused = asOpen(advance(before, denial, everySlot));

      expect(phaseOf(paused)).toBe('paused');
      expect(paused.pause).toEqual({ cause: 'refused', detail: 'No fuel', at });
      expect(paused.position).toBe(before.position);
      expect(paused.flight).toEqual(before.flight);
      expect(select(paused, observe(paused, at + 1))).toEqual({
        type: 'wait',
        reason: 'paused',
        until: null,
      });
      expect(advance(paused, denial, everySlot)).toBe(paused);
      expect(advance(paused, receipt, everySlot)).toBe(paused);
      expect(advance(paused, done(step.kind, paused.token, at), everySlot)).toBe(paused);

      const again: Receipt = { type: 'retry', token: paused.token, at: at + 5 };
      const resumed = asOpen(advance(paused, again, everySlot));
      expect(phaseOf(resumed)).toBe('active');
      expect(currentStep(resumed)).toEqual(step);
      expect(resumed.token).toEqual({
        ...before.token,
        sequence: before.token.sequence + 2,
        due: at + 5,
      });
      expect(advance(resumed, again, everySlot)).toBe(resumed);
      if (step.kind !== 'arrive') {
        expect(select(resumed, observe(resumed, at + 5))).toEqual({
          type: 'perform',
          effect: step,
          token: resumed.token,
          effectiveAt: at + 5,
        });
      }
    }
  });

  it('ignores a retry that is early, malformed or unnecessary', () => {
    const state = open(shuttle);
    expect(advance(state, { type: 'retry', token: state.token, at: START }, everySlot)).toBe(state);

    const paused = advance(state, refused('load', state.token, START), everySlot);
    for (const at of [START - 1, Number.NaN]) {
      expect(advance(paused, { type: 'retry', token: paused.token, at }, everySlot)).toBe(paused);
    }
    expect(advance(paused, { type: 'retry', token: state.token, at: START }, everySlot)).toBe(paused);
  });

  it('finishes the trip with two flights after a refused launch', () => {
    const world = makeWorld(open(shuttle));
    tick(world);
    apply(world, refused('fly', world.state.token, world.now));
    apply(world, { type: 'retry', token: world.state.token, at: world.now });
    finishLap(world);
    expect(world.flights).toBe(2);
    expect(world.state.cycle).toBe(1);
  });
});

describe('suspension', () => {
  it('blocks every effect for either alarm', () => {
    const names: AlarmName[] = ['emergency', 'combat'];
    for (const name of names) {
      for (const { before } of lapOf(shuttle).trace) {
        if (currentStep(before).kind === 'arrive') continue;
        const at = before.token.due;
        const suspended = advance(before, alarm(name, true, 1, at), everySlot);
        expect(phaseOf(suspended)).toBe('suspended');
        expect(select(suspended, observe(suspended, at))).toMatchObject({ reason: 'suspended' });
        const clear = advance(suspended, alarm(name, false, 2, at), everySlot);
        expect(select(clear, observe(clear, at))).toEqual(select(before, observe(before, at)));
      }
    }
  });

  it('honors a live alarm before its receipt arrives', () => {
    const state = open(shuttle);
    expect(select(state, observe(state, START, { emergency: true }))).toMatchObject({
      reason: 'suspended',
    });
    expect(select(state, observe(state, START, { combat: true }))).toMatchObject({
      reason: 'suspended',
    });
  });

  it('stays suspended until both alarms clear', () => {
    const both = replay(open(shuttle), [alarm('emergency', true, 1), alarm('combat', true, 1)]);
    const one = advance(both, alarm('emergency', false, 2), everySlot);
    expect(phaseOf(one)).toBe('suspended');
    expect(phaseOf(advance(one, alarm('combat', false, 2), everySlot))).toBe('active');
  });

  it('orders each alarm by its own serial', () => {
    const cleared = advance(open(shuttle), alarm('combat', false, 5), everySlot);
    expect(advance(cleared, alarm('combat', true, 4), everySlot)).toBe(cleared);
    expect(advance(cleared, alarm('combat', true, 5), everySlot)).toBe(cleared);
    expect(advance(cleared, alarm('combat', true, Number.NaN), everySlot)).toBe(cleared);
    expect(phaseOf(advance(cleared, alarm('emergency', true, 4), everySlot))).toBe('suspended');
  });

  it('ignores alarms from another ship or revision', () => {
    const state = open(shuttle);
    const base = { type: 'alarm', alarm: 'combat', active: true, serial: 1, at: START } as const;
    expect(advance(state, { ...base, ship: 'other', revision: 3 }, everySlot)).toBe(state);
    expect(advance(state, { ...base, ship: 'kestrel', revision: 2 }, everySlot)).toBe(state);
  });

  it('records a mission that finishes while suspended and resumes with landing', () => {
    const world = makeWorld(open(shuttle));
    tick(world);
    tick(world);
    apply(world, alarm('combat', true, 1, 1_200));
    world.now = 1_600;
    expect(tick(world)).toMatchObject({ type: 'settle', receipt: { step: 'arrive' } });
    expect(phaseOf(world.state)).toBe('suspended');
    expect(tick(world)).toMatchObject({ type: 'wait', reason: 'suspended' });
    apply(world, alarm('combat', false, 2, 1_700));
    expect(tick(world)).toMatchObject({ type: 'perform', effect: { kind: 'land' } });
    expect(world.flights).toBe(1);
    finishLap(world);
    expect(world.flights).toBe(2);
  });

  it('accepts a launch receipt that arrives after the alarm', () => {
    const { before, receipt } = entryAt(lapOf(shuttle), 1);
    const suspended = advance(before, alarm('emergency', true, 1, START + 50), everySlot);
    const launched = advance(suspended, receipt, everySlot);
    expect(launched).toMatchObject({ position: 2, flight: before.token });
    const resumed = advance(launched, alarm('emergency', false, 2, START + 60), everySlot);
    expect(select(resumed, observe(resumed, START + 60))).toEqual({
      type: 'wait',
      reason: 'not-due',
      until: START + FLIGHT,
    });
  });

  it('recovers a paid launch whose receipt was lost', () => {
    const { before } = entryAt(lapOf(shuttle), 1);
    const mission: Mission = { token: before.token, status: 'arrived', arrivesAt: 1_500 };
    const suspended = advance(before, alarm('combat', true, 1), everySlot);
    for (const state of [before, suspended]) {
      const action = select(state, observe(state, 1_800, { mission }));
      expect(action).toEqual({
        type: 'settle',
        receipt: { type: 'done', step: 'fly', token: before.token, at: 1_800, arrivesAt: 1_500 },
      });
      if (action.type !== 'settle') throw new Error('Expected a settled launch');
      const launched = advance(state, action.receipt, everySlot);
      expect(launched.token.due).toBe(1_800);
      expect(select(launched, observe(launched, 1_800, { mission }))).toMatchObject({
        type: 'settle',
        receipt: { step: 'arrive', at: 1_800 },
      });
    }
  });

  it('keeps a pause through a suspension', () => {
    const state = open(shuttle);
    const paused = advance(state, refused('load', state.token, START), everySlot);
    const suspended = advance(paused, alarm('combat', true, 1), everySlot);
    expect(phaseOf(suspended)).toBe('suspended');
    const clear = advance(suspended, alarm('combat', false, 2), everySlot);
    expect(phaseOf(clear)).toBe('paused');
    expect(select(clear, observe(clear, START))).toMatchObject({ reason: 'paused' });
  });

  it('issues no effect while an unrelated mission is flying', () => {
    const state = open(patrol);
    const token = makeToken({ revision: 2 });
    const look = (arrivesAt: number): Action =>
      select(state, observe(state, START, { mission: { token, status: 'flying', arrivesAt } }));
    expect(look(1_300)).toEqual({ type: 'wait', reason: 'ship-in-flight', until: 1_300 });
    expect(look(Number.NaN)).toEqual({ type: 'wait', reason: 'ship-in-flight', until: null });
  });
});

describe('termination', () => {
  const reasons: EndReason[] = ['manual', 'captured', 'destroyed'];

  it('ends from every step and ignores all later receipts', () => {
    const { trace } = lapOf(shuttle);
    for (const reason of reasons) {
      for (const { before } of trace) {
        const ended = advance(before, ending(reason, 9_000), everySlot);
        expect(ended).toMatchObject({
          status: 'ended',
          reason,
          endedAt: 9_000,
          position: before.position,
          token: before.token,
        });
        expect(phaseOf(ended)).toBe('ended');
        expect(select(ended, observe(ended, 9_000))).toEqual({ type: 'stop', reason });
        const late: Receipt[] = [
          ...trace.map((entry) => entry.receipt),
          alarm('combat', true, 1),
          { type: 'retry', token: before.token, at: 9_000 },
          ending('manual', 9_500),
        ];
        for (const receipt of late) expect(advance(ended, receipt, everySlot)).toBe(ended);
      }
    }
  });

  it('ends a paused or suspended order', () => {
    const state = open(shuttle);
    const paused = advance(state, refused('load', state.token, START), everySlot);
    const suspended = advance(state, alarm('combat', true, 1), everySlot);
    for (const blocked of [paused, suspended]) {
      expect(advance(blocked, ending('destroyed'), everySlot).status).toBe('ended');
    }
  });

  it('ignores an ending for another ship or an older revision', () => {
    const state = open(shuttle);
    expect(advance(state, ending('manual', START, 2), everySlot)).toBe(state);
    expect(advance(state, ending('manual', START, Number.NaN), everySlot)).toBe(state);
    expect(
      advance(
        state,
        { type: 'end', reason: 'destroyed', ship: 'other', revision: 3, at: START },
        everySlot,
      ),
    ).toBe(state);
  });

  it('derives the ending from observed facts in a fixed priority', () => {
    const state = open(shuttle);
    const cases: [Partial<Observed>, EndReason][] = [
      [{ destroyed: true, owner: 'rival', revision: 4 }, 'destroyed'],
      [{ owner: 'rival', revision: 4 }, 'captured'],
      [{ revision: 4 }, 'manual'],
    ];
    for (const [facts, reason] of cases) {
      const action = select(state, observe(state, START, facts));
      expect(action).toMatchObject({ type: 'settle', receipt: { type: 'end', reason } });
      if (action.type !== 'settle') throw new Error('Expected a settled ending');
      expect(advance(state, action.receipt, everySlot)).toMatchObject({ status: 'ended', reason });
    }
  });

  it('waits when the observation is stale or belongs to another ship', () => {
    const state = open(shuttle);
    const cases: Partial<Observed>[] = [
      { revision: 2, destroyed: true },
      { revision: Number.NaN },
      { ship: 'other', destroyed: true },
    ];
    for (const facts of cases) {
      expect(select(state, observe(state, START, facts))).toEqual({
        type: 'wait',
        reason: 'unusable-observation',
        until: null,
      });
    }
  });
});

describe('corrupted state', () => {
  it('reports a position outside the route', () => {
    const state: OpenState = { ...open(shuttle), position: 99 };
    expect(() => currentStep(state)).toThrow(RangeError);
  });
});
