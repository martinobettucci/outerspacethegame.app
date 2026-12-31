/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
import {
  MIN_CREW, TRADES, decideLeaflet, type CombatBoard, type CombatShip, type GroundDesk, type GroundReading,
  type GroundRequest, type PartyDraft, type PartyReview,
} from '@atg/shared';
import { activeFront, canName, editOrder, forNextAssault, loadProblem, openAttack, pendingTerms, type Carrier, type Entry, type Home, type Selection } from './model';

export type Proposal = Exclude<GroundRequest,{action:'confirm'}>;
export type Action = Exclude<Proposal['action'],'review'> | PartyDraft['kind'];
export const actionOf = (order: Proposal): Action => order.action === 'review' ? order.draft.kind : order.action;
export interface Pending {
  order: Proposal;
  check: string;
  receipt?: PartyReview;
}
export interface Form {
  board: CombatBoard;
  desk: GroundDesk;
  now:number;
  entry:Entry;
  edit:(change:Partial<Entry>) => void;
  locked:boolean;
  /** The numbers are the player's draft. They stay writable while the
   * combat board refreshes: only the order waits for it. */
  frozen:boolean;
  ask:(order:Proposal) => void;
  choose:(selection:Selection) => void;
}

export function portOf(desk: GroundDesk, ship?: CombatShip) {
  return ship?.status === 'docked' ? desk.worlds.find(w => w.bodyId === ship.bodyId) : undefined;
}

export function portProblem(carrier: Carrier, ship?: CombatShip, home?: Home) {
  if (!ship || !home || ship.status !== 'docked' || home.bodyId !== carrier.bodyId) return 'dock';
  if (home.portLimit == null) return 'port';
  if (carrier.quayOpensAt != null) return 'quay';
  if (ship.occupied || ship.anchored || ship.engagement || ship.installing) return 'busy';
  return carrier.manifest ? undefined : shipProblem(ship);
}

export function shipProblem(ship?: CombatShip) {
  if (!ship || !ship.size || ship.occupied || ship.anchored || ship.engagement || ship.installing || ship.hp <= 0) return 'busy';
  if (ship.fuel <= 0 || ship.crew < MIN_CREW[ship.size]) return 'crew';
}

export const over = (ship: CombatShip, bodyId:string|null) =>
  !!bodyId && ship.bodyId === bodyId && ship.status === 'hovering';
export const corridor = (ship: CombatShip, carrier:Carrier) =>
  ship.category === 'combat' && ship.size === 'm' && over(ship,carrier.bodyId);
export const reliefFor = (carrier: Carrier, front:GroundReading) =>
  openAttack(front) && carrier.bodyId === front.bodyId && !!carrier.manifest &&
  (!carrier.manifest.operationId || carrier.manifest.operationId === front.id);

/** The returned draft is a new object (and may come from ordered JSON).
 * Match the complete intent before offering its single-use receipt. */
export function sameDraft(a:PartyDraft,b:PartyDraft) {
  if (a.bodyId !== b.bodyId || a.shipId !== b.shipId) return false;
  if (a.kind === 'return') return b.kind === 'return' && a.partyId === b.partyId;
  return b.kind === 'load' && a.operationId === b.operationId && TRADES.every(k => a.trades[k] === b.trades[k]);
}

function dockCheck(draft:PartyDraft,board:CombatBoard,desk:GroundDesk) {
  const carrier = desk.carriers.find(c => c.shipId === draft.shipId);
  const ship = board.ships.find(s => s.id === draft.shipId);
  const home = portOf(desk,ship);
  if (!carrier || !home || draft.bodyId !== home.bodyId || portProblem(carrier,ship,home)) return;
  if (draft.kind === 'return') {
    if (carrier.manifest?.id === draft.partyId) return JSON.stringify([home.bodyId,carrier.manifest]);
    return;
  }
  if (!board.militaryAuthority || carrier.manifest || loadProblem(draft.trades,carrier.capacity,home,!!draft.operationId)) return;
  if (draft.operationId && !desk.operations.some(f => f.id === draft.operationId && openAttack(f))) return;
  return JSON.stringify([home.bodyId,home.portLimit,home.available,carrier.capacity]);
}

/** Compare what the captain is reviewing with each new private reading.
 * Ignore ordinary clock ticks and fuel burn while still flight-ready. */
export function reviewCheck(order:Proposal,board:CombatBoard,desk:GroundDesk): string | undefined {
  if (order.action === 'review') return dockCheck(order.draft,board,desk);
  if (order.action === 'standing') {
    const home = desk.worlds.find(w => w.bodyId === order.bodyId);
    if (home && home.version === order.version && canName(order.instructions.priority,home.contacts))
      return JSON.stringify([editOrder(home).basis,forNextAssault(desk,home.bodyId)]);
    return;
  }
  const front = order.action !== 'land' ? desk.operations.find(f => f.id === order.operationId) : undefined;
  if (order.action !== 'land') {
    if (!front || !activeFront(front) || front.version !== order.version) return;
    const terms = pendingTerms(front);
    if (order.action === 'offer' || order.action === 'answer') {
      if (front.phase !== 'fighting' || front.nextAt == null || front.nextAt <= desk.nowMs) return;
      if (order.action === 'offer') {
        if (front.side === 'attack' && board.militaryAuthority && front.leaflet?.phase === 'ready')
          return JSON.stringify([front.name,front.hour,front.nextAt]);
        return;
      }
      if (!terms || terms.dueAt <= desk.nowMs || !decideLeaflet(terms.phase,front.side,order.answer)) return;
      return JSON.stringify([front.name,front.side,terms.phase,terms.dueAt,front.instructions?.leaflet]);
    }
    if (terms) return;
    if (order.action === 'defend') {
      if (front.side === 'defence' && front.instructions && front.callPending != null && canName(order.instructions.priority,front.contacts))
        return editOrder(front).basis;
      return;
    }
    if (front.side !== 'attack') return;
    if (order.action === 'withdraw') return JSON.stringify([front.phase,front.roll,front.landings]);
    if (order.action === 'priorities') return front.contacts.length && canName(order.priority,front.contacts)
      ? editOrder(front).basis : undefined;
  }
  const carrier = desk.carriers.find(c => c.shipId === order.shipId);
  const ship = board.ships.find(s => s.id === order.shipId);
  if (!carrier?.descent || carrier.manifest?.id !== order.partyId || !ship ||
    !over(ship,carrier.bodyId) || shipProblem(ship)) return;
  const risk = [ship.name,ship.hp,carrier.descent,carrier.bodyId,carrier.manifest];
  if (order.action === 'relieve') {
    if (!front || !reliefFor(carrier,front)) return;
  } else {
    const m = board.ships.find(s => s.id === order.actorId);
    const target = board.targets.find(w => w.id === order.bodyId);
    if (desk.worlds.some(w => w.bodyId === order.bodyId) ||
      desk.operations.some(f => f.bodyId === order.bodyId && activeFront(f)) ||
      !m || !corridor(m,carrier) || shipProblem(m) || !target || target.occupyLock || target.raidLock ||
      !board.militaryAuthority || order.bodyId !== carrier.bodyId || carrier.manifest.operationId ||
      !canName(order.priority,carrier.contacts)) return;
    return JSON.stringify([...risk,target.name,target.ownerName,m.name]);
  }
  return JSON.stringify(risk);
}
