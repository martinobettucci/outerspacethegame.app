/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/**
 * Deterministic state machine for the standing orders of one ship.
 *
 * select() proposes at most one action for the current wake.
 * advance() folds one receipt into the next state.
 * Both functions are pure. Times are integer milliseconds on the simulation clock.
 */

export type FlightToken = {
  ship: string;
  owner: string;
  revision: number;
  sequence: number;
  due: number;
};

export type Token = Readonly<FlightToken>;

export type CargoLine = { readonly good: string; readonly amount: number };
export type Manifest = readonly CargoLine[];

export type ShuttleOrder = {
  readonly kind: 'shuttle';
  readonly home: string;
  readonly destination: string;
  readonly outbound: Manifest;
  /** Cargo for the way home. Null skips the return load. */
  readonly backhaul: Manifest | null;
};

export type PatrolOrder = {
  readonly kind: 'patrol';
  /** Two to six targets, visited in order and repeated without landing. */
  readonly targets: readonly string[];
};

export type Order = ShuttleOrder | PatrolOrder;

/** Work the host performs inside one transaction. Launching a flight is the paid effect. */
export type Effect =
  | { readonly kind: 'load'; readonly place: string; readonly cargo: Manifest }
  | { readonly kind: 'fly'; readonly to: string }
  | { readonly kind: 'land'; readonly place: string }
  | { readonly kind: 'unload'; readonly place: string };

/** A fact the host observes. The machine never requests it as work. */
export type Arrival = { readonly kind: 'arrive'; readonly place: string };

export type Step = Effect | Arrival;
export type StepKind = Step['kind'];

export type AlarmName = 'emergency' | 'combat';
export type Alarm = { readonly active: boolean; readonly serial: number };
export type EndReason = 'manual' | 'captured' | 'destroyed';

export type Pause = {
  readonly cause: 'refused' | 'invalid-arrival' | 'invalid-slot';
  readonly detail: string;
  readonly at: number;
};

type Progress = {
  readonly order: Order;
  /** Index into routeOf(order). */
  readonly position: number;
  /** Number of completed laps. */
  readonly cycle: number;
  /** Identity and earliest date of the next wake. */
  readonly token: Token;
};

export type OpenState = Progress & {
  readonly status: 'open';
  /** Token that paid for the flight in progress, or null outside a flight. */
  readonly flight: Token | null;
  readonly pause: Pause | null;
  readonly alarms: Readonly<Record<AlarmName, Alarm>>;
};

export type EndedState = Progress & {
  readonly status: 'ended';
  readonly reason: EndReason;
  readonly endedAt: number;
};

export type OrderState = OpenState | EndedState;
export type Phase = 'active' | 'paused' | 'suspended' | 'ended';

export type Mission = {
  /** Token of the fly action that created this mission. */
  readonly token: Token;
  readonly status: 'flying' | 'arrived';
  readonly arrivesAt: number;
};

/** Consistent snapshot read by the host in the same transaction as the effect. */
export type Observed = {
  readonly now: number;
  readonly ship: string;
  readonly owner: string;
  readonly revision: number;
  readonly destroyed: boolean;
  readonly emergency: boolean;
  readonly combat: boolean;
  readonly mission: Mission | null;
};

type Stamp = { readonly token: Token; readonly at: number };

export type DoneReceipt =
  | (Stamp & { readonly type: 'done'; readonly step: 'fly'; readonly arrivesAt: number })
  | (Stamp & { readonly type: 'done'; readonly step: Exclude<StepKind, 'fly'> });

export type RefusedReceipt = Stamp & {
  readonly type: 'refused';
  readonly step: StepKind;
  readonly detail: string;
};

export type RetryReceipt = Stamp & { readonly type: 'retry' };

export type AlarmReceipt = {
  readonly type: 'alarm';
  readonly alarm: AlarmName;
  readonly active: boolean;
  /** Strictly increasing per alarm name, starting at 1. */
  readonly serial: number;
  readonly ship: string;
  readonly revision: number;
  readonly at: number;
};

export type EndReceipt = {
  readonly type: 'end';
  readonly reason: EndReason;
  readonly ship: string;
  readonly revision: number;
  readonly at: number;
};

export type Receipt = DoneReceipt | RefusedReceipt | RetryReceipt | AlarmReceipt | EndReceipt;

export type WaitReason =
  | 'unusable-observation'
  | 'paused'
  | 'not-due'
  | 'awaiting-arrival'
  | 'ship-in-flight'
  | 'suspended';

export type Action =
  /** Run this effect in a transaction, then record its receipt. */
  | {
      readonly type: 'perform';
      readonly effect: Effect;
      readonly token: Token;
      readonly effectiveAt: number;
    }
  /** Record this established fact. No effect runs and nothing is charged. */
  | { readonly type: 'settle'; readonly receipt: Receipt }
  /** Sleep until the date, or until an external event when the date is null. */
  | { readonly type: 'wait'; readonly reason: WaitReason; readonly until: number | null }
  /** Drop every remaining wake for this order. */
  | { readonly type: 'stop'; readonly reason: EndReason };

/** Returns the first scheduled date strictly after the given date. */
export type NextSlot = (after: number) => number;

export type OrderIssue =
  | 'invalid-token'
  | 'invalid-place'
  | 'same-place'
  | 'invalid-cargo'
  | 'target-count'
  | 'not-at-home';

export type CreateResult =
  | { readonly ok: true; readonly state: OpenState }
  | { readonly ok: false; readonly issues: readonly OrderIssue[] };

export const MIN_TARGETS = 2;
export const MAX_TARGETS = 6;

const STEPS_PER_TARGET = 2;
const QUIET: Alarm = { active: false, serial: 0 };

function isInstant(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

function isName(value: string): boolean {
  return value.length > 0 && value === value.trim();
}

function isManifest(manifest: Manifest): boolean {
  const goods = new Set(manifest.map((line) => line.good));
  return (
    manifest.length > 0 &&
    goods.size === manifest.length &&
    manifest.every((line) => isName(line.good) && Number.isSafeInteger(line.amount) && line.amount > 0)
  );
}

function isToken(token: Token): boolean {
  return (
    isName(token.ship) &&
    isName(token.owner) &&
    isInstant(token.revision) &&
    isInstant(token.sequence) &&
    isInstant(token.due)
  );
}

export function sameToken(left: Token, right: Token): boolean {
  return (
    left.ship === right.ship &&
    left.owner === right.owner &&
    left.revision === right.revision &&
    left.sequence === right.sequence &&
    left.due === right.due
  );
}

/** Lists every defect that makes an order unusable, independent of the ship. */
export function inspectOrder(order: Order): readonly OrderIssue[] {
  const issues: OrderIssue[] = [];
  if (order.kind === 'shuttle') {
    if (!isName(order.home) || !isName(order.destination)) issues.push('invalid-place');
    if (order.home === order.destination) issues.push('same-place');
    if (!isManifest(order.outbound) || (order.backhaul !== null && !isManifest(order.backhaul))) {
      issues.push('invalid-cargo');
    }
    return issues;
  }

  const { targets } = order;
  if (!targets.every(isName)) issues.push('invalid-place');
  if (targets.length < MIN_TARGETS || targets.length > MAX_TARGETS) {
    issues.push('target-count');
  } else if (targets.some((target, index) => target === targets[(index + 1) % targets.length])) {
    issues.push('same-place');
  }
  return issues;
}

/** Expands an order into the fixed list of steps that form one lap. */
export function routeOf(order: Order): readonly Step[] {
  if (order.kind === 'patrol') {
    return order.targets.flatMap((target): Step[] => [
      { kind: 'fly', to: target },
      { kind: 'arrive', place: target },
    ]);
  }

  const { home, destination, outbound, backhaul } = order;
  const returnLoad: readonly Step[] =
    backhaul === null ? [] : [{ kind: 'load', place: destination, cargo: backhaul }];
  return [
    { kind: 'load', place: home, cargo: outbound },
    { kind: 'fly', to: destination },
    { kind: 'arrive', place: destination },
    { kind: 'land', place: destination },
    { kind: 'unload', place: destination },
    ...returnLoad,
    { kind: 'fly', to: home },
    { kind: 'arrive', place: home },
    { kind: 'land', place: home },
    { kind: 'unload', place: home },
  ];
}

function copyManifest(manifest: Manifest): Manifest {
  return manifest.map((line) => ({ good: line.good, amount: line.amount }));
}

function copyOrder(order: Order): Order {
  if (order.kind === 'patrol') return { kind: 'patrol', targets: [...order.targets] };
  return {
    kind: 'shuttle',
    home: order.home,
    destination: order.destination,
    outbound: copyManifest(order.outbound),
    backhaul: order.backhaul === null ? null : copyManifest(order.backhaul),
  };
}

/**
 * Validates an order and opens its state.
 * A shuttle must start at home. A patrol already at its first target starts with the second.
 */
export function createOrder(order: Order, token: Token, location: string | null): CreateResult {
  const issues: OrderIssue[] = [...inspectOrder(order)];
  if (!isToken(token)) issues.push('invalid-token');
  if (order.kind === 'shuttle' && location !== order.home) issues.push('not-at-home');
  if (issues.length > 0) return { ok: false, issues };

  const atFirstTarget = order.kind === 'patrol' && location === order.targets[0];
  return {
    ok: true,
    state: {
      status: 'open',
      order: copyOrder(order),
      position: atFirstTarget ? STEPS_PER_TARGET : 0,
      cycle: 0,
      token: { ...token },
      flight: null,
      pause: null,
      alarms: { emergency: QUIET, combat: QUIET },
    },
  };
}

/** Returns the step at the current position, including for an ended order. */
export function currentStep(state: OrderState): Step {
  const step = routeOf(state.order)[state.position];
  if (step === undefined) {
    throw new RangeError(`Position ${state.position} is outside the route`);
  }
  return step;
}

/** Summarizes the state for display. Suspension takes precedence over a pause. */
export function phaseOf(state: OrderState): Phase {
  if (state.status === 'ended') return 'ended';
  if (state.alarms.emergency.active || state.alarms.combat.active) return 'suspended';
  return state.pause === null ? 'active' : 'paused';
}

function wait(reason: WaitReason, until: number | null = null): Action {
  return { type: 'wait', reason, until };
}

function settle(receipt: Receipt): Action {
  return { type: 'settle', receipt };
}

function futureOrNull(date: number, now: number): number | null {
  return isInstant(date) && date > now ? date : null;
}

function observedEnding(token: Token, observed: Observed): EndReason | null {
  if (observed.destroyed) return 'destroyed';
  if (observed.owner !== token.owner) return 'captured';
  if (observed.revision > token.revision) return 'manual';
  return null;
}

function selectArrival(state: OpenState, observed: Observed): Action {
  const { mission, now } = observed;
  if (mission === null || state.flight === null || !sameToken(mission.token, state.flight)) {
    return wait('awaiting-arrival');
  }
  if (mission.status === 'flying') {
    return wait('awaiting-arrival', futureOrNull(mission.arrivesAt, now));
  }
  return settle({ type: 'done', step: 'arrive', token: state.token, at: now });
}

/**
 * Chooses the single next action for one wake.
 * Established facts settle during a suspension. New effects stay blocked.
 */
export function select(state: OrderState, observed: Observed): Action {
  if (state.status === 'ended') return { type: 'stop', reason: state.reason };

  const { token } = state;
  const { mission, now } = observed;
  if (
    observed.ship !== token.ship ||
    !isInstant(now) ||
    !isInstant(observed.revision) ||
    observed.revision < token.revision
  ) {
    return wait('unusable-observation');
  }

  const reason = observedEnding(token, observed);
  if (reason !== null) {
    return settle({
      type: 'end',
      reason,
      ship: token.ship,
      revision: token.revision,
      at: now,
    });
  }

  if (state.pause !== null) return wait('paused');
  if (now < token.due) return wait('not-due', token.due);

  const step = currentStep(state);
  if (step.kind === 'arrive') return selectArrival(state, observed);

  if (step.kind === 'fly' && mission !== null && sameToken(mission.token, token)) {
    // The launch committed but its receipt was lost. Recover it without paying again.
    return settle({ type: 'done', step: 'fly', token, at: now, arrivesAt: mission.arrivesAt });
  }

  if (phaseOf(state) === 'suspended' || observed.emergency || observed.combat) {
    return wait('suspended');
  }
  if (mission !== null && mission.status === 'flying') {
    return wait('ship-in-flight', futureOrNull(mission.arrivesAt, now));
  }
  return { type: 'perform', effect: step, token, effectiveAt: now };
}

function isCurrent(state: OpenState, receipt: Stamp): boolean {
  return sameToken(state.token, receipt.token) && isInstant(receipt.at) && receipt.at >= state.token.due;
}

function following(token: Token, due: number): Token {
  return { ...token, sequence: token.sequence + 1, due };
}

function end(state: OpenState, receipt: EndReceipt): OrderState {
  if (
    receipt.ship !== state.token.ship ||
    !isInstant(receipt.revision) ||
    receipt.revision < state.token.revision ||
    !isInstant(receipt.at)
  ) {
    return state;
  }
  return {
    status: 'ended',
    order: state.order,
    position: state.position,
    cycle: state.cycle,
    token: state.token,
    reason: receipt.reason,
    endedAt: receipt.at,
  };
}

function setAlarm(state: OpenState, receipt: AlarmReceipt): OrderState {
  if (
    receipt.ship !== state.token.ship ||
    receipt.revision !== state.token.revision ||
    !isInstant(receipt.at) ||
    !isInstant(receipt.serial) ||
    receipt.serial <= state.alarms[receipt.alarm].serial
  ) {
    return state;
  }
  // The token stays unchanged so a launch already in transaction can still report.
  return {
    ...state,
    alarms: {
      ...state.alarms,
      [receipt.alarm]: { active: receipt.active, serial: receipt.serial },
    },
  };
}

function retry(state: OpenState, receipt: RetryReceipt): OrderState {
  if (state.pause === null || !isCurrent(state, receipt)) return state;
  return { ...state, pause: null, token: following(state.token, receipt.at) };
}

function refuse(state: OpenState, receipt: RefusedReceipt): OrderState {
  if (state.pause !== null || currentStep(state).kind !== receipt.step || !isCurrent(state, receipt)) {
    return state;
  }
  return {
    ...state,
    token: following(state.token, receipt.at),
    pause: { cause: 'refused', detail: receipt.detail, at: receipt.at },
  };
}

function complete(state: OpenState, receipt: DoneReceipt, nextSlot: NextSlot): OrderState {
  if (state.pause !== null || currentStep(state).kind !== receipt.step || !isCurrent(state, receipt)) {
    return state;
  }

  const { at } = receipt;
  const position = state.position + 1;

  if (receipt.step === 'fly') {
    // The flight is paid, so the step always advances. A bad date only pauses the order.
    const dated = isInstant(receipt.arrivesAt);
    return {
      ...state,
      position,
      flight: state.token,
      token: following(state.token, dated ? Math.max(at, receipt.arrivesAt) : at),
      pause: dated ? null : { cause: 'invalid-arrival', detail: 'The arrival date is invalid', at },
    };
  }

  if (position < routeOf(state.order).length) {
    return { ...state, position, flight: null, token: following(state.token, at) };
  }

  const lapped: OpenState = {
    ...state,
    position: 0,
    cycle: state.cycle + 1,
    flight: null,
    token: following(state.token, at),
  };
  if (state.order.kind === 'patrol') return lapped;

  const slot = nextSlot(at);
  if (!isInstant(slot) || slot <= at) {
    return {
      ...lapped,
      pause: { cause: 'invalid-slot', detail: 'The next slot is not a later date', at },
    };
  }
  return { ...lapped, token: following(state.token, slot) };
}

/**
 * Folds one receipt into the state after its transaction succeeded or was refused.
 * An ignored receipt returns the same state reference.
 * nextSlot is called only when a shuttle completes a lap.
 */
export function advance(state: OrderState, receipt: Receipt, nextSlot: NextSlot): OrderState {
  if (state.status === 'ended') return state;
  switch (receipt.type) {
    case 'end':
      return end(state, receipt);
    case 'alarm':
      return setAlarm(state, receipt);
    case 'retry':
      return retry(state, receipt);
    case 'refused':
      return refuse(state, receipt);
    case 'done':
      return complete(state, receipt, nextSlot);
  }
}
