/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 */
import type { Gap, Room } from './frame';
import { levelOf } from './sidePlan';

/** Metres. The water goes from left to right. Everything up to `JOIN` stands
 * at the same place at every level, wings come in there, and the loading bay
 * is always at the right end. */
export const JOIN = 36.4, WING = 11.2, BAY = 8.4;
export const waterRoom = (level: number): Room => ({
  length: JOIN + BAY + WING * (levelOf(level) - 1), depth: 16.8, height: [10.4, 12.4, 14.8][levelOf(level) - 1]!,
});
/** Middle of the loading bay, in front of the gate. */
export const bayOf = (level: number) => waterRoom(level).length - 4.3;
export const gateOf = (level: number): Gap => ({ x: bayOf(level), width: 5.4, height: 5.9 });

export const ROSTER = { x: 1.7, z: -6.25 };
export const levelBoard = (level: number) => ({ x: JOIN + WING * (levelOf(level) - 1) + 0.5, z: -6.2 });
/** The valve board stands between the feeds. Its wheel lies on the right of it. */
export const VALVES = { x: 6.35, z: -6.35, post: { x: 8.05, z: -5.45, face: -Math.PI / 2 } } as const;
export const BENCH = { x: 11.05, z: -6.35, top: 1.02, front: 0.42 } as const;
/** Where a sample case waits: at the bench, then at the tap of the wet bed. */
export const STANDS = [{ x: 12.75, z: -6.55 }, { x: 16.9, z: -6.55 }] as const;
export const CHANNEL = { y: 6.75, z: -12.4, end: 12.5, width: 1.2 } as const;
export const BASIN = { from: 12.3, to: 20.5, low: 5.45, high: 7.15, near: -11.5, far: -13.3 } as const;
export const BEDS = {
  near: -8.2, far: -11, rim: 3.15, sand: 2.66, water: 2.98,
  wet: { from: 12.1, to: 15.1 }, drained: { from: 17.5, to: 20.9 },
} as const;
/** The rake stands in a fork on the rim of the drained bed. */
export const DECK = { from: 15.3, to: 17.3, y: 2.5, near: -8.25, far: -10.2, post: { x: 16.25, y: 2.5, z: -9.15, face: Math.PI / 2 } } as const;
export const DESK = { x: 25.5, z: -5.95, top: 1.05, front: 0.46 } as const;
/** The one lamp that burns while the line stands: a post beside the desk, its arm over the way. */
export const SERVICE = { post: { x: 23.95, z: -6.2 }, lamp: { x: 25.2, y: 4.55, z: -3.7 } } as const;
/** The free ways along the room: by the posts, then at the front. */
export const AISLES = [-4, -1.3] as const;
/** Filter plates are washed on this rack. */
export const WASH = { post: { x: 28.05, z: -5.5, face: Math.PI / 2 }, rack: 30.7 } as const;
export const BEND = { x: 22, z: -10.4, top: 7.2 } as const;
/** A leak, its repair and a refit all happen here, clear of the walks. */
export const TROUBLE = { x: 22.05, z: -6.55, hx: 1.25, hz: 0.8 } as const;
export const TOWER = { x: 28.9, z: -13.1 } as const;
export const towerTop = (level: number) => 7 + 1.35 * levelOf(level);

export const BEAM = { z: -8.7, pivot: 4.75, arm: 2.05, angle: 0.23, seconds: 4 } as const;
/** Middle of each beam pump. */
export const pumpsAt = (level: number) => [25.4, JOIN + 3.2].slice(0, Math.min(2, levelOf(level)));
export const TANK = { width: 3, height: 7.5, z: -9.6 } as const;
export const tanksAt = (level: number) => [31.1, 34.7, JOIN + 8.6, JOIN + WING + 8.6].slice(0, levelOf(level) + 1);
export const METER = { x: JOIN + WING + 3.1, y: 1.75, z: -8.9 } as const;
export const FEEDS = [{ x: 4.05, z: -9 }, { x: 8.55, z: -9 }] as const;
export const FEED = { width: 2.8, height: 5.7 } as const;

const turn = (t: number, lap: number) => ((t % lap) + lap) % lap;
/** Starts and stops with no speed and no jerk. */
export function ease(t: number, a: number, b: number) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * x * (10 + x * (6 * x - 15));
}
/** Every motion follows one clock, which runs at the pace of the day. */
export const beamAngle = (clock: number) => BEAM.angle * Math.sin((clock / BEAM.seconds) * 2 * Math.PI);

export const BRIDGE = { from: 12.95, to: 14.25, lap: 24, dip: 0.72 } as const;
/** It crosses the wet bed, stops, takes its sample, and only then goes back. */
export function samplingAt(clock: number) {
  const t = turn(clock, BRIDGE.lap), way = ease(t, 5, 12) - ease(t, 17, 24);
  const down = Math.max(ease(t, 0.3, 1.9) - ease(t, 3, 4.6), ease(t, 12.3, 13.9) - ease(t, 15, 16.6));
  return { x: BRIDGE.from + (BRIDGE.to - BRIDGE.from) * way, down };
}
export const ARM = { lap: 16, up: 1.15 } as const;
/** The pipe comes down, closes on the wagon, lets a load through, then opens. */
export function loadingAt(clock: number) {
  const t = turn(clock, ARM.lap), down = ease(t, 1.5, 4.5) - ease(t, 12, 15);
  return { down, draw: ease(t, 5, 6) - ease(t, 10.5, 11.5) };
}
/** Share of the glass of the basin. A little stays in it when the line stands. */
export const basinShare = (pace: number) => 0.14 + 0.74 * Math.min(1, Math.max(0, pace));
