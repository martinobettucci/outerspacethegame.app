/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import * as T from 'three';
import { GEAR, UNITS } from '@atg/shared';
import { buildUnit } from '../scenes/three/colonyModels';
import { buildGear } from '../scenes/three/props';
import { bake } from '../scenes/three/sideview/bake';
import { HullDrive, jetSignal, type HullFrame } from '../scenes/three/hullDrive';
import { dockBatches, type StandingHull } from '../scenes/three/hullBatches';
import { plumeClock } from '../scenes/three/exhaust';
import { buildVessel, hullSignature } from '../scenes/three/vessels';
import { type Deck, drawn } from './manifest';
import type { Place } from './layout';

/** Changes of name, stock, progress, travel and drill never rebuild the fleet. */
export function loadSignature(deck: Deck) {
  return JSON.stringify([
    deck.locks.map((p) => p.draw && p.guest && [p.guest.id, hullSignature(p.guest)]),
    deck.escorts.slice(0, drawn.escorts).map((s) => [s.id, hullSignature(s)]),
    deck.examples.map((v) => [v.key, v.level]),
    deck.fit.slice(0, drawn.fit),
    deck.carried.slice(0, drawn.carried).map((s) => [s.id, s.level]),
    deck.probes.slice(0, drawn.probes).map((s) => [s.id, s.probeLevel]),
  ]);
}

/** Measure the fitted silhouette, including any projecting barrel, aerial,
 * winch or wing. The small craft use their chart geometry at this distance. */
function load({ kind, i }: Place, deck: Deck) {
  switch (kind) {
    case 'lock': {
      const berth = deck.locks[i]!;
      if (!berth.draw || !berth.guest) return;
      return { form: buildVessel(berth.guest, false), yaw: -Math.PI / 2, rise: 0.38, width: 6.14,
        length: { s: 8, m: 11, l: 15.6 }[berth.size] };
    }
    case 'escort': {
      const s = deck.escorts[i]!;
      return { form: buildVessel(s, false, true), length: s.hullSize === 's' ? 10 : s.hullSize === 'm' ? 15 : 21 };
    }
    case 'part': {
      const key = deck.fit[i]!;
      if (GEAR[key]) return { form: buildGear(key), length: 7.1, width: 7 };
      return;
    }
    case 'vehicle': {
      const v = deck.examples[i]!;
      return { form: buildUnit(v.key, v.level), length: { s: 4.5, m: 5.7, l: 6.9 }[UNITS[v.key].size] };
    }
    case 'carried':
    case 'loose': {
      const level = kind === 'carried' ? deck.carried[i]!.level : deck.probes[i]!.probeLevel;
      return { form: buildVessel({ hullCategory: 'probe', hullSize: null, probeLevel: level }, false), length: 8 + level };
    }
  }
}

/** Guests and carried probes stay on the rack. Escorts have their own
 * service but follow the host's confirmed leg. A loose probe has its own. */
export type Companion = {
  place: Place;
  frame?: HullFrame;
  update(deck: Deck, now: number, seconds: number, held: boolean): void;
};

function miniature(form: T.Group, place: Place, jets: T.Group, craft: StandingHull[]): Companion {
  const { kind, i } = place;
  const paint: ((frame: HullFrame) => void)[] = [];
  craft.push({ model: form, port: 'deck', station: { paint } });
  const drive = new HullDrive();
  const exhaust = plumeClock(jets);
  return {
    place,
    update(deck, now, seconds, held) {
      const reading = kind === 'lock' ? deck.locks[i]?.guest : kind === 'escort' ? deck.escorts[i] :
        kind === 'loose' ? deck.probes[i] : undefined;
      const frame = drive.sample(reading ?? { hullCategory: 'probe' }, now, seconds, held,
        kind === 'escort' ? deck.ship : undefined);
      for (const set of paint) set(frame);
      exhaust(frame.time, jetSignal(frame));
      this.frame = frame;
    },
  };
}

export function* populate(group: T.Group, deck: Deck, places: Place[], envelopes: Map<string, T.Box3>,
  companions: Companion[]) {
  const craft: StandingHull[] = [], outlets: T.Group[] = [];
  for (const p of places) {
    const payload = load(p, deck);
    if (!payload) continue;
    const { form, yaw = 0, rise = 0, width, length } = payload;
    const b = p.box;
    // The service strip casts a single shadow. Its removable parts keep
    // contact shading without submitting their threads to the sun as well.
    if (p.kind === 'part') form.traverse((part) => { part.castShadow = false; });
    const vessel = p.kind === 'escort' || p.kind === 'lock' || p.kind === 'loose' || p.kind === 'carried';
    const jets = new T.Group();
    for (const outlet of form.children.filter(part => part.name === 'plume')) jets.add(outlet);
    form.rotation.y = yaw;
    const extent = new T.Box3().setFromObject(form, true);
    const size = extent.getSize(new T.Vector3()), mid = extent.getCenter(new T.Vector3());
    const scale = Math.min((b.h - rise - 0.2) / size.y, (b.w - 0.24) / size.x, (b.d - 0.24) / size.z,
      length / (yaw ? size.z : size.x), (width ?? Infinity) / (yaw ? size.x : size.z));
    form.scale.setScalar(scale);
    form.position.set(b.x - mid.x * scale, b.y + rise - extent.min.y * scale, b.z - mid.z * scale);
    // Exact vertex bounds before rigid batches share a draw. They also give
    // the frame and the clearance checker their independent silhouettes.
    envelopes.set(p.id, new T.Box3().setFromObject(form, true));
    if (vessel) {
      if (jets.children.length) {
        jets.position.copy(form.position);
        jets.quaternion.copy(form.quaternion);
        jets.scale.copy(form.scale);
        outlets.push(jets);
      }
      companions.push(miniature(form, p, jets, craft));
    } else group.add(form);
    yield;
  }
  yield* bake(group);
  if (craft.length) dockBatches(group, craft);
  for (const jets of outlets) group.add(jets);
}
