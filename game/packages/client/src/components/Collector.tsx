/** @spec docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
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
import { api, type ApiError, type ShipView, type GalaxyBody } from '../api';
import { t } from '../i18n/en';
import { Display } from './RecoveryWatch';
import { drawFlux } from './harvestTrace';
import './solarApproach.css';

interface Props {
  ship: ShipView;
  bodies: GalaxyBody[];
  refresh: () => Promise<void>;
  notice: (message: string) => void;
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
      ? 'Disconnect the fuel line first'
      : rate <= 0
        ? 'Move closer for positive intake'
        : full
          ? 'Tank full'
          : '';
  const heat = target ? harvestHullDamagePerDay(target.d) : null;
  async function command() {
    if (lock.current || blocked || (!star && !collecting)) return;
    lock.current = true;
    setPending(true);
    try {
      if (collecting) await api.stopHarvest(s.id);
      else await api.startHarvest(s.id, star!.id);
      notice(collecting ? t.galaxy.harvestStopped : t.galaxy.harvestStarted);
    } catch (e) {
      const err = e as ApiError;
      notice(t.galaxy.harvestRefused + ' · ' + (err.message ?? err.error));
    } finally {
      await refresh();
      lock.current = false;
      setPending(false);
    }
  }
  return (
    <section className="flux-panel" aria-label="Stellar collector">
      <div>
        <b>{collecting ? 'INTAKE' : 'STANDBY'}</b>
        <span>
          {star?.name ?? 'No signal'}
          {target ? ' · ' + target.d.toFixed(2) + ' pc' : ''}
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
          Tank {level.toFixed(2)} / {capacity} u
        </span>
        <b>
          {collecting ? '' : 'Ready '}
          {rate > 0 ? '+' : ''}
          {rate.toFixed(1)} u/d
        </b>
      </div>
      <div>
        <span>
          {collecting ? 'Hull wear' : 'Rig heat'}{' '}
          {collecting ? s.hull.wearPerDay.toFixed(1) : heat?.toFixed(1)} HP/d
        </span>
        {star?.flaring && <strong>FLARE</strong>}
      </div>
      {star?.flaring && <small>Leave the blast radius to survive.</small>}
      <button
        type="button"
        className={'chart-key' + (collecting ? '' : ' chart-key--hot')}
        disabled={pending || !!blocked}
        onClick={command}
      >
        <Sun size={14} aria-hidden />{' '}
        {pending
          ? 'Transmitting…'
          : blocked ||
            (collecting
              ? t.galaxy.harvestStop
              : t.galaxy.harvest + ' ' + star?.name + ' (+' + rate.toFixed(1) + ' u/day)')}
      </button>
    </section>
  );
}
