/** @spec docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8/9/21 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/DAT.md §14.80 | docs/MANUAL_PLAN.md §10.78 */
import * as T from 'three';
import type { PlanCamera, PlanView } from './orbit';

/** A place on the chart. `reach` is the size of what is drawn there, in CSS
 * pixels at a given scale: a sun or a berthed hull needs more than a point. */
export type Spot = { x: number; y: number; reach?: (scale: number) => number };
/** The open part of the chart, in CSS pixels. */
export type OpenGlass = { left: number; top: number; right: number; bottom: number };
/** A course under review. The ship can move while its captain reads. */
export interface PlannedCourse {
  from: () => Spot;
  to: Spot;
  /** Contact at the end of the line. Free space has none. */
  id?: string;
}

/** Least room kept around both ends, for a globe, its ring and its name. */
export const COURSE_MARGIN_PX = 86;
/** A short hop is enlarged up to here. A closer view chosen by the player stays. */
const CLOSEST = 1.5;
const AMBER = 0xffc36b;

/** View that shows both ends of a course in the open glass. Bearing and
 * tilt belong to the player and never change. */
export function frameCourse(rig: PlanCamera, a: Spot, b: Spot, glass: OpenGlass, minZoom: number): PlanView {
  const { view } = rig;
  const p = rig.project(a.x, a.y),
    q = rig.project(b.x, b.y);
  const unit = rig.scale / view.zoom;
  // Offset between the ends, in pixels at a zoom of one.
  const step = { x: (q.x - p.x) / view.zoom, y: (q.y - p.y) / view.zoom };
  const wide = glass.right - glass.left,
    tall = glass.bottom - glass.top;
  const least = Math.min(COURSE_MARGIN_PX, wide / 4, tall / 4);
  /** Box around both ends and all that is drawn there, seen from the first. */
  const box = (zoom: number) => {
    const m = Math.max(least, a.reach?.(unit * zoom) ?? 0),
      n = Math.max(least, b.reach?.(unit * zoom) ?? 0);
    const span = (d: number) => [Math.min(-m, d * zoom - n), Math.max(m, d * zoom + n)] as const;
    return { x: span(step.x), y: span(step.y) };
  };
  const fits = (zoom: number) => {
    const { x, y } = box(zoom);
    return x[1] - x[0] <= wide + 1e-6 && y[1] - y[0] <= tall + 1e-6;
  };
  let zoom = Math.min(rig.maxZoom, Math.max(minZoom, CLOSEST, view.zoom));
  if (!fits(zoom)) {
    let low = minZoom;
    for (let i = 0; i < 48; i++) {
      const mid = Math.sqrt(low * zoom);
      if (fits(mid)) low = mid;
      else zoom = mid;
    }
    zoom = low;
  }
  // Where the plane must sit so that this box lands in the middle of the
  // glass: one screen offset, at the new scale.
  const { x, y } = box(zoom);
  const here = rig.project(view.x, view.z);
  const k = view.zoom / zoom;
  const aim = rig.ground(
    here.x - ((glass.left + glass.right - x[0] - x[1]) / 2 - here.x) * k,
    here.y - ((glass.top + glass.bottom - y[0] - y[1]) / 2 - here.y) * k,
  );
  return { ...view, zoom, x: a.x + aim.x - view.x, z: a.y + aim.z - view.z };
}

/** Between two views. The scale changes by equal ratios. */
export function between(a: PlanView, b: PlanView, t: number): PlanView {
  const k = t * t * (3 - 2 * t);
  const zoom = a.zoom * (b.zoom / a.zoom) ** k;
  // Move across the plane at the pace of the scale, so neither end swings away.
  const m = Math.abs(1 / b.zoom - 1 / a.zoom) < 1e-6 ? k : (1 / zoom - 1 / a.zoom) / (1 / b.zoom - 1 / a.zoom);
  return { ...b, zoom, x: a.x + (b.x - a.x) * m, z: a.z + (b.z - a.z) * m };
}

const HEIGHT = 0.7;
const PX = 5;
const pulse = (seconds: number) => (seconds * 26) % 16;

/** The planned line and the ring at its end, at a constant width on glass. */
export function courseLine() {
  const root = new T.Group();
  root.name = 'course-line';
  const length = { value: 1 },
    shift = { value: 0 },
    color = { value: new T.Color(AMBER) };
  const shader = (fragmentShader: string) =>
    new T.ShaderMaterial({
      uniforms: { length, shift, color },
      vertexShader: 'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
  const strip = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const line = new T.Mesh(
    strip,
    shader(/* glsl */ `
      varying vec2 at;uniform float length,shift;uniform vec3 color;
      void main(){
        float d=mod(at.x*length-shift,16.);
        float dash=smoothstep(0.,1.2,d)*(1.-smoothstep(9.,10.2,d));
        float body=1.-smoothstep(.34,.96,abs(at.y*2.-1.));
        gl_FragColor=vec4(color,body*(.24+.76*dash));
      }`),
  );
  const ring = new T.Mesh(
    new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    shader(/* glsl */ `
      varying vec2 at;uniform vec3 color;
      void main(){
        vec2 p=at*2.-1.;float r=length(p),w=max(1e-5,fwidth(r));
        float a=atan(p.y,p.x);
        float gap=smoothstep(.16,.2,abs(fract(a/1.5708+.5)-.5));
        float edge=1.-smoothstep(.8,1.8,abs(r-.9)/w);
        gl_FragColor=vec4(color,edge*gap);
      }`),
  );
  line.renderOrder = ring.renderOrder = 6;
  root.add(line, ring);
  return {
    root,
    tick(rig: PlanCamera, from: Spot, to: Spot, targetPx: number, seconds: number) {
      const pc = Math.hypot(to.x - from.x, to.y - from.y);
      line.visible = pc * rig.scale > 2;
      line.position.set((from.x + to.x) / 2, HEIGHT, (from.y + to.y) / 2);
      line.rotation.y = -Math.atan2(to.y - from.y, to.x - from.x);
      line.scale.set(Math.max(1e-6, pc), 1, PX / rig.scale);
      length.value = pc * rig.scale;
      shift.value = pulse(seconds);
      ring.position.set(to.x, HEIGHT, to.y);
      ring.scale.setScalar((targetPx + 13) / 0.9 / rig.scale);
    },
    dispose() {
      root.removeFromParent();
      for (const mesh of [line, ring]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}

/** The same line on the backup chart. */
export function plotCourse(c: CanvasRenderingContext2D, rig: PlanCamera, from: Spot, to: Spot, targetPx: number, seconds: number) {
  const a = rig.project(from.x, from.y),
    b = rig.project(to.x, to.y);
  c.save();
  c.strokeStyle = '#ffc36b';
  c.lineWidth = 2;
  c.setLineDash([10, 6]);
  c.lineDashOffset = -pulse(seconds);
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(b.x, b.y);
  c.stroke();
  c.setLineDash([]);
  c.beginPath();
  c.arc(b.x, b.y, targetPx + 11, 0, 2 * Math.PI);
  c.stroke();
  c.restore();
}
