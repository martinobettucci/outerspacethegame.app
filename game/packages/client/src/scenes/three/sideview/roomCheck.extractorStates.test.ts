/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/ANIMATION.md §40 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/ANIMATION.md §40 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleExtractor } from './sampleRoom';

type CrystalOutside = NonNullable<Parameters<typeof sampleExtractor>[2]>['outside'] | null;

const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.crystal_extractor.build;

describe('crystal extractor: its states touch nothing either', () => {
  // It stops and starts again: an arm on its line, a piece in the air, gestures cut short, the way to the lamps
  // and back, and an order in the middle of each. The last one has a broken guard behind its barrier.
  const damage = { condition: { hp: 50, maxHp: 100 } };
  it.each([...([1, 2, 3] as const).map((level) => ({ level, patch: {}, name: 'whole' })), { level: 3, patch: damage, name: 'damaged' }])('level $level, $name, two stops and two starts in a row', ({ level, patch }) => {
    const turns = [6, 110, 128, 146, 164], end = 210, run = sampleExtractor(level, 1, { patch }), halt = sampleExtractor(level, 0, { patch });
    let done = 0, waited = 0;
    const { findings } = watchRoom(build, run, { seconds: LONG || end, dt: LONG ? 0.1 : 0.2, during: ({ read, heard }, t) => {
      const now = LONG ? t % (end + 30) : t;
      if (now < turns[0]!) done = 0;
      while (done < turns.length && turns[done]! <= now) read!(done++ % 2 ? run : halt);
      if (done === 1 && now > turns[1]! - 1) { waited++; expect(heard!.voices).toEqual([]); }
    } });
    expect(waited).toBeGreaterThan(0);
    expect(report(findings)).toEqual([]);
  }, LONG ? 1_800_000 : 180_000);

  // Nobody at work, a deposit that ends, or a crew that goes round the broken guard.
  it.each([
    ['works', { status: 'constructing', upgradeTo: 2 }], ['refit', { status: 'retooling' }], ['repair', { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } }],
    ['damaged', damage], ['dry', { limiting: 'deposit_dry', runPct: 100 }, 0, 0], ['nearly empty', {}, 1, 0.02], ['full', { limiting: 'storage_full', runPct: 100 }, 0], ['abandoned', { condition: { hp: 0, maxHp: 100, abandoned: true } }],
    ['rain at night', {}, 1, 1, { daylight: 0, fall: { kind: 'rain', strength: 1 } }], ['snow', {}, 1, 1, { daylight: 1, fall: { kind: 'snow', strength: 1 } }], ['less crew', {}, 0.5, 0.7, null, 40],
  ] as [string, object, number?, number?, CrystalOutside?, number?][])('%s', (_, patch, pace = 0.6, left = 0.7, outside = null, workforce = 100) => {
    for (const [level, crystal] of [[1, 'crystal_hot'], [2, 'crystal_cold'], [3, 'crystal_nox']] as const) expect(report(watchRoom(build, sampleExtractor(level, pace, { patch, crystal, left, workforce, outside: outside ?? undefined }), { seconds: LONG || 24, dt: LONG ? 0.1 : 0.15, rehearsal: 150 }).findings)).toEqual([]);
  }, LONG ? 3_600_000 : 120_000);
});
