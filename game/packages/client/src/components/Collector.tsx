/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
import { readChart, tellChart, type ChartNotice } from '../scenes/chartNotice';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { fleetLabels } from '../i18n/fleetLabels';
import { useRef, useState } from 'react';
import { Sun } from 'lucide-react';
import {
  HARVEST_D_MAX_HP_PER_DAY,
  HARVEST_D_MAX_PC,
  harvestYieldPerDay,
  harvestHullDamagePerDay,
  hoverIdleFuelUPerDay,
  totalFuelUnits,
} from '@atg/shared';
import { api, type ShipView, type GalaxyBody } from '../api';
import { useText } from '../i18n/language';
import { Display } from './RecoveryWatch';
import { drawFlux } from './harvestTrace';
import './solarApproach.css';
import { routeValue } from '../i18n/issuedNames';

interface Props {
  ship: ShipView;
  bodies: GalaxyBody[];
  refresh: () => Promise<void>;
  notice: (message: ChartNotice) => void;
}

export function collectorTarget(s: ShipView, chart: GalaxyBody[]) {
  return chart
    .filter(
      (b) =>
        b.bodyType === 'star' &&
        (s.harvestingStarId ? b.id === s.harvestingStarId : b.starFuelType === s.fuelType),
    )
    .map((star) => ({ star, d: Math.hypot(s.x - star.x, s.y - star.y) }))
    .filter((p) => p.d < HARVEST_D_MAX_PC)
    .sort((a, b) => a.d - b.d || a.star.id.localeCompare(b.star.id))[0];
}

export function Collector({ ship: s, bodies, refresh, notice }: Props) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const t = useText();
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const collecting = !!s.harvestingStarId;
  const target = collectorTarget(s, bodies);
  const star = target?.star;
  if (!collecting && (!target || s.status !== 'idle' || !s.harvestRig || s.followShipId)) return null;
  const level = totalFuelUnits(s.fuel);
  const capacity = s.tankU;
  const rate = collecting
    ? s.fuelRatePerDay
    : target
      ? harvestYieldPerDay(target.d) - hoverIdleFuelUPerDay(s.hullCategory, s.hullSize)
      : 0;
  const full = level >= capacity - 1e-8;
  const blocked = collecting
    ? ''
    : s.transfer || s.anchoredProbeId
      ? readChart(lang, tellChart('fuelLine'))
      : rate <= 0
        ? readChart(lang, tellChart('tooDim'))
        : full
          ? readChart(lang, tellChart('tankFull'))
          : '';
  const heat = target ? harvestHullDamagePerDay(target.d) : null;
  async function command() {
    if (lock.current || blocked || (!star && !collecting)) return;
    lock.current = true;
    setPending(true);
    try {
      if (collecting) await api.stopHarvest(s.id);
      else await api.startHarvest(s.id, star!.id);
      notice(tellChart('line', collecting ? 'harvestStopped' : 'harvestStarted'));
    } catch (e) {
      notice(tellChart('harvestRefused', e));
    } finally {
      await refresh();
      lock.current = false;
      setPending(false);
    }
  }
  return (
    <section className="flux-panel" aria-label={legends.stellarCollector}>
      <div>
        <b>{collecting ? legends.intake : legends.standby}</b>
        <span>
          {star?.name ?? legends.noSignal}
          {target ? ' · ' + routeValue(target.d, lang, 2) + ' pc' : ''}
        </span>
      </div>
      <Display
        height={78}
        paint={(ctx, tick, still) =>
          drawFlux(ctx, 260, 78, tick, {
            tint: s.fuelType === 'cold' || s.fuelType === 'hot' ? s.fuelType : 'gas',
            collecting,
            still,
            flare: !!star?.flaring,
            rate,
            level,
            capacity,
            heat: heat === null ? 0 : heat / HARVEST_D_MAX_HP_PER_DAY,
          })
        }
      />
      <div>
        <span>
          {legends.tank} {routeValue(level, lang, 2)} / {routeValue(capacity, lang)} u
        </span>
        <b>
          {collecting ? '' : `${legends.ready} `}
          {rate > 0 ? '+' : ''}
          {routeValue(rate, lang, 1)} u/d
        </b>
      </div>
      <div>
        <span>
          {collecting ? legends.hullWear : legends.rigHeat}{' '}
          {collecting ? routeValue(s.hull.wearPerDay, lang, 1) : heat == null ? heat : routeValue(heat, lang, 1)} {legends.hpD}
        </span>
        {star?.flaring && <strong>{legends.flare}</strong>}
      </div>
      {star?.flaring && <small>{legends.leaveTheBlastRadiusTo}</small>}
      <button
        type="button"
        className={'chart-key' + (collecting ? '' : ' chart-key--hot')}
        disabled={pending || !!blocked}
        onClick={command}
      >
        <Sun size={14} aria-hidden />{' '}
        {pending
          ? legends.transmitting
          : blocked ||
            (collecting
              ? t.galaxy.harvestStop
              : t.galaxy.harvest + ' ' + star?.name + ' (+' + routeValue(rate, lang, 1) + ` ${legends.uDay}`)}
      </button>
    </section>
  );
}
