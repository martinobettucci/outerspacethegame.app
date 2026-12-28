/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { Box3, InstancedMesh, Matrix4, Mesh, Vector3, type Object3D } from 'three';
import { partsOf } from './jointSkin';

// Use on the mounted Y-up pair. Read precisely the triangles which are
// visible, including any indexed, skinned, instanced and posed pieces.
// Neither labels, colour, material ids nor draw order enter the comparison.
type Catalogue = Map<string, number[]>;
type Piece = { key: string; size: number; centre: Vector3 };
function register(list: Catalogue, edges: number[], pieces?: Piece[], sum?: Vector3) {
  if (!edges.length) return;
  edges.sort((a,b) => a-b);
  const size = edges.at(-1)!;
  // The multiset of lengths survives a turn or a relabelling of vertices.
  // Keep the size separately: ALL matching parts must use one scale.
  const key = edges.map(d => Math.round(1000 * d / size)).join(',');
  const like = list.get(key) ?? [];
  if (pieces && sum) pieces.push({ key, size, centre: sum.clone().divideScalar(edges.length) });
  like.push(size);
  list.set(key,like);
}

function collect(root: Object3D) {
  const solids: Catalogue = new Map(), faces: Catalogue = new Map(), points: number[] = [];
  const pieces: Piece[] = [], sum = new Vector3();
  const matrix = new Matrix4(), local = new Matrix4(), a = new Vector3(), b = new Vector3(), c = new Vector3();
  const u = new Vector3(), v = new Vector3();
  let segmented = true;
  let xx = 0, xz = 0, square = 0, cross = 0, area = 0;
  root.updateWorldMatrix(true,true);
  root.traverseVisible(mesh => {
    if (!(mesh instanceof Mesh)) return;
    const g = mesh.geometry;
    const parts = partsOf(mesh).filter(p => p.geometry === g);
    const count = g.index?.count ?? g.getAttribute('position').count;
    const vertex = (i: number) => g.index?.getX(i) ?? i;
    const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let i = 0; i < copies; i++) {
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(i,local);
        matrix.multiplyMatrices(mesh.matrixWorld,local);
      } else matrix.copy(mesh.matrixWorld);
      const edges: number[] = [];
      let j = 0;
      for (let k = 0; k < count; k += 3) {
        const first = vertex(k);
        while (j < parts.length && first >= parts[j]!.first + parts[j]!.count) {
          register(solids, edges, pieces, sum);
          sum.setScalar(0);
          edges.length = 0;
          j++;
        }
        mesh.getVertexPosition(first,a).applyMatrix4(matrix);
        mesh.getVertexPosition(vertex(k+1),b).applyMatrix4(matrix);
        mesh.getVertexPosition(vertex(k+2),c).applyMatrix4(matrix);
        const twice = u.subVectors(b,a).cross(v.subVectors(c,a)).length();
        if (!twice) continue;
        // Anchor the azimuth grid on the prevailing horizontal normals.
        // Area weighting survives a new triangulation. Squaring twice
        // also gives a direction when perpendicular walls cancel in
        // the first sum. Residual half and quarter turns divide the grid.
        const nx = u.x/twice, nz = u.z/twice;
        const real = nx*nx-nz*nz, imag = 2*nx*nz;
        xx += twice*real; xz += twice*imag;
        square += twice*(real*real-imag*imag); cross += twice*2*real*imag;
        area += twice;
        points.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
        const triangle = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)];
        register(faces,triangle);
        if (parts.length) { edges.push(...triangle); sum.add(a).add(b).add(c); }
        else segmented = false;
      }
      register(solids, edges, pieces, sum);
      sum.setScalar(0);
    }
  });
  if (!points.length) throw Error('Shape has no visible surface');
  const yaw = Math.hypot(xx,xz) > area*1e-5 ? -Math.atan2(xz,xx)/2 :
    Math.hypot(square,cross) > area*1e-5 ? -Math.atan2(cross,square)/4 : 0;
  return { pieces, solids: segmented ? solids : undefined, faces, points, yaw };
}

/** A cropped copy is still a copy. Count one-to-one matches as a share
 * of the smaller set. An untagged kit falls back to triangle-sized parts. */
function commonParts(a: Catalogue, b: Catalogue) {
  const count = (list: Catalogue) => [...list.values()].reduce((n,l) => n + l.length, 0);
  const possible = Math.min(count(a),count(b));
  const candidates = new Map<number, number>();
  const pairs: [number[],number[]][] = [];
  for (const [key,x] of a) {
    const y = b.get(key);
    if (!y) continue;
    x.sort((p,q) => p-q);
    y.sort((p,q) => p-q);
    pairs.push([x,y]);
    // Vote by multiplicity without expanding the product of repeated bolts.
    const n = Math.min(x.length,y.length);
    for (let i = 0; i < n; i++) {
      const ratio = x[Math.floor(i*x.length/n)]! / y[Math.floor(i*y.length/n)]!;
      const bin = Math.round(Math.log(ratio)*400);
      candidates.set(bin,1 + (candidates.get(bin) ?? 0));
    }
  }
  let best = 0;
  for (const [bin] of [...candidates].sort((a,b) => b[1]-a[1]).slice(0,12)) {
    const scale = Math.exp(bin / 400);
    let common = 0;
    for (const [x,y] of pairs) {
      let i = 0, j = 0;
      while (i < x.length && j < y.length) {
        const ratio = x[i]! / (y[j]! * scale);
        if (ratio < .997) i++;
        else if (ratio > 1.003) j++;
        else { common++; i++; j++; }
      }
    }
    best = Math.max(common, best);
  }
  return possible ? best / possible : 0;
}

const side = 48, turns = 24;
// A binary orthographic projection of every triangle, including narrow
// gaps and open bays. Centre each view and fit a square with uniform zoom.
function outline(vertices: number[], yaw: number, tilt: number) {
  const u = Math.cos(yaw), v = Math.sin(yaw), c = Math.cos(tilt), s = Math.sin(tilt);
  const xy = new Float64Array(vertices.length / 3 * 2);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0, j = 0; i < vertices.length; i+=3) {
    const x = vertices[i]!, y = vertices[i+1]!, z = vertices[i+2]!;
    const a = u*x - v*z, b = c*y - s*(v*x + u*z);
    xy[j++] = a; xy[j++] = b;
    minX = Math.min(a,minX); maxX = Math.max(a,maxX);
    minY = Math.min(b,minY); maxY = Math.max(b,maxY);
  }
  const scale = (side-2) / Math.max(maxX-minX, maxY-minY);
  const x = (side-1 - scale*(minX+maxX))/2, y = (side-1 - scale*(minY+maxY))/2;
  const mask = new Uint8Array(side*side);
  for (let j = 0; j < xy.length; j += 6) {
    const ax = x + xy[j]!*scale, ay = y + xy[j+1]!*scale;
    const bx = x + xy[j+2]!*scale, by = y + xy[j+3]!*scale;
    const cx = x + xy[j+4]!*scale, cy = y + xy[j+5]!*scale;
    const det = (bx-ax)*(cy-ay) - (by-ay)*(cx-ax);
    if (Math.abs(det) < 1e-10) continue;
    const low = Math.ceil(Math.min(ax,bx,cx)), high = Math.floor(Math.max(ax,bx,cx));
    const top = Math.floor(Math.max(ay,by,cy));
    for (let q = Math.ceil(Math.min(ay,by,cy)); q <= top; q++) {
      for (let p = low; p <= high; p++) {
        if (mask[q*side+p]) continue;
        const f = ((p-ax)*(cy-ay)-(q-ay)*(cx-ax))/det;
        const g = ((q-ay)*(bx-ax)-(p-ax)*(by-ay))/det;
        if (f >= -1e-8 && g >= -1e-8 && f+g <= 1+1e-8) mask[q*side+p] = 1;
      }
    }
  }
  return mask;
}

type Shape = ReturnType<typeof collect>;
function silhouette(a: Shape, b: Shape) {
  const views = ({points,yaw}: Shape) => Array.from({ length: turns }, (_, i) =>
    [0,Math.PI/6].map(tilt => outline(points,yaw+2*Math.PI*i/turns,tilt)));
  const x = views(a), y = views(b);
  let best = 0;
  // One common turn must match all azimuths and both elevations.
  for (let offset = 0; offset < turns; offset++) {
    let both = 0, either = 0;
    for (let i = 0; i < turns; i++) for (let t = 0; t < 2; t++) {
      const left = x[i]![t]!, right = y[(i+offset)%turns]![t]!;
      for (let j = 0; j < left.length; j++) {
        both += left[j]! & right[j]!;
        either += left[j]! | right[j]!;
      }
    }
    if (either) best = Math.max(best, both/either);
  }
  return best;
}

// A second plinth, a different tank or extra cases can hide a copied
// working assembly in the overall scores. Use pairs of rare solids as
// landmarks. One upright similarity must carry the other centres as well
// as their edge lengths. A row of identical fasteners cannot qualify.
function repeatedAssembly(a: Shape, b: Shape) {
  const count = Math.min(a.pieces.length, b.pieces.length);
  if (!a.solids || !b.solids || count < 24) return false;
  const byShape = new Map<string, Piece[]>();
  for (const p of a.pieces) {
    const group = byShape.get(p.key) ?? [];
    group.push(p);
    byShape.set(p.key, group);
  }
  const landmarks = b.pieces.flatMap(p => {
    const group = byShape.get(p.key);
    if (!group || group.length > 2 || b.solids!.get(p.key)!.length > 2) return [];
    return group.map(q => ({ a: q.centre, b: p.centre, scale: q.size / p.size }));
  });
  const span = (s: Shape) => new Box3().setFromPoints(s.pieces.map(p => p.centre)).getSize(new Vector3()).length();
  const diameter = span(a), size = span(b);
  const x = new Vector3(), y = new Vector3(), test = new Vector3(), up = new Vector3(0, 1, 0);
  for (const [i, p] of landmarks.entries()) for (let j = 0; j < i; j++) {
    const q = landmarks[j]!;
    if (Math.abs(q.scale / p.scale - 1) > .003) continue;
    x.subVectors(q.a, p.a);
    y.subVectors(q.b, p.b).multiplyScalar(p.scale);
    if (Math.hypot(x.x, x.z) < diameter * .12) continue;
    const turn = Math.atan2(y.z, y.x) - Math.atan2(x.z, x.x);
    if (x.distanceTo(y.applyAxisAngle(up, turn)) > diameter * .0001) continue;
    const used = new Set<Piece>(), kinds = new Set<string>(), box = new Box3();
    for (const s of b.pieces) {
      const group = byShape.get(s.key);
      if (!group) continue;
      test.subVectors(s.centre, p.b).multiplyScalar(p.scale).applyAxisAngle(up, turn).add(p.a);
      const hit = group.find(t => !used.has(t) && Math.abs(t.size / (s.size * p.scale) - 1) < .003 &&
        t.centre.distanceTo(test) < diameter * .0001);
      if (hit) { used.add(hit); kinds.add(hit.key); box.expandByPoint(hit.centre); }
    }
    if (used.size >= Math.max(24, count * .2) && kinds.size >= 6 &&
      box.getSize(x).length() >= Math.min(diameter, size * p.scale) * .35) return true;
  }
  return false;
}

/** Reusable check for a placed building and its mounted inspection machine.
 * Either extensive reuse or a near-identical outline requires a new process. */
export function compareShapes(building: Object3D, machinery: Object3D) {
  const a = collect(building), b = collect(machinery);
  const common = a.solids && b.solids ? commonParts(a.solids,b.solids) : commonParts(a.faces,b.faces);
  const shape = silhouette(a,b);
  const assembly = common >= .2 && repeatedAssembly(a, b);
  return { common, silhouette: shape, assembly, copy: common >= .72 || shape >= .88 || assembly };
}

/** A level keeps the parts of the one below and adds a stage. It counts as the
 * same machine when hardly any solid is new, or when its outline, seen from
 * all around at one scale, has not changed enough to be noticed. */
export function compareLevels(lower: Object3D, upper: Object3D) {
  const a = collect(lower), b = collect(upper);
  const old = new Map([...a.solids ?? a.faces].map(([key, sizes]) => [key, sizes.length]));
  let total = 0, added = 0;
  for (const [key, sizes] of b.solids ?? b.faces) {
    total += sizes.length;
    added += Math.max(0, sizes.length - (old.get(key) ?? 0));
  }
  const shape = silhouette(a, b), fresh = added / total;
  return { fresh, silhouette: shape, same: fresh < .03 || shape >= .97 };
}
