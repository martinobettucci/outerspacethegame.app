/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/ANIMATION.md §§8, 18 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import type { People } from '@atg/shared';
import * as T from 'three';
import type { Wheels } from './drive';
import { strideOf, type Feet } from './gait';
import { Kit } from './kit';
import { CARRY, CASE, caseGrip, restGrip, SLATE, slateGrip, type Grip, type Hands, type P3 } from './limbs';
import { lamp, shadeless, type crane, type Machine } from './machines';
import type { Chorus } from './chorus';
import { HIP, LAP, type Doing, type Person, type Role } from './people';
import { angle, seated, SEAT_BACK, type Stop } from './rounds';
import type { Stage } from './stage';
import { swing } from './storeCrew';
import type { Tool } from './tools';
import { Traffic, Weight, type Shift } from './traffic';

/** Who is the next to be hired: the peoples of the world, evenly mixed. */
export function faces(folk: readonly [number, number, number]): People[] {
  const all = (['human', 'forged', 'vess'] as const).flatMap((p, i) => Array<People>(folk[i]!).fill(p));
  return all.map((_, i) => all[(i * 3) % all.length]!);
}
export interface Vehicle { machine: Machine; /** Its motor, for the ear. */ motor: 'room/cart' | 'room/forklift'; /** Height of its forks, and whether they hold something. */ forks?: { height: number; held: boolean }; tick?: (m: Wheels, seconds: number) => void }
/** Times of a lift in seconds: the hands reach the case, it leaves its stand, it is up. Setting down is the same, backwards. */
export const LIFT = { reach: 0.15, up: 0.75, held: 1.65 } as const, DROP = { down: 0.2, set: 1.1, free: 1.25 } as const;
const ease = (t: number, a: number, b: number) => T.MathUtils.smootherstep(t, a, b);
/** Somebody kneels: one foot flat, the other on its toes behind. */
export const KNEEL: Feet = [{ x: 0.21, z: 0.46 }, { x: -0.12, z: -0.3, tip: 1.05 }];
/** The torch, held low with both hands: its tip burns in front of the knees. */
export const TORCH = { tip: [-0.1, 0.22, 0.76] } as const;

/** Both hands on the knees of somebody who sits, from the frame of the body. `speaks`: the right one is free. */
export function lapGrip(seat: number, size: number, share: number, speaks: number): Hands {
  const y = seat / size + LAP + 0.15, z = -SEAT_BACK + 0.2, hand = (s: number): Grip => ({ at: [s * 0.13, y, z], fingers: [-s * 0.25, -0.12, 1], palm: [0, -1, 0] });
  return { left: hand(1), right: { ...hand(-1), share: 1 - speaks }, hold: share > 0.55 ? 1 : 0, by: 'over' };
}

/** Where the case of a carrier lies when nobody holds it, for each stop of the round. */
export function rests(stops: readonly Stop[]) {
  let last = [...stops].reverse().find((s) => s.deed === 'drop')?.load;
  return stops.map((s) => { if (s.deed === 'lift' || s.deed === 'drop') last = s.load; return last; });
}

/** The people and the machines of one room, drawn where the traffic puts them.
 * The picture never shows more people than the staff allows. */
export function* crewOf(stage: Stage, root: T.Group, shift: Shift, hands: number, folk: readonly [number, number, number], vehicle: (id: string) => Vehicle, chorus: Chorus, tools: ReadonlyMap<string, Tool> = new Map(), roles?: readonly (Role | undefined)[]) {
  const { matter: m, wardrobe } = stage, traffic = yield* Traffic.open(shift, hands), who = faces(folk), others: ((t: number, dt: number) => void)[] = [];
  const box = () => { const k = new Kit(); k.box('paint', 0x8c6a34, [0, 0, 0], [CASE.x, CASE.y, CASE.z], { bevel: 0.025 }); for (const x of [-0.17, 0.17]) k.box('paint', 0x2a2a2a, [x, 0, 0], [0.04, CASE.y + 0.012, CASE.z + 0.012], { bevel: 0 }); return m.mesh(k, 'Small case'); };
  const slate = () => { const k = new Kit(); k.box('shade', 0x1c2126, [0, 0, 0], [0.24, 0.02, 0.32]); lamp(k, 0x8fe6ff, 1.2, [0, 0.013, 0], [0.2, 0.005, 0.27]); return shadeless(m.mesh(k, 'Slate')); };
  const torch = () => { const k = new Kit(); k.rod('steel', 0x9a9fa3, [0, 0, 0], [0, 0.07, -0.08], 0.008, 0.012, 7); k.rod('steel', 0x1c1e21, [0, 0.07, -0.08], [0, 0.2, -0.27], 0.016, 0.016, 8); return shadeless(m.mesh(k, 'Torch')); };
  let hired = 0;
  const person = (): Person => { const role = roles?.[hired], p = role ? wardrobe.person(role.people, role.seed, role) : wardrobe.person(who[hired % who.length]!, hired); hired++; return p; };
  /** Only stairs and gratings ring under a sole. In a building with floors, each floor is a floor. */
  const ground = (y: number) => (shift.floors ?? [0]).some((f) => Math.abs(y - f) < 0.05) ? 'step' : 'tread';
  const drive = (state: Traffic['machines'][number], i: number) => {
    const v = vehicle(shift.drivers[i]!.id), driver = person();
    v.machine.root.add(driver.root);
    root.add(v.machine.root);
    return { id: shift.drivers[i]!.id, state, driver, ...v };
  };
  const walk = (state: Traffic['people'][number], i: number) => {
    const w = shift.walkers[i]!, p = person(), carries = w.stops.some((s) => s.carry), welds = w.stops.some((s) => s.deed === 'weld'), held = carries ? box() : w.slate ? slate() : welds ? torch() : undefined;
    root.add(p.root);
    if (held) root.add(held);
    return { state, w, p, held, carries, welds, body: new Weight(state), lies: rests(w.stops), shown: true, over: 0, write: 0, stride: 0, before: state.gone, high: state.y, speaks: 0, sat: 0 };
  };
  // One step each: a body and what it holds take a while to make.
  const cars: ReturnType<typeof drive>[] = [], team: ReturnType<typeof walk>[] = [];
  for (const [i, state] of traffic.machines.entries()) { cars.push(drive(state, i)); yield; }
  for (const [i, state] of traffic.people.entries()) { team.push(walk(state, i)); yield; }
  /** What somebody does that is heard, besides their steps. */
  function listen(i: number, one: (typeof team)[number], t: number, there: boolean) {
    const { state: s, w } = one, stop = s.round.stops[s.stop]!, at = (y: number) => [s.x, s.y + y, s.z] as const, id = 'person-' + i;
    // Out of the picture nobody is posed: their steps come with the way they do.
    const gone = chorus.speed(id, s.gone);
    if (there) one.stride = 0;
    else if (gone > 0 && (one.stride += s.gone - one.before) > strideOf(gone) / 2) { one.stride = 0; chorus.strike(ground(s.y), at(0), 0.2 + 0.6 * gone); }
    one.before = s.gone;
    if (w.talk && !s.away && (Math.sin(t * 0.42 + w.talk.seed) > 0) === !!w.talk.side) chorus.voice({ id: id + '.talk', clip: 'room/talk', at: at(s.deed === 'sit' ? 1.2 : 1.6), power: 0.4, rate: w.talk.side ? 0.93 : 1.05 });
    if (s.beat.moving) { chorus.passes(id + '.hands', 0, 1); return; }
    // The keys of a desk. At home flat hands lie on a counter or a bed.
    if (stop.touch?.flat && !stop.touch.quiet && !roles?.[i] && s.since > 0.6 && s.since < (stop.rest ?? 0) - 0.8) chorus.voice({ id: id + '.keys', clip: 'room/keys', at: at(1.02), power: 0.35 });
    const mark = stop.deed === 'lift' ? LIFT.up : stop.deed === 'drop' ? DROP.set : 0;
    if (mark && chorus.passes(id + '.hands', s.since / mark, 1)) chorus.strike(stop.deed === 'lift' ? 'lift' : 'case', at(1));
  }
  const point = new T.Vector3(), turn = new T.Quaternion(), up = new T.Vector3(0, 1, 0), lay = new T.Vector3();
  return {
    /** The staff is large enough for somebody to hold a torch. */
    welds: team.some(({ welds }) => welds),
    /** Who is there, for the sounds of the room. */
    team, cars,
    /** Something else that follows the clock of the room. */
    every(f: (t: number, dt: number) => void) { others.push(f); },
    /** The crane takes a load at one place, sets it down at the other, and brings it back. `top` is the height of what it holds. */
    haul(board: ReturnType<typeof crane>, freight: T.Object3D, { from, to, z, seconds }: { from: number; to: number; z: number; seconds: number }, high: number, top: number) {
      others.push((t) => {
        const s = swing(t, seconds), [a, b] = s.back ? [to, from] : [from, to], x = a + (b - a) * s.way, y = high + (top - high) * s.down;
        board.pose(x, z, y, s.sway);
        freight.position.set(s.held ? x + s.sway : s.before ? a : b, s.held ? y - top : 0, z);
        // The bridge rolls on its rails, the winch turns on the trolley, and the hook takes, sets down and lets go.
        const load = [x, y, z] as const;
        chorus.motor('crane', 'room/crane', [x, board.height, z], chorus.speed('crane', x), 1.4, 0.75);
        chorus.motor('hoist', 'room/hoist', [x, board.height, z], chorus.speed('hoist', y), 0.8, 0.6);
        if (chorus.passes('hook', s.held ? 1 : 0, 1)) chorus.strike('hook', load);
        if (chorus.passes('rest', s.held ? s.down : 0, 1) && s.way === 1) chorus.strike('rest', load);
        if (chorus.passes('release', s.held ? 0 : 1, 1)) chorus.strike('release', load);
      });
    },
    /** `dt` is zero for a still picture: everybody stands where they are. `seen` spares whoever is out of it. */
    tick(dt: number, seen: (x: number) => boolean) {
      traffic.tick(dt);
      chorus.begin(dt);
      const t = traffic.seconds, still = dt <= 0;
      for (const [i, one] of team.entries()) {
        const { state: s, w, p, held, carries, welds, body, lies } = one, there = seen(s.x);
        listen(i, one, t, there);
        // A tool goes on when the picture leaves its worker: it is heard, and may be seen itself.
        const at0 = s.round.stops[s.stop]!, work = at0.uses && !s.beat.moving ? tools.get(at0.uses)!.move(s.since, at0.rest ?? 0) : undefined;
        p.seen = there;
        if (!there) { body.put(s); one.shown = false; if (held) held.visible = seen(held.position.x) && carries; }
        if (!there && !carries) continue;
        if (!one.shown && there) { one.shown = true; body.put(s); p.wake(body.at, welds ? KNEEL : undefined); }
        if (still) body.put(s);
        const at = still ? body.at : body.step(s, dt, p.gait.heading), size = p.tall, sin = Math.sin(at.yaw), cos = Math.cos(at.yaw), doing: Doing = {};
        // The floor of a cabin takes the feet along.
        if (w.lift && !still && p.seen) p.gait.ride(at.y - one.high);
        one.high = at.y;
        const speaks = !!w.talk && !s.away && (Math.sin(t * 0.42 + w.talk.seed) > 0) === !!w.talk.side;
        const deed = w.talk && !s.away && s.deed !== 'sit' ? (speaks ? 'talk' : 'listen') : still && s.deed === 'walk' ? 'stand' : still && s.deed === 'carry' ? 'hold' : s.deed;
        const stop = s.round.stops[s.stop]!, gesture = !s.beat.moving && (stop.deed === 'lift' || stop.deed === 'drop');
        /** From the frame of the person to the room, and back. */
        const out = (x: number, y: number, z: number) => point.set(at.x + (x * cos + z * sin) * size, at.y + y * size, at.z + (z * cos - x * sin) * size);
        if (carries && held) {
          const up1 = s.beat.moving || stop.deed !== 'lift' && stop.deed !== 'drop' ? (stop.carry && (s.beat.moving || stop.deed === 'hold') ? 1 : 0) : stop.deed === 'lift' ? ease(s.since, LIFT.up, LIFT.held) : 1 - ease(s.since, DROP.down, DROP.set);
          // While they wait under the lamp, the case stays where their work has left it.
          const left = s.away ? s.work.at(s.back).stop : s.stop, place = lies[left], face = stop.face ?? 0;
          held.visible = true;
          // On stairs the case is held above the knees, and on a platform it goes round above the rail.
          one.over += ((s.y < 0.05 || gesture ? 0 : Math.abs(angle(at.yaw, s.beat.yaw)) > 0.2 ? 0.18 : 0.07) - one.over) * (1 - Math.exp(-dt * 6));
          out(CARRY[0], CARRY[1] + one.over, CARRY[2]); turn.setFromAxisAngle(up, at.yaw);
          if (up1 < 1 && place) { point.lerp(lay.set(...place), 1 - up1); turn.slerp(new T.Quaternion().setFromAxisAngle(up, gesture ? face : place === stop.load ? face : lastFace(w.stops, left)), 1 - up1); }
          held.position.copy(point); held.quaternion.copy(turn);
          const on = up1 > 0 || (gesture && (stop.deed === 'lift' ? s.since > LIFT.reach : s.since < DROP.free));
          if (on || gesture) { const dx = point.x - at.x, dz = point.z - at.z; doing.hands = caseGrip([(dx * cos - dz * sin) / size, (point.y - at.y) / size, (dx * sin + dz * cos) / size], on ? 1 : 0); }
        } else if (held && welds) {
          doing.feet = KNEEL;
          doing.hands = { left: { at: [-0.02, 0.44, 0.51], fingers: [-0.7, -0.5, 0.5], palm: [-0.5, -0.4, -0.75] }, right: { at: [-0.15, 0.51, 0.41], fingers: [0.35, -0.6, 0.7], palm: [0.75, -0.3, -0.4] }, hold: 1 };
          held.position.copy(out(...TORCH.tip)); held.rotation.set(0, at.yaw, 0); held.scale.setScalar(size);
        } else if (held) {
          const write = s.deed === 'read' ? ease(-Math.sin(t * 0.55 + p.tall * 40), -0.2, 0.25) : 0;
          one.write += T.MathUtils.clamp(write - one.write, -dt * 2, dt * 2);
          // Whoever sits reads on their knees.
          const down = s.beat.moving ? 0 : seated(stop, s.since), low = down * (HIP - (stop.seat?.y ?? 0) / size - LAP), back = -SEAT_BACK * down;
          held.position.copy(out(SLATE[0], SLATE[1] - low, SLATE[2] + back)); held.quaternion.setFromEuler(new T.Euler(0.12, at.yaw, 0, 'YXZ')); held.scale.setScalar(size);
          const both = slateGrip(0.5 + 0.5 * Math.sin(t * 6), one.write), lower = (g: Grip): Grip => ({ ...g, at: [g.at[0], g.at[1] - low, g.at[2] + back] });
          doing.hands = { ...both, left: lower(both.left!), right: lower(both.right!) };
        } else if (work) {
          // From the frame of the post to the one of the body, which may still be settling.
          const turned = (stop.face ?? 0) - at.yaw, sn = Math.sin(turned), cs = Math.cos(turned), dx = stop.x - at.x, dz = stop.z - at.z;
          const way = ([x, y, z]: P3): P3 => [x * cs + z * sn, y, z * cs - x * sn], hand = (g?: Grip): Grip | undefined => {
            if (!g) return undefined;
            const [x, y, z] = way(g.at);
            return { ...g, at: [(x + dx * cos - dz * sin) / size, y / size, (z + dx * sin + dz * cos) / size], fingers: way(g.fingers), palm: way(g.palm) };
          };
          doing.hands = { ...work, left: hand(work.left), right: hand(work.right), by: 'over' };
        } else if (stop.touch && !s.beat.moving) {
          const { y, z, wide, flat } = stop.touch, grip: Hands = restGrip(y / size, z / size, wide, !!flat, t * 0.9);
          doing.hands = { ...grip, hold: s.since > 0.3 && s.since < (stop.rest ?? 0) - 0.8 ? 1 : 0 };
        }
        if (held && !carries) held.visible = there;
        if (!there) continue;
        const down = s.beat.moving ? 0 : seated(stop, s.since);
        // The hips are back over the feet a moment after the last share.
        one.sat = down > 0 ? 0.7 : Math.max(0, one.sat - dt);
        p.root.userData.sits = one.sat > 0;
        if (stop.seat && !s.beat.moving) {
          doing.seat = { y: stop.seat.y, share: down };
          one.speaks += T.MathUtils.clamp((speaks ? 1 : 0) - one.speaks, -dt * 1.6, dt * 1.6);
          doing.hands ??= lapGrip(stop.seat.y, size, down, ease(one.speaks, 0, 1));
        }
        doing.stairs = w.stairs;
        // The feet know where the body will stand still, also when somebody in the way makes it stop.
        const way = s.deed === 'stand' || s.deed === 'hold' ? 0 : Math.min(s.beat.left, s.beat.ends);
        doing.room = way < 5 ? way + Math.hypot(s.x - at.x, s.z - at.z) : undefined;
        p.pose(deed, deed === 'lift' || deed === 'drop' || work && deed !== 'sit' ? s.since : t, dt, at, doing);
        for (const f of p.gait.landed) chorus.strike(ground(f.y), [f.x, f.y, f.z], 0.2 + 0.6 * f.speed);
      }
      for (const { id, state: s, machine, driver, motor, forks, tick } of cars) {
        machine.root.position.set(s.x - Math.sin(s.yaw) * machine.axle, 0, s.z - Math.cos(s.yaw) * machine.axle);
        machine.root.rotation.y = s.yaw;
        machine.tick(s.rolled, s.bend);
        tick?.(s, t);
        chorus.motor(id, motor, [s.x, 0.6, s.z], chorus.speed(id, s.rolled), 1.5, motor === 'room/cart' ? 0.5 : 0.7);
        if (forks) {
          const at = [s.x + Math.sin(s.yaw), 0.4 + forks.height, s.z + Math.cos(s.yaw)] as const;
          chorus.motor(id + '.forks', 'room/forks', at, chorus.speed(id + '.forks', forks.height), 0.12, 0.6);
          if (chorus.passes(id + '.set', forks.held ? 0 : 1, 1)) chorus.strike('pallet', at);
        }
        driver.seen = seen(s.x);
        if (driver.seen) driver.pose('drive', t, dt, { x: 0, y: 0, z: 0, yaw: 0 }, { cab: { ...machine.cab, look: s.back ? 0.95 : 0 }, hands: machine.cab.hands });
      }
      for (const f of others) f(t, dt);
    },
    /** Tests and films start the room at a given minute. */
    traffic,
  };
}
const lastFace = (stops: readonly Stop[], i: number) => { for (let k = 1; k <= stops.length; k++) { const s = stops[(i - k + stops.length * 2) % stops.length]!; if (s.deed === 'drop') return s.face ?? 0; } return 0; };
