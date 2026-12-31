/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14 | docs/DESIGN_SYSTEM_APP.md §14.143 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228
import { pictureDensity } from '../desktopPage/density';
import { motionSignal } from '../access/motionSignal';
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import type { ListeningDesk, Emission } from '../audio/listeningDesk';
import { project } from '../audio/locations';
import { UNIT_WATCH } from '@atg/shared';
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
import { ownViewport } from '../scenes/three/viewport';
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3/§4/§7/§8 | docs/OVERHAUL.md §O1 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import * as T from 'three';
import { sound } from '../audio/effects';
import { lights, disposeTree, paint as alloy } from '../scenes/three/atelier';
import { SurfaceLibrary } from '../scenes/three/surfaces';
import { Picture } from '../scenes/three/picture';
import { PlanCamera } from '../scenes/three/orbit';
import { appearanceKey, exchangeFrame, BURST_END, IMPACT_AT, type Encounter } from './encounter';
import { assembleActor, starlight } from './encounterActors';
import { cloudCover, type OrbitalWeather } from './planetSight';
import { createBattlefield, fieldHeight, type BattleField } from './battleField';
import { batteryPath } from './encounterFire';
import { createRenderer } from '../scenes/three/renderer';

function onGround(scene: Encounter): BattleField | undefined {
  const local = [scene.left, scene.right].some(
    (a) => a && ['unit', 'screen', 'structure'].includes(a.figure.kind),
  );
  return local ? (scene.terrain ?? { id: 'unknown' }) : undefined;
}
function sceneObjects(description: Encounter, weather: OrbitalWeather, field?: BattleField) {
  const root = new T.Group();
  const left = assembleActor(description.left, -1, !!description.right, weather, !!field);
  root.add(left.stand);
  const right = description.right
    ? assembleActor(description.right, 1, true, weather, !!field)
    : undefined;
  if (right) root.add(right.stand);
  if (field) {
    for (const [actor, unit] of [
      [description.left, left],
      [description.right, right],
    ] as const) {
      if (!actor || !unit) continue;
      const flying = actor.figure.kind === 'ship';
      const next = fieldHeight(
        field,
        flying,
        1,
        unit.sole,
        actor.figure.kind === 'ship' ? actor.figure.model.status : undefined,
      );
      const delta = next - unit.stand.position.y;
      unit.stand.position.y = next;
      unit.muzzle.y += delta;
      unit.bow.y += delta;
    }
  }
  const forward = right && batteryPath(left.muzzle, right.bow, alloy.blue, 923);
  const reverse = right && batteryPath(right.muzzle, left.bow, alloy.amber, 596);
  if (forward && reverse) root.add(forward.root, reverse.root);

  function pose(
    clock: number,
    age: number,
    still: boolean,
    flash: Encounter['flash'],
    camera: T.Camera,
    height: number,
  ) {
    const frame = exchangeFrame(age);
    const outgoing = (flash?.damage ?? 0) > 0;
    const incoming = (flash?.counter ?? 0) > 0;
    const leftLost = !!flash?.leftLost;
    const rightLost = !!flash?.rightLost;
    left.pose(
      clock,
      outgoing ? frame.recoil : 0,
      incoming ? frame.blast : 0,
      leftLost && frame.after > 0.17,
      still,
      camera,
      height,
    );
    right?.pose(
      clock,
      incoming ? frame.recoil : 0,
      outgoing ? frame.blast : 0,
      rightLost && frame.after > 0.17,
      still,
      camera,
      height,
    );
    forward?.update(frame, outgoing, rightLost);
    reverse?.update(frame, incoming, leftLost);
  }
  return { root, pose, actors: [left, right] };
}

/** A local illustration clock is used only to replay a received shot.
 * Hiding the panel or slowing a frame never delays a server operation. */
export function createEncounterStage(
  canvas: HTMLCanvasElement,
  failed: () => void,
  motionChanged: (paused: boolean) => void,
  listener?: ListeningDesk,
) {
  const rig = new PlanCamera({
    yaw: 47,
    tilt: 26,
    minTilt: 16,
    maxTilt: 71,
    minZoom: 0.58,
    maxZoom: 3.7,
    bounds: { minX: -4, maxX: 4, minZ: -4, maxZ: 4 },
  });
  const renderer = createRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  });
  const releaseCanvas = ownViewport(renderer);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const light = lights(scene, true);
  light.sun.position.set(-4.3, 5.1, -1.84);
  light.sun.intensity = 4.62;
  light.sun.shadow.normalBias = 0.004;
  light.sun.shadow.mapSize.set(1024, 1024);
  light.rim.position.set(0.78, 1.9, 4);
  light.rim.intensity = 2.14;
  const fill = new T.DirectionalLight(0xffc28d, 0.85);
  fill.position.set(0.98, -2, 1.43);
  const service = new T.PointLight(0xffcd94, 3.8, 5.5, 1.45);
  service.position.set(-0.86, 1.69, 1.67);
  const backdrop = starlight();
  scene.add(fill, service, backdrop);

  let info: Encounter | undefined;
  let cluster: ReturnType<typeof sceneObjects> | undefined;
  let terrain: ReturnType<typeof createBattlefield> | undefined;
  let signature = '';
  let clock = 0,
    age = BURST_END,
    frame = 0,
    last = 0;
  let active = false,
    dead = false;
  const reduced = motionSignal();
  let paused = reduced.matches;
  motionChanged(paused);
  const picture = new Picture(renderer, { exposure: 1.04, bloom: 0.39, samples: 2 }, paint);
  const cover = cloudCover(paint);
  const surfaces = new SurfaceLibrary(scene, paint);
  surfaces.ready.catch(paint);
  function paint() {
    if (!active || dead || !cluster || !info || document.hidden || !canvas.clientWidth) return;
    try {
      cluster.pose(clock, age, reduced.matches && paused, info.flash, rig.camera, canvas.height);
      backdrop.rotation.y = clock * 0.005;
      terrain?.tick(clock, reduced.matches && paused, rig.camera, light.sun);
      // Only shown actors may be heard. Replays use their own one-shot
      // effects, with no live cue, hidden engine detail or new alert.
      const current = info;
      const points: Emission[] = [];
      if (!current.historical)
        cluster.actors.forEach((unit, i) => {
          const actor = (i ? current.right : current.left)?.figure;
          if (!unit || !actor || (i && current.flash?.rightLost) || (!i && current.flash?.leftLost))
            return;
          if (actor.kind === 'ship' && 'sound' in unit)
            points.push(...unit.sound('scope' + i, rig.camera, rig.view.zoom * 2, i === 0, !current.right));
          if (actor.kind !== 'unit') return;
          const p = unit.stand.position;
          const point = project(rig.project(p.x, p.z, p.y), rig.width, rig.height);
          const power = actor.powered ? UNIT_WATCH : 0;
          points.push({ ...point, clip: actor.key, power, selected: i === 0, id: 'scope' + i });
        });
      // One actor alone is being inspected.
      listener?.field(canvas, points, rig.view.zoom * 2, 9, !current.right);
      picture.draw(scene, rig.camera);
    } catch {
      abort();
    }
  }
  function size() {
    if (!active || dead || !info) return;
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    const density = Math.min(pictureDensity(1.75), 1760 / width);
    if (renderer.getPixelRatio() !== density) renderer.setPixelRatio(density);
    renderer.setSize(width, height, false);
    const pair = !!info.right;
    const unit = info.left.figure.kind !== 'ship';
    const scale = Math.min(
      width / (pair ? 10.35 : unit ? 4.1 : 5.7),
      height / (pair ? 5.2 : unit ? 3.9 : 4.25),
    );
    rig.resize(width, height, scale);
    paint();
  }
  function update(next: Encounter) {
    if (dead) return;
    const key = appearanceKey(next);
    const replaced = signature !== key;
    const received = next.flash?.stamp !== info?.flash?.stamp;
    if (!replaced && !received) return;
    if (replaced) {
      if (cluster) disposeTree(cluster.root);
      terrain?.dispose();
      const field = onGround(next);
      terrain = field ? createBattlefield(field, paint, true) : undefined;
      backdrop.visible = !terrain;
      scene.background = terrain ? new T.Color(terrain.shade.haze) : null;
      if (terrain) {
        scene.add(terrain.root);
        surfaces.finish(terrain.root);
      }
      cluster = sceneObjects(next, cover, field);
      signature = key;
      surfaces.finish(cluster.root);
      scene.add(cluster.root);
    }
    info = next;
    age = next.flash ? (paused ? IMPACT_AT + 0.06 : 0) : BURST_END;
    if (replaced) size();
    else paint();
  }
  function animate(now: number) {
    frame = 0;
    if (dead || !active || document.hidden || paused) return;
    if (now - last >= 1000 / 36) {
      const dt = Math.max(0, Math.min(0.125, (now - last) / 1000));
      last = now;
      clock += dt;
      const before = age;
      age = Math.min(BURST_END, age + dt);
      if (info?.flash) {
        const { damage, counter, rightLost, leftLost } = info.flash;
        const side = damage === counter ? 0 : damage > counter ? 1 : -1;
        if (before === 0 && (damage > 0 || counter > 0)) sound('salvo', -0.38 * side);
        if (before < IMPACT_AT && age >= IMPACT_AT && (damage > 0 || counter > 0)) {
          sound(leftLost || rightLost ? 'rupture' : 'strike', 0.39 * side);
        }
      }
      paint();
    }
    if (!dead) frame = requestAnimationFrame(animate);
  }
  function refresh() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (dead || !active || document.hidden) return;
    last = performance.now();
    size();
    if (!paused) frame = requestAnimationFrame(animate);
  }
  function pause(stop: boolean) {
    paused = stop;
    motionChanged(stop);
    refresh();
  }
  function replay() {
    if (!info?.flash) return;
    age = 0;
    pause(false);
  }
  function preferenceChanged() {
    if (reduced.matches && info?.flash) age = IMPACT_AT + 0.06;
    pause(reduced.matches);
  }
  const space = new ResizeObserver(size);
  const visible = new IntersectionObserver(([entry]) => {
    active = !!entry?.isIntersecting;
    if (!active) listener?.clear(canvas);
    refresh();
  });
  space.observe(canvas);
  visible.observe(canvas);
  const detach = rig.attach(canvas, paint, { wheel: false });
  canvas.addEventListener('webglcontextlost', abort);
  reduced.addEventListener('change', preferenceChanged);
  document.addEventListener('visibilitychange', refresh);
  function dispose() {
    listener?.clear(canvas);
    if (dead) return;
    dead = true;
    if (frame) cancelAnimationFrame(frame);
    detach();
    visible.disconnect();
    space.disconnect();
    reduced.removeEventListener('change', preferenceChanged);
    document.removeEventListener('visibilitychange', refresh);
    canvas.removeEventListener('webglcontextlost', abort);
    terrain?.dispose();
    disposeTree(scene);
    cover.dispose();
    surfaces.dispose();
    picture.dispose();
    releaseCanvas();
  }
  function abort() {
    if (dead) return;
    dispose();
    failed();
  }
  return {
    update,
    replay,
    pause,
    dispose,
    key: (command: string) => {
      rig.key(command);
      paint();
    },
  };
}
