/** @spec docs/BACKLOG.md#O1-76 | docs/ANIMATION.md §8 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import type { People } from '@atg/shared';
import * as T from 'three';
import { Kit } from './kit';
import { lamp, type crane, type Machine } from './machines';
import type { Person } from './people';
import type { Stage } from './stage';
import { swing } from './storeCrew';
import { Traffic, type Shift, type Somebody } from './traffic';

/** Who is the next to be hired: the peoples of the world, evenly mixed. */
export function faces(folk: readonly [number, number, number]): People[] {
  const all = (['human', 'forged', 'vess'] as const).flatMap((p, i) => Array<People>(folk[i]!).fill(p));
  return all.map((_, i) => all[(i * 3) % all.length]!);
}
export interface Vehicle { machine: Machine; tick?: (m: Somebody & { clock: number; lap: number }, seconds: number) => void }

/** The people and the machines of one room, drawn where the traffic puts them.
 * The picture never shows more people than the staff allows. */
export function* crewOf(stage: Stage, root: T.Group, shift: Shift, hands: number, folk: readonly [number, number, number], vehicle: (id: string) => Vehicle) {
  const { matter: m, wardrobe } = stage, traffic = new Traffic(shift, hands), who = faces(folk), others: ((t: number, dt: number) => void)[] = [];
  const box = () => { const k = new Kit(); k.box('paint', 0x8c6a34, [0, 0, 0], [0.52, 0.34, 0.36], { bevel: 0.025 }); for (const x of [-0.17, 0.17]) k.box('rubber', 0x2a2a2a, [x, 0, 0], [0.04, 0.36, 0.38], { bevel: 0 }); return m.mesh(k, 'Small case'); };
  const slate = () => { const k = new Kit(); k.box('shade', 0x1c2126, [0, 0.02, -0.04], [0.24, 0.02, 0.32]); lamp(k, 0x8fe6ff, 1.2, [0, 0.034, -0.04], [0.2, 0.005, 0.27]); const g = m.mesh(k, 'Slate'); g.rotation.x = 0.6; return g; };
  let hired = 0;
  const person = (): Person => { const p = wardrobe.person(who[hired % who.length]!, hired); hired++; return p; };
  const cars: (Vehicle & { state: Traffic['machines'][number]; driver: Person })[] = [], team: { state: Traffic['people'][number]; w: Shift['walkers'][number]; p: Person; held?: T.Object3D; carries: boolean }[] = [];
  for (const [i, state] of traffic.machines.entries()) {
    const v = vehicle(shift.drivers[i]!.id), driver = person();
    v.machine.root.add(driver.root);
    driver.root.position.copy(v.machine.seat);
    root.add(v.machine.root);
    cars.push({ state, driver, ...v });
    yield;
  }
  for (const [i, state] of traffic.people.entries()) {
    const w = shift.walkers[i]!, p = person(), held = w.stops.some((s) => s.carry) ? box() : w.slate ? slate() : undefined;
    root.add(p.root);
    if (held) p.grip.add(held);
    team.push({ state, w, p, held, carries: w.stops.some((s) => s.carry) });
    yield;
  }
  return {
    /** The staff is large enough for somebody to hold a torch. */
    welds: team.some(({ w }) => w.stops.some((s) => s.deed === 'weld')),
    /** Something else that follows the clock of the room. */
    every(f: (t: number, dt: number) => void) { others.push(f); },
    /** The crane takes a load at one place, sets it down at the other, and brings it back. */
    haul(board: ReturnType<typeof crane>, freight: T.Object3D, { from, to, z, seconds }: { from: number; to: number; z: number; seconds: number }, high: number) {
      const floor = 0.02;
      others.push((t) => {
        const s = swing(t, seconds), [a, b] = s.back ? [to, from] : [from, to], x = a + (b - a) * s.way, y = high + (floor + 2.62 - high) * s.down;
        board.pose(x, z, y, s.sway);
        freight.position.set(s.held ? x + s.sway : s.before ? a : b, s.held ? y - 2.62 : floor, z);
      });
    },
    /** `dt` is zero for a still picture: everybody stands where they are. `seen` spares whoever is out of it. */
    tick(dt: number, seen: (x: number) => boolean) {
      traffic.tick(dt);
      const t = traffic.seconds, still = dt <= 0;
      for (const { state: s, w, p, held, carries } of team) {
        p.mesh.visible = seen(s.x);
        if (held) held.visible = p.mesh.visible && (!carries || s.deed === 'carry' || s.deed === 'hold' || (s.deed === 'lift' && s.since > 0.15));
        if (!p.mesh.visible) continue;
        const deed = w.talk ? ((Math.sin(t * 0.42 + w.talk.seed) > 0) === !!w.talk.side ? 'talk' : 'listen') : still && s.deed === 'walk' ? 'stand' : still && s.deed === 'carry' ? 'hold' : s.deed;
        p.root.position.set(s.x, s.y, s.z);
        p.root.rotation.y = s.yaw;
        p.pose(deed, deed === 'lift' ? s.since : t, s.gone, dt);
      }
      for (const { state: s, machine, driver, tick } of cars) {
        machine.root.position.set(s.x, 0, s.z);
        machine.root.rotation.y = s.yaw;
        machine.tick(s.gone, t);
        tick?.({ ...s, lap: Math.floor(s.clock / s.round.lap) }, t);
        driver.mesh.visible = seen(s.x);
        if (driver.mesh.visible) driver.pose('drive', t, 0, dt);
      }
      for (const f of others) f(t, dt);
    },
    /** Tests and films start the room at a given minute. */
    traffic,
  };
}
