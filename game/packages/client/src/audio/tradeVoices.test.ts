/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { AMBIENCE_MAX_VOICES, PART_LOOPS, type PartSound } from '@atg/shared';
import { expect, it } from 'vitest';
import type { PlanetBuilding } from '../api';
import { machineSweeps } from '../scenes/three/architecture/motionPlan';
import { disposeTree } from '../scenes/three/atelier';
import { machine, placed } from '../scenes/three/productionCases';
import { tradeCases, tradePlant } from '../scenes/three/tradeCases';
import { aimMix } from './aimMix';
import { siteVoices } from './locations';

const silent: [RegExp, string][] = [
  [/^(stationDesk\/worker|clerk)$/, 'A person stands still at a desk.'],
  [/^(fieldPacks|clinicalBottles|advancedCartridges)\/rack$/, 'The rack is fixed to the audible tray.'],
  [/^(pane-[02]|arcLight|assayLight|terms-\d|counter[ABC]\/selector)$/, 'The point of light has no motor.'],
  [/^assay$/, 'The sample floats in the field.'],
  [/^priceBeam\/pan-?1$/, 'Both pans hang from the same audible pivot.'],
];
const voices: [RegExp, PartSound][] = [
  [/^waterMixer\/paddles$/, 'channel'], [/^plunger-\d$/, 'dose'],
  [/^(extractor-\d|cleanHood\/fan|wardAir\/rotor|wardFilter\/exhaust|ward--?1|recovery--?1|bayVent)$/, 'fan'],
  [/^(dosingHead\/jets|studyLens\/reader|recoveryBed\/lift)$/, 'slide'],
  [/^(doseTray\/runner|studyFiles\/drawer|file)$/, 'tray'],
  [/^(assayLift\/cradle|officeLift)$/, 'cable'],
  [/^cleanGate\/leaf$/, 'shutter'], [/^bidBox\/cover$/, 'vent'],
  [/^(examArch\/bridge|limitReader\/head|crossLedger\/head|train)$/, 'sampler'],
  [/^(specimenWheel\/table|studyCrown\/array|watch|priceBeam\/arm|marketGlobe|limitWheels\/drum\d|totalWheel\/rotor|squareGlobe)$/, 'wheel'],
];

function read(b: PlanetBuilding, inspect: boolean, seconds: number, activity = 1) {
  const centre = { x: 0, y: 0, selected: true };
  const frame = { phase: 0, seconds, activity, pressure: activity, engaged: activity };
  return siteVoices(b, true, activity, false, centre, centre, 0, 1, frame, {
    inspect, selected: true, detail: 1, aim: centre, project: (x, y, z) => ({ x: x + .2 * z, y: y - .2 }),
  }).sources;
}

it.each(tradeCases)('gives each joint of $key $recipe level $level a local recording or a reason for silence', async ({ key, level, recipe }) => {
  const b = tradePlant(key, recipe, level), plot = placed(b), actor = await machine(b);
  try {
    for (const [model, inspect] of [[plot, false], [actor.group.children[0]!, true]] as const) {
      const expected = new Map<string, string>([[b.id, key]]);
      for (const name of machineSweeps(model)!.keys()) {
        const sound = voices.filter(([rule]) => rule.test(name));
        const quiet = silent.filter(([rule]) => rule.test(name));
        expect(sound.length + quiet.length, name).toBe(1);
        if (sound[0]) {
          expect(PART_LOOPS).toContain(sound[0][1]);
          expected.set(b.id + '.' + name, sound[0][1]);
        }
      }
      if (inspect && key === 'lab') expected.set(b.id + '.dose', 'dose');
      const heard = new Map<string, string>();
      for (let k = 0; k < 16 * 20; k++) {
        const sources = read(b, inspect, k / 20);
        if (sources.length > AMBIENCE_MAX_VOICES || new Set(sources.map(s => s.id)).size !== sources.length)
          throw new Error('Voice budget or duplicate at ' + k);
        const mix = aimMix(sources, 2, new Set(), AMBIENCE_MAX_VOICES, inspect ? 'inspect' : 'near');
        for (const s of sources) if (mix.some(v => v.id === s.id && v.gain > 0)) heard.set(s.id, s.clip);
      }
      expect(heard).toEqual(expected);
      expect(read(b, inspect, 3.5, 0).filter(s => s.power > 0)).toEqual([]);
    }
  } finally { disposeTree(plot); actor.dispose(); }
});

it('stays quiet on the rests, dispenses only with the head down and follows the carriage', () => {
  const lab = tradePlant('lab', 'med_2', 3), rail = tradePlant('commerce_district', null, 3);
  const names = (seconds: number) => read(lab, true, seconds).map(s => s.clip);
  expect(names(1)).toContain('slide');
  expect(names(2)).not.toContain('slide');
  expect(names(3)).toContain('dose');
  expect(names(4)).not.toContain('dose');
  expect(names(5.5)).toContain('shutter');
  expect(names(6)).not.toContain('shutter');
  expect(names(7)).toContain('tray');
  expect(names(10)).not.toContain('tray');
  const train = (t: number) => read(rail, false, t).find(s => s.id.endsWith('.train'));
  expect(train(2)!.x).toBeGreaterThan(train(4)!.x);
  for (const t of [0, 6, 7, 8, 14, 15, 16]) expect(train(t)).toBeUndefined();
});
