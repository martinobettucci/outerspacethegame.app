/** @spec docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/GAME_BOOK.md §6/§14/§22 | docs/FLIGHT.md §9 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
import { forecastConversion, junkScoop, localeFor, resourceName, totalFuelUnits, type Language, type ProcessShip } from '@atg/shared';
import type { ShipView } from '../api';
import { useTimeBasis } from '../hooks/durations';
import { helmLabels } from '../i18n/helmLabels';
import { useLanguage } from '../i18n/session';

export function processShip(ship: ShipView): ProcessShip {
  return {
    containers: ship.containers,
    cargo: ship.cargo,
    itemCargo: ship.itemCargo,
    vehicleContainers: ship.vehicleContainers ?? 0,
    fuel: totalFuelUnits(ship.fuel),
    tank: ship.tankU,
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
  const since = state && !state.processEndsAtMs && {
    runPct: state.runPct,
    direction: state.direction === 'reverse' ? 'reverse' as const : 'forward' as const,
    hours: Math.max(0, Date.now() - state.startedAtMs) * scale / 3_600_000,
  };
  const forecast = forecastConversion(
    itemKey, { runPct, direction, running: !!state?.processEndsAtMs, ...(since && { since }) }, processShip(ship));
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
