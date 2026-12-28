/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import * as T from 'three';
import { disposeTree, paint as p } from '../scenes/three/atelier';
import { EngineLog, exhaust, plumeClock } from '../scenes/three/exhaust';
import { Kit, settle } from '../scenes/three/sideview/kit';
import { Matter } from '../scenes/three/sideview/matter';
import { whole } from '../scenes/three/sideview/pace';
import { Wardrobe, type Person } from '../scenes/three/sideview/people';
import { Round, WALK, angle } from '../scenes/three/sideview/rounds';
import { inPicture, register, type Place } from './layout';
import { loadSignature, populate } from './loads';
import { drawn, type Deck } from './manifest';
import { blank, hoist, lamps, scars, tool, turret, workLight, type Job } from './moving';
import { bells, plating } from './plating';
import { station, statusPlate } from './stations';

type Walk = { id: string; person: Person; route: Round; offset: number; bearing: number };
type Mount = { base: T.Group; carriage: T.Group; flash: T.Group; fault: T.Group };
type Shop = { kind: Job; head: T.Group; piece: T.Group; lamp: T.Group; x: number; y: number };

function plateSignature(deck: Deck) {
  const { ship, battle } = deck;
  return JSON.stringify([ship.crusader.docks, deck.items.slice(0, drawn.itemKinds).map(([key]) => key), deck.stock, deck.residents?.total,
    ship.shields, ship.morphingShield, ship.transponderOn, ship.conversions, deck.fit, !!deck.escorts.length,
    battle?.station?.sensors, battle?.station?.guns, deck.ready]);
}

/** A single ship and clock. The immutable keel, mounts, artists' silhouettes,
 * moving tools and people have separate lifetimes. */
export class UpperWorks {
  readonly root = new T.Group();
  readonly envelopes = new Map<string, T.Box3>();
  readonly wardrobe: Wardrobe;
  readonly walkers: Walk[] = [];
  private readonly shops: Shop[] = [];
  private readonly guns: Mount[] = [];
  private readonly engine = new EngineLog();
  private plumes?: ReturnType<typeof plumeClock>;
  private deck!: Deck;
  private plates?: T.Group;
  private loads?: T.Group;
  private wounds!: T.Group;
  private holdKey = '';
  private lampKey = '';
  private peopleKey = '';
  private fired?: { battle: string; round: number };
  private recoilAt = -Infinity;
  private held = false;
  private fixedBurn?: { leg: string; burn: ReturnType<EngineLog['sample']> };
  clock = 0;

  constructor(readonly matter = new Matter(), private finish?: (group: T.Group) => void) {
    this.wardrobe = new Wardrobe(matter);
  }

  *build(deck: Deck) {
    const keel = this.matter.mesh(plating(), 'keel');
    this.root.add(keel);
    yield;
    const steel = new Kit(), places = register(deck).filter(inPicture);
    for (const place of places) {
      steel.part(place.id, () => station(steel, place));
      if (place.kind === 'gun') this.mount(place);
      if (place.kind === 'hulls' || place.kind === 'article' || place.kind === 'vehicles')
        this.shop(place, place.kind);
    }
    const fixed = this.matter.mesh(steel, 'fixed');
    this.root.add(fixed);
    settle(keel);
    settle(fixed);
    this.wounds = this.matter.mesh(scars(), 'scars');
    this.root.add(this.wounds);
    const tint = deck.ship.engineType === 'hot' ? p.amber : deck.ship.engineType === 'gas' ? p.plasma : p.blue;
    for (const [y, z, r] of bells) this.root.add(exhaust([-115, y, z], r * 0.79, tint, z, true));
    this.plumes = plumeClock(this.root);
    yield;
    yield* this.setContents(deck, places);
  }

  private mount({ box: b, i }: Place) {
    const kits = turret();
    const base = this.matter.mesh(kits.base, 'mount-' + i);
    const carriage = this.matter.mesh(kits.carriage, 'barrels-' + i);
    const flash = this.matter.mesh(kits.flash, 'flash-' + i);
    const fault = this.matter.mesh(kits.fault, 'fault-' + i);
    base.position.set(b.x, b.y + 2.92, b.z);
    carriage.position.set(3.21, 2.54, 0);
    carriage.add(flash);
    base.add(carriage, fault);
    this.root.add(base);
    this.guns.push({ base, carriage, fault, flash });
  }

  private shop({ box: b }: Place, kind: Job) {
    const head = this.matter.mesh(hoist(kind), 'hoist-' + tool[kind]);
    const piece = this.matter.mesh(blank(kind), 'blank-' + tool[kind]);
    const lamp = this.matter.mesh(workLight(kind), 'work-' + tool[kind]);
    const y = b.y + (kind === 'hulls' ? 11.14 : 7.4);
    head.position.set(b.x, y, b.z);
    piece.position.set(b.x, b.y + (kind === 'hulls' ? 1.28 : 3.11), b.z);
    lamp.position.set(b.x, b.y, b.z);
    this.shops.push({ kind, head, piece, lamp, x: b.x, y });
    this.root.add(head, piece, lamp);
  }

  private walk({ i, box: b, id }: Place, deck: Deck) {
    const person = this.wardrobe.person(deck.crew[i]!, i);
    const route = new Round([-1, 1].map((s) => ({
      x: b.x + s * 18, y: b.y, z: b.z, rest: 2.4, face: -s * Math.PI / 2,
      deed: s > 0 ? 'read' : 'stand',
    })), WALK);
    const offset = route.lap * ((i * 0.38197 + 0.14) % 1);
    const at = route.at(offset);
    person.pose(at.deed, at.since, 0, at);
    this.walkers.push({ id, person, route, offset, bearing: at.yaw });
    this.root.add(person.root);
  }

  private clearWalk() {
    for (const { person } of this.walkers) {
      person.mesh.skeleton.dispose();
      person.root.removeFromParent();
    }
    this.walkers.length = 0;
  }

  private *setContents(deck: Deck, places: Place[]) {
    const hold = loadSignature(deck);
    if (hold !== this.holdKey) {
      if (this.loads) disposeTree(this.loads);
      this.envelopes.clear();
      this.loads = new T.Group();
      this.loads.name = 'loads';
      this.root.add(this.loads);
      yield* populate(this.loads, deck, places, this.envelopes);
      settle(this.loads);
      this.finish?.(this.loads);
      this.holdKey = hold;
    }
    const signals = plateSignature(deck);
    if (signals !== this.lampKey) {
      this.plates?.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); });
      this.plates?.removeFromParent();
      const k = new Kit();
      for (const place of places) k.part(place.id, () => {
        statusPlate(k, place, deck);
        lamps(k, place, deck);
      });
      this.plates = this.matter.mesh(k, 'signals');
      settle(this.plates);
      this.root.add(this.plates);
      this.lampKey = signals;
    }
    const workers = deck.crew.join();
    if (workers !== this.peopleKey) {
      this.clearWalk();
      for (const place of places) if (place.kind === 'worker') {
        this.walk(place, deck);
        yield;
      }
      this.peopleKey = workers;
    }
    this.wounds.visible = deck.damage > 0;
    this.wounds.scale.x = deck.damage;
    const { station, engagement } = deck.battle ?? {};
    const battle = engagement?.id;
    const shot = battle && station ? { battle, round: station.fired ?? 0 } : undefined;
    if (!shot || shot.battle !== this.fired?.battle) this.recoilAt = -Infinity;
    else if (shot.round > this.fired.round && !this.held) this.recoilAt = this.clock;
    this.fired = shot;
    this.deck = deck;
  }

  *refresh(deck: Deck) {
    yield* this.setContents(deck, register(deck).filter(inPicture));
  }

  reconcile(deck: Deck) {
    whole(this.refresh(deck));
  }

  tick(now: number, dt: number, still: boolean) {
    const { battle, ship, active } = this.deck;
    const step = still ? 0 : Math.min(dt, 0.1);
    this.held = still;
    this.clock += step;
    const t = this.clock;
    const leg = ship.status + '/' + (ship.mission?.departedAt ?? '');
    const burn = still && leg === this.fixedBurn?.leg
      ? this.fixedBurn.burn : this.engine.sample(ship, now, t, still);
    this.fixedBurn = still ? { leg, burn } : undefined;
    this.plumes?.(t, burn);
    for (const { kind, head, piece, lamp, x, y } of this.shops) {
      const job = active?.kind === tool[kind] ? active :
        ship.crusader.orders.find((o) => o.kind === tool[kind] && o.stepsDone > 0);
      const running = !!job && job === active;
      lamp.visible = running;
      piece.visible = !!job && job.stepsDone > 0;
      piece.scale.x = job ? Math.min(1, job.stepsDone / Math.max(1, job.stepsTotal)) : 0;
      if (running) {
        if (kind === 'hulls') head.position.x = x + Math.sin(t * 0.74) * 9.2;
        else head.position.y = y - 1.51 * Math.pow((1 - Math.cos(t * 2.74)) * 0.5, 2);
      }
    }
    const live = battle?.engagement && this.deck.ready;
    // The volley just confirmed and the next ship's turn can arrive in the
    // same reading. Do not lose that recoil or replay it after a hold.
    if (still) this.recoilAt = -Infinity;
    const since = t - this.recoilAt;
    this.guns.forEach(({ base, carriage, flash, fault }, i) => {
      if (live) base.rotation.y = Math.sin(t * 0.71 + i * 0.42) * 0.31;
      fault.visible = !!battle?.station?.guns;
      flash.visible = since < 0.12;
      carriage.position.x = 3.21 - (since < 0.58 ? 0.42 * Math.exp(-7 * since) : 0);
    });
    if (step > 0) for (const walker of this.walkers) {
      const beat = walker.route.at(t + walker.offset);
      const turn = angle(walker.bearing, beat.yaw);
      walker.bearing += Math.sign(turn) * Math.min(Math.abs(turn), step * 3);
      beat.yaw = walker.bearing;
      walker.person.pose(beat.deed, beat.since, step, beat);
    }
    return burn;
  }

  dispose() {
    this.clearWalk();
    this.wardrobe.dispose();
    this.matter.dispose();
    disposeTree(this.root);
    this.root.clear();
  }
}
