/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { engineNoise, project } from '../audio/locations';
import type { Burn } from '../scenes/three/burn';
import type { PlanCamera } from '../scenes/three/orbit';
import { first, register, type Area } from './layout';
import type { Deck } from './manifest';

const shops = {
  ship: ['hulls', 'shipyard'], item: ['article', 'workshop'], unit: ['vehicles', 'military_district'],
} as const;

export function emissions(deck: Deck, rig: PlanCamera, burn: Burn, selected: Area) {
  const keys = register(deck);
  const position = (area: Area) => {
    const { x, y, z, h } = first(keys, area).box;
    return project(rig.project(x, z, y + h / 2), rig.width, rig.height);
  };
  const out = engineNoise(deck.ship, burn, position('drive'), selected === 'drive');
  const job = deck.active;
  if (job) {
    const [area, clip] = shops[job.kind];
    out.push({ ...position(area), clip, id: job.id, power: 0.81, selected: area === selected });
  }
  return out;
}
