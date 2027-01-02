/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.223 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.223 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** Every room of the list, with its own builder, through the real stage: its crew leaves, comes
 * back and its level rises. The card only takes notes, so no picture is judged here. */
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { motionPreference, setMotion } from '../../../access/motionSignal';
import type { RoomKey, RoomPlan } from '../../../interior/roomPlan';
import { rooms } from './rooms';
import {
  sampleClinic, sampleExtractor, sampleFarm, sampleFuelcell, sampleHomes, sampleLab, sampleMarket, sampleMine, sampleObs, sampleProbe, sampleYard, sampleFoundry,
  sampleRefinery, sampleResearch, sampleRoom, sampleSmelter, sampleTelescope, sampleWater, sampleWorkshop,
} from './sampleRoom';
import { sampleSolar, solarCondition, solarRepair } from './sampleSolar';
import { openStage, type RoomStage } from './stage';

const card = vi.hoisted(() => ({ pictures: [] as unknown[][] }));
vi.mock('../renderer', () => ({
  createRenderer: () => {
    const domElement = { style: {}, dataset: {}, tabIndex: -1, addEventListener: () => undefined, remove: () => undefined };
    const gl = { fenceSync: () => ({}), clientWaitSync: () => 1, deleteSync: () => undefined, TIMEOUT_EXPIRED: 0 };
    return {
      domElement, shadowMap: {}, coordinateSystem: 2000,
      info: { autoReset: true, reset: () => undefined, render: { calls: 0, triangles: 0 }, programs: [] },
      setClearColor: () => undefined, setPixelRatio: () => undefined, setSize: () => undefined, getContext: () => gl,
      compile: () => undefined, render: () => undefined, setRenderTarget: () => undefined, initTexture: () => undefined,
      dispose: () => undefined, forceContextLoss: () => undefined,
    };
  },
}));
vi.mock('./lens', async (real) => ({
  ...(await real<typeof import('./lens')>()),
  Lens: class {
    set() {} lights() {} prepare() {} tune() {} dispose() {}
    draw(scene: T.Scene) { card.pictures.push(scene.children.filter((o) => o.type === 'Group')); }
  },
}));
vi.mock('three', async (real) => ({
  ...(await real<typeof import('three')>()),
  PMREMGenerator: class { fromCubemap() { return { texture: {}, dispose: () => undefined }; } dispose() {} },
  WebGLCubeRenderTarget: class { texture = {}; fromEquirectangularTexture() { return this; } dispose() {} },
}));
vi.mock('../surfaces', async (real) => ({
  ...(await real<typeof import('../surfaces')>()),
  SurfaceLibrary: class { get ready() { return Promise.resolve(); } finish() {} dispose() {} },
}));
vi.mock('../decodedPicture', async () => {
  const { Texture } = await vi.importActual<typeof import('three')>('three');
  return { loadPicture: async () => new Texture(), readyForCard: async (t: unknown) => t, closePicture: () => undefined };
});

beforeAll(() => {
  vi.spyOn(T.TextureLoader.prototype, 'loadAsync').mockImplementation(() => new Promise(() => undefined));
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { hidden: false, createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
  vi.stubGlobal('window', { devicePixelRatio: 1 });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** One plan of each room, a working building with its crew or with nobody. */
const crewed = (active: boolean) => ({ workforce: active ? 100 : 0 });
const nobody = (active: boolean) => (active ? {} : { patch: { workforce: 0 } });
const plans: Record<RoomKey, (level: number, served: boolean) => RoomPlan> = {
  spaceport: (level, served) => sampleRoom('spaceport', level, 0.5, crewed(served)),
  warehouse: (level, served) => sampleRoom('warehouse', level, 0.5, crewed(served)),
  depot: (level, served) => sampleRoom('depot', level, 0.5, crewed(served)),
  waterworks: (level, served) => sampleWater(level, 1, crewed(served)),
  residential: (level, served) => sampleHomes(level, 'evening', crewed(served)),
  mine: (level, served) => sampleMine(level, 1, crewed(served)),
  farm: (level, served) => sampleFarm(level, 1, crewed(served)),
  refinery: (level, served) => sampleRefinery(level, 1, crewed(served)),
  smelter: (level, served) => sampleSmelter(level, 1, crewed(served)),
  crystal_extractor: (level, served) => sampleExtractor(level, 1, crewed(served)),
  fuelcell_plant: (level, served) => sampleFuelcell(level, 1, crewed(served)),
  workshop: (level, served) => sampleWorkshop(level, 1, crewed(served)),
  clinic: (level, served) => sampleClinic(level, 1, crewed(served)),
  market: (level, served) => sampleMarket(level, [{ give: 'food_2', get: 'crystal_hot', dailyT: 60 }], nobody(served)),
  lab: (level, served) => sampleLab(level, 1, crewed(served)),
  // A guard, unlike a change of power, requires a new shell in the stage.
  solar_field: (level, served) => sampleSolar(level, served ? {} : {
    stop: 'stopped', patch: { condition: solarCondition(level, 'abandoned') },
  }),
  telescope: (level, served) => sampleTelescope(level, nobody(served)),
  probe_pad: (level, served) => sampleProbe(level, nobody(served)),
  weapon_foundry: (level, served) => sampleFoundry(level, crewed(served)),
  shipyard: (level, served) => sampleYard(level, nobody(served)),
  obs_station: (level, served) => sampleObs(level, nobody(served)),
  research_center: (level, served) => sampleResearch(level, nobody(served)),
};

const turn = () => new Promise<void>((go) => setTimeout(go, 2));
/** The shapes that belong to one reading: a body keeps the shape of its wardrobe, a halo the one of three. */
const shapesOf = (root: T.Object3D) => {
  const out = new Set<T.BufferGeometry>();
  root.traverse((o) => { if (o instanceof T.Mesh && !(o instanceof T.SkinnedMesh)) out.add(o.geometry); });
  return [...out];
};

it('has a plan for each room of the list', () => expect(Object.keys(plans).sort()).toEqual(Object.keys(rooms).sort()));

describe.each(Object.keys(rooms) as RoomKey[])('the %s', (key) => {
  it('changes its crew and its level in the same stage, one room in each picture, and frees the former one', async () => {
    card.pictures.length = 0;
    const lost: unknown[] = [], freed = new Set<T.BufferGeometry>(), built: T.BufferGeometry[] = [];
    let appended = 0;
    const mount = { clientWidth: 1200, clientHeight: 700, append: () => { appended++; } } as unknown as HTMLElement;
    const first = plans[key](1, true);
    const stage: RoomStage = openStage(mount, first, { select: () => undefined, hover: () => undefined, view: () => undefined, corner: () => 0, lost: (cause) => { lost.push(cause); } }, 'full');
    await stage.ready;
    const room = () => stage.scene.children.find((o) => o.type === 'Group')!;
    const keep = () => shapesOf(room()).forEach((g) => { built.push(g); g.addEventListener('dispose', () => freed.add(g)); });
    keep();
    for (const next of [plans[key](1, false), plans[key](1, true), plans[key](2, true)]) {
      const before = room(), former = shapesOf(before);
      stage.reconcile(next);
      // Nothing changes in the picture until the next room is there.
      expect(room()).toBe(before);
      while (room() === before && !lost.length) await turn();
      expect(lost).toEqual([]);
      keep();
      const now = new Set(shapesOf(room()));
      expect(former.filter((g) => !now.has(g) && !freed.has(g)).length, 'shapes of the former room left behind').toBe(0);
    }
    expect(stage.room).toEqual(rooms[key].place(2).room);
    expect(card.pictures.every((p) => p.length === 1)).toBe(true);
    expect(appended).toBe(1);
    stage.dispose();
    expect(built.filter((g) => !freed.has(g))).toHaveLength(0);
  }, 120_000);
});

it('can read a new order, a stop and a delivery without moving the foundry or replacing its canvas', async () => {
  const prior = motionPreference();
  setMotion('reduce');
  card.pictures.length = 0;
  let canvases = 0;
  const lost: unknown[] = [], sound: number[] = [];
  const mount = { clientWidth: 601, clientHeight: 330, append: () => { canvases++; } } as unknown as HTMLElement;
  const stage = openStage(mount, sampleFoundry(2, { item: null }), {
    select: () => undefined, hover: () => undefined, view: () => undefined, corner: () => 0,
    lost: cause => { lost.push(cause); },
    hear: ({ voices, strikes }) => sound.push(voices.length + strikes.length),
  }, 'full');
  try {
    await stage.ready;
    const named = (name: string) => stage.scene.getObjectByName(name);
    const change = async (plan: RoomPlan) => {
      const was = named('Casting hall');
      stage.reconcile(plan);
      while (named('Casting hall') === was && !lost.length) await turn();
      expect(lost).toEqual([]);
    };
    expect(named('Gun')).toBeUndefined();
    await change(sampleFoundry(2));
    expect(named('Gun')).toBeDefined();
    stage.key('Home');
    const gun = stage.view.x, hoist = named('Hoist')!;
    expect(named('Pour')!.visible).toBe(true);
    stage.reconcile(sampleFoundry(2, { status: 'suspended' }));
    expect(named('Hoist')).toBe(hoist);
    expect(named('Pour')!.visible).toBe(false);
    await change(sampleFoundry(2, { item: 'salvo_router' }));
    expect(named('Gun')).toBeUndefined();
    expect(named('Routing board')).toBeDefined();
    stage.key('Home');
    expect(stage.view.x).toBeGreaterThan(gun);
    await change(sampleFoundry(2, { item: 'salvo_router', done: 1 }));
    expect(named('Routing board')).toBeUndefined();
    expect(named('Hearth')!.visible).toBe(false);
    expect(canvases).toBe(1);
    expect(card.pictures.every(p => p.length === 1)).toBe(true);
    expect(sound.length).toBeGreaterThanOrEqual(4);
    expect(sound.some(Boolean)).toBe(false);
  } finally { stage.dispose(); setMotion(prior); }
}, 120_000);

it('shows the right lamps on the first frame of a changed solar field, even when no wind calls for a second frame', async () => {
  const mount = { clientWidth: 1200, clientHeight: 700, append: () => {} } as unknown as HTMLElement;
  const running = sampleSolar(1, { wind: 0 });
  const errors: unknown[] = [];
  const stage = openStage(mount, running, {
    select: () => {}, hover: () => {}, view: () => {}, corner: () => 0, lost: e => { errors.push(e); },
  }, 'full');
  try {
    await stage.ready;
    stage.hold(true);
    const lamps = () => stage.scene.children.some(o =>
      (o instanceof T.PointLight || o instanceof T.SpotLight) && o.visible && o.intensity > 0);
    const current = () => stage.scene.getObjectByName('Current')!;
    for (const next of [sampleSolar(1, { stop: 'paused', wind: 0 }), running]) {
      const strip = current();
      stage.reconcile(next); stage.step(0);
      expect(current()).toBe(strip);
      expect(current().visible).toBe(next === running);
      expect(lamps()).toBe(next === running);
    }
    for (const next of [sampleSolar(1, { ...solarRepair(1), wind: 0 }), running, plans.solar_field(1, false)]) {
      const strip = current();
      stage.reconcile(next);
      while (current() === strip && !errors.length) await turn();
      expect(errors).toEqual([]);
      expect(current().visible).toBe(next === running);
      expect(lamps()).toBe(next === running);
    }
  } finally { stage.dispose(); }
}, 30_000);
