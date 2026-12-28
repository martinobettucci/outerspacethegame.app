/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
import { expect } from 'vitest';
import { referenceDays } from '../src/services/fairValue.js';

const references = [...new Set(Object.values(referenceDays()).map(String))];

/** Check the whole wire reply, including failures, messages and the fresh
 * terms returned with a stale signature. Also catch unlabelled raw costs. */
export function publicPrices<T extends { body: string }>(reply: T): T {
  expect(reply.body).not.toMatch(/census|recensement|referenceDays|balancedRates|work_weight|basket_range|podPrices|geometric mean|moyenne géométrique/i);
  expect(reply.body).not.toMatch(/"(?:weight|reference|blend|basket|totalT|snapshot|formula|workDays)"\s*:/i);
  for (const cost of references) expect(reply.body).not.toContain(cost);
  return reply;
}
