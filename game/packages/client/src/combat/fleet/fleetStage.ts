/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DAT.md §14.91 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §10.91 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O4-13 | docs/COMBAT.md §24 | docs/ANIMATION.md §11 | docs/DAT.md §14.53 | docs/DESIGN_SYSTEM_APP.md §14.73 | docs/MANUAL_PLAN.md §10.52 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/DAT.md §14.34 | docs/DESIGN_SYSTEM_APP.md §14.58 | docs/MANUAL_PLAN.md §10.35 */
// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228
import { pictureDensity } from '../../desktopPage/density';
import * as T from 'three';
import type { Actor } from '../encounter';
import { assembleActor, starlight } from '../encounterActors';
import { lights, disposeTree, seedOf } from '../../scenes/three/atelier';
import { cloudCover, sightRadius, surfaceEndpoint } from '../planetSight';
import { createBattlefield, fieldClimate, fieldLevel, type BattleField } from '../battleField';
import type { BattleRange } from '../battleRange';
import { atRest, FIELD_REACH, hoverStation, onScreen, openingView, orbitWorld, RANGE_VIEW } from '../rangeView';
import { ballisticResponse, observationCloud, surfacePresence } from './surfaceEffects';
import { geology } from '../../scenes/three/planetRelief';
import { SurfaceLibrary } from '../../scenes/three/surfaces';
import { Picture } from '../../scenes/three/picture';
import { PlanCamera, type PlanView } from '../../scenes/three/orbit';
import { ownViewport } from '../../scenes/three/viewport';
import type { ContactModel } from '../encounter';
import type { HullReading } from '../../scenes/three/hullDrive';
import type { Emission, ListeningDesk } from '../../audio/listeningDesk';
import { createRiftField } from './riftField';
import { createSalvoTrace, SALVO_DURATION, SALVO_IMPACT } from './salvoTrace';
import { createHullCinders } from './hullCinders';
import { fieldSky } from '../fieldSky';
import { createRenderer } from '../../scenes/three/renderer';

export type Picket = {
  parade?: boolean;
  id: string;
  wing: -1 | 1;
  model?: ContactModel;
  figure?: Actor['figure'];
};
export type StageShot = { from: string; to: string; afterMs: number; lethal: boolean };
export interface ScopeFrame {
  still: boolean;
  focus: string | null;
  target: string | null;
  shots: readonly StageShot[];
  elapsedMs: number;
  lost: readonly string[];
  gone: readonly string[];
  live?: ReadonlyMap<string, HullReading>;
}

/** Scale of a landed hull for a colony plot of one unit. */
const LANDED_SIZE = 0.27;

function anchor(seat: number, count: number, wing: number) {
  // Symmetric stations in the XZ plane, placed by formation order, not by turn.
  const row =
    count === 1
      ? [3.08, 0]
      : count === 2
        ? [
            [3.48, -1.81],
            [4.51, 2.38],
          ][seat]
        : count === 3
          ? [
              [2.68, -0.08],
              [5.16, -3.76],
              [5.21, 3.83],
            ][seat]
          : [
              [2.34, -0.03],
              [4.43, -4.06],
              [4.71, 4.14],
              [6.02, -1.28],
              [6.52, 1.58],
            ][seat];
  const [x, z] = row ?? [6, 0];
  return new T.Vector3((x ?? 4) * wing, 0, (z ?? 0) * -wing);
}

export function fleetStage(
  canvas: HTMLCanvasElement,
  roster: readonly Picket[],
  select: (id: string) => void,
  mark: (id: string, x: number, y: number, show: boolean) => void,
  fail: () => void,
  site?: BattleField,
  previous?: PlanView,
  listener?: ListeningDesk,
) {
  const range: BattleRange | undefined = site && (site.range ?? 'hover');
  // An orbital fight has a world below it and no ground to stand on.
  const field = range === 'orbit' ? undefined : site;
  const look = range && RANGE_VIEW[range];
  const parade = roster.length > 0 && roster.every((p) => p.parade);
  const rig = new PlanCamera({
    yaw: look?.yaw ?? 7,
    tilt: look?.tilt ?? 44,
    minTilt: field ? 23 : 18,
    maxTilt: 78,
    minZoom: 0.64,
    maxZoom: 2.65,
    bounds: field
      ? { minX: -FIELD_REACH, maxX: FIELD_REACH, minZ: -FIELD_REACH, maxZ: FIELD_REACH }
      : { minX: -6, maxX: 6, minZ: -4, maxZ: 4 },
  });
  if (previous) rig.set(previous);
  const renderer = createRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  });
  const release = ownViewport(renderer);
  const scene = new T.Scene();
  const light = lights(scene, !!field);
  light.sun.position.set(-5.4, 6.8, -3.1);
  light.sun.intensity = 4.8;
  light.rim.position.set(0.9, 2.2, 4.6);
  light.rim.intensity = 2.8;
  const fill = new T.DirectionalLight(0xffaa72, 1.2);
  fill.position.set(0.7, -2.1, 1.33);
  const sky = field ? null : starlight(),
    belt = site ? null : createRiftField(4156);
  if (sky) scene.add(fill, sky);
  if (belt) scene.add(belt.group);
  let request = 0,
    last = 0,
    dead = false,
    paused = false,
    ready = false;
  let frame: ScopeFrame = {
    focus: null,
    target: null,
    still: true,
    shots: [],
    elapsedMs: 0,
    lost: [],
    gone: [],
  };
  let receiptAt = 0;
  // The study of one unit has no range: it keeps its studio light.
  const heaven = field?.range && field.range !== 'orbit' ? fieldSky(field, field.range) : undefined;
  const picture = new Picture(renderer, { exposure: look?.exposure ?? 1.04, bloom: 0.32, samples: 2, air: heaven?.air }, dirty);
  const cover = cloudCover(dirty);
  const haze = field && !field.terrain?.plan ? observationCloud(scene, seedOf(field.id)) : null;
  const world = site?.orbit ? orbitWorld(site.orbit, cover, () => site.rate ?? 1) : null;
  const isCraft = (p: Picket) => !!p.model || p.figure?.kind === 'ship';
  const grounded = range === 'landing' ? roster.filter(isCraft).map((p) => p.id) : [];
  const surface = field
    ? createBattlefield(
        field,
        // The relief arrives later, and takes the rain and the snow like the rest.
        () => {
          heaven?.dress(scene);
          dirty();
        },
        false,
        roster.filter((p) => grounded.includes(p.id)).map((p) => p.wing),
      )
    : null;
  if (look) {
    light.sun.position.fromArray(look.sun);
    light.sun.intensity = look.sunlight;
    light.rim.intensity = look.rim;
    light.fill.intensity = look.fill;
  }
  if (world && site?.orbit) {
    scene.add(world.root);
    // The lit face of the world is the only light under the hulls.
    const shade = geology[fieldClimate(site.orbit) ?? 'cold'];
    fill.color.setHex(site.orbit.artificial ? 0x7f98ad : shade.ambient);
    fill.position.set(0.4, -3, 1);
    fill.intensity = 1.5;
  }
  if (surface) {
    scene.background = new T.Color(field?.terrain?.artificial ? 0x030916 : surface.shade.haze);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    light.sun.color.setHex(surface.shade.sun);
    if (range === 'landing') light.sun.color.lerp(new T.Color(0xff8a3c), 0.55);
    light.rim.color.setHex(surface.shade.ambient);
    light.sun.shadow.normalBias = 0.009;
    light.sun.shadow.bias = -0.00015;
    light.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(light.sun.shadow.camera, { left: -10, right: 10, bottom: -10, top: 10, far: 36 });
    light.sun.shadow.camera.updateProjectionMatrix();
    scene.add(surface.root);
  }
  const surfaces = new SurfaceLibrary(scene, () => {
    heaven?.dress(scene);
    dirty();
  });
  if (surface) surfaces.finish(surface.root);
  const above = surface && heaven?.over(scene, light, surface.plots);
  surfaces.ready.catch(dirty);
  const actors = new Map<
    string,
    {
      model: ReturnType<typeof assembleActor>;
      side: -1 | 1;
      anchor: T.Vector3;
      siteRadius: number;
      planted: boolean;
      craft: boolean;
      presence?: ReturnType<typeof surfacePresence>;
      ash?: ReturnType<typeof createHullCinders>;
    }
  >();
  const launch = new T.Vector3(),
    impactPoint = new T.Vector3();
  const emissions: ReturnType<typeof ballisticResponse>[] = [];
  const pulses: ReturnType<typeof createSalvoTrace>[] = [];
  const cursor = new T.PointLight(0x87edff, 3.2, 4.8, 1.62);
  scene.add(cursor);
  let lastListen = -Infinity, alarm: ReturnType<typeof setTimeout> | undefined;
  function paint(now = performance.now()) {
    if (dead || !ready || paused || !canvas.clientWidth || document.hidden) return;
    const clock = frame.still ? 0 : now / 1000;
    const elapsed = frame.elapsedMs + (frame.still ? 0 : now - receiptAt);
    const time = (s: StageShot) => (elapsed - s.afterMs) / 1000;
    const pending = frame.shots.some((s) => time(s) < SALVO_IMPACT);
    if (sky) sky.rotation.y = clock * 0.0033;
    belt?.tick(clock, frame.still);
    const weather = above?.(clock, frame.still);
    surface?.tick(clock, frame.still, rig.camera, light.sun, weather);
    world?.tick(clock, frame.still, rig.camera, canvas.height);
    haze?.tick(clock, frame.still);
    cursor.visible = false;
    const listen = listener && (frame.still || now - lastListen >= 75);
    const points: Emission[] = [];
    for (const [id, p] of actors) {
      const base = p.anchor;
      const position = p.model.stand.position;
      const from = frame.shots.find((s) => s.from === id && time(s) >= 0 && time(s) < SALVO_DURATION);
      const to = frame.shots.find((s) => s.to === id && time(s) >= SALVO_IMPACT);
      const hidden = frame.gone.includes(id);
      const lost =
        frame.lost.includes(id) && (!pending || !frame.shots.some((s) => s.to === id && s.lethal));
      p.model.stand.visible = p.model.planet || (!hidden && !lost);
      position.copy(base);
      if (!frame.still && !p.model.planet && !p.planted && !p.craft)
        position.y += Math.sin(clock * 0.94 + base.z + base.x * 0.45) * 0.067;
      p.presence?.tick(
        clock,
        frame.still,
        position,
        p.model.stand.visible,
        p.model.sole * p.model.stand.scale.y,
      );
      const strike = from?.to ?? (id === frame.focus ? frame.target : null);
      const aim = strike ? actors.get(strike)?.anchor : undefined;
      const angle = aim ? Math.atan2((aim.z - base.z) * p.side, Math.abs(aim.x - base.x)) : 0;
      p.model.stand.rotation.y = p.model.planet ? 0 : (p.planted ? 0 : angle) - 0.395;
      if (id === frame.focus && !hidden && !lost) {
        cursor.visible = true;
        cursor.position.set(position.x - 0.5, position.y + 1.4, position.z + 1);
      }
      const impact = to ? Math.max(0, 1 - (time(to) - SALVO_IMPACT) / 0.26) : 0;
      const recoil = from ? Math.max(0, 1 - time(from) / 0.22) : 0;
      const reading = frame.live?.get(id);
      if (reading && 'read' in p.model)
        p.model.read(reading, reading.followShipId ? frame.live?.get(reading.followShipId) : undefined);
      p.model.pose(
        (p.craft ? now * .001 : clock) + base.z,
        frame.still ? 0 : recoil,
        frame.still ? 0 : impact,
        lost,
        frame.still,
        rig.camera,
        canvas.height,
      );
      if (listen && !hidden && !lost && !frame.shots.length && 'sound' in p.model)
        points.push(...p.model.sound(id, rig.camera, rig.view.zoom * 2, id === frame.focus));
      if (p.planted && p.model.traverse) {
        const pitch = aim
          ? Math.atan2(
              aim.y - base.y - p.model.hitHeight * p.model.stand.scale.y,
              Math.hypot(aim.x - base.x, aim.z - base.z),
            )
          : range === 'hover'
            ? 0.26
            : 0.07;
        p.model.traverse(
          pitch,
          aim ? Math.atan2((aim.z - base.z) * p.side, (base.x - aim.x) * p.side) : 0,
        );
      }
      const point = rig.project(position.x, position.z, position.y);
      mark(id, point.x, point.y, !lost && !hidden);
      if (lost && !p.model.planet && !p.ash) {
        p.ash = createHullCinders(seedOf(id));
        p.ash.group.position.copy(base);
        scene.add(p.ash.group);
      }
      if (p.ash) {
        if (lost)
          p.ash.tick(
            to ? Math.max(0, (elapsed - (frame.shots.at(-1)?.afterMs ?? 0)) / 1000 - SALVO_IMPACT) : 4,
            1.21,
            frame.still,
          );
        else p.ash.group.visible = false;
      }
    }
    for (const pulse of pulses) pulse.group.visible = false;
    for (const emission of emissions) emission.clear();
    let used = 0;
    for (const shot of frame.shots) {
      const age = time(shot);
      const a = actors.get(shot.from),
        b = actors.get(shot.to);
      if (!a || !b || age < 0 || age > (field ? SALVO_IMPACT + 1.9 : SALVO_DURATION) || frame.still)
        continue;
      if (!pulses[used]) {
        const pulse = createSalvoTrace(925 + used);
        scene.add(pulse.group);
        pulses.push(pulse);
      }
      const pulse = pulses[used++]!;
      const start = a.model.stand.position,
        end = b.model.stand.position;
      surfaceEndpoint(launch, start, end, a.siteRadius, true);
      surfaceEndpoint(impactPoint, end, start, b.siteRadius, false);
      if (field) {
        if (a.model.tip) a.model.tip.getWorldPosition(launch);
        else launch.y += a.model.hitHeight * a.model.stand.scale.y;
        impactPoint.y += b.model.hitHeight * b.model.stand.scale.y;
        const response = (emissions[used - 1] ??= ballisticResponse(scene, 1361 + used));
        response.tick(age, launch, impactPoint, !!a.model.tip, b.planted, shot.lethal);
      }
      pulse.tick(
        age,
        launch,
        impactPoint,
        a.side,
        shot.lethal && !b.model.planet,
        false,
        !!(field && a.model.tip),
        b.planted,
      );
    }
    if (listen) {
      lastListen = now;
      listener.field(canvas, points, rig.view.zoom * 2, 9);
    }
    picture.draw(scene, rig.camera, frame.still ? 0 : now);
  }
  function tick(now: number) {
    request = 0;
    if (dead || paused || document.hidden || !ready) return;
    if (now - last > 1000 / 45 || frame.still) {
      try {
        paint(now);
        last = now;
      } catch {
        paused = true;
        listener?.clear(canvas);
        fail();
        return;
      }
    }
    clearTimeout(alarm);
    if (!frame.still) dirty();
    else if ([...actors.values()].some(p => 'changing' in p.model && p.model.changing))
      alarm = setTimeout(dirty, 250);
  }
  function dirty() {
    if (!dead && !request && !paused && ready && !document.hidden) request = requestAnimationFrame(tick);
  }
  /** Opening view of a field on the ground, from the units that stand on it. It
   * is taken once for each size of the monitor, so a loss never moves it. */
  let places: { x: number; y: number }[] | undefined;
  let opening = { w: 0, h: 0, x: 0, y: 0, scale: 1 };
  function compose(ground: 'hover' | 'landing', units: { x: number; y: number }[], w: number, h: number) {
    const frame = canvas.getBoundingClientRect();
    const over = canvas.closest('.fw-glass')?.querySelectorAll('.fleet-optics-range,.fleet-optics-plan,.fleet-optics-keys,.fw-rec');
    const panels = [...(over ?? [])].map((e) => {
      const r = e.getBoundingClientRect();
      return { left: r.left - frame.left, right: r.right - frame.left, top: r.top - frame.top, bottom: r.bottom - frame.top };
    });
    // Same drop as the tags in fleetScope.css, and the height of a tag.
    const drop = Math.min(37, Math.max(23, window.innerHeight * 0.038)) + 16;
    opening = { w, h, ...openingView(ground, units, panels, { w, h, drop }) };
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || dead) return;
    renderer.setPixelRatio(Math.min(pictureDensity(1.7), 1590 / w));
    renderer.setSize(w, h, false);
    const crowd = roster.length;
    const ground = places && range !== 'orbit' ? range : undefined;
    if (ground && places && (opening.w !== w || opening.h !== h)) compose(ground, places, w, h);
    const scale = parade
      ? Math.min(
          w / (crowd === 1 ? 6 : crowd <= 3 ? 9 : 13),
          h / (crowd === 1 ? 5 : crowd <= 3 ? 7.2 : 10),
        )
      : ground
        ? opening.scale
        : Math.min(w / (crowd <= 2 ? 10.4 : 16.55), h / 10.25);
    rig.resize(w, h, scale);
    if (ground) {
      const { view, home } = rig;
      const resting = (['x', 'z', 'yaw', 'tilt', 'zoom'] as const).every((k) => Math.abs(view[k] - home[k]) < 1e-6);
      const centre = onScreen(ground, opening.x, -opening.y, 0);
      Object.assign(home, { x: centre.x, z: centre.z });
      // A camera that the captain moved stays where it is.
      if (resting) rig.reset();
    }
    dirty();
  }
  const detach = rig.attach(canvas, dirty, {
    wheel: true,
    drag: 'turn',
    select(x, y) {
      let best = '',
        distance = Infinity;
      for (const [id, p] of actors) {
        if (!p.model.stand.visible) continue;
        const { x: u, y: v } = rig.project(p.anchor.x, p.anchor.z, p.anchor.y);
        const d = Math.hypot(u - x, v - y);
        if (d < distance && d < Math.max(18, rig.scale * 1.48)) {
          distance = d;
          best = id;
        }
      }
      if (best) select(best);
    },
  });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener('visibilitychange', dirty);
  function dispose() {
    if (dead) return;
    dead = true;
    listener?.clear(canvas);
    observer.disconnect();
    document.removeEventListener('visibilitychange', dirty);
    detach();
    cancelAnimationFrame(request);
    clearTimeout(alarm);
    belt?.dispose();
    haze?.dispose();
    for (const emitter of emissions) emitter.dispose();
    for (const p of actors.values()) p.presence?.dispose();
    surface?.dispose();
    for (const pulse of pulses) pulse.dispose();
    for (const p of actors.values()) p.ash?.dispose();
    disposeTree(scene);
    cover.dispose();
    surfaces.dispose();
    picture.dispose();
    heaven?.air?.dispose();
    release();
  }
  function setRoster(next: readonly Picket[]) {
    for (const entry of actors.values()) {
      entry.presence?.dispose();
      entry.ash?.dispose();
      disposeTree(entry.model.stand);
    }
    actors.clear();
    roster = next;
    for (const wing of [-1, 1] as const) {
      const bank = roster.filter((p) => p.wing === wing).slice(0, 5);
      bank.forEach(({ id, model, figure }, i) => {
        if (!model && !figure) return;
        const ship = assembleActor(
          { name: id, figure: figure ?? { kind: 'ship', model: model! } },
          wing,
          true,
          cover,
          !!field,
        );
        const point = anchor(i, bank.length, wing);
        if (parade) {
          const [x, z] =
            bank.length === 1
              ? [0, 0]
              : bank.length === 2
                ? [
                    [1.6, -1.7],
                    [-1.6, 1.7],
                  ][i]!
                : bank.length === 3
                  ? [
                      [1.8, 0],
                      [-1.5, -2.7],
                      [-1.5, 2.7],
                    ][i]!
                  : [
                      [3, 0],
                      [-0.35, -3],
                      [-0.35, 3],
                      [-3.4, -1.2],
                      [-3.4, 1.2],
                    ][i]!;
          point.set(x!, 0, z!);
        }
        const craft = isCraft({ id, wing, model, figure });
        const planted = !!field && (!craft || range === 'landing');
        if (bank.length > 3) ship.stand.scale.setScalar(0.79);
        const post = surface?.post(id);
        if (post && !craft) {
          const magnification = bank.length === 1 ? 0.55 : 0.41;
          ship.stand.scale.setScalar(magnification);
          point.copy(post);
          point.y += 0.245 * magnification;
        } else if (field && craft && !planted) {
          point.copy(hoverStation(i, bank.length, wing));
        } else if (field && craft) {
          // A hull that is down has the size of the colony around it.
          const spot = surface?.landing(grounded.indexOf(id));
          ship.stand.scale.setScalar(LANDED_SIZE * (surface?.scale ?? 2.2));
          if (spot) point.copy(spot);
          point.y = (spot?.y ?? fieldLevel) + ship.sole * ship.stand.scale.y;
        } else if (field) {
          point.copy(surface!.apron(wing)).setY(fieldLevel + 0.245 * 0.72);
          ship.stand.scale.setScalar(0.72);
        }
        ship.stand.position.copy(point);
        scene.add(ship.stand);
        surfaces.finish(ship.stand);
        const siteRadius =
          figure?.kind === 'planet' && !field
            ? sightRadius(figure.site.artificial) * ship.stand.scale.x
            : 0;
        const obscured = figure?.kind === 'planet' || figure?.kind === 'screen';
        const presence =
          field && (obscured || !planted)
            ? surfacePresence(scene, seedOf(id), obscured, !planted)
            : undefined;
        actors.set(id, { side: wing, model: ship, anchor: point, siteRadius, planted, craft, presence });
      });
    }
    heaven?.dress(scene);
    ready = true;
    resize();
  }
  try {
    setRoster(roster);
    // The study of one unit has no range of its own and keeps its framing.
    if (field && range && range !== 'orbit' && !parade) {
      places = [...actors.values()].map((a) => atRest(range, a.anchor));
      resize();
      if (!previous) rig.reset();
    }
  } catch (err) {
    dispose();
    throw err;
  }
  return {
    dispose,
    pose: () => ({ ...rig.view }),
    roster(next: readonly Picket[]) {
      if (dead) return;
      try {
        setRoster(next);
      } catch {
        dispose();
        fail();
      }
    },
    key(k: string, shift = false) {
      const handled = rig.key(k, shift);
      if (handled) dirty();
      return handled;
    },
    update(next: ScopeFrame) {
      if (dead) return;
      lastListen = -Infinity;
      frame = next;
      receiptAt = performance.now();
      dirty();
    },
  };
}
