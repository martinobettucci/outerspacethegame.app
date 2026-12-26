/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** Managed by Playwright like the API and the client. A ready worker must
 * have reached the first simulation loop before the browser can proceed. */
export const technicalWorker = {
  command: 'pnpm --filter @atg/server exec tsx src/worker/index.ts',
  cwd: '../..',
  env: { TICK_MS: '500', TIME_SCALE: '7200' },
  wait: { stdout: /"service":"tick-worker","msg":"démarrage"/ },
  timeout: 45_000,
};
