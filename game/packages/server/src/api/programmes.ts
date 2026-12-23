/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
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
        .send({ error: 'invalid_input', message: 'Review the route, quantities and conditions.' });
    return wrap(reply, async () => ({
      programme: await signFlight(pool, player.id, hull.data.id, plan.data),
    }));
  });
  app.post('/ships/:id/programme/control', async (req, reply) => {
    const player = await requirePlayer(req);
    const hull = stationParam.safeParse(req.params),
      op = programmeControl.safeParse(req.body);
    if (!hull.success || !op.success)
      return reply.status(400).send({ error: 'invalid_input', message: 'Check the current order.' });
    return wrap(reply, async () => ({
      programme: await amendFlight(pool, player.id, hull.data.id, op.data),
    }));
  });
}
