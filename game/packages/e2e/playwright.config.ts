/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.13 | docs/DAT.md §14.7 | CLAUDE.md §15/§16 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Monorepo/app scaffolding”; CLAUDE.md §15/§16; docs/DAT.md §6. */
import { technicalWorker } from './global-setup.js';
import { defineConfig } from '@playwright/test';
import { localRun } from './localRun';

/**
 * E2E ATG. Prérequis : base Postgres de dev démarrée (pnpm runDev:db),
 * migrations appliquées. Playwright démarre lui-même l'API et le client.
 *
 * Viewport 1440×900 : desktop, dans la cible ≥1280×800 (DESIGN_SYSTEM_APP §7).
 */
const local = localRun('technical');
const chromiumPath = local.executablePath;

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results/technical',
  fullyParallel: false,
  // Un seul navigateur : l'API + le tick worker avancent les récurrences de
  // TOUT l'univers dev accumulé à ×7200. Deux workers suffisaient avant la
  // suite population/Codex, mais provoquent désormais une contention mesurée
  // sur les échéances longues ; le DoD doit rester reproductible par défaut.
  workers: 1,
  retries: 0,
  reporter: [['list']],
  // 120 s : la scène planète au sol organique (chunk X) est plus lourde —
  // à 2 workers sous WSL2, « boucle colonie » (16,8 s en solo) dépassait
  // les 60 s par contention CPU (diagnostiqué session 38, flake pur).
  timeout: 120_000,
  use: {
    baseURL: local.baseURL,
    viewport: { width: 1440, height: 900 },
    video: 'on',
    actionTimeout: 18_000,
    ...(chromiumPath ? { launchOptions: { executablePath: chromiumPath } } : {}),
  },
  webServer: [
    { ...technicalWorker, env: { ...local.env, ...technicalWorker.env } },
    {
      // TIME_SCALE + endpoints de test : instrumentation §15 (6 h → 3 s ;
      // grants déterministes pour les parcours coûteux type chantier naval).
      command: 'pnpm --filter @atg/server exec tsx src/api/index.ts',
      env: { ...local.env, TIME_SCALE: '7200', ATG_TEST_ENDPOINTS: '1' },
      cwd: '../..',
      url: local.health,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: local.vite,
      env: local.env,
      cwd: '../..',
      url: local.baseURL,
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
