/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import { invalidInput } from './problem.js';
import { validation } from '../messages/catalogue.js';
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type pg from 'pg';
import { amendFlight, fleetProgrammes, signFlight } from '../services/flightProgrammes.js';
import { flightSignature, programmeControl, stationParam } from '../services/flightSignature.js';

export function registerFlightProgrammes(
  app: FastifyInstance,
  pool: pg.Pool,
  requirePlayer: (req: FastifyRequest) => Promise<{ id: string }>,
  wrap: (reply: FastifyReply, run: () => Promise<unknown>) => Promise<unknown>,
) {
  app.get('/ships/programmes', async (req, reply) => {
    const player = await requirePlayer(req);
    reply.header('Cache-Control', 'private, no-store');
    return { viewer: player.id, programmes: await fleetProgrammes(pool, player.id) };
  });
  app.post('/ships/:id/programme', async (req, reply) => {
    const player = await requirePlayer(req);
    const hull = stationParam.safeParse(req.params),
      plan = flightSignature.safeParse(req.body);
    if (!hull.success || !plan.success)
      return reply
        .status(400)
        .send(invalidInput(reply, validation.course));
    return wrap(reply, async () => ({
      programme: await signFlight(pool, player.id, hull.data.id, plan.data),
    }));
  });
  app.post('/ships/:id/programme/control', async (req, reply) => {
    const player = await requirePlayer(req);
    const hull = stationParam.safeParse(req.params),
      op = programmeControl.safeParse(req.body);
    if (!hull.success || !op.success)
      return reply.status(400).send(invalidInput(reply, validation.programme));
    return wrap(reply, async () => ({
      programme: await amendFlight(pool, player.id, hull.data.id, op.data),
    }));
  });
}
