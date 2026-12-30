/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import type { TradePart } from '../../src/i18n/tradeTools';
import type { TradeSite } from '../../src/tradeSites';

/** The five occupied plots of tradeMoves.sql, in keyboard order. Touch
 * positions use the height of the canvas and its centre as the origin. */
export type TradeVisit = {
  key: TradeSite;
  level: number;
  recipe: string | null;
  finger: [number, number, TradePart];
  list: TradePart;
};
export const tradeVisits: TradeVisit[] = [
  { key: 'lab', level: 1, recipe: 'med_1', finger: [-.225, -.06, 'waterMixer'], list: 'fieldPacks' },
  { key: 'research_center', level: 3, recipe: null, finger: [.27, -.12, 'studyFiles'], list: 'studyLens' },
  { key: 'clinic', level: 3, recipe: null, finger: [.075, -.285, 'wardFilter'], list: 'examArch' },
  { key: 'market', level: 3, recipe: null, finger: [.255, -.24, 'feeDial'], list: 'poolPair' },
  { key: 'commerce_district', level: 3, recipe: null, finger: [-.09, -.195, 'totalWheel'], list: 'limitReader' },
];
export const raisedLab: TradeVisit = {
  ...tradeVisits[0]!, level: 2, finger: [-.21, -.03, 'waterMixer'], list: 'assayLift',
};
