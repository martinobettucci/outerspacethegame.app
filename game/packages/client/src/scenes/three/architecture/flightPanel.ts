/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { BufferAttribute, DynamicDrawUsage, Mesh, type Group } from 'three';
import { paint, type Atelier, type XYZ } from '../atelier';
import { partsOf } from '../jointSkin';
import type { DriveFrame } from './buildingDrive';
import type { FlightShafts } from './flightService';

/** A short strip of lamps on the control desk and on the outer panel.
 * The dark glass behind it remains visible without an order. */
const segments = 5;
export function orderPanel(a: Atelier, [x, y, z]: XYZ, name = 'panel') {
  a.mark(name, () => a.box(paint.joint, [x, y, z], [.077, .018, .016]));
  for (let i = 0; i < segments; i++) a.mark(name + '/order-' + i, () => {
    const u = x + (i - 2) * .014;
    a.lamp(paint.amber, [u, y + .009, z + .004], [.011, .004, .011]);
  });
}

function circuit(name: string): ((f: FlightShafts) => number) | undefined {
  const meter = /\/order-(\d)$/.exec(name);
  if (meter) {
    const i = Number(meter[1]);
    return f => f.article === undefined ? 0 : Math.min(1, Math.max(i === 0 ? .25 : 0, segments * f.article - i));
  }
  const berth = /^(?:smallArm-|bridge-|(?:small|medium|large)Gates\/head-)(\d)$/.exec(name);
  if (berth) {
    const bit = 1 << Number(berth[1]);
    return f => Number(!!(f.occupied & bit));
  }
  if (name === 'probeOptics' || name === 'lensRail/lens') return f => Number(f.grade >= 2);
  if (name === 'anchorPost' || name.startsWith('tankLock/jaw-')) return f => Number(f.grade >= 3);
}

/** Switch the individual bulbs in the existing lamp batch. A held
 * view still shows the present guests, stock and order. The common
 * site switch scales the entire batch by the real duty and night. */
export function flightIndicators(model: Group) {
  const lamps = model.children.find(o => o.name === 'lamps');
  if (!(lamps instanceof Mesh)) return;
  const colors = lamps.geometry.getAttribute('color') as BufferAttribute;
  const strips = partsOf(lamps).flatMap(part => {
    const read = circuit(part.name);
    if (!read) return [];
    const start = 3 * part.first, count = 3 * part.count;
    return [{ read, start, count, source: colors.array.slice(start, start + count) }];
  });
  const range = { start: 0, count: colors.array.length };
  let guests = -1, grade = -1, article: number | undefined;
  colors.setUsage(DynamicDrawUsage);
  return ({ flight }: DriveFrame) => {
    if (!flight || (flight.occupied === guests && flight.grade === grade && flight.article === article)) return;
    guests = flight.occupied;
    grade = flight.grade;
    article = flight.article;
    for (const strip of strips) {
      const power = strip.read(flight);
      for (let i = 0; i < strip.count; i++) colors.array[strip.start + i] = power * strip.source[i]!;
    }
    colors.clearUpdateRanges();
    colors.updateRanges.push(range);
    colors.needsUpdate = true;
  };
}
