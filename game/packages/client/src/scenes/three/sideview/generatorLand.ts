/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import * as T from 'three';
import type { Room } from './frame';
import type { Kit } from './kit';
import { lamp } from './machines';
import { sideOf } from './openAir';
import { chance } from './streaks';

/** Relief behind a field, measured from the outside of its foundation.
 * The saddles leave the foot of the mast on the skyline. A second,
 * sharper escarpment catches the low sun behind the first one. */
export function escarpment(room: Room, axis: number) {
  const { length, depth } = room, wide = length + 2 * sideOf(room);
  // Continue the slope material over both shoulders in one flat strip,
  // between the top of the rock section and the concrete slab.
  const columns = 384, rows = 40;
  const relief = new T.PlaneGeometry(wide, 74 + depth, columns, rows + 1).translate(length / 2, 0, 0);
  const p = relief.attributes.position!;
  const ridge = (x: number, salt: number) => {
    const i = Math.floor(x), t = x - i;
    return T.MathUtils.lerp(chance(i, salt), chance(i + 1, salt), t * t * (3 - 2 * t));
  };
  for (let i = 0; i < p.count; i++) {
    const row = rows - Math.floor(i / (columns + 1));
    const x = p.getX(i) - axis, back = row < 0 ? -depth : row * 74 / rows;
    p.setZ(i, -depth - back);
    const deep = back > 50, u = x + (deep ? 51 : 0) + back * .38;
    const spine = (deep ? 65 : 39) + 10 * (ridge(x * .042, 3) - .5);
    const shoulder = .44 + .56 * Math.min(1, Math.abs(x) / 42);
    const height = 2.8 + 5.2 * ridge(u / 23, 1) + 3.1 * ridge(u / 7.5, 2) + 1.36 * ridge(u / 2.7, 4);
    const peak = Math.max(0, 1 - Math.abs(back - spine) / (deep ? 13 : 10));
    const base = (deep ? 2 : 0) + .36 * ridge(x / 8 + back / 4, 6);
    p.setY(i, -.01 + T.MathUtils.clamp(back / 16, 0, 1) * (base + shoulder * height * peak * (deep ? 1.12 : .61)));
  }
  relief.computeVertexNormals();
  return relief;
}

export const slope = `
  varying vec3 spot, face;
  uniform float shimmer, ripple, edge;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.);
    spot = world.xyz;
    face = mat3(modelMatrix) * normal;
    // A small angular deflection through warm air above the ground.
    // It changes only the distant image, leaving the cut and footing fixed.
    float wave = sin(spot.x * .68 + ripple) + .4 * sin(spot.z + 2. * ripple);
    world.y += .045 * shimmer * wave * smoothstep(0., 12., -spot.z - edge);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

export const stone = `
  varying vec3 spot, face;
  uniform sampler2D grain;
  uniform vec3 sun, haze, ground, rock;
  uniform float day, cover, twilight, dust, mist, edge, powder, shimmer, ice;
  void main() {
    float depth = clamp((-spot.z - edge) / 74., 0., 1.);
    vec2 uv = spot.xz + vec2(.15, .41) * spot.y;
    vec4 g = texture2D(grain, uv * .027);
    vec4 grit = texture2D(grain, uv * .115);
    vec3 n = normalize(face + (grit.rgb - .5) * vec3(1., .16, 1.));
    float ledge = .37 + .46 * g.g + .22 * g.a + .2 * grit.r;
    float light = max(0., dot(n, sun)) * (1. - .76 * cover);
    vec3 tint = mix(rock, vec3(.24, .135, .07), ground.z);
    tint *= 1. - ground.x * (.1 + .2 * g.b);
    tint = mix(tint, vec3(.31, .46, .59), ice * smoothstep(.56, .86, g.g * n.y));
    tint = mix(tint, vec3(.66, .76, .9), ground.y * smoothstep(.49, 1.16, n.y + .31 * g.g));
    vec3 lit = mix(vec3(1.), vec3(1.47, .64, .25), twilight);
    vec3 land = tint * ledge * (vec3(.039,.071,.115) + day * (.28 + 1.25 * light * lit));
    vec3 veil = mix(haze * .72, vec3(.61,.33,.15) * (.1 + .9 * day), dust);
    veil = mix(veil, vec3(.7,.82,.94) * (.1 + .9 * day), powder);
    veil = mix(veil, vec3(.96,.74,.5), shimmer * .51);
    float air = .018 + .035 * depth + .48 * depth * depth + mist * (.27 + depth)
      + .36 * dust + .72 * powder + .14 * shimmer * depth;
    gl_FragColor = vec4(mix(land, veil, min(.96, air)), 1.);
  }`;

/** The rocky cut already extends under both shoulders. Loose scree
 * and the distant lights are in the same frame as the relief. */
export function roadside(k: Kit, { length, depth }: Room, axis: number) {
  k.part('yard', () => {
    for (let i = 0; i < 144; i++) {
      const by = i % 3, x = by ? (by === 1 ? length + 1.3 : -1.3) + (by === 1 ? 1 : -1) * 28 * chance(i, 2)
        : length / 2 + (chance(i, 2) - .5) * (length + 78);
      const z = by ? -1.6 - 20 * chance(i, 4) : -depth - 1 - 20 * chance(i, 4);
      const r = .1 + .56 * chance(i, 6) ** 2;
      k.add('rock', i % 2 ? 0x574639 : 0x413b37,
        new T.IcosahedronGeometry(r, 0).rotateY(i).scale(1.6, .69, 1).translate(x, r * .19, z));
    }
    for (let i = 0; i < 15; i++) {
      const x = axis - 22 + i * 3.03 + chance(i, 6), z = -depth - 23;
      k.rod('steel', 0x454041, [x, -.12, z], [x, .75, z], .046);
      lamp(k, 0xffc583, 1.8, [x, .79, z], [.27, .096, .19], 'beacon');
    }
  });
}
