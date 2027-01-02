/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import { Vector4 } from 'three';
import type { SkyLook } from './skyLook';

/** Two long crossing waves under the short ripples. Use plot units on every
 * camera. The hulls read these same phases at their waterline. */
export function seaSurface(origin?: { x: number; z: number }) {
  const swell = new Vector4(1, 0, 0, 0);
  return {
    swell,
    inPort: 0,
    set(look: SkyLook) {
      this.inPort = look.inPort;
      // Even at full strength keep a trough within the .1 sounding margin.
      swell.set(Math.cos(look.heading), Math.sin(look.heading), .003 + .076 * look.gale ** 2, swell.w);
    },
    time(seconds: number) {
      swell.w = (seconds % 200) * Math.PI / 100;
    },
    height(x: number, z: number) {
      x += origin?.x ?? 0;
      z += origin?.z ?? 0;
      const along = x * swell.x + z * swell.y, across = z * swell.x - x * swell.y;
      return swell.z * (.71 * Math.sin(2.8 * along - 41 * swell.w)
        + .29 * Math.sin(4.5 * along + 1.8 * across - 56 * swell.w));
    },
  };
}

export type SeaSurface = ReturnType<typeof seaSurface>;
export const swellShader = /* glsl */ `
uniform vec4 swell;
float seaRise(vec2 p) {
  float along=dot(p,swell.xy), across=dot(p,vec2(-swell.y,swell.x));
  return swell.z*(.71*sin(2.8*along-41.*swell.w)+.29*sin(4.5*along+1.8*across-56.*swell.w));
}
`;
