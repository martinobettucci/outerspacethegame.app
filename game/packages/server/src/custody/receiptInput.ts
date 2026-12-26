/** @spec docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import { z } from 'zod';

/**
 * Input grammar of the physical receipt service.
 *
 * These schemas only decide whether an input is well formed. Ownership, prices
 * and the current state of a subject are never accepted from the client: the
 * server derives them from the session and the database.
 */

const NIL_UUID = '00000000-0000-0000-0000-000000000000';
const CANONICAL_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CANONICAL_INTEGER = /^(?:0|[1-9][0-9]*)$/;

const MAX_PAGE = 100_000;
const MAX_LIMIT = 64;
/** One below the int4 maximum, so that `revision + 1` still fits the column. */
const MAX_REVISION = 2_147_483_646;

/** Lowercase, hyphenated, non-nil UUID. Any version is accepted; nothing is normalised. */
const uuid = z
  .string()
  .regex(CANONICAL_UUID, 'Expected a canonical lowercase UUID')
  .refine((value) => value !== NIL_UUID, 'The nil UUID is not an identifier');

/** Query-string integer with exactly one accepted spelling per value. */
const queryInteger = (min: number, max: number) =>
  z
    .string()
    .max(String(max).length)
    .regex(CANONICAL_INTEGER, 'Expected a canonical decimal integer')
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));

export const readManifestQuery = z
  .object({
    page: queryInteger(0, MAX_PAGE).default('0'),
    limit: queryInteger(1, MAX_LIMIT).default('24'),
    active: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
  })
  .strict();

export const orderSubjectBody = z
  .object({
    requestId: uuid,
    hostId: uuid,
    kind: z.enum(['world', 'ship', 'unit', 'npc', 'article', 'card']),
    subjectId: uuid,
  })
  .strict()
  .superRefine(({ hostId, kind, subjectId }, ctx) => {
    const isWorld = kind === 'world';
    if (isWorld === (hostId === subjectId)) return;
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['subjectId'],
      message: isWorld
        ? 'A world is its own host: subjectId must equal hostId'
        : 'Only a world can be its own host: subjectId must differ from hostId',
    });
  });

/** Carries no requestId: the server recognises replays by receiptId and revision. */
export const releaseSubjectBody = z
  .object({
    receiptId: uuid,
    revision: z.number().int().min(1).max(MAX_REVISION),
    recipientId: uuid.optional(),
  })
  .strict();

export const inspectSubjectQuery = z.object({ hostId: uuid }).strict();

export const noQuery = z.object({}).strict();

export type ReadManifestQuery = z.output<typeof readManifestQuery>;
export type OrderSubjectBody = z.output<typeof orderSubjectBody>;
export type ReleaseSubjectBody = z.output<typeof releaseSubjectBody>;
export type InspectSubjectQuery = z.output<typeof inspectSubjectQuery>;
export type SubjectKind = OrderSubjectBody['kind'];
