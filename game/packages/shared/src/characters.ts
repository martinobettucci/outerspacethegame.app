/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
import { SeededStream } from './rng.js';

/** A character is she, he or androgynous (GB §12). Nothing depends on it but
 * the picture and the words. */
export const GENDERS = ['she', 'he', 'androgynous'] as const;
export type Gender = (typeof GENDERS)[number];

/** Faces drawn for one people, one role and one gender. It may be raised for
 * the characters to come. Lowering it would leave some without a picture. */
export const FACES_PER_LOOK = 3;

export interface Look {
  gender: Gender;
  /** From 1 to FACES_PER_LOOK. */
  face: number;
}

export const isGender = (value: unknown): value is Gender => (GENDERS as readonly unknown[]).includes(value);

/** The look a character keeps for life. Every creation calls this function.
 * It has a stream of its own: the people, role, rarity and figures drawn for
 * the same key do not move. */
export function drawLook(seed: string, key: string): Look {
  const stream = new SeededStream(seed, `look:${key}`);
  return { gender: GENDERS[stream.int(0, GENDERS.length - 1)]!, face: stream.int(1, FACES_PER_LOOK) };
}
