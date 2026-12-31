/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 */
/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14 | docs/DESIGN_SYSTEM_APP.md §14.143 */
/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/** @spec docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228
import { pictureDensity } from '../../desktopPage/density';
import { gameNow } from '../../hooks/devClock';
import { useLanguage as usePanelLanguage } from '../../i18n/session';
import { fleetLabels } from '../../i18n/fleetLabels';
import {serviceTooling, serviceKey, type FitWatch} from './serviceTooling';
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { motionSignal } from '../../access/motionSignal';
import { MotionHold } from '../../access/MotionHold';
import { useReducedMotion } from '../../access/useReducedMotion';
/** @spec docs/BACKLOG.md#O2-22 | docs/FLIGHT.md §19.1 | docs/GAME_BOOK.md §8/22/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/ANIMATION.md §5.2 | docs/DESIGN_SYSTEM_APP.md §14.37 | docs/MANUAL_PLAN.md §10.16 */
import { hangingClouds } from './hangingClouds';
import { seedOf } from './atelier';
import { winchProgress } from '@atg/shared';
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import { hangExtractor } from './ventral';
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { gateNoise } from '../../audio/civicSound';
import { hullNoise } from '../../audio/hullVoices';
import { useAudio } from '../../audio/useAudio';
import { jetMeter } from './jetMeter';
import { particles } from './particles';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4 | docs/DESIGN_SYSTEM_APP.md §14.16 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
import { ownViewport } from './viewport';
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
import { gateLabel, gateModel, type GateState } from './gate';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { useEffect, useRef, useState } from 'react';
import { Move3d, RotateCcw, RotateCw, Scan, ZoomIn, ZoomOut } from 'lucide-react';
import * as T from 'three';
import type { HullAppearance } from './vessels';
type DisplayShip = HullAppearance &
  HullReading & FitWatch & { name: string; noxWork?: import('@atg/shared').NoxWork | null };
import { lights, disposeTree, randomFrom, rad } from './atelier';
import { buildVessel, hullSignature } from './vessels';
import { SurfaceLibrary } from './surfaces';
import type { DriveRecord } from './exhaust';
import { HullDrive, type HullReading } from './hullDrive';
import { mountHull } from './hullMechanism';
import { Picture } from './picture';
import { buildGear } from './props';
import type { specimen } from './stock/specimen';
import { GEAR, RESOURCES, type ResourceId } from '@atg/shared';
import { createRenderer } from './renderer';

type Specimen = { stockKey: string; name: string; resource: boolean; gate?: GateState; oneWay?: boolean };
type Subject = DisplayShip | Specimen;

function stockSculpture(entry: Specimen) {
  const piece = buildGear(entry.stockKey);
  const pivot = new T.Group();
  const box = new T.Box3().setFromObject(piece, true);
  const size = box.getSize(new T.Vector3());
  piece.position.sub(box.getCenter(new T.Vector3()));
  pivot.add(piece);
  pivot.scale.setScalar(2.94 / Math.max(0.15, size.x, size.y, size.z));
  return pivot;
}

export function hullPortrait(ship: Pick<DisplayShip, 'hullCategory' | 'hullSize' | 'probeLevel'>) {
  const suffix =
    ship.hullCategory === 'probe'
      ? '_' + Math.max(1, ship.probeLevel || 1)
      : ship.hullSize
        ? '_' + ship.hullSize
        : '';
  return '/generated/models/hull-' + ship.hullCategory + suffix + '.webp';
}

function initialCamera(stock = false, carrier = false) {
  if (carrier) return { yaw: 0.73, pitch: 0.425, zoom: 0.95, auto: true };
  return { yaw: stock ? 0.68 : 2.136, pitch: stock ? 0.49 : 0.406, zoom: 1, auto: true };
}
type CameraState = ReturnType<typeof initialCamera>;
const winchCamera = (): CameraState => ({ yaw: 1.04, pitch: 0.16, zoom: 0.95, auto: true });
function bounded(s: CameraState) {
  s.pitch = T.MathUtils.clamp(s.pitch, -1.31, 1.31);
  s.zoom = T.MathUtils.clamp(s.zoom, 0.66, 2.25);
}

/** One live turntable, including glass, engine banks, grade and fitted
 * equipment. Polling navigational state does not reset a chosen angle. */
export function VesselStage({
  ship,
  compact = false,
  leader,
}: {
  ship: DisplayShip;
  compact?: boolean;
  leader?: DriveRecord;
}) {
  const subject =
    ship.status === 'hovering' &&
    ship.followShipId &&
    ship.followShipId === leader?.id &&
    leader?.status === 'transit'
      ? { ...ship, status: leader.status, mission: leader.mission }
      : ship;
  return <Turntable object={subject} compact={compact} />;
}

/** An inventory object is inspected in the same lit bay as the hull.
 * Remount only when changing between inventory and hull, keeping the
 * viewing angle selected by the player across comparable objects. */
export function ObjectStage({
  stockKey,
  name,
  resource = false,
}: {
  stockKey: string;
  name: string;
  resource?: boolean;
}) {
  if (!(resource ? Object.hasOwn(RESOURCES, stockKey) : Object.hasOwn(GEAR, stockKey))) return null;
  return <Turntable object={{ stockKey, name, resource }} />;
}

export function GateStage({ mode, oneWay=false }: { mode: GateState; oneWay?:boolean }) {
  const lang=usePanelLanguage();
  return (
    <Turntable
      compact
      object={{
        stockKey: 'gate-' + mode+(oneWay?'-one-way':''),
        oneWay,
        gate: mode,
        resource: false,
        name: gateLabel(mode,lang)+(lang==='fr'?' · Porte stellaire':' · Stargate')+(oneWay?(lang==='fr'?' · Sens unique':' · One-way'):'') ,
      }}
    />
  );
}

function Turntable({ object, compact = false }: { object: Subject; compact?: boolean }) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const held = useReducedMotion();
  const spinKey = useRef<HTMLButtonElement>(null);
  const stock = 'stockKey' in object;
  const portrait =
    stock && object.gate
      ? '/generated/models/building-stargate_yard-3.webp'
      : stock
        ? '/generated/models/' + (object.resource ? 'resource-' : 'gear-') + object.stockKey + '.webp'
        : hullPortrait(object);
  const outer =
    !stock && !!object.status && ['idle', 'hovering', 'stranded', 'transit'].includes(object.status);
  const meter = useRef<HTMLImageElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const driveText=useRef(legends);
  useEffect(()=>{ driveText.current=legends; },[legends]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const orbit = useRef(initialCamera(stock));
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const update = useRef<() => void>(() => {});
  const subject = useRef<(entry: Subject) => void>(() => {});
  const [unavailable, setUnavailable] = useState(false);
  const [presented, setPresented] = useState('');
  const pending = stock && object.resource && !unavailable && presented !== object.stockKey;
  const [rotating, setRotating] = useState(true);
  const signature = stock
    ? object.stockKey + ':' + portrait
    : hullSignature(object) + (object.noxWork?.id ?? '') + ':' + serviceKey(object);
  const record = useRef<DisplayShip | null>(null);
  const { manager } = useAudio();
  useEffect(() => {
    record.current = 'stockKey' in object ? null : object;
    update.current();
  }, [object]);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const reduced = motionSignal();
    let renderer: T.WebGLRenderer;
    try {
      renderer = createRenderer({
        canvas: el,
        alpha: true,
        antialias: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setUnavailable(true);
      return;
    }
    const releaseCanvas = ownViewport(renderer);
    const loseMonitor = () => setUnavailable(true);
    el.addEventListener('webglcontextlost', loseMonitor);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(32, 1, 1, 84);
    scene.add(camera);
    let clouds: ReturnType<typeof hangingClouds> | undefined;
    const rig = lights(scene, true);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    rig.sun.position.set(-4.3, 4.2, -1.2);
    rig.sun.intensity = 4.86;
    rig.rim.position.set(0.66, 2, 4.4);
    rig.rim.intensity = 1.8;
    rig.sun.shadow.normalBias = 0.004;
    rig.sun.shadow.mapSize.set(1024, 1024);
    const fill = new T.DirectionalLight(0xffc28d, 0.85);
    fill.position.set(1, -2, 1.4);
    const thruster = new T.PointLight(0x59deff, 1.1, 2.78, 1.34);
    thruster.position.set(-2.39, 0.14, 0.12);
    const service = new T.PointLight(0xffcb8d, 2.36, 4.9, 1.74);
    scene.add(fill, service, thruster);
    const rand = randomFrom(316);
    const dust = new T.BufferGeometry();
    const coords = new Float32Array(105 * 3);
    for (let i = 0; i < coords.length; i++) coords[i] = (rand() - 0.5) * 8.5;
    dust.setAttribute('position', new T.BufferAttribute(coords, 3));
    const specks = new T.Points(
      dust,
      new T.PointsMaterial({
        color: 0xffe6bc,
        size: 0.014,
        transparent: true,
        opacity: 0.27,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    scene.add(specks);
    const passing = particles(1321);
    scene.add(passing.root);
    let reading = -1;
    let vessel: T.Group | undefined;
    let drones:ReturnType<typeof serviceTooling>;
    let winch: ReturnType<typeof hangExtractor>;
    let relay: ReturnType<typeof gateModel> | undefined;
    let mode: GateState | undefined;
    let sample: ReturnType<typeof specimen> | undefined;
    let selection = 0;
    function releaseSubject() {
      if (sample) {
        sample.dispose();
        sample = undefined;
      } else if (vessel) disposeTree(vessel);
      vessel = undefined;
      if (relay) manager.listener.clear(layer);
      relay = undefined;
      mode = undefined;
    }
    const drive = new HullDrive();
    let lastListen = -Infinity;
    const layer = {};
    let ignitionAt = 0;
    let paintHull: ReturnType<typeof mountHull> | undefined;
    let active = true,
      dead = false,
      frame = 0,
      last = 0,
      seconds = 0;
    const picture = new Picture(renderer, { exposure: 1.04, bloom: 0.426, samples: 4 }, paint);
    const library = new SurfaceLibrary(scene, paint, stock);
    library.ready.catch(() => {
      if (!dead) paint();
    });
    function size() {
      if (!el?.clientHeight || !el.clientWidth || dead) return;
      const w = el.clientWidth,
        h = el.clientHeight;
      renderer.setPixelRatio(Math.min(pictureDensity(1.75), 1680 / w));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      paint();
    }
    function paint() {
      if (!active || !vessel || dead || !el?.clientWidth) return;
      const params = orbit.current;
      const { pitch, yaw, zoom } = params;
      const fovHalf = rad(camera.fov * 0.5);
      const distance =
        Math.max(
          (stock ? 2.36 : 3.21) / (camera.aspect * Math.tan(fovHalf)),
          (sample ? 2.52 : stock ? 2.35 : winch ? Math.max(2.054, .5 * winch.depth + 1.013) : 2.054) / Math.tan(fovHalf),
        ) / zoom;
      camera.position
        .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
        .multiplyScalar(Math.max(3.21, distance));
      camera.lookAt(0, 0, 0);
      service.position.set(Math.sin(seconds * 0.652) * 2.65, -0.88, 1.97);
      const at = gameNow();
      const flight = record.current && drive.sample(record.current, at, performance.now() * 0.001, reduced.matches);
      const outside =
        !!record.current?.status &&
        ['idle', 'hovering', 'stranded', 'transit'].includes(record.current.status);
      specks.visible = !outside;
      passing.root.visible = outside;
      service.visible = !outside;
      if (flight) {
        passing.tick(seconds, flight.thrust, reduced.matches);
        const state = (reduced.matches?256:0) | (Math.floor(flight.heat * 8) << 4) | Math.floor(flight.thrust * 8);
        if (meter.current && reading !== state) {
          meter.current.src = jetMeter(flight.heat, flight.thrust,reduced.matches);
          reading = state;
        }
        if (indicator.current) {
          const readout=driveText.current;
          const caption=flight.phase==='cold'&&record.current?.status==='stranded'?readout.burnAdrift:{
            cold:readout.burnCold,hover:readout.burnHover,preheat:readout.burnPreheat,launch:readout.burnLaunch,
            cruise:readout.burnCruise,brake:readout.burnBrake,settle:readout.burnSettled,
          }[flight.phase];
          if (indicator.current.textContent !== caption) indicator.current.textContent = caption;
        }
        thruster.intensity = flight.power * (2.14 * flight.heat + 2.64 * flight.thrust);
        vessel.position.x = flight.surge;
        vessel.position.y = 0.044 + flight.rise;
        vessel.rotation.set(flight.roll, flight.yaw, flight.pitch, 'YXZ');
        paintHull?.(flight);
      } else {
        thruster.intensity = 0;
        // Static cargo is supported by its feet. Only hulls and gate
        // assemblies move as free-flying objects.
        vessel.position.y = sample ? (pitch >= -.048 ? .157 : 0) : 0.044 + 0.032 * Math.cos(seconds * 0.803);
        vessel.rotation.z = sample ? 0 : 0.013 * Math.sin(seconds * 0.822);
      }
      if (winch) {
        const work = flight?.power && record.current?.status === 'hovering' ? record.current.noxWork : null;
        const activePull = winch(at, flight?.time ?? 0, reduced.matches, work);
        if (clouds) clouds.root.visible = activePull;
        if (activePull) vessel.position.y += Math.max(.65, .5 * winch.depth - .52);
        if (work && activePull)
          clouds?.sample(
            seconds,
            winchProgress(work, at),
            reduced.matches,
            camera.aspect,
            camera.fov,
            yaw,
          );
      }
      if (flight && record.current && (performance.now() - lastListen >= 75 || reduced.matches || !flight.power)) {
        lastListen = performance.now();
        camera.updateMatrixWorld();
        manager.listener.field(layer, hullNoise(record.current, flight, { x: 0, y: 0 }, true, true,
          at, { model: vessel, camera, detail: 1 }), zoom * 2.7, 10, true);
      }
      specks.rotation.y = seconds * 0.0197;
      // Only part of a fitting cycle, not tied to polling or travel time.
      drones?.tick(seconds,gameNow(),reduced.matches);
      if (relay && mode) {
        const ignition = reduced.matches ? 1 : Math.min(1, (seconds - ignitionAt) / 1.4);
        relay.tick(seconds, ignition, reduced.matches);
        if (ignition < 1 || performance.now() - lastListen >= 75 || reduced.matches) {
          lastListen = performance.now();
          manager.listener.field(layer, gateNoise('inspection', mode, { x: 0, y: 0 }, undefined, ignition),
            zoom * 2.7, 10, true);
        }
      }
      sample?.tick(seconds - ignitionAt, reduced.matches,pitch);
      picture.draw(scene, camera);
    }
    function animate(now: number) {
      if (frame) cancelAnimationFrame(frame);
      if (!active || dead || document.hidden) return;
      if (reduced.matches || now - last >= 1000 / 40) {
        const dt = Math.min(0.09, (now - last) / 1000);
        if (!reduced.matches) {
          seconds += dt;
          if (orbit.current.auto) orbit.current.yaw -= dt * 0.088;
        }
        last = now;
        paint();
      }
      if (!reduced.matches) frame = requestAnimationFrame(animate);
    }
    // Reduced motion still shows the current phase if the player leaves
    // this panel open between two telemetry updates.
    const refreshPhase = window.setInterval(() => {
      if (reduced.matches && record.current && !document.hidden) paint();
    }, 500);
    const resume = () => animate(performance.now());
    const space = new ResizeObserver(size);
    const visibility = new IntersectionObserver(([entry]) => {
      active = !!entry?.isIntersecting;
      if (!active) manager.listener.clear(layer);
      resume();
    });
    space.observe(el);
    visibility.observe(el);
    update.current = paint;
    subject.current = (next) => {
      drones?.dispose();
      drones=undefined;
      releaseSubject();
      const request = ++selection;
      if ('stockKey' in next && next.resource) {
        // The entire instrument (including the sign-in image) should never
        // download the cargo workshop merely to draw an icon.
        renderer.clear();
        import('./stock/specimen').then(({specimen}) => {
          if (dead || request !== selection) return;
          sample = specimen(next.stockKey as ResourceId, false);
          install(next);
          setPresented(next.stockKey);
        }).catch(() => {
          if (!dead && request === selection) loseMonitor();
        });
        return;
      }
      install(next);
    };
    function install(next: Subject) {
      const cargo = 'stockKey' in next;
      mode = cargo ? next.gate : undefined;
      relay = cargo && mode ? gateModel(mode, next.oneWay) : undefined;
      ignitionAt = seconds;
      vessel = sample?.group ?? relay?.model ?? (cargo ? stockSculpture(next) : buildVessel(next, true, true));
      if (relay) vessel.scale.setScalar(3.54);
      if (!cargo && next.hullCategory === 'probe') vessel.scale.setScalar(1.38);
      if (!cargo && next.hullCategory === 'combat' && next.hullSize === 'l') {
        vessel.scale.setScalar(0.888);
        if (orbit.current.auto) orbit.current = initialCamera(false, true);
      }
      paintHull = cargo ? undefined : mountHull(vessel);
      if (!cargo) drones = serviceTooling(vessel, next);
      library.finish(vessel);
      clouds?.dispose();
      clouds = undefined;
      if (!cargo && next.noxWork) {
        clouds = hangingClouds(seedOf(next.noxWork.world));
        camera.add(clouds.root);
      }
      winch = hangExtractor(vessel, cargo ? null : next.noxWork);
      if (winch && orbit.current.auto) orbit.current = winchCamera();
      scene.add(vessel);
      if (!cargo && next.status === 'transit' && orbit.current.auto) {
        // Keep the bell and its plume inside the frame in a travelling inspection.
        orbit.current = { yaw: -0.92, pitch: 0.384, zoom: 0.9, auto: true };
      }
      if (!cargo)
        thruster.color.set(
          next.engineType === 'hot' ? 0xff8a4c : next.engineType === 'gas' ? 0xc295ff : 0x74d9ff,
        );
      size();
    }
    reduced.addEventListener('change', resume);
    document.addEventListener('visibilitychange', resume);
    resume();
    return () => {
      manager.listener.clear(layer);
      dead = true;
      el.removeEventListener('webglcontextlost', loseMonitor);
      window.clearInterval(refreshPhase);
      cancelAnimationFrame(frame);
      reduced.removeEventListener('change', resume);
      document.removeEventListener('visibilitychange', resume);
      space.disconnect();
      visibility.disconnect();
      update.current = () => {};
      subject.current = () => {};
      clouds?.dispose();
      drones?.dispose();
      releaseSubject();
      disposeTree(scene);
      library.dispose();
      picture.dispose();
      releaseCanvas();
    };
  }, [unavailable]);
  useEffect(() => {
    subject.current(object);
  }, [signature]);
  const move = (dx = 0, dy = 0, dz = 0) => {
    const state = orbit.current;
    state.auto = false;
    setRotating(false);
    state.yaw += dx;
    state.pitch += dy;
    state.zoom += dz;
    bounded(state);
    update.current();
  };
  const reset = () => {
    orbit.current = {
      ...(!stock && object.noxWork
        ? winchCamera()
        : initialCamera(stock, !stock && object.hullCategory === 'combat' && object.hullSize === 'l')),
      auto: false,
    };
    setRotating(false);
    update.current();
  };
  const keys: Record<string, () => void> = {
    ArrowLeft: () => move(-0.23),
    ArrowRight: () => move(0.23),
    ArrowUp: () => move(0, 0.154),
    ArrowDown: () => move(0, -0.154),
    '+': () => move(0, 0, 0.17),
    '=': () => move(0, 0, 0.17),
    '-': () => move(0, 0, -0.17),
    '0': reset,
    Home: reset,
  };
  return (
    <section
      className={'atg-vessel-stage' + (compact ? ' compact' : '') + (stock ? ' stock-turntable' : '')}
      aria-label={stock && object.gate ? legends.gateModel : stock ? legends.objectInspection : legends.hullInspection}
      data-hull-sprite={stock ? undefined : object.hullCategory + ':' + (object.hullSize ?? 'none')}
      data-stock={stock ? object.stockKey : undefined}
      aria-busy={stock && object.resource ? pending : undefined}
      data-space={outer || undefined}
      data-extracting={(!stock && !!object.noxWork) || undefined}
    >
      {!compact && !unavailable && !stock && object.status && (
        <div className="drive-indicator">
          <img ref={meter} width={120} height={62} alt="" aria-hidden="true" />
          <small>
            <b>{legends.heat}</b> <b>{legends.thrust}</b>
          </small>
          <div>
            {legends.drive} <span ref={indicator} />
          </div>
        </div>
      )}
      {pending && <span className="specimen-loading" role="status">{lang==='fr'?'Mise au point…':'Focusing…'}</span>}
      {unavailable ? (
        <img src={portrait} alt={object.name} />
      ) : (
        <canvas
          ref={canvas}
          role="img"
          aria-label={
            `${legends.value3dViewOf} ` +
            object.name +
            legends.dragOrUseArrowKeys
          }
          tabIndex={0}
          onDoubleClick={reset}
          onKeyDown={(e) => {
            const action = keys[e.key];
            if (action) {
              e.preventDefault();
              e.stopPropagation();
              action();
            }
          }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            move();
          }}
          onPointerMove={(e) => {
            const prev = drag.current;
            if (!prev || prev.id !== e.pointerId) return;
            move((prev.x - e.clientX) * 0.009, (e.clientY - prev.y) * 0.009);
            prev.x = e.clientX;
            prev.y = e.clientY;
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        />
      )}
      {!unavailable && (
        <div className="atg-turn" role="group" aria-label={legends.viewingAngle}>
          <button type="button" aria-label={legends.rotateLeft} onClick={() => move(-0.54)}>
            <RotateCcw />
          </button>
          <button type="button" aria-label={legends.rotateRight} onClick={() => move(0.54)}>
            <RotateCw />
          </button>
          <button type="button" aria-label={legends.zoomOut} onClick={() => move(0, 0, -0.2)}>
            <ZoomOut />
          </button>
          <button type="button" aria-label={legends.zoomIn} onClick={() => move(0, 0, 0.2)}>
            <ZoomIn />
          </button>
          <button
            type="button"
            aria-label={stock ? legends.resetObjectView : legends.resetShipView}
            onClick={reset}
          >
            <Scan />
          </button>
          {!held && (
            <button
              ref={spinKey}
              className="atg-auto-spin"
              type="button"
              aria-label={legends.autoRotate}
              aria-pressed={rotating}
              onClick={() => {
                orbit.current.auto = !orbit.current.auto;
                setRotating(orbit.current.auto);
              }}
            >
              <Move3d />
            </button>
          )}
        </div>
      )}
      {!unavailable && <MotionHold lang={lang} className="atg-hold" focusTo={spinKey} />}
    </section>
  );
}
