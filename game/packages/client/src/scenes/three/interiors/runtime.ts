/** @spec docs/BACKLOG.md#O1-58 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import { motionSignal } from '../../../access/motionSignal';
import type { RoomKey, RoomPlan } from '../../../interior/roomPlan';
import { HALF } from '../../../interior/roomPlan';
import { disposeTree, lights } from '../atelier';
import { PlanCamera, type PlanView } from '../orbit';
import { Picture } from '../picture';
import { SurfaceLibrary } from '../surfaces';
import { hullSignature } from '../vessels';
import { bake } from './bake';
import { roomCrew } from './crew';
import { portRoom } from './port';
import type { RoomStyle } from './room';
import { roomShell } from './shell';
import { storeRoom } from './store';

/** O1.59 adds one style here for each further building. */
const styles: Record<RoomKey, RoomStyle> = { spaceport: portRoom, warehouse: storeRoom };
export const roomLimits = { minZoom: 0.8, maxZoom: 5 };
export interface Pin {
  id: string;
  x: number;
  y: number;
}
interface Events {
  select: (id: string) => void;
  hover: (id: string | null) => void;
  view: (pins: Pin[], pose: PlanView) => void;
  /** Width taken by the camera keys over the bottom right corner. */
  corner: () => number;
}

/** Every fact that the models show. The same fact never rebuilds a model. */
export const contentSignature = (plan: RoomPlan) =>
  JSON.stringify([plan.key, plan.level, plan.active, plan.objects], (key, value) =>
    key === 'action' ? undefined : key === 'ship' && value ? [value.id, hullSignature(value)] : value,
  );

export function createInterior(mount: HTMLElement, first: RoomPlan, events: Events) {
  const style = styles[first.key];
  const renderer = new T.WebGLRenderer({ powerPreference: 'high-performance' });
  renderer.setClearColor(0x060b12, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  mount.append(canvas);
  const scene = new T.Scene();
  const rig = new PlanCamera({
    ...roomLimits, x: 0, z: 0, yaw: 45, tilt: 33, minTilt: 22, maxTilt: 74,
    bounds: { minX: -HALF, maxX: HALF, minZ: -HALF, maxZ: HALF },
  });
  const movement = motionSignal();
  let stopped = false, dirty = true, frame = 0, last = 0;
  const paint = () => {
    dirty = true;
  };
  const picture = new Picture(renderer, { bloom: 0.3, exposure: 1.02, contact: 1.5, samples: 2 }, paint);
  const library = new SurfaceLibrary(scene, paint);
  const { sun, rim, fill } = lights(scene, true);
  sun.color.setHex(0xfff0d8);
  sun.intensity = 2.5;
  sun.position.set(5.5, 13, 8.5);
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 36 });
  sun.shadow.camera.updateProjectionMatrix();
  rim.position.set(-9, 7, 4);
  rim.intensity = 0.9;
  fill.intensity = 1.05;
  const pools = [[-4.2, 3.2, -4.2, 0xffce8a], [3.6, 3.4, 3.6, 0xcfe6ff]].map(([x, y, z, c]) => {
    const l = new T.PointLight(c, 26, 11, 1.8);
    l.position.set(x!, y!, z!);
    scene.add(l);
    return l;
  });

  let shell: T.Group | undefined, shellKey = '';
  let contents: T.Group | undefined, contentKey = '';
  let crew: ReturnType<typeof roomCrew> | undefined, crewKey = '';
  let plan = first;
  const boxes = new Map<string, T.Box3>();
  const bracket = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0xffc965, depthTest: false, transparent: true, toneMapped: false }),
  );
  bracket.renderOrder = 9;
  bracket.visible = false;
  scene.add(bracket);
  let aimed: string | null = null;

  function drop(root: T.Object3D | undefined) {
    if (root) disposeTree(root);
  }
  function reconcile(next: RoomPlan) {
    plan = next;
    const base = [next.level, next.active].join();
    if (base !== shellKey) {
      shellKey = base;
      drop(shell);
      shell = new T.Group();
      shell.add(
        roomShell({ height: style.height(next.level), accent: style.accent, floor: style.floor, lit: next.active }),
        style.furniture(next.level, next.active),
      );
      for (const l of pools) l.intensity = next.active ? 26 : 5;
      sun.intensity = next.active ? 2.5 : 1.5;
      scene.add(shell);
      library.finish(shell);
    }
    const state = contentSignature(next);
    if (state !== contentKey) {
      contentKey = state;
      drop(contents);
      contents = new T.Group();
      const models = style.contents(next);
      for (const model of models.values()) contents.add(model);
      const scenery = style.dressing?.(next);
      if (scenery) contents.add(scenery);
      scene.add(contents);
      contents.updateWorldMatrix(true, true);
      boxes.clear();
      for (const o of next.objects) {
        const model = models.get(o.id);
        const box = model ? new T.Box3().setFromObject(model) : undefined;
        boxes.set(o.id, box && !box.isEmpty() ? box : reach(o));
      }
      // The spaces are known: the models can now share their meshes.
      bake(contents);
      library.finish(contents);
    }
    const count = [next.level, next.crew].join();
    if (count !== crewKey) {
      crewKey = count;
      drop(crew?.group);
      crew = next.crew ? roomCrew(style.rounds(next.level).slice(0, next.crew), style.suit) : undefined;
      if (crew) scene.add(crew.group);
    }
    if (aimed) mark(aimed);
    layout();
  }
  /** Space of an object that has no model of its own. */
  function reach({ kind, at: { x, y, z } }: RoomPlan['objects'][number]) {
    const half = kind === 'rack' ? [0.6, 0.43] : kind === 'arrivals' ? [1.7, 1.7] : kind === 'bank' ? [0.4, 0.4] : [0.8, 0.8];
    return new T.Box3(new T.Vector3(x - half[0]!, 0.02, z - half[1]!), new T.Vector3(x + half[0]!, kind === 'arrivals' ? 0.12 : y, z + half[1]!));
  }
  /** Corner brackets around the aimed object, visible through the others. */
  function mark(id: string | null) {
    const box = id ? boxes.get(id) : undefined;
    bracket.visible = !!box;
    if (!box) return;
    const min = box.min.clone().subScalar(0.05), max = box.max.clone().addScalar(0.05), size = max.clone().sub(min);
    const points: number[] = [];
    for (let i = 0; i < 8; i++) {
      const at = [i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z];
      for (let axis = 0; axis < 3; axis++) {
        const to = [...at], arm = Math.min(0.45, size.getComponent(axis) * 0.28);
        to[axis]! += i & (1 << axis) ? -arm : arm;
        points.push(...at, ...to);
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
    paint();
  }
  const ray = new T.Raycaster(), hit = new T.Vector3();
  function find(x: number, y: number) {
    ray.setFromCamera(new T.Vector2((x / rig.width) * 2 - 1, 1 - (y / rig.height) * 2), rig.camera);
    let near = Infinity, found: string | null = null;
    for (const [id, box] of boxes) {
      if (!ray.ray.intersectBox(box, hit)) continue;
      // An article stands inside the space of its rack: the article wins.
      const d = hit.distanceTo(ray.ray.origin) + (id.startsWith('rack-') ? 4 : 0);
      if (d < near) {
        near = d;
        found = id;
      }
    }
    return found;
  }
  function layout() {
    // The sign of a berth stands clear of the hull, not on it.
    events.view(plan.objects.map(({ id, kind, at }) =>
      ({ id, ...rig.project(at.x, at.z, kind === 'berth' ? boxes.get(id)!.max.y : at.y) })), rig.view);
    paint();
  }
  function resize() {
    const w = mount.clientWidth, h = mount.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio, Math.sqrt(4e6 / w / h)));
    renderer.setSize(w, h);
    // The whole room below the name plate, at the first zoom.
    const wall = style.height(plan.level), plate = Math.min(64, h * 0.16);
    const tall = HALF * 2 * Math.SQRT2 * 0.545 + (wall + 2) * 0.84;
    const unit = Math.min((w - 16) / (HALF * 2 * Math.SQRT2 + 0.6), (h - plate - 10) / tall);
    // Beside the camera keys when the frame has the place for it.
    const half = (HALF * 2 * Math.SQRT2 * unit) / 2 + 8, taken = events.corner();
    const aside = taken ? Math.max(0, Math.min(half + taken - w / 2, w / 2 - half)) : 0;
    rig.resize(w, h, unit, -aside, plate / 2 + ((wall - 2) * 0.84 * unit) / 2);
    layout();
  }
  function render(now: number) {
    if (stopped) return;
    frame = requestAnimationFrame(render);
    if (document.hidden || (!dirty && (movement.matches || !crew || now - last < 1000 / 35))) return;
    dirty = false;
    last = now;
    crew?.tick(movement.matches ? 0 : now / 1000, movement.matches);
    picture.draw(scene, rig.camera, now);
  }
  const detach = rig.attach(canvas, () => {
    aim(null);
    layout();
  }, {
    wheel: true,
    hover: (x, y) => aim(find(x, y)),
    leave: () => aim(null),
    select: (x, y) => {
      const id = find(x, y);
      if (id) events.select(id);
    },
  });
  const observer = new ResizeObserver(resize);
  observer.observe(mount);
  movement.addEventListener('change', paint);
  reconcile(first);
  resize();
  frame = requestAnimationFrame(render);
  return {
    reconcile,
    fit: resize,
    aim,
    /** Keyboard focus: the object is marked and brought into the picture. */
    focus(id: string) {
      const o = plan.objects.find((x) => x.id === id);
      if (!o) return;
      const q = rig.project(o.at.x, o.at.z, o.at.y);
      if (q.x < 50 || q.x > rig.width - 50 || q.y < 90 || q.y > rig.height - 40) {
        rig.focus(o.at.x, o.at.z);
        layout();
      }
      aim(id);
    },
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
      cancelAnimationFrame(frame);
      movement.removeEventListener('change', paint);
      observer.disconnect();
      detach();
      picture.dispose();
      library.dispose();
      disposeTree(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
