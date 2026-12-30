/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { report, watchRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleWorkshop } from './sampleRoom';

type Options = Parameters<typeof sampleWorkshop>[2];
const LONG = Number(process.env.ROOM_SECONDS ?? 0), build = rooms.workshop.build, levels = [1, 2, 3] as const;
const none = { order: 0, overhauls: 0, recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 } };
/** The three jobs of the day, each alone on every couch, then side by side, with small and tall articles. */
const days: [string, Options][] = [
  ['side by side', {}],
  ['new Forged only, the lowest articles', { shop: { ...none, order: 60 }, items: ['repair_cassette', 'claim_rig', 'hull_patch_kit'] }],
  ['overhauls only, the tallest articles', { shop: { ...none, overhauls: 3 }, items: ['vivarium', 'fab_bay', 'electrolysis_vat'] }],
  ['taken apart only, no article', { shop: { ...none, recycle: { order: 9, today: { worn: 2, inService: 1 }, posts: 0 } }, items: [] }],
];

describe('workshop: nothing goes through anything, slides, jumps or appears', () => {
  it.each(levels.flatMap((level) => days.map(([name, options]) => ({ level, name, options }))))('level $level, $name', ({ level, options }) => {
    const { findings, people, still } = watchRoom(build, sampleWorkshop(level, 1, options), { seconds: LONG || 130, dt: LONG ? 0.1 : 0.15, rehearsal: 150 });
    expect(report(findings)).toEqual([]);
    // The crew, and one Forged at rest on each couch.
    expect(people).toBe(6 * (level + 1) + level);
    expect(still).toBeGreaterThan(400);
  }, LONG ? 900_000 : 120_000);

  // The workshop stops and starts again: arms in the middle of a flight, the way to the lamps and back.
  const damage = { condition: { hp: 50, maxHp: 100 } };
  it.each([...levels.map((level) => ({ level, patch: {}, name: 'whole' })), { level: 2, patch: damage, name: 'damaged' }])('level $level, $name, two stops and two starts in a row', ({ level, patch }) => {
    const turns = [6, 110, 128, 146, 164], end = 210, run = sampleWorkshop(level, 1, { patch }), halt = sampleWorkshop(level, 0, { patch });
    let done = 0, waited = 0;
    const { findings } = watchRoom(build, run, { seconds: LONG || end, dt: LONG ? 0.1 : 0.2, during: ({ read, heard }, t) => {
      const now = LONG ? t % (end + 30) : t;
      if (now < turns[0]!) done = 0;
      while (done < turns.length && turns[done]! <= now) read!(done++ % 2 ? run : halt);
      if (done === 1 && now > turns[1]! - 1) { waited++; expect(heard!.voices).toEqual([]); }
    } });
    expect(waited).toBeGreaterThan(0);
    expect(report(findings)).toEqual([]);
  }, LONG ? 900_000 : 180_000);

  it.each([
    ['works', { patch: { status: 'constructing', upgradeTo: 2 } }], ['repair', { patch: { condition: { hp: 50, maxHp: 100, repairDueAt: 1 } } }], ['damaged', { patch: damage }],
    ['no silicon', { shop: { hold: 'silicon' }, stock: { silicon: 0 } }, 0], ['no room', { shop: { hold: 'room' }, items: [] }, 0], ['suspended', { shop: none, status: 'suspended' }, 0],
    ['nothing asked for', { shop: none, items: [] }, 0], ['abandoned', { patch: { condition: { hp: 0, maxHp: 100, abandoned: true } } }],
  ] as [string, Options, number?][])('%s', (_, options, pace = 0.6) => {
    for (const level of levels) expect(report(watchRoom(build, sampleWorkshop(level, pace, options), { seconds: 24, dt: 0.15, rehearsal: 150 }).findings), String(level)).toEqual([]);
  }, 120_000);
});
