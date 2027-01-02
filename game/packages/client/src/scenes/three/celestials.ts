/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O4-11 | docs/COMBAT.md §22 | docs/ANIMATION.md §10 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.71 | docs/DAT.md §14.50 | docs/MANUAL_PLAN.md §10.50 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import {makePoisonSky} from './poisonSky'
/** @spec docs/BACKLOG.md#O2-19 | docs/FLIGHT.md §17 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §2 | docs/DESIGN_SYSTEM_APP.md §14.34 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §10.13 */
import {prominence} from './prominence';
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import {orbitalPlatform} from './orbitalPlatform'
/** @spec docs/BACKLOG.md#O1 | docs/ASSET_PIPELINE.md §10.5 | docs/DESIGN_SYSTEM_APP.md §14.7–§14.8 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import type { GalaxyBody } from '../../api';
import { seedOf, TAU } from './atelier';
import { photosphere, corona } from './photosphere';
import { globeShader } from './globeShader';
import { globeHour } from './sky/globeHour';
import { diskShader } from './diskShader';

const shell = /* glsl */ `
varying vec3 vLocal;
void main(){
  vLocal=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

const sheet = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

type CelestialBody=Pick<GalaxyBody,'bodyType'|'id'|'size'|'climate'|'x'|'y'|'starClass'|'starFuelType'|'artificial'|'annihilated'|'flaring'>
 & {owned?:boolean;ownerId?:string|null;settled?:boolean}

export function cartographicRadius(b: CelestialBody) {
  if (b.bodyType === 'black_hole') return 17.5;
  if (b.bodyType === 'star') return b.starClass === 's' ? 13.4 : b.starClass === 'l' ? 19 : 16;
  return b.size === 's' ? 6.1 : b.size === 'm' ? 8.1 : 10.4;
}

export function nearestSun(b: GalaxyBody, suns: GalaxyBody[]) {
  let nearest: GalaxyBody | undefined;
  let d = Infinity;
  for (const candidate of suns) {
    const dist = (b.x - candidate.x) ** 2 + (b.y - candidate.y) ** 2;
    if (dist < d) {
      nearest = candidate;
      d = dist;
    }
  }
  return nearest;
}

/** All surface normals, the eye and the light source share the same rotating
 * frame. The direction is tied to the nearest visible star. The simulated
 * climate stays server-owned, even while the planet is in shadow. */
export function celestial<B extends CelestialBody>(
  b: B,
  sun?: GalaxyBody,
  weather?: { map: T.Texture; loaded: { value: boolean } },
  /** Speed of the game clock. With it the globe turns with the hour of the world. */
  speed?: () => number,
) {
  const root = new T.Group();
  root.position.set(b.x, 0, b.y);
  root.name = b.id;
  const radius = cartographicRadius(b);
  const settled=b.settled??(!!b.ownerId||!!b.owned)
  if(b.artificial&&!b.annihilated){
   const structure=orbitalPlatform(seedOf(b.id))
   structure.root.scale.setScalar(radius/4.44)
   root.add(structure.root)
   return {root,radius,tick(_camera:T.Camera,t:number,_scale:number){
     structure.tick(t,settled ? .72:0,0,t===0)
   }}
  }
  const seed = seedOf(b.bodyType + '@' + b.x + ',' + b.y) / 4294967296;
  const axial = (seed * 237.18) % 1;
  const time = { value: 0 },
    pixelRadius = { value: 1 },
    widthPx = { value: 1 };
  const star = b.bodyType === 'star';
  const black = b.bodyType === 'black_hole';
  const climate = b.annihilated
    ? 4
    : b.climate === 'poison'
      ? 1
      : b.climate === 'hot'
        ? 2
        : b.climate === 'cold'
          ? 3
          : 0;
  const key = sun ? new T.Vector3(sun.x - b.x, 0, sun.y - b.y) : new T.Vector3(-1, 0, -0.58);
  key.normalize();
  key.y = 0.39;
  key.normalize();
  const lightDir = new T.Vector3();
  const eyeDir = new T.Vector3();
  const color = b.starFuelType === 'cold' ? 0x71bcff : b.starFuelType === 'hot' ? 0xff7129 : 0xffbd6f;
  const hour = speed && b.bodyType === 'planet' && !b.annihilated ? globeHour(b, speed) : undefined;
  const uniforms = {
    time,
    home: { value: hour?.home ?? new T.Vector4(0, 0, 0, 0) },
    homeGround: { value: hour?.ground ?? new T.Vector4(0, 0, 0, 0) },
    pixelRadius,
    widthPx,
    seed: { value: seed },
    cirrus: { value: weather?.map ?? null },
    hasCirrus: weather?.loaded ?? { value: false },
    flare: { value: b.flaring ? 1 : 0 },
    tint: { value: new T.Color(color) },
    climate: { value: climate },
    settled: { value: settled },
    lightDir: { value: lightDir },
    eyeDir: { value: eyeDir },
  };
  if (black) {
    const disk = new T.Mesh(
      new T.PlaneGeometry(radius * 2, radius * 2),
      new T.ShaderMaterial({
        vertexShader: sheet,
        fragmentShader: diskShader,
        uniforms,
        transparent: true,
        depthWrite: false,
        premultipliedAlpha: true,
      }),
    );
    root.add(disk);
    return {
      root,
      radius,
      tick(camera: T.Camera, seconds: number, scale: number) {
        time.value = seconds % 384;
        widthPx.value = scale * radius * 2;
        disk.quaternion.copy(camera.quaternion);
      },
    };
  }
  const globe = new T.Mesh(
    new T.SphereGeometry(1, 96, 64),
    new T.ShaderMaterial({
      vertexShader: shell,
      fragmentShader: star ? photosphere : globeShader,
      uniforms,
    }),
  );
  globe.scale.setScalar(radius);
  globe.rotation.order = 'ZXY';
  globe.rotation.z = (axial - 0.5) * 1.46;
  globe.rotation.x = 0.42 * ((seed * 19.1) % 1) - 0.13;
  root.add(globe);
  const acid=climate===1?makePoisonSky(seedOf(b.id)):null
  if(acid){
    acid.group.scale.setScalar(radius)
    root.add(acid.group)
  }
  const glow = star
    ? new T.Mesh(
        new T.PlaneGeometry(radius * 5.8, radius * 5.8),
        new T.ShaderMaterial({
          vertexShader: sheet,
          fragmentShader: corona,
          uniforms,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
    : null;
  if (glow) root.add(glow);
  const flares=star&&b.flaring?prominence(seed,b.starFuelType==='hot'||b.starFuelType==='cold'?b.starFuelType:'gas'):null;
  if(flares){flares.root.scale.setScalar(radius);root.add(flares.root);}
  const inv = new T.Quaternion(), noon = hour?.noon(key, globe);
  return {
    root,
    radius,
    tick(camera: T.Camera, seconds: number, scale: number,active=false) {
      if(acid){
        acid.group.visible=scale*radius>=7
        if(acid.group.visible)acid.sample(seconds,active?1:0,seconds===0,key)
      }
      flares?.tick(seconds,seconds===0,scale*radius);
      time.value = seconds;
      pixelRadius.value = scale * radius;
      glow?.quaternion.copy(camera.quaternion);
      if (noon) globe.rotation.y = noon();
      else globe.rotation.y = (seed * TAU + seconds * (star ? 0.013 : 0.012 + 0.025 * axial)) % TAU;
      inv.copy(globe.quaternion).invert();
      lightDir.copy(key).applyQuaternion(inv);
      eyeDir.set(0, 0, 1).applyQuaternion(camera.quaternion).applyQuaternion(inv);
    },
  };
}
