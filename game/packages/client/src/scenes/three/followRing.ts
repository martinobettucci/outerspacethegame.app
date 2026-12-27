/** @spec docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 | docs/MANUAL_PLAN.md §10.131 */
/** What both views of the chart show when a captain takes or leaves the
 * following of a craft. The timing is written here, and only here. */

/** Milliseconds, and the width of the ring where it starts or ends its travel. */
export const FOLLOW_MOTION = {
  /** The chart glides to the craft. */
  glide: 650,
  /** The ring closes on the craft, then rests and fades. */
  close: 700,
  rest: 450,
  /** The ring opens and fades. */
  open: 650,
  /** Reduced motion: the ring is simply there, this long. */
  still: 1100,
  wide: 3.4,
} as const;

export interface RingFrame {
  scale: number;
  alpha: number;
}

const unit = (value: number) => Math.min(1, Math.max(0, value));
const easeOut = (value: number) => 1 - (1 - value) ** 3;

export const ringLife = (on: boolean, still: boolean) =>
  still ? FOLLOW_MOTION.still : on ? FOLLOW_MOTION.close + FOLLOW_MOTION.rest : FOLLOW_MOTION.open;

/** The ring at one instant, or null once it has gone. */
export function ringFrame(on: boolean, elapsed: number, still: boolean): RingFrame | null {
  if (elapsed >= ringLife(on, still)) return null;
  if (still) return { scale: 1, alpha: 1 };
  const reach = FOLLOW_MOTION.wide - 1;
  if (!on) {
    const share = unit(elapsed / FOLLOW_MOTION.open);
    return { scale: 1 + reach * easeOut(share), alpha: 1 - share };
  }
  if (elapsed < FOLLOW_MOTION.close) {
    const share = unit(elapsed / FOLLOW_MOTION.close);
    return { scale: 1 + reach * (1 - easeOut(share)), alpha: 0.35 + 0.65 * share };
  }
  return { scale: 1, alpha: 1 - unit((elapsed - FOLLOW_MOTION.close) / FOLLOW_MOTION.rest) };
}

/** Share of the way already covered by the chart on its way to the craft. */
export const glideShare = (elapsed: number) => easeOut(unit(elapsed / FOLLOW_MOTION.glide));

/** A glide starts where the chart is and ends where the craft is now: the craft
 * may move meanwhile. */
export interface Glide {
  x: number;
  y: number;
  since: number;
}
export function glideStep(glide: Glide, target: { x: number; y: number }, now: number) {
  const share = glideShare(now - glide.since);
  return {
    x: glide.x + (target.x - glide.x) * share,
    y: glide.y + (target.y - glide.y) * share,
    done: share >= 1,
  };
}

/** Screen place and size of the followed craft, asked at every frame. */
export type RingSpot = () => { x: number; y: number; r: number } | null;

/** The one ring of a view, drawn over its canvas. */
export function followRing(mount: HTMLElement) {
  const ring = mount.ownerDocument.createElement('i');
  ring.className = 'chart-follow-ring';
  ring.setAttribute('aria-hidden', 'true');
  ring.hidden = true;
  mount.append(ring);
  let frame = 0;
  function stop() {
    cancelAnimationFrame(frame);
    ring.hidden = true;
  }
  return {
    play(on: boolean, spot: RingSpot, still: boolean) {
      stop();
      const started = performance.now();
      ring.dataset.follow = on ? 'on' : 'off';
      const draw = () => {
        const state = ringFrame(on, performance.now() - started, still);
        const at = state && spot();
        if (!state || !at) return stop();
        const radius = Math.max(18, at.r + 8) * state.scale;
        ring.style.width = ring.style.height = 2 * radius + 'px';
        ring.style.transform = 'translate(' + (at.x - radius) + 'px,' + (at.y - radius) + 'px)';
        ring.style.opacity = String(state.alpha);
        ring.hidden = false;
        frame = requestAnimationFrame(draw);
      };
      draw();
    },
    stop,
    dispose() {
      stop();
      ring.remove();
    },
  };
}
