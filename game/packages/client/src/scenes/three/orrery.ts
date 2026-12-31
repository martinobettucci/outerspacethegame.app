/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-98 | docs/DESIGN_SYSTEM_APP.md §14.147 | docs/MANUAL_PLAN.md §10.131 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-65 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.81 | docs/DESIGN_SYSTEM_APP.md §14.9/14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @spec docs/BACKLOG.md#O1-64 | docs/DAT.md §14.80 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/MANUAL_PLAN.md §10.78 */
/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §17 | docs/ANIMATION.md §16 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/** @spec docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228
import { pictureDensity } from '../../desktopPage/density';
import { gameNow } from '../../hooks/devClock';
import { motionSignal } from '../../access/motionSignal';
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
import {starfall} from './starfall';
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
import { hiddenArc, hitSignal, type Plot } from './signalBerths';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { chartDeck, gateNoise } from '../../audio/civicSound';
import { project } from '../../audio/locations';
import { hullNoise } from '../../audio/hullVoices';
import { detailAt } from '../../audio/aimMix';
import type { Emission } from '../../audio/listeningDesk';
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.7–§14.8 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
import { sameDebrisPicture } from '../debrisField';
import { recoveryLines } from './recoveryLines';
import { aperture } from './aperture';
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { carryScope, scopeClearance, sweepAngle, type LocalScope } from './telescope';
import type { GalaxyBody, DerelictView, JunkFieldView, ShipView, StargateView } from '../../api';
import { celestial, nearestSun } from './celestials';
import { gateState } from './gate';
import {
  stationLeaders,
  interpolatedShip,
  chartFootprints,
  chartPanels,
  panelShift,
  nameDiscs,
  recoveryPlots,
  chartLabels,
  frameHeight,
  prepareChart,
  type ChartLabel,
} from './chartLayout';
import { freeBerth, markerSignature, navigationAids, ringRoom, shipMarker, type Footprint } from './chartTraffic';
import { deepSky } from './deepSky';
import { courseLine, type PlannedCourse } from './courseLine';
import { fieldPortrait, worldPortrait } from './worldPortrait';
import { disposeTree, lights, seedOf } from './atelier';
import { Picture } from './picture';
import type { PlanView } from './orbit';
import { SurfaceLibrary } from './surfaces';
import { chartStations, type Station } from '../whereabouts';
import { ORBIT_PERIOD, markDiscs, orbitLane, placeMarks, type Plate, type WorldMark } from './chartOrbit';
import { createRenderer } from './renderer';
import { followRing, glideStep, type Glide } from './followRing';

export type ChartPick = {
  x: number;
  y: number;
  body?: GalaxyBody;
  ship?: ShipView;
  signal?: import('../../components/recovery').Signal;
};
export interface ChartActions {
  pick: (what: ChartPick) => void;
  update: (labels: ChartLabel[], pose: PlanView, plots: Plot[], marks: WorldMark[]) => void;
  cancel: () => void;
  release: () => void;
  /** Hover title of a recovery contact, in the captain's language. */
  title?: (kind: import('../../components/recovery').Signal['kind']) => string;
  listen?: (sources: Emission[], zoom: number) => void;
}

export function createChart(mount: HTMLElement, initial: GalaxyBody[], actions: ChartActions) {
  const scene = new T.Scene(),
    rig = prepareChart(initial, mount.clientWidth / Math.max(1, mount.clientHeight));
  const renderer = createRenderer({ powerPreference: 'high-performance' });
  renderer.setClearColor(0x040713);
  const surface = renderer.domElement;
  surface.tabIndex = 0;
  mount.append(surface);
  const pref = motionSignal();
  let last = 0,
    id = 0,
    stopped = false,
    dirty = true;
  const invalidate = () => {
    dirty = true;
  };
  const cloudsReady = { value: false };
  const clouds = new T.TextureLoader().load(
    '/generated/cirrus.webp',
    () => {
      if (!stopped) {
        cloudsReady.value = true;
        invalidate();
      }
    },
    undefined,
    () => {
      /* Procedural weather remains available during an outage. */
    },
  );
  clouds.wrapS = clouds.wrapT = T.MirroredRepeatWrapping;
  clouds.userData.library = true;
  const weather = { map: clouds, loaded: cloudsReady };
  let passage: {
    from: string;
    to: string;
    started: number;
    effects: ReturnType<typeof aperture>[];
  } | null = null;
  function endPassage() {
    if (!passage) return;
    for (const effect of passage.effects) disposeTree(effect.mesh);
    passage = null;
  }
  function transit(from: string, to: string) {
    endPassage();
    if (stopped || pref.matches || !aids.stationAt(from)) return;
    const effects = [aperture(false)];
    // The local button never supplies a position for an unseen exit.
    if (aids.receives(from,to) && aids.stationAt(to)) effects.push(aperture(true));
    for (const effect of effects) scene.add(effect.mesh);
    passage = { from, to, started: performance.now(), effects };
    invalidate();
  }
  function advancePassage(now: number) {
    if (!passage) return;
    const { from, to, started, effects } = passage;
    if (pref.matches || now - started > 1450) {
      endPassage();
      return;
    }
    let lit = false;
    for (const [index, glow] of effects.entries()) {
      const at = index===0?aids.stationAt(from):aids.receives(from,to)?aids.stationAt(to):undefined;
      if (!at) {
        glow.mesh.visible = false;
        continue;
      }
      glow.mesh.position.copy(at);
      glow.mesh.scale.setScalar(T.MathUtils.clamp(17 * rig.scale, 54, 232) / rig.scale);
      if (glow.update((now - started) / 1000)) lit = true;
    }
    if (!lit) endPassage();
  }
  const picture = new Picture(
    renderer,
    { bloom: 0.28, exposure: 0.91, contact: 0, samples: 2 },
    invalidate,
  );
  const material = new SurfaceLibrary(scene, invalidate);
  const sky = deepSky(scene, invalidate);
  const { sun, rim } = lights(scene);
  sun.intensity = 2.19;
  rim.intensity = 1.61;
  let bodies: GalaxyBody[] = [],
    ships: ShipView[] = [],
    formation = stationLeaders([]),
    junk: JunkFieldView[] = [],
    wrecks: DerelictView[] = [],
    gates: StargateView[] = [];
  const recovery = recoveryLines(scene);
  let aids = navigationAids([], [], [], []);
  scene.add(aids);
  let selected: string | null = null,
    active: string | undefined,
    targeting = false;
  let tracking = false,
    gateProgress = '';
  let positionsDirty = true;
  let lastCenter = { x: rig.view.x, z: rig.view.z };
  let planned: { course: PlannedCourse; line: ReturnType<typeof courseLine> } | null = null;
  const ring = followRing(mount);
  let glide: Glide | null = null;
  /** The fix of the followed craft, from the whole fleet: a landed craft has no
   * marker and can still be tracked. */
  function followed() {
    const vessel = formation.ordered.find((ship) => ship.id === active);
    return vessel && (formation.leaders.get(vessel.id) ?? vessel);
  }
  /** Where the craft is drawn. Without a hull on the chart, where it stands. */
  function craftSpot() {
    const hit = active && markers.get(active)?.hit;
    if (hit && hit.r) return hit;
    const course = followed();
    if (!course) return null;
    const p = interpolatedShip(course, gameNow());
    return { ...rig.project(p.x, p.y), r: 0 };
  }
  function release() {
    if (!tracking || targeting) return;
    tracking = false;
    glide = null;
    ring.play(false, craftSpot, pref.matches);
    actions.release();
  }
  function follow() {
    if (!tracking || !active || targeting || planned) return;
    const course = followed();
    if (!course) return;
    const p = interpolatedShip(course, gameNow());
    if (glide) {
      const step = glideStep(glide, p, performance.now());
      if (step.done) glide = null;
      rig.focus(step.x, step.y);
      layout();
      return;
    }
    if (p.x === rig.view.x && p.y === rig.view.z) return;
    // Avoid rebuilding and publishing identical labels at the display
    // refresh rate on long flights. Always align the final resting point.
    if (course.mission && Math.hypot(p.x - rig.view.x, p.y - rig.view.z) * rig.scale < 0.45) return;
    rig.focus(p.x, p.y);
    layout();
  }
  const markers = new Map<string, ReturnType<typeof shipMarker>>();
  let worlds: ReturnType<typeof celestial>[] = [];
  const hosts = new Map<string, GalaxyBody>();
  let obstacles: Footprint[] = [];
  let plots: Plot[] = [];
  const screenRadius = new Map<string, number>();
  let stations = new Map<string, Station>();
  let held = new Map<string, number>();
  const plates = new Map<string, Plate>();
  /** Angle of each debris field around its world. */
  const berths = new Map<string, number>();
  let sensor: T.Object3D | undefined;
  /** Craft in orbit, by world, as far as they change the room of a ring. */
  let traffic = '';
  // Fixed obstacles of the current view: worlds, names, gates and salvage.
  let settled: Footprint[] = [];

  function layout() {
    positionsDirty = true;
    lastCenter = { x: rig.view.x, z: rig.view.z };
    const discs = chartFootprints(rig, bodies);
    screenRadius.clear();
    for (const [i, d] of discs.entries()) {
      const w = worlds[i]!;
      screenRadius.set(d.id, d.r);
      w.root.scale.setScalar(d.r / Math.max(1e-8, rig.scale * w.radius));
    }
    const panels = chartPanels(mount);
    // The destination under review is named first, before its neighbours.
    const labels = chartLabels(rig, bodies, planned?.course.id ?? selected, discs, panels);
    obstacles = [...discs];
    plates.clear();
    for (const label of labels) {
      const y = label.y + label.lift + 11;
      plates.set(label.id, { x: label.captionX - label.x, y: y - label.y, w: label.captionWidth, h: 22 });
      obstacles.push(...nameDiscs(label));
    }
    const names = labels.map((l) => ({
      x: l.captionX - l.captionWidth / 2,
      y: l.y + l.lift,
      w: l.captionWidth,
      h: 22,
    }));
    const marks = placeMarks(discs, held, [...names, ...panels], rig);
    const rings = new Map<string, number[]>();
    for (const s of ships) {
      const { place, bodyId } = stations.get(s.id)!;
      if (place === 'orbit') rings.set(bodyId!, [...(rings.get(bodyId!) ?? []), ringRoom(s, rig.scale)]);
    }
    sensor = scene.getObjectByName('tele-scan-sweep');
    const scope = sensor?.userData.scope as LocalScope | undefined;
    plots = recoveryPlots(rig, wrecks, junk, [...obstacles, ...markDiscs(marks)], selected, {
      bodies,
      discs: screenRadius,
      rings,
      berth: freeBerth(rig.scale),
      plates,
      panels,
      scope: scope && scopeClearance(rig, scope),
      kept: berths,
    });
    actions.update(labels, { ...rig.view }, plots, marks);
    invalidate();
  }
  function frame(w: number, h: number) {
    const shift = panelShift(mount, targeting ? null : active ? 'ship' : selected ? 'body' : null);
    rig.resize(w, h, Math.min(w / 138, h / frameHeight), shift.x, shift.y);
  }
  function resize() {
    const w = mount.clientWidth,
      h = mount.clientHeight;
    if (!w || !h) return;
    const density = Math.min(pictureDensity(1.65), Math.sqrt(4_000_000 / (w * h)));
    renderer.setPixelRatio(density);
    renderer.setSize(w, h);
    frame(w, h);
    layout();
  }
  /** Speed of the game clock, for the hour of each world. */
  let pace = 1;
  function populate(
    next: GalaxyBody[],
    fleet: ShipView[],
    scrap: JunkFieldView[],
    dead: DerelictView[],
    links: StargateView[],
    scale = 1,
  ) {
    winching.clear()
    for(const s of fleet)if(s.noxWork)winching.add(s.noxWork.world)
    pace = scale;
    recovery.update(fleet, dead, scale);
    const changed = bodies !== next;
    const stamp = links.map((g) => [g.id,g.aBodyId,g.bBodyId,gateState(g,gameNow()),g.lostBodyId].join(':')).join();
    const lightsChanged = !sameDebrisPicture(junk, scrap) || wrecks !== dead;
    if (changed || lightsChanged || links !== gates || stamp !== gateProgress) {
      gateProgress = stamp;
      disposeTree(aids);
      junk = scrap;
      wrecks = dead;
      gates = links;
      aids = navigationAids(next, scrap, dead, links);
      material.finish(aids);
      scene.add(aids);
    }
    if (changed) {
      for (const world of worlds) disposeTree(world.root);
      bodies = next;
      const suns = bodies.filter((b) => b.bodyType === 'star');
      hosts.clear();
      worlds = bodies.map((b) => {
        const w = celestial(b, b.bodyType === 'planet' ? nearestSun(b, suns) : undefined, weather, () => pace);
        if (b.artificial) material.finish(w.root);
        scene.add(w.root);
        hosts.set(b.id, b);
        return w;
      });
    }
    const reading = chartStations(fleet, new Set(next.map((b) => b.id)));
    const counted =
      reading.held.size !== held.size || [...reading.held].some(([id, n]) => held.get(id) !== n);
    ({ stations, held } = reading);
    formation = stationLeaders(fleet);
    ships = formation.ordered.filter((s) => reading.drawn.includes(s));
    fleet = reading.drawn;
    const orbits = ships
      .map((s) => ({ s, at: stations.get(s.id) }))
      .filter(({ at }) => at?.place === 'orbit')
      .map(({ s, at }) => [at!.bodyId, s.hullCategory, s.hullSize].join(':'))
      .join();
    const rerouted = junk.length > 0 && orbits !== traffic;
    traffic = orbits;
    if (changed || lightsChanged || counted || rerouted) layout();
    positionsDirty = true;
    const ids = new Set(fleet.map((s) => s.id));
    for (const [id, m] of markers)
      if (!ids.has(id)) {
        disposeTree(m.root);
        markers.delete(id);
      }
    for (const s of fleet) {
      const old = markers.get(s.id);
      const fine = fleet.length <= 8;
      if (old?.signature === markerSignature(s) + fine) continue;
      if (old) disposeTree(old.root);
      const marker = shipMarker(s, fine, old?.engine);
      scene.add(marker.root);
      material.finish(marker.root);
      markers.set(s.id, marker);
    }
    invalidate();
  }

  const moves = (s: ShipView) =>
    !!s.mission || !!formation.leaders.get(s.id)?.mission;
  /** Craft in orbit share one ring per world. A winch keeps its ring still. */
  function tickOrbits(seconds: number) {
    const rings = new Map<string, ShipView[]>();
    for (const s of ships) {
      const at = stations.get(s.id);
      if (at?.place !== 'orbit' || !at.bodyId) continue;
      const ring = rings.get(at.bodyId);
      if (ring) ring.push(s);
      else rings.set(at.bodyId, [s]);
    }
    for (const [id, ring] of rings) {
      const world = hosts.get(id)!;
      const disc = { ...rig.project(world.x, world.y), r: screenRadius.get(id) ?? 0 };
      const hull = Math.max(...ring.map((s) => markers.get(s.id)?.fit(rig, s) ?? 0));
      const clock = ring.some((s) => s.noxWork) ? 0 : seconds;
      ring.forEach((s, i) => {
        const lane = (t: number) => orbitLane(disc, i, ring.length, hull, t, plates.get(id));
        markers.get(s.id)?.circle(rig, s, lane(clock), lane(clock + ORBIT_PERIOD / 360), active);
      });
    }
  }
  function tickShips(seconds: number) {
    tickOrbits(seconds);
    const full = positionsDirty;
    if (!full && !ships.some((s) => s.mission)) return;
    positionsDirty = false;
    if (full) {
      settled = obstacles.slice();
      aids.layOut(rig, settled, screenRadius, plots);
      for (const s of ships) {
        const { place, bodyId } = stations.get(s.id)!;
        if (place !== 'orbit') continue;
        // A stopped neighbour keeps clear of the whole ring, not of one hull.
        const world = hosts.get(bodyId!)!,
          hull = markers.get(s.id)?.hit.r ?? 0;
        const reach = (screenRadius.get(bodyId!) ?? 0) + 12 + hull * 2;
        settled.push({ ...rig.project(world.x, world.y), r: reach });
      }
    }
    const at = gameNow(),
      positions = new Map<string, number>(),
      occupied = settled.slice();
    for (const s of ships) {
      const station = stations.get(s.id);
      if (station?.place === 'orbit') continue;
      const leader = formation.leaders.get(s.id);
      const course = leader ?? s;
      const key = course.x + '-' + course.y;
      const i = positions.get(key) ?? 0;
      positions.set(key, i + 1);
      const marker = markers.get(s.id);
      if (!full && !moves(s)) {
        // A craft at rest keeps the place it was given in this view.
        if (marker) occupied.push(marker.hit);
        continue;
      }
      marker?.tick(rig, at, s, i, occupied, active, leader, leader && markers.get(leader.id)?.hit);
      if (s.id === active && course.mission) {
        const position = interpolatedShip(course, at);
        for (const node of scene.children) {
          if (node.name === 'reserve-orbit-' + s.id) node.position.set(position.x, 0.6, position.y);
        }
      }
    }
  }

  type Remnant={effect:ReturnType<typeof starfall>,at:number}
  const remnants=new Set<Remnant>()
  const retire=(remnant:Remnant)=>{
    scene.remove(remnant.effect.root)
    remnant.effect.dispose()
    remnants.delete(remnant)
  }
  function nova(sun:GalaxyBody) {
    if(stopped||pref.matches||sun.bodyType!=='star')return
    const effect=starfall(seedOf(sun.id)/4294967296,
      sun.starFuelType==='hot'||sun.starFuelType==='cold'?sun.starFuelType:'gas')
    const extent=screenRadius.get(sun.id)
    effect.root.scale.setScalar(extent!==undefined ? extent/rig.scale : 14)
    effect.root.position.set(sun.x,.01,sun.y)
    scene.add(effect.root)
    remnants.add({effect,at:performance.now()})
    invalidate()
  }
  const winching=new Set<string>()
  let acousticAt = -Infinity, changing = false;
  let drifting = false, hullSeconds = 0;
  function render(now: number) {
    if (stopped) return;
    id = requestAnimationFrame(render);
    if (document.hidden || surface.hidden) return;
    const motion = !pref.matches;
    if (!dirty && now - last < (motion ? 1000 / 40 : changing ? 250 : Infinity))
      return;
    follow();
    // The sensor of another craft was switched on: fields leave its edge.
    if (junk.length && scene.getObjectByName('tele-scan-sweep') !== sensor) layout();
    dirty = false;
    // Hold the ring and wreck at their attained angle. The flight
    // coordinates continue to come from the server dates.
    if (drifting && motion && now - last < 2000) hullSeconds += (now - last) * .001;
    drifting = motion;
    last = now;
    const seconds = motion ? now * 0.001 : 0;
    aids.animate(seconds, !motion, hullSeconds);
    for(const remnant of remnants)if(!motion||!remnant.effect.tick(Math.max(0,(now-remnant.at)/1000)))retire(remnant)
    sky.tick(rig, seconds, renderer.getPixelRatio());
    for (const w of worlds)
      w.tick(rig.camera, seconds, w.root.scale.x * rig.scale * renderer.getPixelRatio(),winching.has(w.root.name));
    const sweep = scene.getObjectByName('tele-scan-sweep');
    if (sweep) sweep.rotation.z = sweepAngle(seconds);
    carryScope(sweep, ships, formation.leaders, gameNow());
    tickShips(hullSeconds);
    if (planned) {
      const { course, line } = planned;
      line.tick(rig, course.from(), course.to, screenRadius.get(course.id ?? '') ?? 3, seconds);
    }
    const at = gameNow();
    recovery.tick(markers, at, seconds, !motion, aids.ties);
    const transmit = !!actions.listen && (!motion || now - acousticAt >= 75);
    const points: Emission[] = [];
    changing = false;
    for (const ship of ships) {
      const marker = markers.get(ship.id);
      if (!marker) continue;
      const burn = marker.pose(ship, formation.leaders.get(ship.id), at, now * 0.001, !motion, stations.get(ship.id)?.place === 'anchor');
      changing ||= burn.changing;
      if (transmit) {
        const location = project(marker.hit, rig.width, rig.height);
        const detail = detailAt(location.x, location.y, rig.view.zoom);
        points.push(...hullNoise(ship, burn, location, active === ship.id, false, at,
          { model: marker.hull, camera: rig.camera, detail }));
      }
    }
    if (transmit) {
      acousticAt = now;
      const { zoom } = rig.view;
      for (const { id, hit, state } of aids.rings)
        points.push(...gateNoise(id, state, project(hit, rig.width, rig.height), zoom));
      for (const b of bodies) if (b.artificial)
        points.push(...chartDeck(b, project(rig.project(b.x, b.y), rig.width, rig.height), zoom));
      actions.listen?.(points, zoom);
    }
    advancePassage(now);
    picture.draw(scene, rig.camera, now);
  }
  const motion = () => invalidate();
  pref.addEventListener('change', motion);
  const observer = new ResizeObserver(resize);
  observer.observe(mount);

  function pick(px: number, py: number) {
    const at = rig.ground(px, py);
    const result: ChartPick = { x: at.x, y: at.z };
    let best = Infinity,
      share = 0;
    for (const [i, w] of worlds.entries()) {
      const b = bodies[i]!;
      const p = rig.project(b.x, b.y);
      const d = Math.hypot(px - p.x, py - p.y);
      const r = Math.max(10, w.radius * w.root.scale.x * rig.scale);
      if (d < best && d <= r) {
        best = d;
        share = d / r;
        result.body = b;
      }
    }
    if (!targeting) result.body ??= aids.contactAt(px, py);
    if (!targeting && ships.length) {
      // Hit-test the displayed frame. Pointer motion must not run a
      // second layout, advance transit or shift a berth between frames.
      best = Infinity;
      for (const s of ships) {
        const hit = markers.get(s.id)?.hit;
        if (!hit) continue;
        const d = Math.hypot(px - hit.x, py - hit.y);
        if (d <= hit.r && d < best) {
          best = d;
          result.ship = s;
        }
      }
    }
    if (!result.ship) {
      // O1.67: a field drawn over a world for want of room stays selectable.
      result.signal = hitSignal(plots, px, py, result.body ? (targeting ? 0 : share) : 1);
      if (result.signal) delete result.body;
    }
    return result;
  }
  function manualLayout() {
    if (rig.view.x !== lastCenter.x || rig.view.z !== lastCenter.z) release();
    layout();
  }
  const detach = rig.attach(surface, manualLayout, {
    select: (x, y) => actions.pick(pick(x, y)),
    hover: (x, y) => {
      const found = pick(x, y);
      surface.style.cursor = targeting
        ? 'crosshair'
        : found.body || found.ship || found.signal
          ? 'pointer'
          : 'grab';
      surface.title =
        found.ship?.name ??
        found.body?.name ??
        (found.signal ? (actions.title?.(found.signal.kind) ?? '') : '');
    },
    leave: () => {
      surface.style.cursor = targeting ? 'crosshair' : '';
    },
  });
  const keyboard = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
    if (e.key === 'Escape') actions.cancel();
    else if (e.key === 'Enter' || e.key === ' ') {
      // A keyboard free-flight order uses the precise centre coordinate.
      actions.pick(targeting ? { x: rig.view.x, y: rig.view.z } : pick(rig.width / 2, rig.height / 2));
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };
  surface.addEventListener('keydown', keyboard);
  resize();
  id = requestAnimationFrame(render);
  return {
    scene,
    rig,
    populate,
    transit,nova,
    scoop(ship: string, field: JunkFieldView) {
      if (!pref.matches) {
        recovery.scoop(ship, field, gameNow());
        invalidate();
      }
    },
    invalidate,
    select(body: string | null, ship: string | undefined, aim: boolean, lock: boolean) {
      // Choosing a craft is not a press: only the same craft taken or left shows.
      const pressed = !!ship && ship === active && lock !== tracking;
      if (ship !== active) {
        ring.stop();
        glide = null;
      }
      tracking = lock;
      selected = body;
      active = ship;
      targeting = aim;
      if (pressed) {
        glide = lock && !pref.matches ? { x: rig.view.x, y: rig.view.z, since: performance.now() } : null;
        ring.play(lock, craftSpot, pref.matches);
      }
      frame(rig.width, rig.height);
      follow();
      surface.style.cursor = aim ? 'crosshair' : '';
      if (aim && !document.querySelector('[aria-modal=true]')) surface.focus({ preventScroll: true });
      layout();
    },
    focus(point: { x: number; y: number }, contact?: string) {
      rig.focus(point.x, point.y);
      layout();
      // Close to a large world its orbit can be out of the view.
      const away = contact ? hiddenArc(plots, contact, rig) : undefined;
      if (!away) return;
      const at = rig.ground(away.x, away.y);
      rig.focus(at.x, at.z);
      layout();
    },
    key(name: string) {
      rig.key(name);
      manualLayout();
    },
    zoom(value: number) {
      rig.set({ zoom: value });
      layout();
    },
    /** An exact view, for the course review. */
    view(pose: PlanView) {
      rig.set(pose);
      layout();
    },
    /** Draw a course under review, or remove it. */
    plan(course: PlannedCourse | null) {
      planned?.line.dispose();
      planned = course && { course, line: courseLine() };
      if (planned) scene.add(planned.line.root);
      layout();
    },
    portrait(body: GalaxyBody, canvas: HTMLCanvasElement) {
      const sun = body.bodyType === 'planet' ? nearestSun(body, bodies.filter((b) => b.bodyType === 'star')) : undefined;
      return worldPortrait(renderer, canvas, body, sun, rig.camera.quaternion, {
        weather,
        environment: scene.environment,
        finish: (root) => material.finish(root),
      }, () => pace);
    },
    /** @spec docs/BACKLOG.md#O1-75 | docs/DESIGN_SYSTEM_APP.md §14.96 */
    wreckPortrait(field: Parameters<typeof fieldPortrait>[2], canvas: HTMLCanvasElement) {
      return fieldPortrait(renderer, canvas, field, rig.camera.quaternion, {
        weather,
        environment: scene.environment,
        finish: (root) => material.finish(root),
      });
    },
    dispose() {
      stopped = true;
      cancelAnimationFrame(id);
      observer.disconnect();
      pref.removeEventListener('change', motion);
      surface.removeEventListener('keydown', keyboard);
      detach();
      endPassage();
      ring.dispose();
      planned?.line.dispose();
      for(const effect of remnants)retire(effect)
      clouds.dispose();
      sky.dispose();
      material.dispose();
      picture.dispose();
      disposeTree(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      surface.remove();
    },
  };
}
