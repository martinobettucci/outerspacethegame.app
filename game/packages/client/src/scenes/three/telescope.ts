/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.9 | docs/GAME_BOOK.md §4 | docs/MANUAL_PLAN.md §4 */
import * as T from 'three';
import type { PlanCamera } from './orbit';
import { chartZoom, frameHeight } from './chartLayout';

export interface LocalScope {
  radiusPc: number;
  x: number;
  y: number;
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

export const sweepAngle = (seconds: number) => seconds * 0.84;

/** The backup instrument uses the identical 3D plane and local radius.
 * Draw under the contacts. This overlay never contributes to picking. */
export function plotScope(c: CanvasRenderingContext2D, rig: PlanCamera, scope: LocalScope, angle: number) {
  const at = (a: number, r = scope.radiusPc) =>
    rig.project(scope.x + Math.cos(a) * r, scope.y - Math.sin(a) * r, 0.43);
  const centre = at(0, 0);
  c.save();
  c.lineWidth = 1.2;
  c.strokeStyle = '#4ab9de9e';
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
  beam.addColorStop(0.21, '#73e8ffaf');
  beam.addColorStop(1, '#30bace60');
  c.strokeStyle = beam;
  c.beginPath();
  c.moveTo(centre.x, centre.y);
  c.lineTo(head.x, head.y);
  for (let r = 25; r <= scope.radiusPc; r += 25) {
    const tick = (r % 100 ? 2.4 : 5) / rig.scale;
    const a = at(angle - Math.atan2(tick, r), r),
      b = at(angle + Math.atan2(tick, r), r);
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
  }
  c.stroke();
  c.restore();
}

/** A single rotating polar graticule on the navigation plane. The tail
 * is anti-aliased in screen space, independent of the sensor radius. */
export function telescopeSweep({ radiusPc, x, y }: { radiusPc: number; x: number; y: number }) {
  const geo = new T.CircleGeometry(radiusPc, 192);
  const material = new T.ShaderMaterial({
    uniforms: { radiusPc: { value: radiusPc } },
    vertexShader: /* glsl */ `
      varying vec2 mark;
      void main(){
        mark=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 mark;
      uniform float radiusPc;
      float grid(float x){return abs(fract(x+.5)-.5);}
      void main(){
        float r=length(mark);
        float px=max(1e-6,fwidth(r));
        float w=max(1e-6,fwidth(mark.y));
        float d=r*radiusPc;
        float metres=max(.00001,radiusPc*px);
        float y=mark.y/w;
        float edge=(1.-smoothstep(.0,.85,abs(y)))*.082+exp(-.85*abs(y))*.047;
        float cosA=mark.x/max(r,.0001);
        float trail=exp(-19.*abs(mark.y)/max(r,.03))*(1.-smoothstep(-2.,0.,y));
        float forward=smoothstep(.70,.98,cosA);
        float graduations=1.-smoothstep(.05,1.,grid(.04*d)*25./metres);
        graduations*=1.-smoothstep(2.,6.,abs(y));
        float scale=1.-smoothstep(.05,1.,grid(.01*d)*100./metres);
        float pulse=(edge+.014*trail+graduations*.14+.006*scale*trail);
        pulse*=forward*smoothstep(4.,14.,d)*(1.-.4*r);
        float outer=1.-smoothstep(.45,2.,(1.-r)/px);
        float echo=exp(-40.*abs(1.-r));
        float flux=pulse+.095*outer+.007*echo+.0008;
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
  beam.userData.scope = { x, y, radiusPc };
  beam.position.set(x, 0.43, y);
  return beam;
}
