/** @spec docs/BACKLOG.md#O2-19 | docs/FLIGHT.md §17 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §2 | docs/DESIGN_SYSTEM_APP.md §14.34 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §10.13 */
import type { GalaxyBody, ShipView } from '../api';
import { Switch, Analog } from './Hardware';
import { COLLECTOR_STEP, WORK_MAX, approachRates } from './solarFix';
import { Sun } from 'lucide-react';
import './solarApproach.css';

interface Props {
  star: GalaxyBody;
  ship: ShipView;
  working: boolean;
  radius: number;
  busy: boolean;
  onMode: (enabled: boolean) => void;
  onSet: (radius: number) => void;
}

export function SolarApproach({ star, ship, working, radius, busy, onMode, onSet }: Props) {
  const { wear, yieldPerDay } = approachRates(radius);
  const compatible = star.starFuelType === ship.fuelType;
  return (
    <section className="working-sun" aria-label="Stellar approach">
      <label>
        <Switch disabled={busy} checked={working} onChange={(e) => onMode(e.currentTarget.checked)} />
        <b>Collector approach</b>
        <span>{working ? 'OPEN SPACE' : 'ORBIT'}</span>
      </label>
      {star.flaring && (
        <strong>
          <Sun size={15} aria-hidden /> Flare · A blast can destroy this ship at any working distance.
        </strong>
      )}
      {working ? (
        <>
          <div className="collector-slide">
            <Analog
              kind="horizontal"
              min={COLLECTOR_STEP}
              step={COLLECTOR_STEP}
              max={WORK_MAX}
              value={radius}
              disabled={busy}
              name="Working distance"
              formatted={radius.toFixed(2) + ' pc'}
              onValue={onSet}
            />
            <output>{radius.toFixed(2)} pc</output>
          </div>
          <div className="working-readings" aria-live="polite">
            <span>
              Gross · {star.starFuelType} <b>{yieldPerDay.toFixed(2)} u/d</b>
            </span>
            <span data-low={wear > 0}>
              Heat{' '}
              <b>
                {wear > 0 ? '−' : ''}
                {wear.toFixed(1)} HP/d
              </b>
            </span>
          </div>
          <small>
            {compatible
              ? 'Free-space stop. Choose Harvest after arrival.'
              : 'Incompatible tank. This ship needs ' + ship.fuelType + '.'}
          </small>
        </>
      ) : (
        <small>Direct flight enters orbit. Switch on to stop within collection range.</small>
      )}
    </section>
  );
}
