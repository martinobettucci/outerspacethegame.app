/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Finish = 'case' | 'iron' | 'copper' | 'hazard' | 'panel' | 'strap' | 'ceramic';

/** Recovered engine parts on a reinforced salvage pallet. No atomised dust or free
 * floating metal. The counterweight and both guides carry the moving probe.
 * Metres in the exhibit frame, +Y up, the open loading side faces +Z. */
export function recoveryPallet() {
  const group = new T.Group();
  group.name = 'recovery-pallet';
  const probe = new T.Group();
  group.add(probe);
  const frames = new Map<T.Group, Map<Finish, T.BufferGeometry[]>>();
  const colors: Record<Finish, number> = {
    case: 0x536374,
    iron: 0x353942,
    copper: 0xb06540,
    hazard: 0xefa338,
    panel: 0x3c5965,
    strap: 0x697683,
    ceramic: 0xbbb5a0,
  };
  const owned: T.Mesh[] = [];
  const materials = new Map<Finish, T.MeshStandardMaterial>();
  function weld(
    key: Finish,
    part: T.BufferGeometry,
    at: [number, number, number],
    angles: [number, number, number],
    parent: T.Group = group,
  ) {
    const batches = frames.get(parent) ?? new Map<Finish, T.BufferGeometry[]>();
    frames.set(parent, batches);
    const stock = batches.get(key) ?? [];
    batches.set(key, stock);
    const solid = part.index ? part.toNonIndexed() : part;
    if (solid !== part) part.dispose();
    solid.applyMatrix4(
      new T.Matrix4().makeRotationFromEuler(new T.Euler(...angles, 'YXZ')).setPosition(...at),
    );
    stock.push(solid);
  }
  function block(
    key: Finish,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    a = 0,
    b = 0,
    c = 0,
    parent = group,
  ) {
    weld(key, new T.BoxGeometry(w, h, d), [x, y, z], [a, b, c], parent);
  }
  const tau = Math.PI * 2;
  for (const z of [-0.29, 0.29]) block('iron', 0, 0.042, z, 1.08, 0.084, 0.11);
  block('case', 0, 0.108, 0, 1.08, 0.061, 0.86);
  for (const x of [-0.49, 0.49]) {
    block('iron', x, 0.171, 0, 0.07, 0.07, 0.848);
    for (const z of [-0.38, 0.38]) {
      block('case', x, 0.31, z, 0.077, 0.45, 0.077);
      block('hazard', x, 0.518, z, 0.086, 0.057, 0.086);
      block('strap', x, 0.25, z, 0.098, 0.039, 0.098);
      block('strap', x, 0.455, z, 0.098, 0.039, 0.098);
    }
    block('strap', x, 0.424, 0, 0.04, 0.034, 0.74);
  }
  // Fragment of a ruptured return manifold, six intact strengthening ribs
  // next to a jagged gap, an inner copper stator and ceramic liner.
  for (const [z, r, key] of [
    [0.125, 0.235, 'iron'],
    [0.289, 0.224, 'case'],
    [0.319, 0.192, 'strap'],
    [0.33, 0.146, 'copper'],
    [0.29, 0.098, 'ceramic'],
  ] as const)
    weld(key, new T.TorusGeometry(r, 0.024, 7, 30, tau * 0.833), [-0.147, 0.412, z], [0, 0, 1.55]);
  for (let i = 0; i < 11; i++) {
    const a = 1.55 + (tau * 0.8 * i) / 10,
      cs = Math.cos(a),
      sn = Math.sin(a);
    block(
      i % 3 ? 'case' : 'copper',
      -0.147 + 0.21 * cs,
      0.412 + 0.21 * sn,
      0.202,
      0.048,
      0.045,
      0.18,
      0,
      0,
      a,
    );
    block('copper', -0.147 + 0.136 * cs, 0.412 + 0.136 * sn, 0.248, 0.041, 0.018, 0.112, 0, 0, a - 0.48);
  }
  for (const side of [-1, 1]) {
    block('iron', -0.147 + side * 0.155, 0.19, 0.207, 0.064, 0.11, 0.214, 0, 0, -side * 0.58);
  }
  block('case', -0.09, 0.347, -0.186, 0.745, 0.123, 0.34, -0.88, 0.159, 0.05);
  for (let i = 0; i < 7; i++) {
    block(
      i === 4 ? 'ceramic' : 'panel',
      -0.41 + i * 0.106,
      0.473,
      -0.219,
      0.096,
      0.313,
      0.034,
      0.57,
      0.17,
      i === 4 ? 0.27 : -0.17,
    );
  }
  // Hardened copper recuperator with brazed looped cooling fins.
  block('panel', 0.272, 0.29, 0.04, 0.22, 0.29, 0.52);
  for (let i = 0; i < 8; i++) {
    weld(
      'copper',
      new T.TorusGeometry(0.098, 0.009, 5, 16, tau * 0.72),
      [0.272, 0.391, -0.075 + 0.044 * i],
      [0, 0, -0.8],
    );
  }
  block('iron', 0.272, 0.287, 0.32, 0.217, 0.254, 0.026);
  for (let j = 0; j < 5; j++)
    block(j === 1 ? 'hazard' : 'strap', 0.274, 0.222 + 0.034 * j, 0.343, 0.18, 0.013, 0.028, 0.44);
  for (let i = 0; i < 9; i++)
    block(i % 2 ? 'iron' : 'hazard', -0.447 + 0.111 * i, 0.106, 0.436, 0.075, 0.05, 0.01, 0, 0, -0.34);
  // Captive rail and little assay head. Left-to-right travel is absolute
  // so pausing or scrubbing the specimen cannot accumulate drift.
  for (const x of [-0.479, 0.479]) {
    block('case', x, 0.623, -0.294, 0.047, 0.605, 0.057);
    block('hazard', x, 0.878, -0.294, 0.071, 0.103, 0.08);
    block('iron', x, 0.649, -0.355, 0.044, 0.535, 0.059);
  }
  block('strap', 0, 0.888, -0.333, 0.958, 0.041, 0.046);
  block('iron', 0, 0.852, -0.267, 0.958, 0.061, 0.082);
  for (let i = 0; i < 16; i++)
    block(i % 4 ? 'strap' : 'ceramic', -0.417 + i * 0.055, 0.864, -0.222, 0.009, 0.023, 0.009);
  block('case', 0, 0.889, -0.279, 0.152, 0.117, 0.204, 0, 0, 0, probe);
  block('hazard', 0, 0.89, -0.083, 0.076, 0.065, 0.37, 0, 0, 0, probe);
  block('iron', 0, 0.837, 0.109, 0.106, 0.134, 0.127, 0, 0, 0, probe);
  weld('strap', new T.CylinderGeometry(0.049, 0.031, 0.083, 12), [0, 0.756, 0.109], [0, 0, 0], probe);
  for (const [parent, batches] of frames) {
    for (const [key, parts] of batches) {
      const combined = mergeGeometries(parts, false);
      for (const part of parts) part.dispose();
      if (!combined) throw Error('Incompatible machining attributes');
      const material =
        materials.get(key) ??
        new T.MeshStandardMaterial({
          color: colors[key],
          metalness: key === 'ceramic' ? 0.22 : 0.61,
          roughness: key === 'copper' ? 0.32 : 0.54,
        });
      materials.set(key, material);
      const mesh = new T.Mesh(combined, material);
      parent.add(mesh);
      owned.push(mesh);
    }
  }
  frames.clear();
  const indicator = new T.Mesh(
    new T.BoxGeometry(0.061, 0.019, 0.016),
    new T.MeshStandardMaterial({ color: 0x15312f, emissive: 0x36ddbe }),
  );
  indicator.position.set(0, 0.847, 0.175);
  probe.add(indicator);
  owned.push(indicator);
  let live = true;
  const finite = (x: number) => (Number.isFinite(x) ? x : 0);
  function tick(seconds: number, _fill: number, activity: number, reduced: boolean) {
    if (!live) return;
    const power = T.MathUtils.clamp(finite(activity), 0, 1);
    const phase = reduced ? 0 : finite(seconds) * 0.91;
    probe.position.x = 0.32 * power * Math.sin(phase);
    indicator.material.emissiveIntensity = 0.08 + power * (0.64 + 0.24 * Math.cos(phase * 2));
  }
  return {
    group,
    tick,
    dispose() {
      if (!live) return;
      live = false;
      for (const mesh of owned) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
      for (const material of materials.values()) material.dispose();
      indicator.material.dispose();
      probe.removeFromParent();
      owned.length = 0;
      materials.clear();
    },
  };
}
