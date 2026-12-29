/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.2 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { defineConfig } from '@playwright/test';
import { localRun } from './localRun';
const local = localRun('played');

/**
 * These are played careers. Their histories live in independent dev databases.
 * Use prepareCareer.ts once, then run one matching file against the same DB.
 * No global setup, grants, browser storage, debug endpoints or server reuse.
 */
const db = new URL(process.env.DATABASE_URL ?? 'about:blank');
const scale = Number(process.env.TIME_SCALE);
if (
  !['127.0.0.1', 'localhost', '[::1]'].includes(db.hostname) ||
  !/^\/atg_dev_proof_[a-z0-9_]+$/.test(db.pathname) ||
  db.protocol !== 'postgres:' ||
  db.search ||
  !Number.isFinite(scale) ||
  scale <= 0 ||
  process.env.ATG_TEST_ENDPOINTS === '1'
) {
  throw Error('Specify the local atg_dev_proof_ database and its TIME_SCALE with test endpoints off.');
}
const server = {
  cwd: '../..',
  reuseExistingServer: false,
  timeout: 45_000,
  env: {
    DATABASE_URL: db.href,
    TIME_SCALE: String(scale),
    ATG_TEST_ENDPOINTS: '0',
    ...local.env,
    ATG_LOCAL_REGISTRY: '1',
    TICK_MS: '250',
  },
};
const { executablePath } = local;

export default defineConfig({
  outputDir: './test-results/played',
  testDir: './proof',
  testMatch: '**/*.play.ts',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  timeout: 300_000,
  // A check waits as long as a click: several games share this machine during a campaign.
  expect: { timeout: 16_000 },
  use: {
    baseURL: local.baseURL,
    launchOptions: { executablePath, args: ['--enable-unsafe-swiftshader'] },
    viewport: { width: 1440, height: 900 },
    actionTimeout: 16_000,
    navigationTimeout: 30_000,
    screenshot: 'only-on-failure',
    video: { mode: 'on', size: { width: 1440, height: 900 } },
  },
  webServer: [
    { ...server, command: 'pnpm --filter @atg/server exec tsx src/api/index.ts', url: local.health },
    {
      ...server,
      command: 'pnpm --filter @atg/server exec tsx src/worker/index.ts',
      wait: { stdout: /"service":"tick-worker","msg":"démarrage"/ },
    },
    { ...server, command: local.vite, url: local.baseURL },
  ],
});
