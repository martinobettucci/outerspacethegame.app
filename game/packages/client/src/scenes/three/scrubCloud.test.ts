/** @verifies docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { scrubCloud } from './scrubCloud';

type Mist = T.Mesh<T.BufferGeometry, T.ShaderMaterial>;

function mistOf(root: T.Group): Mist {
  const found: Mist[] = [];
  root.traverse((node) => {
    if (node instanceof T.Mesh) found.push(node as Mist);
  });
  const mesh = found[0];
  if (!mesh || found.length !== 1) throw new Error('expected exactly one mesh');
  return mesh;
}

function valueOf(mesh: Mist, name: string): unknown {
  const entry = mesh.material.uniforms[name];
  if (!entry) throw new Error(`missing uniform ${name}`);
  return entry.value;
}

const pose = (mesh: Mist): string => JSON.stringify(mesh.material.uniforms);

describe('scrubCloud', () => {
  it('builds one roll centred on radius 3.2 with y from .48 to 1.1', () => {
    const { geometry, material } = mistOf(scrubCloud(7).root);
    expect(material).toBeInstanceOf(T.ShaderMaterial);
    const points = geometry.getAttribute('position');
    let minY = Infinity,
      maxY = -Infinity,
      minR = Infinity,
      maxR = -Infinity;
    for (let i = 0; i < points.count; i++) {
      const r = Math.hypot(points.getX(i), points.getZ(i));
      minY = Math.min(minY, points.getY(i));
      maxY = Math.max(maxY, points.getY(i));
      minR = Math.min(minR, r);
      maxR = Math.max(maxR, r);
    }
    expect(minY).toBeCloseTo(0.48, 5);
    expect(maxY).toBeCloseTo(1.1, 5);
    expect((minR + maxR) / 2).toBeCloseTo(3.2, 5);
    expect(minR).toBeGreaterThan(2.7);
  });

  it('is exactly transparent outside active progress', () => {
    const cloud = scrubCloud(7);
    const mesh = mistOf(cloud.root);
    for (const progress of [-1, 0, 1, 2, NaN]) {
      cloud.tick(5, 0.5, false);
      cloud.tick(5, progress, false);
      expect(valueOf(mesh, 'uMistFade')).toBe(0);
      expect(mesh.visible).toBe(false);
    }
  });

  it('fades at both ends and holds steady between them', () => {
    const cloud = scrubCloud(7);
    const mesh = mistOf(cloud.root);
    const fadeAt = (progress: number): number => {
      cloud.tick(5, progress, false);
      return valueOf(mesh, 'uMistFade') as number;
    };
    expect(fadeAt(0.04)).toBeGreaterThan(0);
    expect(fadeAt(0.04)).toBeLessThan(fadeAt(0.1));
    for (const progress of [0.2, 0.5, 0.8]) expect(fadeAt(progress)).toBe(1);
    expect(fadeAt(0.96)).toBeLessThan(fadeAt(0.9));
    expect(mesh.visible).toBe(true);
  });

  it('restores the same pose after a reload, whatever ran before', () => {
    const a = scrubCloud(42);
    const b = scrubCloud(42);
    for (let i = 0; i < 50; i++) a.tick(i * 0.37, i / 50, i % 2 === 0);
    a.tick(123.4, 0.6, false);
    b.tick(123.4, 0.6, false);
    expect(pose(mistOf(a.root))).toBe(pose(mistOf(b.root)));
    const other = scrubCloud(43);
    other.tick(123.4, 0.6, false);
    expect(pose(mistOf(other.root))).not.toBe(pose(mistOf(a.root)));
  });

  it('holds one pose while still', () => {
    const cloud = scrubCloud(9);
    const mesh = mistOf(cloud.root);
    cloud.tick(1, 0.4, true);
    const held = pose(mesh);
    cloud.tick(900, 0.6, true);
    expect(pose(mesh)).toBe(held);
    cloud.tick(900, 0.6, false);
    expect(pose(mesh)).not.toBe(held);
  });

  it('keeps wind forward, gentle and continuous across angle wraps', () => {
    const cloud = scrubCloud(3);
    const turn = valueOf(mistOf(cloud.root), 'uMistTurn') as T.Vector2;
    cloud.tick(0, 0.5, false);
    let last = turn.x;
    for (let s = 0.5; s <= 600; s += 0.5) {
      cloud.tick(s, 0.5, false);
      const step = Math.atan2(Math.sin(turn.x - last), Math.cos(turn.x - last));
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(0.02);
      last = turn.x;
    }
  });

  it('reuses its uniform objects between ticks', () => {
    const cloud = scrubCloud(3);
    const mesh = mistOf(cloud.root);
    const names = ['uMistTurn', 'uMistFront', 'uMistSeed'];
    const before = names.map((name) => valueOf(mesh, name));
    for (let i = 0; i < 20; i++) cloud.tick(i, i / 20, false);
    names.forEach((name, i) => expect(valueOf(mesh, name)).toBe(before[i]));
  });

  it('declares only prefixed shader inputs and leaves picking alone', () => {
    const cloud = scrubCloud(3);
    const { vertexShader, fragmentShader } = mistOf(cloud.root).material;
    const declared = [
      ...`${vertexShader}\n${fragmentShader}`.matchAll(
        /^\s*(?:uniform|varying|attribute)\s+\w+\s+(\w+)/gm,
      ),
    ];
    expect(declared.length).toBeGreaterThan(0);
    for (const match of declared) expect(match[1]).toMatch(/^[uv]Mist[A-Z]/);
    const ray = new T.Raycaster(new T.Vector3(3.2, 5, 0), new T.Vector3(0, -1, 0));
    expect(ray.intersectObject(cloud.root, true)).toHaveLength(0);
  });

  it('releases everything through traverse', () => {
    const cloud = scrubCloud(3);
    const mesh = mistOf(cloud.root);
    const gone = vi.fn();
    mesh.geometry.addEventListener('dispose', gone);
    mesh.material.addEventListener('dispose', gone);
    cloud.root.traverse((node) => {
      if (!(node instanceof T.Mesh)) return;
      (node as Mist).geometry.dispose();
      (node as Mist).material.dispose();
    });
    expect(gone).toHaveBeenCalledTimes(2);
  });
});
