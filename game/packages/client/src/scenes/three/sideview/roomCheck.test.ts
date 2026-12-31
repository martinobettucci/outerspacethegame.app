/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 */
/** The room check itself: it reports contacts, never a fault of its own. */
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { RoomPlan } from '../../../interior/roomPlan';
import { watchRoom } from './roomCheck';
import type { Builder } from './stage';

describe('the room check on a room with no swarm', () => {
  it('writes no error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const build = function* () { return { tick() {} }; } as unknown as Builder;
    expect(watchRoom(build, { climate: 'temperate' } as RoomPlan, { seconds: 0 }).findings).toEqual([]);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
