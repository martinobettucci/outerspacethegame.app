/** @verifies docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
import { describe, it, expect } from 'vitest';
import type { GalaxyBody } from '../api';
import { createStarfallWatch } from './starfallWatch';
const a = { id: 'a', bodyType: 'star', x: 10, y: 15 } as GalaxyBody;
const b = { ...a, id: 'b' };
const end = { ...a, bodyType: 'black_hole' } as GalaxyBody;
describe('Starfall chart', () => {
  it('ignores historical notifications and scope loss alone', () => {
    const receive = createStarfallWatch();
    expect(receive([b], ['a'])).toEqual([]);
    expect(receive([], ['a'])).toEqual([]);
    expect(receive([], ['a'])).toEqual([]);
    expect(receive([], ['a', 'b'])).toEqual([]);
  });
  it('can confirm a previously visible body once with either read order', () => {
    const see = createStarfallWatch();
    see([a, b], []);
    expect(see([b], ['b'])).toEqual([]);
    expect(see([], ['a', 'b', 'a', 'other'])).toEqual([a, b]);
    expect(see([], ['a', 'b'])).toEqual([]);
    expect(createStarfallWatch()([], ['a', 'b'])).toEqual([]);
  });
  it('does not reclassify an unrelated sighting or delay a known loss to a black hole', () => {
    const receive = createStarfallWatch();
    receive([a, b], []);
    expect(receive([end], ['a'])).toEqual([a]);
    expect(receive([b, end], ['a'])).toEqual([]);
  });
  it('remembers a consumed event after an older chart or an evicted receipt reappears', () => {
    const receive = createStarfallWatch();
    receive([a, b], []);
    expect(receive([b], ['a'])).toEqual([a]);
    expect(receive([a, b], [])).toEqual([]);
    expect(receive([b], ['a'])).toEqual([]);
    expect(
      receive(
        [b],
        Array.from({ length: 12 }, (_, i) => 'past-' + i),
      ),
    ).toEqual([]);
    expect(receive([a, b], ['b'])).toEqual([]);
    expect(receive([], ['b', 'a'])).toEqual([b]);
  });
});
