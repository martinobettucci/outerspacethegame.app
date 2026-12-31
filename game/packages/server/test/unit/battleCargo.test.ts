/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
import { describe, expect, it, vi } from 'vitest';
import type pg from 'pg';
import { projectSalvo, type SalvoSubject } from '../../src/services/combatReports.js';
import { recordSalvageReceipt, recordTradeReceipts } from '../../src/services/combatRules.js';
import { COMBAT, JUNK_FIELD_EPSILON_T, isLiveJunk, junkHitHp } from '@atg/shared';
import { visibleJunkFields } from '../../src/services/junk.js';

describe('the loss receipt', () => {
  it('pins each prize once to a lost ship, even with repeated hits and identical names', () => {
    const subjects = new Map<string, SalvoSubject>([
      ['us', { owner: 'reader', name: 'Spar', shape: { kind: 'ship', category: 'combat', size: 'm' } }],
      ['foreign', { owner: 'other', name: 'Spar', shape: { kind: 'ship', category: 'cargo', size: 's' }, floating: { ore: 1.5 } }],
      ['safe', { owner: 'other', name: 'Spar', shape: { kind: 'ship', category: 'cargo', size: 's' }, floating: { gold: 3 } }],
    ]);
    const pairs = ['foreign', 'foreign', 'safe'].map(targetId => ({ sourceId: 'us', targetId }));
    const shots = pairs.map(() => ({ source: 'Spar', target: 'Spar', damage: 1 }));
    const read = () => projectSalvo('reader', undefined, subjects, shots, pairs, new Set(['foreign'])).hits;
    const projected = read();
    expect(projected.map(h => h.floating)).toEqual([{ ore: 1.5 }, undefined, undefined]);
    expect(JSON.stringify(projected)).not.toMatch(/other|foreign|gold/);
    expect(read()).toEqual(projected);
  });
});

describe('salvage and trades use one gross allowance', () => {
  const now = Date.UTC(2026, 11, 31, 15);
  function ledger(taken: number) {
    const query = vi.fn(async (sql: string, _values?: unknown[]) => {
      if (sql.includes('FROM players')) return { rows: [{ id: 'guest', created_at: new Date(now - 1) }] };
      if (sql.includes('FROM combat_receipts')) return { rows: [{ player_id: 'guest', tons: taken }] };
      return { rows: [] };
    });
    return { client: { query } as unknown as pg.PoolClient, query,
      writes: () => query.mock.calls.filter(([sql]) => /INSERT INTO combat_receipts|UPDATE players/.test(sql)) };
  }

  it('locks the account, counts the actual receipt and leaves its shield in place', async () => {
    const { client, query, writes } = ledger(COMBAT.receiptLimitT - 0.25);
    await recordSalvageReceipt(client, 'guest', 0.25, now);
    expect(query.mock.calls[0]![0]).toContain('FOR UPDATE');
    expect(writes()).toHaveLength(1);
    expect(writes()[0]![1]).toEqual([['guest'], '2026-12-31', [0.25]]);
  });

  it('refuses even a small excess without a write, and ordinary trade still voids protection', async () => {
    const { client, writes } = ledger(COMBAT.receiptLimitT);
    await expect(recordSalvageReceipt(client, 'guest', 0.001, now)).rejects.toMatchObject({ code: 'not_available' });
    expect(writes()).toEqual([]);
    await recordTradeReceipts(client, new Map([['guest', 0]]), now);
    expect(writes()[0]![0]).toContain('shield_voided_at');
  });
});

describe('reading the projected fields', () => {
  const scopes = { baseSkyPc: 100, shipPc: 20, telescopePcPerLevel: 20, probePc: 50 };
  const at = Date.UTC(2026, 11, 31, 15);
  const position = { x: 0.25, y: -0.25, as_of: new Date(at) };
  const read = (rows: object[]) => visibleJunkFields(
    { query: async () => ({ rows }) } as unknown as pg.Pool, 'reader', scopes, at);

  it('only carries the live local piles in an ordinary chart reading', async () => {
    const near = { ...position, id: 'local', on_site: true, amount_t: 0, floating: { ore: 1.5, water: 0.001 } };
    expect(await read([near, { ...near, id: 'absent', floating: {} },
      { ...near, id: 'distant', on_site: false },
      { ...near, id: 'faded', on_site: false, floating: { ore: 0.02 } },
      { ...near, id: 'early', as_of: new Date(at + 1) },
      { ...near, id: 'far', on_site: false, amount_t: 6.09 }])).toEqual([
      { id: 'local', x: 0.25, y: -0.25, amountT: 0, floating: { ore: 1.5 } },
      { id: 'distant', x: 0.25, y: -0.25, amountT: 0 },
      { id: 'far', x: 0.25, y: -0.25, amountT: 6.1 },
    ]);
  });

  it('does not round a live fragment balance into harmless cargo', async () => {
    const live = JUNK_FIELD_EPSILON_T + 0.02;
    const [field] = await read([{ ...position, id: 'mixed', amount_t: live, floating: { ore: 0.4 } }]);
    expect(isLiveJunk(field!.amountT)).toBe(true);
    expect(junkHitHp(field!.amountT)).toBeCloseTo(junkHitHp(live), 9);
  });
});
