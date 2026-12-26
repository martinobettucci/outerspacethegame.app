/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { describe, expect, it } from 'vitest';
import type { BourseDesk, BourseOptionRow, BourseOptionReceipt, BoursePosition } from '@atg/shared';
import { currentContract, acting, writing, payment, usableTitles } from './options';

const opened = {
  bodyId: 'Z',
  name: 'Zemi',
  x: 0,
  y: 0,
  open: true,
  suspended: false,
  own: false,
  canOpen: false,
};
const now = Date.parse('2026-12-24T11:00:00Z');
const end = new Date(now + 3600_000).toISOString();
const signing = {
  kind: 'call' as const,
  premium: { resource: 'water', mT: 400 },
  mT: 1000,
  strike: 2_000_000,
  days: 7,
  depot: 'A',
};
const card: BourseOptionRow = {
  id: 'right',
  revision: 4,
  bodyId: 'Z',
  base: 'ore',
  quote: 'water',
  quoteMt: 2000,
  listed: true,
  writer: false,
  holder: false,
  resale: false,
  pending: false,
  cover: null,
  expiresAt: end,
  ...signing,
};
const receipt: BourseOptionReceipt = {
  ok: true,
  refusal: null,
  missingMt: null,
  optionId: card.id,
  revision: card.revision,
  expiresAt: end,
  lock: { resource: 'ore', principalMt: 1000, bondMt: 100 },
  receive: null,
  protection: null,
  dueAt: null,
  pending: false,
};
function desk(own: BourseOptionRow = card): BourseDesk {
  return {
    places: [opened],
    orders: [],
    options: [own],
    positions: [],
    trips: [],
    carrierOffers: [],
    depots: [{ bodyId: 'A', name: 'A', stock: {}, free: {}, sharePct: {}, keeps: { oxygen: false, silicon: false } }],
    ships: [],
    serverNow: new Date(now).toISOString(),
    timeScale: 1,
  };
}
describe('Final checks before signing', () => {
  it('signs the chosen side of a covered contract, and only while a depot is available', () => {
    const quote = writing(opened, 'ore', 'water', signing)!;
    expect(quote.terms.quoteMt).toBe(2000);
    expect(quote.input).toMatchObject({ action: 'write', depot: { kind: 'world', bodyId: 'A' } });
    expect(payment('title')).toEqual({ kind: 'title' });
    expect(writing(opened, 'ore', 'water', { ...signing, days: 13 })).toBeNull();
    expect(writing({ ...opened, open: false }, 'ore', 'water', signing)).toBeNull();
    expect(currentContract(quote, desk(), now, receipt)).toBe(true);
    const other = writing(opened, 'ore', 'water', { ...signing, kind: 'put' })!;
    expect(currentContract(other, desk(), now, receipt)).toBe(false);
    expect(
      currentContract(other, desk(), now, {
        ...receipt,
        lock: { resource: 'water', principalMt: 2000, bondMt: 0 },
      }),
    ).toBe(true);
    expect(currentContract(quote, { ...desk(), depots: [] }, now, receipt)).toBe(false);
    expect(currentContract(quote, desk(), Date.parse(end), receipt)).toBe(false);
  });
  it('keeps rights after suspension but refuses new orders, wrong proceeds and stale versions', () => {
    const suspended = { ...desk(), places: [{ ...opened, open: false, suspended: true }] };
    const exercise = acting(card, opened.name, { action: 'exercise', depot: 'A' });
    const paying = {
      ...receipt,
      lock: { resource: 'water', principalMt: 2000, bondMt: 0 },
      receive: { resource: 'ore', grossMt: 1000, feeMt: 3 },
    };
    expect(currentContract(exercise, suspended, now, paying)).toBe(true);
    expect(currentContract(exercise, suspended, now, { ...paying, revision: 5 })).toBe(false);
    expect(
      currentContract(exercise, suspended, now, {
        ...paying,
        receive: { ...paying.receive, resource: 'water' },
      }),
    ).toBe(false);
    expect(currentContract(exercise, desk({ ...card, pending: true }), now, paying)).toBe(false);
    const buy = acting(card, opened.name, { action: 'buy', depot: 'A' });
    const premium = { ...receipt, lock: { resource: 'water', principalMt: 400, bondMt: 0 } };
    expect(currentContract(buy, desk(), now, premium)).toBe(true);
    expect(currentContract(buy, suspended, now, premium)).toBe(false);
    expect(currentContract(buy, desk(), now, { ...premium, optionId: 'another' })).toBe(false);
    expect(currentContract(buy, desk(), now, { ...premium, revision: 1 })).toBe(false);
  });
  it('distinguishes withdrawing a resale from releasing writer cover', () => {
    const writer = {
      ...card,
      writer: true,
      cover: { resource: 'ore', lockedMt: 1000, bondMt: 100, depot: payment('A') },
    };
    const cancel = acting(writer, opened.name, { action: 'cancel' });
    expect(currentContract(cancel, desk(writer), now, receipt)).toBe(true);
    expect(currentContract(cancel, desk(writer), now, { ...receipt, lock: null })).toBe(false);
    expect(
      currentContract(cancel, desk(writer), now, { ...receipt, lock: { ...receipt.lock!, bondMt: 0 } }),
    ).toBe(false);
    const holder = { ...card, resale: true, holder: true };
    const withdraw = acting(holder, opened.name, { action: 'cancel' });
    expect(currentContract(withdraw, desk(holder), now, receipt)).toBe(false);
    expect(currentContract(withdraw, desk(holder), now, { ...receipt, lock: null })).toBe(true);
    const offer = acting(holder, opened.name, { action: 'resell', premiumMt: 620 });
    expect(offer.terms.premium.mT).toBe(620);
    expect(
      currentContract(offer, desk(holder), now, {
        ...receipt,
        lock: null,
        receive: { resource: 'water', grossMt: 620, feeMt: 2 },
      }),
    ).toBe(true);
    expect(card.premium.mT).toBe(400);
  });
  it('reserves on-site spot titles for writing and excludes locked or dated claims from payment', () => {
    const free: BoursePosition = {
      bodyId: 'Z',
      place: 'Zemi',
      resource: 'water',
      maturityAt: null,
      dueAt: null,
      depotBodyId: null,
      mT: 2000,
      onSiteMt: 1000,
      lockedMt: 0,
      bondMt: 0,
    };
    const unsettled = { ...free, resource: 'ore', onSiteMt: 0 };
    const d = {
      ...desk(),
      positions: [
        free,
        unsettled,
        { ...free, maturityAt: end },
        { ...free, lockedMt: 2000 },
        { ...free, bodyId: 'A' },
      ],
    };
    expect(usableTitles(d, 'Z', true)).toEqual([free]);
    expect(usableTitles(d, 'Z', false)).toEqual([free, unsettled]);
  });
});
