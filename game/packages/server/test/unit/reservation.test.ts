/** @verifies docs/BACKLOG.md#O6-24 | docs/DAT.md §14.27 | CLAUDE.md §15 */
/** @spec docs/BACKLOG.md#O6-24 | docs/DAT.md §14.27 | CLAUDE.md §15 */
import { describe, expect, it } from 'vitest';
import { localFixtures } from '../integration/reservation.js';

describe('integration database routing', () => {
  for (const host of ['127.0.0.1', 'localhost', '[::1]']) {
    for (const path of ['atg', 'atg_dev_proof_gate_12', 'atg_test']) {
      it('keeps the endpoint and fixes both database names for ' + host + '/' + path, () => {
        const base = 'postgresql://dev@' + host + ':55432/';
        expect(localFixtures(base + path)).toEqual({
          maintenance: base + 'postgres',
          fixtures: base + 'atg_test',
        });
      });
    }
  }
  it.each([
    'https://localhost/atg',
    'postgres://203.0.113.8/atg',
    'postgres://localhost.example.org/atg',
    'postgres://localhost@external.invalid/atg',
    'postgres://localhost:0/atg',
    'postgres://localhost/test',
    'postgres://localhost/atg_dev_',
    'postgres://localhost/atg_test_2',
    'postgres://localhost/atg?host=external.invalid',
    'postgres://localhost/atg?database=atg',
    'postgres://localhost/atg#fragment',
    'postgres://localhost/atg?',
    'postgres://localhost/atg%3Fhost=localhost',
    'postgres://%2ftmp/atg',
    'invalid',
  ])('refuses ambiguous or external address %s', (address) => {
    expect(() => localFixtures(address)).toThrow('Use a local development');
  });
  it('does not return credentials from malformed URLs', () => {
    expect(() => localFixtures('postgres://user:examplePassword@[bad/atg')).toThrow(
      /^Use a local development PostgreSQL URL without options for integration tests\.$/,
    );
  });
});
