/** @spec docs/BACKLOG.md §P1 | docs/DAT.md §6/14.27 | CLAUDE.md §15 */
/** @spec All declarations and algorithms in this file implement: CLAUDE.md §15; docs/DAT.md §6. */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Les scripts npm filtrent par chemin : `test` → test/unit,
    // `test:integration` → test/integration (vraie base locale, CLAUDE.md §15,
    // sans parallélisme de fichiers pour partager la base proprement).
    include: ['test/**/*.test.ts'],
  },
});
