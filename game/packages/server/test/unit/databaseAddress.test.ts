/** @verifies docs/BACKLOG.md#O6-72 | docs/DAT.md §14.27 */
import { describe, expect, it } from 'vitest';
import { requireDatabaseAddress } from '../setup/databaseAddress.js';

const journey = '/repo/packages/server/test/integration/ships.test.ts';
const address = 'postgres://atg:atg@localhost:55432/atg';

describe('the database of the integration tests', () => {
  it('refuses them without DATABASE_URL and says what to do', () => {
    for (const env of [{}, { DATABASE_URL: '' }])
      expect(() => requireDatabaseAddress(journey, env)).toThrow(/Integration tests need DATABASE_URL.*runDev:db.*export/s);
  });
  it('lets them run on a named database, and never asks a unit test for one', () => {
    expect(() => requireDatabaseAddress(journey, { DATABASE_URL: address })).not.toThrow();
    expect(() => requireDatabaseAddress('/repo/packages/server/test/unit/lazy.test.ts', {})).not.toThrow();
  });
});
