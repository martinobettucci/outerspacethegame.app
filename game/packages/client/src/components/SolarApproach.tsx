/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2-19 | docs/FLIGHT.md §17 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §2 | docs/DESIGN_SYSTEM_APP.md §14.34 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §10.13 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { bridgeLabels } from '../i18n/bridgeLabels';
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
  const legends = bridgeLabels[usePanelLanguage()];
  const { wear, yieldPerDay } = approachRates(radius);
  const compatible = star.starFuelType === ship.fuelType;
  return (
    <section className="working-sun" aria-label={legends.stellarApproach}>
      <label>
        <Switch disabled={busy} checked={working} onChange={(e) => onMode(e.currentTarget.checked)} />
        <b>{legends.collectorApproach}</b>
        <span>{working ? legends.openSpace : legends.orbit}</span>
      </label>
      {star.flaring && (
        <strong>
          <Sun size={15} aria-hidden /> {legends.flareABlastCanDestroy}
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
              {legends.gross} {star.starFuelType} <b>{yieldPerDay.toFixed(2)} u/d</b>
            </span>
            <span data-low={wear > 0}>
              {legends.heat}{' '}
              <b>
                {wear > 0 ? '−' : ''}
                {wear.toFixed(1)} {legends.hpD}
              </b>
            </span>
          </div>
          <small>
            {compatible
              ? legends.freeSpaceStopChooseHarvest
              : `${legends.incompatibleTankThisShipNeeds} ` + ship.fuelType + '.'}
          </small>
        </>
      ) : (
        <small>{legends.directFlightEntersOrbitSwitch}</small>
      )}
    </section>
  );
}
