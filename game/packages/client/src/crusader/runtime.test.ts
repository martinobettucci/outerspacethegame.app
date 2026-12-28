/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import * as T from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setMotion } from '../access/motionSignal';
import type { AudioManager } from '../audio/audioManager';
import { combat, flagship, fullFleet, order } from '../testkit/crusader';
import { first, register } from './layout';
import { readDeck } from './manifest';
import { openPicture, type DeckPicture } from './runtime';

const render = vi.hoisted(() => vi.fn());
vi.mock('../scenes/three/renderer', () => ({ createRenderer: render }));
vi.mock('../scenes/three/decodedPicture', () => ({
  loadPicture: async () => new T.Texture(), closePicture: () => undefined,
}));

/** Use the actual scene, frame clock and post-processing passes. This sink
 * records calls to the renderer. It neither draws nor measures a device. */
function instrument() {
  const page = Object.assign(new EventTarget(), { hidden: false });
  const canvas = Object.assign(new EventTarget(), {
    tabIndex: -1, setAttribute: vi.fn(), remove: vi.fn(), style: {},
    dataset: {} as Record<string, string>, width: 0, height: 0,
  });
  const box = { width: 959, height: 604 };
  const host = { getBoundingClientRect: () => box, append: vi.fn() };
  const view = Object.assign(new EventTarget(), { devicePixelRatio: 2, matchMedia: () => ({ matches: false }) });
  let callback = () => {}, ratio = 1, frame = 0;
  const disconnect = vi.fn(), pending = new Map<number, FrameRequestCallback>();
  vi.stubGlobal('document', page);
  vi.stubGlobal('window', view);
  vi.stubGlobal('ResizeObserver', class {
    constructor(run: () => void) { callback = run; }
    observe() {}
    disconnect() { disconnect(); }
  });
  vi.stubGlobal('requestAnimationFrame', (tick: FrameRequestCallback) => { pending.set(++frame, tick); return frame; });
  vi.stubGlobal('cancelAnimationFrame', (n: number) => pending.delete(n));
  const counts = { calls: 0, triangles: 0 };
  const renderer = {
    domElement: canvas, extensions: { get() {} }, shadowMap: {}, capabilities: { maxSamples: 2 },
    getContext: () => ({ getExtension() {}, getParameter: () => 'software' }),
    setPixelRatio: (r: number) => { ratio = r; }, getPixelRatio: () => ratio,
    setSize(w: number, h: number) { canvas.width = w * ratio; canvas.height = h * ratio; },
    getRenderTarget() { return null; }, setRenderTarget() {},
    render: vi.fn(() => { counts.calls++; counts.triangles++; }),
    info: { autoReset: true, render: counts, reset() { counts.calls = counts.triangles = 0; } },
    dispose: vi.fn(), forceContextLoss: vi.fn(),
  };
  render.mockReturnValue(renderer);
  const listener = { field: vi.fn(), clear: vi.fn() }, action = { visible: vi.fn() };
  const events = { choose: vi.fn(), hover: vi.fn(), opened: vi.fn(), failed: vi.fn() };
  const deck = readDeck('Sillage', fullFleet(), [], combat())!;
  const entry = first(register(deck), 'bridge');
  const start = () => openPicture(host as unknown as HTMLElement, deck, entry,
    { listener, action } as unknown as AudioManager, events);
  const ready = async () => vi.waitFor(() => {
    expect(events.failed).not.toHaveBeenCalled();
    expect(pending.size).toBe(1);
  }, { interval: 10, timeout: 8000 });
  const run = (now: number) => {
    for (const [index, tick] of [...pending]) { pending.delete(index); tick(now); }
  };
  const hide = (hidden: boolean) => { page.hidden = hidden; page.dispatchEvent(new Event('visibilitychange')); };
  return { box, canvas, pending, renderer, host, listener, action, events, start, ready, run, hide, disconnect,
    resize: () => callback() };
}

let picture: DeckPicture | undefined;
beforeEach(() => {
  vi.spyOn(T.TextureLoader.prototype, 'load').mockImplementation(() => new T.Texture());
  vi.spyOn(T.TextureLoader.prototype, 'loadAsync').mockRejectedValue(new Error('no pictures'));
});
afterEach(() => {
  picture?.dispose();
  picture = undefined;
  setMotion('system');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('holds one picture, steers on demand, swaps the manifest and retires the listener and frame on loss', async () => {
  setMotion('reduce');
  const { canvas, pending, renderer, listener, action, events, start, ready, run, hide, disconnect } = instrument();
  picture = start();
  await ready();
  run(100);
  expect(events.opened).toHaveBeenCalledOnce();
  expect(canvas.dataset).toMatchObject({ grade: 'spare', phase: 'hover', still: true, calls: 5, frames: 1 });
  expect(listener.field).toHaveBeenCalledOnce();
  expect(action.visible).toHaveBeenLastCalledWith(expect.anything(), 'work');
  expect(pending.size).toBe(0);
  picture.key('e');
  run(200);
  expect(canvas.dataset.bearing).toBe(353);
  expect(pending.size).toBe(0);
  setMotion('full');
  run(300);
  expect(pending.size).toBe(1);
  hide(true);
  expect(listener.clear).toHaveBeenCalledOnce();
  expect(pending.size).toBe(0);
  const other = readDeck('Sillage', [flagship({ orders: [order('unit', 'starved')] })])!;
  picture.update(other, first(register(other), 'docks'));
  hide(false);
  await ready();
  run(45000);
  expect(canvas.dataset).toMatchObject({ bearing: 353, selected: 'port-0', still: false });
  expect(action.visible).toHaveBeenLastCalledWith(expect.anything(), null);
  canvas.dispatchEvent(new Event('webglcontextlost'));
  expect(events.failed).toHaveBeenCalledOnce();
  expect(pending.size).toBe(0);
  picture.dispose();
  picture.key('Home');
  hide(false);
  expect(disconnect).toHaveBeenCalledOnce();
  expect(renderer.dispose).toHaveBeenCalledOnce();
  expect(renderer.forceContextLoss).toHaveBeenCalledOnce();
  expect(canvas.remove).toHaveBeenCalledOnce();
  expect(pending.size).toBe(0);
});

it('keeps camera keys and picks made while a changed manifest is being assembled, in their order', async () => {
  setMotion('reduce');
  const { canvas, events, start, ready, run } = instrument();
  picture = start();
  await ready();
  run(100);
  const home = canvas.dataset.zoom;
  const other = readDeck('Sillage', [flagship({ orders: [order('unit', 'starved')] })])!;
  const bridge = first(register(other), 'bridge');
  picture.key('inspect');
  run(200);
  expect(canvas.dataset.zoom).not.toBe(home);
  picture.update(other, bridge);
  picture.key('Home');
  await ready();
  run(300);
  expect(canvas.dataset.zoom).toBe(home);
  picture.update(readDeck('Sillage', fullFleet(), [], combat())!, bridge);
  picture.key('Home');
  picture.key('inspect');
  await ready();
  run(400);
  expect(canvas.dataset.zoom).not.toBe(home);
  picture.update(other, bridge);
  canvas.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Enter' }));
  expect(events.choose).not.toHaveBeenCalled();
  await ready();
  expect(events.choose).toHaveBeenCalledOnce();
});

it('never declares an empty frame open before the first positive size', async () => {
  const { box, renderer, start, run, events, pending, resize, ready } = instrument();
  box.height = 0;
  picture = start();
  await ready();
  run(101);
  expect(events.opened).not.toHaveBeenCalled();
  expect(renderer.render).not.toHaveBeenCalled();
  expect(pending.size).toBe(0);
  box.height = 250;
  resize();
  run(202);
  expect(events.opened).toHaveBeenCalledOnce();
  expect(renderer.render).toHaveBeenCalledTimes(5);
});

it('can leave while the keel is being assembled without a late picture or an alarm', async () => {
  const { renderer, start, events, pending, hide } = instrument();
  picture = start();
  picture.dispose();
  await new Promise((done) => setTimeout(done, 20));
  hide(false);
  expect(pending.size).toBe(0);
  expect(renderer.dispose).toHaveBeenCalledOnce();
  expect(events.opened).not.toHaveBeenCalled();
  expect(events.failed).not.toHaveBeenCalled();
});

it('releases the context when the sky fails during setup', () => {
  const { renderer, start, events } = instrument();
  vi.mocked(T.TextureLoader.prototype.load).mockImplementationOnce(() => { throw Error('unavailable sky'); });
  expect(start).toThrow('unavailable sky');
  expect(renderer.dispose).toHaveBeenCalledOnce();
  expect(renderer.forceContextLoss).toHaveBeenCalledOnce();
  expect(events.opened).not.toHaveBeenCalled();
});
