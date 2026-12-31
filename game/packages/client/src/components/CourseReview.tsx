/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/DESIGN_SYSTEM_APP.md §14.148 | docs/MANUAL_PLAN.md §10.126 */
/** @spec docs/BACKLOG.md#O6-72 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/FLIGHT.md §5 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM.md §§6.16/9 | docs/DESIGN_SYSTEM_APP.md §14.101, §14.106 | docs/MANUAL_PLAN.md §10.84, §10.90 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 */
/** @spec docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8/9/21 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/DAT.md §14.80 | docs/MANUAL_PLAN.md §10.78 */
/** @spec docs/BACKLOG.md#O1-56 | docs/FLIGHT.md §27.1 | docs/GAME_BOOK.md §21 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §10.49 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/DESIGN_GUIDE.md §9.1 | docs/DESIGN_SYSTEM_APP.md §14.3/14.4/14.5 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O2-22 | docs/FLIGHT.md §19.1 | docs/GAME_BOOK.md §8/22/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/ANIMATION.md §5.2 | docs/DESIGN_SYSTEM_APP.md §14.37 | docs/MANUAL_PLAN.md §10.16 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
import { gameNow } from '../hooks/devClock';
import { FoundingGovernors } from './FoundingGovernors';
import { HomeWarning, SupplyReview, awaitingSupplies, groupsOf, pantryOf, reservesOf, supplyHold } from './FoundingSupplies';
import { berthLabels } from '../i18n/berthLabels';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { helmLabels } from '../i18n/helmLabels';
import { orbitLabels } from '../i18n/orbitLabels';
import { placeTitle } from '../scenes/whereabouts';
import { engineLabels } from '../i18n/engineLabels';
import { engineEffect, engineShift } from './EngineComparison';
import { boostSummary } from './PrimerBoost';
import { primerLabels } from '../i18n/primerLabels';
import {noxWearPerDay} from '@atg/shared'
/** @spec docs/BACKLOG.md#O2-19 | docs/FLIGHT.md §17 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §2 | docs/DESIGN_SYSTEM_APP.md §14.34 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §10.13 */
import {SolarApproach} from './SolarApproach';
import {collectorFix,WORK_DEFAULT} from './solarFix';
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–7 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import {pressure} from './recovery'
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §6 | docs/FLIGHT.md §8/§9 | docs/DAT.md §14.11 | docs/DESIGN_SYSTEM_APP.md §14.27 | docs/MANUAL_PLAN.md §10.5 */
import { MIN_FLIGHT_PC, percentSign, samePosition } from '@atg/shared';
import { courseDeparture, currentCourse, gradeList } from './courseTurn';
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §5 */
import { CourseHazards, flownLeg, plottedLeg } from './CourseHazards';
import { OrbitCompany } from './OrbitCompany';
import type { JunkFieldView } from '../api';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Fuel, Lock, Users, X } from 'lucide-react';
import {
  containersUsedTotal,
  canColonizeBody,
  isExpedition,
  flightDrive,
  homeAfterLaunch,
  fuelAndStores,
  returnPassage,
  GAME_DAY_SECONDS,
  GRAVITY_SLING,
  isCrusader,
  travelsWith,
  type CompanyHull,
  type InstalledUpgrades,
  SURVIVAL_ALARM_FRACTION,
  fleeAlarmFraction,
  survivalDrainMult,
  UNIVERSE_SIZE_PC,
  engineTravel,
} from '@atg/shared';
import {PortClearance} from './PortClearance'
import {dockForecast} from './dockForecast'
import { api, type GalaxyBody, type ShipView, type PlanetDetail, type PlanetDocks } from '../api';
import { StopList } from './LineStops';
import { chartStops, lineHoverFuel, lineMeetings } from '@atg/shared';
import { realWait } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { tankLabel } from '../i18n/displayUnits';
import { useAppState } from '../state';
import { hullPortrait } from '../scenes/three/VesselStage';
import { PassageRisk, settlementReadout } from './SettlementPanel';
import { routeValue } from '../i18n/issuedNames';
import { roundTripFuelSvg } from './fuelIndicator';
import { duty } from './CrewBoard';
import { crewBlock, crewLines, supplyName, supplyNoun } from '../watch/crewReserves';
import { assessSupplies, formatDays, formatMass, lossDaysApart } from '../watch/supplyScale';
import { durationPair } from '../hooks/durations';
import { lineWords } from '../i18n/lineStops';
import { useDialogFocus } from './useDialogFocus';
import { mayVisit } from './courseReach';
import { TripSight } from './TripSight';
import { useBackdropDrag } from './useBackdropDrag';
import type { CourseSight } from '../scenes/courseSight';
import type { DerelictView } from '../api';

import type { Beacon } from './Rendezvous';
export type CourseTarget = { x: number; y: number; id?: string; beacon?: Beacon };

export function flightReading(s: ShipView, bodies: GalaxyBody[], timeScale: number, portStock = 0, now = gameNow()) {
  const fit = {
    hullCategory: s.hullCategory,
    hullSize: s.hullSize,
    engineType: s.engineType,
    containers: s.containers,
    used: containersUsedTotal(s.cargo, s.itemCargo, s.vehicleContainers),
    upgrades: s.upgrades as InstalledUpgrades,
    accessories: s.accessories,
    conversions: s.conversions,
  };
  const departure = courseDeparture(s, now);
  const inRange = bodies.some(
    (b) => b.bodyType === 'star' && Math.hypot(departure.x - b.x, departure.y - b.y) <= GRAVITY_SLING.windowPc,
  );
  const drive = flightDrive(fit, now, inRange, (GAME_DAY_SECONDS * 1000) / timeScale);
  if (!drive) return null;
  return {
    ...drive, departure, capacity: drive.tank,
    ...fuelAndStores(fit, drive, { ...s, fuel: departure.fuel }, portStock),
  };
}

export function CourseReview({
  lang='en',
  ship,
  fleet,
  target:chosen,
  legId,
  programmeRunning,
  expired,
  activeGate=false,
  bodies,
  fields,
  codes,
  surveyLive,
  wrecks=[],
  sight,
  launch,
  back,
  cancel,
}: {
  lang?:'en'|'fr';
  ship: ShipView;
  fleet: ShipView[];
  target: CourseTarget;
  legId?: string;
  programmeRunning?: boolean;
  expired?: boolean;
  activeGate?:boolean;
  bodies: GalaxyBody[];
  fields: JunkFieldView[];
  codes: ReadonlyMap<string,string>;
  surveyLive: boolean;
  wrecks?: DerelictView[];
  sight?: CourseSight;
  launch: (target:CourseTarget, keepBehind?:string[]) => Promise<void>;
  back: () => void;
  cancel: () => void;
}) {
  const spoken = usePanelLanguage(lang);
  const legends = helmLabels[spoken];
  const [busy, setBusy] = useState(false);
  const { me } = useAppState();
  const now = useGameClock();
  const changedLeg = !currentCourse(ship, legId, now);
  const focus = useDialogFocus(() => {
    if (!busy) back();
  });
  useEffect(() => {
    // The picture comes first. Focus on a control lower down would scroll past it.
    focus.current?.focus({ preventScroll: true });
    if (focus.current) focus.current.scrollTop = 0;
  }, [focus]);
  const backdrop = useBackdropDrag(sight, () => {
    if (!busy) back();
  });
  const source=bodies.find(b=>b.id===chosen.id)
  const [radius,setRadius]=useState<number>(WORK_DEFAULT)
  const [working,setWorking]=useState(false)
  const star=source?.bodyType==='star' && ship.harvestRig?source:null
  const target:CourseTarget=working && star?collectorFix(courseDeparture(ship, now),star,radius):chosen
  const body=target.id?source:undefined
  const [start] = useState(() => ({ x: ship.x, y: ship.y, host: ship.followShipId }));
  const changedOrigin = start.host !== ship.followShipId || (!legId && !start.host && !samePosition(ship, start));
  const changedTarget = !!chosen.id && (!source || !samePosition(chosen, source) || (working&&!star));
  // A Crusader leaves with its orbit: the server says who can follow, the captain who stays.
  const carrier = isCrusader(ship.hullCategory, ship.hullSize) && !ship.followShipId;
  const planetBound = body?.bodyType === 'planet';
  const planetId = planetBound ? body.id : undefined;
  const companyKey = `${ship.id}:${planetId ?? ''}`;
  const [company, setCompany] = useState<{ key: string; hulls: CompanyHull[] | null }>();
  const [keptIds, setKeptIds] = useState<string[]>([]);
  const kept = useMemo(() => new Set(keptIds), [keptIds]);
  useEffect(() => {
    if (!carrier) return;
    let live = true;
    const load = () =>
      api
        .company(ship.id, planetBound, planetId, keptIds)
        .then(({ hulls }) => {
          if (live) setCompany({ key: companyKey, hulls });
        })
        .catch(() => {
          if (live) setCompany((last) => ({ key: companyKey, hulls: last?.key === companyKey ? last.hulls : null }));
        });
    void load();
    const timer = setInterval(load, 5000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [carrier, ship.id, planetBound, companyKey, keptIds]);
  const orbit = carrier && company?.key === companyKey ? company : undefined;
  const hulls = orbit?.hulls ?? null;
  const following = new Set((hulls ?? []).filter((h) => travelsWith(h, kept)).map((h) => h.id));
  // Until the orbit is read, only the craft already attached are known to travel.
  const guests = fleet.filter((o) => (hulls ? following.has(o.id) : o.followShipId === ship.id));
  const outside = guests.filter((s) => s.status !== 'docked');
  const passengers = guests.filter((s) => s.settlers > 0);
  const loaded = ship.settlers > 0 || passengers.length > 0;
  const enRoute =
    ship.settlers > 0 &&
    ship.followShipId &&
    fleet.some((s) => s.id === ship.followShipId && s.status === 'transit');
  const settlement = loaded && body ? settlementReadout(body,lang) : null;
  const port = bodies.find((b) => b.id === ship.dockedBodyId && b.owned && ship.tankU > 0);
  const [arrivals,setArrivals]=useState<{id:string,docks:PlanetDocks|null}>()
  const arrival=body?.owned&&body.bodyType==='planet'&&body.climate!=='poison'?body.id:undefined
  useEffect(()=>{
    if(!arrival)return
    let live=true
    const refresh=async()=>{
      try{
        const p=await api.planet(arrival)
        if(live)setArrivals({id:p.id,docks:p.docks})
      }catch{if(live)setArrivals(undefined)}
    }
    void refresh()
    const timer=setInterval(refresh,5000)
    return ()=>{live=false;clearInterval(timer)}
  },[arrival])
  const targetDock=arrival&&arrivals?.id===arrival?dockForecast(ship,arrivals.docks,'arrival'):null
  // A leg towards one of the captain's own worlds founds nothing.
  const founders = body?.bodyType === 'planet' && !body.owned ? awaitingSupplies([ship, ...guests]) : [];
  // Whoever can found this world names its governors, whatever the port of departure.
  const settlers = body?.bodyType === 'planet' && !body.owned && canColonizeBody(body).ok
    ? [ship, ...guests].filter((s) => isExpedition({
        category: s.hullCategory, size: s.hullSize, items: s.itemCargo, settlers: s.settlers,
      }))
    : [];
  const homeId = legId ? undefined : ship.dockedBodyId ?? ship.hoverBodyId;
  const home = founders.length ? bodies.find((b) => b.owned && b.id === homeId) : undefined;
  // One reading of the world that pays: fuel, docks, supplies and what stays there.
  const payer = port ?? home;
  const [ground, setGround] = useState<{ id: string; planet: PlanetDetail | null; failed?: true }>();
  useEffect(() => {
    if (!payer) return;
    let live = true;
    const read = () => api.planet(payer.id)
      .then((planet) => { if (live) setGround({ id: payer.id, planet }); })
      .catch(() => { if (live) setGround((last) => ({ id: payer.id, planet: last?.id === payer.id ? last.planet : null, failed: true })); });
    void read();
    const timer = setInterval(read, 5000);
    return () => { live = false; clearInterval(timer); };
  }, [payer?.id]);
  const reading = payer && ground?.id === payer.id ? ground : undefined;
  const planet = reading?.planet ?? null;
  // A failed reading keeps the last fuel figure and leaves the rest to the server.
  const unread = !!reading?.failed;
  const unknown = !!port && unread;
  const reservoir = port && planet ? planet.stock['fuel_' + ship.fuelType]?.amount ?? 0 : null;
  const berth = port && planet && !unread ? dockForecast(ship, planet.docks, 'departure') : null;
  const larder = home && reading ? { id: home.id, stock: planet && !unread ? pantryOf(planet.stock) : null } : undefined;
  const held = supplyHold(home?.id, larder, groupsOf(founders));
  const leg = flightReading(ship, bodies, me?.timeScale ?? 1, port ? (reservoir ?? 0) : 0, now);
  if (!leg) return null;
  const homeLow = planet && !unread ? homeAfterLaunch(reservesOf(planet), {
    expeditions: home ? groupsOf(founders) : [], fuel: port ? { [ship.fuelType]: leg.topUp } : {},
  }) : [];
  const { departure } = leg;
  const engine = engineEffect(ship.hullCategory, ship.engineType, lang, true);
  const engineSpeed = engineTravel(ship.hullCategory, ship.engineType).speed;
  const pc = Math.hypot(departure.x - target.x, departure.y - target.y);
  const subjectToStops = ship.hullCategory !== 'personal';
  const stops = surveyLive && subjectToStops ? chartStops(departure, target, bodies) : [];
  const estimate = returnPassage(pc, leg, {
    shares: lineMeetings(departure, target, stops).map(m => m.share),
    hoverPerDay: subjectToStops ? lineHoverFuel(ship) : 0,
  });
  const boost = boostSummary(leg.paces, pc, lang);
  const { outboundDays: duration, burn, arrivalFuel: left } = estimate;
  const wall = (duration * GAME_DAY_SECONDS * 1000) / (me?.timeScale ?? 1);
  const stores=pressure(ship)
  const low = leg.crewDays !== null && leg.crewDays <= duration;
  const { outlook } = leg;
  // A flight under way goes on without the Forged. Say what it will miss.
  const falters = !low && outlook?.next?.kind === 'standby' && outlook.next.days <= duration;
  const unfit = crewBlock(lang, ship, duty(ship));
  const manifest = outlook ? assessSupplies(ship.survival, ship.crewPeople, survivalDrainMult(ship.accessories)).readings : [];
  // The food to pack stands beside what the crew has, not under the stops.
  const pack = subjectToStops && ship.crewCount > 0 && <>
    <dt>{lineWords[lang].pack}</dt>
    <dd>{durationPair(estimate.reserve.packDays * GAME_DAY_SECONDS * 1000, me?.timeScale ?? null, lang)}</dd>
  </>;
  // A reserve that a loss line names is not named again under the fuel.
  const named = outlook ? [
    outlook.lossDays === 0 ? outlook.lossKey : null,
    outlook.standby ? (ship.survival.cells > 0 ? 'water' : 'cells') : null,
    outlook.next && outlook.next.days > 0 ? outlook.next.key : null,
  ] : [];
  const coupled = ship.transfer || ship.anchoredProbeId;
  const alarm = fleeAlarmFraction(ship.accessories, SURVIVAL_ALARM_FRACTION);
  const loading = !!port && reservoir === null && !unknown;
  const blocked = changedLeg
    ? legends.blockedCourseChanged
    : enRoute
    ? legends.blockedCarrier
    : expired || changedOrigin || changedTarget
      ? legends.blockedContact
      : pc <= 1e-9 || (pc < MIN_FLIGHT_PC && !((legId || ship.status === 'idle') && !ship.followShipId && (body?.artificial||activeGate)))
        ? legends.blockedNear
        : target.x < 0 || target.y < 0 || target.x >= UNIVERSE_SIZE_PC || target.y >= UNIVERSE_SIZE_PC
          ? legends.blockedOutside
          : !mayVisit(ship, body)
            ? legends.blockedSovereign
            : loaded && body?.bodyType !== 'planet'
              ? legends.blockedSettlers
              : unfit
                ? unfit
                : duty(ship) > ship.crewCount
                  ? legends.blockedCrew
                  : coupled
                    ? legends.blockedLine
                    : ship.installingItem || ship.morphingShield
                      ? legends.blockedRefit
                      : !legId && !['docked', 'hovering', 'idle'].includes(ship.status)
                        ? legends.blockedClearance
                        : loading
                          ? legends.blockedDepot
                          : held
                            ? berthLabels[lang][held === 'short' ? 'suppliesMissing' : 'suppliesReading']
                          : carrier && !orbit
                            ? orbitLabels[lang].reading
                          : !unknown && left < -1e-9
                            ? legends.blockedShort +
                              routeValue((-left), lang, 2) +
                              legends.blockedRefuel
                            : '';
  const targetName = surveyLive && !expired ? (body?.name ?? target.beacon?.name ?? (target.id ? legends.lastFix : legends.deepSpace)) : legends.lastFix;
  return createPortal(
    <div
      className="crew-overlay course-overlay"
      {...backdrop}
    >
      <div
        role="dialog"
        className="course-slip"
        ref={focus}
        tabIndex={-1}
        aria-modal="true"
        aria-labelledby="course-title"
      >
        <header>
          <div>
            <span className="atg-kicker">{legends.navigationFreeFlight}</span>
            <h2 id="course-title">{legends.reviewCourse}</h2>
            <strong>
              {ship.name} <ArrowRight size={14} /> {targetName}
            </strong>
          </div>
          <img src={hullPortrait(ship)} width="137" height="88" alt="" />
        </header>
        <TripSight lang={lang} name={targetName} target={target} body={body} distancePc={pc} fleet={fleet} wrecks={wrecks}
          gate={activeGate} sight={sight} />
        {subjectToStops && <StopList lang={lang} stops={stops} reserve={estimate.reserve}
          scale={me?.timeScale ?? null} crew={false} arrival={now + wall} warning/>}
        {surveyLive && star && <SolarApproach star={star} ship={ship} working={working} busy={busy} radius={radius} onMode={setWorking} onSet={setRadius}/>}
        {settlers.length > 0 && body?.size && <FoundingGovernors world={targetName} size={body.size} ships={settlers} />}
        <div className="course-console" data-powered={leg.capacity > 0}>
          <dl>
            {legId && !changedLeg && <>
              <dt>{legends.turnPosition}</dt>
              <dd>{routeValue(departure.x, lang, 2)} · {routeValue(departure.y, lang, 2)}&nbsp;pc</dd>
            </>}
            {settlement && (
              <>
                <dt>{legends.settlement}</dt>
                <dd data-low={!settlement.ok && !body?.owned}>{settlement.label}</dd>
              </>
            )}
            <dt>{legends.speedHold}</dt>
            <dd>
              {routeValue(leg.speed, lang, 2)}&nbsp;{legends.pcDay} {Math.round(leg.hold * 100)}{percentSign(lang)}
              {engineSpeed !== 1 && ` · ${engineLabels[lang].engine} ${engineShift(engineSpeed, lang)}`}
            </dd>
            {boost && (
              <>
                <dt>{primerLabels[lang].boost}</dt>
                <dd>{boost}</dd>
              </>
            )}
            {engine && (
              <>
                <dt>{engineLabels[lang].effect}</dt>
                <dd>{engine}</dd>
              </>
            )}
            {leg.armorWeight > 0 && (
              <>
                <dt>{legends.armourTotalLoad}</dt>
                <dd>
                  +{Math.round(leg.armorWeight * 100)}{percentSign(lang)} · {Math.round(leg.load * 100)}{percentSign(lang)}
                </dd>
              </>
            )}
            <dt>{legends.flightTime}</dt>
            <dd>
              {routeValue(duration, lang, 3) + (lang === 'fr' ? '\u00a0j de jeu' : '\u00a0game d')} · {realWait(wall, lang)}
            </dd>
            {leg.slingWear > 0 && (
              <>
                <dt>{legends.gravityAssist}</dt>
                <dd data-low>−{routeValue(leg.slingWear, lang, 2)} {legends.hp}</dd>
              </>
            )}
            {!outlook && pack}
            {outlook && (
              <>
                {leg.crewDays !== null && <>
                  <dt>
                    <Users size={15} /> {legends.crewEndurance}
                  </dt>
                  <dd data-low={low}>
                    {routeValue(leg.crewDays, lang, 2)}&nbsp;{legends.dayShort} · {leg.crewRange == null ? null : routeValue(leg.crewRange, lang, 1)}&nbsp;pc
                  </dd>
                </>}
                {pack}
                {manifest.map(({ key, grams, days: left }) => <Fragment key={key}>
                  <dt>{supplyName(lang, key)}</dt>
                  <dd data-low={grams === 0 || undefined} data-supply={key}>
                    {grams === null ? legends.legacyManifest : formatMass(grams, lang)}
                    {left === null ? '' : ' · ' + formatDays(left, lang)}
                  </dd>
                </Fragment>)}
                <dt>{legends.emergencyReturn}</dt>
                <dd>{ship.fleeArmed ? `${legends.armedAt} ` + Math.round(alarm * 100) + percentSign(lang)+(stores?' · '+(routeValue(+stores.alarm.toFixed(2), lang))+'\u00a0'+legends.dayShort:'') : legends.disarmed}</dd>
              </>
            )}
          </dl>
          {source?.climate==='poison'&&!source.annihilated&&ship.harvestRig&&
            <p className="course-fix">{legends.poisonWorldHoverOver} {source.name} {legends.toUseTheNoxWinch} {ship.shields.radio?legends.radioShieldOnline:`${legends.whileExtractingExpect} `+routeValue(+noxWearPerDay(ship.hull.maxHp,false).toFixed(2), lang)+` ${legends.hpOfToxicWearPer}`} {legends.allowFuelForAHeavier}</p>}
          {leg.capacity > 0 && (
            <div className="course-engine">
              <dl>
                {leg.capacity > 0 && (
                  <>
                    {legId && !changedLeg && departure.unburned && <>
                      <dt>{legends.fuelUnburned}</dt>
                      <dd>{gradeList(departure.unburned, lang)}</dd>
                      {!!ship.mission?.payment?.scoop && <>
                        <dt>{legends.unearnedPickup}</dt>
                        <dd>−{routeValue(ship.mission.payment.scoop.unearned, lang, 2)}&nbsp;u</dd>
                      </>}
                    </>}
                    <dt>
                      <Fuel size={15} /> {legends.fuelAtLaunch}
                    </dt>
                    <dd>
                      {routeValue(leg.usable, lang, 2)}&nbsp;/&nbsp;{leg.capacity}&nbsp;u
                    </dd>
                    {!!port && (
                      <>
                        <dt>{legends.portRefill}</dt>
                        <dd>
                          {unknown
                            ? legends.unknown
                            : loading
                              ? legends.reading
                              : '+' + routeValue(leg.topUp, lang, 2) + '\u00a0u ' + tankLabel(lang, ship.fuelType)}
                        </dd>
                      </>
                    )}
                    {leg.fuelRange !== null && <>
                      <dt>{legends.poweredRange}</dt>
                      <dd>{routeValue(leg.fuelRange, lang, 2)}&nbsp;pc</dd>
                    </>}
                    <dt>{legends.tripBurn}</dt>
                    <dd>{routeValue(burn, lang, 2)}&nbsp;u</dd>
                    <dt>{legends.fuelAtArrival}</dt>
                    <dd data-low={left < 0}>{routeValue(Math.max(0, left), lang, 2)}&nbsp;u</dd>
                  </>
                )}
              </dl>
              <div className="course-strip">
                <div className="course-hardware">
                  <img
                    className="course-meter"
                    src={
                      'data:image/svg+xml;charset=utf-8,' +
                      encodeURIComponent(
                        roundTripFuelSvg({
                          lang,
                          available: leg.usable,
                          capacity: leg.capacity,
                          outbound: burn,
                          inbound: burn,
                          width: 340,
                        }),
                      )
                    }
                    alt={legends.twoLegFuelEstimateThe}
                  />
                  <div className="course-route" data-low={!estimate.returnReady}>
                    <span>
                      {estimate.returnReady
                        ? legends.returnCovered
                        : left < -1e-9
                          ? legends.outOfRange
                          : legends.returnShortfall}
                    </span>
                    <strong>
                      {estimate.fuelMargin < -1e-9 ? '−' : '+'}
                      {routeValue(Math.abs(estimate.fuelMargin), lang, 2)}&nbsp;u
                    </strong>
                  </div>
                  <p>{legends.sameLoadNormalThrust} {routeValue(estimate.homeDays, lang, 2)}&nbsp;{legends.dayShort} {body?.owned?legends.backToDeparture:legends.home}</p>
                  {estimate.crewMargin != null && (
                    <p data-alert={estimate.crewMargin <= 0 || undefined}>
                      {legends.crewMargin} {estimate.crewMargin >= 0 ? '+' : ''}
                      {routeValue(estimate.crewMargin, lang, 2)}&nbsp;{legends.dayShort}
                      {leg.limiting && !named.includes(leg.limiting) && ` · ${legends.firstShort}${supplyNoun(lang, leg.limiting)}`}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
        {carrier && (
          <OrbitCompany lang={lang} carrier={ship.name} hulls={hulls} failed={!!orbit && !orbit.hulls} kept={kept} codes={codes}
            busy={busy} onKeep={(id) => setKeptIds((ids) => (ids.includes(id) ? ids.filter((k) => k !== id) : [...ids, id]))} />
        )}
        <CourseHazards lang={lang} ship={ship} escorts={outside}
          flown={legId ? flownLeg(ship, now, me?.timeScale ?? 1) : undefined}
          leg={plottedLeg(departure, target, leg.paces, me?.timeScale ?? 1)}
          slingWear={leg.slingWear} bodies={bodies} fields={fields} codes={codes} live={surveyLive} />
        {([berth,targetDock] as const).map(f=>{
          if(!f)return null
          const departure=f.role==='departure'
          const where=(departure?port?.name:body?.name)??''
          const fr=lang==='fr'
          const title=departure?(fr?'Quai de retour':'Return dock'):(fr?'Quai d’arrivée':'Arrival dock')
          const size=f.hull.toUpperCase()
          const state=f.state==='too-small'?(fr?'Coque '+size+' · Astroport N'+f.minLevel+' minimum':'Hull '+size+' needs spaceport L'+f.minLevel+' or better'):
            f.state==='full'?(fr?'Complet':'Compatible docks full'):(fr?'Gabarit compatible':'Fits current port')
          return <details key={f.role} className="dock-observation" data-alert={f.state!=='ok'||undefined}>
           <summary>{title} · {where} · {state}{f.state!=='ok'&&(fr?' · Prévoir le survol':legends.planToHover)}</summary>
           <PortClearance destination={where} lang={lang} {...f}/>
          </details>
        })}
        {passengers.map((s) => (
          <div key={s.id}>
            <strong>
              {s.name} · {s.status === 'docked' ? placeTitle(s, spoken, [ship]) : legends.escort}
            </strong>
            <PassageRisk count={s.settlers} risk={s.passengerRisk} />
          </div>
        ))}
        {ship.settlers > 0 && <PassageRisk count={ship.settlers} risk={ship.passengerRisk} />}
        {founders.length > 0 && <SupplyReview world={home?.name ?? null} stock={larder?.stock ?? null}
          unknown={!!larder && !larder.stock} expeditions={groupsOf(founders)} />}
        {outlook && crewLines(lang, outlook, ship.survival).map(({ tone, text }) => {
          const days = tone === 'plain' ? lossDaysApart(outlook.next, manifest, lang) : null;
          return <p key={text} data-alert={tone !== 'plain' || undefined} className="course-loss">
            {text}{days && ' · ' + days}
          </p>;
        })}
        {low && <p data-alert>{legends.provisionsDoNotCoverThe}</p>}
        {falters && <p data-alert>{legends.forgedStopOnTheWay}</p>}
        {legId && !changedLeg && <p>{legends.turnFromCurrentPosition}</p>}
        {programmeRunning && <p className="course-fix">{legends.launchPausesProgramme}</p>}
        <p>{legends.interceptionPossibleEstimatesExcludePickups}</p>
        {target.beacon && !expired && (
          <p className="course-fix">{legends.fixedCoordinatesNoPursuitOr}</p>
        )}
        {body?.artificial && (
          <p className="course-fix">
            {legends.mobileHabitatFlightEndsAt}
          </p>
        )}
        <footer>
          {blocked && (
            <p id="course-blocked" role="status" data-alert>
              {blocked}
            </p>
          )}
          {!blocked && payer && <HomeWarning id="course-home" planetId={payer.id} world={payer.name} low={homeLow} amountsShown />}
          <button type="button" className="chart-key" disabled={busy} onClick={cancel}>
            <X size={16} aria-hidden /> {legends.cancelCourse}
          </button>
          <button type="button" className="chart-key" disabled={busy} onClick={back}>
            <ArrowLeft size={16} /> {legends.adjustCourse}
          </button>
          <button
            type="button"
            className={blocked || busy ? 'chart-key' : 'chart-key chart-key--hot'}
            disabled={busy || !!blocked}
            aria-describedby={blocked ? 'course-blocked' : homeLow.length ? 'course-home' : undefined}
            onClick={() => {
              if (busy || blocked) return;
              setBusy(true);
              // Only hulls still listed as able to stay: a stale mark is not an order.
              void launch(target, (hulls ?? []).filter((h) => h.follows && h.place !== 'berth' && kept.has(h.id)).map((h) => h.id));
            }}
          >
            {busy ? legends.transmitting : legends.launch}
            {blocked ? <Lock size={16} stroke="var(--light-warm)" aria-hidden /> : <ArrowRight size={16} aria-hidden />}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
