/** @spec docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
import { harbour } from './harbour';
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { motionSignal } from '../../access/motionSignal';
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { orbitalPlatform, deckScale, padSpur, padCollar } from './orbitalPlatform';
import { lattice } from './lattice';
import { reactorHoist } from './reactorHoist';
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { climateProgress } from '@atg/shared';
import { weatherTower } from './weatherTower';
import { scrubCloud } from './scrubCloud';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17–14.18 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { dressCondition, responseHeading } from './dressCondition';
import * as T from 'three';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { Atelier, paint as enamel, disposeTree, lights, seedOf } from './atelier';
import { buildStructure } from './colonyModels';
import { streetLife } from './streetLife';
import { siteActivity } from './siteActivity';
import { coastline } from './landscape';
import { ocean } from './ocean';
import { PlanCamera, type PlanView } from './orbit';
import { Picture } from './picture';
import {
  colonyGrid,
  servicePier,
  geology,
  scanClimate,
  disposeClimate,
  reliefField,
} from './planetRelief';
import { surveySite, utilitySignals, pollen } from './surfaceSignals';
import { weather } from './weather';
import { SurfaceLibrary } from './surfaces';

export type Projected = { x: number; y: number; top: number };
export const initialScale = 148 / Math.SQRT2;
export const surfaceLimits = { minZoom: 0.5, maxZoom: 4.5 };
type Events = {
  speed: () => number;
  aim: (index: number) => void;
  pick: (index: number) => void;
  view: (pins: Projected[], pose: PlanView) => void;
};
function caisson() {
  const frame = new Atelier(16, 3.8);
  const p = enamel;
  frame
    .drum(p.slate, [0, -0.085, 0], 0.677, 0.17, 0.646, 8, [0, Math.PI / 8, 0])
    .drum(p.steel, [0, -0.2, 0], 0.51, 0.17, 0.635, 8)
    .drum(p.joint, [0, -0.18, 0], 0.63, 0.042, 0.63, 8);
  for (const s of [-1, 1])
    for (const k of [-1, 1]) {
      const x = s * 0.316,
        z = k * 0.316;
      frame
        .drum(p.carbon, [x, -0.91, z], 0.086, 1.52)
        .drum(p.ochre, [x, -0.45, z], 0.102, 0.098)
        .beam(p.steel, [x, -0.35, z], [-x, -0.91, z], 0.032)
        .beam(p.steel, [x, -0.35, z], [x, -0.91, -z], 0.032)
        .lamp(p.amber, [s * 0.22, -0.09, k * 0.609], [0.2, 0.036, 0.023])
        .lamp(p.ice, [s * 0.61, -0.09, k * 0.2], [0.02, 0.036, 0.18]);
    }
  return frame.finish('Marine pilings');
}
type Placed = {
  mesh: T.Group;
  signature: string;
  accessFace: number;
  step: (time: number, utc: number) => void;
  building: PlanetBuilding;
};
export function createSurface(mount: HTMLElement, planet: PlanetDetail, events: Events) {
  const { climate, tiles } = planet,
    seed = seedOf(planet.id);
  const scene = new T.Scene(),
    sky = geology[climate];
  const grid = colonyGrid(tiles);
  const w = grid.cols / 2,
    d = grid.rows / 2;
  const uniform = planet.civil?.artificial ? deckScale(grid.cols, grid.rows) : 1;
  const rig = new PlanCamera({
    ...surfaceLimits,
    zoom: planet.civil?.artificial ? 0.77 / uniform : 1,
    minTilt: 22,
    maxTilt: 74,
    bounds: { minX: -w, maxX: w, minZ: -d, maxZ: d },
  });
  const renderer = new T.WebGLRenderer({ powerPreference: 'high-performance' });
  renderer.setClearColor(sky.haze, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const surface = renderer.domElement;
  surface.tabIndex = 0;
  surface.setAttribute(
    'aria-label',
    'Colony camera. Arrows to pan. Shift and arrows rotate or tilt. Plus or minus zoom. Home resets the view. Tab to inspect a tile.',
  );
  mount.append(surface);
  const movement = motionSignal();
  let changing = false;
  let stopped = false,
    dirty = true,
    last = 0,
    frame = 0;
  function paint() {
    dirty = true;
  }
  const picture = new Picture(renderer, { bloom: 0.35, exposure: 0.96, contact: 1.55, samples: 2 }, paint);
  const library = new SurfaceLibrary(scene, paint);
  const { sun, rim, fill } = lights(scene, true);
  sun.color.setHex(sky.sun);
  sun.intensity = 2.83;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.006;
  const spread = Math.max(w, d) * 1.45 + 1.15;
  Object.assign(sun.shadow.camera, {
    left: -spread,
    right: spread,
    top: spread,
    bottom: -spread,
    far: 34,
  });
  sun.shadow.camera.updateProjectionMatrix();
  rim.color.setHex(sky.ambient);
  rim.intensity = 1.84;
  fill.intensity = 0.93;
  const platform = planet.civil?.artificial ? orbitalPlatform(seed, true) : null;
  let demand = 0,
    engines = 0,
    heading = 0;
  if (platform) {
    platform.root.scale.setScalar(uniform);
    scene.add(platform.root);
    library.finish(platform.root);
    sun.color.setHex(0xffefd7);
    sun.intensity = 2.1;
    rim.color.setHex(0x6889cd);
    rim.intensity = 1.61;
    fill.intensity = 0.76;
    mount.dataset.surface = 'orbital';
  }
  const water = platform ? null : ocean(climate);
  if (water) scene.add(water.sea);
  const skyfall = platform
    ? null
    : climate === 'temperate'
      ? pollen(seed)
      : weather(grid.cols, grid.rows, seed, climate);
  if (skyfall) scene.add(skyfall.root);
  const traffic = streetLife(scene, grid.sites, seed, (road) => library.finish(road));
  const docks = water ? harbour(scene, grid, seed, climate, water.sea.position.y, deck=>library.finish(deck)) : null;
  const sites = grid.sites.map(({ x, z }) => surveySite(x, z));
  for (const s of sites) scene.add(s.frame);
  const structures = new Map<number, Placed>();
  let hover = -1,
    placing = false,
    selected = -1;
  let terrain: ReturnType<typeof coastline> | undefined, standby: ReturnType<typeof coastline> | undefined;
  const onLoaded = (scans?: Awaited<ReturnType<typeof scanClimate>>) => {
    if (stopped) {
      disposeClimate(scans);
      return;
    }
    if (standby) {
      standby.sway?.dispose();
      disposeTree(standby.scenery);
      standby = undefined;
    }
    terrain = coastline(grid, climate, seed, scans);
    scene.add(terrain.scenery);
    const depth = reliefField(grid, seed, scans?.ground.sample).height;
    water?.chart(Math.max(grid.cols, grid.rows) + 6.65, depth);
    docks?.coast(depth);
    mount.dataset.surface = scans ? 'geology' : 'fallback';
    paint();
  };
  if (!platform)
    void scanClimate(climate).then(onLoaded, (error) => {
      if (!stopped) console.warn('Climate relief unavailable', error);
      onLoaded();
    });
  const slow = setTimeout(() => {
    if (stopped || terrain || platform) return;
    standby = coastline(grid, climate, seed);
    scene.add(standby.scenery);
    paint();
  }, 1200);
  let piers: { x: number; z: number }[] = [];
  function layout() {
    const pins = grid.sites.map(({ x, z }) => ({ ...rig.project(x, z), top: rig.project(x, z, 0.76).y }));
    for (const { x, z } of piers) pins.push({ ...rig.project(x, z, 0.22), top: rig.project(x, z, 0.9).y });
    events.view(pins, { ...rig.view });
    scene.fog = new T.Fog(sky.haze, Number(rig.camera.far) * 0.5 + 2.6, Number(rig.camera.far) * 0.5 + 13);
    paint();
  }
  function resize() {
    const width = mount.clientWidth,
      height = mount.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio, Math.sqrt(4_000_000 / width / height)));
    renderer.setSize(width, height);
    rig.resize(width, height, initialScale, 0, -20);
    layout();
  }
  function reconcile(reading: PlanetDetail, card: boolean, chosen: string | null) {
    const held=reading.hibernation?.mode==='sealed'
    traffic.reconcile(reading);
    docks?.reconcile(reading);
    const pausedAt = held ? reading.hibernation!.sealedMs ?? reading.hibernation!.dueMs : null;
    const emergencyStaff = !held && reading.population > 0;
    demand =
      !held && reading.population > 0
        ? Math.min(1, 0.18 + (reading.workforceAssigned / Math.max(1, reading.workforceAssignable)) * 0.76)
        : 0;
    const leg = reading.orbital?.course;
    engines = !held && leg && !leg.interrupted ? 1 : 0;
    if (leg) heading = Math.atan2(leg.y - leg.from.y, leg.x - leg.from.x);
    const buildings = reading.buildings;
    placing = card;
    const plan = new Map<number, PlanetBuilding>();
    for (const b of buildings) if (b.tileIndex !== null) plan.set(b.tileIndex, b);
    // A probe installation does not consume any tile. A service pier on
    // the sheltered bank shows the pad separately from the buildable grid.
    const extra = buildings.filter((b) => b.tileIndex === null);
    extra.forEach((b, i) => plan.set(tiles + i, b));
    if (piers.length !== extra.length) {
      piers = extra.map((_, i) => (platform ? padSpur(i, uniform) : servicePier(grid, i)));
      const bounds = { minX: -w, maxX: w, minZ: -d, maxZ: d };
      for (const p of piers) {
        bounds.minX = Math.min(bounds.minX, p.x);
        bounds.maxX = Math.max(bounds.maxX, p.x);
        bounds.minZ = Math.min(bounds.minZ, p.z);
        bounds.maxZ = Math.max(bounds.maxZ, p.z);
      }
      rig.bounds = bounds;
      layout();
    }
    changing = false;
    selected = -1;
    for (const [index, s] of structures)
      if (!plan.has(index)) {
        disposeTree(s.mesh);
        structures.delete(index);
      }
    for (const [i, b] of plan) {
      if (b.id === chosen) selected = i;
      const { load } = siteActivity(b, reading);
      const cycle = !held && reading.civil?.cycle?.buildingId === b.id ? reading.civil.cycle : null;
      const hull =
        !held && b.key === 'artificial_planet_yard' && b.status === 'active' ? reading.orbital?.hull : null;
      changing ||= !!cycle || !!hull?.startedAt;
      const active = b.status === 'active' && !cycle && load === 0 ? 'idle' : b.status;
      changing ||= !!(b.condition?.repairDueAt || b.condition?.incidentAt);
      const plot = grid.sites[i] ?? piers[i - tiles]!;
      const accessFace = responseHeading(plot.x, plot.z);
      const signature = [
        plot.x, plot.z,
        b.id,
        b.key,
        b.level,
        active,
        b.recipe,
        load > 0,
        b.condition?.revision,
        b.condition?.repairDueAt,
        pausedAt,
        emergencyStaff,
        cycle?.dueAt,
        hull?.id,
        hull?.readyAt,
      ].join('/');
      const current = structures.get(i);
      if (current?.signature === signature) {
        current.building = b;
        continue;
      }
      if (current) disposeTree(current.mesh);
      const mesh = buildStructure(b.key, b.level, climate, active, b.recipe);
      const condition = dressCondition(mesh, b, pausedAt, emergencyStaff, accessFace);
      const pos = grid.sites[i];
      if (pos) mesh.position.set(pos.x, 0, pos.z);
      else {
        const slot = piers[i - tiles]!;
        mesh.position.set(slot.x, 0.22, slot.z);
        mesh.scale.setScalar(0.78);
        mesh.add(platform ? padCollar(i - tiles, uniform) : caisson());
      }
      const utility = utilitySignals(mesh, b, load > 0);
      const reactor = cycle ? weatherTower(seed + i) : null;
      const front = cycle ? scrubCloud(seed + i) : null;
      if (reactor && front) {
        front.root.position.set(-mesh.position.x, 0, -mesh.position.z);
        front.root.traverse((o) => {
          o.raycast = () => {};
        });
        reactor.root.traverse((o) => {
          o.raycast = () => {};
        });
        mesh.add(reactor.root, front.root);
      }
      const jig = hull?.startedAt ? lattice(seed + i) : null;
      const lift = hull?.startedAt ? reactorHoist(seed + i) : null;
      if (jig && lift) {
        const cradle = new T.Group();
        cradle.add(jig.root, lift.root);
        cradle.position.y = 0.95;
        cradle.scale.setScalar(0.52);
        mesh.add(cradle);
      }
      const step = (t: number, utc: number) => {
        if (jig && lift && hull?.readyAt && hull.startedAt) {
          const start = Date.parse(hull.startedAt),
            duration = Math.max(1, Date.parse(hull.readyAt) - start);
          const progress = Math.min(1, Math.max(0, (utc - start) / duration));
          jig.tick(t, progress, movement.matches);
          lift.tick(t, progress, movement.matches);
        }
        utility(t);
        condition?.(t, utc, events.speed(), movement.matches);
        if (cycle && reactor && front) {
          const p = climateProgress(cycle, utc);
          reactor.tick(t, p, movement.matches);
          front.tick(t, p, movement.matches);
        }
      };
      mesh.traverse((obj) => {
        obj.userData.parcel = i;
      });
      scene.add(mesh);
      library.finish(mesh);
      structures.set(i, { signature, mesh, step, building: b, accessFace });
    }
    paint();
  }
  function render(now: number) {
    if (stopped) return;
    frame = requestAnimationFrame(render);
    if (
      document.hidden ||
      (!dirty && (movement.matches ? !changing || now - last < 500 : now - last < 1000 / 35))
    )
      return;
    dirty = false;
    last = now;
    const t = movement.matches ? 0 : now * 0.001;
    const phase = Math.sin(t * 0.089) * 0.38;
    sun.position.set(2.4 + 5.7 * Math.sin(phase), 4.6 + 0.34 * Math.sin(phase), -8.42 * Math.cos(phase));
    water?.update(t, rig.camera, sun);
    skyfall?.tick(t, movement.matches);
    platform?.tick(t, demand, engines, movement.matches, heading);
    traffic.tick(t, movement.matches);
    docks?.tick(t, sun.position, movement.matches);
    (terrain ?? standby)?.sway?.tick(t, movement.matches);
    (terrain ?? standby)?.herd?.tick(t, movement.matches);
    const utc = Date.now();
    for (const s of structures.values()) s.step(t, utc);
    sites.forEach((site, i) => site.paint(!structures.has(i), i === hover || i === selected, placing, t));
    picture.draw(scene, rig.camera, now);
  }
  const ray = new T.Raycaster();
  function find(x: number, y: number) {
    const p = rig.ground(x, y),
      tile = grid.site(p.x, p.z);
    if (tile >= 0 && (placing || structures.has(tile))) return tile;
    // A roof may stand taller than the projected plot. If the ground at
    // that point is unused, allow the actual visible roof to be selected.
    const candidates: T.Group[] = [];
    for (const s of structures.values()) {
      const q = rig.project(s.mesh.position.x, s.mesh.position.z, 0.44);
      if (Math.abs(q.x - x) < rig.scale * 0.79 && Math.abs(q.y - y) < rig.scale * 0.96)
        candidates.push(s.mesh);
    }
    if (!candidates.length) return tile;
    ray.setFromCamera(new T.Vector2((x / rig.width) * 2 - 1, 1 - (y / rig.height) * 2), rig.camera);
    const found = ray.intersectObjects(candidates, true).find((hit) => hit.object instanceof T.Mesh);
    return found?.object.userData.parcel ?? tile;
  }
  function aim(index: number) {
    if (hover === index) return;
    hover = index;
    surface.style.cursor =
      index < 0 ? 'grab' : structures.has(index) ? 'pointer' : placing ? 'crosshair' : 'grab';
    events.aim(index);
    paint();
  }
  function focus(index: number) {
    const site = grid.sites[index] ?? piers[index - tiles];
    if (!site) return;
    const p = rig.project(site.x, site.z);
    if (p.x < 40 || p.x > rig.width - 40 || p.y < 130 || p.y > rig.height - 112) {
      rig.focus(site.x, site.z);
      layout();
    }
    aim(index);
  }
  const detach = rig.attach(
    surface,
    () => {
      aim(-1);
      layout();
    },
    {
      wheel: true,
      hover: (x, y) => aim(find(x, y)),
      leave: () => aim(-1),
      select: (x, y) => {
        const target = find(x, y);
        if (target >= 0) events.pick(target);
      },
    },
  );
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(mount);
  movement.addEventListener('change', paint);
  resize();
  frame = requestAnimationFrame(render);
  return {
    reconcile,
    inspect(id: string) {
      for (const { mesh, building, accessFace } of structures.values()) {
        if (building.id !== id) continue;
        const { x, z } = mesh.position;
        // Approach from the bank. Stand higher over the centre lots to
        // clear the nearest roof, but keep both sides of the truck visible.
        const edge = Math.abs(x) >= w - .5 || Math.abs(z) >= d - .5;
        rig.set({ x, z, zoom: 2.85, tilt: edge ? 43 : 59, yaw: accessFace+33 });
        rig.pan(0, rig.height * 0.095);
        layout();
        break;
      }
    },
    focus,
    aim,
    key(command: string) {
      rig.key(command);
      layout();
    },
    zoom(zoom: number) {
      rig.set({ zoom });
      layout();
    },
    dispose() {
      stopped = true;
      clearTimeout(slow);
      cancelAnimationFrame(frame);
      movement.removeEventListener('change', paint);
      resizeObserver.disconnect();
      detach();
      terrain?.sway?.dispose();
      standby?.sway?.dispose();
      docks?.dispose();
      picture.dispose();
      library.dispose();
      disposeTree(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      surface.remove();
      delete mount.dataset.surface;
    },
  };
}
