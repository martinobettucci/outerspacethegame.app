/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Orbit, X, MoveRight } from 'lucide-react';
import {
  HABITAT,
  distancePc,
  driftQuote,
  validDeployment,
  freeCorridor,
  type Plot,
  type HabitatLaunch,
  type BurnOrder,
} from '@atg/shared';
import { api, type PlanetDetail, type GalaxyBody } from '../api';
import { Analog } from '../components/Hardware';
import { useDialogFocus } from '../components/useDialogFocus';
import { ConsentKey } from './Gauges';
import { Instrument, remainingTime, useClock } from './OrbitalInstruments';
import '../styles/navigation.css';

const format = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 6 });
const coordinate = (n: number) => Number(n.toFixed(8)).toString();
const list = (p: Plot) => coordinate(p.x) + ' · ' + coordinate(p.y);
const round = (n: number) => Number(n.toFixed(8));
const radian = Math.PI / 180;
type Review = ({ kind: 'deploy'; order: HabitatLaunch } | { kind: 'drive'; order: BurnOrder }) & {
  from: Plot;
};

export function tip(from: Plot, angle: number, range: number) {
  return {
    x: round(from.x + range * Math.cos(radian * angle)),
    y: round(from.y + range * Math.sin(radian * angle)),
  };
}

type Props = {
  world: PlanetDetail;
  yard?: string;
  scale: number;
  close: () => void;
  complete: (id?: string) => Promise<void>;
};

export function OrbitalNavigator({ world, yard, scale, close, complete }: Props) {
  const desk = world.orbital!;
  const deploy = !!yard;
  const live = deploy ? null : desk.course;
  const { cabins, hull } = desk;
  const max = deploy ? HABITAT.placementPc : HABITAT.maxTripPc;
  const min = deploy ? HABITAT.clearancePc : HABITAT.minTripPc;
  const [start] = useState<Plot>({ x: world.x, y: world.y });
  const [initial] = useState(() => tip(start, 0, deploy ? 10 : 0.25));
  const [x, setX] = useState(String(initial.x)),
    [y, setY] = useState(String(initial.y));
  const [name, title] = useState('');
  const [catalogue, survey] = useState<GalaxyBody[]>([]);
  const [error, warn] = useState('');
  const [busy, lock] = useState(false);
  const [review, check] = useState<Review | null>(null);
  const [receipt, stamp] = useState(false);
  const [issued, hold] = useState(live);
  const now = useClock(!!live || !!issued);
  const panel = useDialogFocus(back);
  const frame = useRef<HTMLButtonElement>(null);
  const canSubmit = useRef(true);
  useEffect(() => {
    let stopped = false;
    const get = () =>
      void api
        .galaxy()
        .then((r) => {
          if (!stopped) survey(r.bodies.filter((b) => b.id !== world.id));
        })
        .catch(() => {
          if (!stopped) survey([]);
        });
    get();
    const t = setInterval(get, 8000);
    return () => {
      stopped = true;
      clearInterval(t);
    };
  }, [world.id]);
  useEffect(() => {
    if (live) {
      if (live.dueAt !== issued?.dueAt) {
        hold(live);
        check(null);
        warn('');
        stamp(false);
      }
    } else if (!deploy && issued && now >= Date.parse(issued.dueAt)) stamp(true);
  }, [deploy, issued, live, now]);
  const trip = live ?? issued;
  const from: Plot = trip?.from ?? review?.from ?? start;
  const dest: Plot = trip ?? review?.order ?? { x: Number(x), y: Number(y) };
  const ok = !!x.trim() && !!y.trim() && Number.isFinite(dest.x) && Number.isFinite(dest.y);
  const pc = ok ? distancePc(from, dest) : 0;
  const bearing = ok ? (Math.atan2(dest.y - from.y, dest.x - from.x) / radian + 360) % 360 : 0;
  const blocked = catalogue.some((p) => !freeCorridor(deploy ? dest : from, dest, p));
  const near = catalogue
    .filter((p) => distancePc(from, p) <= max + HABITAT.clearancePc)
    .map((p) => ({ x: p.x - from.x, z: p.y - from.y, radius: HABITAT.clearancePc }));
  if (deploy) near.push({ x: 0, z: 0, radius: HABITAT.clearancePc });
  function aim(angle: number, distance: number) {
    const next = tip(from, angle, distance);
    setX(String(next.x));
    setY(String(next.y));
    warn('');
  }
  const q = driftQuote(from, dest);
  const cells = world.stock.fuel_cells?.amount ?? 0;
  const expected = trip?.cells ?? q?.cells ?? 0;
  const duration = live
    ? Date.parse(live.dueAt) - Date.parse(live.startedAt)
    : Math.ceil(((q?.days ?? 0) * 86400000) / scale);
  const stale = world.x !== from.x || world.y !== from.y;
  const deploying = review?.kind === 'deploy' ? review.order : null;
  const crew = deploying?.residents ?? cabins.residents;
  const manifestChanged =
    !!deploying &&
    (crew.children !== cabins.residents.children ||
      crew.actives !== cabins.residents.actives ||
      crew.seniors !== cabins.residents.seniors);
  const reason = trip
    ? ''
    : stale
      ? 'This world has moved. Reopen navigation from its new position.'
      : !ok || !(deploy ? validDeployment(from, dest) : q)
        ? 'Select a position ' + min + '–' + max + ' pc away, inside the galaxy.'
        : blocked
          ? 'Another known body is too close. Leave ' + HABITAT.clearancePc + ' pc of clearance.'
          : deploy
            ? !hull.id ||
              !hull.readyAt ||
              Date.parse(hull.readyAt) > Date.now() ||
              !world.buildings.some((b) => b.id === yard && b.status === 'active') ||
              (deploying && deploying.id !== hull.id)
              ? 'The original hull or its yard is unavailable.'
              : !world.tech.maskAllowed.includes('artificial_planet_yard')
                ? 'An Industrialist council must authorize departure.'
                : cabins.issue ||
                  (manifestChanged
                    ? 'The population has changed. Review the passenger list again.'
                    : !name.trim() || /[\p{Cc}\p{Cf}]/u.test(name)
                      ? 'Name the new world to continue.'
                      : '')
            : cells < expected
              ? 'Short by ' + format(expected - cells) + ' T of fuel cells. Deliver them before leaving.'
              : '';
  const using = !!live || !!issued || receipt;
  function back() {
    if (busy) return;
    if (review && !using) {
      check(null);
      warn('');
      requestAnimationFrame(() => frame.current?.focus());
    } else close();
  }
  function prepare() {
    if (reason || using || busy) return;
    const source = { x: from.x, y: from.y };
    if (yard && hull.id)
      check({
        kind: 'deploy',
        from: source,
        order: {
          buildingId: yard,
          id: hull.id,
          name: name.trim(),
          residents: { ...cabins.residents },
          x: dest.x,
          y: dest.y,
        },
      });
    else if (!yard && q)
      check({
        kind: 'drive',
        from: source,
        order: { from: source, cells: q.cells, x: dest.x, y: dest.y },
      });
    requestAnimationFrame(() => panel.current?.querySelector<HTMLButtonElement>('footer button')?.focus());
  }
  async function confirm() {
    if (!canSubmit.current || !review || reason || using || busy) return;
    canSubmit.current = false;
    lock(true);
    warn('');
    try {
      if (review.kind === 'deploy') {
        const result = await api.orbitalLaunch(world.id, review.order);
        await complete(result.habitatId);
      } else {
        const course = await api.orbitalCourse(world.id, review.order);
        hold(course);
        check(null);
        await complete();
      }
    } catch (e) {
      canSubmit.current = true;
      warn((e as Error).message || 'Transmission failed. Check this world before sending another order.');
    } finally {
      lock(false);
    }
  }

  // Browsers un-focus a button that becomes disabled or disappears after confirmation.
  useEffect(() => {
    if (!busy && !panel.current?.contains(document.activeElement))
      panel.current?.querySelector<HTMLButtonElement>('footer button')?.focus();
  }, [busy, using, panel]);
  const locked = !!review || using || busy;
  const timeLeft = Math.max(0, Date.parse(trip?.dueAt ?? '') - now);
  const arrived = distancePc(world, dest) < 1e-8;
  const progress = live ? Math.min(live.done / live.steps, 1) : receipt && arrived ? 1 : null;
  const headline = deploy ? 'Commission habitat' : 'Orbital navigation';
  return createPortal(
    <div className="project-volume">
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={headline}
        className="project-ledger orbit-bridge"
      >
        <header>
          <Orbit size={31} aria-hidden />
          <div>
            <small>
              {world.name} · {deploy ? 'Assembly / Launch' : 'Station keeping / Drive'}
            </small>
            <h2>{headline}</h2>
          </div>
          <button className="project-btn" aria-label="Close navigation" disabled={busy} onClick={close}>
            <X size={18} />
          </button>
        </header>
        <div className="orbit-fix">
          <span>
            Position <b>{list(world)}</b>
          </span>
          <MoveRight size={17} aria-hidden />
          <span>
            Target <b>{ok ? list(dest) : '—'}</b>
          </span>
        </div>
        <div className="orbit-module">
          <div className="orbit-side">
            <div className="orbital-stamp">
              <span data-lit={!reason || (!stale && ok && !blocked)} />
              Local chart <b>{format(max)} pc</b>
            </div>
            <Instrument
              kind="sweep"
              dx={ok ? dest.x - from.x : 0}
              dy={ok ? dest.y - from.y : 0}
              range={max}
              near={near}
            />
            <div className="orbit-knobs">
              <label>
                Bearing <strong>{Math.round(bearing) % 360}°</strong>
                <Analog
                  kind="rotary"
                  name="Bearing"
                  min={0}
                  max={359}
                  step={1}
                  value={Math.round(bearing) % 360}
                  disabled={locked}
                  onValue={(v) => aim(v, Math.min(max, Math.max(min, pc)))}
                />
              </label>
              <label>
                Distance <strong>{format(pc)} pc</strong>
                <Analog
                  kind="horizontal"
                  name="Distance in parsecs"
                  min={min}
                  max={max}
                  step={deploy ? 0.1 : 0.05}
                  value={Math.min(max, Math.max(min, pc))}
                  disabled={locked}
                  onValue={(v) => aim(bearing, v)}
                />
              </label>
            </div>
            <div className="orbit-coords">
              <label>
                X{' '}
                <input
                  type="number"
                  step="any"
                  value={live ? coordinate(dest.x) : x}
                  disabled={locked}
                  onChange={(e) => {
                    setX(e.currentTarget.value);
                    warn('');
                  }}
                />
              </label>
              <label>
                Y{' '}
                <input
                  type="number"
                  step="any"
                  value={live ? coordinate(dest.y) : y}
                  disabled={locked}
                  onChange={(e) => {
                    setY(e.currentTarget.value);
                    warn('');
                  }}
                />
              </label>
            </div>
            <p>Only known contacts appear here. Final clearance from orbital control.</p>
          </div>
          <div className="orbit-side">
            {deploy ? (
              <>
                <div className="orbital-stamp">
                  <span data-lit={!cabins.issue} />
                  Passenger manifest <b>{crew.children + crew.actives + crew.seniors}</b>
                </div>
                <label className="orbit-name">
                  Habitat name{' '}
                  <input
                    disabled={locked}
                    value={name}
                    onChange={(e) => {
                      title(e.currentTarget.value);
                      warn('');
                    }}
                    maxLength={32}
                    placeholder="New colony"
                  />
                </label>
                <dl className="orbit-inventory">
                  <dt>Children · Actives · Seniors</dt>
                  <dd>
                    {crew.children} · {crew.actives} · {crew.seniors}
                  </dd>
                  <dt>Food · Water</dt>
                  <dd>
                    {HABITAT.food} T · {HABITAT.water} T
                  </dd>
                  <dt>Fuel cells</dt>
                  <dd>{HABITAT.cells} T</dd>
                </dl>
                <small>Home supplies · Current rates</small>
                <Instrument kind="life" world={world} />
              </>
            ) : (
              <>
                <div className="orbital-stamp">
                  <span data-lit={!!live} />
                  Impulse control{' '}
                  <b>
                    {live
                      ? 'Engaged'
                      : receipt
                        ? arrived
                          ? 'Arrived'
                          : 'Stopped'
                        : issued
                          ? 'Sent'
                          : 'Idle'}
                  </b>
                </div>
                <Instrument
                  kind="fuel"
                  available={cells}
                  required={using ? 0 : expected}
                  progress={progress}
                />
                <dl className="orbit-inventory">
                  <dt>Course length</dt>
                  <dd>{format(pc)} pc</dd>
                  <dt>Drive speed</dt>
                  <dd>{HABITAT.pcPerDay} pc/day</dd>
                  <dt>{using ? 'Fuel reserved' : 'Fuel required'}</dt>
                  <dd>{q ? format(expected) + ' T' : '—'}</dd>
                  <dt>Cells in store</dt>
                  <dd>{format(cells)} T</dd>
                  <dt>Game days</dt>
                  <dd>{q ? format(q.days) : '—'}</dd>
                  <dt>{using ? 'Time left' : 'Real duration'}</dt>
                  <dd>
                    {receipt ? '—' : using ? remainingTime(timeLeft) : q ? remainingTime(duration) : '—'}
                  </dd>
                </dl>
                {live && <progress value={live.done} max={live.steps} aria-label="Course progress" />}
                <p>
                  One departure at a time. A blockade or a change of ownership can interrupt the journey.
                </p>
              </>
            )}
          </div>
        </div>
        <div className="project-terms" aria-live="polite">
          <b>
            {receipt
              ? arrived
                ? 'Position confirmed'
                : 'Course ended at the position above'
              : live?.interrupted
                ? 'Stopping at next check'
                : using
                  ? 'Under way · Monitoring the next position'
                  : review
                    ? deploy
                      ? 'Confirm departure of ' + name.trim()
                      : 'Commit ' + format(expected) + ' T to propulsion?'
                    : deploy
                      ? 'Launch a sealed world'
                      : 'Move the entire habitat'}
          </b>
          <span>
            {deploy
              ? 'Residents and supplies leave this colony. A two-way gate links the new world. Deliver raw materials through it.'
              : 'Docked ships travel with the habitat. Hovering ships stay behind. Flights already under way keep their original destination.'}
          </span>
          {!using && (error || reason) && <span role="alert">{error || reason}</span>}
        </div>
        <footer>
          <button disabled={busy} className="project-btn" onClick={back}>
            {using ? 'Return to deck' : review ? 'Back' : 'Cancel'}
          </button>
          {!using && (
            <button
              ref={frame}
              type="button"
              className="project-btn project-confirm"
              disabled={busy || !!reason}
              onClick={() => {
                if (review) void confirm();
                else prepare();
              }}
            >
              <ConsentKey armed={!!review} pressed={busy} />
              {busy
                ? 'Transmitting…'
                : review
                  ? deploy
                    ? 'Commission world'
                    : 'Engage drive'
                  : deploy
                    ? 'Review deployment'
                    : 'Review course'}
            </button>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  );
}
