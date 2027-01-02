/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import { currentRequestId, openRequest, type RunIn, type WorkQueued } from '../operations/requestLink.js';
import {
  RouteAllowlist,
  sanitizeRequestComplete,
  type RequestCompleteEvent,
} from '../operations/safeEvents.js';

export type RecordService = (record: WorkQueued | RequestCompleteEvent) => void;

function stdout(record: WorkQueued | RequestCompleteEvent) {
  console.log(JSON.stringify({ service: 'api', ...record }));
}

export function makeGateway(record: RecordService = stdout): FastifyInstance {
  const routes = new Set<string>();
  let templates = new RouteAllowlist([]);
  const contexts = new WeakMap<FastifyRequest, RunIn>();
  function write(entry: WorkQueued | RequestCompleteEvent) {
    try {
      const result: unknown = record(entry);
      if (result && typeof result === 'object') void Promise.resolve(result).catch(() => undefined);
    } catch {
      /* telemetry must not affect game commands */
    }
  }

  const app = Fastify({
    // Fastify's default serializers include user-controlled request paths.
    logger: false,
    requestIdHeader: false,
    frameworkErrors(error, req, reply) {
      // The router can reject a request before the onRequest hook.
      openRequest(write)(() => {
        const id = currentRequestId()!;
        const statusCode = error.code === 'FST_ERR_MAX_PARAM_LENGTH' ? 404 : 400;
        write(
          sanitizeRequestComplete(
            {
              method: req.method,
              route: null,
              statusCode,
              correlationId: id,
            },
            templates,
          ),
        );
        // No route schema exists yet. Return the same small JSON envelope
        // without invoking a route serializer or Fastify's raw URL fallback.
        reply.raw.writeHead(statusCode, { 'x-request-id': id, 'content-type': 'application/json' });
        reply.raw.end(JSON.stringify({ error: statusCode === 404 ? 'not_found' : 'invalid_input' }));
      });
    },
  });
  app.addHook('onRoute', (route) => {
    // Includes the CORS plugin's shared wildcard, which is deliberately
    // left unmatched. Only code-defined templates can appear in the log.
    if (!route.url.includes('*')) routes.add(route.url);
  });
  app.addHook('onReady', async () => {
    templates = new RouteAllowlist([...routes]);
  });
  app.addHook('onRequest', (req, reply, done) => {
    const run = openRequest(write);
    contexts.set(req, run);
    run(() => {
      req.id = currentRequestId()!;
      reply.header('x-request-id', req.id);
      done();
    });
  });
  // Body parsers may call back on a socket created outside the ALS scope.
  app.addHook('preHandler', (req, _reply, done) => {
    const run = contexts.get(req);
    if (run) run(done);
    else done();
  });
  app.addHook('onResponse', (req, reply, done) => {
    contexts.delete(req);
    write(
      sanitizeRequestComplete(
        {
          method: req.method,
          route: req.routeOptions.url,
          statusCode: reply.statusCode,
          correlationId: req.id,
          durationMs: reply.elapsedTime,
          errorCategory: reply.statusCode === 503 ? 'dependency_unavailable' : 'internal',
        },
        templates,
      ),
    );
    done();
  });
  app.setNotFoundHandler((_req, reply) => reply.status(404).send({ error: 'not_found' }));
  return app;
}
