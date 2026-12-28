/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DAT.md §14.91 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §10.91 */
/** @spec docs/BACKLOG.md#O1-72 | docs/COMBAT.md §26 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/DAT.md §14.82 */
/** @spec docs/BACKLOG.md#O4-19 | docs/COMBAT.md §§4, 26 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
import * as T from 'three';
import { fieldTown } from './fieldTown';
import type { CombatAltitude, CombatTerrain, CombatWatch } from '@atg/shared';
import { Atelier, disposeTree, paint as alloy, seedOf } from '../scenes/three/atelier';
import { battleRange, weaponRanges, type BattleRange, type OrbitGround } from './battleRange';
import { landingSpots } from './rangeView';
import { coastline } from '../scenes/three/landscape';
import { quayFloor } from '../scenes/three/quay';
import { lightWeather } from '../scenes/three/sky/wind';
import { ocean } from '../scenes/three/ocean';
import type { SkyLook } from '../scenes/three/sky/skyLook';
import { orbitalPlatform, deckScale } from '../scenes/three/orbitalPlatform';
import {
  colonyGrid,
  disposeClimate,
  geology,
  reliefField,
  scanClimate,
  type Climate,
  type Topography,
} from '../scenes/three/planetRelief';

export interface BattleField {
  id: string;
  /** The field on the live monitor. The study camera of one unit has none. */
  range?: BattleRange;
  /** The world under a fight between ships. */
  orbit?: OrbitGround;
  terrain?: CombatTerrain;
  altitude?: CombatAltitude;
  posts?: string[];
  rate?: number;
}
export function localField(
  battle: CombatWatch,
  rate = 1,
  range = battleRange(battle),
  orbit?: OrbitGround,
): BattleField | undefined {
  if (battle.mode === 'duel') return orbit && { id: orbit.id, range: 'orbit', orbit, rate };
  return {
    id: battle.world?.id ?? 'unknown',
    range,
    terrain: battle.world?.terrain,
    altitude: battle.world?.altitude,
    rate,
    posts: battle.ground.filter((g) => weaponRanges(g.key).includes(range)).map((g) => g.id),
  };
}

export const fieldLevel = -1.24;
export function fieldHeight(
  field: BattleField,
  craft: boolean,
  scale: number,
  sole: number,
  status?: string,
) {
  if (!craft) return fieldLevel + 0.245 * scale;
  if (status === 'docked' || (status == null && field.altitude === 'landed'))
    return fieldLevel + sole * scale + 0.04;
  return field.altitude === 'landing' ? fieldLevel + sole * scale + 0.44 : 1.04;
}
export function fieldClimate(terrain?: { climate?: string | null }): Climate | undefined {
  const kind = terrain?.climate;
  return kind === 'cold' || kind === 'hot' || kind === 'temperate' || kind === 'poison' ? kind : undefined;
}
/** Only the local sovereign supplies an exact grid. Everyone else sees a
 * representative footprint for this size, independent of hidden buildings. */
export function fieldGrid(terrain?: CombatTerrain) {
  const plots = terrain?.plots;
  const count =
    plots && Number.isSafeInteger(plots) && plots <= 100
      ? plots
      : terrain?.size === 'l'
        ? 20
        : terrain?.size === 's'
          ? 9
          : 12;
  return colonyGrid(Math.max(count, terrain?.plan?.kind === 'survey' ? terrain.plan.buildings.length : 0));
}

/** A reinforced strip and generic blast revetments. The repeatable
 * geography is a location cue, never a set of hostile structure targets. */
export function landingStrip(seed: number, artificial: boolean) {
  const a = new Atelier(16, 3.8);
  const p = alloy;
  for (let i = 0; i < 24; i++) {
    const x = (i - 11.5) * 0.49;
    a.box(p.joint, [x, -0.048, -2.36], [0.489, 0.083, 1.04]);
    a.box(p.slate, [x, -0.019, -2.36], [0.476, 0.046, 0.74]);
    if (i % 2 === 0) a.box(p.frost, [x, 0.007, -2.36], [0.25, 0.006, 0.02]);
    for (const s of [-1, 1]) {
      a.box(p.steel, [x, -0.017, -2.36 + s * 0.436], [0.478, 0.05, 0.108]);
      a.box(p.ochre, [x, 0.008, -2.36 + s * 0.391], [0.46, 0.01, 0.025]);
      if (i % 3 === 0) a.lamp(p.blue, [x, 0.016, -2.36 + s * 0.46], [0.07, 0.017, 0.024]);
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const z = (i - 4.5) * 0.63 + 0.32;
      if (z < -1.66) continue;
      a.box(p.carbon, [s * 0.351, -0.025, z], [0.12, 0.066, 0.619]);
      a.box(p.slate, [s * 0.341, 0.003, z], [0.061, 0.014, 0.603]);
      if (i % 3 === 0) a.lamp(p.amber, [s * 0.35, 0.016, z], [0.057, 0.012, 0.08]);
    }
    for (let i = 0; i < 7; i++) {
      const x = s * (0.87 + 0.737 * i);
      const y = 0.18 + 0.029 * ((seed + i * 3) % 4);
      a.box(p.joint, [x, y * 0.5 - 0.065, -3.39], [0.724, y + 0.075, 0.48]);
      a.box(p.steel, [x, y - 0.012, -3.4], [0.704, 0.048, 0.5]);
      a.box(p.carbon, [x, y * 0.42, -3.137], [0.55, 0.137, 0.018]);
      for (const k of [-1, 1]) {
        a.box(p.slate, [x + k * 0.279, y * 0.43, -3.129], [0.11, y, 0.165], [0.16, 0, 0]);
        a.lamp(k < 0 ? p.amber : p.blue, [x + k * 0.21, y + 0.012, -3.22], [0.046, 0.026, 0.043]);
      }
      if (i % 3 === 0) {
        a.drum(p.steel, [x, y + 0.206, -3.43], 0.04, 0.42, 0.019, 8);
        a.lamp(p.amber, [x, y + 0.429, -3.43], [0.075, 0.062, 0.047]);
      }
    }
  }
  if (artificial) a.box(p.slate, [0, -0.116, 0], [12.25, 0.2, 9.3]);
  return a.finish('Colony · approach apron');
}

/** One landscape per mounted theater. The same seeds, height maps, normal
 * maps, shore, animated water and native biome are used in the builder. */
export function createBattlefield(
  field: BattleField,
  redraw: () => void,
  preview = false,
  landings: readonly number[] = [],
) {
  const root = new T.Group();
  root.name = 'Surface · ' + field.id;
  const grid = fieldGrid(field.terrain);
  const seed = seedOf(field.id);
  const climate = fieldClimate(field.terrain);
  const artificial = !!field.terrain?.artificial;
  const shade = geology[climate ?? 'cold'];
  const focused = preview ? field.posts?.[0] : undefined;
  const town = fieldTown(grid, field.terrain, field.posts ?? [], field.rate ?? 1, seed, !preview, field.range);
  const post = focused ? town.posts.find((p) => p.id === focused) : undefined;
  const scale = post ? 6.65 : Math.min(8.76 / Math.max(1, grid.cols), 7.26 / Math.max(1, grid.rows));
  const spots = landingSpots(grid, seed, artificial, landings, [...town.posts, ...town.piers], town.plot, town.rects);
  const globe = new T.Group();
  globe.scale.setScalar(scale);
  root.add(globe);
  globe.add(town.group);
  if (post) globe.position.set(-scale * post.x, -scale * post.y, -scale * post.z);
  else if (!field.terrain?.plan && (preview || !field.terrain)) root.add(landingStrip(seed, artificial));
  else globe.position.z = -0.66;
  root.position.y = fieldLevel;
  let retired = false;
  let surface: ReturnType<typeof coastline> | undefined;
  let scans: Topography | undefined;
  const deck = artificial ? orbitalPlatform(seed, true) : undefined;
  const light = lightWeather(globalThis.innerWidth, globalThis.innerHeight);
  const water = climate && !deck ? ocean(climate, light) : undefined;
  const mask = new T.Mesh(
    new T.PlaneGeometry(125, 125),
    new T.MeshStandardMaterial({
      color: climate === 'hot' ? 0x754533 : climate === 'temperate' ? 0x414c39 : 0x445667,
      roughness: 0.92,
    }),
  );
  mask.rotation.x = -Math.PI * 0.5;
  mask.receiveShadow = true;
  mask.position.y = -0.042;
  root.add(mask);
  if (deck) {
    deck.root.scale.setScalar(deckScale(grid.cols, grid.rows));
    globe.add(deck.root);
    mask.visible = false;
  } else if (climate && water) {
    globe.add(water.sea);
    const build = (maps?: Topography) => {
      if (retired) {
        disposeClimate(maps);
        return;
      }
      scans = maps;
      const land = coastline(grid, climate, seed, maps, town.plot, light);
      land.dig(floor);
      land.clear([...town.posts, ...(town.plot ? [town.plot] : []), ...spots]);
      // Both the shoal texture and the waves are addressed in plot space.
      water.chart(Math.max(grid.cols, grid.rows) + 6.65, relief);
      surface = land;
      globe.add(land.scenery);
      mask.visible = false;
      redraw();
    };
    // Around the artificial land the ground makes room, as on the colony.
    const floor = quayFloor(town.rects);
    const natural = reliefField(grid, seed, (x, z) => scans?.ground.sample(x, z) ?? 0.42, town.plot).height;
    const relief = (x: number, z: number) => Math.min(natural(x, z), floor?.(x, z) ?? Infinity);
    void scanClimate(climate).then(build, () => build());
  } else {
    // Old reports do not identify a planet. Use a neutral landing apron.
    const cross = new Atelier(12);
    for (let i = -8; i <= 8; i++) {
      cross.box(alloy.slate, [i * 1.32, -0.043, 0], [0.018, 0.012, 21]);
      cross.box(alloy.slate, [0, -0.043, i * 1.32], [21, 0.014, 0.018]);
    }
    root.add(cross.finish('Unidentified apron'));
  }
  const placed = (p: { x: number; y: number; z: number }) =>
    new T.Vector3(
      globe.position.x + p.x * scale,
      fieldLevel + globe.position.y + p.y * scale,
      globe.position.z + p.z * scale,
    );
  return {
    root,
    shade,
    /** Size of one plot, and so of everything that stands among them. */
    scale,
    post(id: string) {
      const p = town.posts.find((q) => q.id === id);
      return p && placed(p);
    },
    landing: (i: number) => spots[i] && placed(spots[i]!),
    /** Clear ground before the first row, for the marked firing area. */
    apron: (wing: number) => placed({ x: (2 * wing) / scale, y: 0, z: grid.rows / 2 + 0.45 }),
    /** Group of the plots, with the scale of the colony. */
    plots: globe,
    tick(
      clock: number,
      still: boolean,
      camera: T.Camera,
      sun: T.DirectionalLight,
      sky?: { look: SkyLook; heading: number; seconds?: number },
    ) {
      if (retired) return;
      const t = still ? 0 : clock;
      town.tick(t, still, sky?.look.lamps ?? 0, water?.surface);
      if (sky) {
        water?.weather(sky.look);
        surface?.weather(sky.look, sky.seconds ?? t, t, still);
      } else {
        surface?.sway?.tick(t, still);
        surface?.herd?.tick(t, still);
      }
      deck?.tick(t, 0.4, 0, still, 0);
      water?.update(sky?.seconds ?? t, camera, sun);
    },
    dispose() {
      if (retired) return;
      retired = true;
      town.dispose();
      surface?.sway?.dispose();
      // Materials and shader uniforms belong to this field alone.
      disposeTree(root);
    },
  };
}
