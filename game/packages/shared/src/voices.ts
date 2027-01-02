/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.1/12.8 */
/**
 * Whose voice answers for a ship or a ground unit of the player. Pure rules:
 * the server reads who is aboard or who lives there, and applies them.
 */
import { GENDERS, type Gender } from './characters.js';
import { SeededStream } from './rng.js';
import { PEOPLES, type People } from './types.js';

export interface Voice {
  people: People;
  gender: Gender;
}

export interface Aboard extends Voice {
  role: string;
  awake: boolean;
}

/** The awake pilot, otherwise the first awake character, both in the order of
 * the crew manifest. Null when nobody aboard is awake. */
export function shipVoice(manifest: readonly Aboard[]): Voice | null {
  const awake = manifest.filter((person) => person.awake);
  const holder = awake.find((person) => person.role === 'pilot') ?? awake[0];
  return holder ? { people: holder.people, gender: holder.gender } : null;
}

/**
 * The crew of a ground unit is not stored. Its identifier draws it from the
 * residents of its world, each people in proportion of its number, and the
 * gender from the three. Each people has its own draw, weighted by its number,
 * and the best one wins: while the shares hold, the voice does not change. When
 * they move, a unit only changes toward a people whose share grew.
 */
export function unitVoice(unitId: string, residents: Readonly<Record<People, number>> | null): Voice | null {
  let chosen: People | null = null;
  let best = Infinity;
  for (const people of PEOPLES) {
    const count = residents?.[people] ?? 0;
    if (!(count > 0)) continue;
    const wait = -Math.log(1 - new SeededStream(unitId, `voice:people:${people}`).float()) / count;
    if (wait < best) {
      best = wait;
      chosen = people;
    }
  }
  if (!chosen) return null;
  return { people: chosen, gender: GENDERS[new SeededStream(unitId, 'voice:gender').int(0, GENDERS.length - 1)]! };
}
