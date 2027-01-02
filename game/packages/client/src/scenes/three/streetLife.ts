/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O1-72 | docs/DAT.md §14.82 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import { portService } from './workingPorts';
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import type { SurfaceWorld } from '../settlement';
import { disposeTree } from './atelier';
import type { SkyLook } from './sky/skyLook';
import { streetShelter } from './streetShelter';
import { boulevards } from './boulevards';
import { microFleet } from './microFleet';
import { journey, roadMap } from './trafficRoutes';
import { workYards } from './workYards';
import { inhabitedLots } from './siteActivity';
import type { Point, Site } from './streetTypes';

/** Roads are rebuilt for a change of footprint. Loads can change often
 * without invalidating paving, indexed meshes, perspective or selection. */
export function streetLife(
  scene: T.Scene,
  plots: readonly Point[],
  seed: number,
  finish?: (road: T.Group) => void,
  natural = true,
  light = false,
) {
  const pavement = new T.Group();
  pavement.name = 'Town services';
  const fleet = microFleet();
  const ports = portService(pavement, seed);
  pavement.add(fleet.root);
  scene.add(pavement);
  let stops: ReturnType<typeof streetShelter> | undefined;
  let roadway: ReturnType<typeof boulevards> | undefined;
  let routes: ReturnType<typeof roadMap> | undefined;
  let flow: ReturnType<typeof journey> | undefined;
  let yards: ReturnType<typeof workYards> | undefined;
  let plan = '',
    employment = '',
    residents = -1,
    activity = 0;
  let clock = 0,
    previous: number | undefined,
    wasStill = false;

  function reconcile(planet: SurfaceWorld) {
    const sites: Site[] = inhabitedLots(planet, plots);
    ports.update(sites, planet.buildings);
    const shape = sites.map((s) => s.id).join('-');
    const changes = sites.map((s) => s.use + s.load + (s.drawOff ? '/tap' : '')).join(',');
    const people = planet.population <= 0 ? 0 : Math.min(1200, Math.ceil(planet.population / 10) * 10);
    if (shape === plan && changes === employment && residents === people) return;
    if (shape !== plan || !routes) {
      if (roadway) disposeTree(roadway.root);
      routes = roadMap(sites);
      roadway = boulevards(routes, seed);
      if (natural) {
        stops = streetShelter(routes, sites, light);
        roadway.root.add(stops.root);
      }
      pavement.add(roadway.root);
      finish?.(roadway.root);
    }
    if (!yards || changes !== employment || shape !== plan) {
      if (yards) disposeTree(yards.root);
      yards = workYards(sites, seed);
      pavement.add(yards.root);
    }
    activity = sites.reduce((total, s) => total + s.load, 0) / Math.max(1, sites.length);
    flow = journey(routes, sites, people, seed);
    plan = shape;
    employment = changes;
    residents = people;
  }

  function tick(t: number, still: boolean, look?: SkyLook, seconds = t) {
    if (!still && !wasStill && previous !== undefined) clock += Math.min(0.2, Math.max(0, t - previous));
    wasStill = still;
    previous = t;
    roadway?.tick(clock, activity, look?.roadLights);
    stops?.tick(seconds, still, residents > 0 && activity > 0, look);
    ports.tick(clock, still);
    yards?.tick(clock, still);
    const trips = flow?.tick(clock);
    if (trips) fleet.tick(trips, clock);
  }
  return { reconcile, tick };
}
