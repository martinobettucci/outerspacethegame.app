/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import * as T from 'three';
import type { GalaxyBody } from '../api';
import { Atelier, disposeTree, lights, paint as alloy, seedOf, randomFrom } from '../scenes/three/atelier';
import { platformRing } from '../scenes/three/orbitalPlatform';
import { cartographicRadius, celestial, nearestSun } from '../scenes/three/celestials';
import { deepSky } from '../scenes/three/deepSky';
import { PlanCamera } from '../scenes/three/orbit';
import { first, inPicture, register, type Entry, type Place } from './layout';
import type { Deck } from './manifest';
import type { UpperWorks } from './model';

/** Seen behind the ship, a platform occupies at most a small disc. Keep
 * its three arms, pressure ring and skyline without a second city scene. */
function neighbour(body: GalaxyBody, suns: GalaxyBody[]) {
  if (!body.artificial || body.annihilated) return celestial(body, nearestSun(body, suns));
  const root = new T.Group(), ring = platformRing(), radius = cartographicRadius(body);
  const trim = new Atelier(8), random = randomFrom(seedOf(body.id));
  trim.drum(alloy.carbon, [0, -0.5, 0], 2.45, 0.41, 1.77, 32);
  trim.drum(alloy.steel, [0, 0, 0], 2.65, 0.11, 2.65, 32);
  if (body.ownerId || body.owned) for (let i = 0; i < 95; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 95) * 2.41, h = (0.18 + random()) * (1.85 - 0.54 * r);
    const x = r * Math.cos(a), z = r * Math.sin(a);
    trim.box(i % 3 ? alloy.frost : alloy.ochre, [x, h / 2, z], [0.24, h, 0.25]);
    trim.lamp(alloy.ice, [x, h, z], [0.18, 0.043, 0.15]);
  }
  ring.add(trim.finish('Platform'));
  ring.scale.setScalar(radius / 4.44);
  root.name = body.id;
  root.add(ring);
  return { root, radius, tick(_camera: T.Camera, t: number) { ring.rotation.y = t * 0.009; } };
}

/** Open corners leave the selected shape legible even at a steep bearing. */
function bracket(color: number) {
  const edges: number[] = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    edges.push(x, y, z, x * 0.58, y, z, x, y, z, x, y * 0.58, z, x, y, z, x, y, z * 0.58);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(edges, 3));
  const frame = new T.LineSegments(geo, new T.LineBasicMaterial({
    color, depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
  }));
  frame.renderOrder = 20;
  frame.visible = false;
  return frame;
}

/** The drawing, register, focus and ray all speak the camera's metre scale.
 * The only accelerated motion is the engine and its parallax, on one clock. */
export class DeckSpace {
  readonly rig = new PlanCamera({
    minZoom: 0.62, maxZoom: 7, tilt: 38, minTilt: 22, maxTilt: 86, yaw: 338, x: 4, z: 0,
    bounds: { minX: -136, maxX: 143, minZ: -90, maxZ: 90 },
  });
  readonly picked = bracket(0xffc460);
  readonly pointed = bracket(0x9de8f7);
  private readonly ray = new T.Raycaster();
  private readonly backdrop: ReturnType<typeof deepSky>;
  private readonly travel = new T.Vector2();
  private readonly scratch = new T.Box3();
  private skies: ReturnType<typeof neighbour>[] = [];
  private skyKey = '';
  private places: Place[] = [];
  private selected?: Place;
  private hover?: Place;

  constructor(private scene: T.Scene, readonly works: UpperWorks, paint: () => void) {
    this.backdrop = deepSky(scene, paint);
    const { sun } = lights(scene, true);
    sun.position.multiplyScalar(53);
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.047;
    sun.shadow.bias = -0.00015;
    Object.assign(sun.shadow.camera, { left: -152, right: 152, top: 152, bottom: -152, far: 640 });
    sun.shadow.camera.updateProjectionMatrix();
    scene.add(this.picked, this.pointed);
  }

  resize(w: number, h: number) {
    this.rig.resize(w, h, Math.min(w / 294, h / 171), 0, h * 0.02);
  }

  set(deck: Deck) {
    this.places = register(deck).filter(inPicture);
    this.selected = this.places.find((p) => p.id === this.selected?.id);
    this.hover = undefined;
    const key = JSON.stringify(deck.skies.map((b) => [b.id, b.x, b.y, b.size, b.bodyType, b.climate, b.owned,
      !!b.ownerId, b.starClass, b.starFuelType, b.artificial, b.flaring, b.annihilated]));
    if (key === this.skyKey) return;
    this.skyKey = key;
    this.skies.forEach((s) => disposeTree(s.root));
    const suns = deck.skies.filter((b) => b.bodyType === 'star');
    this.skies = deck.skies.map((b) => {
      const body = neighbour(b, suns);
      body.root.traverse((part) => { part.castShadow = false; });
      this.scene.add(body.root);
      return body;
    });
  }

  bounds(p: Place, target = new T.Box3()) {
    const b = p.box;
    const load = this.works.envelopes.get(p.id);
    // Air above a low craft belongs to the structures behind. The jaws of
    // an occupied lock are also selectable, even beside a short shuttle.
    if (load && p.kind !== 'lock') return target.copy(load);
    if (p.kind === 'worker') {
      const pos = this.works.walkers[p.i]!.person.root.position;
      target.min.set(pos.x - 0.62, b.y, pos.z - 0.62);
      target.max.set(pos.x + 0.62, b.y + b.h, pos.z + 0.62);
    } else {
      target.min.set(b.x - b.w / 2, b.y, b.z - b.d / 2);
      const roof = load ? Math.max(b.y + 3.15, load.max.y) : b.y + b.h;
      target.max.set(b.x + b.w / 2, roof, b.z + b.d / 2);
    }
    return target;
  }

  pick(x: number, y: number) {
    const { rig, ray } = this;
    ray.setFromCamera(new T.Vector2(2 * x / rig.width - 1, 1 - 2 * y / rig.height), rig.camera);
    let place: Place | undefined, nearest = Infinity;
    const at = new T.Vector3();
    for (const p of this.places) {
      if (!ray.ray.intersectBox(this.bounds(p, this.scratch), at)) continue;
      const distance = at.distanceToSquared(ray.ray.origin);
      if (distance < nearest) {
        nearest = distance;
        place = p;
      }
    }
    return place;
  }

  private aim(p: Entry) {
    return this.places.find((q) => q.id === p.id) ?? first(this.places, p.area);
  }

  show(p: Entry) { this.selected = this.aim(p); }
  point(p?: Place) { this.hover = p; }

  /** A ticket, spare or overflow entry points to its own station. */
  look(p: Entry) {
    const place = this.aim(p);
    const extent = this.works.envelopes.get(place.id) ?? this.bounds(place);
    const c = extent.getCenter(new T.Vector3());
    const size = extent.getSize(new T.Vector3());
    const { rig } = this;
    const scale = rig.scale / rig.view.zoom;
    const yaw = T.MathUtils.degToRad(rig.view.yaw), sx = Math.sin(yaw), cz = Math.cos(yaw);
    const width = Math.abs(cz) * size.x + Math.abs(sx) * size.z;
    const depth = Math.abs(sx) * size.x + Math.abs(cz) * size.z;
    // Keep the bearing. Raise the eye just enough to see past another roof.
    // On a support the centre may legitimately belong to the part it carries.
    const support = ['armor', 'probes', 'fittings'].includes(place.kind);
    let tilt = Math.max(rig.view.tilt, place.box.z < -17 ? 58 : 40);
    for (;;) {
      const t = T.MathUtils.degToRad(tilt), delta = c.y / Math.tan(t);
      const height = depth * Math.sin(t) + size.y * Math.cos(t);
      const zoom = Math.min(rig.maxZoom, 0.79 * rig.width / (scale * width), 0.73 * rig.height / (scale * height));
      rig.set({ x: c.x - sx * delta, z: c.z - cz * delta, zoom, tilt });
      if (support || tilt >= rig.maxTilt || this.pick(rig.width / 2, rig.height * 0.52)?.id === place.id) break;
      tilt = Math.min(rig.maxTilt, tilt + 8);
    }
    this.selected = place;
    this.hover = undefined;
  }

  private frame(target: T.LineSegments, p?: Place) {
    target.visible = !!p;
    if (!p) return;
    const bounds = this.works.envelopes.get(p.id) ?? this.bounds(p, this.scratch);
    bounds.getCenter(target.position);
    bounds.getSize(target.scale).multiplyScalar(0.5).addScalar(Math.max(0.26, 2 / this.rig.scale));
  }

  step(now: number, dt: number, still: boolean, ratio: number) {
    const { rig, works, travel } = this;
    const before = works.clock;
    const burn = works.tick(now, dt, still);
    const t = works.clock;
    const yaw = T.MathUtils.degToRad(rig.view.yaw);
    const path = (t - before) * (burn.thrust * 0.068 + burn.brake * 0.013 + 0.00026);
    travel.x -= Math.cos(yaw) * path;
    travel.y += Math.sin(yaw) * path;
    this.backdrop.tick(rig, t, ratio, travel);
    // The distant layer is always behind the vessel, even at full zoom.
    // These are bodies in sight. Their framing is not a map of bearings.
    this.skies.forEach((s, i) => {
      const unit = Math.min(rig.width, rig.height) / rig.scale;
      const side = i ? 1 : -1;
      const x = side * rig.width * 0.395 + Math.sin(yaw) * rig.width * 0.027;
      const y = rig.height * (i ? -0.32 : 0.319) - rig.height * Math.sin(t * 0.06 + i) * 0.013;
      s.root.position.set(x / rig.scale, y / rig.scale, -rig.camera.far * 0.83)
        .applyQuaternion(rig.camera.quaternion).add(rig.camera.position);
      const scale = (i ? 0.081 : 0.132) * unit / s.radius;
      s.root.scale.setScalar(scale);
      s.tick(rig.camera, t, rig.scale * scale);
    });
    this.frame(this.picked, this.selected);
    this.frame(this.pointed, this.hover === this.selected ? undefined : this.hover);
    return burn;
  }

  dispose() {
    this.backdrop.dispose();
    disposeTree(this.scene);
  }
}
