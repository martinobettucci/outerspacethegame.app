/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O4-13 | docs/COMBAT.md §24 | docs/ANIMATION.md §11 | docs/DAT.md §14.53 | docs/DESIGN_SYSTEM_APP.md §14.73 | docs/MANUAL_PLAN.md §10.52 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/DAT.md §14.34 | docs/DESIGN_SYSTEM_APP.md §14.58 | docs/MANUAL_PLAN.md §10.35 */
import * as T from 'three';
import type { Actor } from '../encounter';
import { assembleActor, starlight } from '../encounterActors';
import { lights, disposeTree, seedOf } from '../../scenes/three/atelier';
import { cloudCover, sightRadius, surfaceEndpoint } from '../planetSight';
import { createBattlefield, fieldHeight, fieldLevel, type BattleField } from '../battleField';
import { ballisticResponse, observationCloud, surfacePresence } from './surfaceEffects';
import { SurfaceLibrary } from '../../scenes/three/surfaces';
import { Picture } from '../../scenes/three/picture';
import { PlanCamera, type PlanView } from '../../scenes/three/orbit';
import { ownViewport } from '../../scenes/three/viewport';
import type { HullAppearance } from '../../scenes/three/vessels';
import { createRiftField } from './riftField';
import { createSalvoTrace, SALVO_DURATION, SALVO_IMPACT } from './salvoTrace';
import { createHullCinders } from './hullCinders';

export type Picket = {
  parade?: boolean;
  id: string;
  wing: -1 | 1;
  model?: HullAppearance;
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
}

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
  field?: BattleField,
  previous?: PlanView,
) {
  const parade = roster.length > 0 && roster.every((p) => p.parade);
  const rig = new PlanCamera({
    yaw: field ? 31 : 7,
    tilt: field ? (field.altitude === 'landed' || field.altitude === 'landing' ? 29 : 36) : 44,
    minTilt: field ? 23 : 18,
    maxTilt: 78,
    minZoom: 0.64,
    maxZoom: 2.65,
    bounds: { minX: -6, maxX: 6, minZ: -4, maxZ: 4 },
  });
  if (previous) rig.set(previous);
  const renderer = new T.WebGLRenderer({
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
    belt = field ? null : createRiftField(4156);
  if (sky && belt) scene.add(fill, sky, belt.group);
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
  const picture = new Picture(renderer, { exposure: 1.04, bloom: 0.32, samples: 2 }, dirty);
  const cover = cloudCover(dirty);
  const haze = field && !field.terrain?.plan ? observationCloud(scene, seedOf(field.id)) : null;
  const surface = field ? createBattlefield(field, dirty) : null;
  if (surface) {
    scene.background = new T.Color(field?.terrain?.artificial ? 0x030916 : surface.shade.haze);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    light.sun.color.setHex(surface.shade.sun);
    light.rim.color.setHex(surface.shade.ambient);
    light.sun.position.set(3.2, 6.7, -9.2);
    light.sun.shadow.normalBias = 0.009;
    light.sun.shadow.bias = -0.00015;
    light.sun.intensity = 2.92;
    light.rim.intensity = 1.6;
    light.fill.intensity = 0.93;
    light.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(light.sun.shadow.camera, { left: -10, right: 10, bottom: -10, top: 10, far: 36 });
    light.sun.shadow.camera.updateProjectionMatrix();
    scene.add(surface.root);
  }
  const surfaces = new SurfaceLibrary(scene, dirty);
  if (surface) surfaces.finish(surface.root);
  surfaces.ready.catch(dirty);
  const actors = new Map<
    string,
    {
      model: ReturnType<typeof assembleActor>;
      side: -1 | 1;
      anchor: T.Vector3;
      siteRadius: number;
      planted: boolean;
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
  function paint(now = performance.now()) {
    if (dead || !ready || paused || !canvas.clientWidth || document.hidden) return;
    const clock = frame.still ? 0 : now / 1000;
    const elapsed = frame.elapsedMs + (frame.still ? 0 : now - receiptAt);
    const time = (s: StageShot) => (elapsed - s.afterMs) / 1000;
    const pending = frame.shots.some((s) => time(s) < SALVO_IMPACT);
    if (sky) sky.rotation.y = clock * 0.0033;
    belt?.tick(clock, frame.still);
    surface?.tick(clock, frame.still, rig.camera, light.sun);
    haze?.tick(clock, frame.still);
    cursor.visible = false;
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
      if (!frame.still && !p.model.planet && !p.planted)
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
      p.model.pose(
        clock + base.z,
        frame.still ? 0 : recoil,
        frame.still ? 0 : impact,
        lost,
        frame.still,
        rig.camera,
        canvas.height,
      );
      if (p.planted && p.model.traverse) {
        const pitch = aim
          ? Math.atan2(
              aim.y - base.y - p.model.hitHeight * p.model.stand.scale.y,
              Math.hypot(aim.x - base.x, aim.z - base.z),
            )
          : field?.altitude === 'hover'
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
        fail();
        return;
      }
    }
    if (!frame.still) dirty();
  }
  function dirty() {
    if (!dead && !request && !paused && ready && !document.hidden) request = requestAnimationFrame(tick);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || dead) return;
    renderer.setPixelRatio(Math.min(1.7, window.devicePixelRatio, 1590 / w));
    renderer.setSize(w, h, false);
    const crowd = roster.length;
    const scale = parade
      ? Math.min(
          w / (crowd === 1 ? 6 : crowd <= 3 ? 9 : 13),
          h / (crowd === 1 ? 5 : crowd <= 3 ? 7.2 : 10),
        )
      : field
        ? Math.min(w / (crowd <= 2 ? 11.8 : 17.2), h / (crowd <= 2 ? 8.6 : 11.35))
        : Math.min(w / (crowd <= 2 ? 10.4 : 16.55), h / 10.25);
    rig.resize(w, h, scale);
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
    observer.disconnect();
    document.removeEventListener('visibilitychange', dirty);
    detach();
    cancelAnimationFrame(request);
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
        const craft = !!model || figure?.kind === 'ship';
        const status = model?.status ?? (figure?.kind === 'ship' ? figure.model.status : undefined);
        const planted =
          !!field && (!craft || status === 'docked' || (status == null && field.altitude === 'landed'));
        if (bank.length > 3) ship.stand.scale.setScalar(0.79);
        if (field) {
          point.y = fieldHeight(field, craft, ship.stand.scale.y, ship.sole, status);
          if (
            bank.length === 2 &&
            bank.some((h) => h.figure && h.figure.kind !== 'ship') &&
            bank.some((h) => h.model || h.figure?.kind === 'ship')
          ) {
            point.z = planted ? 1.37 : -1.84;
            point.x = wing * (planted ? 3.14 : 3.88);
          }
          if (planted) {
            point.x *= 0.81;
            point.z *= 0.78;
            if (bank.length === 1) point.z = 1.04;
          }
        }
        const post = surface?.post(id);
        if (post && !craft) {
          const magnification = bank.length === 1 ? 0.55 : 0.41;
          ship.stand.scale.setScalar(magnification);
          point.copy(post);
          point.y += 0.245 * magnification;
        } else if (field && craft && !planted) {
          point.y += 1.68;
          if (
            bank.length === 1 ||
            bank.some((q) => q.figure?.kind === 'planet' || q.figure?.kind === 'screen')
          ) {
            // Face the open sky above the far shore. Keep the two sides
            // symmetrical in screen space, independent of active target.
            const theta = (31 * Math.PI) / 180;
            point.x = wing * 3.66 * Math.cos(theta) - 0.19;
            point.z = -wing * 3.66 * Math.sin(theta) - 0.34;
          }
        } else if (field && planted && !craft && field.terrain) {
          point.set(2 * wing, fieldLevel + 0.245 * 0.72, wing === 1 ? 2.99 : 2.4);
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
        actors.set(id, { side: wing, model: ship, anchor: point, siteRadius, planted, presence });
      });
    }
    ready = true;
    resize();
  }
  try {
    setRoster(roster);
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
      frame = next;
      receiptAt = performance.now();
      dirty();
    },
  };
}
