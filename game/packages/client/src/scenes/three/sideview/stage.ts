/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.223 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 */
// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228
import { pictureDensity, pictureShare } from '../../../desktopPage/density';
import * as T from 'three';
import { motionSignal } from '../../../access/motionSignal';
import { DARK } from '../../../interior/homes';
import type { RoomPlan } from '../../../interior/roomPlan';
import { Atelier, coat, halo, paint } from '../atelier';
import { SurfaceLibrary } from '../surfaces';
import { hullSignature } from '../vessels';
import type { Heard } from './chorus';
import type { Room } from './frame';
import { Lens, SHAFTS, type Opening, type Shaft } from './lens';
import { Matter, UNLIT } from './matter';
import { Pace, whole } from './pace';
import { Wardrobe } from './people';
import { deviceOf, firstGrade, Governor, grades, type Grade } from './quality';
import { roomOf } from './rooms';
import { byDay, daylightOf, glide, glowOf, lightOf, peopled, sourcesOf, standsBy, underSky, type Source } from './standby';
import { FOV, SideView, type Shot } from './view';
import { createRenderer } from '../renderer';

export interface Stage { matter: Matter; library: SurfaceLibrary; wardrobe: Wardrobe; climate: RoomPlan['climate']; /** Half of the buildings look out on the evening, always the same ones. */ evening: boolean }
/** The game serves no local hour: the name of the building decides, once and for all. */
export const evening = (id: string) => [...id].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) % 2 === 0;
/** Where an object of the plan is: the boxes that a pointer finds, and the points where its sign may hang. */
export interface Mark {
  boxes: T.Box3[]; pins: T.Vector3[];
  /** Of two objects in one place, the closer in meaning wins. */
  behind?: number;
  /** A particular instrument, sometimes high on a much larger body. */
  aimAtPin?: boolean;
}

/** Keep an instrument clear of the keys when the panel folds away. The
 * keyboard must reach the same part as a finger, even on a tall vessel. */
export function bringMark(view: SideView, mark: Mark, at: T.Vector3, top = 0) {
  const box = mark.boxes[0];
  view.bring(at.x, box && !mark.aimAtPin ? (box.min.y + box.max.y) / 2 : at.y);
  if (!mark.aimAtPin) return;
  const s = view.shot(), k = s.distance / (s.distance - at.z), metres = s.tall / (view.h * k);
  // A wrapped plate can cover the upper row. At a fixed zoom the point's
  // height on screen varies linearly with the lift of the camera.
  const row = ({ eye, middle }: Shot) => view.h * (0.5 - (eye + (at.y - eye) * k - middle) / s.tall);
  const y = row(s);
  if (y < top && view.lift < 1) {
    const ceiling = row(view.shot({ x: view.x, zoom: view.zoom, lift: 1 }));
    if (ceiling > y) view.lift += (1 - view.lift) * Math.min(1, (top - y) / (ceiling - y));
  }
  if (view.aside && view.w / 2 + (at.x - s.x) / metres > view.w - view.aside - 24) {
    view.x = at.x + metres * view.aside / 2;
    view.settle();
  }
}

export function pickMark(marks: ReadonlyMap<string, Mark>, ray: T.Ray, hit = new T.Vector3()) {
  let best = Infinity, found: string | null = null;
  for (const [id, { boxes, behind = 0 }] of marks) for (const box of boxes) {
    if (!ray.intersectBox(box, hit)) continue;
    const d = hit.distanceTo(ray.origin) + behind;
    if (d < best) { best = d; found = id; }
  }
  return found;
}

/** What is known of a room before anything is built: its size and the first place of the camera, on a wide and on a narrow screen. */
export interface Place { room: Room; start: number; narrow?: number; /** Height of the ground, over a room that goes down under it. */ deep?: number }
export interface Scene {
  /** A sun tracked by the building itself, in the coordinates of the cut. */
  sunlight?: { direction: T.Vector3; tint: T.Color; power: number };
  marks: Map<string, Mark>;
  shafts: Shaft[]; pools: T.Vector3[]; glows: { at: T.Vector3; color: number; power: number }[]; openings: Opening[];
  /** Lamps under low ceilings: each has its own strength, and is lit whatever the hour of the machines. */
  lamps?: { pools: Source[]; glows: Source[] };
  /** The one lamp that burns while the line stands and its crew waits: standby.ts. */
  service?: { at: T.Vector3; color: number; power: number; /** The same lamp on each of the other floors. */ also?: T.Vector3[] };
  /** What sounds in the room, renewed by each `tick`. */
  heard?: Heard;
  /** Read live instruments without resetting the camera or the work in progress. `direct`: nothing
   * may move, so everybody and everything is at once where the new reading has them. */
  read?(plan: RoomPlan, direct?: boolean): boolean;
  /** `dt` is zero while nothing may move. `seen` tells which part of the room is in the picture. */
  tick(dt: number, seen: (x: number) => boolean): void;
}
/** A room is built in small steps under `root`. The first step hangs its lamps. The mark
 * `walls` says that the empty shell can be shown. */
export type Building = Generator<'walls' | void, Scene>;
export type Builder = (stage: Stage, plan: RoomPlan, root: T.Group) => Building;
export interface Mood { key: number; keyColor: number; rim: number; fill: number; haze: number; dust: number; exposure: number; low: number; high: number }

export interface Pin { id: string; x: number; y: number }
export interface StagePose { zoom: number; min: number; max: number; share: number }
export interface StageEvents {
  select: (id: string) => void;
  hover: (id: string | null) => void;
  /** The walls are in the picture, under the night lamps. The rest is on its way. */
  walls?: () => void;
  view: (pins: Pin[], pose: StagePose) => void;
  /** Width taken by the camera keys over the bottom right corner. */
  corner: () => number;
  /** After each picture: what sounds, where the camera is, and the time since the last one. */
  hear?: (heard: Heard, shot: Shot, room: Room, dt: number) => void;
  /** The card stopped drawing, or a room could not be built again: the list takes over. */
  lost: (cause?: unknown) => void;
}

/** Only facts that change a model. The sight glasses and scale update in place. */
export const contentSignature = (plan: RoomPlan) =>
  JSON.stringify([plan.id, plan.key, plan.level, plan.active, plan.crew, plan.folk, plan.climate, plan.objects, plan.water, plan.homes,
    plan.mine, plan.crystal,
    // A site: its progress, its goods, what stops it and its sky move in place.
    plan.site && { stage: plan.site.stage, recipe: plan.site.recipe },
    // A farm that has its crew keeps its place, whatever stops it. Its lines say which of them is being changed. Its sky moves in place.
    plan.farm && plan.active ? { ...plan.farm, state: 'running' } : plan.farm, plan.refinery, plan.smelter, plan.cells, plan.workshop, plan.clinic, plan.market, plan.lab,
    // The breaker, power, weather and drive move in place. A guard or works change the structure.
    plan.solar && { damaged: plan.solar.damaged, held: plan.solar.held,
      state: plan.solar.works || ['repair', 'abandoned', 'ruined'].includes(plan.solar.state) ? plan.solar.state : undefined },
    // A telescope: its table, its range and the sky outside move in place.
    plan.telescope && { state: plan.telescope.state === 'short' ? 'running' : plan.telescope.state, damaged: plan.telescope.damaged, bench: plan.telescope.bench },
    // A station: ships, target, exchanges, reach and sky move in place. An attack changes who stands where.
    plan.obs && { state: plan.obs.state, damaged: plan.obs.damaged, posts: plan.obs.posts, item: plan.obs.bench?.item, alert: !!plan.obs.fight, dark: plan.obs.daylight < DARK },
    // A research center: its service, the progress of its article and the sky move in place. The lamps outside change at dusk.
    plan.research && { state: plan.research.state === 'short' ? 'running' : plan.research.state, damaged: plan.research.damaged, item: plan.research.bench?.item, dark: plan.research.daylight < DARK },
    // A probe pad: the starts, the stocks, the pace, the stop of the crew and the sky move in place. Another kind stands otherwise in the cradle.
    plan.probe && { state: ['works', 'repair', 'closed', 'unstaffed'].includes(plan.probe.state) ? plan.probe.state : 'running', damaged: plan.probe.damaged, grade: plan.probe.grade, craft: plan.probe.craft, item: plan.probe.bench?.item, making: plan.probe.bench?.making, dark: plan.probe.daylight < DARK }, plan.yard,
    // The switches and the stock move where they stand. Only a different
    // assembly, or work on the building itself, changes the geometry.
    plan.foundry && { piece: plan.foundry.piece, damaged: plan.foundry.damaged,
      closed: plan.active ? null : plan.foundry.state }], (key, value) =>
    key === 'action'
    // Homes: the stores, the light and the counts of the signs move in place.
    || (plan.foundry && key === 'amount')
    || (plan.homes && ['amount', 'count', 'food', 'water', 'short'].includes(key)) || (plan.storage && key === 'amount') || (plan.water && ['amount', 'share', 'pace', 'short', 'outside'].includes(key))
    || ((plan.mine || plan.crystal) && ['amount', 'share', 'left', 'pace', 'outside'].includes(key))
    || ((plan.farm || plan.refinery || plan.cells) && key === 'outside') || ((plan.farm || plan.refinery || plan.smelter || plan.cells) && ['amount', 'share', 'pace', 'short'].includes(key)) ? undefined
    // A workshop: a job that waits keeps its body on the couch, and an article its bench.
    : plan.workshop && ['amount', 'share', 'pace', 'short', 'missing', 'going', 'more'].includes(key) ? undefined
    : plan.probe && ['amount', 'left', 'count'].includes(key) ? undefined
    : plan.obs && ['garrisons', 'ships', 'target', 'making'].includes(key) ? undefined
    : plan.research && key === 'making' ? undefined
    // A clinic: its shelves, its service and its sky move in place. Its beds and its patients say what is built.
    : plan.clinic && ['outside', 'amount', 'share', 'short'].includes(key) ? undefined
    : plan.clinic && key === 'state' && ['missing', 'short'].includes(value as string) ? 'running'
    // A market: the trades, the reserves of a pool and the sky move in place. A stop closes a shutter, which is built.
    : plan.market && ['outside', 'amount', 'pace', 'shares'].includes(key) ? undefined
    // A lab: a stop, its stocks, the progress of its article and the sky move in place.
    : plan.lab && ['outside', 'amount', 'share', 'pace', 'short', 'done'].includes(key) ? undefined
    : plan.lab && key === 'state' && ['paused', 'missing', 'full'].includes(value as string) ? 'running'
    // A shipyard: stocks, paces, the progress of the bench and the sky move in place. A stop keeps the hull as it is.
    : plan.yard && ['outside', 'amount', 'share', 'pace', 'main', 'side', 'short', 'missing', 'making', 'done'].includes(key) ? undefined
    : plan.yard && key === 'state' && ['paused', 'missing', 'suspended', 'queued', 'delivery', 'idle'].includes(value as string) ? 'running'
    // Lamps are lit at dusk, once.
    : plan.homes && key === 'daylight' ? (value as number) < DARK
    // A line that stops keeps its hall: only its lamps change.
    : (plan.water || plan.refinery || plan.cells) && key === 'state' && ['paused', 'missing', 'full'].includes(value as string) ? 'running'
    : plan.workshop && key === 'state' && ['missing', 'room', 'suspended', 'queued', 'idle'].includes(value as string) ? 'running'
    : plan.smelter && key === 'state' && ['paused', 'missing', 'full'].includes(value as string) ? 'running'
    : (plan.mine || plan.crystal) && key === 'state' && ['paused', 'dry', 'full'].includes(value as string) ? 'running'
    // So does a farm, and each of its lines. Another food or a refit needs another machine.
    : plan.farm && key === 'state' && ['paused', 'missing', 'full', 'slowed', 'stopped', 'idle'].includes(value as string) ? 'running'
    : key === 'ship' && value ? [value.id, hullSignature(value)] : value,
  );

/** Light of the empty walls, then the time that the lamps take to come up, in ms. */
const NIGHT = 0.34, RISE = 320;
/** The pictures of the matters arrive, or not: after a while the room opens with what it has. */
const LATE = 8000;

/** One room, seen from the side, on its own canvas. It opens in two pictures: the walls, then the
 * whole room as its lamps come up. No step holds the page for long. A change that needs other
 * models builds the next room out of sight while the former one goes on, then both change places
 * between two pictures. */
export function openStage(mount: HTMLElement, first: RoomPlan, events: StageEvents, force?: Grade) {
  let { place: { room, start, narrow, deep }, build, mood } = roomOf(first), on = first.active;
  const renderer = createRenderer({ powerPreference: 'high-performance', antialias: false });
  renderer.setClearColor(0x05070a, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  mount.append(canvas);
  const governor = new Governor(force ?? firstGrade(deviceOf(renderer.getContext())));
  let q = grades[governor.grade];

  const movement = motionSignal();
  let dirty = true, stopped = false, drawn: 'nothing' | 'walls' | 'room' = 'nothing', lamps = NIGHT;
  const repaint = () => { dirty = true; };
  const scene = new T.Scene(), matter = new Matter(), library = new SurfaceLibrary(scene, repaint), wardrobe = new Wardrobe(matter);
  const stage: Stage = { matter, library, wardrobe, climate: first.climate, evening: evening(first.id) };
  const lens = new Lens(renderer, matter.noise, q);
  let walls: ReadonlySet<T.Object3D> = new Set();
  /** `plan` is the last reading, `shown` the one that the room in the picture stands for. */
  let plan = first, shown = first, signature = contentSignature(first), root = new T.Group();
  /** The room that is being prepared, out of sight. There is one at most. */
  let coming: { root: T.Group } | null = null;
  let made: Scene = { marks: new Map(), shafts: [], pools: [], glows: [], openings: [], tick: () => undefined };
  const view = new SideView(room, start, narrow, deep);
  // From work (1) to rest (0): the lamps, the haze and the reflections follow one number.
  let work = standsBy(first) ? 0 : 1, glare = byDay(lightOf(mood, on, work, underSky(first)), mood.keyColor, daylightOf(first)), mirrored = false;
  lens.set({ back: room.depth, haze: mood.haze, exposure: mood.exposure * lamps });

  const key = new T.DirectionalLight(mood.keyColor);
  key.castShadow = true;
  key.shadow.mapSize.set(...q.shadow);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.035;
  key.shadow.radius = 3;
  const rim = new T.DirectionalLight(0x9ccfff), fill = new T.HemisphereLight(0x93b4d0, 0x4b3d30);
  scene.add(key, key.target, rim, rim.target, fill);
  /** Everything that a stop of the line dims, without building anything. */
  function dim(level: number) {
    work = level; glare = byDay(lightOf(mood, on, level, underSky(shown)), mood.keyColor, daylightOf(shown));
    key.color.setHex(glare.tint ?? mood.keyColor);
    key.intensity = glare.key; rim.intensity = glare.rim; fill.intensity = glare.fill; matter.rim.value = glare.side;
    lens.set({ dust: glare.dust, hazeLow: glare.low, hazeHigh: glare.high });
    if (on) matter.shine(glowOf(glare));
    if (mirrored) scene.environmentIntensity = glare.around;
  }
  dim(work);
  // The nearest lamps to the picture are lit for real. They fade in and out as the view slides.
  const pool = Array.from({ length: grades.full.pools }, () => { const l = new T.SpotLight(0xffffff, 0, 26, 0.95, 0.85, 1.5); scene.add(l, l.target); return l; });
  const bays = Array.from({ length: grades.full.glows }, () => { const l = new T.PointLight(0xffffff, 0, 13, 1.6); scene.add(l); return l; });
  const camera = new T.PerspectiveCamera(FOV, 1, 1, 160);
  const eye = { x: view.x, lift: 0, zoom: 1 };

  /** Out of service: the lamps of machines, goods and hulls go out with those of the room.
   * Each put out matter keeps the way back: the shared ones serve the next room too. */
  const asleep = new Map<T.Material, () => void>();
  function sleep(root: T.Object3D) {
    root.traverse((o) => {
      // Stars and rain are not lamps of the building.
      if (!(o instanceof T.Mesh) || o.userData.sky) return;
      for (const m of [o.material].flat() as T.Material[]) {
        if (asleep.has(m)) continue;
        if (m instanceof T.MeshStandardMaterial) {
          const was = m.emissiveIntensity;
          m.emissiveIntensity *= 0.06;
          asleep.set(m, () => { m.emissiveIntensity = was; });
        } else if (m instanceof T.MeshBasicMaterial) {
          const was = m.color.clone();
          m.color.multiplyScalar(0.12);
          asleep.set(m, () => { m.color.copy(was); });
        }
      }
    });
  }
  function wake() {
    asleep.forEach((back) => back());
    asleep.clear();
  }
  function enter() {
    matter.lay();
    scene.add(root);
    root.updateMatrixWorld(true);
    library.finish(root);
    if (!on) sleep(root);
  }
  /** The matters of one drawn thing: a mesh, or the halo of an engine. */
  const coats = (o: T.Object3D) => ('material' in o ? [(o as T.Mesh).material].flat() : []);
  /** Frees what belongs to one reading. The shared matters, clothes and pictures stay. */
  function release(root: T.Object3D) {
    root.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
      if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
      // Every halo has the same shape, which three keeps for itself.
      else if ('geometry' in o && !(o instanceof T.Sprite)) (o as T.Mesh).geometry.dispose();
      for (const m of coats(o)) {
        if (matter.owns(m) || wardrobe.owns(m)) continue;
        for (const field of Object.values(m)) if (field instanceof T.Texture && !field.userData.library) field.dispose();
        m.dispose();
        asleep.delete(m);
      }
    });
    root.removeFromParent();
  }

  function frame() {
    const s = view.shot(eye);
    camera.aspect = view.w / view.h;
    camera.position.set(s.x, s.eye, s.distance);
    camera.rotation.set(0, 0, 0);
    camera.setViewOffset(view.w, view.h, 0, ((s.eye - s.middle) / s.tall) * view.h, view.w, view.h);
    camera.updateMatrixWorld();
    return s;
  }
  function lights(x: number, half: number) {
    const reach = Math.min(25, half + 5);
    // Over several floors the shadows are drawn around the middle one.
    const aim = deep === undefined ? 3.5 : room.height * 0.42;
    key.target.position.set(x, aim, -9);
    if (made.sunlight) {
      key.position.copy(key.target.position).addScaledVector(made.sunlight.direction, 32);
      key.color.copy(made.sunlight.tint);
      key.intensity = made.sunlight.power;
    } else key.position.set(x - 14, aim + 13.5, 21);
    Object.assign(key.shadow.camera, { left: -reach, right: reach, top: 17, bottom: -14, near: 4, far: 62 });
    key.shadow.camera.updateProjectionMatrix();
    rim.position.set(x + 9, 13, -room.depth - 8); rim.target.position.set(x, 1, 0);
    const row = view.shot(eye).middle, near = (p: { x: number; y: number }) => Math.abs(p.x - x) + (deep === undefined ? 0 : Math.abs(p.y - row) / 2), fade = (p: { x: number; y: number }, edge: number) => Math.min(1, Math.max(0, (edge - near(p)) / 3));
    const source = sourcesOf(made, glare), pools = source.pools.sort((a, b) => near(a.at) - near(b.at)), spots = source.glows.sort((a, b) => near(a.at) - near(b.at));
    const poolEdge = pools[q.pools] ? near(pools[q.pools]!.at) : Infinity, glowEdge = spots[q.glows] ? near(spots[q.glows]!.at) : Infinity;
    pool.forEach((l, i) => {
      const s = pools[i];
      l.visible = i < q.pools;
      l.intensity = s ? s.power * fade(s.at, poolEdge) : 0;
      if (!s) return;
      if (s.color) l.color.copy(s.color);
      l.position.copy(s.at); l.target.position.set(s.at.x, 0, s.at.z - 0.6);
    });
    bays.forEach((l, i) => {
      const s = spots[i];
      l.visible = i < q.glows;
      l.intensity = s ? s.power * fade(s.at, glowEdge) : 0;
      if (s) { l.position.copy(s.at); if (s.color) l.color.copy(s.color); }
    });
    lens.lights(source.shafts.sort((a, b) => near(a.at) - near(b.at)).slice(0, SHAFTS), source.openings.sort((a, b) => near(a.at) - near(b.at)));
  }
  /** Light of the room on its own things, taken once from its middle, one side after the other. */
  const side = governor.grade === 'full' ? 256 : 128;
  let mirror: T.WebGLRenderTarget | undefined;
  const surround = (from: T.WebGLCubeRenderTarget) => {
    const g = new T.PMREMGenerator(renderer), next = g.fromCubemap(from.texture);
    g.dispose(); from.dispose(); mirror?.dispose();
    mirror = next;
    scene.environment = next.texture;
  };
  /** Until the room is there, the common light of the game stands in for it, at the
   * same size: another size would have every drawing of the room prepared twice. */
  function outside() {
    surround(new T.WebGLCubeRenderTarget(side, { type: T.HalfFloatType }).fromEquirectangularTexture(renderer, scene.environment as T.DataTexture));
    scene.environmentIntensity = 0.4;
  }
  /** One side of the room at each step. Left on the way, it frees what it had drawn. */
  function* reflect() {
    // They are taken with the lamps lit, also when the line stands: it may start again.
    const level = work;
    dim(1); lights(eye.x, 1);
    const hidden = root.getObjectByName('Cut frame'), cube = new T.WebGLCubeRenderTarget(side, { type: T.HalfFloatType }), at = new T.CubeCamera(0.5, 120, cube);
    at.position.set(view.x, 3.2, -5);
    at.coordinateSystem = renderer.coordinateSystem;
    at.updateCoordinateSystem();
    at.updateMatrixWorld(true);
    let kept = false;
    try {
      for (const [i, face] of (at.children as T.PerspectiveCamera[]).entries()) {
        if (hidden) hidden.visible = false;
        renderer.setRenderTarget(cube, i);
        renderer.render(scene, face);
        renderer.setRenderTarget(null);
        if (hidden) hidden.visible = true;
        yield;
      }
      surround(cube);
      kept = true;
      mirrored = true;
      dim(level);
    } finally {
      if (!kept) cube.dispose();
    }
  }

  // Aim: corner brackets around every place of the object, seen through the others.
  let aimed: string | null = null;
  const bracket = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: new T.Color(0xffc965).multiplyScalar(2.2), depthTest: false, transparent: true, toneMapped: false }));
  bracket.renderOrder = 9;
  bracket.frustumCulled = false;
  bracket.visible = false;
  scene.add(bracket);
  function mark(id: string | null) {
    const boxes = (id && made.marks.get(id)?.boxes) || [], points: number[] = [];
    bracket.visible = boxes.length > 0;
    for (const box of boxes) {
      const min = box.min.clone().subScalar(0.05), max = box.max.clone().addScalar(0.05), size = max.clone().sub(min);
      for (let i = 0; i < 8; i++) {
        const at = [i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z];
        for (let axis = 0; axis < 3; axis++) {
          const to = [...at], arm = Math.min(1.1, size.getComponent(axis) * 0.28);
          to[axis]! += i & (1 << axis) ? -arm : arm;
          points.push(...at, ...to);
        }
      }
    }
    bracket.geometry.dispose();
    bracket.geometry = new T.BufferGeometry();
    bracket.geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  }
  function aim(id: string | null) {
    if (id === aimed) return;
    aimed = id;
    mark(id);
    canvas.style.cursor = id ? 'pointer' : 'grab';
    events.hover(id);
    repaint();
  }
  const ray = new T.Raycaster(), hit = new T.Vector3(), spot = new T.Vector3();
  function find(x: number, y: number) {
    ray.setFromCamera(new T.Vector2((x / view.w) * 2 - 1, 1 - (y / view.h) * 2), camera);
    return pickMark(made.marks, ray.ray, hit);
  }
  /** Of all the places of a sign, the one nearest to the middle of the picture. */
  const pinOf = (m: Mark) => m.pins.reduce((a, b) => (Math.abs(b.x - eye.x) < Math.abs(a.x - eye.x) ? b : a));
  function layout() {
    if (drawn !== 'room') return;
    const pins = shown.objects.flatMap(({ id }) => {
      const m = made.marks.get(id);
      if (!m) return [];
      spot.copy(pinOf(m)).project(camera);
      return [{ id, x: ((spot.x + 1) / 2) * view.w, y: ((1 - spot.y) / 2) * view.h }];
    });
    events.view(pins, { zoom: view.zoom, min: view.min, max: view.max, share: view.share });
  }

  function resize() {
    const w = mount.clientWidth, h = mount.clientHeight;
    if (!w || !h) return;
    view.aside = events.corner();
    renderer.setPixelRatio(Math.min(q.ratio < 1 ? pictureShare() * q.ratio : Math.max(pictureShare(), pictureDensity(q.ratio)), Math.sqrt(3.4e6 / w / h)));
    if (view.w !== w || view.h !== h) { view.resize(w, h); Object.assign(eye, { x: view.x, lift: view.lift, zoom: view.zoom }); }
    else view.settle();
    renderer.setSize(w, h);
    frame();
    layout();
    // A size, even the same one, empties the canvas: it is drawn again at once, or the page would show a black room.
    if (drawn === 'room') draw(0, clock);
    else if (drawn === 'walls') {
      // What is still being built is not shown before all of it is there.
      const coming = root.children.filter((o) => o.visible && !walls.has(o));
      coming.forEach((o) => { o.visible = false; });
      draw(0, clock);
      coming.forEach((o) => { o.visible = true; });
    }
    else repaint();
  }

  let raf = 0, last = 0, clock = 0, paced = false, count = 0, cost = { calls: 0, triangles: 0 }, fixed = false;
  /** The microphone last heard a picture that moved. */
  let moved = false;
  /** The lamps and the machines fade with the same step. A still picture changes at once: `follow`. */
  const goal = () => (standsBy(shown) ? 0 : 1);
  function draw(dt: number, seconds: number) {
    if (dt > 0 && work !== goal()) dim(glide(work, goal(), dt));
    const s = frame(), edge = s.half + 3.2;
    lights(eye.x, s.half);
    made.tick(dt, (x) => Math.abs(x - eye.x) < edge * (1 + 8 / s.distance));
    if (made.heard) { events.hear?.(made.heard, s, room, dt); moved = dt > 0; }
    renderer.shadowMap.needsUpdate = count++ % q.shadowEvery === 0 || dt <= 0;
    renderer.info.reset();
    lens.draw(scene, camera, seconds);
    cost = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  }
  function light(level: number) {
    lamps = Math.min(1, level);
    lens.set({ exposure: mood.exposure * lamps });
  }
  function loop(now: number) {
    if (stopped) return;
    raf = requestAnimationFrame(loop);
    if (fixed || document.hidden) { last = now; return; }
    const still = movement.matches, moves = Math.abs(view.x - eye.x) > 0.005 || Math.abs(view.lift - eye.lift) > 0.002 || Math.abs(view.zoom - eye.zoom) > 0.002;
    if (!dirty && !moves && lamps >= 1 && (still || !peopled(shown))) {
      last = now;
      // No more pictures come: the microphone is told once, or it would keep the sounds of the last one.
      if (moved && made.heard) { moved = false; events.hear?.(made.heard, frame(), room, 0); }
      return;
    }
    if (now - last < q.pace - 2) return;
    const since = now - last, dt = Math.min(0.1, since / 1000);
    last = now;
    dirty = false;
    if (lamps < 1) light(still ? 1 : lamps + ((1 - NIGHT) * since) / RISE);
    if (moves) {
      const k = still ? 1 : 1 - Math.exp(-dt * 11);
      for (const f of ['x', 'lift', 'zoom'] as const) eye[f] += (view[f] - eye[f]) * k;
      if (Math.abs(view.x - eye.x) + Math.abs(view.lift - eye.lift) + Math.abs(view.zoom - eye.zoom) < 0.01) Object.assign(eye, { x: view.x, lift: view.lift, zoom: view.zoom });
    }
    // Under reduced motion the dust and the grain of the film stand still too.
    draw(still ? 0 : dt, (clock = still ? 0 : now / 1000));
    if (moves) layout();
    const next = paced && !force ? governor.frame(since) : null;
    // While a room is prepared the pictures share the page: they say nothing of the card.
    paced = !coming;
    if (next) grade(next);
  }
  function grade(next: Grade) {
    q = grades[next];
    canvas.dataset.grade = next;
    key.shadow.mapSize.set(...q.shadow);
    key.shadow.map?.dispose();
    key.shadow.map = null;
    lens.tune(q);
    resize();
  }

  // Pointer: a drag slides the room under the hand, a press selects.
  const finish = new AbortController(), o = { signal: finish.signal };
  const fingers = new Map<number, { x: number; y: number }>();
  let grab: { x: number; y: number; moved: boolean } | undefined, pinch = 0;
  const local = (e: MouseEvent) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const span = () => { const [a, b] = [...fingers.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button || e.ctrlKey || e.metaKey || e.altKey) return;
    canvas.focus({ preventScroll: true });
    const at = local(e);
    fingers.set(e.pointerId, at);
    canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
    if (fingers.size === 1) grab = { ...at, moved: false };
    else { if (grab) grab.moved = true; pinch = span(); }
  }, o);
  canvas.addEventListener('pointermove', (e) => {
    const at = local(e);
    if (!fingers.has(e.pointerId)) { if (e.pointerType !== 'touch') aim(find(at.x, at.y)); return; }
    fingers.set(e.pointerId, at);
    if (fingers.size > 1) {
      const wide = span();
      if (pinch > 0 && wide > 0) view.near(view.zoom * (wide / pinch), at.x);
      pinch = wide;
    } else if (grab) {
      const dx = at.x - grab.x, dy = at.y - grab.y;
      if (!grab.moved && Math.hypot(dx, dy) < 5) return;
      if (!grab.moved) aim(null);
      grab = { ...at, moved: true };
      view.slide(dx, dy);
    }
    Object.assign(eye, { x: view.x, lift: view.lift, zoom: view.zoom });
    frame(); layout(); repaint();
  }, o);
  const drop = (e: PointerEvent) => {
    const click = grab && !grab.moved && fingers.size === 1 && fingers.has(e.pointerId) && e.type === 'pointerup';
    fingers.delete(e.pointerId);
    pinch = 0;
    if (!fingers.size) grab = undefined;
    if (!click) return;
    const at = local(e), id = find(at.x, at.y);
    if (id) events.select(id);
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(type, drop, o);
  canvas.addEventListener('pointerleave', () => aim(null), o);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), o);
  canvas.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey || !(e.deltaY || e.deltaX)) return;
    e.preventDefault();
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) view.slide(-(e.deltaX || e.deltaY), 0);
    else view.near(view.zoom * (e.deltaY < 0 ? 1.16 : 1 / 1.16), local(e).x);
    repaint();
  }, { ...o, passive: false });
  canvas.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented || !view.key(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    repaint();
  }, o);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); events.lost(); }, o);

  const observer = new ResizeObserver(resize);
  observer.observe(mount);
  // Whoever asks for rest during a fade has its end at once.
  const calm = () => { if (movement.matches && drawn === 'room') { made.read?.(shown, true); settled(); } repaint(); };
  movement.addEventListener('change', calm);
  canvas.dataset.grade = governor.grade;
  resize();

  /** Hands the pictures over to the card one by one: a big one is a slice of its own. */
  async function upload(pace: Pace, of: T.Object3D) {
    const seen = new Set<T.Texture>(matter.came.splice(0));
    of.traverse((o) => {
      for (const m of coats(o)) for (const field of Object.values(m)) if (field instanceof T.Texture && !(field as { isRenderTargetTexture?: boolean }).isRenderTargetTexture) seen.add(field);
    });
    for (const t of seen) {
      if (t.image) renderer.initTexture(t);
      if (!(await pace.breathe())) return false;
    }
    return true;
  }
  /** The card prepares its drawings on its own threads, and takes the pictures in its own time.
   * A question or a picture sent before the end would hold the page. */
  async function prepared(pace: Pace) {
    const all = () => renderer.info.programs as unknown as { isReady(): boolean; getUniforms(): unknown }[];
    if (!(await pace.until(() => all().every((p) => p.isReady())))) return false;
    // The page then reads the list of the numbers of each one, once.
    for (const p of all()) { p.getUniforms(); if (!(await pace.breathe())) return false; }
    return true;
  }
  async function caughtUp(pace: Pace) {
    const gl = renderer.getContext() as WebGL2RenderingContext, mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!mark) return !stopped;
    const there = await pace.until(() => gl.clientWaitSync(mark, gl.SYNC_FLUSH_COMMANDS_BIT, 0) !== gl.TIMEOUT_EXPIRED);
    gl.deleteSync(mark);
    return there;
  }
  /** One of each way of drawing, shown to the card before the first model exists. */
  function samples() {
    const all = matter.samples(), person = wardrobe.sample();
    const plain = new T.Mesh(), copies = new T.InstancedMesh(new T.BufferGeometry(), undefined, 1), tinted = copies.clone();
    tinted.setColorAt(0, new T.Color(0));
    // Shadows have their own drawings: for each body and side, with and without a picture on it.
    const cast = [plain, copies, tinted, person].flatMap((o) => [T.BackSide, T.DoubleSide].flatMap((side) => [null, matter.noise].map((map) => {
      const c = o.clone() as T.Mesh;
      c.material = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side, map });
      return c;
    })));
    return all.add(person, ...cast);
  }
  /** The same for the models that the room shares with the rest of the game. */
  function wares() {
    const a = new Atelier(16);
    a.box(paint.frost, [0, 0, 0], [1, 1, 1]).box(paint.glass, [0, 0, 0], [1, 1, 1]).lamp(paint.ice, [0, 0, 0], [1, 1, 1]);
    a.box(coat.refractory(paint.slate), [0, 0, 0], [1, 1, 1]);
    return a.finish('Wares').add(halo(paint.ice, 1, 0.5));
  }
  /** Waits for the pictures of one room, but not for ever: the time is counted from its start. */
  const patience = (pace: Pace) => {
    const late = new Promise<void>((go) => setTimeout(go, LATE));
    return (p: Promise<unknown>) => pace.wait(Promise.race([p, late]));
  };
  async function open() {
    const pace = new Pace(() => !stopped), soon = patience(pace);
    if (!(await pace.rest())) return;
    outside();
    frame(); lights(eye.x, 1);
    if (!(await pace.rest())) return;
    // The first step hangs the lamps of the room: a drawing is prepared for a number of lamps.
    const kit = samples(), steps = build(stage, first, root);
    steps.next();
    scene.add(kit, root);
    lens.prepare(scene, camera);
    kit.removeFromParent();
    if (!(await pace.breathe()) || !(await pace.run(steps))) return;
    enter();
    lens.prepare(scene, camera);
    if (!(await soon(matter.ready)) || !(await prepared(pace)) || !(await upload(pace, root)) || !(await caughtUp(pace))) return;
    draw(0, 0);
    drawn = 'walls';
    events.walls?.();
    walls = new Set(root.children);
    if (!(await pace.rest())) return;
    // The drawings of ships, machines and goods are prepared while these are built.
    const goods = wares();
    library.finish(goods);
    scene.add(goods);
    lens.prepare(scene, camera);
    goods.removeFromParent();
    const end = await pace.run(steps);
    if (!end || !('made' in end)) return;
    if (!(await soon(Promise.all([matter.ready, library.ready])))) return;
    made = end.made;
    enter();
    lights(eye.x, 1);
    lens.prepare(scene, camera);
    if (!(await prepared(pace)) || !(await upload(pace, root)) || !(await caughtUp(pace))) return;
    for (const _ of reflect()) if (!(await pace.breathe())) return;
    if (stopped) return;
    draw(0, 0);
    drawn = 'room';
    // A change that arrived during the opening is taken in now.
    follow();
    layout();
    dirty = true;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
  /** Where nothing may move, the lamps change at once. */
  function settled() {
    if (!movement.matches || work === goal()) return;
    dim(goal());
    repaint();
  }
  /** The room as the last reading tells it. */
  function follow() {
    if (drawn !== 'room') return;
    if (contentSignature(plan) !== signature) {
      // The room in the picture stays as it was until the next one is ready.
      if (!coming) void remake().catch(failed);
      return;
    }
    // The room in the picture says this already: what was being prepared is of no use.
    abandon();
    shown = plan;
    if (made.read?.(shown, movement.matches)) { if (daylightOf(shown) !== undefined || shown.obs) dim(shown.solar ? goal() : work); repaint(); }
    settled();
  }
  /** The next room, built and shown to the card out of sight, in slices. A reading that arrives
   * meanwhile is taken in after it: never a third room. */
  async function remake() {
    const next = plan, state = contentSignature(next), job = (coming = { root: new T.Group() });
    const pace = new Pace(() => coming === job), soon = patience(pace);
    if (!(await pace.rest())) return;
    stage.climate = next.climate;
    const steps = roomOf(next).build(stage, next, job.root);
    let end = await pace.run(steps);
    while (end && !('made' in end)) end = await pace.run(steps);
    if (!end) return;
    library.finish(job.root);
    if (!(await soon(Promise.all([matter.ready, library.ready])))) return;
    job.root.updateMatrixWorld(true);
    library.finish(job.root);
    // In the scene for the time of this call alone: no picture is drawn in between.
    scene.add(job.root);
    lens.prepare(scene, camera);
    job.root.removeFromParent();
    if (!(await prepared(pace)) || !(await upload(pace, job.root)) || !(await caughtUp(pace))) return;
    change(next, state, job.root, end.made);
  }
  /** The former room and the next one change places, between two pictures. */
  function change(next: RoomPlan, state: string, group: T.Group, built: Scene) {
    const kind = roomOf(next), { length, height } = kind.place.room, relit = next.active !== on, moved = !next.site !== !shown.site, before = root;
    // A site grows with its crane, from one stage to the next.
    const resized = moved || next.level !== shown.level || length !== room.length || height !== room.height
      || kind.place.start !== start || kind.place.narrow !== narrow || kind.place.deep !== deep;
    coming = null;
    root = group; made = built; shown = next; signature = state;
    release(before);
    if (relit) {
      wake();
      on = next.active;
      // A room that goes dark starts from the matters of a room that opens dark.
      if (!on) matter.shine(UNLIT);
    }
    if (resized) {
      ({ place: { room, start, narrow, deep }, build, mood } = kind);
      view.refit(room, start, narrow, deep);
      // The site is done and its finished room follows: the visit begins again at its first place.
      if (moved) { view.home(); lens.set({ haze: mood.haze, exposure: mood.exposure * lamps }); }
      Object.assign(eye, { x: view.x, lift: view.lift, zoom: view.zoom });
      lens.set({ back: room.depth });
    }
    // Another shell or another service: the lamps are at once where they belong.
    // A calm, stopped field may draw no second frame to finish a fade.
    dim(relit || resized || next.solar ? goal() : work);
    enter();
    // The room takes its reflection again, in one go: it is in no picture yet.
    if (relit || resized) whole(reflect());
    mark(aimed);
    follow();
    draw(0, clock);
    layout();
    repaint();
  }
  /** What was being prepared is freed. */
  function abandon() {
    if (!coming) return;
    const { root: unseen } = coming;
    coming = null;
    matter.drop();
    release(unseen);
  }
  const failed = (cause: unknown) => {
    if (stopped) return;
    abandon();
    events.lost(cause);
  };
  const ready = open();
  return {
    ready, renderer, scene, camera, view,
    get room() { return room; },
    get cost() { return cost; },
    get grade() { return governor.grade; },
    reconcile(next: RoomPlan) {
      plan = next;
      follow();
      layout();
    },
    fit: resize,
    aim,
    /** Keyboard focus: the object is marked and brought into the picture. */
    focus(id: string, top = 0) {
      const m = made.marks.get(id);
      if (!m) return;
      bringMark(view, m, pinOf(m), top);
      aim(id);
      repaint();
    },
    key(command: string) { view.key(command); repaint(); },
    zoom(zoom: number) { view.near(zoom); repaint(); },
    /** Measures and films draw the pictures themselves, one step at a time. */
    hold(v: boolean) { fixed = v; if (v) light(1); },
    step(dt: number, x = view.x) { view.x = x; view.settle(); Object.assign(eye, { x: view.x, lift: view.lift, zoom: view.zoom }); draw(dt, performance.now() / 1000); },
    dispose() {
      stopped = true;
      cancelAnimationFrame(raf);
      finish.abort();
      observer.disconnect();
      movement.removeEventListener('change', calm);
      abandon();
      release(root);
      mirror?.dispose();
      bracket.geometry.dispose();
      bracket.material.dispose();
      for (const l of [key, rim, fill, ...pool, ...bays]) l.dispose();
      lens.dispose(); library.dispose(); wardrobe.dispose(); matter.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
export type RoomStage = ReturnType<typeof openStage>;
