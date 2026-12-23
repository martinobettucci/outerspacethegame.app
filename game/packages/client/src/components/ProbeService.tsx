/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Anchor, Fuel, Orbit, TriangleAlert } from 'lucide-react';
import { PROBE, totalFuelUnits } from '@atg/shared';
import { api, type ApiError, type GalaxyBody, type ShipView } from '../api';
import { formatWallTime } from '../hooks/useGameClock';
import { t } from '../i18n/en';
import { useAppState } from '../state';
import { Analog } from './Hardware';
import { OperationTimer } from './OperationTimer';
import { identity, receivers, starWithinRange, transferPlan } from './Rendezvous';
import { useDialogFocus } from './useDialogFocus';

type Props = {
  ship: ShipView;
  fleet: ShipView[];
  bodies: GalaxyBody[];
  refresh: () => Promise<unknown>;
  feedback: (message: string) => void;
};
const label = t.galaxy;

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
            <span className="atg-kicker">{identity(ship)}</span>
            <h2 id="loss-title">
              <TriangleAlert size={20} aria-hidden /> {loss ? 'Terminal hull loss' : 'Tanks nearly full'}
            </h2>
          </div>
        </header>
        <p id="loss-info">
          The scoop costs {PROBE.scoopHullDamage} HP.{' '}
          {loss
            ? 'Only ' + ship.hull.hp.toFixed(2) + ' HP remain. The probe and all fuel aboard will be lost.'
            : 'You can take on ' +
              (gain < 0.01 ? 'less than 0.01' : precise(gain)) +
              ' u of fuel. Scoop again?'}
        </p>
        <footer>
          <button type="button" className="chart-key" disabled={busy} onClick={back}>
            {loss ? 'Keep probe' : 'Keep current fuel'}
          </button>
          <button className="chart-key chart-key--hot" type="button" disabled={busy} onClick={confirm}>
            {loss ? 'Destroy probe' : 'Scoop again'}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

const precise = (n: number) => (n > 0 && n < 0.01 ? n.toPrecision(2) : n.toFixed(2));

export function ProbeService({ ship, fleet, bodies, refresh, feedback }: Props) {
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
  const real = (gameHours * 3_600_000) / (me?.timeScale ?? 1);
  const room = Math.max(0, PROBE.tankU - totalFuelUnits(ship.fuel));
  const step = plan && plan.limit < 1 ? 0.001 : 0.01;
  const maximum = plan ? Math.floor(plan.limit * 1e6) / 1e6 : 0;
  async function submit(action: 'scoop' | 'open' | 'stop', acceptLoss = false) {
    if (busy) return;
    setBusy(true);
    try {
      if (action === 'scoop') {
        const r = await api.scoopProbe(ship.id, acceptLoss);
        feedback(r.destroyed ? label.scoopDestroyed : label.scooped + ' (' + r.hp.toFixed(2) + ' HP)');
      } else if (action === 'stop') {
        const r = await api.anchorCancel(ship.id);
        feedback(label.anchorCancelled + ' (+' + precise(r.moved) + ' u ' + r.fuelType + ')');
      } else if (receiver && valid) {
        const r = await api.anchorTransfer(ship.id, { toShipId: receiver.id, units });
        feedback(
          label.anchorStarted +
            ' · ' +
            precise(r.unitsPlanned) +
            ' u ' +
            r.fuelType +
            ' → ' +
            receiver.name,
        );
        writeAmount('');
      }
    } catch (error) {
      const err = error as ApiError;
      feedback(
        (action === 'scoop' ? label.scoopRefused : label.anchorRefused) +
          ' — ' +
          (err.message ?? err.error),
      );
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
          {receiving ? identity(receiving) : 'Receiving ship'} · {precise(line.unitsPlanned)} u{' '}
          {line.fuelType}
        </span>
        {line.endsAt && <OperationTimer label="Release" completesAt={line.endsAt} />}
        <button className="chart-key" type="button" disabled={busy} onClick={() => submit('stop')}>
          {label.anchorCancel}
        </button>
      </section>
    );
  }
  if (!atRest) return null;
  return (
    <>
      <section className="probe-feed" aria-label="Stellar refuelling">
        <strong>
          <Orbit size={16} aria-hidden /> {star ? star.name : 'Stellar refuelling'}
        </strong>
        {star ? (
          <span data-danger={loss}>
            {loss ? 'Hull loss · ' : ''}
            {precise(ship.hull.hp)} HP ·{' '}
            {room < 1e-9
              ? 'Tanks full'
              : room < 0.01
                ? 'Room < 0.01 u'
                : 'Up to +' + precise(room) + ' u ' + star.starFuelType}
          </span>
        ) : (
          <span>Stop within {PROBE.scoopRangePc} pc of a fuel star.</span>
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
            <span>Rendezvous in open space to extend the fuel line.</span>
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
                  <option value="">Select recipient…</option>
                  {candidates.map((s) => (
                    <option key={s.id} value={s.id}>
                      {identity(s)} ({s.status})
                    </option>
                  ))}
                </select>
              </label>
              {plan && (
                <>
                  <div className="probe-relay">
                    <div>
                      {plan.fuel} aboard <b>{precise(plan.available)} u</b>
                    </div>
                    <div>
                      Room <b>{precise(plan.room)} u</b>
                    </div>
                    <div>
                      {PROBE.transferUPerHour} u / h{' '}
                      <b>{valid ? precise(gameHours) + ' h · ' + formatWallTime(real) + ' real' : '—'}</b>
                    </div>
                  </div>
                  {maximum <= 0 ? (
                    <span data-danger="true">
                      {plan.busy
                        ? 'All inlets in use.'
                        : plan.room <= 0
                          ? 'Recipient full.'
                          : 'No compatible reserve.'}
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
                        name="Transfer setting"
                        formatted={precise(valid ? units : 0) + ' u'}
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
                          Fit
                        </button>
                      </div>
                      {amount && !valid && (
                        <span data-danger="true">Choose a positive amount up to {maximum} u.</span>
                      )}
                      {valid &&
                        plan.available >= totalFuelUnits(ship.fuel) &&
                        units >= plan.available - 0.001 && (
                          <span data-danger="true">No return reserve. An empty probe is lost.</span>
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
