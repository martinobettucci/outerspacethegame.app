/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
import { useEffect, useRef, useState } from 'react';
import type { BourseTrip } from '@atg/shared';
import type { FreightPhase } from '../scenes/three/freightCell';
import type { mountCradle } from '../scenes/three/freightMonitor';
import { useMarket, worldName, type Review } from './instruments';

type Booking = Extract<Review, { trip: BourseTrip }>;

export function freightPhase({ trip, kind }: Booking, confirmed: boolean): FreightPhase {
  if (confirmed) {
    if (kind === 'deliver') return 'delivered';
    if (kind === 'load') return 'loaded';
    if (kind === 'accept') return 'reserved';
    return 'available';
  }
  return trip.status === 'aboard' ? 'loaded' : trip.status === 'accepted' ? 'reserved' : 'available';
}

export function CargoMonitor({ item, confirmed }: { item: Booking; confirmed: boolean }) {
  const { desk, t } = useMarket();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, lose] = useState(false);
  const monitor = useRef<ReturnType<typeof mountCradle>>();
  const phase = freightPhase(item, confirmed);
  const latest = useRef(phase);
  useEffect(() => {
    latest.current = phase;
    monitor.current?.set(phase);
  }, [phase]);
  useEffect(() => {
    const display = canvas.current;
    if (!display || failed || !('IntersectionObserver' in window)) return;
    let active = true;
    const fallback = () => {
      if (active) lose(true);
    };
    void import('../scenes/three/freightMonitor')
      .then(({ mountCradle }) => {
        if (active) monitor.current = mountCradle(display, latest.current, fallback);
      })
      .catch(fallback);
    return () => {
      active = false;
      monitor.current?.close();
      monitor.current = undefined;
    };
  }, [failed]);
  const { from, to } = item.trip;
  // A split leaves a different parcel on the ground. The illustration
  // describes the load being handled, never an inferred remaining weight.
  const state =
    phase === 'loaded'
      ? t.aboard
      : phase === 'delivered'
        ? t.landed
        : phase === 'reserved'
          ? t.accepted
          : confirmed
            ? item.kind === 'offer'
              ? t.offered
              : t.ready
            : t[item.trip.status];
  return (
    <figure className="b4-gantry" data-phase={phase}>
      {!failed && <canvas ref={canvas} aria-hidden="true" width={560} height={292} />}
      <figcaption>
        <bdi>{worldName(desk, from.bodyId, t, from.name)}</bdi>
        <span>
          {t.to} <bdi>{worldName(desk, to.bodyId, t, to.name)}</bdi>
        </span>
        <strong>{state}</strong>
      </figcaption>
    </figure>
  );
}
