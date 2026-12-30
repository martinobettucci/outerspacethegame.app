/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { ARTIFICIAL_LAND, type SkyPicture, type WorksStage } from '@atg/shared';
import type { PlanetBuilding } from '../../../api';
import { Atelier, paint } from '../atelier';
import type { DriveFrame } from '../architecture/buildingDrive';
import { QUAY, quayState } from '../quay';
import { quayDeck } from '../quayDeck';

/** The last cell has its own barge, steelwork and crane. A generic
 * demolition of the whole rear building would hide the live pumps.
 * Carry the crane in exactly the frame of the scaled deck. */
export function quayInspection(b: PlanetBuilding, stage: WorksStage, climate: string) {
  if (b.key !== ARTIFICIAL_LAND || stage === 'finished') return;
  const { plots, cells } = quayState(b);
  const k = .8 / Math.max(2.2, cells + .56), height = .36;
  const floor = new Atelier(12,3.55,climate);
  floor.box(paint.joint,[0,.042,0],[.9,.084,.9]);
  const water = height - .51 * k;
  floor.box(paint.glass,[0,(water+.084)/2,0],[.86,water-.084,.86]);
  const root = floor.finish('quay-' + stage);
  const deck = quayDeck({
    plots, climate, foot: (.084-height)/k,
    works: { cell: plots, stage, demolishing: b.status === 'demolishing' },
    link: { x: .34, z1: -.5 - QUAY.rim, z0: -.5 - QUAY.rim - QUAY.gap },
  });
  const frame = deck.group;
  frame.scale.setScalar(k);
  frame.position.set(-(cells-1)*k/2,height,0);
  root.add(frame);
  return {
    root, frame,
    tick(t: number, sky?: SkyPicture, still = false, power = 0, drive?: DriveFrame) {
      deck.tick(t, { still, night: Math.max(0, -(sky?.sun.height ?? 0)), power, shaft: drive?.seconds });
    },
  };
}
