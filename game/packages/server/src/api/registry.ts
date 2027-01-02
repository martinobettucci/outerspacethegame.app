/** @spec docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { invalidInput } from './problem.js';
import { validation } from '../messages/catalogue.js';
import { archiveCustody, custodyInventory, packSubject, releaseSubject } from '../custody/deposit.js';
import {
  readManifestQuery,
  orderSubjectBody,
  releaseSubjectBody,
  inspectSubjectQuery,
} from '../custody/receiptInput.js';
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { CHARTER_HULL_LIMIT, DEPOSIT_FLOOR_PERCENT } from '@atg/shared';
import { foundHolding } from '../services/firstResidents.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import type { Config } from '../config.js';
import { requestCharter, resolveCharter, listCharters } from '../services/charters.js';
const hosts = new Set(['127.0.0.1', '[::1]', 'localhost']);
const localAddr = new Set(['::1', '127.0.0.1', '::ffff:127.0.0.1']);

/** Never rely on a front-end preference, a URL suffix, a forwarded
 * address, or a fast game clock to make a local service available. */
export function localRegistry(
  config: Pick<Config, 'DATABASE_URL' | 'CLIENT_ORIGIN' | 'ATG_LOCAL_REGISTRY'>,
  mode = process.env.NODE_ENV,
) {
  if (!config.ATG_LOCAL_REGISTRY || !['development', 'test'].includes(mode ?? '')) return false;
  try {
    const db = new URL(config.DATABASE_URL),
      origin = new URL(config.CLIENT_ORIGIN);
    return (
      db.protocol === 'postgres:' &&
      db.port === '55432' &&
      hosts.has(db.hostname) &&
      !db.search &&
      !db.hash &&
      /^\/atg(?:_test|_dev_[a-z0-9_]+)?$/.test(db.pathname) &&
      origin.protocol === 'http:' &&
      hosts.has(origin.hostname) &&
      origin.origin === config.CLIENT_ORIGIN
    );
  } catch {
    return false;
  }
}

const worldCount = z.union([z.literal(1), z.literal(5)]);
const grade = z.enum(['E', 'D', 'C']).nullable();
const quote = z.object({ requestId: z.string().uuid(), worlds: worldCount, minimumGrade: grade }).strict();
const review = z
  .object({
    id: z.string().uuid(),
    worlds: worldCount,
    minimumGrade: grade,
    currency: z.literal('EUR'),
    totalCents: z.number().int().positive().safe(),
    depositPercent: z.number().int().min(DEPOSIT_FLOOR_PERCENT).max(100),
  })
  .strict();
const page = z.object({ before: z.string().uuid().optional() }).strict();
const noParameters = z.object({}).strict();
const invalid = (reply: FastifyReply) =>
  reply.status(400).send(invalidInput(reply, validation.registry));
type Identity = (req: FastifyRequest) => Promise<{ id: string }>;

export function registerLocalRegistry(
  app: FastifyInstance,
  config: Config,
  pool: pg.Pool,
  requirePlayer: Identity,
  wrap: (reply: FastifyReply, run: () => Promise<unknown>) => Promise<unknown>,
) {
  if (!localRegistry(config)) return;
  const n = z.number().int().safe().nonnegative();
  const expedition = z
    .object({
      bodyId: z.string().uuid(),
      hulls: z
        .array(
          z
            .object({
              shipId: z.string().uuid(),
              manifest: z.object({ children: n, actives: n, seniors: n }).strict(),
            })
            .strict(),
        )
        .min(1)
        .max(CHARTER_HULL_LIMIT),
    })
    .strict();
  const owner = async (req: FastifyRequest, reply: FastifyReply) => {
    reply.header('Cache-Control', 'private, no-store');
    const p = await requirePlayer(req);
    const source = req.headers.origin;
    if (
      !localAddr.has(req.ip) ||
      (source !== undefined && source !== config.CLIENT_ORIGIN) ||
      req.headers['x-atg-viewer'] !== p.id ||
      (req.method === 'POST' && !source)
    ) {
      throw Object.assign(new Error('This desk is not available in the active session.'), {
        statusCode: 403,
      });
    }
    return p.id;
  };
  app.get('/registry/custody', async (req, reply) => {
    const actor = await owner(req, reply),
      q = inspectSubjectQuery.safeParse(req.query);
    if (!q.success) return invalid(reply);
    return wrap(reply, () => custodyInventory(pool, actor, q.data.hostId));
  });
  app.get('/registry/custody/history', async (req, reply) => {
    const actor = await owner(req, reply),
      q = readManifestQuery.safeParse(req.query);
    if (!q.success) return invalid(reply);
    return wrap(reply, () => archiveCustody(pool, actor, q.data));
  });
  app.post('/registry/custody/pack', async (req, reply) => {
    const actor = await owner(req, reply),
      q = orderSubjectBody.safeParse(req.body);
    if (!q.success || !noParameters.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => packSubject(pool, actor, q.data, { scale: config.TIME_SCALE }));
  });
  app.post('/registry/custody/release', async (req, reply) => {
    const actor = await owner(req, reply),
      q = releaseSubjectBody.safeParse(req.body);
    if (!q.success || !noParameters.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => releaseSubject(pool, actor, q.data));
  });
  app.post('/registry/landfall', async (req, reply) => {
    const actor = await owner(req, reply),
      q = expedition.safeParse(req.body);
    if (!q.success || !noParameters.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => foundHolding(pool, actor, q.data.bodyId, q.data.hulls));
  });
  app.get('/registry/charters', async (req, reply) => {
    const actor = await owner(req, reply),
      q = page.safeParse(req.query);
    if (!q.success) return invalid(reply);
    return wrap(reply, () => listCharters(pool, actor, q.data.before));
  });
  app.post('/registry/charters/quote', async (req, reply) => {
    const actor = await owner(req, reply),
      q = quote.safeParse(req.body);
    if (!q.success || !noParameters.safeParse(req.query).success) return invalid(reply);
    return wrap(reply, () => requestCharter(pool, actor, q.data));
  });
  for (const act of ['cancel', 'confirm'] as const) {
    app.post('/registry/charters/' + act, async (req, reply) => {
      const actor = await owner(req, reply),
        q = review.safeParse(req.body);
      if (!q.success || !noParameters.safeParse(req.query).success) return invalid(reply);
      return wrap(reply, () => resolveCharter(pool, actor, q.data, act));
    });
  }
}
