/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { Box3, Vector3, type Object3D } from 'three';
import { partsOf } from './jointSkin';
import { TAU, type XYZ } from './atelier';
import { machineSweeps, type Sweep } from './architecture/motionPlan';
import { factorySolids, gapBetween } from './factoryCheck';

type Solid = ReturnType<typeof factorySolids>[number];
type Piece = ReturnType<typeof travel>;
type Span = [number, number];
type Path = { base: XYZ; cos: XYZ; sin: XYZ };
const axes: XYZ[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const dot = (a: XYZ, b: XYZ) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const tolerance = .00006; // below a millimetre on the section deck
const far = (a: Span, b: Span) => a[1] <= b[0] + tolerance || b[1] <= a[0] + tolerance;

/** For a turn, each real vertex follows base + cos(t) u + sin(t) v.
 * For a slide the same record holds base + t v. The desk worker either
 * stands at full height or is absent, never on a path across the deck. */
export function travel(s: Solid, sweep?: Sweep) {
  const turn = sweep?.kind === 'turn' && sweep;
  if (s.part.mobile && (!sweep || !(turn || sweep.kind === 'travel'))) throw Error(s.part.name);
  const delta = sweep?.kind === 'travel' && sweep.path || [0, 0, 0] as XYZ;
  if (sweep?.kind === 'travel' && !sweep.path && [...sweep.low, ...sweep.high].some(Boolean))
    throw Error('Missing travel ' + s.part.name);
  const src = s.part.rest ?? s.part.geometry.getAttribute('position').array;
  const arc = (i: number, offset: XYZ = [0,0,0]) => {
    const j = 3 * (s.part.rest ? i - s.part.first : i);
    const p: XYZ = [src[j]! + offset[0], src[j+1]! + offset[1], src[j+2]! + offset[2]];
    if (!turn) return { base: p, cos: [0,0,0], sin: delta } satisfies Path;
    const { axis, pivot } = turn, [x, y, z] = axis;
    const d = dot(p, axis) - dot(pivot, axis);
    const base: XYZ = [pivot[0] + d*x, pivot[1] + d*y, pivot[2] + d*z];
    const a = p[0] - base[0], b = p[1] - base[1], c = p[2] - base[2];
    return { base, cos: [a, b, c], sin: [y*c - z*b, z*a - x*c, x*b - y*a] } satisfies Path;
  };
  const paths = s.corners.map(i => arc(i));
  // For a guide attached to the rotating arm, take both endpoints
  // through the complete turn. Each intermediate point is on their
  // segment, including when a slide and a turn stop independently.
  const path = turn && turn.slide?.carriedPath;
  const envelope = path ? paths.concat(s.corners.map(i => arc(i, path))) : paths;
  const span: Span = turn ? [turn.low, turn.high] : [0, Math.hypot(...delta) > 0 ? 1 : 0];
  const pose = (t: number) => {
    const xyz = new Float32Array(paths.length * 3);
    const c = turn ? Math.cos(t) : 0, f = turn ? Math.sin(t) : t;
    paths.forEach((v, i) => {
      for (let k = 0; k < 3; k++) xyz[3*i+k] = v.base[k]! + c * v.cos[k]! + f * v.sin[k]!;
    });
    return { xyz, low: [], high: [] };
  };
  // Endpoints and every stationary point of the projection. No sampling.
  function project(axis: XYZ, [lo, hi]: Span): Span {
    let min = Infinity, max = -Infinity;
    for (const v of envelope) {
      const centre = dot(axis, v.base), a = dot(axis, v.cos), b = dot(axis, v.sin);
      const u = centre + (turn ? a*Math.cos(lo) + b*Math.sin(lo) : lo*b);
      const w = centre + (turn ? a*Math.cos(hi) + b*Math.sin(hi) : hi*b);
      min = Math.min(min, u, w);
      max = Math.max(max, u, w);
      if (turn) {
        const t = Math.atan2(b, a), r = Math.hypot(a, b);
        if (t + Math.ceil((lo-t)/TAU)*TAU <= hi) max = Math.max(max, centre+r);
        if (t + Math.PI + Math.ceil((lo-t-Math.PI)/TAU)*TAU <= hi) min = Math.min(min, centre-r);
      }
    }
    if (turn && turn.slide && !path) {
      for (let k = 0; k < 3; k++) {
        const a = turn.slide.low[k]! * axis[k]!, b = turn.slide.high[k]! * axis[k]!;
        min += Math.min(a,b);
        max += Math.max(a,b);
      }
    }
    return [min, max];
  }
  const limits = axes.map(axis => project(axis, span));
  const centre = limits.map(([a,b]) => ((a+b)/2).toFixed(3));
  return { s, name: s.part.name, span, pose, project, limits, label: s.part.name + '@' + centre.join(',') };
}

/** A separating axis is valid only when it separates the entire swept
 * intervals on both sides. Otherwise bisect the longer interval. Treat
 * an unresolved contact as a failure. Independent holds are covered too. */
export function apart(a: Piece, b: Piece, x = a.span, y = b.span, depth = 0): boolean {
  if (a.limits.some((lim, i) => far(lim, b.limits[i]!))) return true;
  if (depth && axes.some(axis => far(a.project(axis, x), b.project(axis, y)))) return true;
  const u = (x[0]+x[1])/2, v = (y[0]+y[1])/2, hint: { axis?: XYZ } = {};
  if (gapBetween(a.s, a.pose(u), b.s, b.pose(v), Infinity, hint) < -tolerance || !hint.axis) return false;
  const length = Math.hypot(...hint.axis), axis = hint.axis.map(n => n/length) as XYZ;
  if (far(a.project(axis, x), b.project(axis, y))) return true;
  if (depth === 24) return false;
  return x[1]-u >= y[1]-v
    ? apart(a,b,[x[0],u],y,depth+1) && apart(a,b,[u,x[1]],y,depth+1)
    : apart(a,b,x,[y[0],v],depth+1) && apart(a,b,x,[v,y[1]],depth+1);
}

const radius = (part: Piece) => {
  let high = 0, low = 0;
  for (let k = 0; k < 32; k++) {
    const t = TAU*k/32;
    const [u,v] = part.project([Math.cos(t), 0, Math.sin(t)], part.span);
    low = Math.max(low, u);
    high = Math.max(high, v);
  }
  return [low, high / Math.cos(Math.PI / 32)] as Span;
};

/** Extrema in model coordinates, including the full horizontal swing
 * of the carried head. Camera checks run over these same bounds. */
export function flightBoxes(model: Object3D) {
  const sweeps = machineSweeps(model)!;
  const pivot = model.getObjectByName('pivot');
  const carried = new Set(pivot ? partsOf(pivot) : []);
  return factorySolids(model).map(s => {
    const piece = travel(s, sweeps.get(s.part.name));
    const [x,y,z] = piece.limits as [Span,Span,Span];
    const r = carried.has(s.part) ? radius(piece)[1] : undefined;
    const min = new Vector3(r === undefined ? x[0] : -r, y[0], r === undefined ? z[0] : -r);
    const max = new Vector3(r ?? x[1], y[1], r ?? z[1]);
    return { mobile: s.part.mobile || r !== undefined, box: new Box3(min, max) };
  });
}

export function flightFaults(model: Object3D) {
  const sweeps = machineSweeps(model);
  if (!sweeps?.size) throw Error('Missing flight mechanism ' + model.name);
  const parts = factorySolids(model).map(s => travel(s, sweeps.get(s.part.name)));
  const failures = new Map<string, string>();
  // A fork carries its own local joints in a horizontal circle. Internal
  // gaps are independent of yaw. Against the base, enclose each convex
  // piece in an annulus bounded by 32 vertical planes and two end planes.
  const pivot = model.getObjectByName('pivot');
  const carried = new Set(pivot ? partsOf(pivot) : []);
  if (pivot) {
    const pedestal = parts.filter(p => !carried.has(p.s.part)).map(p => ({ p, r: radius(p) }));
    for (const piece of parts) if (carried.has(piece.s.part)) {
      const r = radius(piece);
      if (r[1] > .47 + tolerance) failures.set(piece.name + ' radius', piece.label + ' too wide ' + r[1]);
      for (const { p, r: fixed } of pedestal) {
        if (far(p.limits[1]!,piece.limits[1]!) || far(r,fixed)) continue;
        failures.set(piece.name + ' v ' + p.name, piece.label + ' / ' + p.label + ' across yaw');
      }
    }
  }
  const moving = parts.filter(p => p.s.part.mobile);
  const fixed = parts.filter(p => !p.s.part.mobile);
  for (const [i, a] of moving.entries()) {
    const [x,y,z] = a.limits as [Span,Span,Span];
    if (Math.max(-x[0],x[1],-z[0],z[1]) > .47 + tolerance || y[0] < .084 - tolerance)
      failures.set(a.name, a.label + ' outside deck ' + JSON.stringify(a.limits));
    for (const b of [...fixed, ...moving.slice(0,i)]) {
      if (a.name === b.name || carried.has(a.s.part) !== carried.has(b.s.part)) continue;
      const key = a.name + '/' + b.name;
      if (!failures.has(key) && !apart(a,b)) failures.set(key, a.label + ' / ' + b.label);
    }
  }
  if (new Set(moving.map(p => p.name)).size !== sweeps.size) throw Error('Invisible bearing');
  return [...failures.values()];
}
