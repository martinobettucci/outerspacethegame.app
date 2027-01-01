/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import * as T from 'three';
import { paint as p } from '../atelier';
import { BOX, FACE, feeds, GROUND, OUTLET, STAND } from './generatorPlant';
import { Kit } from './kit';

/** Travelling light in the inspection strips of the cables, then on the
 * winding and the bus bars. A broad crest passes less than once a second. */
export function current(x: number) {
  const phase = { value: 0 }, share = { value: 0 };
  const shader = new T.ShaderMaterial({
    uniforms: { phase, share },
    vertexShader: `
      varying float along;
      void main() {
        along = uv.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float phase, share;
      varying float along;
      void main(){
        float wave = .5 + .5 * cos(6.283185 * (3. * along - phase));
        float light = .12 + 3.6 * pow(wave, 5.);
        gl_FragColor = vec4(vec3(.25, .75, 1.) * share * light, 1.);
      }`,
  });
  const group = new T.Group(); group.name = 'Current'; group.position.x = x;
  for (const [i, y] of feeds.entries()) {
    const start = BOX.x - .43 + .51 * i, z = -.432;
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(start, 2.4, z), new T.Vector3(start, y + .34, z),
      new T.Vector3(start + .14, y + .1, z), new T.Vector3(start + .44, y, z),
      new T.Vector3(start + 1.2, y, z), new T.Vector3(OUTLET, y, z),
    ]);
    const mesh = new T.Mesh(new T.TubeGeometry(curve, 54, .041, 6), shader);
    group.add(mesh);
  }
  for (const y of [.31, 1.52]) {
    const strip = new T.Mesh(new T.PlaneGeometry(1.18, .046), shader);
    strip.position.set(BOX.x - .23, GROUND + BOX.foot + y, FACE - .13);
    group.add(strip);
  }
  return { group, phase, share, advance(dt: number, pace: number) {
    phase.value = (phase.value + dt * pace * .74) % 1;
    group.visible = pace > 0;
    share.value = pace;
  } };
}

export const DIAL = [STAND.meter, GROUND + 1.31, STAND.z + .33] as const;
export function needle() {
  const k = new Kit();
  k.part('pointer', () => {
    k.box('paint', p.amber, [0, .185, 0], [.035, .37, .021]);
    k.rod('steel', p.brass, [0, 0, -.024], [0, 0, .018], .058);
  });
  return k;
}
export function breaker() {
  const k = new Kit();
  k.part('handle', () => {
    k.rod('steel', p.steel, [-.187, 0, 0], [.187, 0, 0], .03);
    for (const x of [-.157, .157]) k.rod('steel', p.frost, [x, 0, 0], [x, .21, 0], .023);
    k.rod('paint', p.terra, [-.241, .21, 0], [.241, .21, 0], .052);
  });
  return k;
}
