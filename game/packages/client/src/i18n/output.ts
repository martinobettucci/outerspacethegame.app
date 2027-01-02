/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
import { interiorLabels } from './interiorLabels';
import type { Language } from './terms';
import { percentText } from './tradeLabels';

/** Discard fractions of a percent, allowing for floating point at whole marks. */
export const outputPercent = (share: number) => Math.floor(share * 100 + 1e-6);

export const outputText = (lang: Language, share: number) =>
  share > 0 && share < 0.01 ? interiorLabels[lang].tricklePace : percentText(lang, outputPercent(share));
