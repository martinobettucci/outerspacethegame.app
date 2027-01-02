/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { randomFrom } from './atelier';
import type { PlanCamera } from './orbit';

/** The plate lives behind the actual contacts. Stars nearer to the bridge
 * shift faster, in screen space, without disclosing any hidden sector. */
export function deepSky(scene: T.Scene, invalidate: () => void) {
  const veil = new T.TextureLoader().load('/generated/veil.webp', invalidate);
  veil.colorSpace = T.SRGBColorSpace;
  scene.background = veil;
  scene.backgroundIntensity = 0.74;
  const rng = randomFrom(731);
  const pts = [],
    light = [];
  for (let i = 0; i < 1450; i++) {
    pts.push(rng(), rng(), 0.26 + rng() * 0.73);
    const v = Math.pow(rng(), 8);
    light.push(v, rng(), rng());
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  geo.setAttribute('lum', new T.Float32BufferAttribute(light, 3));
  const shift = new T.Vector2(),
    size = { value: 1 },
    time = { value: 0 };
  const mat = new T.ShaderMaterial({
    uniforms: { time, shift: { value: shift }, size },
    vertexShader: /* glsl */ `
      attribute vec3 lum;
      uniform float time, size;
      uniform vec2 shift;
      varying vec3 light;
      void main(){
        gl_Position=vec4(2.*fract(position.xy+shift*position.z)-1.,.999,1.);
        gl_PointSize=(1.74+lum.x*4.3)*size;
        vec3 hue=mix(vec3(.59,.79,1.),vec3(1.,.66,.35),pow(lum.y,4.));
        float twinkle=.82+.17*cos(lum.z*123.+time*(.17+.28*lum.z));
        light=(.092+1.18*lum.x)*hue*twinkle;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 light;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=dot(p,p);
        float flux=exp(-19.*r)+.12*exp(-3.8*r);
        gl_FragColor=vec4(light*flux,1.);
      }`,
    blending: T.AdditiveBlending,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = -111;
  scene.add(points);
  return {
    tick(rig: PlanCamera, seconds: number, ratio: number, travel?: T.Vector2) {
      const aspect = rig.width / rig.height;
      const view = rig.view;
      const dx = view.x - rig.home.x,
        dy = view.z - rig.home.z;
      const azimuth = ((view.yaw - rig.home.yaw) * Math.PI) / 180;
      const roll = Math.sin(azimuth) * 0.14;
      shift.set(-dx * 0.0023 + roll, dy * 0.0023 + 0.0018 * (view.tilt - rig.home.tilt));
      if (travel) shift.add(travel);
      const zoom = 0.89 / Math.pow(view.zoom, 0.04);
      const img = veil.image as HTMLImageElement | null;
      const film = img?.width ? img.width / img.height : 16 / 9;
      veil.repeat.set(zoom * Math.min(1, aspect / film), zoom * Math.min(1, film / aspect));
      veil.offset.set(
        (1 - veil.repeat.x) * (0.5 + 0.41 * Math.tanh(dx / 90 - roll)),
        (1 - veil.repeat.y) * (0.5 - 0.4 * Math.tanh(dy / 90)),
      );
      size.value = ratio;
      time.value = seconds;
    },
    dispose() {
      veil.dispose();
      scene.background = null;
    },
  };
}
