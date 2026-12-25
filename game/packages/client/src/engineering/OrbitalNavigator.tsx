/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { readProject, tellProject, type ProjectNotice } from './projectNotice';
import { cabinIssue } from './projects';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { formatPeople } from '../i18n/displayUnits';
import { industryLabels } from '../i18n/industryLabels';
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
  const lang = usePanelLanguage();
  const format = (n: number) => n.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 6 });
  const legends = industryLabels[lang];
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
  const [error, warn] = useState<ProjectNotice | null>(null);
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
        warn(null);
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
    warn(null);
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
  const obstacle: ProjectNotice | null = trip
    ? null
    : stale
      ? tellProject('moved')
      : !ok || !(deploy ? validDeployment(from, dest) : q)
        ? tellProject('position', min, max)
        : blocked
          ? tellProject('crowded', HABITAT.clearancePc)
          : deploy
            ? !hull.id ||
              !hull.readyAt ||
              Date.parse(hull.readyAt) > Date.now() ||
              !world.buildings.some((b) => b.id === yard && b.status === 'active') ||
              (deploying && deploying.id !== hull.id)
              ? tellProject('yard')
              : !world.tech.maskAllowed.includes('artificial_planet_yard')
                ? tellProject('council')
                : cabins.issue
                  ? null
                  : manifestChanged
                    ? tellProject('passengers')
                    : !name.trim() || /[\p{Cc}\p{Cf}]/u.test(name)
                      ? tellProject('unnamed')
                      : null
            : cells < expected
              ? tellProject('fuel', expected - cells)
              : null;
  const reason = obstacle ? readProject(lang, obstacle) : (deploy && !trip && cabins.issue && cabinIssue(world, lang)) || '';
  const using = !!live || !!issued || receipt;
  function back() {
    if (busy) return;
    if (review && !using) {
      check(null);
      warn(null);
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
    warn(null);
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
      warn(tellProject('refused', e));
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
  const headline = deploy ? legends.commissionHabitat : legends.orbitalNavigation;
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
              {world.name} · {deploy ? legends.assemblyLaunch : legends.stationKeepingDrive}
            </small>
            <h2>{headline}</h2>
          </div>
          <button className="project-btn" aria-label={legends.closeNavigation} disabled={busy} onClick={close}>
            <X size={18} />
          </button>
        </header>
        <div className="orbit-fix">
          <span>
            Position <b>{list(world)}</b>
          </span>
          <MoveRight size={17} aria-hidden />
          <span>
            {legends.target} <b>{ok ? list(dest) : '—'}</b>
          </span>
        </div>
        <div className="orbit-module">
          <div className="orbit-side">
            <div className="orbital-stamp">
              <span data-lit={!reason || (!stale && ok && !blocked)} />
              {legends.localChart} <b>{format(max)} pc</b>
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
                {legends.bearing} <strong>{Math.round(bearing) % 360}°</strong>
                <Analog
                  kind="rotary"
                  name={legends.bearing}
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
                  name={legends.distanceParsecs}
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
                    warn(null);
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
                    warn(null);
                  }}
                />
              </label>
            </div>
            <p>{legends.onlyKnownContactsAppearHere}</p>
          </div>
          <div className="orbit-side">
            {deploy ? (
              <>
                <div className="orbital-stamp">
                  <span data-lit={!cabins.issue} />
                  {legends.passengerManifest} <b>{formatPeople(lang, crew.children + crew.actives + crew.seniors)}</b>
                </div>
                <label className="orbit-name">
                  {legends.habitatName}{' '}
                  <input
                    disabled={locked}
                    value={name}
                    onChange={(e) => {
                      title(e.currentTarget.value);
                      warn(null);
                    }}
                    maxLength={32}
                    placeholder={legends.newColony}
                  />
                </label>
                <dl className="orbit-inventory">
                  <dt>{legends.childrenActivesSeniors}</dt>
                  <dd>
                    {formatPeople(lang, crew.children)} · {formatPeople(lang, crew.actives)} · {formatPeople(lang, crew.seniors)}
                  </dd>
                  <dt>{legends.foodWater}</dt>
                  <dd>
                    {HABITAT.food} T · {HABITAT.water} T
                  </dd>
                  <dt>{legends.fuelCells}</dt>
                  <dd>{HABITAT.cells} T</dd>
                </dl>
                <small>{legends.homeSuppliesCurrentRates}</small>
                <Instrument kind="life" world={world} />
              </>
            ) : (
              <>
                <div className="orbital-stamp">
                  <span data-lit={!!live} />
                  {legends.impulseControl}{' '}
                  <b>
                    {live
                      ? legends.engaged
                      : receipt
                        ? arrived
                          ? legends.arrived
                          : legends.stopped
                        : issued
                          ? legends.sent
                          : legends.idle}
                  </b>
                </div>
                <Instrument
                  kind="fuel"
                  available={cells}
                  required={using ? 0 : expected}
                  progress={progress}
                />
                <dl className="orbit-inventory">
                  <dt>{legends.courseLength}</dt>
                  <dd>{format(pc)} pc</dd>
                  <dt>{legends.driveSpeed}</dt>
                  <dd>{HABITAT.pcPerDay} {legends.pcDay}</dd>
                  <dt>{using ? legends.fuelReserved : legends.fuelRequired}</dt>
                  <dd>{q ? format(expected) + ' T' : '—'}</dd>
                  <dt>{legends.cellsInStore}</dt>
                  <dd>{format(cells)} T</dd>
                  <dt>{legends.gameDays}</dt>
                  <dd>{q ? format(q.days) : '—'}</dd>
                  <dt>{using ? legends.timeLeft : legends.realDuration}</dt>
                  <dd>
                    {receipt ? '—' : using ? remainingTime(timeLeft) : q ? remainingTime(duration) : '—'}
                  </dd>
                </dl>
                {live && <progress value={live.done} max={live.steps} aria-label={legends.courseProgress} />}
                <p>
                  {legends.oneDepartureAtATime}
                </p>
              </>
            )}
          </div>
        </div>
        <div className="project-terms" aria-live="polite">
          <b>
            {receipt
              ? arrived
                ? legends.positionConfirmed
                : legends.courseEndedAtThePosition
              : live?.interrupted
                ? legends.stoppingAtNextCheck
                : using
                  ? legends.underWayMonitoringTheNext
                  : review
                    ? deploy
                      ? `${legends.confirmDepartureOf} ` + name.trim()
                      : `${legends.commit} ` + format(expected) + ` ${legends.tToPropulsion}`
                    : deploy
                      ? legends.launchASealedWorld
                      : legends.moveTheEntireHabitat}
          </b>
          <span>
            {deploy
              ? legends.residentsAndSuppliesLeaveThis
              : legends.dockedShipsTravelWithThe}
          </span>
          {!using && (error || reason) && <span role="alert">{error ? readProject(lang, error) : reason}</span>}
        </div>
        <footer>
          <button disabled={busy} className="project-btn" onClick={back}>
            {using ? legends.returnToDeck : review ? legends.back : legends.cancel}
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
                ? legends.transmitting
                : review
                  ? deploy
                    ? legends.commissionWorld
                    : legends.engageDrive
                  : deploy
                    ? legends.reviewDeployment
                    : legends.reviewCourse}
            </button>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  );
}
