/** @spec docs/BACKLOG.md#O1-68 | docs/ASSET_PIPELINE.md §10.14 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 */
import { PEOPLES, POD_ROLES, GENDERS, FACES_PER_LOOK } from '@atg/shared';

/** What a picture is chosen from. Gender and face are missing only on a
 * character described before O1.68, such as an old receipt. */
export interface CrewLook { role: string; people: string; gender?: string; face?: number }

export const faceFile = ({ people, role, gender, face }: CrewLook) => `${people}-${role}-${gender}-${face}`;

/** The faces that have a picture, by file name without its extension. Add a
 * name here with its file in `public/generated/crew/`. A test compares the two,
 * so the screen never asks for a file that does not exist. Every face has its
 * picture, and a test compares the list with the directory. */
export const DRAWN_FACES: ReadonlySet<string> = new Set<string>(
  PEOPLES.flatMap((people) =>
    POD_ROLES.flatMap((role) =>
      GENDERS.flatMap((gender) =>
        Array.from({ length: FACES_PER_LOOK }, (_, i) => faceFile({ people, role, gender, face: i + 1 }))
      )
    )
  )
);

/** The only place that chooses the picture of a character. The sheet now
 * serves only a character described without a gender or a face. */
export function crewPicture(look: CrewLook, drawn: ReadonlySet<string> = DRAWN_FACES) {
  const own = faceFile(look);
  if (drawn.has(own)) {
    return { backgroundImage: `url(/generated/crew/${own}.webp)`, backgroundSize: 'cover', backgroundPosition: 'center' };
  }
  const cell = POD_ROLES.findIndex((role) => role === look.role);
  const people = PEOPLES.find((p) => p === look.people);
  if (!people || cell < 0) return null;
  return {
    backgroundImage: `url(/generated/crew-${people}.webp)`,
    backgroundSize: '300% 200%',
    backgroundPosition: `${(cell % 3) * 50}% ${Math.floor(cell / 3) * 100}%`,
  };
}
