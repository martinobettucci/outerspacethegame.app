/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
// impulseBank.test.ts
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { impulseBank } from './impulseBank';

type Bank = ReturnType<typeof impulseBank>;

function instanced(bank: Bank, name: string): T.InstancedMesh {
  const found = bank.root.getObjectByName(name);
  if (!(found instanceof T.InstancedMesh)) throw new Error(`missing mesh: ${name}`);
  return found;
}

function uniform(bank: Bank, name: string): number {
  const material = instanced(bank, 'sheath').material;
  if (!(material instanceof T.ShaderMaterial)) throw new Error('expected ShaderMaterial');
  return Number(material.uniforms[name]?.value);
}

function fires(bank: Bank): { power: number; strike: number; length: number }[] {
  const mesh = instanced(bank, 'sheath');
  const a = mesh.geometry.getAttribute('aFire');
  return Array.from({ length: mesh.count }, (_, i) => ({
    power: a.getX(i),
    strike: a.getY(i),
    length: a.getW(i),
  }));
}

function snapshot(bank: Bank): number[] {
  const mesh = instanced(bank, 'sheath');
  return [
    ...Array.from(instanced(bank, 'gimbal-pods').instanceMatrix.array),
    ...Array.from(instanced(bank, 'collars').instanceMatrix.array),
    ...Array.from(mesh.instanceMatrix.array),
    ...Array.from(mesh.geometry.getAttribute('aFire').array),
    uniform(bank, 'uTime'),
    uniform(bank, 'uHeat'),
  ].map((v) => v + 0); // normalise -0
}

function matrixAt(mesh: T.InstancedMesh, i: number): T.Matrix4 {
  const m = new T.Matrix4();
  mesh.getMatrixAt(i, m);
  return m;
}

describe('impulseBank', () => {
  it('stays inside the draw budget with eight anchored clusters', () => {
    const bank = impulseBank(7);
    let draws = 0;
    bank.root.traverse((o) => {
      if (o instanceof T.Mesh) draws += Array.isArray(o.material) ? o.material.length : 1;
    });
    expect(draws).toBeLessThan(16);

    bank.tick(4, 1, 0.8, false);
    const pods = instanced(bank, 'gimbal-pods');
    expect(pods.count).toBe(8);
    for (let i = 0; i < pods.count; i += 1) {
      const p = new T.Vector3().setFromMatrixPosition(matrixAt(pods, i));
      expect(Math.hypot(p.x, p.z)).toBeCloseTo(2.45, 5);
      expect(p.y).toBeCloseTo(-0.75, 5);
    }
  });

  it('remains finite for hostile inputs', () => {
    const bank = impulseBank(Number.NaN);
    const values = [0, -1, 0.5, 1e308, -1e308, Number.NaN, Infinity, -Infinity];
    for (const t of values) {
      for (const throttle of values) {
        for (const bearing of values) {
          bank.tick(t, throttle, bearing, false);
          expect(snapshot(bank).every(Number.isFinite)).toBe(true);
        }
      }
    }
  });

  it('points jets down and outward with tips no lower than -2', () => {
    const bank = impulseBank(21);
    const sheath = instanced(bank, 'sheath');
    const pods = instanced(bank, 'gimbal-pods');
    for (let b = 0; b < 16; b += 1) {
      bank.tick(5 + b * 0.13, 1, (b / 16) * Math.PI * 2, false);
      for (let i = 0; i < sheath.count; i += 1) {
        const tip = new T.Vector3(0, -1, 0).applyMatrix4(matrixAt(sheath, i));
        expect(tip.y).toBeGreaterThanOrEqual(-2);
        expect(tip.y).toBeLessThan(-0.75);
      }
      for (let i = 0; i < pods.count; i += 1) {
        const m = matrixAt(pods, i);
        const origin = new T.Vector3().setFromMatrixPosition(m);
        const jet = new T.Vector3(0, -1, 0).applyMatrix4(m).sub(origin);
        expect(jet.x * origin.x + jet.z * origin.z).toBeGreaterThan(0);
      }
    }
  });

  it('delivers net reaction along the bearing and favours rear clusters', () => {
    const bank = impulseBank(3);
    const sheath = instanced(bank, 'sheath');
    for (const bearing of [0, Math.PI / 2, 2.2, -1.1]) {
      bank.tick(0, 1, bearing, true);
      const travel = new T.Vector3(Math.cos(bearing), 0, Math.sin(bearing));
      const force = new T.Vector3();
      let rear = 0;
      let fore = 0;
      fires(bank).forEach(({ power }, i) => {
        const m = matrixAt(sheath, i);
        const origin = new T.Vector3().setFromMatrixPosition(m);
        const jet = new T.Vector3(0, -1, 0).applyMatrix4(m).sub(origin).normalize();
        force.addScaledVector(jet, -power);
        if (origin.dot(travel) < -1) rear += power;
        if (origin.dot(travel) > 1) fore += power;
      });
      const along = force.dot(travel);
      const across = Math.abs(force.x * -travel.z + force.z * travel.x);
      expect(along).toBeGreaterThan(0);
      expect(across).toBeLessThan(along * 0.05);
      expect(rear).toBeGreaterThan(fore * 1.5);
    }
  });

  it('starts thrusters independently after a cold tick', () => {
    const bank = impulseBank(11);
    bank.tick(10, 0, 0, false);
    bank.tick(10, 1, 0, false);
    expect(fires(bank).every((f) => f.power === 0)).toBe(true);
    bank.tick(10.45, 1, 0, false);
    expect(fires(bank).some((f) => f.power > 0)).toBe(true);
    expect(fires(bank).some((f) => f.power === 0)).toBe(true);
    bank.tick(13, 1, 0, false);
    expect(fires(bank).every((f) => f.power > 0)).toBe(true);
  });

  it('goes fully dark and motionless at zero throttle', () => {
    const bank = impulseBank(5);
    bank.tick(3, 1, 1, false);
    expect(bank.root.getObjectByName('exhaust')?.visible).toBe(true);

    bank.tick(3.1, 0, 1, false);
    const cold = snapshot(bank);
    for (const [t, bearing, still] of [
      [4, 2, false],
      [99.7, -3, false],
      [0, 0, true],
    ] as const) {
      bank.tick(t, 0, bearing, still);
      expect(snapshot(bank)).toEqual(cold);
      expect(bank.root.getObjectByName('exhaust')?.visible).toBe(false);
      expect(uniform(bank, 'uHeat')).toBe(0);
      expect(fires(bank).every((f) => f.power === 0 && f.strike === 0 && f.length === 0)).toBe(true);
    }
  });

  it('fades continuously toward cold', () => {
    const bank = impulseBank(5);
    const total = (throttle: number): number => {
      bank.tick(0, throttle, 0, true);
      return fires(bank).reduce((sum, f) => sum + f.power, 0);
    };
    const levels = [1, 0.5, 0.2, 0.05, 0.001, 0].map(total);
    levels.slice(1).forEach((level, i) => {
      expect(level).toBeLessThan(levels[i] ?? 0);
    });
    expect(levels[4] ?? 1).toBeLessThan(0.01);
    expect(levels[5]).toBe(0);
  });

  it('holds a deterministic reduced pose regardless of time or history', () => {
    const a = impulseBank(42);
    const b = impulseBank(42);
    a.tick(0, 0.7, 1.3, true);
    const pose = snapshot(a);

    b.tick(8, 0, 0, false);
    b.tick(8.2, 1, -2, false);
    for (const t of [0, 17.3, -400, Number.NaN, Infinity]) {
      b.tick(t, 0.7, 1.3, true);
      expect(snapshot(b)).toEqual(pose);
    }
    expect(uniform(b, 'uTime')).toBe(0);
    expect(fires(b).some((f) => f.power > 0)).toBe(true);
  });

  it('reproduces a seed and varies between seeds', () => {
    const [a, b, c] = [impulseBank(1.25), impulseBank(1.25), impulseBank(1.5)];
    for (const bank of [a, b, c]) bank.tick(6, 0.6, 0.4, false);
    expect(snapshot(a)).toEqual(snapshot(b));
    expect(snapshot(a)).not.toEqual(snapshot(c));
  });
});
