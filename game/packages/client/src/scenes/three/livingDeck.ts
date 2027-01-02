/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';

// Machine the deck in local metres. The same panel edges drive colour,
// depth, grazing highlights and the embedded approach lamps.
export function livingDeck() {
  const clock = { value: 0 };
  const material = new T.MeshStandardMaterial({ roughness: 0.68, metalness: 0.37 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.deckTime = clock;
    shader.vertexShader =
      'varying vec2 deckPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n deckPoint=vec2(position.x,-position.y);',
      );
    shader.fragmentShader =
      `varying vec2 deckPoint;
   uniform float deckTime;
   // Needs derivatives: built in on WebGL2, OES_standard_derivatives on WebGL1.
#define HD_TAU 6.2831853
float hdHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float hdNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hdHash(i), hdHash(i + vec2(1., 0.)), f.x),
             mix(hdHash(i + vec2(0., 1.)), hdHash(i + vec2(1., 1.)), f.x), f.y);
}
float hdFill(float d, float aa) { return clamp(.5 - d / aa, 0., 1.); }
float hdBand(float d, float w, float aa) { // exact box-filtered stripe
  return (clamp(d + .5 * aa, -w, w) - clamp(d - .5 * aa, -w, w)) / aa;
}
float hdRep(float x, float period, float w, float aa) { // fades to its mean
  float d = (fract(x / period) - .5) * period;
  return mix(hdBand(d, w, aa), 2. * w / period, smoothstep(.45, .9, aa / period));
}
float hdDisc(float d, float rad, float aa) { // energy-conserving dot
  float R = max(rad, .7 * aa);
  return hdFill(d - R, aa) * rad * rad / (R * R);
}
float hdGate(float a, float mid, float halfA, float r, float aa) {
  return hdFill((abs(mod(a - mid + .5 * HD_TAU, HD_TAU) - .5 * HD_TAU) - halfA) * r, aa);
}
vec3 hdNear(vec3 a, vec3 b) { return a.x < b.x ? a : b; }
float hdPanels(vec2 q, vec2 seed, out vec2 lo, out vec2 hi, out float root) {
  vec2 S = vec2(1., .75), cell = floor(q / S);
  lo = cell * S; hi = lo + S;
  root = hdHash(cell + seed);
  float id = root;
  for (int i = 0; i < 5; i++) {
    float h = hdHash(vec2(id * 87.3 + 3.1, float(i) * 7.7 + id * 31.));
    if (i > 2 && h > .62) break;
    vec2 s = hi - lo, cut = lo + s * mix(.3, .7, fract(h * 7.));
    float side;
    if (s.x > s.y * mix(.6, 1.5, fract(h * 13.))) {
      side = step(cut.x, q.x);
      if (side > .5) lo.x = cut.x; else hi.x = cut.x;
    } else {
      side = step(cut.y, q.y);
      if (side > .5) lo.y = cut.y; else hi.y = cut.y;
    }
    id = hdHash(vec2(h * 59. + 1.3, side * 17. + id * 43.));
  }
  return id;
}
void habitatDeck(vec2 planar, float timeSeconds, out vec3 albedo, out vec3 emission, out float roughness, out float elevation) {
  vec2 p = planar, fw = fwidth(planar), lo, hi;
  float aa = max(max(fw.x, fw.y), 1e-5), r = length(p), ang = atan(p.y, p.x + 1e-7), root;
  vec3 ice = vec3(.35, .75, 1.), amber = vec3(1., .42, .06), carbon = vec3(.022, .024, .028);
  // Panel field: staggered blocks inside, 18 polar blocks on the outer ring
  bool ring = r > 2.56;
  vec2 q = ring ? vec2(ang * 2.864789, r - 2.56) : vec2(p.x + .37 * floor(p.y / .75), p.y);
  float id = hdPanels(q, ring ? vec2(71., 19.) : vec2(5., 11.), lo, hi, root);
  float h1 = hdHash(vec2(id * 53., 1.7)), h2 = hdHash(vec2(id * 71., 4.3)), h3 = hdHash(vec2(id * 37., 9.1));
  vec2 k = min(q - lo, hi - q), s = hi - lo, S = vec2(1., .75), rk = abs(fract(q / S + .5) - .5) * S;
  vec2 u = s.x > s.y ? q - lo : (q - lo).yx, us = s.x > s.y ? s : s.yx;
  float d = min(k.x, k.y), roomy = step(.07, us.y);
  float seam = max(hdBand(d, .005, aa), hdBand(min(rk.x, rk.y), .009, aa));
  float groove = hdBand(d - .0085, .0035, aa);
  float vent = step(h1, .15) * hdFill(.022 - d, aa), slot = vent * hdRep(u.x, .024, .0065, aa);
  float strip = step(.15, h1) * step(h1, .3) * hdBand(u.y - .5 * us.y, min(.014, .15 * us.y), aa) * hdFill(.014 - d, aa);
  float inlay = step(.3, h1) * step(h1, .62) * roomy * hdBand(d - .026, .0022, aa);
  float bolt = roomy * hdDisc(length(k - .015), .0035, aa);
  float grime = hdNoise(p * 2.7), streak = mix(.5, hdNoise(p * vec2(41., 9.)), 1. - smoothstep(.008, .02, aa));
  albedo = (.42 + .11 * (root - .5) + .1 * (h2 - .5)) * mix(vec3(.95, .99, 1.04), vec3(1.03, 1., .95), h3);
  albedo *= (.86 + .16 * grime + .08 * streak) * mix(1., .7, step(.78, root));
  roughness = .46 + .2 * (h3 - .5) + .12 * grime;
  elevation = .16 * (h2 - .5);
  albedo = mix(albedo, albedo * .45, max(groove, inlay)); elevation = mix(elevation, -.35, max(groove, .6 * inlay));
  albedo = mix(albedo, vec3(.5, .51, .52), .7 * seam);    elevation = mix(elevation, .34, seam);
  albedo = mix(albedo * (1. - .3 * vent), carbon, max(slot, strip));
  roughness = mix(roughness, .82, max(slot, strip));
  elevation = mix(mix(elevation, -.12, strip), -.85, slot) + .2 * bolt;
  vec2 lamp = vec2((fract(u.x / .03) - .5) * .03, u.y - .28 * us.y);
  float lit = step(.86, h1) * step(.45, hdHash(vec2(floor(u.x / .03), id * 97.))) * hdFill(.025 - min(u.x, us.x - u.x), aa);
  emission = ice * 3.2 * lit * hdDisc(length(lamp), .0045, aa) * (.85 + .15 * sin(timeSeconds * 1.3 + h2 * 40.));
  // Engraved platform-wide warning arcs
  float g1 = max(hdGate(ang, .9, .75, r, aa), hdGate(ang, -2.3, .5, r, aa)), g2 = hdGate(ang, 2.5, .62, r, aa);
  float arcs = max(g1 * hdBand(abs(r - 1.93) - .025, .0035, aa), g2 * hdBand(abs(r - 2.38) - .02, .0035, aa));
  float ticks = hdGate(ang, .55, .16, r, aa) * hdBand(r - 1.93, .013, aa) * hdRep(ang * 1.93 + r, .05, .0125, aa);
  albedo = mix(mix(albedo, carbon * 2., .85 * arcs), vec3(.55, .2, .02), .85 * ticks);
  elevation = mix(elevation, -.45, arcs);
  // Civil lanes: x = edge distance, y = centre offset, z = distance along
  float south = -.46 - p.y;
  vec2 c = p - vec2(2.1, 1.3);
  vec3 lane = vec3(abs(south) - .085, south, p.x);
  lane = hdNear(lane, vec3(max(abs(p.x + .92) - .06, south), p.x + .92, p.y));
  lane = hdNear(lane, vec3(max(abs(length(c) - 2.) - .07, south), length(c) - 2., 2. * atan(c.y, -c.x)));
  lane = hdNear(lane, vec3(max(abs(p.x - .38) - .05, -south), p.x - .38, p.y));
  lane.x = max(lane.x, r - 2.5);
  float jd = min(length(p - vec2(-.92, -.46)), min(length(p - vec2(1.15, -.46)), length(p - vec2(.38, -.46))));
  float road = hdFill(lane.x, aa), kerb = hdBand(lane.x - .008, .008, aa), hub = hdFill(jd - .042, aa);
  float edge = hdBand(lane.x + .017, .007, aa), joint = hdRep(lane.z, .25, .003, aa);
  float dash = hdBand(lane.y, .003, aa) * hdRep(lane.z, .11, .032, aa) * (1. - hub);
  vec3 roadCol = mix(vec3(.13, .135, .145) * (.85 + .3 * grime), carbon, max(edge, .7 * joint));
  albedo = mix(albedo, mix(mix(roadCol, vec3(.55), dash), vec3(.3, .31, .33), hub), road);
  albedo = mix(albedo, vec3(.5, .51, .53), kerb);
  roughness = mix(roughness, mix(.68, .42, hub), road);
  elevation = mix(mix(elevation, -.25 - .15 * joint + .2 * hub, road), .3, kerb);
  float guide = hdDisc(length(vec2((fract(lane.z / .125) - .5) * .125, lane.x + .017)), .0045, aa);
  float pulse = .55 + 1.1 * pow(.5 + .5 * sin(lane.z * 3. - timeSeconds * 1.2), 6.);
  emission = mix(emission, ice * 3. * guide * pulse * (1. - hub), road);
  emission += vec3(.75, .92, 1.) * 1.8 * hdBand(jd - .03, .003, aa) + amber * 3. * hdDisc(jd, .008, aa);
  // Offset civic dais with concentric engraving
  vec2 e = p - vec2(-.31, .45);
  float er = length(e), ea = atan(e.y, e.x + 1e-7), dais = hdFill(er - .37, aa), n = floor(er / .05);
  float cutR = hdRep(er, .05, .003, aa) * hdFill(abs(er - .235) - .105, aa) * hdGate(ea, n * 2.4, 1.2 + 1.3 * hdHash(vec2(n, 8.)), er, aa);
  float lip = hdBand(er - .362, .008, aa), well = hdFill(er - .07, aa);
  float hazard = hdBand(er - .3, .012, aa) * hdGate(ea, -.8, .42, er, aa) * hdRep(ea * .3 + er, .04, .01, aa);
  vec3 daisCol = mix(vec3(.46, .47, .48) * (.88 + .16 * grime), carbon, max(.8 * cutR, well));
  albedo = mix(albedo, mix(daisCol, vec3(.55, .2, .02), hazard), dais);
  roughness = mix(roughness, mix(.4, .8, well), dais);
  elevation = mix(elevation, mix(mix(.15 + .25 * lip, -.3, cutR), -.8, well), dais);
  emission = mix(emission, ice * 1.6 * hdBand(er - .085, .003, aa), dais);
  // Ring trench, carbon beacon track, collar and machined teeth
  float rr = max(r, 1.), trench = hdBand(r - 2.56, .024, aa), track = hdBand(r - 3.06, .02, aa);
  float collar = hdFill(3.13 - r, aa), pitch = HD_TAU * rr / 240., tooth = hdRep(ang * rr, pitch, .29 * pitch, aa);
  float teeth = hdFill(3.2 - r, aa), root2 = hdBand(r - 3.2, .004, aa), bi = floor(ang * 24. / HD_TAU);
  float beacon = hdBand((fract(ang * 24. / HD_TAU) - .5) * HD_TAU / 24. * rr, .018, aa) * hdBand(r - 3.06, .006, aa);
  albedo = mix(albedo, carbon, max(trench, track));
  albedo = mix(albedo, vec3(.36, .37, .39) * (.88 + .16 * grime) * mix(1., mix(.45, 1.05, tooth), teeth), collar);
  albedo = mix(albedo, carbon, root2);
  roughness = mix(mix(roughness, .78, max(trench, track)), .36, collar);
  elevation = mix(mix(elevation, -.65, trench), -.1, track);
  elevation = mix(mix(elevation, mix(.22, mix(-.5, .25, tooth), teeth), collar), -.6, root2);
  emission *= (1. - max(trench, track)) * (1. - collar);
  emission += ice * 1.3 * hdBand(r - 2.56, .004, aa) * hdRep(ang * rr, HD_TAU * rr / 72., .035, aa);
  emission += amber * 2.6 * beacon * (.3 + .7 * smoothstep(.6, 1., sin(timeSeconds * 1.6 - bi * HD_TAU / 8.)));
  float body = hdFill(r - 3.25 + .028 * (1. - tooth), aa);
  albedo = clamp(mix(vec3(.008), albedo, body), 0., 1.);
  emission *= body;
  roughness = clamp(mix(1., roughness, body), .05, 1.);
  elevation = clamp(mix(-1., elevation, body), -1., 1.);
}

   ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `vec3 base,lights;
      float grain,high;
      habitatDeck(deckPoint * 1.155,deckTime,base,lights,grain,high);
      diffuseColor.rgb=base*.54;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor=grain;',
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=lights*.87;',
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
       vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
       vec3 r1=cross(py,normal),r2=cross(normal,px);
       float area=dot(px,r1);
       normal=normalize(normal-0.0026*(r1*dFdx(high)+r2*dFdy(high))*sign(area)/max(abs(area),1e-8));`,
        );
  };
  const mesh = new T.Mesh(new T.CircleGeometry(2.8, 120), material);
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.position.y = -0.008;
  mesh.receiveShadow = true;
  return {
    mesh,
    tick: (seconds: number) => {
      clock.value = seconds;
    },
  };
}
