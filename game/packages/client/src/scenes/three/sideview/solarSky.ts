/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import * as T from 'three';
import type { SkyPicture } from '@atg/shared';
import { AIRS, skyLook } from '../sky/skyLook';
import { escarpment, slope, stone } from './generatorLand';
import { GROUND } from './generatorPlant';
import { ofTheSky, sideOf, starField } from './openAir';
import { APPEARANCE, type Field } from './solarPlan';
import type { Stage } from './stage';

const vertexShader = `
  varying vec3 spot;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.);
    spot = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

/** The light is a direction. A sun above or behind the viewer lights the
 * metal, but casts no false disc on the opposite side of the sky. */
const air = `
  varying vec3 spot;
  uniform sampler2D grain;
  uniform vec3 sun, haze, zenith;
  uniform float day, cover, twilight, dust, mist, airless, storm, powder, shimmer;
  uniform vec2 drift;
  void main() {
    vec3 ray = normalize(spot - cameraPosition);
    float h = max(0., ray.y);
    float cosSun = dot(ray, sun);
    float nearSun = pow(max(0., cosSun), 8.);
    float edge = exp(-h * 5.);
    vec3 high = mix(vec3(.006, .012, .036), zenith, day);
    vec3 sky = mix(high, haze, edge);
    sky = mix(sky, vec3(.16,.18,.38) * (.34 + .66 * day), .57 * twilight * (1. - edge));
    sky += twilight * (.13 + .78 * nearSun) * vec3(1., .28, .04) * edge;
    // Keep the projection moving through the horizon. Clamping there
    // would stretch a single row of cloud into vertical stripes.
    float layers = smoothstep(-.046, .114, ray.y);
    vec2 p = ray.xz * (.17 / (.19 + max(-.048, ray.y))) + drift;
    vec4 soft = texture2D(grain, p);
    vec4 rough = texture2D(grain, p * 3.09 + drift);
    float w = soft.g * .61 + soft.a * .26 + rough.b * .13;
    float cloud = smoothstep(.65 - .53 * cover, .78 - .53 * cover, w);
    float cirrus = texture2D(grain, p * vec2(.93, 1.53) + rough.r * .042).a;
    cloud = max(cloud, smoothstep(.55, .81, cirrus) * .55);
    cloud = mix(cover, cloud, layers);
    w = mix(.56, w, layers);
    vec3 grey = mix(vec3(.24, .33, .47), vec3(.052, .075, .12), cover);
    vec3 lit = mix(grey, vec3(.99, .96, .91), smoothstep(.42, .85, w) * (1. - .84 * cover));
    lit += vec3(.82,.34,.12) * twilight * (.19 + nearSun);
    sky = mix(sky, lit * (.08 + day * .92), cloud * min(1., .31 + .21 * twilight + 3.6 * cover));
    // A passing thunderhead darkens the sky continuously, without a flash.
    sky *= 1. - storm * (.26 + .39 * cloud);
    sky = mix(sky, vec3(.002,.003,.008), airless);
    float glow = (pow(max(0., cosSun), 86.) + 10. * smoothstep(.9998, .99989, cosSun));
    sky += mix(vec3(1., .79, .55), vec3(1., .49, .19), twilight) * glow * (1. - cloud * .96) * day;
    sky = mix(sky, vec3(.72, .44, .23) * (.1 + .9 * day), dust * (.53 + .44 * edge));
    sky = mix(sky, vec3(.71, .8, .93) * (.1 + .9 * day), powder * (.55 + .44 * edge));
    sky = mix(sky, vec3(.96, .74, .5), shimmer * edge * .26);
    sky = mix(sky, haze, min(.94, mist * (.65 + edge)));
    gl_FragColor = vec4(sky, 1.);
  }`;
const trace = `
  varying vec3 spot;
  uniform sampler2D grain;
  uniform vec3 ground;
  uniform float day, ice, apron;
  void main() {
    vec4 g = texture2D(grain, spot.xz * .042);
    float w = smoothstep(.64 - .27 * ground.x, .69 - .27 * ground.x, g.b) * ground.x;
    float s = smoothstep(.77 - .53 * ground.y, .81 - .53 * ground.y, g.r) * ground.y;
    float a = smoothstep(.71 - .46 * ground.z, .82 - .46 * ground.z, g.g) * ground.z;
    // The stone beneath carries its own deposits. Blend out the marks
    // of the swept concrete as it gives way to the slopes.
    float marks = 1. - smoothstep(0., .6, max(-spot.x, spot.x - apron));
    float glaze = smoothstep(.66 - .46 * ice, .76 - .46 * ice, g.a) * ice;
    vec3 frost = mix(vec3(.1,.24,.34), vec3(.69,.85,.98), smoothstep(.45, .83, g.g));
    vec3 slab = mix(vec3(.063,.13,.21), frost, glaze);
    vec3 tint = mix(mix(slab, vec3(.48,.27,.11), a), vec3(.74,.82,.92), s);
    gl_FragColor = vec4(tint * (.1 + .9 * day), marks * max(max(.39*w, .48*glaze), max(.86*s, .69*a)));
  }`;

/** The sky, walking surface and directional light share the same reading
 * as the rest of the world. The climate colours the horizon. */
export function fieldSky({ room, x }: Field, { matter, climate }: Stage) {
  const { length, height, depth } = room, wide = length + 2 * sideOf(room);
  const tint = climate === 'hot' ? 0x92adcc : climate === 'cold' ? 0x71a1c7 : climate === 'poison' ? 0x7d9781 : 0x528cc4;
  const sun = new T.Vector3(), wind = new T.Vector3();
  const u = {
    grain: { value: matter.noise }, sun: { value: sun }, drift: { value: new T.Vector2() },
    haze: { value: new T.Color(0xc5d5e8) }, zenith: { value: new T.Color(tint) },
    day: { value: 1 }, twilight: { value: 0 }, cover: { value: 0 }, storm: { value: 0 }, mist: { value: 0 }, dust: { value: 0 },
    ice: { value: 0 }, powder: { value: 0 }, shimmer: { value: 0 }, ripple: { value: 0 },
    apron: { value: length }, ground: { value: new T.Vector3() }, airless: { value: 0 }, edge: { value: depth },
    rock: { value: new T.Color(climate === 'cold' ? 0x7d8c98 : climate === 'hot' ? 0x94684c
      : climate === 'poison' ? 0x616132 : 0x70624c) },
  };
  const top = 14 + height * 3.8;
  const sky = ofTheSky(new T.Mesh(new T.PlaneGeometry(wide, top),
    new T.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader: air })));
  sky.name = 'Sky'; sky.position.set(length / 2, top / 2 - 1.5, -depth - 74);
  const ground = ofTheSky(new T.Mesh(new T.PlaneGeometry(wide, depth),
    new T.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader: trace, transparent: true, depthWrite: false })));
  ground.name = 'Surface traces'; ground.rotation.x = -Math.PI / 2;
  ground.position.set(length / 2, GROUND + .013, -depth / 2);
  const ridge = ofTheSky(new T.Mesh(escarpment(room, x),
    new T.ShaderMaterial({ uniforms: u, vertexShader: slope, fragmentShader: stone })));
  const stars = starField(room);
  const sunlight = { direction: new T.Vector3(-.4, .7, .5).normalize(), tint: new T.Color(0xffefd7), power: 2.4 };
  const palette = { sun: 0xffefd7, haze: climate === 'hot' ? 0xffdfbb : 0xc3d3de, ambient: 0xa3c9f3 };
  const rig = { sun: 2.7, fill: 1, rim: 1, probe: 1 };
  const read = (next?: SkyPicture) => {
    ground.visible = stars.visible = false;
    wind.set(0, 0, 0);
    u.airless.value = next?.weather === 'none' ? 1 : 0;
    if (!next) {
      u.haze.value.setHex(palette.haze); u.ground.value.set(0, 0, 0);
      sun.set(0, 1, 0); u.day.value = 1; u.cover.value = u.storm.value = u.dust.value = u.mist.value = u.twilight.value = 0;
      u.ice.value = u.powder.value = u.shimmer.value = 0;
      sunlight.direction.copy(sun); sunlight.tint.setHex(palette.sun); sunlight.power = 1;
      return;
    }
    const look = skyLook(next, { ...palette, airless: next.weather === 'none' }, rig);
    sun.copy(next.sun).normalize().applyQuaternion(APPEARANCE);
    const { heading, speed } = next.wind;
    wind.set(Math.cos(heading), 0, Math.sin(heading)).applyQuaternion(APPEARANCE).multiplyScalar(speed);
    u.day.value = look.day; u.twilight.value = look.twilight;
    u.cover.value = look.cover; u.mist.value = look.mist;
    // The colony counts blowing snow among airborne grains. Separate
    // its contribution even while two kinds of weather overlap.
    u.powder.value = AIRS.blizzard.grit * (next.parts.find(p => p.weather === 'blizzard')?.strength ?? 0);
    u.dust.value = Math.max(0, look.grit - u.powder.value);
    u.storm.value = look.storm; u.shimmer.value = look.shimmer * look.day;
    u.haze.value.fromArray(look.haze).multiplyScalar(1 - .67 * look.cover);
    u.ice.value = look.ice;
    u.ground.value.set(look.wet, look.snow, look.sand);
    ground.visible = u.ground.value.lengthSq() + look.ice ** 2 > .001;
    stars.visible = next.weather === 'none' || look.day < .32 && look.cover + look.mist + look.grit < .46;
    const { light } = look;
    sunlight.direction.copy(next.sun.height > 0 ? sun : new T.Vector3(light.x, light.y, light.z).applyQuaternion(APPEARANCE));
    sunlight.tint.fromArray(light.colour); sunlight.power = light.power;
  };
  return { sky, ground, stars, ridge, sunlight, read, wind, tick(dt: number) {
    if (u.shimmer.value) u.ripple.value = (u.ripple.value + dt * 2.4) % (2 * Math.PI);
    u.drift.value.x -= wind.x * dt * .009; u.drift.value.y -= wind.z * dt * .009;
  } };
}
