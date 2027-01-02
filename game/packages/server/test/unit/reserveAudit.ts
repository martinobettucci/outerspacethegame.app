/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
/** Milliseconds in one game day of 86400 seconds. */
export const GAME_DAY_MS = 86_400_000;

/** Largest accepted gap between a recorded time and its theoretical time, inclusive. */
export const TIME_TOLERANCE_MS = 1;

/** Largest absolute epoch time supported by ECMAScript dates. */
const MAX_EPOCH_MS = 8_640_000_000_000_000;

export type ClockAudit = {
  /** Game seconds elapsed per real second. */
  scale: number;
  /** Departure time in epoch milliseconds. */
  start: number;
  /** Recorded warning time in epoch milliseconds. */
  alarm: number;
  /** Recorded loss time in epoch milliseconds. */
  loss: number;
  /** Food aboard at departure in tonnes. */
  food: number;
  /** Water aboard at departure in tonnes. */
  water: number;
  /** Air aboard at departure in tonnes. Null marks a legacy voyage without an air constraint. */
  oxygen: number | null;
  /** Number of pilots aboard. */
  crew: number;
  /** Tonnes of food, and equally of water, used by one pilot per game day. */
  daily: number;
  /** Tonnes of air used per tonne of food. */
  airRatio: number;
  /** Resupply ceiling expressed in game days. */
  capacityDays: number;
  /** Share of the resupply ceiling that triggers the warning, from 0 to 1. */
  alarmFraction: number;
};

export type ClockAuditResult = {
  /** Theoretical warning time in epoch milliseconds, or NaN when it cannot be computed. */
  expectedAlarm: number;
  /** Theoretical loss time in epoch milliseconds, or NaN when it cannot be computed. */
  expectedLoss: number;
  /** Every detected problem in a stable order. An empty list means the audit passed. */
  errors: string[];
  /** Tonnes of air left at the theoretical loss time, or null when unavailable. */
  airLeft: number | null;
};

type Projection = {
  expectedAlarm: number;
  expectedLoss: number;
  airLeft: number | null;
};

const POSITIVE_FIELDS = ['scale', 'daily', 'capacityDays'] as const;
const NON_NEGATIVE_FIELDS = ['food', 'water', 'airRatio'] as const;
const OBSERVATION_FIELDS = ['alarm', 'loss'] as const;

function isEpochTime(value: number): boolean {
  return Number.isFinite(value) && Math.abs(value) <= MAX_EPOCH_MS;
}

function isPositive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function isNonNegative(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

function validateModel(input: ClockAudit): string[] {
  const errors: string[] = [];

  if (!isEpochTime(input.start)) {
    errors.push('start must be a valid epoch time in milliseconds');
  }
  for (const field of POSITIVE_FIELDS) {
    if (!isPositive(input[field])) {
      errors.push(`${field} must be a finite positive number`);
    }
  }
  for (const field of NON_NEGATIVE_FIELDS) {
    if (!isNonNegative(input[field])) {
      errors.push(`${field} must be a finite non-negative number`);
    }
  }
  if (!Number.isSafeInteger(input.crew) || input.crew <= 0) {
    errors.push('crew must be a positive integer');
  }
  if (!isNonNegative(input.alarmFraction) || input.alarmFraction > 1) {
    errors.push('alarmFraction must be between 0 and 1');
  }
  if (input.oxygen !== null) {
    if (!isNonNegative(input.oxygen)) {
      errors.push('oxygen must be a finite non-negative number or null');
    } else if (input.airRatio === 0) {
      errors.push('airRatio must be positive when oxygen is measured');
    }
  }

  return errors;
}

function validateObservations(input: ClockAudit): string[] {
  return OBSERVATION_FIELDS.filter((field) => !isEpochTime(input[field])).map(
    (field) => `${field} must be a valid epoch time in milliseconds`,
  );
}

/**
 * Projects the voyage from validated inputs.
 * Reserves are converted to days of autonomy, so the warning threshold becomes
 * capacityDays * alarmFraction and the crew consumption cancels out.
 * Returns null when a result leaves the supported numeric range.
 */
function project(input: ClockAudit): Projection | null {
  const { scale, start, food, water, oxygen, crew, daily, airRatio } = input;
  const foodPerDay = crew * daily;
  if (!isPositive(foodPerDay)) return null;

  let reserveDays = Math.min(food, water) / foodPerDay;
  let airLeft: number | null = null;

  if (oxygen !== null) {
    const airPerDay = foodPerDay * airRatio;
    if (!isPositive(airPerDay)) return null;

    const airDays = oxygen / airPerDay;
    reserveDays = Math.min(reserveDays, airDays);
    airLeft = (airDays - reserveDays) * airPerDay;
    if (!isNonNegative(airLeft)) return null;
  }

  const thresholdDays = input.capacityDays * input.alarmFraction;
  const alarmDays = Math.max(0, reserveDays - thresholdDays);
  const expectedAlarm = start + (alarmDays * GAME_DAY_MS) / scale;
  const expectedLoss = start + (reserveDays * GAME_DAY_MS) / scale;
  if (!isEpochTime(expectedAlarm) || !isEpochTime(expectedLoss)) return null;

  return { expectedAlarm, expectedLoss, airLeft };
}

function compareTime(label: string, actual: number, expected: number): string[] {
  const drift = actual - expected;
  if (Math.abs(drift) <= TIME_TOLERANCE_MS) return [];
  const direction = drift > 0 ? 'late' : 'early';
  return [`${label} observed ${Math.abs(drift).toFixed(3)} ms ${direction}`];
}

function compareObservations(input: ClockAudit, projection: Projection): string[] {
  const { start, alarm, loss } = input;
  const alarmValid = isEpochTime(alarm);
  const lossValid = isEpochTime(loss);
  const errors: string[] = [];

  if (alarmValid) {
    errors.push(...compareTime('alarm', alarm, projection.expectedAlarm));
  }
  if (lossValid) {
    errors.push(...compareTime('loss', loss, projection.expectedLoss));
  }
  if (alarmValid && start - alarm > TIME_TOLERANCE_MS) {
    errors.push('alarm precedes start');
  }
  if (alarmValid && lossValid && alarm - loss > TIME_TOLERANCE_MS) {
    errors.push('loss precedes alarm');
  }

  return errors;
}

/**
 * Compares the recorded warning and loss times with the theoretical voyage clock.
 * The full departure cargo is used, including any surplus above the resupply ceiling.
 * A voyage departing at or below the warning threshold has its warning at departure.
 * The function is pure and reports invalid data through the errors list.
 */
export function auditClock(input: ClockAudit): ClockAuditResult {
  const modelErrors = validateModel(input);
  const errors = [...modelErrors, ...validateObservations(input)];
  const projection = modelErrors.length === 0 ? project(input) : null;

  if (projection === null) {
    if (modelErrors.length === 0) {
      errors.push('theoretical timeline exceeds the supported numeric range');
    }
    return { expectedAlarm: Number.NaN, expectedLoss: Number.NaN, errors, airLeft: null };
  }

  errors.push(...compareObservations(input, projection));
  return { ...projection, errors };
}
