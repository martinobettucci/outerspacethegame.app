/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
// @vitest-environment node
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SOIL_STRIKE_SPEC, soilStrike, type SoilStrike } from './soilStrike';

type Field = THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
type FieldName = 'core' | 'crown' | 'debris' | 'streaks' | 'stalk' | 'ring';

const FIELD_NAMES: readonly FieldName[] = ['core', 'crown', 'debris', 'streaks', 'stalk', 'ring'];
const SEEDS = [0, 1, 42, 987654321, -17, 0.25] as const;
const { duration, radius, height, embed, gravity, clearBore } = SOIL_STRIKE_SPEC;

const opened: SoilStrike[] = [];

function open(seed = 42): SoilStrike {
  const strike = soilStrike(seed);
  opened.push(strike);
  return strike;
}

afterEach(() => {
  for (const strike of opened.splice(0)) strike.dispose();
});

function fieldOf(strike: SoilStrike, name: FieldName): Field {
  const found = strike.group.getObjectByName(`soil-strike:${name}`);
  if (!(found instanceof THREE.InstancedMesh)) throw new Error(`Missing field ${name}`);
  return found as Field;
}

function fieldsOf(strike: SoilStrike): Field[] {
  return FIELD_NAMES.map((name) => fieldOf(strike, name));
}

interface Placement {
  readonly position: THREE.Vector3;
  readonly scale: THREE.Vector3;
}

function placements(field: Field): Placement[] {
  const matrix = new THREE.Matrix4();
  return Array.from({ length: field.count }, (_, index) => {
    field.getMatrixAt(index, matrix);
    return {
      position: new THREE.Vector3().setFromMatrixPosition(matrix),
      scale: new THREE.Vector3().setFromMatrixScale(matrix),
    };
  });
}

function spanFromAxis(placement: Placement): number {
  return Math.hypot(placement.position.x, placement.position.z);
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function highest(field: Field): number {
  return Math.max(...placements(field).map(({ position }) => position.y));
}

function largest(field: Field): number {
  return Math.max(...placements(field).map(({ scale }) => Math.max(scale.x, scale.y, scale.z)));
}

/** Everything a renderer would read, as plain numbers. */
function picture(strike: SoilStrike): number[] {
  return fieldsOf(strike).flatMap((field) => {
    const { material } = field;
    const look = [field.visible ? 1 : 0, field.count];
    if (!field.visible) return look;
    return [
      ...look,
      ...Array.from(field.instanceMatrix.array).slice(0, field.count * 16),
      ...material.color.toArray(),
      ...material.emissive.toArray(),
      material.emissiveIntensity,
      material.opacity,
    ];
  });
}

function timeline(step: number): number[] {
  const ages: number[] = [];
  for (let index = 0; index * step < duration; index += 1) ages.push(index * step);
  return ages;
}

describe('soilStrike visibility', () => {
  it('starts hidden, before any tick', () => {
    expect(open().group.visible).toBe(false);
  });

  it('shows only between contact and the end of its life', () => {
    const { group, tick } = open();
    for (const age of [0, 0.05, 1, 1.89]) {
      tick(age, 1, false);
      expect(group.visible, `age ${age}`).toBe(true);
    }
    for (const age of [-5, -0.001, duration, 1.901, 60]) {
      tick(age, 1, false);
      expect(group.visible, `age ${age}`).toBe(false);
      tick(age, 1, true);
      expect(group.visible, `reduced, age ${age}`).toBe(false);
    }
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'hides on the invalid number %s',
    (invalid) => {
      const { group, tick } = open();
      tick(0.4, 1, false);
      tick(invalid, 1, false);
      expect(group.visible).toBe(false);
      tick(0.4, 1, false);
      expect(group.visible).toBe(true);
      tick(0.4, invalid, false);
      expect(group.visible).toBe(false);
    },
  );

  it('fades to nothing before it is hidden', () => {
    const strike = open();
    strike.tick(duration - 0.001, 1, false);
    for (const field of fieldsOf(strike)) {
      if (!field.visible) continue;
      const trace = field.material.transparent ? field.material.opacity : largest(field);
      expect(trace, field.name).toBeLessThan(0.001);
    }
  });
});

describe('soilStrike sequence', () => {
  it('opens on white heat with an amber edge', () => {
    const strike = open();
    strike.tick(0.05, 1, false);
    const core = fieldOf(strike, 'core').material;
    const crown = fieldOf(strike, 'crown').material;
    expect(core.emissiveIntensity).toBeGreaterThan(1);
    expect(core.emissive.b).toBeGreaterThan(0.6);
    expect(crown.emissiveIntensity).toBeGreaterThan(0.5);
    expect(crown.emissive.r).toBeGreaterThan(crown.emissive.g);
    expect(crown.emissive.g).toBeGreaterThan(crown.emissive.b);
    expect(largest(fieldOf(strike, 'core'))).toBeGreaterThan(0.05);
  });

  it('heats once, within bounds, and never flickers', () => {
    const strike = open();
    for (const name of ['core', 'crown', 'stalk'] as const) {
      const { material } = fieldOf(strike, name);
      let previous = 0;
      let cooling = false;
      for (const age of timeline(1 / 240)) {
        strike.tick(age, 1, false);
        const heat = material.emissiveIntensity;
        expect(heat).toBeLessThanOrEqual(1.5);
        if (cooling) expect(heat, `${name} at ${age}`).toBeLessThanOrEqual(previous);
        if (heat < previous) cooling = true;
        previous = heat;
      }
      expect(cooling).toBe(true);
      expect(previous).toBe(0);
    }
  });

  it('throws stones under constant gravity', () => {
    const strike = open();
    const debris = fieldOf(strike, 'debris');
    const step = 0.05;
    const [before, during, after] = [0.2, 0.2 + step, 0.2 + 2 * step].map((age) => {
      strike.tick(age, 1, false);
      return placements(debris);
    });
    if (!before || !during || !after) throw new Error('Missing samples');
    during.forEach(({ position }, index) => {
      const first = before[index]?.position;
      const last = after[index]?.position;
      if (!first || !last) throw new Error('Missing stone');
      expect((first.y - 2 * position.y + last.y) / step ** 2).toBeCloseTo(-gravity, 1);
      // No sideways force: horizontal steps are equal.
      expect(last.x - position.x).toBeCloseTo(position.x - first.x, 5);
      expect(last.z - position.z).toBeCloseTo(position.z - first.z, 5);
    });
  });

  it.each(SEEDS)('lands and keeps every stone on the ground (seed %s)', (seed) => {
    const strike = open(seed);
    const debris = fieldOf(strike, 'debris');
    strike.tick(0.05, 1, false);
    const early = highest(debris);
    strike.tick(0.45, 1, false);
    expect(highest(debris)).toBeGreaterThan(early);
    expect(highest(debris)).toBeGreaterThan(0.4);

    strike.tick(1.7, 1, false);
    const landed = placements(debris);
    expect(highest(debris)).toBeLessThan(0.06);
    strike.tick(1.8, 1, false);
    placements(debris).forEach((stone, index) => {
      const earlier = landed[index];
      if (!earlier) throw new Error('Missing stone');
      expect(spanFromAxis(stone)).toBeCloseTo(spanFromAxis(earlier), 5);
    });
  });

  it('draws each streak from its stone back along the path', () => {
    const strike = open();
    strike.tick(0.4, 1, false);
    const stones = placements(fieldOf(strike, 'debris'));
    placements(fieldOf(strike, 'streaks')).forEach((streak, index) => {
      const stone = stones[index];
      if (!stone) throw new Error('Missing stone');
      expect(streak.position.distanceTo(stone.position)).toBeLessThan(1e-6);
      expect(streak.scale.y).toBeGreaterThan(streak.scale.x);
    });
  });

  it('raises a stalk that later settles', () => {
    const strike = open();
    const stalk = fieldOf(strike, 'stalk');
    const [young, tall, grown, settled] = [0.15, 0.5, 1, 1.85].map((age) => {
      strike.tick(age, 1, false);
      return highest(stalk);
    });
    if (!young || !tall || !grown || !settled) throw new Error('Missing samples');
    expect(tall).toBeGreaterThan(young);
    expect(grown).toBeGreaterThan(tall);
    expect(grown).toBeGreaterThan(0.75);
    expect(settled).toBeLessThan(grown);
  });

  it('widens a ring that trails dust behind its front', () => {
    const strike = open();
    const ring = fieldOf(strike, 'ring');
    let previous = 0;
    for (const age of [0.1, 0.3, 0.6, 1.2, 1.8]) {
      strike.tick(age, 1, false);
      const spans = placements(ring).map(spanFromAxis);
      const front = mean(spans.filter((_, index) => index % 2 === 0));
      const trail = mean(spans.filter((_, index) => index % 2 === 1));
      expect(front, `front at ${age}`).toBeGreaterThan(previous);
      expect(trail, `trail at ${age}`).toBeLessThan(front);
      previous = front;
    }
    expect(previous).toBeGreaterThan(0.85);
  });

  it('cools from warm ochre to a greyer sediment while thinning out', () => {
    const strike = open();
    const { material } = fieldOf(strike, 'ring');
    strike.tick(0.1, 1, false);
    const warmth = material.color.r / material.color.b;
    const density = material.opacity;
    strike.tick(1.7, 1, false);
    expect(material.color.r / material.color.b).toBeLessThan(warmth);
    expect(material.opacity).toBeLessThan(density);
  });
});

describe('soilStrike space', () => {
  it.each(SEEDS)('keeps every vertex inside its envelope (seed %s)', (seed) => {
    const strike = open(seed);
    const matrix = new THREE.Matrix4();
    const vertex = new THREE.Vector3();
    let widest = 0;
    let top = 0;
    let bottom = 0;
    for (const age of timeline(0.095)) {
      strike.tick(age, 1, false);
      for (const field of fieldsOf(strike)) {
        if (!field.visible) continue;
        const points = field.geometry.getAttribute('position');
        for (let instance = 0; instance < field.count; instance += 1) {
          field.getMatrixAt(instance, matrix);
          for (let index = 0; index < points.count; index += 1) {
            vertex.fromBufferAttribute(points, index).applyMatrix4(matrix);
            widest = Math.max(widest, Math.hypot(vertex.x, vertex.z));
            top = Math.max(top, vertex.y);
            bottom = Math.min(bottom, vertex.y);
          }
        }
      }
    }
    expect(widest).toBeLessThanOrEqual(radius + 1e-4);
    expect(top).toBeLessThanOrEqual(height + 1e-4);
    expect(bottom).toBeGreaterThanOrEqual(-embed - 1e-4);
    // It must also fill the space it asks for.
    expect(widest).toBeGreaterThan(radius * 0.85);
    expect(top).toBeGreaterThan(height * 0.7);
  });

  it.each(SEEDS)('never closes dust over the point of impact (seed %s)', (seed) => {
    const strike = open(seed);
    for (const strength of [0.1, 1]) {
      for (const age of timeline(0.05)) {
        strike.tick(age, strength, false);
        for (const name of ['stalk', 'ring'] as const) {
          for (const clump of placements(fieldOf(strike, name))) {
            const reach = Math.max(clump.scale.x, clump.scale.y, clump.scale.z);
            expect(spanFromAxis(clump) - reach).toBeGreaterThanOrEqual(clearBore - 1e-5);
          }
        }
      }
    }
  });

  it('uses small pieces only', () => {
    const strike = open();
    for (const age of timeline(0.1)) {
      strike.tick(age, 1, false);
      for (const name of ['core', 'crown', 'debris', 'stalk', 'ring'] as const) {
        const field = fieldOf(strike, name);
        if (field.visible) expect(largest(field), name).toBeLessThan(0.2);
      }
    }
  });

  it('gives culling a sphere that covers the whole effect', () => {
    for (const field of fieldsOf(open())) {
      const sphere = field.boundingSphere;
      if (!sphere) throw new Error('Missing bounding sphere');
      for (const y of [-embed, height]) {
        expect(sphere.center.distanceTo(new THREE.Vector3(radius, y, 0))).toBeLessThanOrEqual(
          sphere.radius + 1e-6,
        );
      }
    }
  });

  it('lets pointer rays through', () => {
    const strike = open();
    strike.tick(0.5, 1, false);
    strike.group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(strike.group, true)).toHaveLength(0);
  });
});

describe('soilStrike determinism', () => {
  it('draws the same picture whatever the frame rate or history', () => {
    const smooth = open(7);
    const slow = open(7);
    const direct = open(7);
    for (let frame = 0; frame < 216; frame += 1) smooth.tick(frame / 240, 0.8, false);
    for (const age of [1.6, 0.1, -1, 0.5]) slow.tick(age, 0.3, false);
    for (const strike of [smooth, slow, direct]) strike.tick(0.9, 0.8, false);
    expect(picture(smooth)).toEqual(picture(direct));
    expect(picture(slow)).toEqual(picture(direct));
  });

  it('varies with the seed, fractions included', () => {
    const pictures = [1, 2, 0.1, 0.2].map((seed) => {
      const strike = open(seed);
      strike.tick(0.5, 1, false);
      return JSON.stringify(picture(strike));
    });
    expect(new Set(pictures).size).toBe(pictures.length);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_VALUE, -Number.MAX_VALUE])(
    'produces finite numbers from the seed %s',
    (seed) => {
      const strike = open(seed);
      for (const age of [0, 0.05, 0.9, 1.8]) {
        strike.tick(age, 1, false);
        expect(picture(strike).every(Number.isFinite)).toBe(true);
      }
    },
  );
});

describe('soilStrike strength', () => {
  it('hides without force and clamps excess', () => {
    const strike = open(3);
    for (const strength of [0, -0.5]) {
      strike.tick(0.4, strength, false);
      expect(strike.group.visible).toBe(false);
    }
    const full = open(3);
    strike.tick(0.4, 25, false);
    full.tick(0.4, 1, false);
    expect(picture(strike)).toEqual(picture(full));
  });

  it('makes weak hits lower, sparser and dimmer', () => {
    const weak = open(3);
    const strong = open(3);
    let weakTop = 0;
    let strongTop = 0;
    for (const age of timeline(0.05)) {
      weak.tick(age, 0.1, false);
      strong.tick(age, 1, false);
      weakTop = Math.max(weakTop, highest(fieldOf(weak, 'debris')));
      strongTop = Math.max(strongTop, highest(fieldOf(strong, 'debris')));
    }
    expect(weakTop).toBeLessThan(strongTop);

    weak.tick(0.05, 0.1, false);
    strong.tick(0.05, 1, false);
    for (const name of FIELD_NAMES) {
      expect(fieldOf(weak, name).count, name).toBeLessThan(fieldOf(strong, name).count);
      expect(fieldOf(weak, name).count, name).toBeGreaterThan(0);
    }
    expect(fieldOf(weak, 'core').material.emissiveIntensity).toBeLessThan(
      fieldOf(strong, 'core').material.emissiveIntensity,
    );
  });
});

describe('soilStrike reduced motion', () => {
  it('holds one still picture for its whole life without new uploads', () => {
    const strike = open();
    strike.tick(0, 1, true);
    const still = picture(strike);
    const versions = fieldsOf(strike).map((field) => field.instanceMatrix.version);
    for (const age of timeline(0.05)) {
      strike.tick(age, 1, true);
      expect(strike.group.visible).toBe(true);
      expect(picture(strike)).toEqual(still);
    }
    expect(fieldsOf(strike).map((field) => field.instanceMatrix.version)).toEqual(versions);
  });

  it('shows readable dust and no incandescence', () => {
    const strike = open();
    strike.tick(0.05, 1, true);
    expect(fieldOf(strike, 'core').visible).toBe(false);
    for (const field of fieldsOf(strike)) expect(field.material.emissiveIntensity).toBe(0);
    expect(fieldOf(strike, 'ring').material.opacity).toBeGreaterThan(0.4);
    expect(fieldOf(strike, 'stalk').material.opacity).toBeGreaterThan(0.4);
  });

  it('can be switched mid-flight in both directions', () => {
    const strike = open(5);
    const reference = open(5);
    strike.tick(0.3, 1, false);
    strike.tick(0.31, 1, true);
    strike.tick(0.32, 1, false);
    reference.tick(0.32, 1, false);
    expect(picture(strike)).toEqual(picture(reference));
  });
});

describe('soilStrike resources', () => {
  it('stays within its drawing budget', () => {
    const strike = open();
    let draws = 0;
    let triangles = 0;
    strike.group.traverse((node) => {
      if (node === strike.group) return;
      expect(node).toBeInstanceOf(THREE.InstancedMesh);
      draws += 1;
    });
    for (const field of fieldsOf(strike)) {
      const { geometry, count } = field;
      const corners = geometry.index?.count ?? geometry.getAttribute('position').count;
      triangles += (corners / 3) * count;
    }
    expect(draws).toBe(FIELD_NAMES.length);
    expect(draws).toBeLessThanOrEqual(10);
    expect(triangles).toBeLessThan(8000);
  });

  it('uses plain PBR materials that need no texture or second pass', () => {
    for (const { material, castShadow } of fieldsOf(open())) {
      expect(material).toBeInstanceOf(THREE.MeshStandardMaterial);
      expect(material.map).toBeNull();
      expect(material.emissiveMap).toBeNull();
      expect(material.side).toBe(THREE.FrontSide);
      expect(material.blending).toBe(THREE.NormalBlending);
      expect(material.depthWrite).toBe(!material.transparent);
      expect(castShadow).toBe(false);
    }
  });

  it('creates everything once and reuses it', () => {
    const strike = open();
    const inventory = () =>
      fieldsOf(strike).flatMap((field) => [
        field,
        field.geometry,
        field.material,
        field.material.color,
        field.material.emissive,
        field.instanceMatrix,
        field.instanceMatrix.array,
        field.instanceColor,
      ]);
    const before = inventory();
    const programs = fieldsOf(strike).map((field) => field.material.version);
    for (const age of timeline(1 / 60)) strike.tick(age, 0.2 + age / 3, false);
    const after = inventory();
    expect(after).toHaveLength(before.length);
    after.forEach((item, index) => expect(item).toBe(before[index]));
    // An unchanged version means no shader is asked to recompile.
    expect(fieldsOf(strike).map((field) => field.material.version)).toEqual(programs);
    expect(strike.group.children).toHaveLength(FIELD_NAMES.length);
  });

  it('skips the upload when nothing changed', () => {
    const strike = open();
    const { instanceMatrix } = fieldOf(strike, 'ring');
    strike.tick(0.5, 1, false);
    const { version } = instanceMatrix;
    strike.tick(0.5, 1, false);
    expect(instanceMatrix.version).toBe(version);
    strike.tick(0.6, 1, false);
    expect(instanceMatrix.version).toBeGreaterThan(version);
  });
});

describe('soilStrike disposal', () => {
  it('releases each owned resource exactly once', () => {
    const strike = open();
    const fields = fieldsOf(strike);
    const owned = new Set<{ dispose(): unknown }>(
      fields.flatMap((field) => [field, field.geometry, field.material]),
    );
    const spies = [...owned].map((resource) => vi.spyOn(resource, 'dispose'));
    strike.tick(0.5, 1, false);
    strike.dispose();
    strike.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    expect(strike.group.children).toHaveLength(0);
  });

  it('leaves the parent, foreign children and other strikes alone', () => {
    const scene = new THREE.Scene();
    const strike = open(1);
    const neighbour = open(1);
    const marker = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    const foreign = [
      vi.spyOn(marker.geometry, 'dispose'),
      vi.spyOn(marker.material, 'dispose'),
      ...fieldsOf(neighbour).flatMap((field) => [
        vi.spyOn(field.geometry, 'dispose'),
        vi.spyOn(field.material, 'dispose'),
      ]),
    ];
    scene.add(strike.group, neighbour.group);
    strike.group.add(marker);
    strike.dispose();

    for (const spy of foreign) expect(spy).not.toHaveBeenCalled();
    expect(strike.group.parent).toBe(scene);
    expect(marker.parent).toBe(strike.group);
    neighbour.tick(0.5, 1, false);
    expect(neighbour.group.visible).toBe(true);
    marker.geometry.dispose();
    marker.material.dispose();
  });

  it('stays hidden when ticked after disposal', () => {
    const strike = open();
    strike.tick(0.5, 1, false);
    strike.dispose();
    expect(() => strike.tick(0.6, 1, false)).not.toThrow();
    expect(strike.group.visible).toBe(false);
  });

  it('can be disposed without ever being ticked', () => {
    expect(() => soilStrike(9).dispose()).not.toThrow();
  });
});
