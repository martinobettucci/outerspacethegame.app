/** @spec docs/BACKLOG.md#O1-45 | docs/AUDIO_PLAN.md §11.2 | docs/DAT.md §14.46 | docs/DESIGN_SYSTEM_APP.md §14.67 | docs/MANUAL_PLAN.md §10.46 */
/** @spec docs/BACKLOG.md#O1-44 | docs/OVERHAUL.md §O1.44 | docs/ASSET_PIPELINE.md §10.11 | docs/DESIGN_SYSTEM_APP.md §14.66 | docs/DAT.md §14.45 | docs/MANUAL_PLAN.md §10.45 */
/** @spec docs/BACKLOG.md#O1-43 | docs/OVERHAUL.md §O1.43 | docs/ASSET_PIPELINE.md §10.10 | docs/ANIMATION.md §9 | docs/DAT.md §14.44 | docs/MANUAL_PLAN.md §10.44 */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import * as T from 'three';
import { lights, seedOf, disposeTree } from '../atelier';
import { buildStructure } from '../colonyModels';
import { dressCondition } from '../dressCondition';
import { coastline } from '../landscape';
import { ocean } from '../ocean';
import { orbitalPlatform } from '../orbitalPlatform';
import { Picture } from '../picture';
import {
  colonyGrid,
  disposeClimate,
  geology,
  reliefField,
  scanClimate,
  type Topography,
} from '../planetRelief';
import { utilitySignals } from '../surfaceSignals';
import { SurfaceLibrary } from '../surfaces';
import { ownViewport } from '../viewport';
import { equipment, type Actuator } from './equipment';
import { deckY, dockMachine, houseX, equipmentBounds } from './mount';
import { serviceYard } from './serviceYard';
import { mechanismFor, type SiteReading } from './site';
import { WorkLens, type LensKey, type WorkAngle } from './workLens';

import type { ListeningDesk } from '../../../audio/listeningDesk';
import { sitePickup } from './microphone';
import { createRenderer } from '../renderer';
export type WorkFeed = {
  listener?: ListeningDesk;
  site: SiteReading;
  angle: WorkAngle;
  still: boolean;
  reduced: boolean;
};
export interface WorkStage {
  read(feed: WorkFeed): void;
  key(key: LensKey): void;
  dispose(): void;
}

/** One live monitor owns one renderer. The strategy map pays none of
 * these extra draw calls and receives no input from the monitor. */
export async function inspectWorksite(
  canvas: HTMLCanvasElement,
  initial: WorkFeed,
  stop: AbortSignal,
  lost: () => void,
  ready: () => void,
): Promise<WorkStage | undefined> {
  if (stop.aborted) return;
  const { site } = initial;
  const { building: b, climate, orbital } = site;
  const seed = seedOf(b.id);
  const create = await equipment[mechanismFor(b)]();
  if (stop.aborted) return;
  const renderer = createRenderer({
    canvas,
    powerPreference: 'high-performance',
    antialias: false,
    alpha: false,
  });
  const release = ownViewport(renderer);
  const ear = initial.listener ? sitePickup(initial.listener, canvas) : undefined;
  const scene = new T.Scene();
  let dead = false,
    started = false,
    first = true,
    pending = 0,
    previous: number | undefined,
    seconds = 0;
  let frame = initial;
  let camera: WorkLens;
  let actor: Actuator | undefined;
  let geographic: ReturnType<typeof coastline> | undefined;
  let library: SurfaceLibrary | undefined, picture: Picture | undefined;
  let observer: ResizeObserver | undefined, detach: (() => void) | undefined;
  let render: (now: number) => void;
  let heldTime = Date.now(),
    exposure = performance.now() + 500;

  function dispose() {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(pending);
    stop.removeEventListener('abort', dispose);
    document.removeEventListener('visibilitychange', visibility);
    canvas.removeEventListener('webglcontextlost', fail);
    observer?.disconnect();
    detach?.();
    geographic?.sway?.dispose();
    // Remove the animation before traversing the rest. The factory owns
    // its instance buffers and here only the library owns shared maps.
    ear?.release();
    actor?.group.removeFromParent();
    actor?.dispose();
    disposeTree(scene);
    library?.dispose();
    picture?.dispose();
    release();
  }
  function fail() {
    if (!dead) {
      dispose();
      lost();
    }
  }
  function visibility() {
    previous = undefined;
    invalidate();
  }
  function invalidate() {
    if (!dead && !pending && started && !document.hidden) pending = requestAnimationFrame(draw);
  }
  function draw(now: number) {
    pending = 0;
    if (dead || document.hidden || !canvas.clientWidth || !canvas.clientHeight) return;
    const frozen = frame.still || frame.reduced;
    if (!frozen && previous !== undefined && now - previous < 1000 / 45 - 1) {
      invalidate();
      return;
    }
    if (!frozen) {
      seconds += Math.min(0.1, (now - (previous ?? now)) * 0.001);
      heldTime = Date.now();
      exposure = now;
    }
    previous = frozen ? undefined : now;
    try {
      render(now);
      ear?.place(frame.site, camera, Date.now());
      if (first) {
        first = false;
        ready();
      }
    } catch {
      fail();
      return;
    }
    if (!frozen) invalidate();
  }
  stop.addEventListener('abort', dispose, { once: true });
  canvas.addEventListener('webglcontextlost', fail);
  document.addEventListener('visibilitychange', visibility);
  try {
    const sky = geology[climate];
    renderer.setClearColor(orbital ? 0x030916 : sky.haze, 1);
    if (!orbital) scene.fog = new T.Fog(sky.haze, 30.52, 33.8);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    const { sun, fill, rim } = lights(scene, true);
    sun.color.setHex(orbital ? 0xffe6cf : sky.sun);
    sun.position.set(-2.45, 3.8, 1.9);
    sun.intensity = 3.45;
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.normalBias = 0.0015;
    sun.shadow.bias = -0.00009;
    Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, far: 10 });
    sun.shadow.camera.updateProjectionMatrix();
    rim.color.setHex(orbital ? 0x98b8ff : 0x9bd6ff);
    rim.intensity = 2.76;
    rim.position.set(1.7, 1.4, -2.5);
    fill.intensity = 0.93;
    const active = b.status === 'active' && site.load === 0 ? 'idle' : b.status;
    const house = buildStructure(b.key, b.level, climate, active, b.recipe);
    const height = new T.Box3().setFromObject(house, true).max.y;
    house.position.set(houseX, 0.061, 0);
    const incident = dressCondition(house, b, site.frozenAt, site.staffed, 0);
    const signal = utilitySignals(house, b, site.load > 0);
    actor = create(seed);
    const berth = dockMachine(actor);
    actor.tick(0, site.load, initial.reduced);
    const top = equipmentBounds(berth).max.y - deckY;
    camera = new WorkLens(height, top);
    camera.select(frame.angle);
    const grid = colonyGrid(2);
    const platform = orbital ? orbitalPlatform(seed, true) : null;
    const sea = orbital ? null : ocean(climate);
    if (sea) scene.add(sea.sea);
    if (platform) scene.add(platform.root);
    scene.add(serviceYard(climate), house, berth);
    picture = new Picture(
      renderer,
      { bloom: 0.28, contact: 1.33, exposure: 1.03, samples: 2 },
      invalidate,
    );
    library = new SurfaceLibrary(scene, invalidate);
    const finishes = library.ready;
    function landscape(scans?: Topography) {
      if (dead) {
        disposeClimate(scans);
        return;
      }
      geographic = coastline(grid, climate, seed, scans);
      scene.add(geographic.scenery);
      sea?.chart(8.65, reliefField(grid, seed, scans?.ground.sample).height);
      invalidate();
    }
    const backdrop = platform
      ? Promise.resolve()
      : scanClimate(climate).then(landscape, () => landscape());
    function resize() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (dead || !w || !h) return;
      renderer.setPixelRatio(Math.min(1.8, window.devicePixelRatio || 1, 1800 / w, 1160 / h));
      renderer.setSize(w, h, false);
      camera.resize(w, h);
      invalidate();
    }
    render = () => {
      const still = frame.reduced,
        load = frame.site.load;
      const rig = camera.rig;
      if (!frame.still || first || still) {
        actor!.tick(seconds, load, still);
        signal(seconds);
        incident?.(seconds, heldTime, frame.site.scale, still);
        geographic?.sway?.tick(seconds, still);
        geographic?.herd?.tick(seconds, still);
        platform?.tick(seconds, load, 0, still);
      }
      sea?.update(seconds, rig.camera, sun);
      picture!.draw(scene, rig.camera, exposure);
    };
    detach = camera.attach(canvas, invalidate);
    observer = new ResizeObserver(resize);
    observer.observe(canvas);
    // Do not announce a still before the terrain and finishes can be frozen.
    void Promise.all([finishes, backdrop])
      .then(() => {
        if (dead) return;
        started = true;
        resize();
      })
      .catch(fail);
    return {
      dispose,
      key(key) {
        if (!dead) {
          camera.key(key);
          invalidate();
        }
      },
      read(next) {
        if (dead) return;
        if (frame.angle !== next.angle) camera.select(next.angle);
        if (next.still !== frame.still || next.reduced !== frame.reduced) previous = undefined;
        frame = next;
        invalidate();
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
