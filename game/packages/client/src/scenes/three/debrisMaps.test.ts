/** @spec docs/BACKLOG.md#O1-75 | docs/DAT.md §14.113 | docs/DESIGN_SYSTEM_APP.md §14.130 */
/** @verifies docs/BACKLOG.md#O1-75 | docs/DAT.md §14.113 | docs/DESIGN_SYSTEM_APP.md §14.130 | docs/ASSET_PIPELINE.md §10 */
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { debrisFamilies, type DebrisFamily } from '../debrisField';
import { driftWreckage } from './driftWreckage';
import { paintSurface, SurfaceLibrary } from './surfaces';
import { WreckForge } from './wreckForge';

const cells = 'debris/solar-cells',
  slag = 'debris/cooled-slag',
  nozzle = 'debris/burnt-nozzle',
  steel = 'debris/scratched-corrugated-steel',
  plating = 'debris/torn-plating';

const meshesOf = (family: DebrisFamily) => {
  const found: T.InstancedMesh[] = [];
  driftWreckage(3, 5000, family).root.traverse((o) => {
    if (o instanceof T.InstancedMesh) found.push(o);
  });
  return found;
};

/** Surfaces of each mesh, with the draws and triangles counted on the models
 * that wore the hull maps: the painted maps add neither. */
const worn: Record<DebrisFamily, { triangles: number; centre: string[]; pieces: string[] }> = {
  hull: { triangles: 13_572, centre: ['alloy', plating, 'service'], pieces: ['alloy', plating, 'service'] },
  cargo: { triangles: 15_964, centre: ['alloy', steel, 'service'], pieces: [steel, steel, steel] },
  engine: { triangles: 15_192, centre: ['alloy', nozzle], pieces: [nozzle, 'alloy', 'alloy'] },
  solar: { triangles: 17_026, centre: ['alloy', 'ceramic', cells], pieces: [cells, 'alloy', 'ceramic'] },
  slag: { triangles: 14_576, centre: [slag, plating], pieces: [slag, plating, plating] },
};

describe('painted debris maps', () => {
  it.each(debrisFamilies)('%s wears its maps with the same draws and triangles', (family) => {
    const meshes = meshesOf(family),
      want = worn[family];
    expect(meshes.filter((m) => m.name === 'centre').map((m) => m.userData.skin).sort()).toEqual([...want.centre].sort());
    expect(meshes.filter((m) => m.name !== 'centre').map((m) => m.userData.skin)).toEqual(want.pieces);
    expect(meshes.reduce((sum, m) => sum + (m.geometry.getAttribute('position').count / 3) * m.count, 0)).toBe(want.triangles);
    for (const mesh of meshes) expect(Object.keys(mesh.geometry.attributes).sort()).toEqual(['color', 'normal', 'position', 'uv']);
  });

  it('leaves slag, nozzle and whole panels in the colours of their painting', () => {
    const painted = debrisFamilies
      .flatMap(meshesOf)
      .filter((m) => [slag, nozzle].includes(m.userData.skin) || (m.userData.skin === cells && m.name === 'centre'));
    expect(painted.length).toBeGreaterThan(3);
    for (const mesh of painted) {
      const c = mesh.geometry.getAttribute('color');
      // Soot darkens a break, so only the hue has to stay neutral.
      for (let i = 0; i < c.count; i++) {
        expect(c.getY(i)).toBeCloseTo(c.getX(i), 5);
        expect(c.getZ(i)).toBeCloseTo(c.getX(i), 5);
      }
    }
  });

  it('puts one painted cell, and no more, on each cell of a wing', () => {
    const uv = meshesOf('solar').find((m) => m.name === 'centre' && m.userData.skin === cells)!.geometry.getAttribute('uv');
    const grid = new Set<string>();
    let widest = 0;
    for (let face = 0; face < uv.count; face += 3) {
      const u = [0, 1, 2].map((k) => uv.getX(face + k) * 6),
        v = [0, 1, 2].map((k) => uv.getY(face + k) * 6);
      const i = Math.floor(Math.min(...u) + 0.02),
        j = Math.floor(Math.min(...v) + 0.02);
      expect(Math.max(...u)).toBeLessThanOrEqual(i + 1);
      expect(Math.max(...v)).toBeLessThanOrEqual(j + 1);
      widest = Math.max(widest, Math.max(...u) - Math.min(...u));
      grid.add(i + ':' + j);
    }
    expect(widest).toBeGreaterThan(0.9);
    // Whole, cracked and holed cells all show.
    expect(grid.size).toBeGreaterThan(20);
  });

  it('carries a laid-out map through placement and dents', () => {
    const k = new WreckForge();
    k.warp = (v) => {
      v.y += v.x * v.x;
    };
    k.at([2, 1, 0], [0, 1, 0]).box([1, 1, 1], { tint: 0xffffff, skin: steel }, [0, 0, 0], [0, 0, 0], (p) => [p.x + 10, p.y + 20]);
    k.box([1, 1, 1], { tint: 0xffffff, skin: steel }, [3, 0, 0]);
    const [plate] = k.finish(1),
      uv = plate!.geometry.getAttribute('uv');
    const laid = Array.from({ length: 36 }, (_, i) => [uv.getX(i), uv.getY(i)]);
    for (const [u, v] of laid) {
      expect(Math.abs(u! - 10)).toBeCloseTo(0.5, 5);
      expect(Math.abs(v! - 20)).toBeCloseTo(0.5, 5);
    }
    // The second box keeps the flat projection.
    expect(Math.abs(uv.getX(40))).toBeLessThan(8);
  });

  it('shows a plain stand-in colour when a painting does not arrive', async () => {
    const paths: string[] = [];
    vi.spyOn(T.TextureLoader.prototype, 'loadAsync').mockImplementation(async (path) => {
      paths.push(path);
      throw new Error('offline');
    });
    try {
      const scene = new T.Scene();
      const make = (skin: typeof cells | typeof slag | typeof nozzle | typeof steel | typeof plating) => {
        const mesh = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ vertexColors: true }));
        paintSurface(mesh, skin);
        scene.add(mesh);
        return mesh;
      };
      const own = [cells, slag, nozzle].map((skin) => make(skin as typeof cells)),
        tinted = [steel, plating].map((skin) => make(skin as typeof steel));
      const before = own.map((m) => m.material.color.clone());
      // White vertices must not leave a white wreck.
      for (const colour of before) expect(Math.max(colour.r, colour.g, colour.b)).toBeLessThan(0.3);
      for (const mesh of tinted) expect(mesh.material.color.getHex()).toBe(0xffffff);
      const library = new SurfaceLibrary(scene);
      await library.ready;
      await library.ready;
      expect(own.map((m) => m.material.color)).toEqual(before);
      for (const mesh of [...own, ...tinted]) expect(mesh.material.map).toBeNull();
      for (const skin of [cells, slag, nozzle, steel, plating])
        expect(paths.filter((p) => p === `/generated/${skin}.webp`)).toHaveLength(1);
      library.dispose();
    } finally {
      vi.restoreAllMocks();
    }
  });
});
