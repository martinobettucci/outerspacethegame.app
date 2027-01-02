/** @verifies docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
/** @spec docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17–14.18 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.3/§O6.10 | docs/COMBAT.md §10–10.1 | docs/MANUAL_PLAN.md §7 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** Mouse and keyboard only. Two distinct profiles enter on the public homepage.
 * The prepared players have reached contact but have issued no hostile order. */
import { conductRaid } from './raid';
import { test } from '@playwright/test';

import { localRun } from '../localRun';
const small = process.env.ATG_SMALL_VIEW === '1';
test.use({
  viewport: small ? { width: 1152, height: 720 } : { width: 1440, height: 900 },
  contextOptions: { reducedMotion: small ? 'reduce' : 'no-preference' },
  ...(process.env.ATG_VIEW_OFF === '1'
    ? { launchOptions: { executablePath: localRun('played').executablePath, args: ['--disable-webgl'] } }
    : {}),
});
test('Follow an actual raid through fire, cold damage and delivery of a paid repair', async ({
  browser,
  page,
}, info) => {
  test.setTimeout(215000);
  await conductRaid(browser, page, info);
});
