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
import { SurfaceLibrary } from '../../scenes/three/surfaces';
import { Picture } from '../../scenes/three/picture';
import { PlanCamera } from '../../scenes/three/orbit';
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
) {
  const parade = roster.length > 0 && roster.every((p) => p.parade);
  const rig = new PlanCamera({
    yaw: 7,
    tilt: 44,
    minTilt: 18,
    maxTilt: 78,
    minZoom: 0.64,
    maxZoom: 2.65,
    bounds: { minX: -6, maxX: 6, minZ: -4, maxZ: 4 },
  });
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  });
  const release = ownViewport(renderer);
  const scene = new T.Scene();
  const light = lights(scene, false);
  light.sun.position.set(-5.4, 6.8, -3.1);
  light.sun.intensity = 4.8;
  light.rim.position.set(0.9, 2.2, 4.6);
  light.rim.intensity = 2.8;
  const fill = new T.DirectionalLight(0xffaa72, 1.2);
  fill.position.set(0.7, -2.1, 1.33);
  const sky = starlight(),
    belt = createRiftField(4156);
  scene.add(fill, sky, belt.group);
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
  const surfaces = new SurfaceLibrary(scene, dirty);
  surfaces.ready.catch(dirty);
  const actors = new Map<
    string,
    {
      model: ReturnType<typeof assembleActor>;
      side: -1 | 1;
      anchor: T.Vector3;
      siteRadius: number;
      ash?: ReturnType<typeof createHullCinders>;
    }
  >();
  const launch = new T.Vector3(),
    impactPoint = new T.Vector3();
  const pulses: ReturnType<typeof createSalvoTrace>[] = [];
  const cursor = new T.PointLight(0x87edff, 3.2, 4.8, 1.62);
  scene.add(cursor);
  function paint(now = performance.now()) {
    if (dead || !ready || paused || !canvas.clientWidth || document.hidden) return;
    const clock = frame.still ? 0 : now / 1000;
    const elapsed = frame.elapsedMs + (frame.still ? 0 : now - receiptAt);
    const time = (s: StageShot) => (elapsed - s.afterMs) / 1000;
    const pending = frame.shots.some((s) => time(s) < SALVO_IMPACT);
    sky.rotation.y = clock * 0.0033;
    belt.tick(clock, frame.still);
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
      if (!frame.still && !p.model.planet)
        position.y += Math.sin(clock * 0.94 + base.z + base.x * 0.45) * 0.067;
      const strike = from?.to ?? (id === frame.focus ? frame.target : null);
      const aim = strike ? actors.get(strike)?.anchor : undefined;
      const angle = aim ? Math.atan2((aim.z - base.z) * p.side, Math.abs(aim.x - base.x)) : 0;
      p.model.stand.rotation.y = p.model.planet ? 0 : angle - 0.395;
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
    let used = 0;
    for (const shot of frame.shots) {
      const age = time(shot);
      const a = actors.get(shot.from),
        b = actors.get(shot.to);
      if (!a || !b || age < 0 || age > SALVO_DURATION || frame.still) continue;
      if (!pulses[used]) {
        const pulse = createSalvoTrace(925 + used);
        scene.add(pulse.group);
        pulses.push(pulse);
      }
      const pulse = pulses[used++]!;
      const start = a.model.stand.position,
        end = b.model.stand.position;
      pulse.tick(
        age,
        surfaceEndpoint(launch, start, end, a.siteRadius, true),
        surfaceEndpoint(impactPoint, end, start, b.siteRadius, false),
        a.side,
        shot.lethal && !b.model.planet,
        false,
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
        const { x: u, y: v } = rig.project(p.anchor.x, p.anchor.z);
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
    belt.dispose();
    for (const pulse of pulses) pulse.dispose();
    for (const p of actors.values()) p.ash?.dispose();
    disposeTree(scene);
    cover.dispose();
    surfaces.dispose();
    picture.dispose();
    release();
  }
  try {
    for (const wing of [-1, 1] as const) {
      const bank = roster.filter((p) => p.wing === wing).slice(0, 5);
      bank.forEach(({ id, model, figure }, i) => {
        if (!model && !figure) return;
        const ship = assembleActor(
          { name: id, figure: figure ?? { kind: 'ship', model: model! } },
          wing,
          true,
          cover,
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
        ship.stand.position.copy(point);
        if (bank.length > 3) ship.stand.scale.setScalar(0.79);
        scene.add(ship.stand);
        surfaces.finish(ship.stand);
        const siteRadius =
          figure?.kind === 'planet' ? sightRadius(figure.site.artificial) * ship.stand.scale.x : 0;
        actors.set(id, { side: wing, model: ship, anchor: point, siteRadius });
      });
    }
    ready = true;
    resize();
  } catch (err) {
    dispose();
    throw err;
  }
  return {
    dispose,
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
