/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/ANIMATION.md §43 */
import type { RoomPlan } from '../../../interior/roomPlan';
import type { FoundryState } from '../../../interior/foundry';
import { sampleFoundry } from './sampleRoom';

export const seconds = Number(process.env.ROOM_SECONDS ?? 0);
export const levels = [1, 2, 3];
export const items = ['weapon_l2', 'weapon_l3', 'salvo_router'];
type Options = NonNullable<Parameters<typeof sampleFoundry>[1]>;
interface Case { name: string; state: FoundryState; pace?: number; options: Options }

/** Cover every level and every state. Cross the states that can keep an
 * order with all three articles on the long run. A specific missing good
 * always goes with a real price for that article. */
export function watches(make: (level: number) => Case[]) {
  return levels.flatMap(level => make(level).flatMap(({ name, state, pace = 0, options }, j) =>
    (options.item !== undefined ? [options.item] : seconds ? items : [items[(level + j) % items.length]!]).map(item => ({
      name, state, level, item, pace, plan: sampleFoundry(level, { id: name, item, ...options }),
    }))));
}

/** A notice exactly when something is wrong. Its words are proved in interior/foundry.test.tsx. */
export const warned = ({ foundry }: RoomPlan): boolean => !!foundry
  && (!['running', 'idle'].includes(foundry.state) || foundry.short || foundry.full || foundry.damaged);
