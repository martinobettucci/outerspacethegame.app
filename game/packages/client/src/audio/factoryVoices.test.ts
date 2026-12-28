/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/AUDIO_PLAN.md §15 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/AUDIO_PLAN.md §15 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 */
import { expect, it } from 'vitest';
import { CRYSTAL_RESOURCES, PART_LOOPS, recipesForBuilding, type PartSound, type RoomHit } from '@atg/shared';
import type { PlanetBuilding } from '../api';
import { specimen } from '../../studies/yard/specimen';
import type { WorkshopJob } from '../scenes/three/architecture/workshopJob';
import { machineSweeps } from '../scenes/three/architecture/motionPlan';
import { disposeTree } from '../scenes/three/atelier';
import { machine, placed, titleOf } from '../scenes/three/productionCases';
import { mechanismFor } from '../scenes/three/worksite/site';
import { machineParts } from './machineParts';

const silent = {
  operator: 'The operator at the controls keeps still.',
  charge: 'Goods lie on a carrier and move with it. Hear the carrier.',
  shine: 'Light and heat have no motor. No recording of a flame, of a furnace or of an electric arc exists yet.',
  level: 'A level that rises slowly in a vessel makes no sound. Hear the pump or the drops that fill it.',
} as const;
type Sound = PartSound | RoomHit | keyof typeof silent;
const match: Record<string, [RegExp, Sound][]> = {
  castHouse: [
    // Section
    [/^rollTable\/worker$/, 'operator'],
    [/^burden\/(bed\d|fresh)$/, 'shine'], [/^bell\/lump\d$/, 'tip'],
    [/^(skipway\/(sheave|tub|rope)|skip)$/, 'cable'], [/^(skipway\/load|load|charge)$/, 'charge'],
    [/^bell$/, 'slide'], [/^(taphole\/gate|gate-\d)$/, 'slide'],
    [/^(taphole\/(metal|pour)|caster\/melt)$/, 'shine'],
    [/^rollTable\/roller\d$/, 'belt'], [/^rollTable\/billet$/, 'charge'],
    [/^rollStand\/(upper|lower)$/, 'crusher'], [/^rollStand\/bar$/, 'charge'],
    [/^fumeTower\/(bag\d|cap)$/, 'relief'], [/^(fumeTower\/)?fan$/, 'fan'],
    // Map
    [/^bed$/, 'belt'], [/^(ingot|heat)-\d+$/, 'charge'], [/^ladle$/, 'cable'],
    [/^(melt|stream|outlet|metal-(main|mould|second|side|cross))$/, 'shine'],
    [/^valve-\d$/, 'slide'], [/^relief$/, 'relief'],
  ],
  crystalStills: [
    [/^receiver\/worker$/, 'operator'], [/^dissolver\/stirrer$/, 'channel'],
    [/^crystalCup$/, 'slide'], [/^cup$/, 'cable'], [/^(crystalCup\/crystal|crystal)$/, 'charge'], [/^rope$/, 'cable'],
    [/^(still[AB]\/bubble\d|over-[ab])$/, 'return'],
    [/^((second|third)?[rR]eceiver\/level|level-\d|cellTray\/charge\d+)$/, 'level'],
    [/^(cellTray|tray)$/, 'tray'], [/^rack$/, 'charge'], [/^cellFiller$/, 'bottle'],
    [/^crossCondenser\/fan$/, 'fan'], [/^crossCondenser\/drop\d$/, 'dose'],
    [/^flareReturn\/blower$/, 'fan'], [/^flareReturn\/flame$/, 'relief'], [/^flame$/, 'relief'],
    [/^(hall|exchanger)$/, 'fan'], [/^pump$/, 'pump'], [/^valve-\d$/, 'tap'],
  ],
  gemBench: [
    [/^shaker\/worker$/, 'operator'], [/^(shaker\/(springs|bed|shaft)|bed)$/, 'separator'],
    [/^(shaker\/lift|sample)$/, 'slide'], [/^sample\/cutter(One|Two|Three)$/, 'charge'],
    [/^softJaw\/(back|front|guide-?1)$/, 'slide'],
    [/^cutter(One|Two|Three)$/, 'slide'], [/^cutter(One|Two|Three)\/blade$/, 'drill'], [/^cutter(One|Two|Three)\/spark$/, 'shine'],
    [/^(gemChute|cutterTwo\/chute)\/tongue$/, 'slide'], [/^(gemBelt|cutterTwo\/belt)\/roller\d+$/, 'belt'],
    [/^sortComb\/(tooth\d|tongue)$/, 'separator'], [/^sortComb\/chip\d$/, 'charge'],
    [/^roller-\d$/, 'belt'], [/^piece-\d$/, 'charge'], [/^vane-?[\d.]+$/, 'fan'], [/^coolant-?[\d.]+$/, 'shine'],
    [/^arm-\d$/, 'slide'], [/^beam-\d$/, 'shine'], [/^dish$/, 'shine'],
  ],
  coreHall: [
    [/^feedLoop\/worker$/, 'operator'], [/^coreBank\/\d\/plate\d$/, 'compressor'], [/^coreBank\/\d\/charge\d$/, 'shine'],
    [/^contactPress\/\d$/, 'compressor'], [/^contactPress\/contacts$/, 'slide'], [/^flow-feedLoop-\d$/, 'dose'],
    [/^cellTurret\/table$/, 'tray'], [/^cellTray\/roller[WE]\d$/, 'belt'], [/^cellTray\/(in|at|out|charge|full)\d+$/, 'charge'],
    [/^busBridge\/blade$/, 'coupling'], [/^highCoil\/arc\d$/, 'shine'],
    [/^core-.*$/, 'shine'], [/^contact-\d$/, 'compressor'], [/^cells-\d$/, 'belt'], [/^hall-\d$/, 'fan'],
    [/^isolator$/, 'coupling'], [/^(coil-\d|tip-?1-?1)$/, 'shine'],
  ],
  repairBay: [
    [/^jig\/worker$/, 'operator'], [/^jig\/plates$/, 'belt'], [/^piece\/.*$/, 'charge'],
    [/^welder(One|Two|Three)\/(carriage|torch)$/, 'slide'], [/^welder(One|Two|Three)\/spark$/, 'shine'],
    [/^partPress\/(ram|rod)$/, 'compressor'], [/^partPress\/plate(Back|Front)$/, 'charge'],
    [/^railHoist\/(trolley|cable)$/, 'cable'], [/^railHoist\/magnet$/, 'hook'], [/^wireFeed\/(reel|wire)$/, 'cable'],
    [/^canopy$/, 'fan'], [/^order-\w+$/, 'charge'], [/^case$/, 'slide'], [/^welder-\d$/, 'slide'], [/^arc-\d$/, 'shine'],
    [/^roof-[\d.]+$/, 'fan'], [/^gas-[\d.]+$/, 'level'], [/^(trolley|rope)$/, 'cable'], [/^hook$/, 'hook'], [/^plate$/, 'charge'],
    [/^dish$/, 'shine'],
  ],
};

function heard(b: PlanetBuilding, inspect: boolean, activity = 1, job?: WorkshopJob | null) {
  const found = new Map<string, number>();
  for (let k = 0; k < 16 * 16; k++) {
    const { sources, contacts } = machineParts(b, { phase: 0, activity, pressure: activity, seconds: k / 16, engaged: activity, job },
      { inspect, selected: true, detail: 1, project: (x, y) => ({ x, y }) });
    for (const s of sources) if (s.weight! > 0) found.set(s.clip, Math.max(found.get(s.clip) ?? 0, s.weight!));
    for (const c of contacts) if (c.mark > 0) found.set(c.hit, 1);
  }
  return found;
}

const recipes: [PlanetBuilding['key'], (string | null)[]][] = [
  ['smelter', recipesForBuilding('smelter').map(r => r.id)],
  ['refinery', recipesForBuilding('refinery').map(r => r.id)],
  ['crystal_extractor', CRYSTAL_RESOURCES.map(id => 'extract:' + id)],
  ['fuelcell_plant', recipesForBuilding('fuelcell_plant').map(r => r.id)],
  ['workshop', [null]],
];

it.each(recipes)('gives each joint of the %s its recording or its reason for silence, in both views', async (key, list) => {
  const matched = new Set<RegExp>(), rules = match[mechanismFor({ key, recipe: list[0]! })]!;
  for (const recipe of list) for (const level of [1, 2, 3]) {
    const b = specimen(key, 'temperate', recipe, level, 1).building, plot = placed(b), station = await machine(b);
    try {
      for (const model of [plot, station.group]) {
        const joints = new Set<string>(), sounds = heard(b, model === station.group);
        model.traverse(o => { for (const name of machineSweeps(o)?.keys() ?? []) joints.add(name); });
        expect(joints.size).toBeGreaterThan(5);
        for (const name of joints) {
          const rows = rules.filter(([pattern]) => pattern.test(name));
          expect(rows, titleOf(b) + ' ' + name).toHaveLength(1);
          const [rule, sound] = rows[0]!;
          matched.add(rule);
          if (!(sound in silent)) expect(sounds.has(sound), titleOf(b) + ' ' + name + ' needs ' + sound).toBe(true);
        }
        for (const clip of sounds.keys())
          if ((PART_LOOPS as readonly string[]).includes(clip)) expect(rules.some(([, sound]) => sound === clip), key + ' ' + clip).toBe(true);
      }
    } finally { disposeTree(plot); station.dispose(); }
  }
  for (const [pattern] of rules) expect(matched.has(pattern), String(pattern)).toBe(true);
}, 40_000);

it('falls silent without a crew, and a workshop without an order', () => {
  for (const [key, list] of recipes) for (const inspect of [true, false]) {
    const b = specimen(key, 'temperate', list[0]!, 3, 1).building;
    expect(heard(b, inspect).size, key).toBeGreaterThan(2);
    expect(heard(b, inspect, 0).size, key).toBe(0);
  }
  const shop = specimen('workshop', 'temperate', null, 3, 1).building;
  for (const job of ['hull', 'item', 'vehicle', 'frame'] as const) expect(heard(shop, true, 1, job).size).toBeGreaterThan(2);
  expect(heard(shop, true, 1, null).size + heard(shop, false, 1, null).size).toBe(0);
});

it('adds the voice of the equipment that each level brings', () => {
  const at = (key: PlanetBuilding['key'], recipe: string | null, level: number) =>
    [...heard(specimen(key, 'temperate', recipe, level, 1).building, true).keys()];
  expect(at('smelter', 'steel_l', 1)).not.toContain('crusher');
  expect(at('smelter', 'steel_l', 2)).toContain('crusher');
  expect(at('smelter', 'steel_l', 3)).toContain('relief');
  expect(at('refinery', 'cells_from_hot', 1)).not.toContain('dose');
  expect(at('refinery', 'cells_from_hot', 2)).toContain('dose');
  expect(at('refinery', 'cells_from_hot', 3)).toContain('relief');
  expect(at('workshop', null, 1)).not.toContain('hook');
  expect(at('workshop', null, 2)).toContain('hook');
});
