/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { describe, expect, it } from 'vitest';
import { Pace, whole } from './pace';

const busy = (ms: number) => { const end = performance.now() + ms; while (performance.now() < end); };
function* work(done: number[], each = 0): Generator<'walls' | void, string> {
  for (let i = 0; i < 8; i++) { busy(each); done.push(i); if (i === 3) yield 'walls'; else yield; }
  return 'room';
}

describe('work cut in slices', () => {
  it('gives the page its turn during a long building', async () => {
    let turns = 0, on = true;
    const page = () => { turns++; if (on) setTimeout(page); };
    setTimeout(page);
    const pace = new Pace(() => true, 5), steps = work([], 6);
    expect(await pace.run(steps)).toEqual({ mark: 'walls' });
    expect(await pace.run(steps)).toEqual({ made: 'room' });
    on = false;
    expect(turns).toBeGreaterThan(3);
  });
  it('does not let go for a short piece of work', async () => {
    let turned = false;
    setTimeout(() => { turned = true; });
    const pace = new Pace(() => true, 1000);
    for (let i = 0; i < 50; i++) expect(await pace.breathe()).toBe(true);
    expect(turned).toBe(false);
  });
  it('builds nothing more once the player has left', async () => {
    let here = true;
    const done: number[] = [], pace = new Pace(() => here), steps = work(done);
    await pace.run(steps);
    here = false;
    expect(await pace.run(steps)).toBeNull();
    expect(done).toHaveLength(5);
    expect(await pace.until(() => false)).toBe(false);
    expect(await pace.rest()).toBe(false);
  });
  it('asks the card again until it has caught up', async () => {
    let asked = 0;
    expect(await new Pace(() => true).until(() => ++asked > 3)).toBe(true);
    expect(asked).toBe(4);
  });
  it('builds the same room in one go', () => {
    const done: number[] = [];
    expect(whole(work(done))).toBe('room');
    expect(done).toHaveLength(8);
  });
});
