/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2/§3 | docs/GAME_BOOK.md §25 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.122 | docs/MANUAL_PLAN.md §10.103 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { gameNow } from '../hooks/devClock';
import { resourceName } from '../i18n/terms';
import { forecastOrder } from '../unlock/worksForecast';
import { OrderQuote } from '../unlock/OrderQuote';
import { OrderAccount } from '../components/OrderAccount';
import { hasLivingResidents } from '@atg/shared';
import { censusOf } from '../components/colonyCensus';
import { Shortages } from '../components/Shortages';
import { NeedsTable } from '../components/NeedsTable';
import { crewWords } from '../i18n/construction';
import { accountLabels } from '../i18n/accountLabels';
import { readProject, tellProject, type ProjectNotice } from './projectNotice';
import { cabinIssue } from './projects';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { formatPeople, formatWatch } from '../i18n/displayUnits';
import { durationPair } from '../hooks/durations';
import { industryLabels } from '../i18n/industryLabels';
import { routeValue } from '../i18n/issuedNames';
import { flowLines, PeopleFlow } from '../components/PeopleFlow';
import { peopleLabels } from '../i18n/peopleLabels';
import { CabinSupplies } from './CabinSupplies';
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Orbit, X, MoveRight } from 'lucide-react';
import {
  HABITAT,
  distancePc,
  driftQuote,
  validDeployment,
  freeCorridor,
  discSeen,
  cabinEndurance,
  GAME_DAY_SECONDS,
  sameCabin,
  type Plot,
  type HabitatLaunch,
  type BurnOrder,
  type SightCircle,
} from '@atg/shared';
import { api, type PlanetDetail, type GalaxyBody, type ShipView } from '../api';
import { Analog } from '../components/Hardware';
import { useDialogFocus } from '../components/useDialogFocus';
import { ConsentKey } from './Gauges';
import { Instrument, remainingTime, useClock } from './OrbitalInstruments';
import { PlaceChart } from './PlaceChart';
import { farthestSight } from './placeChart';
import { stationedHulls } from './reachReview';
import '../styles/navigation.css';

const coordinate = (n: number) => Number(n.toFixed(8)).toString();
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
  /** The ships of the captain, or null while the screen has not read them. */
  fleet?: ShipView[] | null;
  close: () => void;
  complete: (id?: string) => Promise<void>;
  refresh?: () => Promise<unknown>;
};

export function OrbitalNavigator({ world, yard, scale, fleet = null, close, complete, refresh }: Props) {
  const lang = usePanelLanguage();
  const format = (n: number) => n.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 6 });
  const legends = industryLabels[lang];
  // The header reads a position as the panels of the chart do.
  const fix = (p: Plot) => routeValue(p.x, lang, 2) + ' · ' + routeValue(p.y, lang, 2);
  const desk = world.orbital!;
  const forgedOnly = world.peoples?.counts && !hasLivingResidents(censusOf(world));
  const deploy = !!yard;
  const live = deploy ? null : desk.course;
  const job = live && world.orders?.find(w => w.kind === 'course');
  const held = job && job.state !== 'running';
  const stateLabel = held ? job.state === 'suspended' ? crewWords[lang].suspended
    : accountLabels[lang].waiting(job.waitingFor.map(r => resourceName(lang, r)).join(', ')) : '';
  const { cabins, hull } = desk;
  const min = deploy ? HABITAT.clearancePc : HABITAT.minTripPc;
  const [start] = useState<Plot>({ x: world.x, y: world.y });
  const [sight, scan] = useState<SightCircle[] | null>(null);
  const max = deploy ? farthestSight(start, sight) : HABITAT.maxTripPc;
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
    // The control decides. Without this reading the chart only shows less.
    const look = () =>
      void api
        .sight()
        .then((r) => {
          if (!stopped) scan(r.circles);
        })
        .catch(() => {
          if (!stopped) scan(null);
        });
    const read = () => {
      get();
      if (deploy) look();
    };
    read();
    const t = setInterval(read, 8000);
    return () => {
      stopped = true;
      clearInterval(t);
    };
  }, [world.id, deploy]);
  useEffect(() => {
    if (live) {
      if (live.dueAt !== issued?.dueAt) {
        hold(live);
        check(null);
        warn(null);
        stamp(false);
      }
    } else if (!deploy && issued && !busy) stamp(true);
  }, [deploy, issued, live, busy]);
  const trip = live ?? issued;
  const from: Plot = trip?.from ?? review?.from ?? start;
  const dest: Plot = trip ?? review?.order ?? { x: Number(x), y: Number(y) };
  const ok = !!x.trim() && !!y.trim() && Number.isFinite(dest.x) && Number.isFinite(dest.y);
  const pc = ok ? distancePc(from, dest) : 0;
  // A place read on the chart is as fine as the picture: two decimals tell enough.
  const shownPc = deploy ? Math.round(pc * 100) / 100 : pc;
  const bearing = ok ? (Math.atan2(dest.y - from.y, dest.x - from.x) / radian + 360) % 360 : 0;
  const blocked = catalogue.some((p) => !freeCorridor(deploy ? dest : from, dest, p));
  const near = catalogue
    .filter((p) => distancePc(from, p) <= max + HABITAT.clearancePc)
    .map((p) => ({ x: p.x - from.x, z: p.y - from.y, radius: HABITAT.clearancePc }));
  const unseen = deploy && ok && !!sight && !discSeen(dest, HABITAT.clearancePc, sight);
  const yardChart = [...catalogue, { ...world, bodyType: 'planet', owned: true } as unknown as GalaxyBody];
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
  const manifestChanged = !!deploying && !sameCabin(crew, cabins.residents);
  const obstacle: ProjectNotice | null = trip
    ? null
    : stale
      ? tellProject('moved')
      : !ok || !(deploy ? validDeployment(from, dest) : q)
        ? deploy
          ? tellProject('place', min)
          : tellProject('position', min, max)
        : blocked
          ? tellProject('crowded', HABITAT.clearancePc)
          : unseen
            ? tellProject('unseen')
            : deploy
            ? !hull.id ||
              !hull.readyAt ||
              Date.parse(hull.readyAt) > gameNow() ||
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
            : null;
  const refusedPlace = deploy && !trip && (!ok || !validDeployment(from, dest) || blocked || unseen);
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
  const end = job ? job.endsAt : trip?.dueAt;
  const timeLeft = end ? Math.max(0, Date.parse(end) - now) : null;
  const bill = !deploy && !using && q && world.worksStore &&
    forecastOrder(world.worksStore, { fuel_cells: q.cells }, q.days * 24);
  const arrived = distancePc(world, dest) < 1e-8;
  const lasts = cabinEndurance(cabins.peoples, cabins.supplies);
  const inDays = (days: number) => durationPair(days * GAME_DAY_SECONDS * 1000, scale, lang);
  const hulls = deploy && fleet ? stationedHulls(world, fleet, catalogue, pc, scale) : null;
  const [hullId, pickHull] = useState('');
  const flight = hulls?.find((h) => h.id === hullId) ?? hulls?.[0];
  const stopped = !deploy && !trip && desk.stoppedAt
    ? legends.lastCourseStopped(formatWatch(lang, Date.parse(desk.stoppedAt), false)) + ' ' + readProject(lang, tellProject('unseen'))
    : '';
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
            Position <b>{fix(world)}</b>
          </span>
          <MoveRight size={17} aria-hidden />
          <span>
            {legends.target} <b aria-live="polite">{ok ? fix(dest) : '—'}</b>
          </span>
        </div>
        <div className="orbit-module">
          <div className="orbit-side">
            <div className="orbital-stamp">
              <span data-lit={!reason || (!stale && ok && !blocked && !unseen)} />
              {deploy ? legends.starChart : legends.localChart} <b>{format(deploy ? shownPc : max)} pc</b>
            </div>
            {deploy ? (
              <PlaceChart
                yard={{ id: world.id, ...from }}
                place={ok ? dest : null}
                refused={refusedPlace}
                why={refusedPlace ? reason : ''}
                bodies={yardChart}
                sight={sight}
                locked={locked}
                choose={(place) => {
                  setX(String(place.x));
                  setY(String(place.y));
                  warn(null);
                }}
              />
            ) : (
              <Instrument
                kind="sweep"
                dx={ok ? dest.x - from.x : 0}
                dy={ok ? dest.y - from.y : 0}
                range={max}
                near={near}
              />
            )}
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
                  onValue={(v) => aim(v, Math.max(min, deploy ? pc : Math.min(max, pc)))}
                />
              </label>
              <label>
                Distance <strong>{format(shownPc)} pc</strong>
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
            <p>{deploy ? legends.choosePlaceHelp : legends.onlyKnownContactsAppearHere}</p>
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
                <PeopleFlow lang={lang} lines={flowLines(cabins.peoples)} label={peopleLabels[lang].travellers} />
                <dl className="orbit-inventory">
                  <dt>{legends.driveCells}</dt>
                  <dd>{format(lasts.drive)} T · {legends.daysUnderWay(format(lasts.course))}</dd>
                </dl>
                <CabinSupplies lines={lasts.peoples} lang={lang} duration={(days) => inDays(Math.floor(days))} />
                <dl className="orbit-inventory">
                  <dt>{legends.fromYard(world.name)}</dt>
                  <dd>{ok ? format(Math.round(pc * 10) / 10) + ' pc' : '—'}</dd>
                  {flight && ok && (
                    <>
                      <dt>
                        <label htmlFor="stationed-hull">{legends.flightOf}</label>
                      </dt>
                      <dd>
                        <select id="stationed-hull" value={flight.id} onChange={(e) => pickHull(e.currentTarget.value)}>
                          {hulls!.map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.name}
                            </option>
                          ))}
                        </select>
                      </dd>
                      <dt>{legends.flightTime}</dt>
                      <dd className="orbit-lasts">{inDays(flight.days)}</dd>
                      <dt>{legends.fuelNeeded}</dt>
                      <dd data-short={!flight.enough || undefined}>
                        {flight.burn > 0
                          ? legends.fuelOf(format(Math.ceil(flight.burn * 10) / 10), format(Math.floor(flight.usable * 10) / 10))
                          : legends.noFuel}
                        {!flight.enough && <> · {legends.notEnough}</>}
                      </dd>
                    </>
                  )}
                </dl>
                {hulls && !flight && <p>{legends.noStationedShip(world.name)}</p>}
                <small>{legends.homeSupplies}</small>
                {world.peoples?.next
                  ? <Shortages planet={world} lang={lang} />
                  : forgedOnly ? <NeedsTable planet={world} lang={lang} />
                  : <Instrument kind="life" world={world} />}
              </>
            ) : (
              <>
                <div className="orbital-stamp">
                  <span data-lit={!!live} />
                  {legends.impulseControl}{' '}
                  <b>
                    {live
                      ? stateLabel || legends.engaged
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
                  <dd>{routeValue(HABITAT.pcPerDay, lang)} {legends.pcDay}</dd>
                  <dt>{using ? legends.fuelReserved : legends.fuelRequired}</dt>
                  <dd>{q ? format(expected) + ' T' : '—'}</dd>
                  <dt>{legends.cellsInStore}</dt>
                  <dd>{format(cells)} T</dd>
                  <dt>{legends.gameDays}</dt>
                  <dd>{q ? format(q.days) : '—'}</dd>
                  <dt>{using ? legends.timeLeft : legends.realDuration}</dt>
                  <dd>
                    {receipt || held || (using && timeLeft === null) ? '—' : using ? remainingTime(timeLeft!, lang) : q ? remainingTime(duration, lang) : '—'}
                  </dd>
                </dl>
                {bill && review && <OrderQuote works={bill} trip={review.kind === 'drive'} />}
                {job && <OrderAccount work={job} owner={world} refresh={refresh ?? complete} />}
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
                  ? stateLabel || legends.underWayMonitoringTheNext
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
          {stopped && <span className="orbit-stop">{stopped}</span>}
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
