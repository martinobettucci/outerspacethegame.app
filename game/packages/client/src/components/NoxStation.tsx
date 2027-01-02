/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2-22 | docs/FLIGHT.md §19.1 | docs/GAME_BOOK.md §8/22/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/ANIMATION.md §5.2 | docs/DESIGN_SYSTEM_APP.md §14.37 | docs/MANUAL_PLAN.md §10.16 */
import { gameNow, scheduleCalendar } from '../hooks/devClock';
import { readChart, tellChart, winchMass, type ChartNotice } from '../scenes/chartNotice';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import { returnGauge, MANOEUVRE_HOURS } from './returnGauge';
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import { useEffect, useRef, useState } from 'react';
import {
  NOX_MATERIAL,
  NOX_PULL_HOURS,
  NOX_PULL_T,
  noxWearPerDay,
  roomForNox,
  totalFuelUnits,
  winchProgress,
} from '@atg/shared';
import { api, type ShipView } from '../api';
import { remainingPair, useTimeBasis } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { paintAssay } from '../scenes/three/assay';
import { Analog, Indicator } from './Hardware';
import { Display } from './RecoveryWatch';
import './nox.css';
import { routeValue } from '../i18n/issuedNames';

interface Props {
  ship: ShipView;
  bodies: import('../api').GalaxyBody[];
  refresh: () => Promise<void>;
  notice: (message: ChartNotice) => void;
}
/** A winch that must wait gives the key of its reason. */
export function winchOptions(s: ShipView): { kg: number; blocked: ChartNotice | null; rate: number } {
  const room = roomForNox({
    containers: s.containers,
    cargo: s.cargo,
    itemCargo: s.itemCargo,
    vehicleContainers: s.vehicleContainers ?? 0,
  });
  const kg = Math.floor(room * 1000 + 1e-6);
  const blocked =
    !s.noxSource || s.status !== 'hovering' || s.followShipId
      ? tellChart('winchHover')
      : !s.harvestRig
        ? tellChart('winchRig')
        : s.morphingShield || s.claimingTargetId || s.transfer || s.anchoredProbeId || s.harvestingStarId
          ? tellChart('winchBusy')
          : totalFuelUnits(s.fuel) <= 0
            ? tellChart('winchFuel')
            : kg < 1
              ? tellChart('winchFull')
              : null;
  return { kg, blocked, rate: noxWearPerDay(s.hull.maxHp, s.shields.radio) };
}
export function NoxStation({ ship: s, refresh, notice, bodies }: Props) {
  const lang = usePanelLanguage();
  const basis = useTimeBasis();
  const legends = colonyLabels[lang];
  const mass = (tons: number) => winchMass(tons, lang);
  const { kg, blocked, rate } = winchOptions(s);
  const [desired, set] = useState(Math.min(kg, NOX_PULL_T * 1000));
  const [pending, setPending] = useState(false);
  const lock = useRef(false),
    synchronise = useRef(refresh);
  const now = useGameClock();
  const work = s.noxWork,
    source = s.noxSource;
  const deadline = work?.due;
  const chosen = Math.min(kg, Math.max(1, desired));
  const target = work?.target ?? chosen / 1000;
  const received = work?.delivered ?? 0;
  const gauge = returnGauge(s, bodies, target, now);
  const signed = (n: number, lang: 'en' | 'fr') => (n < 0 ? '−' : '+') + routeValue(Math.abs(n), lang, 2);
  const follow = deadline !== undefined && now >= deadline;
  useEffect(() => {
    synchronise.current = refresh;
  }, [refresh]);
  // Catch a completed lift promptly, including a late simulation worker.
  // Never infer that a lift succeeded from a timer alone.
  useEffect(() => {
    if (!deadline) return;
    let done = false;
    async function check() {
      await synchronise.current();
      if (!done) timer = window.setTimeout(check, 1500);
    }
    let timer: number | undefined;
    const cancel = scheduleCalendar(deadline, () => void check(), 140, 50);
    return () => {
      done = true;
      cancel();
      window.clearTimeout(timer);
    };
  }, [deadline]);
  async function send() {
    if (lock.current || (!work && (!source || blocked))) return;
    lock.current = true;
    setPending(true);
    try {
      if (work) {
        const res = await api.raiseWinch(s.id, work.id);
        notice(tellChart('winchStowed', res.delivered));
      } else if (source) {
        await api.lowerWinch(s.id, source.id, target);
        notice(tellChart('winchLowered', source.name));
      }
    } catch (e) {
      notice(tellChart('failed', e));
    } finally {
      await refresh();
      lock.current = false;
      setPending(false);
    }
  }
  return (
    <section className="nox-console" aria-label={legends.noxExtraction} data-use-target="nox">
      <header>
        <span>
          <Indicator on={!!work} /> {legends.noxWinch}
        </span>
        <strong>{source?.name ?? 'Station'}</strong>
      </header>
      {(work || s.harvestRig) && (
        <Display
          height={68}
          paint={(ctx, time, still) =>
            paintAssay(ctx, 260, 68, {
              seconds: time,
              fraction: work ? winchProgress(work, gameNow()) : 0,
              reduced: still,
              running: !!work,
              adapted: s.shields.radio,
              delivered: received,
              target,
            })
          }
        />
      )}
      <div className="nox-line">
        <span>{legends.inHold}</span>
        <b>{mass(s.cargo[NOX_MATERIAL] ?? 0)}</b>
        <span>{legends.free}</span>
        <b>{mass(kg / 1000)}</b>
      </div>
      <div className="nox-line">
        <span>
          {mass(NOX_PULL_T)} / {NOX_PULL_HOURS} h
        </span>
        <b data-alert={!s.shields.radio}>
          {s.shields.radio ? legends.radioShieldOnline : legends.toxicWear + routeValue(+rate.toFixed(2), lang) + ` ${legends.hpD}`}
        </b>
      </div>
      {!work && blocked ? (
        <p>{readChart(lang, blocked)}</p>
      ) : (
        <>
          {work ? (
            <div className="nox-strip">
              <strong>
                {legends.recovered} {mass(received)} {legends.of} {mass(target)}
              </strong>
              <span>
                {follow
                  ? legends.settlingPull
                  : `${legends.nextPullIn} ` + remainingPair(work.due - now, basis, lang)}
              </span>
              <progress max={1} value={winchProgress(work, now)} aria-label={legends.currentPull} />
            </div>
          ) : (
            <>
              <div className="nox-line">
                <span>{legends.orderMass}</span>
                <b>{mass(target)}</b>
                <span>{NOX_PULL_HOURS * Math.ceil(target / NOX_PULL_T)} {legends.gameH}</span>
              </div>
              {kg > 1 && (
                <Analog
                  kind="horizontal"
                  name={legends.noxOrder}
                  disabled={pending}
                  min={1}
                  max={kg}
                  step={1}
                  value={chosen}
                  formatted={mass(target)}
                  onValue={set}
                />
              )}
              <div className="nox-row">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => set(Math.min(kg, NOX_PULL_T * 1000))}
                >
                  {legends.onePull}
                </button>
                <button type="button" disabled={pending} onClick={() => set(kg)}>
                  {legends.fillHold}
                </button>
              </div>
            </>
          )}
          {gauge ? (
            <section className="nox-caliper" aria-label={legends.loadedReturn} data-safe={gauge.predicted.ready}>
              <div className="nox-line">
                <b>{legends.home} {gauge.name}</b>
                <span>{routeValue(gauge.pc, lang, 2)} pc</span>
              </div>
              <div className="nox-line">
                <span>{gauge.predicted.ready ? legends.afterArrival : legends.shortfall}</span>
                <strong>
                  {signed(gauge.predicted.fuel, lang)} u
                  {gauge.predicted.life !== null && ' · ' + signed(gauge.predicted.life, lang) + (lang === 'fr' ? ' j' : ' d')}
                </strong>
              </div>
              {!work && gauge.maxKg !== null && (
                <button type="button" disabled={pending || !gauge.maxKg} onClick={() => set(gauge.maxKg!)}>
                  {gauge.maxKg ? `${legends.returnLimit} ` + mass(gauge.maxKg / 1000) : legends.noLoadWithReserve}
                </button>
              )}
              <p>
                {work
                  ? legends.currentOrderNormalThrust
                  : `${legends.limitLeaves} ` + MANOEUVRE_HOURS + ` ${legends.hInOrbitNoBerth}`}
              </p>
            </section>
          ) : (
            <p>{legends.noStationaryHomeInRange}</p>
          )}
          <button type="button" className="nox-handle" data-use-key onClick={() => void send()} disabled={pending}>
            {pending ? legends.transmitting : work ? legends.raiseWinch : legends.lowerWinch}
          </button>
          <p>
            {work
              ? legends.stoppingLosesTheUnfinishedPull
              : legends.everyPullTakesTheFull}
          </p>
        </>
      )}
    </section>
  );
}
