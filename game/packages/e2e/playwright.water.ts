/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** Reuse the local-only database, clock and endpoint guards. This service
 * test is kept out of the played project and takes no browser fixture. */
import { defineConfig } from '@playwright/test';
import local from './playwright.proof';

export default defineConfig(local, {
  testDir: '.',
  testMatch: '**/waterMoves.integration.ts',
  outputDir: './test-results/water-integration',
});
