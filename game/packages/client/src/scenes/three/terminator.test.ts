/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { terminator } from './terminator';

type View = ReturnType<typeof terminator>;

function parts(view: View) {
  const mesh = view.root.children[0];
  if (!(mesh instanceof T.Mesh)) throw new Error('expected a mesh');
  const geometry: unknown = mesh.geometry;
  const material: unknown = mesh.material;
  if (!(geometry instanceof T.PlaneGeometry)) throw new Error('expected a plane');
  if (!(material instanceof T.ShaderMaterial)) throw new Error('expected a shader');
  return { mesh, geometry, material };
}

function snapshot(view: View): string {
  const { uniforms } = parts(view).material;
  return JSON.stringify(Object.entries(uniforms).map(([name, uniform]) => [name, uniform.value]));
}

function phaseOf(view: View): number {
  const value: unknown = parts(view).material.uniforms['uPhase']?.value;
  if (typeof value !== 'number') throw new Error('expected a numeric phase');
  return value;
}

describe('terminator', () => {
  it('contains exactly one 160 by 160 plane at y = -12', () => {
    const { root } = terminator(1);
    const { mesh, geometry } = parts(terminator(1));
    let meshes = 0;
    root.traverse((object) => {
      if (object instanceof T.Mesh) meshes += 1;
    });

    expect(root).toBeInstanceOf(T.Group);
    expect(root.children).toHaveLength(1);
    expect(meshes).toBe(1);
    expect(geometry.parameters.width).toBe(160);
    expect(geometry.parameters.height).toBe(160);
    expect(mesh.position.toArray()).toEqual([0, -12, 0]);
  });

  it('faces +Y, lies flat and centres its uv below the platform', () => {
    const view = terminator(1);
    const { mesh, geometry, material } = parts(view);
    view.root.updateMatrixWorld(true);

    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const uv = geometry.getAttribute('uv');
    const point = new T.Vector3();
    const direction = new T.Vector3();

    for (let i = 0; i < position.count; i += 1) {
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      direction.fromBufferAttribute(normal, i).transformDirection(mesh.matrixWorld);
      expect(point.y).toBeCloseTo(-12, 6);
      expect(point.x).toBeCloseTo((uv.getX(i) - 0.5) * 160, 6);
      expect(point.z).toBeCloseTo((0.5 - uv.getY(i)) * 160, 6);
      expect(direction.y).toBeCloseTo(1, 6);
    }
    expect(material.side).toBe(T.FrontSide);
  });

  it('is deterministic per seed and varies between seeds', () => {
    expect(snapshot(terminator(42))).toBe(snapshot(terminator(42)));
    expect(snapshot(terminator(42))).not.toBe(snapshot(terminator(43)));
    expect(snapshot(terminator(0.25))).not.toBe(snapshot(terminator(0.75)));
  });

  it('places finite storms on the unit sphere', () => {
    const storms: unknown = parts(terminator(9)).material.uniforms['uStorms']?.value;
    if (!Array.isArray(storms)) throw new Error('expected storms');

    expect(storms).toHaveLength(6);
    for (const storm of storms as unknown[]) {
      if (!(storm instanceof T.Vector4)) throw new Error('expected a Vector4');
      expect(Math.hypot(storm.x, storm.y, storm.z)).toBeCloseTo(1, 6);
      expect(storm.w).toBeGreaterThan(0);
    }
  });

  it('animates from absolute time, independent of call history', () => {
    const a = terminator(7);
    const b = terminator(7);
    a.tick(3, false);
    const early = phaseOf(a);
    a.tick(12, false);
    b.tick(12, false);

    expect(early).toBeGreaterThan(0);
    expect(phaseOf(a)).toBeGreaterThan(early);
    expect(snapshot(a)).toBe(snapshot(b));
  });

  it('loops seamlessly and only changes the phase', () => {
    const view = terminator(7);
    const { mesh, material } = parts(view);
    const seedBefore: unknown = material.uniforms['uSeed']?.value;
    view.tick(10, false);
    const first = phaseOf(view);
    view.tick(1210, false);

    expect(phaseOf(view)).toBeCloseTo(first, 10);
    expect(material.uniforms['uSeed']?.value).toBe(seedBefore);
    expect(mesh.position.y).toBe(-12);
  });

  it('resets when still, stays inert, then resumes', () => {
    const view = terminator(7);
    const opening = snapshot(view);
    view.tick(25, false);
    expect(snapshot(view)).not.toBe(opening);

    for (const seconds of [25, 26, 9999]) {
      view.tick(seconds, true);
      expect(snapshot(view)).toBe(opening);
    }

    view.tick(25, false);
    expect(snapshot(view)).not.toBe(opening);
    view.tick(0, false);
    expect(snapshot(view)).toBe(opening);
  });

  it('keeps instances independent and tolerates invalid time', () => {
    const a = terminator(7);
    const b = terminator(7);
    a.tick(30, false);
    expect(phaseOf(b)).toBe(0);

    a.tick(Number.NaN, false);
    expect(phaseOf(a)).toBe(0);
    a.tick(Number.POSITIVE_INFINITY, false);
    expect(phaseOf(a)).toBe(0);
  });

  it('owns its tone mapping and uses the renderer output colour space', () => {
    const { material } = parts(terminator(1));
    expect(material.toneMapped).toBe(false);
    expect(material.fragmentShader).toContain('toneMap(color)');
    expect(material.fragmentShader).toContain('#include <colorspace_fragment>');
  });
});
