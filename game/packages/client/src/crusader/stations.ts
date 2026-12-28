/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { CRUSADER, GEAR } from '@atg/shared';
import { paint as p, TAU } from '../scenes/three/atelier';
import { Kit } from '../scenes/three/sideview/kit';
import { shields, type Place } from './layout';
import { drive, light, sides } from './plating';
import { shelves, type Deck } from './manifest';

const enamel = 0xe4ddca, copper = 0xb86437, ink = 0x182130, oxide = 0x993724;
const flat = { bevel: 0 };
function windows(k: Kit, x: number, y: number, z: number, n: number, awake: number) {
  for (const s of sides) {
    k.box('paint', ink, [x, y, z * s], [n * 1.6, 1.2, 0.26]);
    for (let i = 0; i < n; i++) {
      const lit = (i * 13 + Math.floor(y * 10)) % n < awake * n;
      k.box(lit ? 'lamp' : 'paint', lit ? light(i % 4 ? p.ice : p.amber, 1.7) : p.glass,
        [x + (i - (n - 1) / 2) * 1.6, y, (z + 0.15) * s], [1.32, 0.69, 0.06], flat);
    }
  }
}

function bridge(k: Kit) {
  // A deep, braced citadel. The overhanging control room has wraparound glass.
  k.box('tiles', p.carbon, [0, 1.4, 0], [32, 2.8, 21], { bevel: 0.88 });
  k.box('machine', p.slate, [-1, 6, 0], [23, 6.4, 16], { bevel: 1.3 });
  for (const s of sides) {
    for (let i = 0; i < 6; i++)
      k.box('panel', i === 1 ? oxide : p.frost, [-12 + i * 4.5, 6.2, s * 8.64], [3.65, 7, 1.72],
        { rot: [-0.26 * s, 0, 0], bevel: 0.32 });
    k.box('paint', p.ochre, [13.5, 5, s * 4.8], [2, 6, 3.6], { rot: [0, 0, 0.24] });
    for (let i = 0; i < 3; i++)
      k.box('lamp', light(p.amber), [14.68, 3.8 + i * 0.7, s * 4.8], [0.4, 0.19, 2.4], flat);
  }
  k.box('panel', oxide, [-1, 10.1, 0], [25.2, 2.4, 17.5], { bevel: 0.47 });
  k.box('steel', p.slate, [-1.4, 13.1, 0], [16.4, 4, 12.2]);
  windows(k, -1.4, 12.9, 6.11, 10, 1);
  k.box('machine', p.frost, [-0.6, 15.3, 0], [24, 1.7, 16], { bevel: 0.46 });
  k.box('paint', ink, [0, 17, 0], [21, 2.5, 13]);
  windows(k, -0.5, 17.1, 6.52, 12, 1);
  for (let i = -4; i <= 4; i++)
    k.box('lamp', light(p.blue), [10.54, 17.1, i * 1.38], [0.16, 1.14, 1.13], flat);
  k.box('panel', enamel, [-0.6, 18.7, 0], [23, 1.6, 15], { bevel: 0.44 });
  k.box('paint', oxide, [-2, 20, 0], [12, 1, 7]);
  k.rod('steel', p.steel, [-4, 20.5, 0], [-4, 26, 0], 1.65, 0.84, 10);
  k.box('machine', p.frost, [-4, 25.9, 0], [1.7, 1.35, 10]);
  for (const i of [-1, 0, 1]) {
    const top = 29.8 - Math.abs(i) * 1.3;
    k.rod('paint', p.frost, [-4, 26.4, i * 4], [-4, top, i * 4], 0.19, 0.09, 8);
    k.box('lamp', light(i === 1 ? p.red : p.blue), [-4, top, i * 4], [0.36, 0.42, 0.36]);
  }
}

function quarters(k: Kit, occupancy: number) {
  k.box('machine', p.slate, [0, 1.2, 0], [34, 2.4, 21.2], { bevel: 0.7 });
  // Each higher gallery sits back from the one below it.
  for (let floor = 0; floor < CRUSADER.infra.residential; floor++) {
    const y = 2.4 + floor * 3.56, d = 19 - floor * 3.3;
    k.box('panel', enamel, [0, y + 1.52, 0], [31, 3.1, d], { bevel: 0.43 });
    k.box('steel', p.slate, [0, y + 3.32, 0], [32, 0.48, d + 0.6]);
    windows(k, 0, y + 1.64, d / 2, 18, occupancy);
    for (const s of sides) {
      k.box('paint', p.mint, [15.6 * s, y + 1.62, 0], [0.55, 2.88, 4]);
      for (let i = -1; i < 2; i++)
        k.box('paint', enamel, [15.9 * s, y + 1.4 + i * 0.58, 0], [0.09, 0.26, 2.34], flat);
    }
  }
  for (let j = -1; j <= 1; j++) {
    const x = j * 9.8;
    k.box('machine', p.slate, [x, 13.7, 0], [8, 1.2, 9.7]);
    k.rod('paint', p.mint, [x, 14.3, -3.2], [x, 14.3, 3.2], 2.5, 2.5, 16);
    for (let i = -1; i <= 1; i++)
      k.rod('steel', p.frost, [x, 14.3, 2.6 * i], [x, 14.3, 2.6 * i + 0.3], 2.65, 2.65, 16);
  }
}

/** Common stock, never divided by warehouse. Each house carries the same
 * gauge and stripes for its level. The hatches are shut on an empty shelf. */
function warehouse(k: Kit, level: number, stock: number) {
  k.box('shade', ink, [0, 0.8, 0], [14.6, 1.6, 21.7]);
  k.box('panel', p.steel, [0, 5.3, 0], [13.8, 7.6, 20.45], { bevel: 0.8 });
  for (const s of sides) {
    k.box('steel', ink, [0, 4.99, 10.24 * s], [9, 6.4, 0.25]);
    k.ribs('paint', 0x82623b, [0, 4.92, 10.4 * s], 8.24, 5.68, 0.93, 0.14, 'z', s);
    for (let i = 0; i < level; i++)
      k.box('paint', p.ochre, [-2.4 + i * 2.4, 8.46, 10.22 * s], [1.5, 0.58, 0.4]);
    k.box('paint', p.ochre, [6.63 * s, 5, 0], [0.86, 7, 20]);
  }
  k.box('tiles', p.joint, [0, 9.54, 0], [12.4, 0.96, 19.55]);
  for (const s of sides)
    k.box('steel', p.steel, [5.82 * s, 10.48, 0], [0.62, 1.05, 19.4]);
  for (let j = 0; j < shelves; j++) {
    const z = j * 3.4 - 6.8;
    k.box('machine', p.slate, [-1.3, 10.1, z], [6.2, 0.27, 3.06]);
  }
  k.box('paint', p.black, [3.6, 10.09, 0], [1.52, 0.21, 17]);
  if (stock > 0) k.box('lamp', light(p.blue), [3.6, 10.23, -8 + 8 * stock], [0.9, 0.09, 16 * stock], flat);
}

function port(k: Kit, level: number) {
  k.box('machine', p.slate, [0, 1.16, 0], [23.9, 2.32, 5.66]);
  k.box('steel', ink, [0, 3.43, 0], [14, 2.22, 4.34]);
  windows(k, 0, 3.6, 2.16, 8, 1);
  k.box('panel', p.frost, [0, 4.9, 0], [16.2, 0.88, 5.61]);
  for (let j = 0; j < level; j++)
    k.box('paint', p.ochre, [-3 + j * 3, 5.41, 0], [1.6, 0.14, 5.4]);
  for (const s of sides) {
    k.rod('steel', p.frost, [10 * s, 2, 0], [10 * s, 7.3, 0], 0.39, 0.15);
    k.box('lamp', light(p.amber), [10 * s, 7.46, 0], [0.5, 0.5, 0.5]);
  }
}

function berth(k: Kit, { size, used }: Deck['locks'][number]) {
  const count = size === 'l' ? 3 : size === 'm' ? 2 : 1;
  const lamp = light(used ? p.amber : p.blue);
  const half = 4.3 + count * 1.26;
  k.box('tiles', ink, [0, 0.1, 0], [8, 0.2, 19.1]);
  k.box('machine', p.slate, [0, 0.26, 0], [6.8, 0.12, half * 2]);
  for (const s of sides) {
    k.box('paint', enamel, [s * 3.13, 0.344, 0], [0.26, 0.048, half * 2], flat);
    k.box('lamp', lamp, [0, 0.25, s * (half + 0.4)], [5.12, 0.1, 0.18], flat);
    for (const a of sides) {
      // The clamp jaws stay outside the measured width of the docked craft.
      k.box('steel', p.steel, [s * 3.69, 0.58, a * 4], [0.74, 0.76, 4.14]);
      k.box('paint', used ? p.ochre : p.steel, [s * 3.64, used ? 1.94 : 1.05, a * 4],
        [0.82, used ? 2.12 : 0.23, 2.7]);
      k.box('lamp', lamp, [s * 3.65, used ? 3.07 : 1.24, a * 4], [0.58, 0.15, 2.48]);
    }
  }
  for (let j = 0; j < count; j++)
    k.box('paint', enamel, [j - (count - 1) / 2, 0.237, 9.02], [0.52, 0.064, 0.64], flat);
}

/** Fixed workshop supports. The sliding head is built separately and
 * cannot enter either end post, even at full extension. */
function shop(k: Kit, w: number, colour: number, slip = false) {
  k.box('tiles', p.carbon, [0, 0.48, 0], [w, 0.96, 21]);
  k.box('machine', p.slate, [0, 1.12, 0], [w * 0.83, 0.32, 13]);
  for (const s of sides) {
    for (const t of sides) {
      const x = t * (w * 0.5 - 1.24), z = s * 8.44;
      k.box('panel', colour, [x, 5.37, z], [1.71, 8.84, 2.56], { bevel: 0.19 });
      k.box('steel', p.frost, [x, 7.25, z], [1.84, 0.59, 2.68]);
      k.box('paint', p.joint, [x, 5.5, z + s * 1.22], [0.82, 6.13, 0.29]);
    }
    k.girder('paint', colour, [-w / 2, 10.36, 8.44 * s], [w / 2, 10.36, 8.44 * s], 1.12, 1.58);
    k.box('steel', p.frost, [0, 11.02, 8.44 * s], [w, 0.2, 0.38]);
    k.box('steel', p.steel, [0, 1.6, s * 5.8], [w * 0.74, 0.64, 0.52]);
    for (let j = 0; j < 5; j++) {
      const x = w * ((j - 2) * 0.17);
      k.box('paint', p.ochre, [x, 1.08, s * 10.08], [0.9, 0.24, 0.52], { rot: [0, 0.37, 0] });
    }
  }
  if (!slip) {
    for (const s of sides) {
      k.box('machine', p.slate, [0, 11.54, 7.3 * s], [2.91, 0.87, 4.15]);
      k.rod('tiles', p.carbon, [0, 11.96, 6.2 * s], [0, 12.59, 6.2 * s], 1, 1, 12);
    }
    k.box('machine', p.steel, [0, 2.07, 0], [w * 0.61, 1.58, 8]);
    k.box('steel', ink, [0, 2.98, 0], [w * 0.63, 0.24, 8.4]);
  }
}

/** Fixed masses are cast once. Polling switches only the fittings, signals
 * and working parts that actually changed. */
export function station(k: Kit, place: Place) {
  const { kind, box: b, i } = place;
  if (kind === 'drive') { drive(k); return; }
  k.at([b.x, b.y, b.z], 0, () => {
    switch (kind) {
      case 'bridge': bridge(k); break;
      case 'port': port(k, CRUSADER.infra.spaceports[i]!); break;
      case 'orders':
        k.box('machine', p.slate, [0, 2, 0], [22.7, 4, 20.7], { bevel: 0.55 });
        for (const s of sides) {
          k.box('paint', oxide, [0, 4.3, s * 8.8], [22.1, 0.63, 2.5]);
          k.rod('tiles', ink, [0, 4, s * 4.74], [0, 7.2, s * 4.74], 4.52, 4.12, 18);
          k.rod('steel', p.frost, [0, 7.2, s * 4.74], [0, 7.61, s * 4.74], 4.16, 3.92, 18);
          k.rod('machine', p.slate, [0, 7.61, s * 4.74], [0, 7.9, s * 4.74], 3.75, 3.75, 18);
          for (let j = 0; j < 6; j++)
            k.box('panel', p.frost, [s * 8.6, 6.37, j * 2.75 - 6.86], [3.99, 4.8, 2.33], { bevel: 0.24 });
        }
        break;
      case 'hulls': shop(k, b.w, p.ochre, true); break;
      case 'vehicles': shop(k, b.w, p.mint); break;
      case 'article': shop(k, b.w, oxide); break;
      case 'escorts':
        k.box('machine', p.carbon, [0, 1.34, 0], [11.82, 2.68, 5.6]);
        for (const s of sides) {
          k.rod('steel', p.frost, [s * 3, 2.68, 0], [s * 3, 7.2, 0], 0.64, 0.31);
          k.rod('paint', p.ochre, [s * 3, 7.2, 0], [s * 3, 8.28, 0], 1.97, 0.72);
        }
        break;
      case 'gun':
        k.rod('tiles', ink, [0, 0, 0], [0, 1.9, 0], 5.77, 5.3, 24);
        k.rod('panel', p.steel, [0, 1.9, 0], [0, 2.42, 0], 5.19, 5.04, 24);
        k.rod('steel', copper, [0, 2.42, 0], [0, 2.92, 0], 4.92, 4.92, 24);
        break;
      case 'armor':
        k.box('tiles', p.carbon, [0, 1.86, 0], [37.9, 3.72, 18.32], { bevel: 1.1 });
        k.box('panel', p.frost, [0, 4.85, 0], [36, 2.3, 17.5], { bevel: 0.56 });
        for (const s of sides) k.box('paint', oxide, [0, 5.86, s * 7.28], [35.34, 0.28, 1.25]);
        break;
      case 'probes':
        k.box('panel', p.steel, [0, 0.78, 0], [20.9, 1.56, 21.87]);
        for (const s of sides) {
          k.box('paint', ink, [0, 1.78, s * 5], [19, 0.44, 8.84]);
          for (const a of sides) k.box('paint', p.ice, [0, 1.87, s * 5 + a * 4.63], [16, 0.2, 0.25]);
        }
        break;
      case 'fittings':
        k.box('machine', p.slate, [0, 0.94, 0], [43.94, 1.88, 20.82]);
        for (let j = -2; j <= 2; j++) for (const s of sides)
          k.box('tiles', ink, [j * 8, 1.94, s * 5], [7.78, 0.12, 9.07]);
        break;
    }
  });
}

/** The part of the static picture that can actually change. */
export function statusPlate(k: Kit, { kind, box: b, i }: Place, deck: Deck) {
  k.at([b.x, b.y, b.z], 0, () => {
    switch (kind) {
      case 'quarters':
        quarters(k, Math.min(1, (deck.residents?.total ?? 0) / CRUSADER.popCap));
        break;
      case 'warehouse':
        warehouse(k, CRUSADER.infra.warehouses[i]!, Math.min(deck.stock / CRUSADER.stockCapT, 1));
        break;
      case 'item': {
        const key = deck.items[i]![0];
        const shade = key.startsWith('plan_') ? p.mint : GEAR[key]?.kind === 'upgrade' ? p.frost : p.ochre;
        k.box('paint', shade, [0, 0.62, 0], [b.w, 1.24, b.d - 0.06], { bevel: 0.18 });
        for (const s of sides) {
          k.box('steel', p.slate, [s * 1.72, 1.27, 0], [0.33, 0.14, 2.58]);
          k.box('paint', enamel, [0, 0.63, s * 1.389], [1.32, 0.56, 0.024], flat);
        }
        break;
      }
      case 'lock':
        berth(k, deck.locks[i]!);
        break;
      case 'shield': {
        const channel = shields[i]!, lit = deck.ship.shields[channel], morph = deck.ship.morphingShield === channel;
        const glow = channel === 'hot' ? p.red : channel === 'radio' ? p.plasma : p.blue;
        k.rod('machine', p.slate, [0, 0, 0], [0, 1.86, 0], 4.64, 3.84, 20);
        for (let j = 0; j < 3; j++) {
          const y = 1.86 + j * 0.93;
          k.rod('steel', p.steel, [0, y, 0], [0, y + 0.63, 0], 3.41 - j * 0.46, 3.29 - j * 0.46, 16);
          k.rod(lit || morph ? 'lamp' : 'shade', lit ? light(glow) : morph ? light(p.amber) : p.joint,
            [0, y + 0.63, 0], [0, y + 0.93, 0], 3.26 - j * 0.46, 3.14 - j * 0.46, 16);
        }
        break;
      }
    }
  });
}
