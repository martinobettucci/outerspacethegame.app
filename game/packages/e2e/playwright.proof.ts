/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–O6.3 | docs/DAT.md §14 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.2 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

/**
 * These are played careers. Their histories live in independent dev databases.
 * Use prepareCareer.ts once, then run one matching file against the same DB.
 * No global setup, grants, browser storage, debug endpoints or server reuse.
 */
const db = new URL(process.env.DATABASE_URL ?? 'about:blank');
const scale = Number(process.env.TIME_SCALE);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(db.hostname) ||
    !/^\/atg_dev_proof_[a-z0-9_]+$/.test(db.pathname) ||
    db.protocol !== 'postgres:' || db.search ||
    !Number.isFinite(scale) || scale <= 0 || process.env.ATG_TEST_ENDPOINTS === '1') {
  throw Error('Specify the local atg_dev_proof_ database and its TIME_SCALE with test endpoints off.');
}
const server = {
  cwd: '../..', reuseExistingServer: false, timeout: 45_000,
  env: {
    DATABASE_URL: db.href, TIME_SCALE: String(scale), ATG_TEST_ENDPOINTS: '0',
    ATG_PROOF: '1', TICK_MS: '250', API_PORT: '8081', ATG_API_PORT: '8081',
    CLIENT_ORIGIN: 'http://localhost:5173',
  },
};
const executablePath = ['/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(p => existsSync(p));

export default defineConfig({
  testDir: './proof',
  testMatch: '**/*.play.ts',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  timeout: 300_000,
  use: {
    baseURL: 'http://localhost:5173',
    launchOptions: { executablePath, args: ['--enable-unsafe-swiftshader'] },
    viewport: { width: 1440, height: 900 },
    actionTimeout: 16_000,
    navigationTimeout: 30_000,
    screenshot: 'only-on-failure',
    video: { mode: 'on', size: { width: 1440, height: 900 } },
  },
  webServer: [
    { ...server, command: 'pnpm --filter @atg/server exec tsx src/api/index.ts',
      url: 'http://localhost:8081/health' },
    { ...server, command: 'pnpm --filter @atg/server exec tsx src/worker/index.ts',
      wait: { stdout: /"service":"tick-worker","msg":"démarrage"/ } },
    { ...server, command: 'pnpm --filter @atg/client dev',
      url: 'http://localhost:5173' },
  ],
});
