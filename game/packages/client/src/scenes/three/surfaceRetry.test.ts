/** @verifies docs/BACKLOG.md#O1-44 | docs/OVERHAUL.md §O1.44 | docs/ASSET_PIPELINE.md §10.11 | docs/DESIGN_SYSTEM_APP.md §14.66 | docs/DAT.md §14.45 | docs/MANUAL_PLAN.md §10.45 */
import { it, expect, vi } from 'vitest';
import * as T from 'three';
import { SurfaceLibrary } from './surfaces';

it('retries a lost colour plate while the chart still owns its missing copy', async () => {
  vi.useFakeTimers();
  const scope: T.Scene[] = [];
  const handles: SurfaceLibrary[] = [];
  let loads = 0,
    freed = 0;
  const draw = new Uint8ClampedArray(1024 * 1024 * 4).fill(119);
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({ drawImage: () => {}, getImageData: () => ({ data: draw }) }),
    }),
  });
  vi.spyOn(T.TextureLoader.prototype, 'loadAsync').mockImplementation(async (path) => {
    // Only the second request for the service finish succeeds.
    if (path === '/generated/service-panels.webp' && ++loads > 1) {
      const real = new T.Texture();
      real.addEventListener('dispose', () => freed++);
      return real;
    }
    throw new Error('test plate offline');
  });
  function open() {
    const scene = new T.Scene(),
      wall = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial());
    scope.push(scene);
    wall.userData.skin = 'service';
    scene.add(wall);
    const library = new SurfaceLibrary(scene);
    handles.push(library);
    return { library, wall };
  }
  try {
    const chart = open();
    await chart.library.ready;
    expect(chart.wall.material.map).toBeNull();
    const first = open(),
      second = open();
    await Promise.all([first.library.ready, second.library.ready]);
    expect(loads).toBe(2);
    expect(first.wall.material.map).toBeInstanceOf(T.Texture);
    expect(first.wall.material.map).not.toBe(second.wall.material.map);
    expect(first.wall.material.normalMap).toBeInstanceOf(T.DataTexture);
    first.library.dispose();
    second.library.dispose();
    await vi.runAllTimersAsync();
    expect(freed).toBe(0);
    chart.library.dispose();
    await vi.runAllTimersAsync();
    expect(freed).toBe(1);
  } finally {
    handles.forEach((l) => l.dispose());
    for (const s of scope)
      s.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.material.dispose();
          o.geometry.dispose();
        }
      });
    await vi.runAllTimersAsync();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});
