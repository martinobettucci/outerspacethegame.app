/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import {
  validFuelLimits, type FuelLimits,
  MAX_PROGRAMME_DAYS,
  MAX_PROGRAMME_TONNES,
  MIN_PROGRAMME_POINTS,
  MAX_PROGRAMME_POINTS,
  UNIVERSE_SIZE_PC,
  isExchangeResource,
  safetyChecks,
  type FlightProgramme,
} from '@atg/shared';
import { z } from 'zod';

const pointId = z
  .string()
  .uuid()
  .transform((id) => id.toLowerCase());
const coordinate = z.number().finite().min(0).lt(UNIVERSE_SIZE_PC);
const location = z.object({ x: coordinate, y: coordinate }).strict();
const point = location.extend({ id: pointId });
const decimal = (digits: number, zero = false) =>
  z
    .number()
    .finite()
    .min(zero ? 0 : 10 ** -digits)
    .max(MAX_PROGRAMME_TONNES)
    .refine((n) => Number(n.toFixed(digits)) === n, 'Excess precision.');
const resource = z.string().max(48).refine(isExchangeResource, 'Unknown resource.');
const cargo = z.object({ resource, tons: decimal(3), floor: decimal(3, true) }).strict();
const gate = z
  .object({
    id: pointId,
    resource: resource.nullable(),
    tollCap: decimal(3, true),
    via: z.object({ entry: point, exit: point }).strict().optional(),
  })
  .strict();

const checks = z.unknown().transform((raw, ctx) => {
  const checked = safetyChecks.validateChecks(raw);
  if (!checked.ok) {
    ctx.addIssue({ code: 'custom', fatal: true, message: 'Check the departure conditions.' });
    return z.NEVER;
  }
  for (const item of checked.checks)
    if ('resource' in item && !isExchangeResource(item.resource)) {
      ctx.addIssue({ code: 'custom', fatal: true, message: 'Unknown resource for this condition.' });
      return z.NEVER;
    }
  return checked.checks;
});

const header = { period: z.number().int().min(1).max(MAX_PROGRAMME_DAYS), start: location, checks };
const between = { ...header, home: point, away: point };
export const flightSignature = z
  .discriminatedUnion('kind', [
    z.object({ ...between, kind: z.literal('shuttle'), out: cargo, back: cargo.nullable() }).strict(),
    z
      .object({
        ...between,
        kind: z.literal('trade'),
        fuelLimits: z.custom<FuelLimits>(validFuelLimits).optional(),
        out: cargo.extend({ minimum: decimal(6) }),
        back: z.object({ resource, tons: decimal(3), maximum: decimal(6) }).strict(),
        gate: gate.nullable(),
        refillBelow: z.number().int().min(0).max(100),
      })
      .strict(),
    z
      .object({
        ...header,
        kind: z.literal('patrol'),
        points: z.array(point).min(MIN_PROGRAMME_POINTS).max(MAX_PROGRAMME_POINTS),
        engage: z.enum(['hold', 'retaliate', 'unknown', 'all']),
      })
      .strict(),
    z.object({ ...header, kind: z.literal('escort'), leader: pointId, retaliate: z.boolean() }).strict(),
    z
      .object({
        ...header,
        kind: z.literal('support'),
        leader: pointId,
        resource,
        limit: decimal(3),
        floor: decimal(3, true),
      })
      .strict(),
  ])
  .superRefine((signature, ctx) => {
    const plan: FlightProgramme = signature;
    function invalid(message: string) {
      ctx.addIssue({ code: 'custom', message });
    }
    if (plan.kind === 'shuttle' || plan.kind === 'trade') {
      if (plan.home.id === plan.away.id) invalid('Choose a different port.');
      if (Math.hypot(plan.home.x - plan.start.x, plan.home.y - plan.start.y) > 1e-6)
        invalid('Review the home position.');
      if (plan.kind === 'trade') {
        if (
          plan.out.resource === 'fuel_cells' ||
          plan.back.resource === 'fuel_cells' ||
          plan.back.resource === plan.out.resource
        )
          invalid('Choose two different goods to trade against fuel cells.');
        if (plan.gate?.via) {
          const { entry, exit } = plan.gate.via;
          if (entry.id === exit.id || entry.id === plan.away.id || exit.id === plan.home.id)
            invalid('Gate ends cross the selected ports.');
          if (
            (entry.id === plan.home.id && (entry.x !== plan.home.x || entry.y !== plan.home.y)) ||
            (exit.id === plan.away.id && (exit.x !== plan.away.x || exit.y !== plan.away.y))
          )
            invalid('Review the gate positions.');
        }
        if (plan.gate?.resource === null && plan.gate.tollCap !== 0)
          invalid('A free gate has no toll allowance.');
      }
    }
    if (plan.kind === 'patrol' && new Set(plan.points.map((p) => p.id)).size !== plan.points.length)
      invalid('Each patrol stop must be unique.');
    if (plan.kind === 'support' && !['fuel_cold', 'fuel_hot', 'fuel_gas'].includes(plan.resource))
      invalid('Select a propellant.');
    for (const check of plan.checks) {
      if (check.kind === 'stock' && !(plan.kind === 'shuttle' || plan.kind === 'trade'))
        invalid('Stock needs a reviewed port.');
      if (
        check.kind === 'price' &&
        !(
          plan.kind === 'trade' &&
          check.resource === (check.side === 'sell' ? plan.out.resource : plan.back.resource)
        )
      )
        invalid('Choose the signed commodity and side of this trade.');
      if (check.kind === 'toll' && !(plan.kind === 'trade' && plan.gate))
        invalid('A toll check requires a gate.');
      if (check.kind === 'rights' && !(plan.kind === 'trade' || plan.kind === 'shuttle'))
        invalid('Choose a destination port before a rights check.');
    }
  });
export const programmeControl = z
  .object({
    id: pointId,
    wake: z.number().int().nonnegative().safe(),
    command: z.enum(['stop', 'resume']),
  })
  .strict();
export const stationParam = z.object({ id: pointId }).strict();
