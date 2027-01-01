/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 */
import * as T from 'three';
import type { ClinicFacts, Patient } from '../../../interior/clinic';
import { patientRole } from './clinicCrew';
import { BED, bedsAt, DOMED, FOOT, HUB_Z, hubOf } from './clinicPlan';
import { inPlace } from './clinicFront';
import { shine, tone } from './clinicShell';
import { Kit } from './kit';
import { hue, screen } from './machines';
import type { Matter } from './matter';
import type { Stage } from './stage';

/** Blankets of the ward, one colour for each bed. */
const WOOL = [0x8fb8a8, 0xc48a6c, 0xa9b7c4, 0xc9b17c] as const;
const HEAD = BED.half + 0.05;

/** A bed with its boards, its lamp, its small screen and the desk at its foot. A closed one has a
 * bare mattress, a folded blanket and no light: its lamps are drawn out. */
export function bed(kit: Kit, i: number, open: boolean, used: boolean, on: number) {
  const { top, half, deep } = BED, lit = open ? on : 0, wool = WOOL[i]!;
  inPlace(kit, bedsAt(3)[i]!, (k) => {
    k.part('bed ' + (i + 1), () => {
      k.box('panel', tone.pearl, [0, top - 0.2, 0], [2 * half, 0.14, 2 * deep], { bevel: 0.05 }); k.box('machine', tone.slate, [0, 0.24, 0], [1.3, 0.3, 0.56], { bevel: 0.06 }); k.box('machine', tone.carbon, [0, 0.051, 0], [1.5, 0.1, 0.7]);
      k.box('panel', tone.pearl, [-HEAD, 0.68, 0], [0.08, 0.96, 2 * deep + 0.06], { bevel: 0.035 }); k.box('steel', tone.brass, [-HEAD, 1.18, 0], [0.09, 0.03, 2 * deep + 0.07], { bevel: 0.008 });
    });
    k.part('bedding', () => { k.box('cloth', open ? tone.linen : 0xb9b5aa, [0, top - 0.065, 0], [2 * half - 0.06, 0.13, 2 * deep - 0.06], { bevel: 0.045 }); if (open) k.box('cloth', 0xf3efe4, [-half + 0.26, top + 0.045, 0], [0.36, 0.1, 0.56], { bevel: 0.045 }); });
    // Whoever lies there has their own blanket: an empty bed keeps it folded at its foot.
    if (!used) k.part('blanket', () => { for (const s of [0, 1]) k.box('cloth', wool, [half - 0.36, top + 0.035 + s * 0.065, 0], [0.44 - s * 0.04, 0.065, 0.66], { bevel: 0.028 }); });
    // Under the glass there is no room for a lamp on a post, nor for a desk.
    if (i === DOMED) { k.part('bed ' + (i + 1), () => k.box('lamp', shine(tone.ice, 3 * lit), [-HEAD + 0.05, 1.1, 0], [0.012, 0.05, 0.7], { bevel: 0 })); return; }
    k.part('bed head ' + (i + 1), () => {
      const at = -half + 0.1, back = -deep - 0.26;
      k.rod('steel', tone.brass, [at, 0.03, back], [at, 2.05, back], 0.025, 0.025, 12); k.rod('machine', tone.carbon, [at, 0.001, back], [at, 0.03, back], 0.2, 0.18, 22);
      k.rod('panel', tone.pearl, [at, 2.02, back], [at, 2.22, back], 0.2, 0.08, 22, false); k.rod('lamp', shine(hue.warm, 5 * lit), [at, 2.03, back], [at, 2.06, back], 0.15, 0.15, 20);
      k.box('panel', tone.pearl, [at + 0.62, 1.42, back - 0.05], [0.62, 0.42, 0.05]); screen(k, tone.mint, 0.8 * lit, [at + 0.62, 1.42, back + 0.02], 0.5, 0.3, i + 5); k.rod('steel', tone.brass, [at, 1.42, back - 0.04], [at + 0.32, 1.42, back - 0.04], 0.016, 0.016, 8);
    });
    k.part('foot desk ' + (i + 1), () => { const at = FOOT.dx; k.box('panel', tone.pearl, [at, (FOOT.top - 0.04) / 2 + 0.001, 0], [FOOT.width - 0.06, FOOT.top - 0.04, FOOT.deep - 0.1], { bevel: 0.04 }); k.box('concrete', tone.wood, [at, FOOT.top - 0.02, 0], [FOOT.width, 0.04, FOOT.deep], { bevel: 0.012 }); });
  });
}

/** Somebody who rests in a bed, in their clothes, under a blanket up to the chest. */
export function resting(stage: Stage, root: T.Group, m: Matter, level: number, seed: string, { patients }: Pick<ClinicFacts, 'patients'>) {
  return patients.filter((p): p is Patient => p.place === 'bed').map((p) => {
    const role = patientRole(p, seed), { u, v, y: floor, yaw } = bedsAt(level)[p.n - 1]!, y = BED.top, person = stage.wardrobe.person(role.people, role.seed, role), place = new T.Group(), hold = new T.Group(), k = new Kit();
    place.name = 'Bed place'; place.position.set(hubOf(level) + u, floor, HUB_Z + v); place.rotation.y = yaw;
    hold.name = 'Sleeper';
    // Along the bed, the head to the left, the face to the ceiling.
    hold.matrix.makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(-1, 0, 0), new T.Vector3(0, 1, 0)); hold.quaternion.setFromRotationMatrix(hold.matrix);
    hold.position.set(-0.72 + 1.63 * person.tall, y + 0.135, 0);
    hold.add(person.root); place.add(hold); root.add(place);
    const from = hold.position.x - 1.27 * person.tall, to = BED.half - 0.05, wool = WOOL[p.n - 1]!, long = to - from, mid = (from + to) / 2;
    k.part('blanket', () => {
      k.add('cloth', wool, new T.CylinderGeometry(0.36, 0.36, long, 22, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.93, 1).translate(mid, y, 0));
      k.box('cloth', wool, [mid, y + 0.012, 0], [long, 0.024, 0.8], { bevel: 0.01 }); k.box('cloth', tone.linen, [from + 0.05, y + 0.2, 0], [0.16, 0.27, 0.6], { bevel: 0.07 });
    });
    const cover = m.mesh(k, 'Blanket');
    cover.position.copy(place.position); cover.rotation.y = yaw; root.add(cover);
    return person;
  });
}
