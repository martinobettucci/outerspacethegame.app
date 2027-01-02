/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import type { FastifyReply } from 'fastify';
import type { CommandError } from '../services/planets.js';
import { refusalDetail, type Notice } from '@atg/shared';

/** Send just the selected text. Do not retain a viewer preference on the server. */
function localizedMessage(reply: FastifyReply, text: Notice) {
  const language = reply.request.headers['x-atg-language'] === 'fr' ? 'fr' : 'en';
  const vary = reply.getHeader('vary');
  const current =
    vary === undefined
      ? []
      : String(vary)
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean);
  if (!current.some((name) => name === '*' || name.toLowerCase() === 'x-atg-language')) {
    reply.header('Vary', [...current, 'X-ATG-Language'].join(', '));
  }
  reply.header('Content-Language', language);
  return text[language];
}

/**
 * The key and arguments let the client write the sentence again after a change of language.
 * The English sentence stays for the logs and for a page older than the key.
 */
export function refusalBody<C extends string>(reply: FastifyReply, error: C, refusal: Notice) {
  return {
    error,
    message: localizedMessage(reply, refusal),
    detail: { ...refusalDetail(refusal), en: refusal.en },
  };
}

export const commandProblem = (reply: FastifyReply, error: CommandError) =>
  refusalBody(reply, error.code, error.refusal);

export const invalidInput = (reply: FastifyReply, refusal: Notice) =>
  refusalBody(reply, 'invalid_input', refusal);
