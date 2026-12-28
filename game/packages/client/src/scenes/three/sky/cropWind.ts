/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import * as T from 'three';
import { machineSweeps } from '../architecture/motionPlan';
import { partsOf } from '../jointSkin';
import { GUST_RATE, windPulse } from './wind';

/** Bake lift above the planted pivot once, from the registered rest corners.
 * Neither bearing transforms nor the buffers updated by a drive are changed. */
export function plantWeights(mesh: T.Mesh) {
  const geo = mesh.geometry;
  if (geo.hasAttribute('cropFlex')) return true;
  if (!mesh.parent?.userData.poweredPlant) return false;
  const turns = machineSweeps(mesh.parent);
  if (!turns) return false;
  let flex: Float32Array | undefined;
  for (const part of partsOf(mesh)) {
    if (part.geometry !== geo || !part.rest || !/^food_[12]\/crop\//.test(part.name)) continue;
    const sweep = turns.get(part.name);
    if (sweep?.kind !== 'turn') continue;
    flex ??= new Float32Array(geo.getAttribute('position').count);
    const [, root] = sweep.pivot;
    const stiffness = (part.name.startsWith('food_1/') ? .016 : .011) * (root < .25 ? .32 : 1);
    for (let i = 0; i < part.count; i++) {
      const t = Math.max(0, Math.min(1, (part.rest[3 * i + 1]! - root) / .084));
      flex[part.first + i] = stiffness * t * t;
    }
  }
  if (flex) geo.setAttribute('cropFlex', new T.BufferAttribute(flex, 1));
  return !!flex;
}

export function bendCrop(vertex: string) {
  return `attribute float cropFlex;
    uniform vec3 skyWind;
    uniform float skyTime;
    ${windPulse}
    ` + vertex.replace('#include <begin_vertex>', `#include <begin_vertex>
    if(cropFlex>0. && skyWind.z>0.) {
      vec2 at=(skyFrame*modelMatrix*vec4(position,1.)).xz;
      float breeze=windPulse(at, skyWind.xy, skyTime*${GUST_RATE});
      float lean=cropFlex*skyWind.z*(.5+.65*breeze);
      vec3 local=vec3(skyWind.x,0.,skyWind.y)*mat3(modelMatrix);
      transformed += normalize(local)*lean;
      transformed.y -= lean*lean*6.;
    }`);
}
