/** @spec docs/BACKLOG.md#O1-31 | docs/GAME_BOOK.md §3/17 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';

export type MeridianMode = 'colony' | 'awaiting' | 'orbit' | 'none';

export interface Meridian {
  /** Fits a unit sphere at the origin. The host supplies the lights. */
  readonly root: Group;
  /** Stateless pose: the same arguments always give the same picture. */
  sample(seconds: number, mode: MeridianMode, slot: number, reduced: boolean): void;
  /** Frees GPU resources once; the host detaches `root`. */
  dispose(): void;
}

type Status = Exclude<MeridianMode, 'none'>;

const TAU = Math.PI * 2;
/** Height of the glass sphere's centre, leaving room for the drum below. */
const CENTRE_Y = 0.16;
const PLANETS_PER_ORBIT = 4;
const PLANET_RADIUS = 0.04;
const SPECKS = 36;
/** View direction the status marker faces, in root space. */
const VIEW = new Vector3(2, 1.4, 3.8);
/** The drum's fixed index sits on the side facing the viewer. */
const INDEX_AZIMUTH = Math.atan2(VIEW.x, VIEW.z);
/** Position of the optical finder along the meridian ring. */
const FINDER_ANGLE = (20 * Math.PI) / 180;

/**
 * Radii are spaced so that the orbits never touch, whatever their inclination.
 * Speeds are in radians per second: about one pixel per second at 145 px.
 */
const ORBITS = [
  { radius: 0.32, speed: 0.05, tilt: 0.35, finish: 'bronze' },
  { radius: 0.44, speed: -0.035, tilt: -0.6, finish: 'tarnished' },
  { radius: 0.56, speed: 0.025, tilt: 1.05, finish: 'brass' },
] as const;

const SLOTS = ORBITS.length * PLANETS_PER_ORBIT;
const DRUM_STEP = TAU / SLOTS;
const DRUM_SWAY = 0.05;
const DRUM_PERIOD = 24;

/** Mulberry32: small seeded generator returning values in [0, 1). */
function randomFrom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapSlot(slot: number): number {
  if (!Number.isFinite(slot)) return 0;
  return ((Math.floor(slot) % SLOTS) + SLOTS) % SLOTS;
}

/** Merges positions, normals and indices, and releases the source parts. */
function merge(parts: readonly BufferGeometry[]): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (const part of parts) {
    const position = part.getAttribute('position');
    const normal = part.getAttribute('normal');
    const index = part.getIndex();
    const base = positions.length / 3;
    for (let i = 0; i < position.count; i += 1) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    }
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 1) indices.push(base + (index ? index.getX(i) : i));
    part.dispose();
  }
  const merged = new BufferGeometry();
  merged.setAttribute('position', new Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  merged.setIndex(indices);
  return merged;
}

function times<T>(count: number, make: (index: number) => T): T[] {
  return Array.from({ length: count }, (_, index) => make(index));
}

/** Places a part around the vertical axis, its local +Z pointing outwards. */
function around(part: BufferGeometry, radius: number, azimuth: number, y: number): BufferGeometry {
  return part.rotateY(azimuth).translate(Math.sin(azimuth) * radius, y, Math.cos(azimuth) * radius);
}

/** Places a part on the finder axis; its local +Y points away from the glass. */
function onFinder(part: BufferGeometry, distance: number, below = 0): BufferGeometry {
  const cos = Math.cos(FINDER_ANGLE);
  const sin = Math.sin(FINDER_ANGLE);
  return part
    .rotateZ(FINDER_ANGLE - Math.PI / 2)
    .translate(cos * distance + sin * below, CENTRE_Y + sin * distance - cos * below, 0);
}

function flatRing(radius: number, tube: number, sides: number, segments: number): BufferGeometry {
  return new TorusGeometry(radius, tube, sides, segments).rotateX(Math.PI / 2);
}

function bronzeFrame(): BufferGeometry {
  return merge([
    new TorusGeometry(0.675, 0.018, 6, 56).translate(0, CENTRE_Y, 0),
    flatRing(0.3, 0.035, 6, 32).translate(0, -0.44, 0),
    new CylinderGeometry(0.42, 0.44, 0.07, 32).translate(0, -0.515, 0),
    new CylinderGeometry(0.45, 0.48, 0.07, 32).translate(0, -0.8, 0),
    onFinder(new CylinderGeometry(0.04, 0.04, 0.15, 14), 0.79),
    onFinder(new CylinderGeometry(0.04, 0.055, 0.04, 14), 0.715),
  ]);
}

function tarnishedFrame(): BufferGeometry {
  return merge([
    flatRing(0.675, 0.014, 4, 56).translate(0, CENTRE_Y, 0),
    ...times(24, (i) => around(new BoxGeometry(0.008, 0.022, 0.04), 0.7, (i * TAU) / 24, CENTRE_Y)),
    ...times(4, (i) =>
      around(
        new CylinderGeometry(0.014, 0.014, 0.215, 6),
        0.43,
        INDEX_AZIMUTH + Math.PI / 4 + (i * TAU) / 4,
        -0.6575,
      ),
    ),
    onFinder(new CylinderGeometry(0.047, 0.047, 0.03, 14), 0.85),
    onFinder(new BoxGeometry(0.07, 0.03, 0.07), 0.69),
  ]);
}

/** Globe graticule, drum index, and the flat delta plate under the finder. */
function brassFrame(): BufferGeometry {
  const radius = 0.215;
  const graticule = [
    ...times(3, (i) => new TorusGeometry(radius, 0.006, 4, 32).rotateY((i * Math.PI) / 3)),
    ...[-0.7, 0, 0.7].map((latitude) =>
      flatRing(radius * Math.cos(latitude), 0.006, 4, 32).translate(0, radius * Math.sin(latitude), 0),
    ),
  ].map((ring) => ring.rotateZ(0.4).translate(0, CENTRE_Y, 0));
  return merge([
    ...graticule,
    around(new ConeGeometry(0.028, 0.06, 8).rotateX(Math.PI), 0.425, INDEX_AZIMUTH, -0.58),
    onFinder(new CylinderGeometry(0.007, 0.007, 0.1, 5).rotateZ(Math.PI / 2), 0.78, 0.085),
    onFinder(
      new CylinderGeometry(0.07, 0.07, 0.014, 3).rotateX(Math.PI / 2).scale(0.75, 1.15, 1),
      0.78,
      0.145,
    ),
  ]);
}

/** Twelve ribs of increasing height: rib n meets the index for slot n. */
function drum(): BufferGeometry {
  return merge([
    new CylinderGeometry(0.36, 0.36, 0.215, 24).translate(0, -0.6575, 0),
    ...times(SLOTS, (slot) => {
      const height = 0.05 + slot * 0.012;
      return around(
        new BoxGeometry(0.035, height, 0.04),
        0.375,
        INDEX_AZIMUTH - slot * DRUM_STEP,
        -0.75 + height / 2,
      );
    }),
  ]);
}

function orbitRing(radius: number): BufferGeometry {
  return merge([
    flatRing(radius, 0.009, 5, 56),
    ...times(8, (i) =>
      around(new CylinderGeometry(0.005, 0.005, 0.09, 5), radius, Math.PI / 8 + (i * Math.PI) / 4, 0),
    ),
  ]);
}

/**
 * Flat silhouettes, told apart by shape before colour:
 * full diamond, hourglass, and a planet circled by a satellite.
 */
const STATUS: Readonly<Record<Status, { color: number; shape: () => BufferGeometry }>> = {
  colony: { color: 0x7dffb0, shape: () => merge([new CircleGeometry(0.15, 4)]) },
  awaiting: {
    color: 0xffc857,
    shape: () =>
      merge([
        new CircleGeometry(0.09, 3, -Math.PI / 2).scale(1.25, 1, 1).translate(0, 0.078, 0),
        new CircleGeometry(0.09, 3, Math.PI / 2).scale(1.25, 1, 1).translate(0, -0.078, 0),
        new PlaneGeometry(0.22, 0.03).translate(0, 0.135, 0),
        new PlaneGeometry(0.22, 0.03).translate(0, -0.135, 0),
      ]),
  },
  orbit: {
    color: 0x9fe8ff,
    shape: () =>
      merge([
        new RingGeometry(0.105, 0.15, 28),
        new CircleGeometry(0.045, 12),
        new CircleGeometry(0.05, 12).translate(0.09, 0.09, 0),
      ]),
  },
};

/** Builds an illustrative glass astrolabe clock; `seed` sets tilts, phases and specks. */
export function makeMeridian(seed: number): Meridian {
  const random = randomFrom(seed);
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(resource: T): T => {
    owned.push(resource);
    return resource;
  };
  const add = (parent: Group, name: string, geometry: BufferGeometry, material: Material): Mesh => {
    const mesh = new Mesh(own(geometry), material);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  };

  // Moderate metalness keeps the metals readable without an environment map.
  const metals = {
    bronze: own(new MeshStandardMaterial({ color: 0xa8693a, metalness: 0.6, roughness: 0.36 })),
    tarnished: own(new MeshStandardMaterial({ color: 0x5f6b5c, metalness: 0.4, roughness: 0.82 })),
    brass: own(new MeshStandardMaterial({ color: 0xd9b45a, metalness: 0.55, roughness: 0.28 })),
  };
  const luminous = own(new MeshStandardMaterial({ color: 0x1b8ea3, emissive: 0x21d4ee, roughness: 0.45 }));
  const glass = own(
    new MeshStandardMaterial({
      color: 0xbfeaf2,
      roughness: 0.06,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
  );
  const planetMaterial = own(new MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.6 }));
  const speckMaterial = own(new MeshBasicMaterial({ color: 0x9fc4d2 }));

  const root = new Group();
  root.name = 'meridian';
  add(root, 'meridian-bronze', bronzeFrame(), metals.bronze);
  add(root, 'meridian-tarnished', tarnishedFrame(), metals.tarnished);
  add(root, 'meridian-brass', brassFrame(), metals.brass);
  const rotor = add(root, 'meridian-drum', drum(), metals.tarnished);
  add(
    root,
    'meridian-globe',
    merge([
      new SphereGeometry(0.2, 24, 16).translate(0, CENTRE_Y, 0),
      onFinder(new CylinderGeometry(0.028, 0.028, 0.008, 12), 0.869),
    ]),
    luminous,
  );
  const shell = new SphereGeometry(0.66, 28, 18).translate(0, CENTRE_Y, 0);
  add(root, 'meridian-glass', shell, glass).renderOrder = 1;

  const matrix = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  const upright = new Quaternion();

  const specks = own(new InstancedMesh(own(new OctahedronGeometry(0.014)), speckMaterial, SPECKS));
  specks.name = 'meridian-specks';
  for (let i = 0; i < SPECKS; i += 1) {
    const height = random() * 2 - 1;
    const azimuth = random() * TAU;
    const width = Math.sqrt(1 - height * height);
    position.set(width * Math.sin(azimuth), height, width * Math.cos(azimuth)).multiplyScalar(0.63);
    position.y += CENTRE_Y;
    scale.setScalar(0.5 + random() * 0.5);
    specks.setMatrixAt(i, matrix.compose(position, upright, scale));
  }
  root.add(specks);

  const planetGeometry = own(new IcosahedronGeometry(PLANET_RADIUS, 1));
  const orbits = ORBITS.map(({ radius, speed, tilt, finish }, index) => {
    // The pivot holds the inclination and is never written by `sample`.
    const pivot = new Group();
    pivot.name = `meridian-orbit-${index}`;
    pivot.position.y = CENTRE_Y;
    pivot.rotation.set(tilt + (random() - 0.5) * 0.3, index * 0.9 + (random() - 0.5) * 0.4, 0, 'YXZ');
    const carrier = new Group();
    pivot.add(carrier);
    root.add(pivot);
    add(carrier, `meridian-ring-${index}`, orbitRing(radius), metals[finish]);

    const planets = own(new InstancedMesh(planetGeometry, planetMaterial, PLANETS_PER_ORBIT));
    planets.name = `meridian-planets-${index}`;
    for (let i = 0; i < PLANETS_PER_ORBIT; i += 1) {
      const azimuth = (i * TAU) / PLANETS_PER_ORBIT;
      position.set(Math.sin(azimuth) * radius, 0, Math.cos(azimuth) * radius);
      scale.setScalar(0.75 + random() * 0.25);
      planets.setMatrixAt(i, matrix.compose(position, upright, scale));
    }
    carrier.add(planets);
    return { radius, speed, phase: random() * TAU, pivot, carrier, planets };
  });

  // Drawn last and without depth testing, so nothing can hide the selection.
  const overlay = (color: number, opacity: number): MeshBasicMaterial =>
    own(
      new MeshBasicMaterial({
        color,
        opacity,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
  const marker = new Group();
  marker.name = 'meridian-marker';
  marker.quaternion.setFromRotationMatrix(matrix.lookAt(VIEW, new Vector3(), new Vector3(0, 1, 0)));
  root.add(marker);
  add(marker, 'status-backing', new CircleGeometry(0.19, 28), overlay(0x06121c, 0.9)).renderOrder = 10;
  const statusMesh = (status: Status): Mesh => {
    const { color, shape } = STATUS[status];
    const mesh = add(marker, `status-${status}`, shape(), overlay(color, 1));
    mesh.renderOrder = 11;
    return mesh;
  };
  const statuses: Readonly<Record<Status, Mesh>> = {
    colony: statusMesh('colony'),
    awaiting: statusMesh('awaiting'),
    orbit: statusMesh('orbit'),
  };

  let disposed = false;

  const sample: Meridian['sample'] = (seconds, mode, slot, reduced) => {
    if (disposed) return;
    const empty = mode === 'none';
    const time = empty || reduced || !Number.isFinite(seconds) ? 0 : seconds;
    const selected = empty ? 0 : wrapSlot(slot);
    const selectedOrbit = selected % ORBITS.length;
    const selectedPlanet = Math.floor(selected / ORBITS.length);

    rotor.rotation.y =
      selected * DRUM_STEP + DRUM_SWAY * Math.sin(((time % DRUM_PERIOD) / DRUM_PERIOD) * TAU);
    luminous.emissiveIntensity = empty ? 0.2 : 0.85;

    orbits.forEach(({ radius, speed, phase, pivot, carrier, planets }, index) => {
      const angle = (phase + time * speed) % TAU;
      carrier.rotation.y = angle;
      planets.visible = !empty;
      if (index !== selectedOrbit) return;
      const azimuth = angle + (selectedPlanet * TAU) / PLANETS_PER_ORBIT;
      marker.position
        .set(Math.sin(azimuth) * radius, 0, Math.cos(azimuth) * radius)
        .applyQuaternion(pivot.quaternion)
        .add(pivot.position);
    });

    marker.visible = !empty;
    statuses.colony.visible = mode === 'colony';
    statuses.awaiting.visible = mode === 'awaiting';
    statuses.orbit.visible = mode === 'orbit';
  };

  sample(0, 'none', 0, true);

  return {
    root,
    sample,
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const resource of owned) resource.dispose();
    },
  };
}
