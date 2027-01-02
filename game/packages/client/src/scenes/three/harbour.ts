/** @spec docs/BACKLOG.md#O5-40 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.92 */
/** @spec docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
import { Group, type Scene } from 'three';
import type { PlanetDetail } from '../../api';
import { Atelier, coat, disposeTree, paint as p, seedOf, TAU } from './atelier';
import { airCargo, AIR_CARGO } from './airCargo';
import { cityWindows } from './cityWindows';
import type { SeaSurface } from './sky/swell';
import { kelvinWash } from './kelvinWash';
import { type Climate, type Field } from './planetRelief';
import { moorings } from './parcelLayout';
import { offRect, QUAY, quayPlots, quayRects, quayState } from './quay';
import { shoreLand } from '../lots';
import { shippingLanes, type HeightSampler } from './shippingLanes';
import { siteActivity } from './siteActivity';

type Reading = Parameters<typeof siteActivity>[1];
type Flight = ReturnType<typeof airCargo>;

// The front apron belongs to the docked hulls. The fast
// tenders have their own launch table above the roof of the terminal.
function freightDeck(climate: Climate) {
  const b = new Atelier(12, 3.55, climate);
  const y = AIR_CARGO.padHeight;
  for (const sign of [-1, 1]) {
    const x = sign * 0.081;
    b.beam(p.slate, [x, 0.131, 0], [x, y - 0.03, 0], 0.022, 0.014);
    b.beam(p.frost, [x, 0.21, 0], [0, y - 0.038, 0], 0.007);
    b.beam(p.brass, [x, 0.26, 0], [x, y - 0.026, sign * 0.074], 0.007);
    b.box(p.carbon, [x, y - 0.032, 0], [0.035, 0.021, 0.17]);
  }
  b.drum(p.slate, [0, y - 0.017, 0], 0.113, 0.022, 0.146, 12);
  b.drum(p.ochre, [0, y - 0.005, 0], 0.145, 0.005, 0.143, 12);
  b.drum(coat.concrete(p.frost), [0, y - 0.0015, 0], 0.125, 0.003, 0.125, 12);
  for (let i = 0; i < 8; i++) {
    const q = (i * TAU) / 8,
      x = Math.cos(q),
      z = Math.sin(q);
    b.box(p.pearl, [0.094 * x, y + 0.0005, 0.094 * z], [0.008, 0.001, 0.025], [0, -q, 0]);
    b.lamp(i % 2 ? p.ice : p.amber, [0.136 * x, y, 0.136 * z], [0.008, 0.005, 0.015], [0, -q, 0]);
  }
  return b.finish('express-apron');
}

const scenery = (group: Group) => {
  group.traverse((part) => {
    part.raycast = () => {};
  });
  return group;
};

export function harbour(
  scene: Scene,
  grid: Field,
  seed: number,
  climate: PlanetDetail['climate'],
  seaY: number,
  finish?: (group: Group) => void,
) {
  const root = new Group();
  root.name = 'harbour';
  scene.add(root);
  const streets = cityWindows(seed, grid.sites);
  root.add(scenery(streets.root));
  const loads = grid.sites.map(() => 0);
  let seabed: HeightSampler | undefined;
  let flotilla: ReturnType<typeof kelvinWash> | undefined;
  let landing: Group | undefined;
  let berth: { id: string; deck: Group; ship: Flight; load: number } | undefined;
  let piers = 0, cells = 0;
  const shore = quayPlots(grid);
  let demand = 0;
  let disposed = false;

  function chart() {
    if (!seabed || climate !== 'temperate') return;
    flotilla?.dispose();
    if (landing) disposeTree(landing);
    landing = undefined;
    const depth = seabed;
    const pylons = moorings(grid, false, piers), decks = quayRects(grid, cells);
    const lanes = shippingLanes(grid.cols, grid.rows, seed, (x, z) => {
      for (const post of pylons) {
        if (Math.abs(x - post.x) < 0.49 && Math.abs(z - post.z) < 0.49) return 0;
      }
      if (decks.some((deck) => offRect(deck, x, z) < QUAY.water)) return 0;
      return depth(x, z);
    });
    if (lanes.length) {
      // The wooden fenders stay inside the same sounded strip as the
      // launches. Set them to starboard of the last three berths.
      const quay = new Atelier(6);
      for (const { x, z, heading, span } of lanes) {
        const u = Math.sin(heading), v = -Math.cos(heading);
        for (const back of [.08, .5, .92]) {
          const px = x + (span - back) * u - .115 * v, pz = z + (span - back) * v + .115 * u;
          quay.drum(p.slate, [px, -.18, pz], .023, .62, .019, 6);
          quay.drum(p.ochre, [px, .113, pz], .022, .021, .022, 6);
        }
        quay.box(p.brass, [x + (span - .5) * u - .115 * v, .082, z + (span - .5) * v + .115 * u],
          [.085, .031, .97], [0, -heading, 0]);
      }
      landing = scenery(quay.finish('launch-moorings', true));
      landing.position.y = seaY;
      root.add(landing);
    }
    flotilla = kelvinWash(seed, lanes);
    flotilla.root.position.y = seaY;
    root.add(scenery(flotilla.root));
  }

  function retire() {
    if (!berth) return;
    berth.ship.dispose();
    disposeTree(berth.deck);
    berth = undefined;
  }

  function reconcile(reading: Reading) {
    if (disposed) return;
    let extra = 0;
    const land = shoreLand(reading.buildings), deck = quayState(land).cells;
    let served = 0,
      activity = 0;
    let selected: { id: string; index: number; load: number } | undefined;
    loads.fill(0);
    for (const b of reading.buildings) {
      const index = b.tileIndex;
      if (index === null) {
        if (b !== land) extra++;
        continue;
      }
      if (!grid.sites[index] && index - grid.sites.length >= deck) continue;
      const { load } = siteActivity(b, reading);
      if (index < loads.length) loads[index] = load;
      served++;
      activity += load;
      if (b.key !== 'spaceport' || b.status !== 'active' || !(load > 0)) continue;
      if (!selected || load > selected.load || (load === selected.load && index < selected.index))
        selected = { id: b.id, index, load };
    }
    if (extra !== piers || deck !== cells) {
      piers = extra;
      cells = deck;
      chart();
    }
    // A few hundred residents can run a launch. Whole flotillas need a busy coast.
    demand = served
      ? (Math.min(1, Math.sqrt(Math.max(0, reading.population) / 600)) * activity) / served
      : 0;
    if (landing) landing.visible = demand > 0;
    if (berth && berth.id !== selected?.id) retire();
    if (!selected) return;
    if (!berth) {
      const deck = freightDeck(climate);
      finish?.(deck);
      const ship = airCargo(seedOf(selected.id));
      deck.add(ship.root);
      root.add(scenery(deck));
      berth = { id: selected.id, deck, ship, load: selected.load };
    }
    const plot = grid.sites[selected.index] ?? shore[selected.index - grid.sites.length]!;
    berth.load = selected.load;
    berth.deck.position.set(plot.x + 0.17, 0, plot.z - 0.18);
    // Head for the closest side of the plateau after clearing the mast.
    berth.ship.root.rotation.y =
      Math.abs(plot.x) >= Math.abs(plot.z)
        ? plot.x < 0
          ? Math.PI
          : 0
        : plot.z < 0
          ? Math.PI / 2
          : -Math.PI / 2;
  }

  return {
    reconcile,
    coast(height: HeightSampler) {
      if (disposed || height === seabed) return;
      seabed = height;
      chart();
    },
    /** `night`: how far the lamps are up, from the sky of the world. */
    tick(t: number, night: number, still: boolean, sea?: SeaSurface) {
      if (disposed) return;
      if (landing) landing.visible = demand > 0;
      streets.tick(t, loads, night, still);
      flotilla?.tick(t, demand, still, sea);
      berth?.ship.tick(t, berth.load, still);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      retire();
      flotilla?.dispose();
      if (landing) disposeTree(landing);
      streets.dispose();
      root.removeFromParent();
      seabed = undefined;
    },
  };
}
