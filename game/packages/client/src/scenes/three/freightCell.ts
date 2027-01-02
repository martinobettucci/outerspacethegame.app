/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  Shape,
  SphereGeometry,
  Vector2,
} from 'three';
import type { BufferGeometry, Material } from 'three';

export type FreightPhase = 'available' | 'reserved' | 'loaded' | 'delivered' | 'lost';

export interface FreightCell {
  /** Figurine complète, contenue dans x ±1,62 ; y 0..1,35 ; z ±0,74. */
  readonly root: Group;
  /**
   * Place la figurine. Le résultat ne dépend que des arguments, jamais de la
   * pose précédente. `reduced` fige la pose de référence de la phase.
   */
  pose(seconds: number, phase: FreightPhase, reduced: boolean): void;
  /** Libère les ressources GPU et détache `root`. Sans effet au second appel. */
  dispose(): void;
}

type Triple = readonly [x: number, y: number, z: number];

interface Part {
  readonly at: Triple;
  readonly size: Triple;
  readonly turn: Triple;
}

interface Stance {
  readonly trolleyX: number;
  readonly liftY: number;
  /** Ouverture des mâchoires de la grue, en radians (0 = serrées). */
  readonly jaw: number;
  /** Ouverture des griffes du wagon, en radians (0 = serrées). */
  readonly grip: number;
  /** Sortie des butées blanches : 0 = rentrées, 1 = engagées. */
  readonly locator: number;
  readonly cargo: boolean;
  readonly cargoX: number;
  readonly cargoY: number;
  /** Vrai si le coffre pend au vérin et suit donc son mouvement. */
  readonly suspended: boolean;
  readonly barred: boolean;
  readonly lamp: number;
  // Amplitudes des mouvements d'attente ; toutes s'annulent à t = 0.
  readonly sweep: number;
  readonly dip: number;
  readonly jawPlay: number;
  readonly ratchet: number;
  readonly lampPlay: number;
  readonly amberPlay: number;
}

const TAU = Math.PI * 2;
const QUARTER = Math.PI / 2;

/** Boucle commune : chaque période employée dans `pose` en est un diviseur. */
const LOOP_SECONDS = 12;
const SWEEP_SECONDS = 12;
const DIP_SECONDS = 6;
const PULSE_SECONDS = 4;
const RATCHET_SECONDS = 3;

const BAY_X = -0.52;
const DOCK_X = 1.11;
const BED_Y = 0.31;
const DOCK_Y = 0.42;
const HUNG_Y = 0.52;
/** Hauteur du palonnier au-dessus de la base du coffre lorsqu'il le tient. */
const LIFT_ABOVE_CARGO = 0.45;

const LOCATOR_TRAVEL = 0.155;
const GRIP_OPEN = 0.95;
const RATCHET_TEETH = 8;
const RATCHET_PITCH = TAU / RATCHET_TEETH;

const STANCES: Readonly<Record<FreightPhase, Stance>> = {
  available: {
    trolleyX: BAY_X,
    liftY: 0.87,
    jaw: 0.3,
    grip: GRIP_OPEN,
    locator: 0,
    cargo: false,
    cargoX: BAY_X,
    cargoY: BED_Y,
    suspended: false,
    barred: false,
    lamp: 0.9,
    sweep: 0.14,
    dip: 0.035,
    jawPlay: 0.06,
    ratchet: 0,
    lampPlay: 0.35,
    amberPlay: 0,
  },
  reserved: {
    trolleyX: BAY_X,
    liftY: HUNG_Y + LIFT_ABOVE_CARGO,
    jaw: 0,
    grip: GRIP_OPEN,
    locator: 0.5,
    cargo: true,
    cargoX: BAY_X,
    cargoY: HUNG_Y,
    suspended: true,
    barred: false,
    lamp: 1.1,
    sweep: 0,
    dip: 0.018,
    jawPlay: 0,
    ratchet: 0,
    lampPlay: 0.45,
    amberPlay: 0,
  },
  loaded: {
    trolleyX: 0.34,
    liftY: 1.015,
    jaw: 0.12,
    grip: 0,
    locator: 1,
    cargo: true,
    cargoX: BAY_X,
    cargoY: BED_Y,
    suspended: false,
    barred: false,
    lamp: 1.3,
    sweep: 0,
    dip: 0.015,
    jawPlay: 0,
    ratchet: 1,
    lampPlay: 0.15,
    amberPlay: 0,
  },
  delivered: {
    trolleyX: DOCK_X,
    liftY: DOCK_Y + LIFT_ABOVE_CARGO + 0.05,
    jaw: 0.62,
    grip: GRIP_OPEN,
    locator: 0,
    cargo: true,
    cargoX: DOCK_X,
    cargoY: DOCK_Y,
    suspended: false,
    barred: false,
    lamp: 1.3,
    sweep: 0,
    dip: 0.02,
    jawPlay: 0.04,
    ratchet: 0,
    lampPlay: 0.15,
    amberPlay: 0,
  },
  lost: {
    trolleyX: BAY_X,
    liftY: 1.03,
    jaw: 0.3,
    grip: 0,
    locator: 0,
    cargo: false,
    cargoX: BAY_X,
    cargoY: BED_Y,
    suspended: false,
    barred: true,
    lamp: 0,
    sweep: 0,
    dip: 0,
    jawPlay: 0,
    ratchet: 0,
    lampPlay: 0,
    amberPlay: 0.3,
  },
};

const NO_TURN: Triple = [0, 0, 0];
const UNIT: Triple = [1, 1, 1];
const ALONG_X: Triple = [0, 0, QUARTER];
const ALONG_Z: Triple = [QUARTER, 0, 0];
const HALF_TURN: Triple = [0, Math.PI, 0];

const part = (at: Triple, size: Triple = UNIT, turn: Triple = NO_TURN): Part => ({
  at,
  size,
  turn,
});

/** Deux pièces symétriques : `make(-1)` puis `make(1)`. */
const pair = (make: (side: number) => Part): Part[] => [make(-1), make(1)];

/** Quatre pièces aux coins : signes de x et de z. */
const quad = (make: (sx: number, sz: number) => Part): Part[] => [
  make(-1, -1),
  make(1, -1),
  make(-1, 1),
  make(1, 1),
];

const row = (count: number, make: (index: number) => Part): Part[] =>
  Array.from({ length: count }, (_, index) => make(index));

/** Code à barres sans texte, centré sur `center`, aligné sur l'axe donné. */
function serialBars(
  [x, y, z]: Triple,
  height: number,
  widths: readonly number[],
  axis: 'x' | 'z',
): Part[] {
  const gap = 0.025;
  const thickness = 0.014;
  const total = widths.reduce((sum, width) => sum + width + gap, -gap);
  let cursor = -total / 2;
  return widths.map((width) => {
    const offset = cursor + width / 2;
    cursor += width + gap;
    return axis === 'x'
      ? part([x + offset, y, z], [width, height, thickness])
      : part([x, y, z - offset], [thickness, height, width]);
  });
}

type Outline = readonly (readonly [number, number])[];

/** Profil plein dans le plan XY, centré en z. */
function plate(outline: Outline, depth: number): ExtrudeGeometry {
  const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
  const geometry = new ExtrudeGeometry(shape, { depth, steps: 1, bevelEnabled: false });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/** Même profil, tourné pour que l'abscisse du dessin devienne l'axe z. */
function sidePlate(outline: Outline, depth: number): ExtrudeGeometry {
  const geometry = plate(outline, depth);
  geometry.rotateY(-QUARTER);
  return geometry;
}

function ratchetOutline(): Outline {
  return Array.from({ length: RATCHET_TEETH }, (_, index) => {
    const angle = index * RATCHET_PITCH;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return [
      [0.055 * cos, 0.055 * sin],
      [0.038 * cos, 0.038 * sin],
    ] as const;
  }).flat();
}

// Abscisse positive = vers l'extérieur ; l'origine est l'axe de charnière.
const JAW_OUTLINE: Outline = [
  [-0.03, 0.035],
  [0.03, 0.035],
  [0.065, -0.02],
  [0.065, -0.2],
  [0.03, -0.235],
  [-0.02, -0.235],
  [-0.02, -0.15],
  [0.01, -0.15],
  [0.01, -0.03],
  [-0.03, -0.03],
];

const GRIP_OUTLINE: Outline = [
  [-0.035, -0.03],
  [0.035, -0.03],
  [0.05, 0.03],
  [0.035, 0.2],
  [-0.02, 0.285],
  [-0.13, 0.285],
  [-0.13, 0.19],
  [-0.055, 0.19],
  [-0.035, 0.1],
];

const CARGO_OUTLINE: Outline = [
  [-0.185, 0.01],
  [0.185, 0.01],
  [0.22, 0.045],
  [0.22, 0.345],
  [0.185, 0.38],
  [-0.185, 0.38],
  [-0.22, 0.345],
  [-0.22, 0.045],
];

const STRIPE_OUTLINE: Outline = [
  [-0.055, -0.05],
  [-0.005, -0.05],
  [0.055, 0.05],
  [0.005, 0.05],
];

function smoothstep(from: number, to: number, value: number): number {
  const x = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return x * x * (3 - 2 * x);
}

/** Reprise de tension : avance d'un cran, tient, puis revient sans saut. */
function ratchetTravel(time: number): number {
  const cycle = (time % RATCHET_SECONDS) / RATCHET_SECONDS;
  return smoothstep(0.1, 0.3, cycle) - smoothstep(0.6, 0.9, cycle);
}

export function createFreightCell(): FreightCell {
  const owned = new Set<{ dispose(): unknown }>();
  const own = <T extends { dispose(): unknown }>(resource: T): T => {
    owned.add(resource);
    return resource;
  };

  const paint = (color: number, roughness: number, metalness: number): MeshStandardMaterial =>
    own(new MeshStandardMaterial({ color, roughness, metalness }));
  const glow = (color: number, emissive: number): MeshStandardMaterial =>
    own(new MeshStandardMaterial({ color, emissive, roughness: 0.45, metalness: 0 }));

  // Métallicité faible : sans carte d'environnement, un métal pur vire au noir.
  const hull = paint(0x66727a, 0.8, 0.22);
  const steel = paint(0x969c99, 0.6, 0.3);
  const dark = paint(0x2d3439, 0.85, 0.15);
  const cargoPaint = paint(0x53655f, 0.78, 0.15);
  const white = paint(0xe8e6dc, 0.7, 0.05);
  const ochre = paint(0xb8953e, 0.75, 0.1);
  const orange = paint(0xcb652b, 0.7, 0.05);
  const amber = glow(0xb36a12, 0xff991f);
  const lamp = glow(0x1c5553, 0x35d6c4);

  const box = own(new BoxGeometry(1, 1, 1));
  const rod = own(new CylinderGeometry(1, 1, 1, 16));
  const dome = own(new SphereGeometry(1, 12, 8));
  const jawPlate = own(sidePlate(JAW_OUTLINE, 0.08));
  const gripPlate = own(sidePlate(GRIP_OUTLINE, 0.09));
  const cargoShell = own(sidePlate(CARGO_OUTLINE, 0.77));
  const stripe = own(plate(STRIPE_OUTLINE, 0.012));
  const ratchetPlate = own(plate(ratchetOutline(), 0.028));

  const scratch = new Object3D();
  const tone = new Color();

  /**
   * Un lot = un appel de dessin. Les matrices d'instance sont écrites ici une
   * fois pour toutes ; `pose` ne déplace que des nœuds. `wear` assombrit
   * certaines pièces selon un motif fixe pour patiner l'acier.
   */
  const batch = (
    parent: Object3D,
    name: string,
    geometry: BufferGeometry,
    material: Material,
    parts: readonly Part[],
    wear = 0,
  ): InstancedMesh => {
    const mesh = own(new InstancedMesh(geometry, material, parts.length));
    mesh.name = name;
    // La figurine est toujours entière à l'écran : le tri par volume est inutile.
    mesh.frustumCulled = false;
    parts.forEach(({ at, size, turn }, index) => {
      scratch.position.set(at[0], at[1], at[2]);
      scratch.rotation.set(turn[0], turn[1], turn[2]);
      scratch.scale.set(size[0], size[1], size[2]);
      scratch.updateMatrix();
      mesh.setMatrixAt(index, scratch.matrix);
      if (wear > 0) {
        mesh.setColorAt(index, tone.setScalar(1 - (wear * ((index * 3) % 5)) / 4));
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    parent.add(mesh);
    return mesh;
  };

  const node = (parent: Object3D, name: string, x = 0, y = 0, z = 0): Group => {
    const group = new Group();
    group.name = name;
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  };

  const root = new Group();
  root.name = 'freight-cell';

  // --- Structure fixe : potence de quai, voie, wagon et plateforme -----------

  batch(
    root,
    'frame-hull',
    box,
    hull,
    [
      // Mâts à l'arrière seulement : rien ne masque le coffre côté caméra.
      ...pair((s) => part([s * 1.5, 0.6, -0.62], [0.09, 1.1, 0.09])),
      ...pair((s) => part([s * 1.5, 1.14, -0.25], [0.07, 0.06, 0.84])),
      ...pair((s) => part([s * 1.5, 0.98, -0.42], [0.05, 0.05, 0.46], [-0.661, 0, 0])),
      part([0, 0.035, -0.62], [3.12, 0.07, 0.1]),
      ...pair((s) => part([0, 1.2, s * 0.11], [3.08, 0.06, 0.045])),
      // Châssis du wagon ; l'âme en retrait des semelles crée le creux des marques.
      part([BAY_X, 0.23, 0], [1.76, 0.06, 0.66]),
      ...pair((s) => part([BAY_X, 0.2775, s * 0.367], [1.84, 0.08, 0.026])),
      ...pair((s) => part([BAY_X, 0.3205, s * 0.38], [1.84, 0.019, 0.06])),
      ...pair((s) => part([BAY_X, 0.2345, s * 0.38], [1.84, 0.019, 0.06])),
      ...pair((s) => part([BAY_X + s * 0.9, 0.27, 0], [0.07, 0.13, 0.78])),
      // Plateforme de livraison.
      part([DOCK_X, 0.3825, 0], [0.9, 0.045, 0.92]),
      ...quad((sx, sz) => part([DOCK_X + sx * 0.4, 0.19, sz * 0.41], [0.07, 0.34, 0.07])),
    ],
    0.2,
  );

  batch(
    root,
    'frame-dark',
    box,
    dark,
    [
      ...row(7, (i) => part([-1.42 + i * 0.3, 0.02, -0.08], [0.11, 0.04, 1.1])),
      ...pair((s) => part([s * 1.5, 0.04, -0.62], [0.2, 0.08, 0.18])),
      ...quad((sx, sz) => part([sx * 1.5, 1.26, sz * 0.11], [0.05, 0.07, 0.07])),
      // Fonds des marques encastrées, sur les deux flancs.
      ...pair((s) => part([BAY_X - 0.6, 0.2775, s * 0.381], [0.42, 0.066, 0.006])),
      ...pair((s) => part([BAY_X, 0.2775, s * 0.381], [0.26, 0.066, 0.006])),
      ...pair((s) => part([BAY_X + 0.6, 0.2775, s * 0.381], [0.42, 0.066, 0.006])),
      part([DOCK_X, 0.02, 0], [0.92, 0.04, 0.9]),
      part([DOCK_X, 0.2, 0], [0.68, 0.32, 0.7]),
      part([DOCK_X, 0.295, 0.435], [0.86, 0.11, 0.03]),
      part([1.535, 0.295, 0], [0.03, 0.11, 0.84]),
    ],
    0.15,
  );

  batch(
    root,
    'frame-steel',
    box,
    steel,
    [
      ...pair((s) => part([-0.51, 0.065, s * 0.36], [2.1, 0.05, 0.04])),
      ...pair((s) => part([BAY_X, 0.275, s * 0.305], [1.6, 0.04, 0.03])),
      ...pair((s) => part([DOCK_X + s * 0.25, 0.4125, 0], [0.07, 0.015, 0.72])),
      // Platines des charnières d'arrimage, puis cliquets.
      ...quad((sx, sz) => part([BAY_X + sx * 0.18, 0.335, sz * 0.365], [0.14, 0.012, 0.05])),
      ...quad((sx, sz) =>
        part([BAY_X + sx * 0.335, 0.335, sz * 0.425], [0.022, 0.06, 0.022], [0, 0, sx * 0.6]),
      ),
    ],
    0.18,
  );

  batch(
    root,
    'roller-bed',
    rod,
    steel,
    [
      ...row(13, (i) => part([BAY_X - 0.72 + i * 0.12, 0.275, 0], [0.035, 0.44, 0.035], ALONG_Z)),
      ...quad((sx, sz) => part([BAY_X + sx * 0.18, 0.33, sz * 0.38], [0.035, 0.13, 0.035], ALONG_X)),
      ...pair((s) => part([BAY_X + s * 0.4, 0.155, 0], [0.02, 0.8, 0.02], ALONG_Z)),
      ...pair((s) => part([BAY_X + s * 0.66, 0.155, 0], [0.02, 0.8, 0.02], ALONG_Z)),
    ],
    0.18,
  );

  batch(root, 'running-gear', rod, dark, [
    ...quad((sx, sz) => part([BAY_X + sx * 0.4, 0.155, sz * 0.36], [0.065, 0.05, 0.065], ALONG_Z)),
    ...quad((sx, sz) => part([BAY_X + sx * 0.66, 0.155, sz * 0.36], [0.065, 0.05, 0.065], ALONG_Z)),
    ...quad((sx, sz) => part([BAY_X + sx * 0.965, 0.25, sz * 0.24], [0.035, 0.07, 0.035], ALONG_X)),
  ]);

  batch(root, 'wagon-serials', box, orange, [
    ...serialBars([BAY_X - 0.6, 0.2775, 0.386], 0.045, [0.05, 0.025, 0.025, 0.07, 0.025, 0.05], 'x'),
    ...serialBars([BAY_X, 0.2775, 0.386], 0.045, [0.03, 0.06, 0.03], 'x'),
    ...serialBars([BAY_X + 0.6, 0.2775, 0.386], 0.045, [0.025, 0.07, 0.05, 0.025, 0.05], 'x'),
  ]);

  batch(
    root,
    'warning-stripes',
    stripe,
    ochre,
    [
      ...row(7, (i) => part([DOCK_X - 0.36 + i * 0.12, 0.295, 0.454])),
      ...row(7, (i) => part([1.554, 0.295, -0.36 + i * 0.12], UNIT, [0, QUARTER, 0])),
    ],
    0.2,
  );

  batch(root, 'frame-lamps', dome, lamp, [
    part([0.73, 0.405, 0.4], [0.03, 0.03, 0.03]),
    part([1.49, 0.405, 0.4], [0.03, 0.03, 0.03]),
    ...pair((s) => part([BAY_X + s * 0.9, 0.335, 0.34], [0.03, 0.03, 0.03])),
    ...pair((s) => part([s * 1.5, 0.9, -0.575], [0.03, 0.03, 0.03])),
  ]);

  // --- Organes mobiles du wagon ----------------------------------------------

  // Dessinées engagées : `locators.position.y` vaut 0 en prise, négatif rentrées.
  const locators = node(root, 'locators');
  batch(locators, 'locator-blocks', box, white, [
    ...quad((sx, sz) => part([BAY_X + sx * 0.32, 0.385, sz * 0.26], [0.11, 0.15, 0.04])),
    ...quad((sx, sz) => part([BAY_X + sx * 0.42, 0.385, sz * 0.14], [0.04, 0.15, 0.12])),
  ]);

  const gripFront = node(root, 'grip-front', BAY_X, 0.33, 0.38);
  batch(gripFront, 'grip-front-arms', gripPlate, white, pair((s) => part([s * 0.18, 0, 0])));
  const gripRear = node(root, 'grip-rear', BAY_X, 0.33, -0.38);
  batch(
    gripRear,
    'grip-rear-arms',
    gripPlate,
    white,
    pair((s) => part([s * 0.18, 0, 0], UNIT, HALF_TURN)),
  );

  const ratchet = (name: string, sx: number, sz: number): InstancedMesh => {
    const wheel = batch(root, name, ratchetPlate, steel, [part([0, 0, 0])]);
    wheel.position.set(BAY_X + sx * 0.3, 0.2775, sz * 0.425);
    return wheel;
  };
  const ratchetFrontLeft = ratchet('ratchet-front-left', -1, 1);
  const ratchetFrontRight = ratchet('ratchet-front-right', 1, 1);
  const ratchetRearLeft = ratchet('ratchet-rear-left', -1, -1);
  const ratchetRearRight = ratchet('ratchet-rear-right', 1, -1);

  // Croix de fermeture : la forme dit « condamné » même sans la couleur.
  const bars = node(root, 'amber-bars');
  batch(bars, 'amber-bar-set', box, amber, [
    part([BAY_X, 0.61, 0.45], [1.22, 0.055, 0.03], [0, 0, 0.42]),
    part([BAY_X, 0.61, 0.482], [1.22, 0.055, 0.03], [0, 0, -0.42]),
    part([BAY_X, 0.61, 0.47], [0.11, 0.11, 0.07], [0, 0, Math.PI / 4]),
    ...pair((s) => part([BAY_X + s * 0.6, 0.61, 0.45], [0.06, 0.6, 0.1])),
    part([BAY_X, 0.5, -0.45], [1.26, 0.055, 0.03]),
    ...pair((s) => part([BAY_X + s * 0.6, 0.42, -0.45], [0.06, 0.22, 0.1])),
  ]);

  // --- Pont roulant : chariot > vérin et palonnier > mâchoires ----------------

  const trolley = node(root, 'trolley');
  batch(
    trolley,
    'trolley-hull',
    box,
    hull,
    [
      part([0, 1.285, 0], [0.42, 0.07, 0.16]),
      ...pair((s) => part([s * 0.22, 1.27, 0], [0.03, 0.05, 0.2])),
      part([0.05, 1.28, 0.11], [0.06, 0.04, 0.08]),
    ],
    0.15,
  );
  batch(trolley, 'trolley-gear', rod, dark, [
    ...quad((sx, sz) => part([sx * 0.14, 1.265, sz * 0.11], [0.035, 0.045, 0.035], ALONG_Z)),
    part([0.05, 1.28, 0.17], [0.04, 0.18, 0.04], ALONG_X),
    part([0, 1.1675, 0], [0.055, 0.165, 0.055]),
  ]);
  batch(trolley, 'trolley-lamp', dome, lamp, [part([-0.17, 1.285, 0.08], [0.027, 0.027, 0.027])]);

  const lift = node(trolley, 'lift');
  batch(lift, 'ram-rods', rod, steel, [
    // Longueur bornée : la tige reste dans le fourreau en bas, sous le capot en haut.
    part([0, 0.1425, 0], [0.034, 0.285, 0.034]),
    ...pair((s) => part([s * 0.12, 0.1425, 0], [0.014, 0.285, 0.014])),
    part([0, 0.04, 0], [0.07, 0.02, 0.07]),
    ...quad((sx, sz) => part([sx * 0.18, 0, sz * 0.27], [0.022, 0.13, 0.022], ALONG_X)),
  ]);
  batch(
    lift,
    'spreader',
    box,
    hull,
    [
      ...pair((s) => part([0, 0, s * 0.2], [0.7, 0.06, 0.06])),
      ...pair((s) => part([s * 0.3, 0, 0], [0.07, 0.055, 0.36])),
      part([0, 0, 0], [0.3, 0.05, 0.36]),
      ...quad((sx, sz) => part([sx * 0.125, 0, sz * 0.25], [0.02, 0.05, 0.08])),
      ...quad((sx, sz) => part([sx * 0.235, 0, sz * 0.25], [0.02, 0.05, 0.08])),
    ],
    0.15,
  );

  const jawFront = node(lift, 'jaw-front', 0, 0, 0.27);
  batch(jawFront, 'jaw-front-fingers', jawPlate, ochre, pair((s) => part([s * 0.18, 0, 0])));
  const jawRear = node(lift, 'jaw-rear', 0, 0, -0.27);
  batch(
    jawRear,
    'jaw-rear-fingers',
    jawPlate,
    ochre,
    pair((s) => part([s * 0.18, 0, 0], UNIT, HALF_TURN)),
  );

  // --- Coffre scellé, origine au centre de sa base ----------------------------

  const cargo = node(root, 'cargo');
  batch(cargo, 'cargo-shell', cargoShell, cargoPaint, [part([0, 0, 0])]);
  batch(cargo, 'cargo-castings', box, dark, [
    ...quad((sx, sz) => part([sx * 0.35, 0.045, sz * 0.19], [0.09, 0.09, 0.09])),
    ...quad((sx, sz) => part([sx * 0.35, 0.34, sz * 0.19], [0.09, 0.09, 0.09])),
    ...quad((sx, sz) => part([sx * 0.388, 0.19, sz * 0.13], [0.014, 0.2, 0.025])),
  ]);
  batch(
    cargo,
    'pressure-plates',
    box,
    steel,
    [
      ...quad((sx, sz) => part([sx * 0.18, 0.25, sz * 0.235], [0.2, 0.15, 0.03])),
      part([0, 0.39, 0], [0.4, 0.02, 0.26]),
    ],
    0.12,
  );
  batch(cargo, 'cargo-serials', box, orange, [
    ...serialBars([0, 0.095, 0.225], 0.07, [0.04, 0.025, 0.06, 0.025], 'x'),
    ...serialBars([0.39, 0.2, 0], 0.1, [0.025, 0.06, 0.025, 0.04], 'z'),
  ]);
  batch(
    cargo,
    'lock-bosses',
    rod,
    steel,
    pair((s) => part([0, 0.25, s * 0.232], [0.05, 0.03, 0.05], ALONG_Z)),
  );
  batch(cargo, 'seal-lamp', dome, lamp, [part([0, 0.25, 0.247], [0.02, 0.02, 0.02])]);

  let disposed = false;

  // Aucune allocation ici : uniquement des nombres écrits sur des nœuds existants.
  const pose = (seconds: number, phase: FreightPhase, reduced: boolean): void => {
    if (disposed) return;
    const stance = STANCES[phase];
    const time =
      reduced || !Number.isFinite(seconds)
        ? 0
        : ((seconds % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS;

    const sweep = Math.sin((time * TAU) / SWEEP_SECONDS);
    const breath = Math.sin((time * TAU) / DIP_SECONDS);
    const pulse = Math.sin((time * TAU) / PULSE_SECONDS);
    const dip = stance.dip * breath;

    trolley.position.x = stance.trolleyX + stance.sweep * sweep;
    lift.position.y = stance.liftY + dip;

    const jaw = stance.jaw + stance.jawPlay * breath;
    jawFront.rotation.x = -jaw;
    jawRear.rotation.x = jaw;

    gripFront.rotation.x = stance.grip;
    gripRear.rotation.x = -stance.grip;
    locators.position.y = (stance.locator - 1) * LOCATOR_TRAVEL;

    const notch = stance.ratchet * ratchetTravel(time) * RATCHET_PITCH;
    ratchetFrontLeft.rotation.z = notch;
    ratchetFrontRight.rotation.z = -notch;
    ratchetRearLeft.rotation.z = notch;
    ratchetRearRight.rotation.z = -notch;

    cargo.visible = stance.cargo;
    cargo.position.x = stance.cargoX;
    cargo.position.y = stance.cargoY + (stance.suspended ? dip : 0);

    bars.visible = stance.barred;
    amber.emissiveIntensity = 0.8 + stance.amberPlay * pulse;
    lamp.emissiveIntensity = stance.lamp + stance.lampPlay * pulse;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.removeFromParent();
    for (const resource of owned) resource.dispose();
    owned.clear();
    root.clear();
  };

  pose(0, 'available', true);

  return { root, pose, dispose };
}
