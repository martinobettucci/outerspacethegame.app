/** @spec docs/BACKLOG.md#O6-72 | docs/DAT.md §14.27 */
/** The development stack has a default database address. The integration
 * tests take none: without a name they would reach whatever listens there. */
import { expect } from 'vitest';

export function requireDatabaseAddress(testPath: string, env: Record<string, string | undefined>) {
  if (!/[\\/]test[\\/]integration[\\/]/.test(testPath) || env.DATABASE_URL) return;
  throw new Error(
    'Integration tests need DATABASE_URL. Start your own database (pnpm runDev:db), ' +
    'export its address, for example export DATABASE_URL=postgres://atg:atg@localhost:55432/atg, ' +
    'then run the tests again.',
  );
}

requireDatabaseAddress(expect.getState().testPath ?? '', process.env);
