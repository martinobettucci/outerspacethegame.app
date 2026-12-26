/** @spec docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
/** @spec docs/BACKLOG.md#O1-65 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.81 | docs/DESIGN_SYSTEM_APP.md §14.9/14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.9 | docs/GAME_BOOK.md §4 | docs/MANUAL_PLAN.md §4 */
import * as T from 'three';
import type { PlanCamera } from './orbit';
import type { ShipView } from '../../api';
import { chartZoom, frameHeight, interpolatedShip } from './chartLayout';

export interface LocalScope {
  radiusPc: number;
  x: number;
  y: number;
  /** The hull that carries the instrument. A world stays where it is. */
  shipId?: string;
}

/** Inscribe the actual sensor horizon in the open part of the current
 * display. Screen-space origin includes the selected world/ship panel. */
export function frameScope(view: PlanCamera, radiusPc: number) {
  if (!(radiusPc > 0 && Number.isFinite(radiusPc))) return view.view.zoom;
  const x = view.project(view.view.x, view.view.z).x;
  const reach = Math.min(view.height * 0.329, x - 24, view.width - x - 24);
  const unit = Math.min(view.width / 138, view.height / frameHeight);
  if (!(unit > 0)) return view.view.zoom;
  const fit = Math.floor((100 * reach) / (unit * radiusPc)) * 0.01;
  return T.MathUtils.clamp(fit, chartZoom.minZoom, chartZoom.maxZoom);
}

/** Pixels between a point of the display and the edge of the instrument.
 * @spec docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 */
export const scopeClearance = (rig: PlanCamera, scope: LocalScope) => (p: { x: number; y: number }) => {
  const over = (x: number, y: number) => {
    const at = rig.ground(x, y);
    return Math.hypot(at.x - scope.x, at.z - scope.y) - scope.radiusPc;
  };
  const here = over(p.x, p.y);
  const slope = Math.hypot(over(p.x + 1, p.y) - here, over(p.x, p.y + 1) - here);
  return slope > 1e-9 ? Math.abs(here) / slope : Infinity;
};

export const sweepAngle = (seconds: number) => seconds * 0.84;

/** Range marks every 5 pc on a short instrument, every 25 pc on a long one. */
export const rangeMark = (radiusPc: number) => (radiusPc <= 100 ? 5 : 25);

/** Share of a turn that the phosphor behind the beam stays lit. */
const WAKE = 1.15;

/** Move the instrument with the hull that carries it. The scene, the mesh
 * and its material stay the same for the whole flight. */
export function carryScope(
  beam: T.Object3D | undefined,
  ships: ShipView[],
  leaders: ReadonlyMap<string, ShipView>,
  at: number,
) {
  const scope = beam?.userData.scope as LocalScope | undefined;
  const hull = scope?.shipId && ships.find((s) => s.id === scope.shipId);
  if (!beam || !scope || !hull) return;
  const { x, y } = interpolatedShip(leaders.get(hull.id) ?? hull, at);
  scope.x = beam.position.x = x;
  scope.y = beam.position.z = y;
}

/** The backup instrument uses the identical 3D plane and local radius.
 * Draw under the contacts. This overlay never contributes to picking. */
export function plotScope(c: CanvasRenderingContext2D, rig: PlanCamera, scope: LocalScope, angle: number) {
  const at = (a: number, r = scope.radiusPc) =>
    rig.project(scope.x + Math.cos(a) * r, scope.y - Math.sin(a) * r, 0.43);
  const centre = at(0, 0);
  c.save();
  c.lineWidth = 1.6;
  c.strokeStyle = '#4ab9ded0';
  c.beginPath();
  const segments = 192;
  for (let i = 0; i < segments; i++) {
    const p = at((2 * Math.PI * i) / segments);
    if (i === 0) c.moveTo(p.x, p.y);
    else c.lineTo(p.x, p.y);
  }
  c.closePath();
  c.stroke();
  const head = at(angle);
  const beam = c.createLinearGradient(centre.x, centre.y, head.x, head.y);
  beam.addColorStop(0, '#2ac5e500');
  beam.addColorStop(0.21, '#9df0ffe0');
  beam.addColorStop(1, '#5cd6ecb0');
  c.strokeStyle = beam;
  c.beginPath();
  c.moveTo(centre.x, centre.y);
  c.lineTo(head.x, head.y);
  const step = rangeMark(scope.radiusPc);
  for (let r = step; r <= scope.radiusPc; r += step) {
    const tick = (r % (4 * step) ? 2.4 : 5) / rig.scale;
    const a = at(angle - Math.atan2(tick, r), r),
      b = at(angle + Math.atan2(tick, r), r);
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
  }
  c.stroke();
  // The same phosphor behind the beam, in slices.
  c.fillStyle = '#4ab9de';
  c.strokeStyle = '#b6f3ff';
  c.lineWidth = 2.4;
  const slice = 0.1;
  for (let i = 0; i < 14; i++) {
    const a = at(angle - i * slice),
      b = at(angle - (i + 1) * slice);
    const glow = Math.exp((-i * slice) / WAKE);
    c.globalAlpha = 0.13 * glow * glow;
    c.beginPath();
    c.moveTo(centre.x, centre.y);
    c.lineTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.fill();
    c.globalAlpha = 0.9 * glow * glow;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.stroke();
  }
  c.restore();
}

/** One polar instrument on the navigation plane: a boundary, a turning
 * beam and the phosphor it leaves behind. Line widths belong to the glass,
 * so 20 pc reads as well as 260 pc, close by or far away. */
export function telescopeSweep({ radiusPc, x, y, shipId }: LocalScope) {
  const geo = new T.CircleGeometry(radiusPc, 192);
  const material = new T.ShaderMaterial({
    uniforms: { radiusPc: { value: radiusPc }, mark: { value: rangeMark(radiusPc) }, wake: { value: WAKE } },
    vertexShader: /* glsl */ `
      varying vec2 at;
      void main(){
        at=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 at;
      uniform float radiusPc,mark,wake;
      float grid(float x){return abs(fract(x+.5)-.5);}
      void main(){
        float r=length(at);
        float px=max(1e-6,fwidth(r));
        float y=abs(at.y)/max(1e-6,fwidth(at.y));
        float d=r*radiusPc;
        float pc=max(.00001,radiusPc*px);
        float behind=mod(-atan(at.y,at.x),6.2831853);
        float lit=exp(-2.*behind/wake);
        float ahead=step(0.,at.x);
        // The contact at the centre stays clear of the beam.
        float hub=smoothstep(4.,16.,r/px);
        float beam=exp(-.42*y*y)*ahead;
        float marks=(1.-smoothstep(.05,1.,grid(d/mark)*mark/pc))*(1.-smoothstep(2.,6.,y));
        marks+=(1.-smoothstep(.05,1.,grid(d/(4.*mark))*4.*mark/pc))*(1.-smoothstep(4.,9.,y));
        marks*=ahead*smoothstep(3.,8.,mark/pc);
        float inside=hub*(1.-.45*r)*(.42*beam+.2*marks+.05*lit);
        float edge=1.-smoothstep(.7,2.3,(1.-r)/px);
        float bloom=exp(-.22*(1.-r)/px);
        float flux=inside+edge*(.24+.8*lit)+.08*bloom*lit+.0008;
        gl_FragColor=vec4(vec3(.20,.74,.98)*flux,1.);
      }
    `,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const beam = new T.Mesh(geo, material);
  beam.rotation.x = -Math.PI * 0.5;
  beam.name = 'tele-scan-sweep';
  beam.userData.scope = { x, y, radiusPc, ...(shipId && { shipId }) } satisfies LocalScope;
  beam.position.set(x, 0.43, y);
  return beam;
}
