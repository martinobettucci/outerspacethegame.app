/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
/** Fresh hullMoves.sql world for each clock speed. */
import { defineConfig } from '@playwright/test';
import local from './playwright.proof';

export default defineConfig(local, {
  testDir: '.',
  testMatch: '**/hullMoves.integration.ts',
  outputDir: './test-results/hull-integration',
});
