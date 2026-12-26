/** @verifies docs/BACKLOG.md#O6-24 | docs/DAT.md §14.27 | CLAUDE.md §15 */
/** @spec docs/BACKLOG.md#O6-24 | docs/DAT.md §14.27 | CLAUDE.md §15 */
import pg from 'pg';

/** The address of the local stack, as the local registry reads it: a server
 * with any other port keeps that service closed (api/registry.ts). It is a mark
 * in the settings of a server under test, which only uses the pool given to it.
 * Nothing opens it.
 * @spec docs/BACKLOG.md#O6-72 | docs/DAT.md §14.27 */
export const LOCAL_STACK_MARK = 'postgres://atg:atg@localhost:55432/atg_test';

const addressError = 'Use a local development PostgreSQL URL without options for integration tests.';

/** Only the test and maintenance database can ever be opened through this path.
 * Ignore the incoming database name, not the host. A query could override
 * the host, database or credentials already validated by new URL(). */
export function localFixtures(input: string): { maintenance: string; fixtures: string } {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    // URL errors can echo the original credentials.
    throw new Error(addressError);
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    !/^\/(?:atg|atg_test|atg_dev_[a-z0-9_]+)$/.test(url.pathname) ||
    url.port === '0' ||
    input.includes('?') ||
    input.includes('#')
  )
    throw new Error(addressError);
  url.pathname = '/postgres';
  const maintenance = url.href;
  url.pathname = '/atg_test';
  return { maintenance, fixtures: url.href };
}

export const inUse = 'Another integration file holds atg_test. Let it finish before retrying.';

/** A separate, non-pooled connection owns the whole file, not just its
 * migration transaction. Both the first database creation and all later
 * resets use the same lock in postgres, regardless of the incoming URL. */
export async function reserveFixtures<T>(
  input: string,
  prepare: (fixtures: string) => Promise<T>,
): Promise<{ value: T; release: () => Promise<void> }> {
  const { maintenance, fixtures } = localFixtures(input);
  const owner = new pg.Client({
    connectionString: maintenance,
    application_name: 'atg-test-reservation',
    connectionTimeoutMillis: 4000,
  });
  let closing: Promise<void> | undefined;
  const release = () => (closing ??= owner.end());
  try {
    await owner.connect();
    const { rows } = await owner.query<{ name: string; taken: boolean }>(
      'SELECT current_database() AS name, pg_try_advisory_lock(727024, 1) AS taken',
    );
    if (rows[0]?.name !== 'postgres') throw new Error('Unexpected maintenance database.');
    if (!rows[0].taken) throw new Error(inUse);
    const found = await owner.query("SELECT 1 FROM pg_database WHERE datname = 'atg_test'");
    if (!found.rowCount) await owner.query('CREATE DATABASE atg_test');
    return { value: await prepare(fixtures), release };
  } catch (error) {
    await release();
    throw error;
  }
}
