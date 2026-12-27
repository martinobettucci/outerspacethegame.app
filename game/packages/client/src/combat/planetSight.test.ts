/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 */
/** @verifies docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
import { describe, it, expect, vi } from 'vitest';
import * as T from 'three';
import { observedSky, worldSky, type RaidWorld } from '@atg/shared';
import { disposeTree } from '../scenes/three/atelier';
import { receiveSkies } from '../scenes/three/sky/skyClock';
import { cloudCover } from './planetSight';
import { surfaceFigure } from './encounter';
import { assembleActor } from './encounterActors';
import { shownRows, type Entry } from './fleet/formation';

const world: RaidWorld = {
  id: 'world',
  x: 110,
  y: 95,
  name: 'Calla',
  ownerName: 'Private',
  raidLock: null,
  occupyLock: null,
  appearance: { climate: 'temperate', size: 'm', artificial: false },
  buildings: [{ id: 'secret', key: 'depot', level: 2 }],
};
describe('O4.11 · orbital sights', () => {
  it('puts the town on the right side of the live target at seven on both extreme days', () => {
    const camera = new T.OrthographicCamera();
    const actor = assembleActor({ name: world.name, figure: surfaceFigure(world, 4) }, 1, true);
    const mesh = actor.stand.children[0]!.children[0] as T.Mesh<T.SphereGeometry, T.ShaderMaterial>;
    vi.useFakeTimers();
    try {
      for (const seed of ['private-114', 'private-637']) {
        const site = { id: world.id, climate: 'temperate', artificial: false, seed } as const;
        const atMs = (7 - worldSky(site, 0, 4).hour) * 900_000;
        vi.setSystemTime(atMs);
        receiveSkies(null);
        receiveSkies({ atMs, skies: { [site.id]: observedSky(worldSky(site, atMs, 4)) } }, 4);
        actor.pose(2, 0, 0, false, false, camera, 600);
        const light: T.Vector3 = mesh.material.uniforms.lightDir!.value;
        const home: T.Vector4 = mesh.material.uniforms.home!.value;
        const up = light.x * home.x + light.y * home.y + light.z * home.z;
        if (seed === 'private-114') expect(up).toBeLessThan(0);
        else expect(up).toBeGreaterThan(0);
      }
    } finally {
      receiveSkies(null);
      vi.useRealTimers();
      disposeTree(actor.stand);
    }
  });

  it('passes no building or owner identity to the detailed model and falls back when unknown', () => {
    expect(surfaceFigure()).toEqual({ kind: 'screen' });
    expect(surfaceFigure({ ...world, appearance: undefined })).toEqual({ kind: 'screen' });
    expect(surfaceFigure(world)).toEqual({
      kind: 'planet',
      site: { id: 'world', x: 110, y: 95, climate: 'temperate', size: 'm', artificial: false },
    });
  });
  it('keeps the selected ship and world when crowded, leaving their labels stable', () => {
    const units: Entry[] = Array.from({ length: 8 }, (_, i) => ({
      id: String(i),
      wing: 1,
      title: 'T',
      tag: 'B' + (i + 1),
      kind: 'Combat',
    }));
    expect(shownRows(units, '7').map((k) => k.id)).toEqual(['0', '1', '2', '3', '7']);
    const site: Entry = {
      id: 'surface',
      wing: 1,
      title: world.name,
      kind: 'Surface',
      tag: 'G',
      figure: surfaceFigure(world),
    };
    expect(shownRows([...units, site], '7').map((k) => k.id)).toEqual(['0', '1', '2', '7', 'surface']);
    expect(shownRows([...units, site], null).map((k) => k.id)).toEqual(['0', '1', '2', '3', 'surface']);
  });
  it.each(['temperate', 'hot', 'cold', 'poison'])(
    'rotates a %s world with its own local sun and preserves the center through a combat impact',
    (climate) => {
      const camera = new T.OrthographicCamera(-4, 4, 2, -2, 0.1, 80);
      camera.position.set(1, 4, 6);
      camera.lookAt(0, 0, 0);
      const actor = assembleActor(
        {
          name: world.name,
          figure: surfaceFigure({ ...world, appearance: { ...world.appearance!, climate } }),
        },
        1,
        true,
      );
      const origin = actor.stand.position.clone();
      const globe = actor.stand.children[0]!.children[0] as T.Mesh<T.SphereGeometry, T.ShaderMaterial>;
      expect(globe.geometry.type).toBe('SphereGeometry');
      actor.pose(2, 1, 1, false, false, camera, 600);
      const sun = globe.material.uniforms.lightDir!.value.clone();
      const rotation = globe.rotation.y;
      actor.pose(9, 0, 1, true, false, camera, 600);
      expect(globe.material.uniforms.lightDir!.value.equals(sun)).toBe(false);
      expect(globe.rotation.y).not.toEqual(rotation);
      expect(actor.stand.position).toEqual(origin);
      expect(actor.stand.visible).toBe(true);
      actor.pose(25, 1, 0, false, true, camera, 600);
      const still = globe.rotation.y;
      actor.pose(94, 1, 1, true, true, camera, 600);
      expect(globe.rotation.y).toEqual(still);
      const clean = vi.fn();
      globe.geometry.addEventListener('dispose', clean);
      disposeTree(actor.stand);
      expect(clean).toHaveBeenCalledOnce();
    },
  );
  it('assembles the floating habitat instead of an ocean when the public site is artificial', () => {
    const actor = assembleActor(
      {
        name: 'Ring',
        figure: surfaceFigure({ ...world, appearance: { size: 'm', climate: null, artificial: true } }),
      },
      1,
      true,
    );
    actor.pose(4, 0, 0, false, false, new T.OrthographicCamera(), 500);
    expect(actor.stand.name).toBe('orbital-target');
    expect(actor.stand.children[0]!.children[0]?.type).not.toEqual('Mesh');
    disposeTree(actor.stand);
  });
  it('reuses one cloud texture and ignores a late completion after disposal', () => {
    const redraw = vi.fn(),
      dispose = vi.fn();
    const map = new T.Texture();
    map.addEventListener('dispose', dispose);
    let done = () => {};
    const mock = vi.spyOn(T.TextureLoader.prototype, 'load').mockImplementation((_url, cb) => {
      done = () => cb?.(map);
      return map;
    });
    try {
      const cover = cloudCover(redraw);
      expect(cover.get()?.map).toBe(map);
      expect(cover.get()?.map).toBe(map);
      expect(mock).toHaveBeenCalledOnce();
      cover.dispose();
      cover.dispose();
      done();
      expect(dispose).toHaveBeenCalledOnce();
      expect(redraw).not.toHaveBeenCalled();
    } finally {
      mock.mockRestore();
    }
  });
});
