/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O4-13 | docs/COMBAT.md §24 | docs/ANIMATION.md §11 | docs/DAT.md §14.53 | docs/DESIGN_SYSTEM_APP.md §14.73 | docs/MANUAL_PLAN.md §10.52 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
import * as T from 'three';
import type { OrbitalSite } from '@atg/shared';
import { celestial } from '../scenes/three/celestials';

/** One cirrus texture for the lifetime of a viewport, only while visualizing an
 * authorized world. Individual actor replacement cannot dispose that texture. */
export function cloudCover(redraw: () => void) {
  let closed = false;
  let texture: T.Texture | undefined;
  const loaded = { value: false };
  return {
    get() {
      if (closed) return undefined;
      if (!texture) {
        texture = new T.TextureLoader().load(
          '/generated/cirrus.webp',
          () => {
            if (!closed) {
              loaded.value = true;
              redraw();
            }
          },
          undefined,
          () => {
            /* Retain the chart's analytic weather. */
          },
        );
        texture.wrapS = texture.wrapT = T.MirroredRepeatWrapping;
        texture.userData.library = true;
      }
      return { map: texture, loaded };
    },
    dispose() {
      if (closed) return;
      closed = true;
      texture?.dispose();
      texture = undefined;
    },
  };
}
export type OrbitalWeather = ReturnType<typeof cloudCover>;

/** Intersect the planet facing the other actor. Separate the two directions
 * slightly on the visible surface. This is a diagram, never a site location.
 * Caller owns the vector. All distances are in the scope's world coordinates. */
export function surfaceEndpoint(
  out: T.Vector3,
  center: T.Vector3,
  other: T.Vector3,
  radius: number,
  outgoing: boolean,
) {
  if (!(radius > 0) || !Number.isFinite(radius)) return out.copy(center);
  const x = other.x - center.x,
    z = other.z - center.z;
  const distance = Math.hypot(x, z);
  if (!Number.isFinite(distance) || distance < 1e-8) return out.set(0, radius, 0).add(center);
  const offset = outgoing ? 0.32 : -0.32;
  return out
    .set((x - offset * z) / distance, 0.31, (z + offset * x) / distance)
    .normalize()
    .multiplyScalar(radius)
    .add(center);
}

export const sightRadius = (artificial: boolean) => (artificial ? 1.46 : 1.32);

export function planetSight(site: OrbitalSite, side: -1 | 1, ring: T.Object3D, weather?: OrbitalWeather, rate?: number) {
  const stand = new T.Group();
  stand.name = 'orbital-target';
  const globe = celestial(
    {
      ...site,
      bodyType: 'planet',
      flaring: false,
      starClass: null,
      starFuelType: null,
      annihilated: false,
      settled: true,
    },
    undefined,
    site.artificial ? undefined : weather?.get(),
    rate === undefined ? undefined : () => rate,
  );
  const radius = sightRadius(site.artificial);
  const ratio = radius / globe.radius;
  stand.position.set(side * 2.15, 0, -side * 0.89);
  globe.root.position.set(0, 0, 0);
  globe.root.scale.multiplyScalar(ratio);
  ring.position.y = -0.12;
  stand.add(globe.root, ring);
  const center = stand.position.clone();
  const edge = center.clone().add(new T.Vector3(-side * radius * 0.91, 0.15, side * radius * 0.34));
  function pose(
    clock: number,
    _recoil: number,
    _hit: number,
    _lost: boolean,
    still: boolean,
    camera?: T.Camera,
    height = 1,
  ) {
    if (!camera) return;
    const pixels = height * Math.abs(camera.projectionMatrix.elements[5] ?? 1) * 0.5;
    globe.tick(camera, still ? 0 : clock, ratio * stand.scale.x * pixels);
    ring.rotation.y = still ? 0 : clock * 0.032;
  }
  return {
    planet: true,
    sole: 0,
    tip: undefined,
    traverse: undefined,
    hitHeight: 0,
    stand,
    muzzle: edge.clone(),
    bow: edge,
    center,
    pose,
  };
}
