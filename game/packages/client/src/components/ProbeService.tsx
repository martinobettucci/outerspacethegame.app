/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
import { placeWord } from '../scenes/whereabouts';
import { tankLabel } from '../i18n/displayUnits';
import { tellChart, type ChartNotice } from '../scenes/chartNotice';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { fleetLabels } from '../i18n/fleetLabels';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Anchor, Fuel, Orbit, TriangleAlert } from 'lucide-react';
import { PROBE, totalFuelUnits } from '@atg/shared';
import { api, type ApiError, type GalaxyBody, type ShipView } from '../api';
import { durationPair } from '../hooks/durations';
import { useText } from '../i18n/language';
import { useAppState } from '../state';
import { Analog } from './Hardware';
import { OperationTimer } from './OperationTimer';
import { identity, receivers, starWithinRange, transferPlan } from './Rendezvous';
import { useDialogFocus } from './useDialogFocus';
import { routeValue } from '../i18n/issuedNames';
import { drawnFigure } from '../i18n/engravings';

type Props = {
  ship: ShipView;
  fleet: ShipView[];
  bodies: GalaxyBody[];
  refresh: () => Promise<unknown>;
  feedback: (message: ChartNotice) => void;
};

function ScoopWarning({
  ship,
  gain,
  loss,
  back,
  confirm,
  busy,
}: {
  ship: ShipView;
  gain: number;
  loss: boolean;
  back: () => void;
  confirm: () => void;
  busy: boolean;
}) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const focus = useDialogFocus(() => {
    if (!busy) back();
  });
  return createPortal(
    <div className="crew-overlay">
      <div
        className="course-slip"
        role="alertdialog"
        aria-modal="true"
        tabIndex={-1}
        aria-labelledby="loss-title"
        aria-describedby="loss-info"
        ref={focus}
      >
        <header>
          <div>
            <span className="atg-kicker">{identity(ship, undefined, lang)}</span>
            <h2 id="loss-title">
              <TriangleAlert size={20} aria-hidden /> {loss ? legends.terminalHullLoss : legends.tanksNearlyFull}
            </h2>
          </div>
        </header>
        <p id="loss-info">
          {legends.theScoopCosts} {PROBE.scoopHullDamage} {legends.hp}{' '}
          {loss
            ? `${legends.only} ` + routeValue(ship.hull.hp, lang, 2) + ` ${legends.hpRemainTheProbeAnd}`
            : `${legends.youCanTakeOn} ` +
              (gain < 0.01 ? legends.lessThan001 : precise(gain, lang)) +
              ` ${legends.uOfFuelScoopAgain}`}
        </p>
        <footer>
          <button type="button" className="chart-key" disabled={busy} onClick={back}>
            {loss ? legends.keepProbe : legends.keepCurrentFuel}
          </button>
          <button className="chart-key chart-key--hot" type="button" disabled={busy} onClick={confirm}>
            {loss ? legends.destroyProbe : legends.scoopAgain}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

const precise = (n: number, lang: 'en' | 'fr') => drawnFigure(n > 0 && n < 0.01 ? n.toPrecision(2) : n.toFixed(2), lang);

export function ProbeService({ ship, fleet, bodies, refresh, feedback }: Props) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const label = useText().galaxy;
  const { me } = useAppState();
  const [busy, setBusy] = useState(false);
  const [confirm, showConfirm] = useState(false);
  const [target, setTarget] = useState('');
  const [amount, writeAmount] = useState('');
  const loss = ship.hull.hp <= PROBE.scoopHullDamage;
  const star = starWithinRange(ship, bodies);
  const line = ship.transfer;
  const candidates = receivers(ship, fleet);
  const receiver = candidates.find((s) => s.id === target);
  const plan = receiver && transferPlan(ship, receiver, fleet);
  const units = Number(amount.trim().replace(',', '.'));
  const valid = !!plan && Number.isFinite(units) && units > 0 && units <= plan.limit + 1e-9;
  const atRest = ['hovering', 'idle'].includes(ship.status);
  const gameHours = units / PROBE.transferUPerHour;
  const room = Math.max(0, PROBE.tankU - totalFuelUnits(ship.fuel));
  const step = plan && plan.limit < 1 ? 0.001 : 0.01;
  const maximum = plan ? Math.floor(plan.limit * 1e6) / 1e6 : 0;
  async function submit(action: 'scoop' | 'open' | 'stop', acceptLoss = false) {
    if (busy) return;
    setBusy(true);
    try {
      if (action === 'scoop') {
        const r = await api.scoopProbe(ship.id, acceptLoss);
        feedback(r.destroyed ? tellChart('line', 'scoopDestroyed') : tellChart('scooped', r.hp));
      } else if (action === 'stop') {
        const r = await api.anchorCancel(ship.id);
        feedback(tellChart('feedStopped', r.moved, r.fuelType));
      } else if (receiver && valid) {
        const r = await api.anchorTransfer(ship.id, { toShipId: receiver.id, units });
        feedback(tellChart('feedStarted', r.unitsPlanned, r.fuelType, receiver.name));
        writeAmount('');
      }
    } catch (error) {
      feedback(tellChart('refused', action === 'scoop' ? 'scoopRefused' : 'anchorRefused', error));
    } finally {
      showConfirm(false);
      await refresh();
      setBusy(false);
    }
  }
  if (line) {
    const receiving = fleet.find((s) => s.id === line.targetId);
    return (
      <section className="probe-feed" aria-label={label.anchorInProgress}>
        <strong>
          <Anchor size={15} aria-hidden /> {label.anchorInProgress}
        </strong>
        <span>
          {receiving ? identity(receiving, undefined, lang) : legends.receivingShip} · {precise(line.unitsPlanned, lang)} u{' '}
          {line.fuelType && tankLabel(lang, line.fuelType)}
        </span>
        {line.endsAt && <OperationTimer label={lang === 'fr' ? 'Mise à disposition' : 'Release'} completesAt={line.endsAt} />}
        <button className="chart-key" type="button" disabled={busy} onClick={() => submit('stop')}>
          {label.anchorCancel}
        </button>
      </section>
    );
  }
  if (!atRest) return null;
  return (
    <>
      <section className="probe-feed" aria-label={legends.stellarRefuelling}>
        <strong>
          <Orbit size={16} aria-hidden /> {star ? star.name : legends.stellarRefuelling}
        </strong>
        {star ? (
          <span data-danger={loss}>
            {loss ? `${legends.hullLoss} ` : ''}
            {precise(ship.hull.hp, lang)} {legends.hpPlate}{' '}
            {room < 1e-9
              ? legends.tanksFull
              : room < 0.01
                ? legends.room001U
                : legends.upTo + precise(room, lang) + ' u ' + tankLabel(lang, star.starFuelType ?? '')}
          </span>
        ) : (
          <span>{legends.stopWithin} {routeValue(PROBE.scoopRangePc, lang)} {legends.pcOfAFuelStar}</span>
        )}
        <button
          type="button"
          className="chart-key"
          disabled={!star || busy || room < 1e-9}
          onClick={() => (loss || room < 1 ? showConfirm(true) : submit('scoop'))}
        >
          <Fuel size={15} aria-hidden /> {label.scoopStar}
        </button>
        {confirm && (
          <ScoopWarning
            gain={room}
            loss={loss}
            ship={ship}
            back={() => showConfirm(false)}
            busy={busy}
            confirm={() => submit('scoop', loss)}
          />
        )}
      </section>
      {ship.probeLevel >= 3 && (
        <section aria-label={label.anchorTitle} className="probe-feed">
          <strong>
            <Anchor size={15} aria-hidden /> {label.anchorTitle}
          </strong>
          {ship.status !== 'idle' ? (
            <span>{legends.rendezvousInOpenSpaceTo}</span>
          ) : !candidates.length ? (
            <span>{label.anchorNoTargets}</span>
          ) : (
            <>
              <label className="service-target">
                {label.anchorTarget}
                <select
                  aria-label={label.anchorTarget}
                  value={receiver?.id ?? ''}
                  onChange={(e) => {
                    setTarget(e.target.value);
                    writeAmount('');
                  }}
                  disabled={busy}
                >
                  <option value="">{legends.selectRecipient}</option>
                  {candidates.map((s) => (
                    <option key={s.id} value={s.id}>
                      {identity(s, undefined, lang)} ({placeWord(s, lang, fleet)})
                    </option>
                  ))}
                </select>
              </label>
              {plan && (
                <>
                  <div className="probe-relay">
                    <div>
                      {tankLabel(lang, plan.fuel)} {legends.aboard} <b>{precise(plan.available, lang)} u</b>
                    </div>
                    <div>
                      {legends.room} <b>{precise(plan.room, lang)} u</b>
                    </div>
                    <div>
                      {PROBE.transferUPerHour} u / h{' '}
                      <b>{valid ? durationPair(gameHours * 3_600_000, me?.timeScale ?? null, lang) : '—'}</b>
                    </div>
                  </div>
                  {maximum <= 0 ? (
                    <span data-danger="true">
                      {plan.busy
                        ? legends.allInletsInUse
                        : plan.room <= 0
                          ? legends.recipientFull
                          : legends.noCompatibleReserve}
                    </span>
                  ) : (
                    <>
                      <Analog
                        kind="horizontal"
                        min={0}
                        step={step}
                        max={maximum}
                        value={valid ? units : 0}
                        onValue={(n) => writeAmount(String(n))}
                        disabled={busy}
                        name={legends.transferSetting}
                        formatted={precise(valid ? units : 0, lang) + ' u'}
                      />
                      <div className="probe-release">
                        <label>
                          {label.anchorUnits}{' '}
                          <input
                            aria-label={label.anchorUnits}
                            inputMode="decimal"
                            disabled={busy}
                            aria-invalid={!!amount && !valid}
                            value={amount}
                            onChange={(e) => writeAmount(e.target.value)}
                          />
                        </label>
                        <button
                          type="button"
                          className="chart-key"
                          disabled={busy}
                          onClick={() => writeAmount(String(maximum))}
                        >
                          {legends.fit}
                        </button>
                      </div>
                      {amount && !valid && (
                        <span data-danger="true">{legends.chooseAPositiveAmountUp} {maximum} u.</span>
                      )}
                      {valid &&
                        plan.available >= totalFuelUnits(ship.fuel) &&
                        units >= plan.available - 0.001 && (
                          <span data-danger="true">{legends.noReturnReserveAnEmpty}</span>
                        )}
                    </>
                  )}
                  <button
                    type="button"
                    className="chart-key chart-key--hot"
                    disabled={busy || !valid}
                    onClick={() => submit('open')}
                  >
                    {label.anchorDo}
                  </button>
                </>
              )}
            </>
          )}
        </section>
      )}
    </>
  );
}
