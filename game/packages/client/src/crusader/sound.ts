/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { engineNoise, project } from '../audio/locations';
import { hullService, type HullFrame } from '../scenes/three/hullDrive';
import type { Companion } from './loads';
import type { Burn } from '../scenes/three/burn';
import type { PlanCamera } from '../scenes/three/orbit';
import { first, register, type Area } from './layout';
import type { Deck } from './manifest';

const shops = {
  ship: ['hulls', 'shipyard'], item: ['article', 'workshop'], unit: ['vehicles', 'military_district'],
} as const;

export function emissions(deck: Deck, rig: PlanCamera, burn: Burn, selected: Area, craft?: Companion[]) {
  const keys = register(deck);
  const position = (area: Area) => {
    const { x, y, z, h } = first(keys, area).box;
    return project(rig.project(x, z, y + h / 2), rig.width, rig.height);
  };
  const out = engineNoise(deck.ship, burn, position('drive'), selected === 'drive');
  const host = 'power' in burn ? burn as HullFrame : undefined;
  const power = host?.power ?? hullService(deck.ship, Date.now()).power;
  const job = deck.active;
  if (job && power) {
    const [area, clip] = shops[job.kind];
    out.push({ ...position(area), clip, id: job.id, power: 0.81 * power, selected: area === selected });
  }
  if (host && power) {
    for (const sign of [-1, 1])
      out.push({ ...project(rig.project(-100, sign * 22, 10.49), rig.width, rig.height),
        selected: selected === 'drive', clip: 'vent', id: deck.ship.id + '.cooler.' + sign,
        power: .3 * power, rate: .82 + .18 * host.heat, motor: power });
    out.push({ ...position('bridge'), id: deck.ship.id + '.mast', clip: 'wheel',
      selected: selected === 'bridge', power: .28 * power, motor: power });
    if (host.clampMoving) out.push({ ...position('docks'), id: deck.ship.id + '.locks', clip: 'slide',
      selected: selected === 'docks', power: .34 * power, motor: power });
    if (deck.ready && deck.battle?.engagement)
      out.push({ ...position('battery'), id: deck.ship.id + '.turrets', clip: 'room/servo',
        selected: selected === 'battery', power: .26 * power, motor: power });
  }
  for (const { place, frame } of craft ?? []) {
    if (!frame?.power) continue;
    const { box: b, area, i, kind } = place;
    const ship = kind === 'escort' ? deck.escorts[i] : kind === 'loose' ? deck.probes[i] : undefined;
    if (ship) out.push(...engineNoise(ship, frame,
      project(rig.project(b.x, b.z, b.y + b.h / 2), rig.width, rig.height), area === selected));
  }
  return out;
}
