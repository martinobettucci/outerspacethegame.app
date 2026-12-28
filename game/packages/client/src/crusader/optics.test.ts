/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import * as T from 'three';
import { ALL_GEAR_KEYS } from '@atg/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { whole } from '../scenes/three/sideview/pace';
import { combat, flagship, fullFleet, nearby } from '../testkit/crusader';
import { readDeck } from './manifest';
import { register, inPicture } from './layout';
import { UpperWorks } from './model';
import { DeckSpace } from './optics';

vi.mock('../scenes/three/decodedPicture', () => ({
  loadPicture: async () => new T.Texture(), closePicture: () => undefined,
}));

const fleet = fullFleet();
const chart = [nearby('Nerites', { climate: 'poison' }),
  nearby('Sol', { bodyType: 'star', x: 9, starClass: 'l', flaring: true }), nearby('Far', { x: 80000 })];
const deck = readDeck('Sillage', fleet, chart, combat())!;
const widths = [[1440, 900], [1152, 720], [863, 360], [844, 390]] as const;
let scene: T.Scene, works: UpperWorks, space: DeckSpace;
beforeEach(() => {
  vi.spyOn(T.TextureLoader.prototype, 'load').mockImplementation(() => new T.Texture());
  scene = new T.Scene();
  works = new UpperWorks();
  whole(works.build(deck));
  scene.add(works.root);
  space = new DeckSpace(scene, works, () => undefined);
  space.set(deck);
});
afterEach(() => {
  space?.dispose();
  works.dispose();
  vi.restoreAllMocks();
});

describe('Deck camera', () => {
  it.each(widths)('fits the whole vessel at %i by %i, and picks the same places after a turn', (w, h) => {
    space.resize(w, h);
    const rig = space.rig;
    space.step(3000, 0, false, 1);
    // The same screen point used with a finger on the played journey.
    expect(space.pick(w * 0.5, h * 0.52)?.area).toBe('quarters');
    const places = register(deck).filter(inPicture);
    for (const { box: b } of places) {
      const centre = rig.project(b.x, b.z, b.y + b.h / 2);
      expect(centre.x).toBeGreaterThan(0);
      expect(centre.x).toBeLessThan(w);
      expect(centre.y).toBeGreaterThan(0);
      expect(centre.y).toBeLessThan(h);
    }
    for (const yaw of [0, 72, 179, 311]) {
      rig.set({ tilt: 86, yaw, zoom: 2 });
      for (const p of places) {
        const pos = space.bounds(p).getCenter(new T.Vector3());
        // The middle emitter sits on top of the bow armour. Aim at the
        // exposed rim and check that the emitter wins at its own position.
        if (p.kind === 'armor') pos.z += 8;
        if (p.kind === 'fittings') pos.z += 10;
        rig.focus(pos.x, pos.z);
        const point = rig.project(pos.x, pos.z, pos.y);
        expect(space.pick(point.x, point.y)?.id, p.id + ' ' + yaw).toBe(p.id);
      }
    }
    rig.reset();
    expect(space.pick(1, 1)).toBeUndefined();
    space.look(places.find((p) => p.kind === 'worker')!);
    expect(rig.view.zoom).toBeGreaterThan(1);
    const last = { ...rig.view };
    space.set(deck);
    expect(rig.view).toEqual(last);
  });

  it('uses only known neighbours and stops the entire sky when movement is held', () => {
    space.resize(900, 600);
    const star = scene.getObjectByName('Sol')!;
    expect(scene.getObjectByName('Far')).toBeUndefined();
    const sky = scene.children.find((o): o is T.Points<T.BufferGeometry, T.ShaderMaterial> => o instanceof T.Points)!;
    const frame = () => [...sky.material.uniforms.shift!.value.toArray(), sky.material.uniforms.time!.value,
      ...star.position.toArray(), ...star.children[0]!.rotation.toArray()];
    space.step(5000, 0.1, false, 1);
    const before = frame();
    space.step(5100, 0.1, false, 1);
    expect(frame()).not.toEqual(before);
    space.step(5200, 0.1, true, 1);
    const hold = frame();
    space.step(5700, 0.1, true, 1);
    expect(frame()).toEqual(hold);
    space.set(readDeck('Sillage', fleet)!);
    expect(scene.getObjectByName('Sol')).toBeUndefined();
  });
});

/** Count submitted faces in the camera and directional shadow passes. Add
 * the veil and Picture's four full-screen passes. The played route also
 * takes actual GL counts, which depend on the driver and the viewport. */
function submissions(all = false) {
  scene.updateMatrixWorld(true);
  const clip = new T.Frustum().setFromProjectionMatrix(new T.Matrix4()
    .multiplyMatrices(space.rig.camera.projectionMatrix, space.rig.camera.matrixWorldInverse));
  let calls = 5, faces = 6;
  scene.traverseVisible((o) => {
    if (!(o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Line || o instanceof T.Sprite)) return;
    const sprite = o instanceof T.Sprite;
    if (!all && o.frustumCulled && !(sprite ? clip.intersectsSprite(o) : clip.intersectsObject(o))) return;
    const finishes = Array.isArray(o.material) ? o.material : [o.material];
    const both = finishes.some((m) => m.side === T.DoubleSide && m.transparent && !m.forceSinglePass);
    const times = 1 + Number(both) + Number(o.castShadow);
    const copies = o instanceof T.InstancedMesh ? o.count : 1;
    calls += times * (Array.isArray(o.material) ? o.geometry.groups.length : 1);
    if (sprite) faces += 2;
    else if (o instanceof T.Mesh)
      faces += times * copies * (o.geometry.index?.count ?? o.geometry.attributes.position!.count) / 3;
  });
  return { calls, faces };
}

it.each(widths)('holds the colony budget at %i by %i with every berth taken', (w, h) => {
  space.resize(w, h);
  space.show(register(deck)[0]!);
  const sample: number[] = [];
  for (let i = 0; i < 145; i++) {
    const start = performance.now();
    space.step(3000 + i * 30, 0.03, false, 1);
    scene.updateMatrixWorld(true);
    if (i >= 25) sample.push(performance.now() - start);
  }
  const { calls, faces } = submissions();
  const average = sample.reduce((a, b) => a + b, 0) / sample.length;
  const p95 = sample.sort((a, b) => a - b)[Math.floor(sample.length * 0.95)]!;
  console.info({ w, h, calls, faces, average, p95 });
  expect(calls).toBeLessThanOrEqual(330);
  expect(faces).toBeLessThanOrEqual(740972);
  expect(p95).toBeLessThan(22.8);
});

it('caps fine details in the shadow pass even with the most elaborate fittings and artificial worlds', () => {
  const full = fullFleet();
  const carrier = full[0]!;
  carrier.accessories = [
    'hydroponic_run_enhanced', 'cryo_larder_enhanced', 'ore_hopper_enhanced', 'gyro_stabilizers_enhanced',
    'salvage_grapnel_enhanced', 'hull_patch_kit_enhanced', 'ballast_shielding_enhanced',
    'advanced_refueling_system', 'cell_decompressor_enhanced', 'bilge_purifier_enhanced',
  ];
  carrier.crusader!.vehicles = [{ key: 'tank_combined', level: 3, count: 6 }];
  carrier.crusader!.items = Object.fromEntries(ALL_GEAR_KEYS.map((key) => [key, 1]));
  for (const guest of full.slice(1)) if (guest.followShipId) {
    guest.accessories = carrier.accessories;
    guest.upgrades = carrier.upgrades;
  }
  // Deliberately combine all the extra costs without relying on what a
  // captain could fit or on a far object being culled by the frustum.
  carrier.status = 'transit';
  carrier.mission = { departedAt: new Date(500).toISOString(),
    arrivesAt: new Date(46000).toISOString() } as NonNullable<typeof carrier.mission>;
  const live = combat();
  const station = live.ships[0]!.station!;
  station.guns = true;
  station.sensors = true;
  station.fired = 7;
  const worst = readDeck(carrier.id, full,
    ['One', 'Two'].map((id) => nearby(id, { artificial: true, owned: true })), live)!;
  works.reconcile(worst);
  space.set(worst);
  space.resize(844, 390);
  space.show(register(worst)[0]!);
  space.point(register(worst).filter(inPicture)[1]!);
  expect(space.step(7000, 0.05, false, 1).thrust).toBeGreaterThan(0);
  expect(works.root.getObjectByName('flash-0')!.visible).toBe(true);
  const { calls, faces } = submissions(true);
  console.info({ calls, faces });
  expect(calls).toBeLessThanOrEqual(330);
  expect(faces).toBeLessThanOrEqual(740972);
});

it('keeps the air above an empty lock free for picks and puts the frame on the actual load', () => {
  const keys = register(deck).filter(inPicture);
  const empty = keys.find((p) => p.kind === 'lock' && !deck.locks[p.i]!.draw)!;
  // A full register can include an occupied lock beyond the drawing limit.
  expect(space.bounds(empty).max.y - empty.box.y).toBeCloseTo(3.15);
  const clear = readDeck('Sillage', [flagship()])!;
  works.reconcile(clear);
  space.set(clear);
  const vacant = register(clear).filter(inPicture).find((p) => p.kind === 'lock')!;
  expect(space.bounds(vacant).max.y - vacant.box.y).toBeCloseTo(1.32);
  works.reconcile(deck);
  space.set(deck);
  for (const p of keys) {
    const load = works.envelopes.get(p.id);
    if (!load || p.kind === 'lock') continue;
    expect(space.bounds(p).equals(load), p.id).toBe(true);
  }
});

it.each([[987, 584], [724, 242], [340, 194], [300, 130]] as const)('frames every object clear of nearer roofs inside a %i by %i eyepiece', (w, h) => {
  space.resize(w, h);
  const { rig } = space;
  const failures: string[] = [];
  for (const p of register(deck).filter(inPicture)) {
    if (p.kind === 'fittings' || p.kind === 'armor' || p.kind === 'probes') continue;
    for (const yaw of [0, 72, 179, 311, 338]) {
      rig.set({ tilt: 23, yaw, zoom: 1 });
      space.look(p);
      const b = works.envelopes.get(p.id) ?? space.bounds(p);
      const pos = b.getCenter(new T.Vector3()), projected = rig.project(pos.x, pos.z, pos.y);
      const picked = space.pick(projected.x, projected.y);
      if (picked?.id !== p.id) failures.push(p.id + ' behind ' + picked?.id + ' at ' + yaw);
      if (Math.abs(projected.x - w / 2) > 1 || Math.abs(projected.y - h * 0.52) > 1)
        failures.push(p.id + ' off centre at ' + yaw);
      for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) for (const y of [b.min.y, b.max.y]) {
        const point = rig.project(x, z, y);
        if (point.x < 0 || point.x > w || point.y < 0 || point.y > h)
          failures.push(p.id + ' cropped at ' + yaw);
      }
    }
  }
  expect(failures).toEqual([]);
});

it('selects a case above the steel of a full store and withdraws it on delivery, even with motion held', () => {
  const carrier = flagship({ items: Object.fromEntries(ALL_GEAR_KEYS.slice(0, 20).map((key) => [key, 7])) });
  const next = () => readDeck(carrier.id, [carrier])!;
  const cases = next();
  works.reconcile(cases);
  space.set(cases);
  space.resize(724, 242);
  const items = register(cases).filter(inPicture).filter((p) => p.kind === 'item');
  expect(items.length).toBe(15);
  for (const p of items) {
    space.rig.reset();
    space.look(p);
    space.step(2200, 0, true, 1);
    expect(space.pick(362, 242 * 0.52)?.id).toBe(p.id);
  }
  const last = items.at(-1)!;
  const roof = space.rig.project(last.box.x, last.box.z, last.box.y);
  const old = works.root.getObjectByName('signals')!;
  carrier.crusader!.items = {};
  const cleared = next();
  works.reconcile(cleared);
  space.set(cleared);
  space.step(2300, 0.1, true, 1);
  expect(works.root.getObjectByName('signals')).not.toBe(old);
  expect(space.pick(roof.x, roof.y)?.kind).toBe('warehouse');
});
