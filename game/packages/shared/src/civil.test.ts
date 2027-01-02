/** @verifies docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { expect, test } from 'vitest';
import {
  availableDelivery,
  blueprint,
  climatePlan,
  climateProgress,
  fullyFunded,
  improvedGrade,
  isProgramme,
  outstanding,
  reviewedPayment,
  siteStock,
  type Delivery,
} from './civil.js';
const node = 'terraformer';
test('applies the local research modifier before the first payment, never to the modules', () => {
  expect(blueprint(node, 1).total).toEqual({ steel: 2000, cells: 1500, crystal: 500, cores: 5 });
  expect(blueprint(node, 0.7).total).toEqual({ steel: 1400, cells: 1050, crystal: 350, cores: 5 });
  expect(blueprint('artificial_planet_yard', 0.9).total).toEqual({
    steel: 4500,
    cells: 2700,
    crystal: 900,
    cores: 0,
  });
  expect(isProgramme('lab')).toBe(false);
});
test('keeps climate and quantities separate and refuses duplicate, idle or malformed transfers', () => {
  const stock = siteStock(
    { steel_h: 25.85, fuel_cells: 1899, crystal_hot: 1000, crystal_cold: 498.99 },
    'cold',
    3,
  );
  const initial = blueprint(node, 1);
  const offer: Delivery = {
    node,
    total: initial.total,
    delivery: availableDelivery(initial, stock),
    revision: 0,
  };
  expect(offer.delivery).toEqual({ steel: 25, cells: 1500, crystal: 498, cores: 3 });
  const paid = reviewedPayment(initial, offer)!;
  expect(outstanding(paid)).toEqual({ steel: 1975, cells: 0, crystal: 2, cores: 2 });
  expect(fullyFunded(paid)).toBe(false);
  expect(reviewedPayment(paid, offer)).toBeNull();
  expect(reviewedPayment(initial, { ...offer, total: blueprint(node, 0.9).total })).toBeNull();
  expect(reviewedPayment(initial, { ...offer, delivery: initial.paid })).toBeNull();
  for (const steel of [Infinity, NaN, 0.5, -1, 2001])
    expect(reviewedPayment(initial, { ...offer, delivery: { ...offer.delivery, steel } })).toBeNull();
  expect(fullyFunded(reviewedPayment(paid, { ...offer, revision: 1, delivery: outstanding(paid) })!)).toBe(
    true,
  );
  expect(initial).toEqual(blueprint(node, 1));
});
test('steps up exactly one grade, with fixed and already commissioned worlds excluded', () => {
  expect((['F', 'E', 'D', 'C', 'B', 'A'] as const).map(improvedGrade)).toEqual([
    'E',
    'D',
    'C',
    'B',
    'A',
    null,
  ]);
  expect(climatePlan('m', 'D', { completedAt: null, artificial: false })).toEqual({
    next: 'C',
    limit: 26400,
  });
  expect(climatePlan('m', 'C', { completedAt: null, artificial: true }).next).toBeNull();
  expect(climatePlan('s', 'B', { completedAt: '2026-04-04', artificial: false }).next).toBeNull();
});
test('uses the recorded interval even when the local clock is early or late', () => {
  const cycle = {
    buildingId: 'a',
    startedAt: new Date(100).toISOString(),
    dueAt: new Date(200).toISOString(),
  };
  expect([0, 100, 160, 230].map((n) => climateProgress(cycle, n))).toEqual([0, 0, 0.6, 1]);
});
