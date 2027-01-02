/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 | docs/DESIGN_SYSTEM.md §§1.5, 6–9 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
/** @spec docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/DESIGN_SYSTEM_APP.md §14.148 | docs/MANUAL_PLAN.md §10.126 */
/** @spec docs/BACKLOG.md#O1-89 | docs/DESIGN_SYSTEM_APP.md §14.5 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109, §14.106 | docs/DAT.md §14.93 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O1-63 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/DESIGN_SYSTEM.md §7 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import { resourceName } from '../i18n/terms';
import { tellChart, type ChartNotice } from '../scenes/chartNotice';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { crewLines, foodsIn, storedLine, supplyName } from '../watch/crewReserves';
import { assessSupplies, formatDays, formatMass, lossDaysApart, massOf } from '../watch/supplyScale';
import { duty } from './CrewBoard';
import {tankLabel,formatMetric} from '../i18n/displayUnits'
import { fleetLabels } from '../i18n/fleetLabels';
import {pressure} from './recovery'
import { lowGauge } from './shipLamps';
import { tankNow } from './courseTurn';
import { TripFuel, tripFuel } from './TripFuel';
import { useGameClock } from '../hooks/useGameClock';
import {Scope} from './RecoveryWatch'
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–10 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { useState, type ReactNode } from 'react';
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §5 */
import { Fuel, Shield, Users } from 'lucide-react';
import {
  crewOutlook,
  crewSize,
  scaleWatch,
  survivalDrainMult,
  debrisLossDays,
  junkWearMost,
  peopleNames,
  PEOPLES,
  SUPPLY_KEYS,
  totalFuelUnits,
  fleeAlarmFraction,
  SURVIVAL_ALARM_FRACTION,
} from '@atg/shared';
import { api, type ApiError, type ShipView, type GalaxyBody } from '../api';
import { useText } from '../i18n/language';
import { Lever } from './Hardware';
import { drawnFigure } from '../i18n/engravings';

export function Meters({ ship: s, bodies }: { ship: ShipView; bodies: GalaxyBody[] }) {
  const t = useText();
  const lang=usePanelLanguage()
  const legends=fleetLabels[lang]
  // In flight the needle follows the distance, every second (O2.52).
  const now = useGameClock();
  const trip = tripFuel(s, now);
  const tank = totalFuelUnits(tankNow(s, now)),
    fuelRate = trip?.burn === 0 ? 0 : s.fuelRatePerDay;
  const { hp, maxHp, wearPerDay } = s.hull;
  const grit = s.hull.kineticPerDay ?? 0, most = junkWearMost(s.accessories);
  const doomed = debrisLossDays(hp, -wearPerDay, grit, most);
  const fed = s.status === 'hovering' && bodies.some((b) => b.owned && b.id === s.hoverBodyId);
  const fuelName=tankLabel(lang,s.hullCategory==='probe'?'mixed':s.fuelType)
  const readout = (label: string, n: number, max: number, unit: string, rate: number, hint: string, detail?: ReactNode) => {
    const pct = Math.min(100, Math.max(0, (100 * n) / max));
    return (
      <section className="helm-gauge" key={label} aria-label={label} data-warning={lowGauge(n, max)}>
        <strong>
          {label === t.galaxy.fuelTitle ? (
            <Fuel size={14} aria-hidden />
          ) : (
            <Shield size={14} aria-hidden />
          )}
          {label}{' '}
          <span>
            {formatMetric(lang,n,'',1)}/{max} {unit}
          </span>
        </strong>
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={Math.min(max, Math.max(0, n))}
        >
          <div style={{ width: pct + '%' }} />
        </div>
        {(rate !== 0 || hint) && (
          <span data-earning={rate > 0}>
            {rate !== 0 &&
              (rate > 0 ? '+' : '') +
                (Math.abs(rate) < 0.01
                  ? drawnFigure(rate.toPrecision(2), lang)
                  : formatMetric(lang,rate,'',label === t.galaxy.fuelTitle && Math.abs(rate) >= 0.1 ? 1 : 2)) +
                ' '}
            {hint}
          </span>
        )}
        {detail}
      </section>
    );
  };
  return (
    <>
      {s.tankU > 0 &&
        readout(
          t.galaxy.fuelTitle,
          tank,
          s.tankU,
          'u ' + fuelName,
          fuelRate,
          fuelRate > 0
            ? t.galaxy.fuelPerDay + ' · ' + t.galaxy.harvesting
            : fuelRate < 0
              ? t.galaxy.fuelPerDay
              : fed
                ? t.galaxy.fuelServedByPlanet
                : '',
          <TripFuel ship={s} now={now} lang={lang} />,
        )}
      {maxHp > 0 &&
        readout(
          t.galaxy.hullTitle,
          hp,
          maxHp,
          legends.hpPlateDetail,
          -wearPerDay,
          wearPerDay > 0
            ? (lang==='fr'?legends.hpD:'HP/day')+' · ' + (doomed !== null ? legends.debrisCanDestroy(formatDays(doomed, lang))
                : Math.min(grit, most) > wearPerDay - 1e-9 ? legends.debrisWearing : t.galaxy.hullWearing)
            : wearPerDay < 0
              ? (lang==='fr'?legends.hpD:'HP/day')+' · ' + t.galaxy.hullRepairing
              : '',
        )}
    </>
  );
}

export function LifeSupport({
  ship,
  refresh,
  feedback,
}: {
  ship: ShipView;
  refresh: () => Promise<void>;
  feedback: (message: ChartNotice) => void;
}) {
  const lang=usePanelLanguage()
  const legends=fleetLabels[lang]
  const days=lang==='fr'?'j':'d'
  const ration=(n:number)=>Number(n.toFixed(2)).toLocaleString(lang,{maximumFractionDigits:2});
  const t = useText();
  const [busy, wait] = useState(false);
  if (!ship.crewCount) return null;
  const rack=pressure(ship);
  // The crew key beside this block counts the people aboard.
  const counted = duty(ship) > 0 && !ship.custody;
  const saving = survivalDrainMult(ship.accessories);
  const { readings } = assessSupplies(ship.survival, ship.crewPeople, saving);
  const lines = rack ? crewLines(lang, rack.outlook, ship.survival) : [];
  // Nobody can load a ship in the warehouse: it says how to bring it out instead.
  if (ship.status === 'warehoused' && !ship.custody && !ship.retrievesAt && lines[0] && lines[0].tone !== 'plain') lines[0] = storedLine(lang);
  const { watch } = ship.survival;
  const drawn = watch ? crewOutlook(ship.survival, scaleWatch(watch, saving)).draw : null;
  const daily = drawn ? SUPPLY_KEYS.reduce((sum, key) => sum + drawn[key], 0) : 0;
  const armed = ship.fleeArmed;
  const threshold = Math.round(100 * fleeAlarmFraction(ship.accessories, SURVIVAL_ALARM_FRACTION));
  const command = armed ? t.galaxy.fleeToggleDisarm : t.galaxy.fleeToggleArm;
  const served = ship.followShipId || ship.dockedBodyId || ship.hoverBodyId;
  async function toggle() {
    if (busy) return;
    wait(true);
    try {
      await api.setFleePolicy(ship.id, !armed);
      feedback(tellChart('line', 'fleeUpdated'));
      await refresh();
    } catch (cause) {
      feedback(tellChart('failed', cause));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="helm-life" aria-label={t.galaxy.survivalTitle}>
      <strong>
        <Users size={14} aria-hidden />
        {t.galaxy.survivalTitle}
      </strong>
      {rack&&<Scope rack={rack}/>}
      <p>
        {!counted && <>{ship.crewCount} {ship.crewCount === 1 ? legends.crewOne : legends.crew}{' '}</>}
        {PEOPLES.filter((people) => ship.crewPeople[people] > 0)
          .map((people) => `${peopleNames[lang][people]} × ${ship.crewPeople[people]}`).join(' · ')}
      </p>
      <ul className="helm-stores" role="list">
        {readings.map(({ key, grams, days: left }) => (
          <li key={key} data-empty={grams === 0} data-supply={key}>
            <span>{supplyName(lang, key)}</span>
            <span>{grams === null ? legends.legacyAir : formatMass(grams, lang)}</span>
            <b>{left === null ? '—' : formatDays(left, lang)}</b>
            {key === 'food' && (grams ?? 0) > 0 && (
              <small>{foodsIn(ship.survival).map(([food, tonnes]) => `${supplyName(lang, food)} ${massOf(tonnes, lang)}`).join(' · ')}</small>
            )}
          </li>
        ))}
      </ul>
      {lines.map(({ tone, text }) => {
        const until = tone === 'plain' ? lossDaysApart(rack?.outlook.next ?? null, readings, lang) : null;
        return <p key={text} className="helm-loss" data-tone={tone}>
          {text}{until && ' · ' + until}
        </p>;
      })}
      {rack&&<p className="watch-reference">{legends.refillTarget} {ration(rack.nominal)} {days}{rack.extra>.005?' · +'+ration(rack.extra)+` ${legends.dInReserve}`:''}{armed?` ${legends.returnAt} `+ration(rack.alarm)+' '+days:''}</p>}
      <span>
        {watch && crewSize(watch) > 0
          ? '−' + massOf(daily, lang) + '/' + days + ' · ' +
            (crewSize(watch) < ship.crewCount ? legends.hostFeedsTheRest : t.galaxy.survivalDraining)
          : served
            ? t.galaxy.survivalIdle
            : legends.storesOnStandby}
      </span>
      <button
        type="button"
        className="helm-toggle"
        disabled={busy || !!ship.custody}
        onClick={toggle}
        aria-label={command}
        title={command}
        aria-pressed={armed}
      >
        <Lever on={armed} />
        <span>{armed ? legends.autoFleeHomeArmed + threshold + legends.alarm : t.galaxy.fleeDisarmed}</span>
      </button>
    </section>
  );
}
