/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O6-72 | docs/DAT.md §14.27 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | CLAUDE.md §15 */
/** @spec docs/BACKLOG.md#O6-28 | docs/DAT.md §14.29 | CLAUDE.md §15 */
/** @spec docs/BACKLOG.md §P1 | docs/DAT.md §6/14.27 | CLAUDE.md §15 */
/** @spec All declarations and algorithms in this file implement: CLAUDE.md §15; docs/DAT.md §6. */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Les scripts npm filtrent par chemin : `test` → test/unit,
    // `test:integration` → test/integration (vraie base locale, CLAUDE.md §15,
    // sans parallélisme de fichiers pour partager la base proprement).
    include: ['test/**/*.test.ts'],
    setupFiles: ['test/setup/databaseAddress.ts', 'test/setup/humanStarters.ts', 'test/setup/lockOrder.ts'],
    // A database journey takes 2 to 5 s on a busy machine or a small runner,
    // at any clock. A timed-out test would also keep draining events under
    // the next one. This bounds a hang, no assertion depends on it.
    testTimeout: 20_000,
  },
});
