/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** The wording lives in `@atg/shared`, so that the client can write the same sentence. */
import { refusals, type Refusals } from '@atg/shared';

export type { Notice } from '@atg/shared';
export const notices: Refusals['notices'] = refusals.notices;
export const guards: Refusals['guards'] = refusals.guards;
export const manifest: Refusals['manifest'] = refusals.manifest;
export const validation: Refusals['validation'] = refusals.validation;
export const flights: Refusals['flights'] = refusals.flights;
export const registration: Refusals['registration'] = refusals.registration;
export const worlds: Refusals['worlds'] = refusals.worlds;
