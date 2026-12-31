/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.223 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.223 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** The real stage, with a card and a room builder that only take notes: what each picture holds
 * while a room changes, what is freed, and what is heard. */
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomPlan } from '../../../interior/roomPlan';
import type { Chorus } from './chorus';
import type { Matter } from './matter';
import { openStage, type Builder, type RoomStage, type StageEvents } from './stage';

interface Build { n: number; plan: RoomPlan; marks: T.Texture; own: T.MeshBasicMaterial; freed: string[]; matter: Matter }
const card = vi.hoisted(() => ({
  builds: [] as unknown[],
  /** The rooms that each picture held, and the lamp that all rooms share. */
  pictures: [] as string[][],
  /** Held back until the test lets the pictures of a room arrive. */
  gate: Promise.resolve() as Promise<void>,
  fail: false,
}));
const builds = card.builds as Build[];

const roomsIn = (scene: T.Object3D) => {
  const seen: string[] = [];
  scene.traverseVisible((o) => { if (o.name.startsWith('room-')) seen.push(o.name); });
  return seen;
};
vi.mock('../renderer', () => ({
  createRenderer: () => {
    const listeners: string[] = [];
    const domElement = {
      listeners, removed: false, style: {} as Record<string, string>, dataset: {} as Record<string, string>, tabIndex: -1,
      addEventListener: (type: string) => { listeners.push(type); }, remove() { domElement.removed = true; },
    };
    const gl = { fenceSync: () => ({}), clientWaitSync: () => 1, deleteSync: () => undefined, SYNC_GPU_COMMANDS_COMPLETE: 0, SYNC_FLUSH_COMMANDS_BIT: 0, TIMEOUT_EXPIRED: 0 };
    return {
      domElement, shadowMap: {} as Record<string, unknown>, coordinateSystem: 2000,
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
    draw(scene: T.Scene) { card.pictures.push(roomsIn(scene)); }
  },
}));
vi.mock('three', async (real) => ({
  ...(await real<typeof import('three')>()),
  PMREMGenerator: class { fromCubemap() { return { texture: {}, dispose: () => undefined }; } dispose() {} },
  WebGLCubeRenderTarget: class { texture = {}; fromEquirectangularTexture() { return this; } dispose() {} },
}));
vi.mock('../surfaces', async (real) => ({
  ...(await real<typeof import('../surfaces')>()),
  SurfaceLibrary: class { get ready() { return card.gate; } finish() {} dispose() {} },
}));
vi.mock('../decodedPicture', async () => {
  const { Texture } = await vi.importActual<typeof import('three')>('three');
  return { loadPicture: async () => new Texture(), readyForCard: async (t: unknown) => t, closePicture: () => undefined };
});
vi.mock('./rooms', async () => {
  const T = await vi.importActual<typeof import('three')>('three');
  const build: Builder = function* (stage, plan, root) {
    const freed: string[] = [], marks = new T.DataTexture(new Uint8Array(4), 1, 1);
    const own = new T.MeshBasicMaterial({ map: new T.DataTexture(new Uint8Array(4), 1, 1) });
    const n = card.builds.push({ n: card.builds.length + 1, plan, marks, own, freed, matter: stage.matter } satisfies Build);
    // As in every room: the first step hangs the lamps, then the walls are said to be there.
    yield;
    const mesh = (name: string, material: T.Material) => {
      const geometry = new T.BoxGeometry();
      geometry.addEventListener('dispose', () => freed.push(name));
      const out = new T.Mesh(geometry, material);
      out.name = name;
      root.add(out);
    };
    mesh('room-' + n, own);
    mesh('lamp', stage.matter.of('lamp'));
    mesh('floor', stage.matter.of('floor', { map: marks, box: [0, 0, 1, 1] }));
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: new T.DataTexture(new Uint8Array(4), 1, 1) }));
    sprite.material.addEventListener('dispose', () => freed.push('sprite'));
    sprite.material.map!.addEventListener('dispose', () => freed.push('sprite picture'));
    root.add(sprite);
    own.map!.addEventListener('dispose', () => freed.push('picture'));
    yield 'walls';
    if (card.fail && n > 1) throw new Error('no such part');
    yield;
    const heard: Chorus['voices'] = [{ id: 'room-' + n, clip: 'slide', at: [0, 0, 0], power: 1 }];
    return {
      marks: new Map([['shift', { boxes: [new T.Box3(new T.Vector3(1, 1, -2), new T.Vector3(2, 2, -1))], pins: [new T.Vector3(n, 1, -1)] }]]),
      shafts: [], pools: [], glows: [], openings: [], heard: { voices: heard, strikes: [] }, tick: () => undefined,
    };
  };
  const place = (level: number) => ({ room: { length: 20 * level, height: 6, depth: 10 }, start: 8 });
  // A site is lower while its ground is dug.
  const site = (stage: string) => ({ room: { length: 50, height: stage === 'grounds' ? 9 : 20, depth: 24, under: 3 }, start: 30 });
  const mood = { key: 2, keyColor: 0xffffff, rim: 1, fill: 1, haze: 0, dust: 0, exposure: 1, low: 0, high: 0 };
  return { roomOf: (p: RoomPlan) => ({ place: p.site ? site(p.site.stage) : place(p.level), build, mood }) };
});

const plan = (patch: Partial<Record<string, unknown>> = {}) => ({
  id: 'a', key: 'depot', level: 1, active: true, crew: 8, folk: [8, 0, 0], climate: 'temperate',
  objects: [{ id: 'shift', kind: 'desk', desk: 'shift' }], notes: [], ...patch,
}) as unknown as RoomPlan;
const nobody = () => plan({ active: false, crew: 0 });

let frames: FrameRequestCallback[] = [], clock = 0;
let heard: string[][] = [], steps: number[] = [], appended: unknown[] = [], lost: unknown[] = [], stage: RoomStage | null = null;
/** Lets the page take its turns, then draws one picture. */
const turns = async (n = 1) => { for (let i = 0; i < n; i++) await new Promise((go) => setTimeout(go, 2)); };
const paint = () => { clock += 100; const due = frames; frames = []; due.forEach((f) => f(clock)); };
const until = async (done: () => boolean) => { for (let i = 0; i < 400 && !done(); i++) { await turns(); paint(); } expect(done()).toBe(true); };
const shown = () => card.pictures.at(-1);
const alive = () => builds.filter((b) => !b.freed.includes('room-' + b.n)).map((b) => 'room-' + b.n);
const lamp = () => (builds[0]!.matter.of('lamp') as T.MeshBasicMaterial).color.getHex();
const ink = () => (builds[0]!.matter as unknown as { ink: { marks: { value: T.Texture } } }).ink.marks.value;
const hold = () => { let open!: () => void; card.gate = new Promise((go) => { open = go; }); return open; };

async function opened(first = plan()) {
  const mount = { clientWidth: 1200, clientHeight: 700, append: (c: unknown) => { appended.push(c); } } as unknown as HTMLElement;
  const events: StageEvents = {
    select: () => undefined, hover: () => undefined, view: () => undefined, corner: () => 0,
    hear: (h, _shot, _room, dt) => { heard.push(h.voices.map((v) => v.id)); steps.push(dt); }, lost: (cause) => { lost.push(cause); },
  };
  stage = openStage(mount, first, events, 'full');
  await stage.ready;
  paint();
  return stage;
}

beforeEach(() => {
  card.builds.length = 0; card.pictures.length = 0; card.gate = Promise.resolve(); card.fail = false;
  frames = []; heard = []; steps = []; appended = []; lost = []; stage = null; clock = 0;
  vi.stubGlobal('window', { devicePixelRatio: 1 });
  vi.stubGlobal('document', { hidden: false });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => { frames.push(f); return frames.length; });
  vi.stubGlobal('cancelAnimationFrame', () => { frames = []; });
});
afterEach(() => { stage?.dispose(); vi.unstubAllGlobals(); });

describe('a room that changes', () => {
  it('is opened once for a visit: its view does not close it for a change of the building', () => {
    const view = readFileSync(new URL('../../../interior/InteriorView.tsx', import.meta.url), 'utf8');
    expect(view.match(/openStage\(/g)).toHaveLength(1);
    expect(view).toContain('}, [cycle, building.id]);');
    expect(view).not.toMatch(/\[cycle, building\.id, plan/);
  });

  it.each([
    ['its crew leaves', nobody()],
    ['its level rises', plan({ level: 2 })],
    ['its state moves', plan({ objects: [{ id: 'shift', kind: 'desk', desk: 'shift' }, { id: 'level', kind: 'desk', desk: 'level' }] })],
  ])('keeps the former picture until the new room is ready, then changes in one: %s', async (_, next) => {
    const live = await opened();
    expect(shown()).toEqual(['room-1']);
    const open = hold(), from = card.pictures.length;
    live.reconcile(next);
    for (let i = 0; i < 10; i++) { await turns(); live.fit(); paint(); }
    expect(card.pictures.slice(from).every((p) => p.join() === 'room-1')).toBe(true);
    expect(card.pictures.length).toBeGreaterThan(from);
    expect(alive()).toEqual(['room-1', 'room-2']);
    open();
    await until(() => shown()?.join() === 'room-2');
    // No picture ever held none or both.
    expect(card.pictures.every((p) => p.length === 1)).toBe(true);
    expect(alive()).toEqual(['room-2']);
    expect(builds[0]!.freed).toEqual(expect.arrayContaining(['lamp', 'floor', 'picture', 'sprite', 'sprite picture']));
    expect(lost).toEqual([]);
  });

  it('follows a site from stage to stage, then into the finished room, with no black picture between', async () => {
    const site = (stage: string, share: number) => plan({ objects: [], site: { stage, share, stop: null, goods: [], recipe: null, outside: { daylight: 1, fall: null } } });
    const live = await opened(site('grounds', 0.5));
    // Progress inside a stage builds nothing again.
    live.reconcile(site('grounds', 0.9));
    await turns(3); paint();
    expect(builds).toHaveLength(1);
    live.key('ArrowLeft'); paint();
    const x = live.view.x;
    live.reconcile(site('structure', 0));
    await until(() => shown()?.join() === 'room-2');
    expect(live.view.room.height).toBe(20);
    expect(live.view.x).toBeCloseTo(x, 5);
    live.reconcile(plan({ crew: 0, active: false }));
    await until(() => shown()?.join() === 'room-3');
    // Another place: the visit starts again at its first view.
    expect(live.view.room.length).toBe(20);
    expect(live.view.x).toBe(8);
    expect(card.pictures.every((p) => p.length === 1)).toBe(true);
    expect(alive()).toEqual(['room-3']);
    expect(lost).toEqual([]);
  });

  it('keeps its canvas, its listeners, its camera and its mark, and is heard once', async () => {
    const live = await opened();
    const canvas = live.renderer.domElement as unknown as { listeners: string[]; removed: boolean };
    const listeners = canvas.listeners.length;
    live.aim('shift');
    live.key('ArrowRight');
    paint();
    const x = live.view.x, zoom = live.view.zoom / live.view.first;
    expect(x).not.toBe(8);
    const from = heard.length;
    live.reconcile(plan({ level: 2 }));
    await until(() => shown()?.join() === 'room-2');
    paint(); paint();
    expect(appended).toEqual([canvas]);
    expect(canvas.removed).toBe(false);
    expect(canvas.listeners.length).toBe(listeners);
    expect(live.view.x).toBeCloseTo(x, 5);
    expect(live.view.zoom / live.view.first).toBeCloseTo(zoom, 5);
    expect(live.view.room.length).toBe(40);
    expect(live.room.length).toBe(40);
    const bracket = live.scene.children.find((o) => o instanceof T.LineSegments) as T.LineSegments;
    expect(bracket.visible).toBe(true);
    // One room is heard at a time, the former one and then the new one.
    expect(heard.slice(from).every((h) => h.length === 1)).toBe(true);
    const order = heard.slice(from).map((h) => h[0]);
    expect(order.at(-1)).toBe('room-2');
    expect(order.slice(order.indexOf('room-2'))).not.toContain('room-1');
  });

  it('tells its microphone once that nothing moves any more when nobody is left', async () => {
    const live = await opened();
    live.reconcile(nobody());
    await until(() => shown()?.join() === 'room-2');
    // The camera glides, then the picture stands still.
    live.key('ArrowRight');
    for (let i = 0; i < 80; i++) paint();
    expect(steps.some((dt) => dt > 0)).toBe(true);
    expect(steps.at(-1)).toBe(0);
    const count = steps.length;
    for (let i = 0; i < 5; i++) paint();
    expect(steps).toHaveLength(count);
  });

  it('holds two rooms at most, however many changes arrive, and ends on the last one', async () => {
    const live = await opened();
    const open = hold();
    live.reconcile(nobody());
    await turns(4);
    for (const crew of [3, 4, 5]) {
      live.reconcile(plan({ crew }));
      await turns(4);
      expect(alive().length).toBeLessThanOrEqual(2);
    }
    let most = 0;
    open();
    await until(() => { most = Math.max(most, alive().length); return builds.at(-1)!.plan.crew === 5 && shown()?.join() === 'room-' + builds.length; });
    expect(most).toBeLessThanOrEqual(2);
    expect(alive()).toEqual(['room-' + builds.length]);
  });

  it('builds nothing more when the reading comes back to the room on screen', async () => {
    const live = await opened();
    const open = hold();
    live.reconcile(nobody());
    await turns(4);
    live.reconcile(plan());
    expect(alive()).toEqual(['room-1']);
    open();
    await turns(10);
    paint();
    expect(shown()).toEqual(['room-1']);
    expect(builds).toHaveLength(2);
  });

  it('leaves nothing behind when the visitor closes during the change', async () => {
    const live = await opened();
    const open = hold();
    live.reconcile(nobody());
    await turns(4);
    expect(alive()).toHaveLength(2);
    live.dispose();
    stage = null;
    const drawn = card.pictures.length;
    open();
    await turns(10);
    paint();
    expect(alive()).toEqual([]);
    expect(builds[1]!.freed).toEqual(expect.arrayContaining(['room-2', 'lamp', 'floor', 'picture', 'sprite', 'sprite picture']));
    expect(card.pictures).toHaveLength(drawn);
    expect(frames).toEqual([]);
    expect(lost).toEqual([]);
  });

  it('does not paint the floor or dim the lamps of the former picture, and gives the lamps back', async () => {
    const live = await opened();
    const lit = lamp(), marks = ink();
    expect(marks).toBe(builds[0]!.marks);
    const open = hold();
    live.reconcile(nobody());
    await turns(10);
    paint();
    expect([ink(), lamp()]).toEqual([marks, lit]);
    open();
    await until(() => shown()?.join() === 'room-2');
    expect(ink()).toBe(builds[1]!.marks);
    const dark = lamp();
    expect(dark).toBeLessThan(lit);
    live.reconcile(plan());
    await until(() => shown()?.join() === 'room-3');
    expect(lamp()).toBe(lit);
    // And dark again, the same dark.
    live.reconcile(nobody());
    await until(() => shown()?.join() === 'room-4');
    expect(lamp()).toBe(dark);
  });

  it('takes in a change that arrived while it opened', async () => {
    const open = hold();
    const mount = { clientWidth: 1200, clientHeight: 700, append: () => undefined } as unknown as HTMLElement;
    stage = openStage(mount, plan(), { select: () => undefined, hover: () => undefined, view: () => undefined, corner: () => 0, lost: () => undefined }, 'full');
    await turns(4);
    stage.reconcile(nobody());
    open();
    await stage.ready;
    await until(() => shown()?.join() === 'room-2');
    expect(alive()).toEqual(['room-2']);
  });

  it('says that the picture failed when the new room cannot be built', async () => {
    const live = await opened();
    card.fail = true;
    live.reconcile(nobody());
    await until(() => lost.length > 0);
    expect((lost[0] as Error).message).toBe('no such part');
    live.dispose();
    stage = null;
    expect(alive()).toEqual([]);
  });
});
