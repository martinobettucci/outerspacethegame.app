/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/DESIGN_SYSTEM_APP.md §14.148 | docs/MANUAL_PLAN.md §10.126 */
/** @spec docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/GAME_BOOK.md §6/§14/§22 | docs/FLIGHT.md §9 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
import { gameNow } from '../hooks/devClock';
import { tankInFlight } from './courseTurn';
import { converterTank, forecastConversion, junkScoop, localeFor, resourceName, totalFuelUnits, type Language, type ProcessShip } from '@atg/shared';
import type { ShipView } from '../api';
import { useTimeBasis } from '../hooks/durations';
import { helmLabels } from '../i18n/helmLabels';
import { useLanguage } from '../i18n/session';

export function processShip(ship: ShipView, now = gameNow()): ProcessShip {
  // In flight a system burns only what the trip leaves free (O2.52).
  const flight = tankInFlight(ship, now);
  const unearned = flight && totalFuelUnits(flight.unburned) > 0 ? ship.mission!.payment!.scoop?.unearned ?? 0 : 0;
  return {
    containers: ship.containers,
    cargo: ship.cargo,
    itemCargo: ship.itemCargo,
    vehicleContainers: ship.vehicleContainers ?? 0,
    ...(flight ? converterTank(flight, ship.fuelType, ship.tankU, unearned)
      : { fuel: totalFuelUnits(ship.fuel), tank: ship.tankU }),
    hull: ship.hull,
  };
}

function quantity(lang: Language, value: number, unit: string) {
  // A trace must not read as nothing.
  const shown = value > 0 && value < 0.01 ? '<' + (0.01).toLocaleString(localeFor(lang))
    : value.toLocaleString(localeFor(lang), { maximumFractionDigits: 2 });
  return shown + ' ' + unit;
}

/** What the order delivers with today's load, and what finds no room. */
export function ConversionForecastPanel({ ship, itemKey, runPct, direction }: {
  ship: ShipView;
  itemKey: string;
  runPct: number;
  direction: 'forward' | 'reverse';
}) {
  const lang = useLanguage();
  const legends = helmLabels[lang];
  const scale = useTimeBasis() ?? 1;
  const state = ship.conversions[itemKey];
  // The fleet reply carries the hold of the last settlement.
  const since = state && !state.workId && !state.processEndsAtMs && {
    runPct: state.runPct,
    direction: state.direction === 'reverse' ? 'reverse' as const : 'forward' as const,
    hours: Math.max(0, gameNow() - state.startedAtMs) * scale / 3_600_000,
  };
  const batch = state?.workId ? ship.aboard?.cargo.queue.find(w => w.id === state.workId) : undefined;
  if (state?.workId && !batch) return null;
  const forecast = forecastConversion(
    itemKey, { runPct, direction, batch, running: !!state?.processEndsAtMs, ...(since && { since }) }, processShip(ship));
  if (!forecast) return null;
  const name = (key: string) =>
    key === 'fuel' ? legends.fuelOutput : key === 'hp_pct' ? legends.hullOutput : resourceName(lang, key);
  const unit = (key: string) => (key === 'fuel' ? 'u' : key === 'hp_pct' ? '%' : 'T');
  if (forecast.missing.length)
    return (
      <p className="cmd-gear-unavailable" data-forecast="missing">
        {legends.batchMissing}{' '}
        {forecast.missing.map(({ key, tons }) => name(key) + (tons ? ' ' + quantity(lang, tons, 'T') : '')).join(', ')}
      </p>
    );
  if (!forecast.outputs.length)
    return runPct > 0 ? <p className="cmd-gear-unavailable" data-forecast="full">{legends.nothingToFill}</p> : null;
  return (
    // A running system changes with the clock. Announce choices, not every reading.
    <div className="cmd-output-forecast" aria-live={since && since.runPct > 0 ? 'off' : 'polite'} data-forecast={forecast.clipped ? 'clipped' : 'fits'}>
      <strong>{forecast.mode === 'batch' ? legends.batchForecast : legends.continuousForecast}</strong>
      <dl>
        {forecast.outputs.map(({ key, made, kept }) => (
          <div key={key}>
            <dt>{name(key)}</dt>
            <dd>
              +{quantity(lang, kept, unit(key))}
              {kept < made - 1e-9 && (
                <span className="cmd-gear-unavailable">{legends.outputLost(quantity(lang, made - kept, unit(key)))}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {forecast.clipped && <p className="cmd-gear-unavailable">{legends.makeRoom}</p>}
    </div>
  );
}

/** The collector never loses junk. What has no room stays in the field. */
export function junkIntake(ship: ShipView, available: number, lang: Language) {
  const legends = helmLabels[lang];
  const { load, left } = junkScoop(available, ship.accessories, processShip(ship));
  const tons = (value: number) => quantity(lang, value, 'T');
  if (load <= 1e-9) return { full: true, text: legends.junkHoldFull };
  return { full: false, text: left > 1e-9 ? legends.junkPartial(tons(load), tons(left)) : legends.junkFits(tons(load)) };
}
