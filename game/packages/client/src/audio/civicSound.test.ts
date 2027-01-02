/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
import { expect, it } from 'vitest';
import { chartDeck, gateNoise, settlementNoise } from './civicSound';
import { hearing } from './listeningDesk';
import type { GalaxyBody, StargateView } from '../api';
import { navigationAids } from '../scenes/three/chartTraffic';
import { disposeTree } from '../scenes/three/atelier';
import { PlanCamera } from '../scenes/three/orbit';
import { domeLift, settlementPlot } from '../scenes/three/settlementPlot';
import { project } from './locations';
import { gateState } from '../scenes/three/gate';

const left = { x: -.2, y: 0 }, right = { x: .2, y: 0 };
it('uses the public state and packed position of the ring, without inferring completion', () => {
  const gate = { status: 'building', startedAt: new Date(0).toISOString(), completesAt: new Date(1000).toISOString() };
  const at = (ms: number) => gateNoise('pair.end', gateState(gate, ms), left, 4);
  expect(at(699)).toEqual([]);
  expect(at(700)[0]!.clip).toBe('gate');
  expect(at(2000)[0]!.power).toBeLessThan(gateNoise('pair.end', 'active', left, 4)[0]!.power);
  expect(gateNoise('pair.end', 'active', left, .5)).toEqual([]);
  expect(gateNoise('pair.end', 'closed', left, 4)).toEqual([]);
  expect(gateNoise('inspection', 'active', left, undefined, 0)).toEqual([]);
  const heard = hearing(at(720), 4, new Set(), false).voices;
  expect(heard[0]!.pan).toBeLessThan(0);
});
it('only sounds a living dome or an occupied or propelled platform at close range', () => {
  const live = { id: 'W', population: 20, tiles: 4, buildings: [], colonizedAt: null };
  const here = { demand: .35, engines: 0, centre: right };
  const hear = (world = live, deck = here, zoom = 4) => settlementNoise(world, left, deck, zoom);
  expect(hear().map(p => p.clip)).toEqual(['dome', 'orbital']);
  expect(hear(live, here, .5)).toEqual([]);
  expect(hear({ ...live, population: 0 }, { ...here, demand: 0 })).toEqual([]);
  expect(hear({ ...live, population: 0 }, { ...here, demand: 0, engines: 1 }).map(p => p.clip)).toEqual(['orbital']);
  expect(settlementNoise({ ...live, hibernation: { mode: 'sealed' } }, left, here, 4)).toEqual([]);
  expect(settlementNoise(live, null, null, 4)).toEqual([]);
  const body = { id: 'W', artificial: true, annihilated: false, owned: true, ownerId: null };
  expect(chartDeck(body, right, 4)[0]!.id).toBe(hear()[1]!.id);
  expect(chartDeck({ ...body, annihilated: true }, right, 4)).toEqual([]);
  expect(chartDeck({ ...body, owned: false }, right, 4)).toEqual([]);
  expect(chartDeck({ ...body, artificial: false }, right, 4)).toEqual([]);
  expect(chartDeck(body, left, .45)).toEqual([]);
});

it('keeps the gate in the picked aperture through chart packing, a turn and a pan', () => {
  const local = { id: 'a', x: 0, y: 0, bodyType: 'planet', size: 's' } as GalaxyBody;
  const remote = { ...local, id: 'b', x: 500 };
  const gate: StargateView = { id: 'route', aBodyId: 'a', bBodyId: 'b', ownerId: 'me',
    status: 'active', admitted: true, startedAt: null, completesAt: null, tollResource: null, tollAmount: 0 };
  const chart = navigationAids([local, remote], [], [], [gate]);
  try {
    const rig = new PlanCamera({ zoom: 4, maxZoom: 4 });
    rig.resize(1200, 700, 12);
    const sizes = new Map([['a', 24], ['b', 24]]);
    for (const shift of [-200, 400]) {
      rig.turn(20);
      rig.pan(shift, 0);
      chart.layOut(rig, [], sizes, []);
      const points = chart.rings.flatMap(({ id, state, hit }) =>
        gateNoise(id, state, project(hit, rig.width, rig.height), rig.view.zoom));
      expect(points.map(p => p.id)).toEqual(['route.a.ring']);
      const aperture = chart.stationAt('a')!;
      const spot = rig.project(aperture.x, aperture.z, aperture.y);
      expect(chart.contactAt(spot.x, spot.y)?.id).toBe('a');
      const [voice] = hearing(points, rig.view.zoom, new Set(), false).voices;
      expect(voice!.pan).toBeCloseTo(.8 * project(spot, rig.width, rig.height).x);
      expect(Math.sign(voice!.pan)).toBe(Math.sign(shift));
    }
  } finally { disposeTree(chart); }
});

it('can hear a living dome from inside the camera bounds on a shallow surface', () => {
  const world = { id: 'W', population: 50, tiles: 16, buildings: [], colonizedAt: null };
  const rig = new PlanCamera({ zoom: 1, maxZoom: 4.5, bounds: { minX: -2, maxX: 2, minZ: -2, maxZ: 2 } });
  const w = 775, h = 312, scale = 148 / Math.SQRT2;
  for (const orbital of [false, true]) {
    const home = settlementPlot({ cols: 4, rows: 4 }, orbital);
    rig.resize(w, h, scale, 0, -20 - domeLift(home, h / 2 + 20, scale));
    const listen = () => {
      const dome = project(rig.project(home.x, home.z, .1), w, h);
      const zoom = rig.view.zoom * 1.38;
      return hearing(settlementNoise(world, dome, null, zoom), zoom, new Set(), false).voices;
    };
    rig.reset();
    expect(listen()).toEqual([]);
    rig.focus(home.x, home.z);
    rig.set({ zoom: 2.85 });
    expect(listen().map(p => p.clip)).toEqual(['dome']);
  }
});
