/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15.4 | docs/DAT.md §14.170 | docs/DESIGN_SYSTEM_APP.md §14.143 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15.4 | docs/DAT.md §14.170 | docs/DESIGN_SYSTEM_APP.md §14.143 */
import { describe, expect, it } from 'vitest';
import { AMBIENCE_MAX_VOICES, LOOP_LOUDNESS, loopTrim, type BuildingKey, type MachineSound } from '@atg/shared';
import { specimen } from '../../studies/yard/specimen';
import type { PlanetDetail } from '../api';
import { PlanCamera } from '../scenes/three/orbit';
import { colonyGrid } from '../scenes/three/planetRelief';
import { monitorMix } from '../scenes/three/worksite/microphone';
import { WorkLens } from '../scenes/three/worksite/workLens';
import { aimMix } from './aimMix';
import { hearing, type Emission } from './listeningDesk';
import { localIndustry } from './locations';

/** A crowded colony, one building of each moving kind on its own plot. */
const SITES: readonly (readonly [string, BuildingKey, string | null, number])[] = [
  ['smelter1', 'smelter', 'steel_l', 1],
  ['smelter3', 'smelter', 'steel_h', 3],
  ['refinery3', 'refinery', 'cells_from_nox', 3],
  ['extractor3', 'crystal_extractor', 'extract:crystal_nox', 3],
  ['cells3', 'fuelcell_plant', 'cells_from_hot', 3],
  ['workshop3', 'workshop', null, 3],
  ['water3', 'waterworks', 'heavy_water', 3],
  ['pit3', 'mine', 'extract:ore', 3],
  ['well3', 'mine', 'extract:deuterium', 3],
];
const buildings = SITES.map(([id, key, recipe, level], tileIndex) =>
  ({ ...specimen(key, 'temperate', recipe, level, 1).building, id, tileIndex }));
const world = { tiles: 16, population: 100, buildings, hibernation: null, machining: [] } as unknown as PlanetDetail;
const grid = colonyGrid(16);
const drive = (seconds: number) =>
  ({ seconds, activity: 1, engaged: 1, phase: 0, pressure: 1, job: 'hull' as const });
/** The zoom that the played colony reaches when the player is all the way in. */
const CLOSE = 4.5;

/** The colony as the player sees it, the plot of one building in the middle or beside it. */
function colony(id: string, seconds: number, off = 0, list = buildings) {
  const rig = new PlanCamera({ minZoom: .5, maxZoom: CLOSE });
  rig.resize(1100, 720, 104, 0, 0);
  const site = grid.sites[SITES.findIndex(([name]) => name === id)]!;
  rig.set({ x: site.x, z: site.z, zoom: CLOSE });
  if (off) rig.pan(off * 550, 0);
  const pins = grid.sites.map(({ x, z }) => ({ ...rig.project(x, z), top: rig.project(x, z, .76).y }));
  return localIndustry({ ...world, buildings: list }, pins, 1100, 720, null, 0, 1, () => drive(seconds), {
    zoom: CLOSE * 1.38,
    project: (i, x, y, z) => rig.project(grid.sites[i]!.x + x, grid.sites[i]!.z + z, y),
  });
}
/** The law of one source, before the desk balances a building. */
const law = (p: Emission) => aimMix([{ ...p, trim: loopTrim(p.clip) }], CLOSE * 1.38, new Set(), 1, 'near')[0]!;
const find = (list: readonly Emission[], id: string) => list.find(p => p.id === id)!;
/** The same sources as if each part were still measured from the middle of the picture. */
const apart = (list: readonly Emission[]) => list.map(({ from: _, holds: __, ...p }): Emission => p);
/** What the voices add up to, each at the loudness of its recording. */
const total = (voices: readonly { gain: number; clip: MachineSound }[]) =>
  voices.reduce((sum, v) => sum + v.gain ** 2 * 10 ** (LOOP_LOUDNESS[v.clip as keyof typeof LOOP_LOUDNESS][0] / 10), 0);
/** Every tenth of a second of two turns of the slowest cycle. */
const cycle = Array.from({ length: 320 }, (_, n) => n / 10);

describe('The building aimed at is heard whole', () => {
  it('gives a tall, set back part the nearness of its plot and keeps its side', () => {
    for (const off of [0, .12]) {
      const { sources } = colony('smelter1', 1, off);
      const house = find(sources, 'smelter1'), furnace = find(sources, 'smelter1.furnace');
      // It stands well above the plot, where its own distance would dim it.
      expect(furnace.y - house.y).toBeLessThan(-.3);
      const there = law({ ...furnace, x: house.x, y: house.y, from: undefined });
      expect(law(furnace).gain).toBeCloseTo(there.gain, 6);
      expect(law(furnace).cutoff).toBeCloseTo(there.cutoff, 6);
      expect(law(furnace).pan).toBeCloseTo(.8 * furnace.x, 6);
      expect(law(furnace).gain).toBeGreaterThan(2 * law(apart([furnace])[0]!).gain);
    }
  });
  it('gives its short contacts the same nearness', () => {
    const tip = colony('smelter1', 1).contacts.find(p => p.id === 'smelter1.tip')!;
    expect(tip.from).toEqual({ x: 0, y: 0 });
    expect(tip.y).toBeLessThan(-.3);
  });
  it('leaves the parts of the other buildings at their own distance', () => {
    const { sources, contacts } = colony('smelter1', 1, .12);
    for (const p of [...sources, ...contacts]) {
      if (p.id === 'smelter1' || p.id.startsWith('smelter1.')) continue;
      expect(p.from, p.id).toBeUndefined();
      expect('holds' in p && p.holds, p.id).toBeFalsy();
    }
  });
  it('brings the furnace beside the blower and the building, none louder for it', () => {
    const { voices } = hearing(colony('smelter1', 1).sources, CLOSE * 1.38, new Set(), false);
    const [house, furnace, fan] = ['', '.furnace', '.fan'].map(part => voices.find(v => v.id === 'smelter1' + part)!);
    expect(furnace!.gain).toBeGreaterThan(fan!.gain);
    expect(furnace!.gain).toBeGreaterThan(.6 * house!.gain);
  });
  it('never raises the level of the colony, whichever building is aimed at', () => {
    for (const [id] of SITES) {
      let before = new Set<string>(), after = new Set<string>();
      for (const t of cycle) {
        const { sources } = colony(id, t);
        const old = hearing(apart(sources), CLOSE * 1.38, before, false).voices;
        const now = hearing(sources, CLOSE * 1.38, after, false).voices;
        before = new Set(old.map(v => v.id));
        after = new Set(now.map(v => v.id));
        // The two mixes may keep different strokes: a twentieth of a decibel.
        expect(10 * Math.log10(total(now) / total(old)), id + ' at ' + t).toBeLessThan(.05);
      }
    }
  });
  it('never gives the voice of its furnace or blower to a stroke', () => {
    for (const id of ['smelter1', 'smelter3']) {
      const heard = new Set<string>();
      let incumbents = new Set<string>();
      for (const t of cycle) {
        const { voices } = hearing(colony(id, t).sources, CLOSE * 1.38, incumbents, false);
        incumbents = new Set(voices.map(v => v.id));
        expect(voices.length).toBeLessThanOrEqual(AMBIENCE_MAX_VOICES);
        for (const part of [id, id + '.furnace', id + '.fan']) expect(incumbents, part + ' at ' + t).toContain(part);
        for (const v of voices) heard.add(v.clip);
      }
      // The strokes still share what is left.
      for (const clip of ['pour', 'cable', 'slide', 'belt']) expect(heard, id).toContain(clip);
    }
  });
  it('keeps every running part in the picture voiced, on every kind of building', () => {
    for (const [id] of SITES) {
      let incumbents = new Set<string>(), kept = 0;
      for (const t of cycle) {
        const { sources } = colony(id, t);
        const { voices } = hearing(sources, CLOSE * 1.38, incumbents, false);
        incumbents = new Set(voices.map(v => v.id));
        for (const p of sources) if (p.holds && law(p)) {
          expect(incumbents, p.id + ' at ' + t).toContain(p.id);
          kept++;
        }
      }
      expect(kept, id).toBeGreaterThan(cycle.length);
    }
  });
  it('keeps them in the monitor too', () => {
    const site = specimen('smelter', 'temperate', 'steel_h', 3, 1);
    const lens = new WorkLens(.85, .8);
    lens.select('machine');
    lens.resize(904, 580);
    let incumbents = new Set<string>();
    for (const t of cycle) {
      const mix = monitorMix(site, lens, 0, drive(t));
      const { voices } = hearing(mix.points, mix.zoom, incumbents, true);
      incumbents = new Set(voices.map(v => v.id));
      for (const part of ['', '.furnace']) expect(incumbents, part + ' at ' + t).toContain(site.building.id + part);
    }
  });
  it('still gives every recording of a factory its turn', () => {
    const factories = SITES.filter(([, key]) => key !== 'waterworks' && key !== 'mine');
    for (const [, key, recipe] of factories) for (const level of [1, 2, 3]) {
      const site = specimen(key, 'temperate', recipe, level, 1);
      const id = key + level, map = { ...site.building, id, tileIndex: 0 };
      const rig = new PlanCamera({ minZoom: .5, maxZoom: CLOSE });
      rig.resize(1100, 720, 104, 0, 0);
      rig.set({ x: 0, z: 0, zoom: CLOSE });
      const lens = new WorkLens(.85, .8);
      lens.select('machine');
      lens.resize(904, 580);
      const wanted = [new Set<string>(), new Set<string>()], heard = [new Set<string>(), new Set<string>()];
      const incumbents = [new Set<string>(), new Set<string>()];
      for (const t of cycle) {
        const plot = localIndustry({ ...world, buildings: [map] }, [{ ...rig.project(0, 0), top: 0 }], 1100, 720, null, 0, 1,
          () => drive(t), { zoom: CLOSE * 1.38, project: (_, x, y, z) => rig.project(x, z, y) });
        const section = monitorMix(site, lens, 0, drive(t));
        [[plot.sources, CLOSE * 1.38] as const, [section.points, section.zoom] as const].forEach(([points, zoom], view) => {
          const { voices } = hearing(points, zoom, incumbents[view]!, view === 1);
          incumbents[view] = new Set(voices.map(v => v.id));
          // A part out of the picture or barely moving asks for nothing.
          for (const p of points) if (law(p)?.gain > .03) wanted[view]!.add(p.clip);
          for (const v of voices) if (v.gain > .03) heard[view]!.add(v.clip);
        });
      }
      for (const view of [0, 1]) for (const clip of wanted[view]!)
        expect(heard[view], id + (view ? ' in the monitor' : ' on the plot')).toContain(clip);
    }
  });
});
