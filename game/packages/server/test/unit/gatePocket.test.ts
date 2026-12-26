/** @verifies docs/BACKLOG.md#O6-36 | docs/BACKLOG.md#O2-24 | docs/DAT.md §§14.16/14.51 | docs/GAME_BOOK.md §§6/22/27 | docs/DESIGN_GUIDE.md §9.3 | docs/FLIGHT.md §16 */
import type pg from 'pg';
import { describe, it, expect, vi } from 'vitest';
import { prepareGateSun } from '../../src/db/gateProof.js';
import { gatePlayer } from '../../src/db/proofIndustry.js';

const played = 'postgres://localhost/atg_dev_proof_gatelost_15';
const technical = 'postgres://127.0.0.1/atg_dev_e2e_loop';
const tag = 'e2e-gatelost-edge-2@test.local';
const { email } = gatePlayer;
function probe(connectionString: string, rowCount = 1) {
  const query = vi.fn().mockResolvedValue({ rowCount });
  return { query, pool: { options: { connectionString }, query } as unknown as pg.Pool };
}

describe('Newborn late-life pocket guard', () => {
  it.each([
    [technical, email],
    [played, tag],
    [technical, 'e2e-gatelost-normal@host.example'],
    [technical, 'e2e-abc@test.local'],
    [played, 'ordinary@atg.local'],
    [played + 'a', email],
    [played.replace('gatelost', 'gate'), email],
    [technical + '?options=1', tag],
    [technical.replace('127.0.0.1', 'example.org'), tag],
    [technical + '#other', tag],
    [played.replace('localhost', 'localhost.example.org'), email],
    [played.replace('postgres:', 'https:'), email],
    ['postgres://localhost/atg', tag],
    ['postgres://localhost/atg_test', email],
  ])('refuses other destinations and captains before opening the database %s, %s', async (db, who) => {
    const { pool, query } = probe(db);
    await expect(prepareGateSun(pool, who, 'far')).rejects.toThrow('new local');
    expect(query).not.toHaveBeenCalled();
  });
  it('restricts technical preparation to the same pocket and leaves stellar fuel intact', async () => {
    const { pool, query } = probe(technical);
    await prepareGateSun(pool, tag, 'far');
    expect(query).toHaveBeenCalledTimes(1);
    const [, args] = query.mock.calls[0]!;
    expect(args).toEqual([
      expect.stringContaining(':starter:' + tag),
      'far',
      expect.stringContaining(':wild:' + tag + ':'),
      null,
      expect.stringContaining(':star:' + tag),
      'atg_dev_e2e_loop',
    ]);
  });
  it('fails closed if a nominally valid destination is already changed or missing', async () => {
    const { pool } = probe(technical, 0);
    await expect(prepareGateSun(pool, tag, 'far')).rejects.toThrow('virgin destination');
  });
});
