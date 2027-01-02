/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aimMix } from '../../../audio/aimMix';
import { ListeningDesk, type Emission } from '../../../audio/listeningDesk';
import type { Heard, Strike, Voice } from './chorus';
import type { Struck } from '../../../audio/roomRack';
import { hear, roomMicrophone, ROOM_ZOOM } from './microphone';
import { SideView } from './view';

const room = { length: 60, height: 11, depth: 12 };
const view = (x = 30, zoom = 1) => { const v = new SideView(room, x); v.resize(1440, 900); v.zoom = zoom; v.x = x; v.settle(); return v; };
const shot = (x = 30, zoom = 1) => view(x, zoom).shot();
const voice = (over: Partial<Voice> = {}): Voice => ({ id: 'cart', clip: 'room/cart', at: [34, 0.6, -3], power: 0.6, ...over });
const heard = (voices: Voice[] = [voice()], strikes: Strike[] = []): Heard => ({ voices, strikes });
/** The desk of the game, without its speakers: what it would play. */
function studio(ready: (f: string) => boolean = () => true) {
  const desk = new ListeningDesk(() => {}), field = vi.spyOn(desk, 'field'), hits: ({ hit: string } & Struck)[] = [], silence = vi.fn();
  const tone = { id: 'store', clip: 'warehouse' as const, power: 0.2 };
  const mic = roomMicrophone({ desk, strike: (hit, how) => hits.push({ hit, ...how }), silence }, () => tone, ready);
  const points = () => field.mock.lastCall![1] as readonly Emission[];
  const mix = () => new Map(aimMix(points(), ROOM_ZOOM, new Set(), 8).map((v) => [v.id, v]));
  return { desk, field, hits, silence, tone, mic, points, mix };
}
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('the camera listens', () => {
  it('puts a thing on its side of the picture, and a slide moves it across', () => {
    const s = studio();
    s.mic.hear(heard(), shot(30), room, 0.1);
    const right = s.mix().get('cart')!;
    expect(right.pan).toBeGreaterThan(0.1);
    s.mic.hear(heard(), shot(38), room, 0.1);
    expect(s.mix().get('cart')!.pan).toBeLessThan(-0.1);
    s.mic.hear(heard(), shot(34), room, 0.1);
    expect(s.mix().get('cart')!.pan).toBeCloseTo(0, 5);
    expect(s.mix().get('cart')!.gain).toBeGreaterThan(right.gain);
  });
  it('comes nearer with the zoom, while the building keeps its level', () => {
    const s = studio(), level = (zoom: number) => { s.mic.hear(heard([voice({ at: [30, 1, -3] })]), shot(30, zoom), room, 0.1); return s.mix(); };
    const far = level(1), near = level(2.5);
    expect(near.get('cart')!.gain).toBeGreaterThan(far.get('cart')!.gain * 1.5);
    expect(near.get('store')!.gain).toBeCloseTo(far.get('store')!.gain, 6);
    expect(near.get('store')!.pan).toBe(0);
  });
  it('makes what is deeper softer', () => {
    expect(hear([30, 1, -11], shot(), room).power).toBeLessThan(hear([30, 1, -2], shot(), room).power * 0.8);
  });
  it('fades and dulls what leaves the picture, without a jump at its edge', () => {
    const s = shot(20, 2);
    let last = hear([20, 1, -3], s, room);
    for (let x = 20; x < 50; x += 0.1) {
      const e = hear([x, 1, -3], s, room);
      expect(e.power).toBeLessThanOrEqual(last.power + 1e-9);
      expect(last.power - e.power).toBeLessThan(0.03);
      expect(e.ceiling).toBeLessThanOrEqual(last.ceiling);
      expect(Math.abs(e.x)).toBeLessThan(0.9);
      last = e;
    }
    expect(last.ceiling).toBeLessThan(2500);
    expect(last.power).toBeGreaterThan(0.002);
    expect(last.power).toBeLessThan(hear([20 + s.half, 1, -3], s, room).power * 0.4);
  });
  it('dulls what the cut frame of the building hides', () => {
    const s = shot(), open = hear([30, 10, -3], s, room), hidden = hear([30, 14.5, -3], s, room);
    expect(open.ceiling).toBeGreaterThan(10_000);
    expect(hidden.ceiling).toBeLessThan(open.ceiling * 0.6);
    expect(hidden.power).toBeLessThan(open.power * 0.85);
  });
  it('passes the ceiling on to the voice that is played', () => {
    const update = vi.fn(), desk = new ListeningDesk(() => {});
    Object.assign(desk, { stage: { update, stop() {}, dispose() {} } });
    desk.enable(true);
    desk.field({}, [{ id: 'a', clip: 'repair', x: 0, y: 0, power: 1, selected: false, ceiling: 1200 }], 1);
    expect(update.mock.lastCall![0][0].cutoff).toBe(1200);
  });
});

describe('short sounds', () => {
  it('happen where and when the thing does', () => {
    const s = studio();
    s.mic.hear(heard([], [{ hit: 'step', at: [38, 0, -3], power: 0.8 }]), shot(), room, 0.016);
    s.mic.hear(heard([], []), shot(), room, 0.016);
    expect(s.hits).toHaveLength(1);
    expect(s.hits[0]!.pan).toBeGreaterThan(0.2);
    s.mic.hear(heard([], [{ hit: 'step', at: [22, 0, -3], power: 0.8 }]), shot(), room, 0.016);
    expect(s.hits[1]!.pan).toBeCloseTo(-s.hits[0]!.pan, 5);
    expect(s.hits[1]!.level).toBeCloseTo(s.hits[0]!.level, 5);
  });
  it('are not heard under a monitor that the player opened over the room', () => {
    const s = studio(), monitor = {}, step = heard([], [{ hit: 'step', at: [30, 0, -3], power: 1 }]);
    s.desk.field(monitor, [], 1, 15);
    s.mic.hear(step, shot(), room, 0.016);
    expect(s.hits).toHaveLength(0);
    s.desk.clear(monitor);
    s.mic.hear(step, shot(), room, 0.016);
    expect(s.hits).toHaveLength(1);
  });
});

describe('limits and silence', () => {
  it('never asks for more than eight voices, and always keeps the building', () => {
    const s = studio(), many = Array.from({ length: 20 }, (_, i) => voice({ id: 'm' + i, at: [20 + i, 1, -3], power: 1 }));
    s.mic.hear(heard(many), shot(), room, 0.1);
    expect(s.points()).toHaveLength(8);
    expect(s.points()[0]!.id).toBe('store');
    expect(s.mix().size).toBe(8);
  });
  it('shares those eight voices across room motors and drops missing takes before choosing', () => {
    const s = studio(file => file !== 'room/servo');
    const clips = ['room/servo', 'room/cage', 'room/jars', 'room/rail', 'room/beam', 'room/charge', 'room/finish', 'room/stir', 'room/bath'] as const;
    const many = clips.map(clip => voice({ id: clip, clip, power: clip === 'room/servo' ? 1 : 0.6 }));
    s.mic.hear(heard(many), shot(), room, 0.1);
    expect(s.points()).toHaveLength(8);
    expect(s.points().map(p => p.id)).not.toContain('room/servo');
    expect(s.points()[0]!.id).toBe('store');
    s.mic.hear(heard([]), shot(), room, 0.1);
    expect(s.points().map(p => p.id)).toEqual(['store']);
  });
  it('gives no place to a recording that does not exist yet', () => {
    const s = studio((f) => !f.startsWith('room/'));
    s.mic.hear(heard([voice(), voice({ id: 'arc', clip: 'repair' })]), shot(), room, 0.1);
    expect(s.points().map((p) => p.id)).toEqual(['store', 'arc']);
  });
  it('keeps the building and the hulls when the picture stands still, and the rest falls silent', () => {
    const s = studio(), all = heard([voice(), voice({ id: 'hull', clip: 'cargo_m', steady: true })]);
    s.mic.hear(all, shot(), room, 0.1);
    // One picture without time, after a change of size: nothing is cut.
    s.mic.hear(all, shot(), room, 0);
    vi.advanceTimersByTime(30);
    s.mic.hear(all, shot(), room, 0.1);
    vi.advanceTimersByTime(1000);
    expect(s.points().map((p) => p.id).sort()).toEqual(['cart', 'hull', 'store']);
    s.mic.hear(all, shot(), room, 0);
    vi.advanceTimersByTime(1000);
    expect(s.points().map((p) => p.id).sort()).toEqual(['hull', 'store']);
    expect(s.silence).toHaveBeenCalled();
    // Reduced motion: a slide still moves the listener.
    const before = s.points()[1]!.x;
    s.mic.hear(all, shot(36), room, 0);
    expect(s.points()[1]!.x).toBeLessThan(before);
  });
  it('reads the steady sounds twenty times a second at most', () => {
    const s = studio();
    for (let i = 0; i < 60; i++) s.mic.hear(heard(), shot(), room, 1 / 60);
    expect(s.field.mock.calls.length).toBeLessThanOrEqual(22);
  });
  it('gives back the colony on leaving, and plays nothing late', () => {
    const s = studio(), colony = {}, own = [{ id: 'store', clip: 'warehouse' as const, x: 0.2, y: 0, power: 0.6, selected: true }];
    s.desk.field(colony, own, 1);
    s.mic.hear(heard(), shot(), room, 0.1);
    expect(s.desk.hears(colony)).toBe(false);
    s.mic.hear(heard(), shot(), room, 0);
    s.mic.leave();
    expect(s.desk.hears(colony)).toBe(true);
    expect(s.silence).toHaveBeenCalled();
    s.field.mockClear();
    vi.advanceTimersByTime(1000);
    s.mic.hear(heard([voice()], [{ hit: 'step', at: [30, 0, -3], power: 1 }]), shot(), room, 0.1);
    s.mic.refresh();
    expect(s.field).not.toHaveBeenCalled();
    expect(s.hits).toHaveLength(0);
  });
});
