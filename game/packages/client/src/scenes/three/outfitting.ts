/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 | docs/DESIGN_SYSTEM_APP.md §14.136 | docs/MANUAL_PLAN.md §10.119 */
/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DESIGN_SYSTEM_APP.md §14.133 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { ALL_GEAR_KEYS, GEAR } from '@atg/shared';
import { Atelier, coat, paint as p, seedOf, type XYZ } from './atelier';
import type { HullAppearance } from './vessels';

const paired = [-1, 1];
const upgrades = ['engine', 'fuel', 'obs', 'weapon', 'armor'];
const fittings = ALL_GEAR_KEYS.filter((k) => GEAR[k]?.kind === 'accessory');
const radial: XYZ = [Math.PI / 2, 0, 0];

/** Hardpoints stay in a stable longitudinal frame. Fitting or stripping
 * a power pack doesn't move the antenna, alter the gun grade or swap skins.
 * Sample only the naked hull, never a previously attached accessory. */
export function addFittings(root: T.Group, ship: HullAppearance, fine: boolean) {
  const cargo = ship.hullCategory === 'cargo';
  if (ship.hullCategory === 'personal' || ship.hullCategory === 'probe') return;
  const items = ship.accessories ?? [],
    levels = ship.upgrades ?? {};
  if (!items.length && !Object.keys(levels).length) return;
  const a = new Atelier(fine ? 16 : 7, 0.944);
  const ray = new T.Raycaster();
  const hull = root.children.filter((m) => m instanceof T.Mesh && m.userData.skin !== 'lamp');
  root.updateMatrixWorld(true);
  function deck(x: number, z: number) {
    let lateral = z;
    for (let i = 0; i < 5; i++) {
      ray.set(new T.Vector3(x, 2.7, lateral), new T.Vector3(0, -1, 0));
      const hit = ray.intersectObjects(hull, false)[0];
      if (hit) return [x, hit.point.y, lateral] as XYZ;
      lateral *= 0.62;
    }
    return [x, 0.19, lateral] as XYZ;
  }

  if (!cargo)
    for (const key of upgrades) {
      const l = levels[key] ?? 0;
      if (l < 2) continue;
      const c = l === 3 ? p.pearl : p.steel;
      if (key === 'armor') {
        for (const s of paired)
          for (let i = 0; i < l + 1; i++) {
            const [x, y, z] = deck(0.529 + i * 0.256, s * (0.314 - 0.025 * i));
            a.hull(coat.armour(c), [
              [x - 0.134, y - 0.012, 0.079, 0.114, z],
              [x + 0.059, y, 0.075, 0.123, z],
              [x + 0.152, y - 0.02, 0.041, 0.087, z],
            ]);
            if (fine) {
              a.box(p.slate, [x, y + 0.065, z], [0.139, 0.027, 0.014]);
              a.lamp(p.amber, [x + 0.07, y + 0.069, z + s * 0.056], [0.034, 0.009, 0.025]);
            }
          }
      } else if (key === 'engine') {
        for (const s of paired) {
          const [x, y, z] = deck(-1.322, 0.521 * s);
          a.hull(c, [
            [-1.972, y + 0.083, 0.128, 0.145, z],
            [x, y, 0.183, 0.143, z],
            [x + 0.372, y - 0.033, 0.047, 0.085, z],
          ]);
          for (let i = 0; i < l; i++)
            a.hoop(
              i === 1 ? p.amber : p.slate,
              [-1.898 + i * 0.101, y + 0.07, z],
              0.148,
              0.019,
              [0, Math.PI / 2, 0],
              i === 1,
            );
          a.beam(p.blue, [-1.978, y + 0.064, z], [-2.038, y + 0.064, z], 0.108, 0.087, true, 10);
        }
      } else if (key === 'weapon') {
        for (const s of paired) {
          const [x, y, z] = deck(0.162, s * 0.541);
          a.drum(p.slate, [x, y, z], 0.172, 0.163, 0.125, 12);
          a.box(coat.armour(c), [x, y + 0.096, z], [0.292, 0.176, 0.28]);
          for (let j = 0; j < l; j++) {
            const zz = z + 0.071 * (j - (l - 1) * 0.5);
            a.beam(p.steel, [x, y + 0.097, zz], [x + 0.697, y + 0.199, zz], 0.034, 0.026);
            a.beam(p.red, [x + 0.671, y + 0.195, zz], [x + 0.705, y + 0.201, zz], 0.027, 0.023, true);
            if (fine)
              a.beam(p.carbon, [x + 0.11, y + 0.115, zz], [x + 0.373, y + 0.151, zz], 0.041, 0.033);
          }
        }
      } else if (key === 'fuel') {
        for (const s of paired) {
          const [x, y, z] = deck(-0.7, s * 0.332);
          for (let j = 0; j < l - 1; j++) {
            const zz = z + s * j * 0.115;
            a.beam(p.ochre, [x - 0.281, y, zz], [x + 0.28, y, zz], 0.076, 0.071, false, 12);
            for (const d of paired)
              a.hoop(p.slate, [x + d * 0.205, y, zz], 0.075, 0.013, [0, Math.PI / 2, 0]);
          }
        }
      } else {
        const [x, y, z] = deck(-0.188, -0.152);
        a.drum(p.slate, [x, y + 0.079, z], 0.131, 0.224, 0.061, 10);
        a.drum(c, [x, y + 0.203, z], 0.062, 0.121, 0.143 + l * 0.017, 22, [0, 0, -0.8]);
        a.lamp(p.ice, [x + 0.134, y + 0.33, z], [0.031, 0.031, 0.031]);
        if (l === 3) a.hoop(p.brass, [x + 0.049, y + 0.309, z], 0.201, 0.018, [Math.PI / 2, 0, -0.77]);
      }
    }

  for (const key of items) {
    const base = key.replace(/_enhanced$/, '');
    const plus = base !== key;
    const gear = GEAR[key];
    if (!gear) continue;
    const order = Math.max(0, fittings.indexOf(key));
    // Reserve the collar below the bridge on every metamorphic hull.
    if (key === 'metamorphic_hull') {
      for (const s of paired) {
        const [x, y, z] = deck(
          cargo && ship.hullSize === 's' ? -0.864 : 1.021,
          s * (cargo ? 0.252 : 0.369),
        );
        a.box(p.carbon, [x, y - 0.021, z], [0.21, 0.107, 0.166]);
        for (let i = 0; i < 3; i++) {
          a.box(p.brass, [x + 0.057 * (i - 1), y + 0.039, z], [0.041, 0.038, 0.157], [0, 0, -0.25]);
          if (fine) a.lamp(p.plasma, [x + 0.057 * (i - 1), y + 0.06, z], [0.012, 0.011, 0.095]);
        }
      }
      continue;
    }
    const idx = order % 10,
      lane = Math.floor(order / 10);
    const [x, y, z] = deck(
      -1.519 + idx * 0.299,
      (0.5 + Math.floor(lane / 2)) * 0.253 * (lane % 2 ? 1 : -1),
    );
    const accent = plus ? p.brass : gear.slot === 'cargo' ? p.ochre : p.frost;
    const signal = plus ? p.plasma : gear.slot === 'fuel' ? p.amber : p.blue;
    const kit = seedOf(base);
    a.box(p.slate, [x, y - 0.009, z], [0.263, 0.132, 0.204]);
    a.box(accent, [x, y + 0.042, z], [0.242, 0.077, 0.187]);
    if (fine) for (const s of paired) a.lamp(signal, [x, y + 0.057, z + s * 0.095], [0.13, 0.016, 0.019]);
    if (!fine) continue;
    if (base === 'solar_sails') {
      for (const s of paired) {
        const zz = s * 1.418;
        a.beam(p.steel, [x, y, z], [x, y + 0.198, zz], 0.024);
        for (let i = 0; i < 3; i++) {
          a.box(p.frost, [x, y + 0.237, zz + s * (i * 0.164 - 0.017)], [0.517, 0.024, 0.159]);
          a.box(p.cobalt, [x, y + 0.248, zz + s * (i * 0.164 - 0.017)], [0.497, 0.015, 0.142]);
          for (let k = 0; k < 6; k++)
            a.box(
              p.steel,
              [x + 0.078 * (k - 2.5), y + 0.256, zz + s * (i * 0.164 - 0.017)],
              [0.006, 0.002, 0.138],
            );
        }
      }
    } else if (base === 'gyro_stabilizers') {
      a.hoop(p.pearl, [x, y + 0.2, z], 0.13, 0.014, [0.4, 0, 0]);
      a.drum(accent, [x, y + 0.2, z], 0.09, 0.05, 0.09, 16, [0.4, 0, 0]);
      for (const s of paired) a.beam(p.steel, [x + s * 0.12, y + 0.05, z], [x + s * 0.13, y + 0.2, z], 0.018);
    } else if (base === 'probe_cradle') {
      for (const offset of plus ? [-0.105, 0.105] : [0]) {
        a.box(p.steel, [x, y + 0.04, z + offset], [0.46, 0.08, 0.17]);
        for (const side of paired) {
          a.hoop(accent, [x + side * 0.13, y + 0.14, z + offset], 0.078, 0.016, [0, 0, Math.PI / 2]);
        }
      }
    } else if (base === 'beacon_transponder') {
      a.beam(p.steel, [x, y, z], [x, y + 0.34, z], 0.03, 0.02);
      for (const h of plus ? [0.3, 0.38] : [0.34]) a.hoop(p.pearl, [x, y + h, z], 0.07, 0.012, [Math.PI / 2, 0, 0]);
      a.ball(signal, [x, y + 0.34, z], [0.045, 0.045, 0.045], true);
    } else if (gear.slot === 'obs' || base.includes('caller') || base === 'haggler_matrix') {
      a.beam(p.steel, [x, y, z], [x, y + 0.331, z], 0.043, 0.018);
      a.drum(accent, [x, y + 0.32, z], 0.041, 0.087, 0.121, 16, [0, 0, -0.661]);
      a.ball(signal, [x + 0.086, y + 0.424, z], [0.021, 0.021, 0.021], true);
    } else if (/winch|rig|clamps|collector|grapnel|hopper|scoop/.test(base)) {
      a.beam(p.steel, [x - 0.068, y + 0.046, z], [x - 0.094, y + 0.269, z], 0.052, 0.034);
      a.beam(p.ochre, [x - 0.094, y + 0.267, z], [x + 0.117, y + 0.324, z], 0.037, 0.028);
      a.beam(p.carbon, [x - 0.113, y + 0.254, z], [x - 0.113, y + 0.295, z], 0.051);
      for (const s of paired) {
        a.beam(p.steel, [x + 0.112, y + 0.311, z], [x + 0.151, y + 0.183, z + s * 0.089], 0.025, 0.014);
        a.beam(
          accent,
          [x + 0.151, y + 0.183, z + s * 0.089],
          [x + 0.135, y + 0.143, z + s * 0.049],
          0.019,
          0.011,
        );
      }
    } else if (gear.slot === 'engine' || gear.slot === 'fuel') {
      a.beam(p.steel, [x - 0.162, y + 0.106, z], [x + 0.138, y + 0.106, z], 0.106, 0.084, false, 14);
      for (let j = 0; j < 4; j++)
        a.hoop(
          j === 2 ? signal : accent,
          [x + 0.073 * (j - 1.6), y + 0.107, z],
          0.099,
          0.012,
          [0, Math.PI / 2, 0],
          j === 2,
        );
      if (gear.slot === 'engine')
        a.beam(p.blue, [x - 0.186, y + 0.109, z], [x - 0.158, y + 0.109, z], 0.067, 0.071, true, 12);
    } else if (gear.slot === 'armor' || base.includes('netting')) {
      for (let j = 0; j < 4; j++)
        a.box(
          base === 'flare_dampers' ? coat.refractory(j % 2 ? p.steel : p.frost)
            : gear.slot === 'armor' ? coat.armour(j % 2 ? p.steel : accent)
            : j % 2 ? p.steel : accent,
          [x + (j - 1.5) * 0.069, y + 0.106, z],
          [0.057, 0.128, 0.234],
          [0, 0, -0.21],
        );
    } else {
      const n = 1 + (kit % 3);
      for (let j = 0; j < n; j++) {
        const xx = x + 0.235 * ((j + 0.5) / n - 0.5);
        a.drum(kit % 2 ? accent : p.mint, [xx, y + 0.123, z], 0.11 / n, 0.148, 0.096 / n, 12);
        a.drum(p.joint, [xx, y + 0.192, z], 0.109 / n, 0.034, 0.096 / n, 12);
        a.drum(signal, [xx, y + 0.212, z], 0.079 / n, 0.014, 0.078 / n, 12, undefined, true);
      }
      a.hoop(p.steel, [x, y + 0.111, z - 0.09], 0.073, 0.013, radial);
    }
    if (plus) for (const s of paired) a.box(p.brass, [x + s * 0.119, y + 0.101, z], [0.023, 0.21, 0.159]);
  }
  root.add(a.finish('equipment'));
}
