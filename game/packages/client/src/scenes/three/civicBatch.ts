/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import {
  BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh,
  Matrix3, Matrix4, Mesh, type Color, type Material, type Sphere,
} from 'three';

/** One changed span per stream. The renderer clears pending uploads
 * after the draw. Two updates before a draw must keep both spans. */
class Stream {
  readonly attr: BufferAttribute;
  private first = Infinity;
  private end = 0;
  constructor(n: number) {
    this.attr = new BufferAttribute(new Float32Array(n * 3),3).setUsage(DynamicDrawUsage);
  }
  mark(at: number, count: number) {
    this.first = Math.min(this.first,at);
    this.end = Math.max(this.end,at+count);
  }
  flush() {
    if (!this.end) return;
    const queued = this.attr.updateRanges[0];
    if (queued) {
      this.first = Math.min(this.first,queued.start);
      this.end = Math.max(this.end,queued.start+queued.count);
      this.attr.clearUpdateRanges();
    }
    this.attr.addUpdateRange(this.first,this.end-this.first);
    this.attr.needsUpdate = true;
    this.first = Infinity;
    this.end = 0;
  }
}

/** Small struts share one indexed skin. The detailed sheaves and eyes,
 * and the stationary rails remain instances. Both representations use
 * the original local coordinate systems and the very same joint poses. */
export class CivicBatch {
  readonly mesh: Mesh;
  private instances?: InstancedMesh;
  private skin?: { position: Stream; normal: Stream; color: Stream };
  private readonly rest: BufferAttribute;
  private readonly normals: BufferAttribute;
  private readonly pose: Float64Array;
  private readonly lift = new Matrix4();
  private readonly normal = new Matrix3();
  private moved = false;
  private painted = false;

  constructor(name: string, shape: BufferGeometry, material: Material, readonly count: number,
      bounds: Sphere, pack: boolean) {
    this.rest = shape.getAttribute('position') as BufferAttribute;
    this.normals = shape.getAttribute('normal') as BufferAttribute;
    this.pose = new Float64Array(16 * count).fill(NaN);
    if (pack) {
      const n = this.rest.count, total = n*count, g = new BufferGeometry();
      const position = new Stream(total), normal = new Stream(total), color = new Stream(total);
      color.attr.array.fill(1);
      g.setAttribute('position',position.attr);
      g.setAttribute('normal',normal.attr);
      g.setAttribute('color',color.attr);
      if (shape.index) {
        const src = shape.index.array, index = new (total >= 65535 ? Uint32Array : Uint16Array)(src.length*count);
        for (let i=0; i<count; i++) for (let j=0; j<src.length; j++)
          index[i*src.length+j] = src[j]! + n*i;
        g.setIndex(new BufferAttribute(index,1));
      }
      g.boundingSphere = bounds;
      const paint = material.clone();
      paint.vertexColors = true;
      this.mesh = new Mesh(g,paint);
      this.skin = { position, normal, color };
    } else {
      const drawing = new InstancedMesh(shape, material, count);
      drawing.instanceMatrix.setUsage(DynamicDrawUsage);
      drawing.instanceColor = new InstancedBufferAttribute(new Float32Array(count*3).fill(1),3);
      drawing.boundingSphere = bounds;
      this.instances = drawing;
      this.mesh = drawing;
    }
    this.mesh.name = name;
  }

  show(n: number) {
    if (this.instances) this.instances.count = n;
    else this.mesh.geometry.setDrawRange(0, n * (this.mesh.geometry.index?.count ?? this.rest.count*this.count) / this.count);
  }
  height(i: number) { return this.pose[16*i+13]!; }
  raise(i: number, y: number) {
    this.lift.fromArray(this.pose,i*16);
    this.lift.elements[13] = y;
    this.move(i,this.lift);
  }
  setColorAt(i: number, tint: Color) {
    this.tint(i,tint.r,tint.g,tint.b);
  }
  tint(i: number, r: number, g: number, b: number) {
    if (this.instances) {
      this.instances.instanceColor!.setXYZ(i,r,g,b);
      this.painted = true;
      return;
    }
    const { color } = this.skin!, count = 3*this.rest.count, start = i*count, a = color.attr.array;
    if (a[start] === Math.fround(r) && a[start+1] === Math.fround(g) && a[start+2] === Math.fround(b)) return;
    for (let j=start; j<start+count; j+=3) { a[j]=r; a[j+1]=g; a[j+2]=b; }
    color.mark(start,count);
  }

  move(i: number, transform: Matrix4) {
    const m = transform.elements, at = 16*i;
    let j = 0;
    while (j < 16 && m[j] === this.pose[at+j]) j++;
    if (j === 16) return;
    this.pose.set(m,at);
    if (this.instances) {
      this.instances.setMatrixAt(i,transform);
      this.moved = true;
      return;
    }
    const { position, normal } = this.skin!, count = this.rest.count*3, start = count*i;
    const raw = this.rest.array, dst = position.attr.array;
    for (let v=0; v<count; v+=3) {
      const x = raw[v]!, y = raw[v+1]!, z = raw[v+2]!;
      dst[start+v]   = m[0]*x + m[4]*y + m[8]*z + m[12];
      dst[start+v+1] = m[1]*x + m[5]*y + m[9]*z + m[13];
      dst[start+v+2] = m[2]*x + m[6]*y + m[10]*z + m[14];
    }
    position.mark(start,count);
    if (j >= 12) return; // translation only
    const n = this.normal.getNormalMatrix(transform).elements, axis = this.normals.array, out = normal.attr.array;
    for (let v=0; v<count; v+=3) {
      const x = axis[v]!, y = axis[v+1]!, z = axis[v+2]!;
      const u = n[0]*x+n[3]*y+n[6]*z, w = n[1]*x+n[4]*y+n[7]*z, h = n[2]*x+n[5]*y+n[8]*z;
      const k = 1/(Math.sqrt(u*u+w*w+h*h) || 1);
      out[start+v] = u*k;
      out[start+v+1] = w*k;
      out[start+v+2] = h*k;
    }
    normal.mark(start,count);
  }
  flush() {
    if (this.instances) {
      if (this.moved) this.instances.instanceMatrix.needsUpdate = true;
      if (this.painted) this.instances.instanceColor!.needsUpdate = true;
      this.moved = this.painted = false;
    } else {
      const { position, normal, color } = this.skin!;
      position.flush();
      normal.flush();
      color.flush();
    }
  }
}
