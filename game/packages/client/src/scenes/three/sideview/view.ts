/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.223 | docs/DESIGN_SYSTEM_APP.md §14.234 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import type { Room } from './frame';
import { PERSON } from './people';

export const FOV = 34;
const TAN = Math.tan((FOV * Math.PI) / 360);
/** What the picture shows under the floor and over the roof, in metres. A place that goes into the ground says more (`Room.under`). */
const UNDER = 1.35, OVER = 0.55;
/** Back of the work lane: the people there are the smallest ones of the first view. */
const LANE = 6.2;
/** How far the ground lies under the middle of the first view, as a share of the picture. */
const GROUND = 0.06;
/** A person in the first view: never fewer pixels than this, a ninth of the height
 * of the picture, but no more than a fifth of the width of a narrow one. */
export const LEAST = { pixels: 62, high: 1 / 9, wide: 1 / 5 } as const;

export interface Pose { x: number; lift: number; zoom: number }
export interface Shot { x: number; eye: number; distance: number; middle: number; tall: number; half: number }

/** The side view: it faces the room, slides along it, and rises when it is close. It never turns. */
export class SideView {
  w = 1;
  h = 1;
  x: number;
  lift = 0;
  zoom = 1;
  /** Width in pixels hidden by the camera keys: the room can slide free of them. */
  aside = 0;
  /** `narrow` is the first place on a screen that shows less than ten metres. `deep` is the height of
   * the ground over a room that goes down under it: the first view shows as much depth as it can. */
  constructor(public room: Room, public start: number, public narrow = start, public deep?: number) { this.x = start; }
  private get under() { return this.room.under ?? UNDER; }
  private get whole() { return this.room.height + this.under + OVER; }
  /** Zoom of the first view. The whole height of the room, unless people would be too small. */
  get first() {
    const need = this.deep === undefined ? Math.max(LEAST.pixels, Math.min(this.h * LEAST.high, this.w * LEAST.wide)) : LEAST.pixels;
    const far = (PERSON * this.h) / (2 * TAN * need) - LANE;
    return Math.max(1, this.whole / (2 * TAN * Math.max(4, far)));
  }
  readonly min = 1;
  get max() { return Math.max(3, this.first * 2); }
  shot(pose: Pose = this): Shot {
    const { zoom, lift } = pose, tall = this.whole / zoom, distance = tall / 2 / TAN, half = (tall / 2) * (this.w / this.h);
    // The cut floor stays low in the picture, whatever the zoom.
    const low = -this.under / zoom ** 1.2, high = this.room.height + OVER - tall, bottom = low + Math.max(0, high - low) * lift;
    // Floors over and under each other are seen from the middle: from below, a floor hides its own people.
    return { x: pose.x, eye: this.deep !== undefined ? bottom + tall / 2 : 4.1 / zoom + 1.55 * (1 - 1 / zoom) + (bottom - low) * 0.8, distance, middle: bottom + tall / 2, tall, half };
  }
  /** Metres of the lane for one pixel. */
  get metres() { const s = this.shot(); return ((s.tall / this.h) * (s.distance + LANE / 2)) / s.distance; }
  private range() {
    const { half } = this.shot(), L = this.room.length, extra = (this.aside * this.shot().tall) / this.h;
    return L > half * 2 - 3 ? [half - 1.5, L - half + 1.5 + extra] as const : [L / 2, L / 2 + extra] as const;
  }
  /** Where the view is along the room, from 0 to 1. */
  get share() { const [a, b] = this.range(); return b - a < 0.01 ? 0.5 : (this.x - a) / (b - a); }
  /** The same camera on a room of another size: it stays where it was, as far as the new walls let it. */
  refit(room: Room, start: number, narrow = start, deep?: number) {
    const held = this.zoom / this.first;
    this.room = room; this.start = start; this.narrow = narrow; this.deep = deep;
    this.zoom = held * this.first;
    this.settle();
  }
  settle() {
    this.zoom = Math.min(this.max, Math.max(this.min, this.zoom));
    this.lift = this.zoom <= 1.001 ? 0 : Math.min(1, Math.max(0, this.lift));
    const [a, b] = this.range();
    this.x = Math.min(b, Math.max(a, this.x));
  }
  resize(w: number, h: number) {
    const opening = this.w === 1, held = this.zoom / this.first;
    this.w = w; this.h = h;
    if (opening) return this.home();
    this.zoom = held * this.first;
    this.settle();
  }
  home() {
    this.zoom = this.first; this.lift = 0;
    if (this.deep !== undefined) {
      const low = this.shot({ x: 0, zoom: this.zoom, lift: 0 }), high = this.shot({ x: 0, zoom: this.zoom, lift: 1 }), way = high.middle - low.middle;
      // The ground stands a little under the middle: the hall over it, the first gallery under it.
      if (way > 0.05) this.lift = Math.min(1, Math.max(0, (this.deep + low.tall * GROUND - low.middle) / way));
    }
    const shot = this.shot();
    this.x = shot.half < 5 ? this.narrow : this.start;
    // Keep the subject centred in the visible strip at its actual depth.
    if (this.room.homeZ !== undefined) this.x += this.aside * shot.half / this.w * (shot.distance - this.room.homeZ) / shot.distance;
    this.settle();
  }
  slide(dx: number, dy: number) {
    const m = this.metres, s = this.shot(), room = this.whole - s.tall;
    this.x -= dx * m;
    if (room > 0.05) this.lift += (dy * m) / room;
    this.settle();
  }
  /** Zooms around one column of the picture. */
  near(zoom: number, at = this.w / 2) {
    const before = this.metres;
    this.zoom = zoom;
    this.settle();
    this.x += (at - this.w / 2) * (before - this.metres);
    this.settle();
  }
  /** Brings a point of the room into the middle part of the picture. */
  bring(x: number, y: number) {
    const s = this.shot(), room = this.whole - s.tall;
    if (Math.abs(x - this.x) > s.half * 0.72) this.x = x;
    if (room > 0.05 && (y > s.middle + s.tall * 0.28 || y < s.middle - s.tall * 0.36)) this.lift += (y - s.middle) / room;
    this.settle();
  }
  key(key: string): boolean {
    const s = this.shot();
    if (key === 'ArrowLeft') this.x -= s.half * 0.35;
    else if (key === 'ArrowRight') this.x += s.half * 0.35;
    else if (key === 'ArrowUp') this.lift += 0.25;
    else if (key === 'ArrowDown') this.lift -= 0.25;
    else if (key === 'Home') { this.home(); return true; }
    else if (key === 'End') this.x = this.room.length;
    else if (key === '+' || key === '=') { this.near(this.zoom * 1.25); return true; }
    else if (key === '-') { this.near(this.zoom / 1.25); return true; }
    else return false;
    this.settle();
    return true;
  }
}
