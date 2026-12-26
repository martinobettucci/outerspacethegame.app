/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import { motionSignal } from '../../../access/motionSignal';
import type { RoomPlan } from '../../../interior/roomPlan';
import { SurfaceLibrary } from '../surfaces';
import { hullSignature } from '../vessels';
import type { Room } from './frame';
import { Lens, SHAFTS, type Opening, type Shaft } from './lens';
import { Matter } from './matter';
import { Wardrobe } from './people';
import { deviceOf, firstGrade, Governor, grades, type Grade } from './quality';
import { rooms } from './rooms';
import { FOV, SideView } from './view';

export interface Stage { matter: Matter; library: SurfaceLibrary; wardrobe: Wardrobe; climate: RoomPlan['climate']; /** Half of the buildings look out on the evening, always the same ones. */ evening: boolean }
/** The game serves no local hour: the name of the building decides, once and for all. */
export const evening = (id: string) => [...id].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) % 2 === 0;
/** Where an object of the plan is: the boxes that a pointer finds, and the points where its sign may hang. */
export interface Mark { boxes: T.Box3[]; pins: T.Vector3[]; /** Of two objects in one place, the closer in meaning wins. */ behind?: number }
export interface Scene {
  root: T.Group; room: Room; marks: Map<string, Mark>;
  shafts: Shaft[]; pools: T.Vector3[]; glows: { at: T.Vector3; color: number; power: number }[]; openings: Opening[];
  /** First place of the camera along the room, and on a narrow screen. */
  start: number;
  narrow?: number;
  /** `dt` is zero while nothing may move. `seen` tells which part of the room is in the picture. */
  tick(dt: number, seen: (x: number) => boolean): void;
}
export type Builder = (stage: Stage, plan: RoomPlan) => Scene;
export interface Mood { key: number; keyColor: number; rim: number; fill: number; haze: number; dust: number; exposure: number; low: number; high: number }

export interface Pin { id: string; x: number; y: number }
export interface StagePose { zoom: number; min: number; max: number; share: number }
export interface StageEvents {
  select: (id: string) => void;
  hover: (id: string | null) => void;
  view: (pins: Pin[], pose: StagePose) => void;
  /** Width taken by the camera keys over the bottom right corner. */
  corner: () => number;
  /** The card stopped drawing: the list takes over. */
  lost: () => void;
}

/** Every fact that the picture shows. The same facts never rebuild a model. */
export const contentSignature = (plan: RoomPlan) =>
  JSON.stringify([plan.id, plan.key, plan.level, plan.active, plan.crew, plan.folk, plan.climate, plan.objects], (key, value) =>
    key === 'action' ? undefined : key === 'ship' && value ? [value.id, hullSignature(value)] : value,
  );

/** One room, seen from the side, on its own canvas. A change of level or of
 * service opens the stage again. Everything else is rebuilt in place. */
export function openStage(mount: HTMLElement, first: RoomPlan, events: StageEvents, force?: Grade) {
  const { build, mood } = rooms[first.key], on = first.active;
  const renderer = new T.WebGLRenderer({ powerPreference: 'high-performance', antialias: false });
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
  let dirty = true, stopped = false, shown = false;
  const paint = () => { dirty = true; };
  const scene = new T.Scene(), matter = new Matter(), library = new SurfaceLibrary(scene, paint), wardrobe = new Wardrobe(matter);
  matter.rim.value = on ? 1 : 0.3;
  const stage: Stage = { matter, library, wardrobe, climate: first.climate, evening: evening(first.id) };
  const lens = new Lens(renderer, matter.noise, q);
  let plan = first, signature = contentSignature(first), made = build(stage, first);
  const view = new SideView(made.room, made.start, made.narrow);
  lens.set({ back: made.room.depth, haze: mood.haze, dust: on ? mood.dust : 0, exposure: mood.exposure, hazeLow: on ? mood.low : 0x070c12, hazeHigh: on ? mood.high : 0x04070b });

  const key = new T.DirectionalLight(mood.keyColor, on ? mood.key : 0.4);
  key.castShadow = true;
  key.shadow.mapSize.set(...q.shadow);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.035;
  key.shadow.radius = 3;
  const rim = new T.DirectionalLight(0x9ccfff, on ? mood.rim : 0.35), fill = new T.HemisphereLight(0x93b4d0, 0x4b3d30, on ? mood.fill : 0.95);
  scene.add(key, key.target, rim, rim.target, fill);
  // The nearest lamps to the picture are lit for real. They fade in and out as the view slides.
  const pool = Array.from({ length: grades.full.pools }, () => { const l = new T.SpotLight(0xffffff, 0, 26, 0.95, 0.85, 1.5); scene.add(l, l.target); return l; });
  const bays = Array.from({ length: grades.full.glows }, () => { const l = new T.PointLight(0xffffff, 0, 13, 1.6); scene.add(l); return l; });
  const camera = new T.PerspectiveCamera(FOV, 1, 1, 160);
  const eye = { x: view.x, lift: 0, zoom: 1 };

  /** Out of service: the lamps of machines, goods and hulls go out with those of the room. */
  const asleep = new WeakSet<T.Material>();
  function sleep(root: T.Object3D) {
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      for (const m of [o.material].flat() as T.Material[]) {
        if (asleep.has(m)) continue;
        asleep.add(m);
        if (m instanceof T.MeshStandardMaterial) m.emissiveIntensity *= 0.06;
        else if (m instanceof T.MeshBasicMaterial) m.color.multiplyScalar(0.12);
      }
    });
  }
  function enter() {
    scene.add(made.root);
    made.root.updateMatrixWorld(true);
    library.finish(made.root);
    if (!on) sleep(made.root);
  }
  /** Frees what belongs to one reading. The shared matters, clothes and pictures stay. */
  function release(root: T.Object3D) {
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o instanceof T.InstancedMesh) o.dispose();
      if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
      else o.geometry.dispose();
      for (const m of [o.material].flat() as T.Material[]) {
        if (matter.owns(m) || wardrobe.owns(m)) continue;
        for (const field of Object.values(m)) if (field instanceof T.Texture && !field.userData.library) field.dispose();
        m.dispose();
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
    key.target.position.set(x, 3.5, -9);
    key.position.set(x - 14, 17, 21);
    Object.assign(key.shadow.camera, { left: -reach, right: reach, top: 17, bottom: -14, near: 4, far: 62 });
    key.shadow.camera.updateProjectionMatrix();
    rim.position.set(x + 9, 13, -made.room.depth - 8); rim.target.position.set(x, 1, 0);
    const near = (p: { x: number }) => Math.abs(p.x - x), fade = (p: { x: number }, edge: number) => Math.min(1, Math.max(0, (edge - near(p)) / 3));
    const pools = [...made.pools].sort((a, b) => near(a) - near(b)), spots = [...made.glows].sort((a, b) => near(a.at) - near(b.at));
    const poolEdge = pools[q.pools] ? near(pools[q.pools]!) : Infinity, glowEdge = spots[q.glows] ? near(spots[q.glows]!.at) : Infinity;
    pool.forEach((l, i) => {
      const p = pools[i], s = p && made.shafts.find((o) => Math.abs(o.at.x - p.x) < 0.01 && Math.abs(o.at.z - p.z) < 0.01);
      l.visible = i < q.pools;
      l.intensity = p && on ? 88 * fade(p, poolEdge) : 0;
      if (!p) return;
      if (s) l.color.copy(s.color);
      l.position.copy(p); l.target.position.set(p.x, 0, p.z - 0.6);
    });
    bays.forEach((l, i) => {
      const s = spots[i];
      l.visible = i < q.glows;
      l.intensity = s && on ? s.power * fade(s.at, glowEdge) : 0;
      if (s) { l.position.copy(s.at); l.color.set(s.color); }
    });
    lens.lights([...made.shafts].sort((a, b) => near(a.at) - near(b.at)).slice(0, SHAFTS), [...made.openings].sort((a, b) => near(a.at) - near(b.at)));
  }
  /** Light of the room on its own things, taken once from its middle. */
  let mirror: T.WebGLRenderTarget | undefined;
  function reflect() {
    const g = new T.PMREMGenerator(renderer), hidden = made.root.getObjectByName('Cut frame');
    scene.environmentIntensity = 0.4;
    if (hidden) hidden.visible = false;
    const cube = new T.WebGLCubeRenderTarget(governor.grade === 'full' ? 256 : 128, { type: T.HalfFloatType }), at = new T.CubeCamera(0.5, 120, cube);
    at.position.set(view.x, 3.2, -5);
    scene.add(at);
    at.update(renderer, scene);
    at.removeFromParent();
    const next = g.fromCubemap(cube.texture);
    cube.dispose();
    if (hidden) hidden.visible = true;
    g.dispose();
    scene.environment = next.texture;
    scene.environmentIntensity = on ? 1.35 : 0.8;
    mirror?.dispose();
    mirror = next;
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
    paint();
  }
  const ray = new T.Raycaster(), hit = new T.Vector3(), spot = new T.Vector3();
  function find(x: number, y: number) {
    ray.setFromCamera(new T.Vector2((x / view.w) * 2 - 1, 1 - (y / view.h) * 2), camera);
    let best = Infinity, found: string | null = null;
    for (const [id, { boxes, behind = 0 }] of made.marks) for (const box of boxes) {
      if (!ray.ray.intersectBox(box, hit)) continue;
      const d = hit.distanceTo(ray.ray.origin) + behind;
      if (d < best) { best = d; found = id; }
    }
    return found;
  }
  /** Of all the places of a sign, the one nearest to the middle of the picture. */
  const pinOf = (m: Mark) => m.pins.reduce((a, b) => (Math.abs(b.x - eye.x) < Math.abs(a.x - eye.x) ? b : a));
  function layout() {
    if (!shown) return;
    const pins = plan.objects.flatMap(({ id }) => {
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
    renderer.setPixelRatio(Math.min(q.ratio, Math.max(1, window.devicePixelRatio) * (q.ratio < 1 ? q.ratio : 1), Math.sqrt(3.4e6 / w / h)));
    if (view.w !== w || view.h !== h) { view.resize(w, h); Object.assign(eye, { x: view.x, lift: view.lift, zoom: view.zoom }); }
    else view.settle();
    renderer.setSize(w, h);
    frame();
    layout();
    // A size, even the same one, empties the canvas: it is drawn again at once, or the page would show a black room.
    if (shown) draw(0, clock);
    else paint();
  }

  let raf = 0, last = 0, clock = 0, drawn = 0, count = 0, cost = { calls: 0, triangles: 0 }, fixed = false;
  function draw(dt: number, seconds: number) {
    const s = frame(), edge = s.half + 3.2;
    lights(eye.x, s.half);
    made.tick(dt, (x) => Math.abs(x - eye.x) < edge * (1 + 8 / s.distance));
    renderer.shadowMap.needsUpdate = count++ % q.shadowEvery === 0 || dt <= 0;
    renderer.info.reset();
    lens.draw(scene, camera, seconds);
    cost = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  }
  function loop(now: number) {
    if (stopped) return;
    raf = requestAnimationFrame(loop);
    if (fixed || document.hidden) { last = now; return; }
    const still = movement.matches, moves = Math.abs(view.x - eye.x) > 0.005 || Math.abs(view.lift - eye.lift) > 0.002 || Math.abs(view.zoom - eye.zoom) > 0.002;
    if (!dirty && !moves && (still || !plan.crew)) { last = now; return; }
    if (now - last < q.pace - 2) return;
    const since = now - last, dt = Math.min(0.1, since / 1000);
    last = now;
    dirty = false;
    if (moves) {
      const k = still ? 1 : 1 - Math.exp(-dt * 11);
      for (const f of ['x', 'lift', 'zoom'] as const) eye[f] += (view[f] - eye[f]) * k;
      if (Math.abs(view.x - eye.x) + Math.abs(view.lift - eye.lift) + Math.abs(view.zoom - eye.zoom) < 0.01) Object.assign(eye, { x: view.x, lift: view.lift, zoom: view.zoom });
    }
    // Under reduced motion the dust and the grain of the film stand still too.
    draw(still ? 0 : dt, (clock = still ? 0 : now / 1000));
    if (moves) layout();
    const next = drawn && !force ? governor.frame(since) : null;
    drawn++;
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
    frame(); layout(); paint();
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
    paint();
  }, { ...o, passive: false });
  canvas.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented || !view.key(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    paint();
  }, o);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); events.lost(); }, o);

  const observer = new ResizeObserver(resize);
  observer.observe(mount);
  movement.addEventListener('change', paint);
  canvas.dataset.grade = governor.grade;
  enter();
  resize();
  // The pictures of the matters arrive, or not: after a while the room opens with what it has.
  const late = new Promise<void>((go) => setTimeout(go, 8000));
  const ready = Promise.race([Promise.all([matter.ready, library.ready]), late]).then(() => {
    if (stopped) return;
    library.finish(made.root);
    if (!on) sleep(made.root);
    draw(0, 0);
    reflect();
    shown = true;
    draw(0, 0);
    layout();
    raf = requestAnimationFrame(loop);
  });
  return {
    ready, renderer, scene, camera, view,
    get room() { return made.room; },
    get cost() { return cost; },
    get grade() { return governor.grade; },
    reconcile(next: RoomPlan) {
      plan = next;
      const state = contentSignature(next);
      if (state !== signature) {
        signature = state;
        stage.climate = next.climate;
        const before = made.root;
        made = build(stage, next);
        release(before);
        enter();
        mark(aimed);
        paint();
      }
      layout();
    },
    fit: resize,
    aim,
    /** Keyboard focus: the object is marked and brought into the picture. */
    focus(id: string) {
      const m = made.marks.get(id);
      if (!m) return;
      const at = pinOf(m), box = m.boxes[0];
      view.bring(at.x, box ? (box.min.y + box.max.y) / 2 : at.y);
      aim(id);
      paint();
    },
    key(command: string) { view.key(command); paint(); },
    zoom(zoom: number) { view.near(zoom); paint(); },
    /** Measures and films draw the pictures themselves, one step at a time. */
    hold(v: boolean) { fixed = v; },
    step(dt: number, x = view.x) { view.x = x; view.settle(); Object.assign(eye, { x: view.x, lift: view.lift, zoom: view.zoom }); draw(dt, performance.now() / 1000); },
    dispose() {
      stopped = true;
      cancelAnimationFrame(raf);
      finish.abort();
      observer.disconnect();
      movement.removeEventListener('change', paint);
      release(made.root);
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
