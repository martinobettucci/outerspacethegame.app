/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { INFANTRY_METRICS, infantryTeam } from './infantryTeam';
import type { InfantryCommand, InfantryTeam } from './infantryTeam';

const { travel, speed, height, soldiers, halfLength, halfWidth } = INFANTRY_METRICS;
const COMMANDS: readonly InfantryCommand[] = ['advance', 'hold', 'assist', 'secured'];
const LEADER = 0;
const TECH = 1;
const ANKLE = 0.009;

function partsOf(team: InfantryTeam): THREE.InstancedMesh[] {
  const found: THREE.InstancedMesh[] = [];
  team.group.traverse((object) => {
    if (object instanceof THREE.InstancedMesh) found.push(object as THREE.InstancedMesh);
  });
  return found;
}

function part(team: InfantryTeam, name: string): THREE.InstancedMesh {
  const mesh = team.group.getObjectByName(`infantry:${name}`);
  if (!(mesh instanceof THREE.InstancedMesh)) throw new Error(`missing part ${name}`);
  return mesh as THREE.InstancedMesh;
}

function worldMatrix(team: InfantryTeam, name: string, instance: number): THREE.Matrix4 {
  const mesh = part(team, name);
  team.group.updateMatrixWorld(true);
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(instance, matrix);
  return matrix.premultiply(mesh.matrixWorld);
}

/** World position of a point given in the local space of one instance. */
function pointOf(team: InfantryTeam, name: string, instance: number, x = 0, y = 0, z = 0): THREE.Vector3 {
  return new THREE.Vector3(x, y, z).applyMatrix4(worldMatrix(team, name, instance));
}

/** side 0 is the left hand, 1 the right hand. */
const handOf = (team: InfantryTeam, soldier: number, side: 0 | 1): THREE.Vector3 =>
  pointOf(team, 'forearm', soldier * 2 + side, 0, -0.031, 0);

function verticalRange(team: InfantryTeam, name: string): { min: number; max: number } {
  const mesh = part(team, name);
  const position = mesh.geometry.getAttribute('position');
  const vertex = new THREE.Vector3();
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < mesh.count; i += 1) {
    const matrix = worldMatrix(team, name, i);
    for (let v = 0; v < position.count; v += 1) {
      vertex.set(position.getX(v), position.getY(v), position.getZ(v)).applyMatrix4(matrix);
      min = Math.min(min, vertex.y);
      max = Math.max(max, vertex.y);
    }
  }
  return { min, max };
}

const snapshot = (team: InfantryTeam): number[][] =>
  partsOf(team).map((mesh) => Array.from(mesh.instanceMatrix.array));

function largestDifference(a: readonly number[][], b: readonly number[][]): number {
  let largest = 0;
  a.forEach((values, m) => {
    values.forEach((value, i) => {
      largest = Math.max(largest, Math.abs(value - (b[m]?.[i] ?? Number.NaN)));
    });
  });
  return largest;
}

const allFinite = (team: InfantryTeam): boolean =>
  snapshot(team).every((values) => values.every((value) => Number.isFinite(value)));

const progressAt = (seconds: number): number => Math.min(1, (seconds * speed) / travel);

/** Runs to `stopAt` seconds, gives `command`, then waits `wait` seconds. */
function runThen(team: InfantryTeam, stopAt: number, command: InfantryCommand, wait: number, rate = 60): void {
  const stopFrame = Math.round(stopAt * rate);
  const lastFrame = Math.round((stopAt + wait) * rate);
  for (let frame = 0; frame <= lastFrame; frame += 1) {
    const order = frame < stopFrame ? 'advance' : command;
    team.tick(frame / rate, progressAt(Math.min(frame, stopFrame) / rate), order, false);
  }
}

describe('infantryTeam resources', () => {
  it('stays below 18 draws, shadow casters included', () => {
    const team = infantryTeam(1);
    const meshes = partsOf(team);
    const casters = meshes.filter((mesh) => mesh.castShadow);
    expect(meshes.length + casters.length).toBeLessThan(18);
    team.group.traverse((object) => {
      expect(object instanceof THREE.Sprite).toBe(false);
      expect(object instanceof THREE.Points).toBe(false);
      expect(object instanceof THREE.Line).toBe(false);
      expect(object instanceof THREE.Light).toBe(false);
    });
    team.dispose();
  });

  it('has six soldiers with limbs, rifles and packs, one scanner and two lamps', () => {
    const team = infantryTeam(1);
    for (const name of ['pelvis', 'torso', 'helmet', 'visor', 'pack', 'rifle']) {
      expect(part(team, name).count).toBe(soldiers);
    }
    for (const name of ['upper-arm', 'forearm', 'thigh', 'shin', 'boot']) {
      expect(part(team, name).count).toBe(soldiers * 2);
    }
    expect(part(team, 'scanner').count).toBe(1);
    expect(part(team, 'lamp').count).toBe(2);
    team.dispose();
  });

  it('uses opaque, untextured PBR materials and matte plate', () => {
    const team = infantryTeam(1);
    for (const mesh of partsOf(team)) {
      const material = mesh.material;
      if (!(material instanceof THREE.MeshStandardMaterial)) throw new Error('expected PBR');
      expect(material.transparent).toBe(false);
      expect(material.map).toBeNull();
    }
    const plate = part(team, 'torso').material as THREE.MeshStandardMaterial;
    expect(plate.roughness).toBeGreaterThan(0.75);
    expect(plate.metalness).toBeLessThan(0.1);
    team.dispose();
  });

  it('builds sound, bounded geometry', () => {
    const team = infantryTeam(1);
    let triangles = 0;
    for (const mesh of partsOf(team)) {
      const position = mesh.geometry.getAttribute('position');
      const normal = mesh.geometry.getAttribute('normal');
      expect(position.count).toBeGreaterThan(0);
      expect(position.count % 3).toBe(0);
      expect(normal.count).toBe(position.count);
      for (let v = 0; v < position.count; v += 1) {
        const length = Math.hypot(normal.getX(v), normal.getY(v), normal.getZ(v));
        if (!(Math.abs(length - 1) < 1e-3)) throw new Error(`${mesh.name}: bad normal at ${v}`);
      }
      triangles += (position.count / 3) * mesh.count;
    }
    expect(triangles).toBeLessThan(40_000);
    team.dispose();
  });

  it('faces outwards: every part encloses a positive volume', () => {
    const team = infantryTeam(1);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (const mesh of partsOf(team)) {
      const position = mesh.geometry.getAttribute('position');
      let volume = 0;
      for (let v = 0; v < position.count; v += 3) {
        a.fromBufferAttribute(position, v);
        b.fromBufferAttribute(position, v + 1);
        c.fromBufferAttribute(position, v + 2);
        volume += a.dot(b.cross(c)) / 6;
      }
      expect(volume, mesh.name).toBeGreaterThan(0);
    }
    team.dispose();
  });

  it('allocates its buffers once', () => {
    const team = infantryTeam(3);
    const describeParts = () =>
      partsOf(team).map((mesh) => [mesh, mesh.geometry, mesh.material, mesh.instanceMatrix.array] as const);
    const before = describeParts();
    COMMANDS.forEach((command, i) => runThen(team, 0.5 + i, command, 1));
    const after = describeParts();
    expect(after).toHaveLength(before.length);
    after.forEach((entry, i) => {
      entry.forEach((resource, j) => {
        expect(resource === before[i]?.[j]).toBe(true);
      });
    });
    team.dispose();
  });

  it('keeps every instance inside the bounds used for culling', () => {
    const team = infantryTeam(5);
    const corner = new THREE.Vector3();
    for (const command of COMMANDS) {
      team.tick(0, 0.4, command, true);
      for (const mesh of partsOf(team)) {
        const bounds = mesh.boundingSphere;
        const shape = mesh.geometry.boundingSphere;
        if (!bounds || !shape) throw new Error('missing bounds');
        const matrix = new THREE.Matrix4();
        for (let i = 0; i < mesh.count; i += 1) {
          mesh.getMatrixAt(i, matrix);
          corner.copy(shape.center).applyMatrix4(matrix);
          const radius = shape.radius * matrix.getMaxScaleOnAxis();
          expect(corner.distanceTo(bounds.center) + radius).toBeLessThan(bounds.radius);
        }
      }
    }
    team.dispose();
  });
});

describe('infantryTeam determinism', () => {
  it('repeats exactly for a seed and differs between seeds', () => {
    const teams = [infantryTeam(42), infantryTeam(42), infantryTeam(43)] as const;
    for (const team of teams) runThen(team, 1.5, 'hold', 0.4);
    expect(largestDifference(snapshot(teams[0]), snapshot(teams[1]))).toBe(0);
    expect(largestDifference(snapshot(teams[0]), snapshot(teams[2]))).toBeGreaterThan(1e-3);
    for (const team of teams) team.dispose();
  });

  it('gives the same pose at 12, 60 and 240 frames per second', () => {
    for (const [stopAt, command, wait] of [
      [2, 'advance', 0],
      [3, 'hold', 0.5],
      [3, 'assist', 1.25],
      [3, 'secured', 4],
    ] as const) {
      const poses = [12, 60, 240].map((rate) => {
        const team = infantryTeam(9);
        runThen(team, stopAt, command, wait, rate);
        const pose = snapshot(team);
        team.dispose();
        return pose;
      });
      const [slow, normal, fast] = poses;
      if (!slow || !normal || !fast) throw new Error('missing pose');
      expect(largestDifference(slow, fast)).toBeLessThan(1e-5);
      expect(largestDifference(normal, fast)).toBeLessThan(1e-5);
    }
  });
});

describe('infantryTeam travel', () => {
  it('moves the formation centre from 0 to 3.2 without touching the group', () => {
    const team = infantryTeam(7);
    team.group.position.set(5, 6, 7);
    const formation = team.group.getObjectByName('infantry:formation');
    for (const progress of [0, 0.25, 0.5, 1]) {
      team.tick(progress * 7, progress, 'advance', false);
      expect(formation?.position.x).toBeCloseTo(progress * travel, 6);
    }
    expect(team.group.position.toArray()).toEqual([5, 6, 7]);
    team.dispose();
  });

  it('keeps the file staggered and inside its footprint', () => {
    for (const seed of [0, 1, 77, 9001]) {
      const team = infantryTeam(seed);
      for (let i = 0; i <= 40; i += 1) {
        const progress = i / 40;
        team.tick((progress * travel) / speed, progress, 'advance', false);
        const lanes = new Set<number>();
        for (let s = 0; s < soldiers; s += 1) {
          const hips = pointOf(team, 'pelvis', s);
          expect(Math.abs(hips.x - progress * travel)).toBeLessThan(halfLength);
          expect(Math.abs(hips.z)).toBeLessThan(halfWidth);
          lanes.add(Math.sign(hips.z));
        }
        expect(lanes.size).toBe(2);
      }
      team.dispose();
    }
  });

  it('stands 0.185 tall on the ground at the start', () => {
    const team = infantryTeam(7);
    team.tick(0, 0, 'advance', true);
    expect(Math.abs(verticalRange(team, 'helmet').max - height)).toBeLessThan(0.0015);
    expect(Math.abs(verticalRange(team, 'boot').min)).toBeLessThan(1e-5);
    team.dispose();
  });
});

describe('infantryTeam gait', () => {
  it('never slides a planted boot, and alternates both feet with a flight phase', () => {
    const team = infantryTeam(11);
    const spacing = 0.002;
    const previous = new Map<number, THREE.Vector3>();
    const leading = new Array<number>(soldiers).fill(0);
    const exchanges = new Array<number>(soldiers).fill(0);
    let compared = 0;
    let planted = 0;
    let samples = 0;
    let highest = 0;

    for (let distance = 0; distance < 2.9; distance += spacing) {
      team.tick(distance / speed, distance / travel, 'advance', false);
      if (distance < 0.3) continue;
      for (let s = 0; s < soldiers; s += 1) {
        const feet = [pointOf(team, 'boot', s * 2), pointOf(team, 'boot', s * 2 + 1)] as const;
        let flat = 0;
        feet.forEach((ankle, side) => {
          const key = s * 2 + side;
          const before = previous.get(key);
          const grounded = Math.abs(ankle.y - ANKLE) < 1e-6;
          if (grounded) flat += 1;
          if (grounded && before && Math.abs(before.y - ANKLE) < 1e-6) {
            compared += 1;
            expect(Math.abs(ankle.x - before.x)).toBeLessThan(1e-5);
            expect(Math.abs(ankle.z - before.z)).toBeLessThan(1e-5);
          }
          highest = Math.max(highest, ankle.y);
          previous.set(key, ankle);
        });
        expect(flat).toBeLessThan(2);
        samples += 1;
        planted += flat;
        const lead = Math.sign(feet[0].x - feet[1].x);
        if (lead !== 0 && lead !== leading[s]) {
          exchanges[s] = (exchanges[s] ?? 0) + 1;
          leading[s] = lead;
        }
      }
    }

    expect(compared).toBeGreaterThan(500);
    expect(planted / samples).toBeGreaterThan(0.1);
    expect(planted / samples).toBeLessThan(0.4);
    expect(highest).toBeGreaterThan(0.035);
    for (const count of exchanges) expect(count).toBeGreaterThan(12);
    team.dispose();
  });

  it('never sinks a boot in the ground, in motion or between commands', () => {
    const team = infantryTeam(13);
    let seconds = 0;
    let distance = 0;
    for (const command of ['advance', 'hold', 'advance', 'assist', 'advance', 'secured'] as const) {
      for (let frame = 0; frame < 45; frame += 1) {
        seconds += 1 / 30;
        if (command === 'advance') distance += speed / 30;
        team.tick(seconds, distance / travel, command, false);
        expect(verticalRange(team, 'boot').min).toBeGreaterThan(-1e-5);
      }
    }
    team.dispose();
  });

  it('keeps shins attached to boots', () => {
    const team = infantryTeam(17);
    for (let frame = 0; frame <= 420; frame += 1) {
      const seconds = frame / 60;
      team.tick(seconds, progressAt(seconds), 'advance', false);
      for (let leg = 0; leg < soldiers * 2; leg += 1) {
        const ankle = pointOf(team, 'shin', leg, 0, -0.0425, 0);
        expect(ankle.distanceTo(pointOf(team, 'boot', leg))).toBeLessThan(1e-4);
      }
    }
    team.dispose();
  });

  it('puts both boots down when progress stops anywhere in a stride', () => {
    for (const stopAt of [1, 1.1, 1.2, 1.3, 1.4]) {
      const team = infantryTeam(19);
      runThen(team, stopAt, 'advance', 1.5);
      for (let boot = 0; boot < soldiers * 2; boot += 1) {
        expect(Math.abs(pointOf(team, 'boot', boot).y - ANKLE)).toBeLessThan(1e-5);
      }
      team.dispose();
    }
  });

  it('moves continuously through starts, stops and interrupted orders', () => {
    // Per 1/60 s frame the body travels 0.0077. A swinging boot goes about
    // twice as fast, and more while it catches up from a kneel; a snap between
    // two poses would show up as a larger step than these.
    const largestPelvisStep = 0.02;
    const largestBootStep = 0.04;
    const team = infantryTeam(23);
    const orders: readonly (readonly [InfantryCommand, number])[] = [
      ['advance', 80],
      ['hold', 20],
      ['assist', 25],
      ['advance', 50],
      ['secured', 90],
      ['hold', 90],
    ];
    let seconds = 0;
    let distance = 0;
    let before: THREE.Vector3[] = [];
    for (const [command, frames] of orders) {
      for (let frame = 0; frame < frames; frame += 1) {
        seconds += 1 / 60;
        if (command === 'advance') distance += speed / 60;
        team.tick(seconds, distance / travel, command, false);
        const points: THREE.Vector3[] = [];
        for (let i = 0; i < soldiers; i += 1) points.push(pointOf(team, 'pelvis', i));
        for (let i = 0; i < soldiers * 2; i += 1) points.push(pointOf(team, 'boot', i));
        for (let i = 0; i < before.length; i += 1) {
          const step = points[i]?.distanceTo(before[i] ?? new THREE.Vector3(Infinity, 0, 0));
          expect(step).toBeLessThan(i < soldiers ? largestPelvisStep : largestBootStep);
        }
        before = points;
      }
    }
    team.dispose();
  });
});

describe('infantryTeam commands', () => {
  it('runs, kneels in cover, then stands down', () => {
    const team = infantryTeam(29);
    let seconds = 0;
    const wait = (duration: number, progress: number, command: InfantryCommand): void => {
      const end = seconds + duration;
      while (seconds < end) {
        seconds += 1 / 60;
        team.tick(seconds, progress, command, false);
      }
    };

    team.tick(0, 0, 'advance', false);
    wait(1, 0, 'advance');
    for (let s = 0; s < soldiers; s += 1) expect(pointOf(team, 'pelvis', s).y).toBeGreaterThan(0.09);

    wait(2.5, 0, 'hold');
    for (let s = 0; s < soldiers; s += 1) {
      expect(Math.abs(pointOf(team, 'pelvis', s).y - 0.053)).toBeLessThan(0.002);
      // The right knee is down, the left one is up.
      expect(pointOf(team, 'shin', s * 2 + 1).y).toBeLessThan(0.012);
      expect(pointOf(team, 'shin', s * 2).y).toBeGreaterThan(0.035);
    }
    for (const mesh of partsOf(team)) {
      expect(verticalRange(team, mesh.name.replace('infantry:', '')).min).toBeGreaterThan(-5e-4);
    }

    wait(2.5, 0, 'secured');
    for (let s = 0; s < soldiers; s += 1) {
      expect(pointOf(team, 'pelvis', s).y).toBeGreaterThan(0.09);
      const muzzle = pointOf(team, 'rifle', s, 0.056, 0, 0);
      expect(muzzle.y).toBeLessThan(pointOf(team, 'rifle', s).y - 0.02);
    }
    team.dispose();
  });

  it('covers all round on hold, with level rifles', () => {
    const team = infantryTeam(31);
    team.tick(0, 0.5, 'hold', true);
    const headings: number[] = [];
    for (let s = 1; s < soldiers; s += 1) {
      const grip = pointOf(team, 'rifle', s);
      const muzzle = pointOf(team, 'rifle', s, 0.056, 0, 0);
      expect(Math.abs(muzzle.y - grip.y)).toBeLessThan(0.004);
      headings.push(Math.atan2(muzzle.z - grip.z, muzzle.x - grip.x));
    }
    expect(headings.some((angle) => Math.abs(angle) < 0.5)).toBe(true);
    expect(headings.some((angle) => angle < -0.8 && angle > -1.6)).toBe(true);
    expect(headings.some((angle) => angle > 0.8 && angle < 1.6)).toBe(true);
    expect(headings.some((angle) => Math.abs(angle) > 2.4)).toBe(true);
    team.dispose();
  });

  it('raises the leader fist on hold, then returns the hand to the rifle', () => {
    const team = infantryTeam(37);
    team.tick(0, 0.5, 'advance', true);
    team.tick(0.1, 0.5, 'hold', false);
    team.tick(1.6, 0.5, 'hold', false);
    expect(handOf(team, LEADER, 0).y).toBeGreaterThan(pointOf(team, 'helmet', LEADER).y + 0.02);
    team.tick(6, 0.5, 'hold', false);
    const handguard = pointOf(team, 'rifle', LEADER, 0.022, -0.003, 0);
    expect(handOf(team, LEADER, 0).distanceTo(handguard)).toBeLessThan(1e-4);
    team.dispose();
  });

  it('waves the team forward at the start of an advance', () => {
    const team = infantryTeam(37);
    let peak = -Infinity;
    for (let frame = 0; frame <= 240; frame += 1) {
      team.tick(frame / 60, progressAt(frame / 60), 'advance', false);
      const shoulder = pointOf(team, 'upper-arm', LEADER * 2).y;
      peak = Math.max(peak, handOf(team, LEADER, 0).y - shoulder);
    }
    expect(peak).toBeGreaterThan(0.02);
    expect(handOf(team, LEADER, 0).y).toBeLessThan(pointOf(team, 'upper-arm', LEADER * 2).y);
    team.dispose();
  });

  it('points ahead and puts the scanner in the tech hand on assist only', () => {
    const team = infantryTeam(41);
    team.tick(0, 0.5, 'assist', true);
    const reach = handOf(team, LEADER, 0).x - pointOf(team, 'upper-arm', LEADER * 2).x;
    expect(reach).toBeGreaterThan(0.045);
    expect(pointOf(team, 'scanner', 0).distanceTo(handOf(team, TECH, 0))).toBeLessThan(1e-4);
    expect(pointOf(team, 'pelvis', TECH).y).toBeLessThan(0.06);
    expect(pointOf(team, 'pelvis', LEADER).y).toBeGreaterThan(0.085);

    team.tick(0, 0.5, 'secured', true);
    expect(pointOf(team, 'scanner', 0).distanceTo(handOf(team, TECH, 0))).toBeGreaterThan(0.02);
    team.dispose();
  });

  it('keeps hands on rifles and rifles close to the chest', () => {
    const team = infantryTeam(43);
    for (const command of COMMANDS) {
      team.tick(0, 0.5, command, true);
      for (let s = 0; s < soldiers; s += 1) {
        const grip = pointOf(team, 'rifle', s, -0.001, -0.006, 0);
        expect(handOf(team, s, 1).distanceTo(grip)).toBeLessThan(1e-4);
        expect(grip.distanceTo(pointOf(team, 'torso', s, 0, 0.025, 0))).toBeLessThan(0.045);
        if (s === LEADER || s === TECH) continue;
        const handguard = pointOf(team, 'rifle', s, 0.022, -0.003, 0);
        expect(handOf(team, s, 0).distanceTo(handguard)).toBeLessThan(1e-4);
      }
    }
    team.dispose();
  });

  it('keeps running while progress changes, whatever the command', () => {
    const team = infantryTeam(47);
    for (let frame = 0; frame <= 120; frame += 1) {
      team.tick(frame / 60, progressAt(frame / 60), 'hold', false);
    }
    for (let s = 0; s < soldiers; s += 1) expect(pointOf(team, 'pelvis', s).y).toBeGreaterThan(0.075);
    team.dispose();
  });
});

describe('infantryTeam reduced motion', () => {
  it('is still over time and uploads nothing while inputs are unchanged', () => {
    const team = infantryTeam(53);
    for (const command of COMMANDS) {
      team.tick(0, 0.4, command, true);
      const pose = snapshot(team);
      const versions = partsOf(team).map((mesh) => mesh.instanceMatrix.version);
      for (const seconds of [0.016, 1, 7.3, 500]) team.tick(seconds, 0.4, command, true);
      expect(largestDifference(pose, snapshot(team))).toBe(0);
      expect(partsOf(team).map((mesh) => mesh.instanceMatrix.version)).toEqual(versions);
    }
    team.dispose();
  });

  it('follows progress with planted boots and an unchanged pose', () => {
    const team = infantryTeam(59);
    const relativeBoot = (): THREE.Vector3 => pointOf(team, 'boot', 4).sub(pointOf(team, 'pelvis', 2));
    team.tick(0, 0.2, 'advance', true);
    const first = relativeBoot();
    const startX = pointOf(team, 'pelvis', 2).x;
    team.tick(1, 0.23, 'advance', true);
    expect(relativeBoot().distanceTo(first)).toBeLessThan(1e-5);
    expect(pointOf(team, 'pelvis', 2).x).toBeGreaterThan(startX + 0.08);
    expect(Math.abs(pointOf(team, 'boot', 4).y - ANKLE)).toBeLessThan(1e-6);
    team.dispose();
  });

  it('gives each command its own still pose', () => {
    const team = infantryTeam(61);
    const poses = COMMANDS.map((command) => {
      team.tick(0, 0.5, command, true);
      return snapshot(team);
    });
    poses.forEach((pose, i) => {
      for (const other of poses.slice(i + 1)) expect(largestDifference(pose, other)).toBeGreaterThan(0.01);
    });
    team.dispose();
  });

  it('resumes animation from the still pose', () => {
    const team = infantryTeam(67);
    team.tick(0, 0.5, 'hold', true);
    const hips = pointOf(team, 'pelvis', 3);
    team.tick(1, 0.5, 'hold', false);
    expect(pointOf(team, 'pelvis', 3).distanceTo(hips)).toBeLessThan(0.002);
    const pose = snapshot(team);
    team.tick(2, 0.5, 'hold', false);
    expect(largestDifference(pose, snapshot(team))).toBeGreaterThan(1e-5);
    team.dispose();
  });
});

describe('infantryTeam safety', () => {
  it('has a valid pose before the first tick', () => {
    const team = infantryTeam(71);
    expect(allFinite(team)).toBe(true);
    expect(pointOf(team, 'pelvis', 0).y).toBeGreaterThan(0.09);
    team.dispose();
  });

  it('accepts any seed', () => {
    for (const seed of [Number.NaN, Infinity, -Infinity, -5, 0.25, Number.MAX_VALUE, Number.MAX_SAFE_INTEGER]) {
      const team = infantryTeam(seed);
      team.tick(0, 0.5, 'advance', false);
      expect(allFinite(team)).toBe(true);
      team.dispose();
    }
  });

  it('keeps the last valid inputs when given invalid ones', () => {
    const team = infantryTeam(73);
    team.tick(1, 0.5, 'hold', true);
    const pose = snapshot(team);
    for (const bad of [Number.NaN, Infinity, -Infinity]) {
      team.tick(bad, bad, 'toString' as unknown as InfantryCommand, true);
      expect(largestDifference(pose, snapshot(team))).toBe(0);
    }
    team.tick(Number.NaN, Number.NaN, undefined as unknown as InfantryCommand, false);
    expect(allFinite(team)).toBe(true);
    expect(team.group.getObjectByName('infantry:formation')?.position.x).toBeCloseTo(travel / 2, 6);
    team.dispose();
  });

  it('clamps progress to the path', () => {
    const team = infantryTeam(79);
    const formation = team.group.getObjectByName('infantry:formation');
    team.tick(0, -4, 'advance', false);
    expect(formation?.position.x).toBe(0);
    team.tick(1, 12, 'advance', false);
    expect(formation?.position.x).toBeCloseTo(travel, 6);
    team.dispose();
  });

  it('survives clock rewinds, huge gaps and progress jumps', () => {
    const team = infantryTeam(83);
    const inputs: readonly (readonly [number, number, InfantryCommand])[] = [
      [100, 0.1, 'advance'],
      [2, 0.9, 'hold'],
      [1e12, 0.05, 'assist'],
      [1e12 + 1, 0.05, 'assist'],
      [-50, 1, 'secured'],
      [-49, 0, 'advance'],
    ];
    for (const [seconds, progress, command] of inputs) {
      team.tick(seconds, progress, command, false);
      expect(allFinite(team)).toBe(true);
      expect(verticalRange(team, 'boot').min).toBeGreaterThan(-1e-5);
    }
    team.dispose();
  });
});

describe('infantryTeam disposal', () => {
  it('releases each owned resource once, however often it is called', () => {
    const team = infantryTeam(89);
    const resources = new Set<{ dispose(): void }>();
    for (const mesh of partsOf(team)) {
      resources.add(mesh);
      resources.add(mesh.geometry);
      resources.add(mesh.material as THREE.Material);
    }
    const spies = Array.from(resources, (resource) => vi.spyOn(resource, 'dispose'));
    team.dispose();
    team.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  });

  it('leaves host objects and the parent alone', () => {
    const team = infantryTeam(97);
    const parent = new THREE.Group();
    const guest = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    const geometryDisposed = vi.fn();
    const materialDisposed = vi.fn();
    guest.geometry.addEventListener('dispose', geometryDisposed);
    guest.material.addEventListener('dispose', materialDisposed);
    parent.add(team.group);
    team.group.add(guest);

    team.dispose();

    expect(team.group.parent === parent).toBe(true);
    expect(team.group.children).toHaveLength(1);
    expect(team.group.children[0] === guest).toBe(true);
    expect(geometryDisposed).not.toHaveBeenCalled();
    expect(materialDisposed).not.toHaveBeenCalled();
    guest.geometry.dispose();
    guest.material.dispose();
  });

  it('ignores ticks after disposal', () => {
    const team = infantryTeam(101);
    const meshes = partsOf(team);
    team.tick(0, 0.2, 'advance', false);
    team.dispose();
    const versions = meshes.map((mesh) => mesh.instanceMatrix.version);
    expect(() => team.tick(1, 0.8, 'hold', false)).not.toThrow();
    expect(meshes.map((mesh) => mesh.instanceMatrix.version)).toEqual(versions);
  });
});
