/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { sampleSolar, sampleSun, solarCondition, solarRepair } from './sampleSolar';
import { buildSolar } from './solar';
import type { Builder } from './stage';

const long = Number(process.env.ROOM_SECONDS ?? 0);
const levels = [1, 2, 3] as const;
type Example = [string, NonNullable<Parameters<typeof sampleSolar>[1]>];
const cases: Example[] = [
  ['a day under clear skies', {}], ['cloud', { weather: 'cloudy' }],
  ['rain', { weather: 'rain' }], ['snow', { weather: 'snowfall' }],
  ['storm', { weather: 'thunderstorm' }], ['night', { hour: 0 }],
  ['paused', { stop: 'paused' }], ['full store', { stop: 'storage_full' }],
  ['sealed', { stop: 'sealed' }], ['stopped', { stop: 'stopped' }],
  ['no meter reading', { planet: { power: undefined } }],
  ['unpowered', { patch: { status: 'unpowered' } }], ['dismantling', { patch: { status: 'demolishing' } }],
];
const examples = levels.flatMap(level => {
  const works: Example[] = level < 3 ? ['running', 'waiting', 'held', 'suspended'].map(state =>
    [state + ' upgrade', { patch: { status: 'constructing', upgradeTo: level + 1, works: { kind: 'level', state } } }]) : [];
  const breaks: Example[] = [
    ['damaged', { patch: { condition: solarCondition(level, 'damaged') } }],
    ['ruined', { stop: 'stopped', patch: { condition: solarCondition(level, 'ruined') } }],
    ['repair', solarRepair(level)], ['waiting repair', solarRepair(level, 'waiting')],
    ['held repair', solarRepair(level, 'held')], ['suspended repair', solarRepair(level, 'suspended')],
    ['abandoned', { stop: 'stopped', patch: { condition: solarCondition(level, 'abandoned') } }],
  ];
  return [...cases, ...breaks, ...works].map(([name, options]) => ({ name, options, level }));
});

/** Feed successive observations during rehearsal too. Otherwise the volume
 * witness would classify a tracker under a still test sky as masonry. */
const moving: Builder = function* (stage, plan, root) {
  const scene = yield* buildSolar(stage, plan, root);
  let clock = 0;
  return { ...scene, tick(dt, seen) {
    const hour = (6 + (clock += dt) / 22) % 24;
    const solar = plan.solar!, sky = { ...solar.sky!, hour, sun: sampleSun(hour),
      // Reach a lull inside even the short watch. The sleeve then hangs close to its post.
      wind: { heading: (clock + 26) / 15, speed: .5 + .5 * Math.sin((clock + 26) / 7) } };
    scene.read!({ ...plan, solar: { ...solar, sky } });
    scene.tick(dt, seen);
  } };
};

describe('solar field, physical sweep and service path', () => {
  it.each(examples)('level $level, $name', ({ name, level, options }) => {
    const { findings, people, still } = watchRoom(name === cases[0]![0] ? moving : buildSolar,
      sampleSolar(level, options), {
        seconds: long || 8, dt: 0.1, rehearsal: 3,
        during(scene, t) { if (!t) for (let i = 0; i < 45; i++) scene.tick(1 / 30, () => true); },
      });
    expect(report(findings)).toEqual([]);
    expect(people).toBe(0);
    expect(still).toBeGreaterThan(300);
  }, long ? 900_000 : 60_000);
});
