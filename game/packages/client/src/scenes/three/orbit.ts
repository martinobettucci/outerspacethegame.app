/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @spec docs/BACKLOG.md#O1-64 | docs/DAT.md §14.80 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/MANUAL_PLAN.md §10.78 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { MathUtils, OrthographicCamera } from 'three';

type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
export interface PlanView {
  x: number;
  z: number;
  yaw: number;
  tilt: number;
  zoom: number;
}
interface Settings extends Partial<PlanView> {
  minZoom?: number;
  maxZoom?: number;
  minTilt?: number;
  maxTilt?: number;
  bounds?: Bounds;
}
export interface PlanInput {
  select?: (pixelX: number, pixelY: number) => void;
  hover?: (pixelX: number, pixelY: number) => void;
  leave?: () => void;
  wheel?: boolean;
  drag?: 'turn' | 'pan';
}
export type PlanPoint = { x: number; z: number };

/**
 * Shared tactical camera. The origin of the board is on y=0. One logical
 * world unit is scale CSS pixels on the axis parallel to the screen.
 * All angles in the public API are degrees. Ground picks and UI overlays
 * share the exact orthographic basis, independent of GPU pixel density.
 */
export class PlanCamera {
  readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 1000);
  readonly home: PlanView;
  /** A course review may need a wider view than the ordinary chart. */
  minZoom: number;
  readonly maxZoom: number;
  readonly minTilt: number;
  readonly maxTilt: number;
  bounds?: Bounds;
  private u = 1;
  private w = 1;
  private h = 1;
  private rightX = 0;
  private rightZ = 0;
  private rise = 0;
  private run = 0;
  private originX = 0.5;
  private originY = 0.5;
  private offsetX = 0;
  private offsetY = 0;
  private state: PlanView;

  constructor(settings: Settings = {}) {
    this.home = {
      x: settings.x ?? 0,
      z: settings.z ?? 0,
      yaw: settings.yaw ?? 45,
      tilt: settings.tilt ?? 30,
      zoom: settings.zoom ?? 1,
    };
    this.minTilt = Math.max(12, settings.minTilt ?? 21);
    this.maxTilt = Math.min(87, settings.maxTilt ?? 73);
    this.minZoom = Math.max(0.001, settings.minZoom ?? 0.5);
    this.maxZoom = Math.max(this.minZoom, settings.maxZoom ?? 4);
    this.bounds = settings.bounds;
    this.state = { ...this.home };
    this.update();
  }

  get view(): Readonly<PlanView> {
    return this.state;
  }
  get scale() {
    return this.u * this.state.zoom;
  }
  get width() {
    return this.w;
  }
  get height() {
    return this.h;
  }

  resize(width: number, height: number, pxPerUnit = this.u, offsetX = 0, offsetY = 0) {
    this.w = Math.max(1, width);
    this.h = Math.max(1, height);
    this.u = Math.max(1e-6, pxPerUnit);
    this.offsetX = offsetX;
    this.offsetY = offsetY;
    this.update();
  }

  set(pose: Partial<PlanView>) {
    this.state = { ...this.state, ...pose };
    this.update();
  }
  reset() {
    this.set(this.home);
  }
  focus(x: number, z: number) {
    this.set({ x, z });
  }
  turn(yaw: number, tilt = 0) {
    this.set({ yaw: this.state.yaw + yaw, tilt: this.state.tilt + tilt });
  }

  /** Positive dx moves the object to the right, like dragging a chart. */
  pan(dx: number, dy: number) {
    const p = this.ground(this.originX - dx, this.originY - dy);
    this.focus(p.x, p.z);
  }

  magnify(factor: number, pixelX = this.originX, pixelY = this.originY) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    const before = this.ground(pixelX, pixelY);
    this.set({ zoom: this.state.zoom * factor });
    const after = this.ground(pixelX, pixelY);
    this.focus(this.state.x + before.x - after.x, this.state.z + before.z - after.z);
  }

  /** Screen point on the plane at the requested altitude. */
  ground(pixelX: number, pixelY: number, heightY = 0): PlanPoint {
    const across = (pixelX - this.originX) / this.scale;
    const along = ((pixelY - this.originY) / this.scale + heightY * this.run) / this.rise;
    return {
      x: this.state.x + this.rightX * across - this.rightZ * along,
      z: this.state.z + this.rightZ * across + this.rightX * along,
    };
  }

  project(x: number, z: number, heightY = 0) {
    const dx = x - this.state.x,
      dz = z - this.state.z;
    return {
      x: this.originX + this.scale * (dx * this.rightX + dz * this.rightZ),
      y:
        this.originY +
        this.scale * ((dz * this.rightX - dx * this.rightZ) * this.rise - heightY * this.run),
    };
  }

  private update() {
    const s = this.state;
    s.zoom = MathUtils.clamp(s.zoom, this.minZoom, this.maxZoom);
    s.yaw = MathUtils.euclideanModulo(s.yaw, 360);
    s.tilt = MathUtils.clamp(s.tilt, this.minTilt, this.maxTilt);
    if (this.bounds) {
      s.x = MathUtils.clamp(s.x, this.bounds.minX, this.bounds.maxX);
      s.z = MathUtils.clamp(s.z, this.bounds.minZ, this.bounds.maxZ);
    }
    const a = MathUtils.degToRad(s.yaw);
    const t = MathUtils.degToRad(s.tilt);
    this.rightX = Math.cos(a);
    this.rightZ = -Math.sin(a);
    this.rise = Math.sin(t);
    this.run = Math.cos(t);
    this.originX = this.w * 0.5 + this.offsetX;
    this.originY = this.h * 0.5 + this.offsetY;
    const c = this.camera;
    const d = Math.max(30, (2 * Math.hypot(this.w, this.h)) / (this.rise * this.scale));
    c.left = -this.originX / this.scale;
    c.right = (this.w - this.originX) / this.scale;
    c.top = this.originY / this.scale;
    c.bottom = (this.originY - this.h) / this.scale;
    c.far = 2 * d;
    c.position.set(s.x - this.rightZ * this.run * d, this.rise * d, s.z + this.rightX * this.run * d);
    c.lookAt(s.x, 0, s.z);
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
  }

  key(key: string, shift = false) {
    switch (key.toLowerCase()) {
      case 'arrowup':
        shift ? this.turn(0, 5) : this.pan(0, 54);
        break;
      case 'arrowdown':
        shift ? this.turn(0, -5) : this.pan(0, -54);
        break;
      case 'arrowleft':
        shift ? this.turn(-15) : this.pan(72, 0);
        break;
      case 'arrowright':
        shift ? this.turn(15) : this.pan(-72, 0);
        break;
      case 'pageup':
        this.turn(0, 5);
        break;
      case 'pagedown':
        this.turn(0, -5);
        break;
      case 'q':
        this.turn(-15);
        break;
      case 'e':
        this.turn(15);
        break;
      case '+':
      case '=':
        this.magnify(1.24);
        break;
      case '-':
      case '_':
        this.magnify(1 / 1.24);
        break;
      case '0':
      case 'home':
        this.reset();
        break;
      default:
        return false;
    }
    return true;
  }

  /** A gesture owns its pointer until release. Moving away and back
   * never becomes a click. A second pointer cancels selection. Two fingers
   * move and enlarge every picture (docs/BACKLOG.md#O1-126 | docs/DESIGN_SYSTEM_APP.md §14.239). */
  attach(surface: HTMLElement, changed: () => void, options: PlanInput = {}) {
    type Grab = { id: number; x: number; y: number; turn: boolean; moved: boolean; select: boolean };
    let grab: Grab | undefined;
    let second: { id: number; x: number; y: number } | undefined;
    function local(event: MouseEvent) {
      const rect = surface.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
    const down = (e: PointerEvent) => {
      if (grab) {
        grab.select = false;
        if (e.pointerType === 'touch' && !second && e.pointerId !== grab.id) {
          second = { id: e.pointerId, ...local(e) };
          grab.moved = true;
          options.leave?.();
          surface.setPointerCapture(e.pointerId);
          e.preventDefault();
        }
        return;
      }
      if (!e.isPrimary || e.button > 2 || e.ctrlKey || e.metaKey || e.altKey) return;
      surface.focus({ preventScroll: true });
      const turn = e.button === 2 || (e.button === 0 && e.shiftKey !== (options.drag === 'turn'));
      grab = { id: e.pointerId, ...local(e), turn, moved: false, select: e.button === 0 && !e.shiftKey };
      surface.setPointerCapture(e.pointerId);
      e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      const p = local(e);
      if (!grab) {
        options.hover?.(p.x, p.y);
        return;
      }
      if (second && (e.pointerId === grab.id || e.pointerId === second.id)) {
        const a = grab, b = second;
        const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
        const span = Math.hypot(a.x - b.x, a.y - b.y);
        Object.assign(e.pointerId === a.id ? a : b, p);
        if (span > 1) this.magnify(Math.hypot(a.x - b.x, a.y - b.y) / span, x, y);
        this.pan((a.x + b.x) / 2 - x, (a.y + b.y) / 2 - y);
        changed();
        return;
      }
      if (e.pointerId !== grab.id) return;
      const dx = p.x - grab.x;
      const dy = p.y - grab.y;
      if (!grab.moved && Math.hypot(dx, dy) < 4) return;
      if (!grab.moved) options.leave?.();
      grab.moved = true;
      grab.x = p.x;
      grab.y = p.y;
      if (grab.turn) this.turn(-dx * 0.33, dy * 0.25);
      else this.pan(dx, dy);
      changed();
    };
    const clear = (e?: PointerEvent) => {
      if (second && (!e || second.id === e.pointerId || grab?.id === e.pointerId)) {
        const other = second.id;
        second = undefined;
        if (surface.hasPointerCapture(other)) surface.releasePointerCapture(other);
      }
      if (!grab || (e && grab.id !== e.pointerId)) return;
      const id = grab.id;
      grab = undefined;
      if (surface.hasPointerCapture(id)) surface.releasePointerCapture(id);
    };
    const up = (e: PointerEvent) => {
      if (second?.id === e.pointerId) return clear(e);
      if (!grab || grab.id !== e.pointerId) return;
      const { x, y } = local(e);
      const click = grab.select && !grab.moved && Math.hypot(x - grab.x, y - grab.y) < 4;
      clear(e);
      if (click && x >= 0 && y >= 0 && x < this.w && y < this.h) options.select?.(x, y);
    };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || !e.deltaY) return;
      e.preventDefault();
      const p = local(e);
      this.magnify(e.deltaY < 0 ? 1.16 : 1 / 1.16, p.x, p.y);
      changed();
    };
    const keydown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
      if (this.key(e.key, e.shiftKey)) {
        e.preventDefault();
        e.stopPropagation();
        changed();
      }
    };
    const finish = new AbortController();
    const o = { signal: finish.signal };
    surface.addEventListener('keydown', keydown, o);
    surface.addEventListener('pointerdown', down, o);
    surface.addEventListener('pointermove', move, o);
    surface.addEventListener('pointerup', up, o);
    surface.addEventListener('pointerleave', () => options.leave?.(), o);
    surface.addEventListener('lostpointercapture', clear, o);
    surface.addEventListener('pointercancel', clear, o);
    surface.addEventListener('contextmenu', (e) => e.preventDefault(), o);
    if (options.wheel) surface.addEventListener('wheel', wheel, { ...o, passive: false });
    return () => {
      finish.abort();
      clear();
    };
  }
}
