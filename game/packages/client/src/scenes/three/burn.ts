/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
export interface Burn {
  heat: number;
  thrust: number;
  brake: number;
  rise: number;
  roll: number;
  pitch: number;
  surge: number;
  yaw: number;
  phase: 'cold' | 'hover' | 'preheat' | 'launch' | 'cruise' | 'brake' | 'settle';
}
type Status = 'parked' | 'hover' | 'flight' | 'coast' | 'guest';

const TAU = Math.PI * 2;
const SETTLE = 5; // seconds the caller stays in 'coast'
/** Pose at touchdown, reached with zero velocity. Shared by 'flight' and 'coast'. */
const ARRIVAL = { heat: 0.8, rise: 0.045, roll: -0.012, pitch: -0.04, surge: 0.3 } as const;

/** NaN resolves to lo, infinities to the nearest limit. */
const clamp = (x: number, lo: number, hi: number): number => (x > lo ? Math.min(x, hi) : lo);
const fract = (x: number): number => x - Math.floor(x);

/** Quintic step: first and second derivatives vanish at both ends. */
function smooth(x: number): number {
  const u = clamp(x, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
}
const span = (x: number, from: number, to: number): number => smooth((x - from) / (to - from));

/** Band-limited drift in [-1, 1]; incommensurate sines avoid a visible loop. */
function wander(t: number, seed: number, channel: number, rate: number): number {
  const w = rate * (0.85 + 0.3 * fract(seed * 7.9 + channel * 0.37));
  const at = (n: number): number => TAU * fract(seed * (13.7 + n * 5.3) + (channel * 3 + n) * 0.618034);
  return (
    0.5 * Math.sin(w * t + at(0)) +
    0.3 * Math.sin(w * 1.618 * t + at(1)) +
    0.2 * Math.sin(w * 0.414 * t + at(2))
  );
}

/** Removes the last exponential residue so rest is exactly zero at SETTLE. */
const fade = (t: number): number => 1 - span(t, 3.2, SETTLE);
/** Critically damped release: 1 at t=0 with zero slope. */
const relax = (t: number, k: number): number => (1 + k * t) * Math.exp(-k * t) * fade(t);
/** Underdamped spring released from 1 at zero velocity. */
const spring = (t: number, k: number, w: number): number =>
  Math.exp(-k * t) * (Math.cos(w * t) + (k / w) * Math.sin(w * t)) * fade(t);

function finish(b: Burn, reduced: boolean): Burn {
  const angle = (x: number): number => (reduced ? 0 : clamp(x, -0.139, 0.139));
  return {
    heat: clamp(b.heat, 0, 1),
    thrust: clamp(b.thrust, 0, 1),
    brake: clamp(b.brake, 0, 1),
    rise: reduced ? 0 : clamp(b.rise, 0, 0.08),
    surge: reduced ? 0 : clamp(b.surge, -0.38, 0.38),
    roll: angle(b.roll),
    pitch: angle(b.pitch),
    yaw: angle(b.yaw),
    phase: b.phase,
  };
}

const still = (phase: Burn['phase']): Burn => ({
  heat: 0,
  thrust: 0,
  brake: 0,
  rise: 0,
  roll: 0,
  pitch: 0,
  surge: 0,
  yaw: 0,
  phase,
});

function hover(t: number, seed: number): Burn {
  return {
    ...still('hover'),
    rise: 0.009 * (1 + wander(t, seed, 0, 0.5)),
    surge: 0.02 * wander(t, seed, 1, 0.3),
    roll: 0.009 * wander(t + 1.5, seed, 2, 0.4), // same signal, earlier: bank leads yaw
    yaw: 0.005 * wander(t, seed, 2, 0.4),
    pitch: 0.005 * wander(t, seed, 3, 0.45),
  };
}

function flight(
  t: number,
  seed: number,
  side: number,
  amp: number,
  d: number,
  e: number,
  calm: boolean,
): Burn {
  // Stage lengths use real seconds, shrinking proportionally on short hops.
  const ready = Math.min(1.2, 0.12 * d);
  const lit = ready + Math.min(2.4, 0.22 * d);
  const steady = lit + Math.min(3, 0.2 * d);
  const q = 1 - (d - e) / Math.min(3.2, 0.28 * d); // braking progress, exactly 1 at arrival

  const warm = span(e, 0, ready);
  const up = span(e, ready, lit);
  const ease = span(e, lit, steady);
  const cut = span(q, 0, 0.55);
  const retro = span(q, 0.15, 0.5) * (1 - span(q, 0.7, 1));
  const over = smooth(q);

  const hang = warm * (1 - up); // hull held back and off-aim until thrust builds
  const push = up * (1 - cut);
  const gate = ease * (1 - cut); // cruise-only motion, zero at both ends
  const power = 0.55 + 0.45 * amp;
  const turbine = calm ? 0 : wander(t, seed, 4, 5);

  return {
    heat: warm * (1 - (1 - ARRIVAL.heat) * 0.5 * (ease + cut)),
    thrust: power * push * (1 - ease * (0.34 - 0.03 * turbine)),
    brake: power * retro,
    rise:
      amp *
      (0.05 * push * (1 - 0.5 * ease) +
        ARRIVAL.rise * over +
        0.006 * gate * (1 + wander(t, seed, 0, 0.6))),
    surge:
      amp *
      (-0.24 * hang +
        0.12 * up * (1 - ease) +
        ARRIVAL.surge * over +
        0.02 * gate * wander(t, seed, 1, 0.5)),
    roll:
      amp * (side * (0.06 * hang + ARRIVAL.roll * over) + 0.012 * gate * wander(t + 1.2, seed, 2, 0.5)),
    yaw: amp * (side * 0.05 * hang + 0.006 * gate * wander(t, seed, 2, 0.5)),
    pitch:
      amp *
      (0.085 * push * (1 - 0.75 * ease) + ARRIVAL.pitch * over + 0.006 * gate * wander(t, seed, 3, 0.6)),
    phase: e < ready ? 'preheat' : e < lit ? 'launch' : q < 0 ? 'cruise' : 'brake',
  };
}

function coast(side: number, amp: number, t: number): Burn {
  if (t >= SETTLE) return still('cold');
  const sway = amp * spring(t, 1.2, 3.6);
  return {
    ...still('settle'),
    heat: ARRIVAL.heat * relax(t, 1.25), // stays hot after cutoff, then cools
    rise: ARRIVAL.rise * amp * relax(t, 2) * Math.cos(2.4 * t) ** 2, // soft contact, never below rest
    surge: ARRIVAL.surge * sway,
    pitch: ARRIVAL.pitch * sway,
    roll: ARRIVAL.roll * side * sway,
  };
}

/**
 * Pure and stateless. +pitch is nose up, +surge is toward the nose; offsets are visual only.
 * `duration` and `elapsed` are never warped, so authoritative position remains the caller's.
 */
export function sampleBurn(
  seconds: number,
  seed: number,
  duration: number,
  elapsed: number,
  status: Status,
  reduced: boolean,
): Burn {
  const t = Number.isFinite(seconds) ? seconds : 0;
  const s = clamp(seed, 0, 1);
  const d = clamp(duration, 0.1, 1e9);
  const amp = d / (d + 4); // bounds visual speed as duration approaches zero
  const side = (s < 0.5 ? -1 : 1) * (0.7 + 0.3 * fract(s * 17));
  switch (status) {
    case 'hover':
      return finish(hover(t, s), reduced);
    case 'flight':
      return finish(flight(t, s, side, amp, d, clamp(elapsed, 0, d), reduced), reduced);
    case 'coast':
      return finish(coast(side, amp, clamp(elapsed, 0, SETTLE)), reduced);
    case 'parked':
    case 'guest':
      return still('cold');
  }
}
