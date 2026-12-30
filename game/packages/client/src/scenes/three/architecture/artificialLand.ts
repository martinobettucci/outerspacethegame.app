/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/VARIANTS.md | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
import { paint as p, type Atelier, type XYZ } from '../atelier';
import { QUAY } from '../quay';
import { face } from './motionPlan';
import { ProductionLine } from './stroke';
import { layDeck, PUMP, pumpWheel, type Frame } from '../quayDeck';

/** Height of the deck over the slab of its plot, once reduced. */
const DECK = 0.36, BASIN = 0.084;
/** The structure in the space of one plot, for the pictures that show one
 * building at a time. The colony draws the same deck at full size. */
export function build(level: number, a: Atelier) {
  const line = new ProductionLine(a, level);
  const cells = Math.max(1, Math.min(QUAY.most, Math.floor(level)));
  const depth = 2 * (0.5 + QUAY.rim) + QUAY.service, wide = cells + 2 * QUAY.rim;
  const scale = 0.8 / Math.max(depth, wide);
  const frame: Frame = { kit: a, scale, climate: 'temperate', foot: (BASIN - DECK) / scale,
    at: [(-(cells - 1) / 2) * scale, DECK, (-QUAY.service / 2) * scale] };
  a.as('footing', () => {
    a.box(p.slate, [0, BASIN + 0.012, 0], [0.8, 0.03, 0.8]);
    a.box(p.glass, [0, BASIN + 0.03, 0], [0.76, 0.014, 0.76]);
  });
  // The bridge reaches the edge of the plot. One cell fills the plot alone.
  const z1 = -0.5 - QUAY.rim, z0 = Math.max(z1 - QUAY.gap, -0.4 / scale + QUAY.service / 2);
  layDeck(frame, cells, z1 - z0 > 0.1 ? { x: 0.24, z0, z1 } : null);
  for (let i = 0; i < cells; i++) {
    const pin: XYZ = [frame.at[0] + scale * (i + PUMP.x), DECK + scale * PUMP.y, frame.at[2] + scale * PUMP.z];
    line.turn('quayWheel/' + i, pin, face, -Math.PI, Math.PI,
      q => -(2.1 * q.seconds + i * .9), () => pumpWheel(a, pin, scale));
  }
  return line;
}
