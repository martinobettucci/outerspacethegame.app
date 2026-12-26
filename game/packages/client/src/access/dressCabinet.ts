/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { Mesh, MeshStandardMaterial, type Group, type Material } from 'three';
import { paintSurface } from '../scenes/three/surfaces';

/** Preserve the CRT glass, phosphors and lamps as independent unlit
 * sources while the case catches the lights of the bridge. */
export function dressCabinet(root: Group) {
  const skins: Array<{ part: Mesh; metal: MeshStandardMaterial; base: Material | Material[] }> = [];
  for (const name of ['brass', 'chassis']) {
    const part = root.getObjectByName(name);
    if (!(part instanceof Mesh)) continue;
    const metal = new MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.68 });
    const base = part.material;
    part.material = metal;
    paintSurface(part, 'alloy');
    metal.envMapIntensity = name === 'brass' ? 1.76 : 1.04;
    metal.metalness = name === 'brass' ? 0.68 : 0.38;
    skins.push({ part, metal, base });
  }
  return () => {
    for (const { part, metal, base } of skins.splice(0)) {
      part.material = base;
      delete part.userData.skin;
      metal.dispose();
    }
  };
}
