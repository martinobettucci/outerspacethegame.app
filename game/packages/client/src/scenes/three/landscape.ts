/** @spec docs/BACKLOG.md#O5-40 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-72 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/DAT.md §14.82 */
/** @spec docs/BACKLOG.md#O4-19 | docs/COMBAT.md §§4, 26 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 */
/** @spec docs/BACKLOG.md#O1-43 | docs/OVERHAUL.md §O1.43 | docs/ASSET_PIPELINE.md §10.10 | docs/ANIMATION.md §9 | docs/DAT.md §14.44 | docs/MANUAL_PLAN.md §10.44 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
import type { SkyLook } from './sky/skyLook';
import { stormDebris } from './stormDebris';
import { wildlife } from './wildlife';
import { undergrowth } from './understory';
import {shoreCluster} from './shoreCluster';
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { animateCanopy } from './animateCanopy';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { disposeTree, randomFrom, TAU } from './atelier';
import {
  type Topography,
  type Climate,
  type Field,
  geology,
  reliefField,
  repeatWidth,
  ridge,
} from './planetRelief';

const smooth = T.MathUtils.smoothstep;
type Elevation = ReturnType<typeof reliefField>;

function landscape(grid: Field, climate: Climate, seed: number, field: Elevation, atlas?: Topography) {
  const scan = atlas?.ground;
  // Vertex density is greatest where a close camera can inspect individual
  // strata. The same strip runs continuously from shore to distant ranges.
  const extent = Math.max(grid.cols, grid.rows) * 0.5 + 1.96;
  const n = 112;
  const span = (i: number) => {
    const t = i / n - 1,
      r = Math.abs(t);
    return Math.sign(t) * (extent * Math.min(1, r / 0.73) + Math.max(0, (r - 0.73) / 0.27) ** 2 * 14);
  };
  const geometry = new T.PlaneGeometry(1, 1, n * 2, n * 2);
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.getAttribute('position'),
    uv = geometry.getAttribute('uv');
  const colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const sky = new T.Color(geology[climate].ambient);
  const ground = new T.Color();
  const heat = climate === 'hot';
  const base = scan
    ? new T.Color(0xffffff)
    : new T.Color({ temperate: 0x50663c, cold: 0x8da7b7, hot: 0x964626, poison: 0x553f57 }[climate]);
  const gain = climate === 'cold' ? 0.66 : climate === 'poison' ? 1.7 : climate === 'hot' ? 1.23 : 0.98;
  for (let i = 0; i < pos.count; i++) {
    const x = span(i % (n * 2 + 1)),
      z = span(Math.floor(i / (n * 2 + 1)));
    const y = field.height(x, z);
    pos.setXYZ(i, x, y, z);
    uv.setXY(i, x / repeatWidth, -z / repeatWidth);
    const v = ridge(x * 1.03 + (seed % 97), z * 1.03) * 0.48 + ridge(x * 2.365, z * 2.365) * 0.14;
    const elevation = 1 - smooth(-y, 0.1, 0.79) * 0.55;
    const cloud = 0.5 + 0.5 * ridge(x * 0.56 + (seed % 57), z * 0.61);
    ground
      .copy(base)
      .lerp(sky, smooth(field.margin(x, z), 1, 7) * 0.8)
      .multiplyScalar((0.89 + v) * cloud * elevation * gain);
    if (climate === 'temperate') {
      ground.r *= 0.76;
      ground.b *= 1.23;
    }
    if (heat && y < -0.48) ground.r += 0.31;
    colors.setXYZ(i, ground.r, ground.g, ground.b);
  }
  // Concavity at two scales. A dark patch on a ridge can get wet but
  // cannot fill. A deeper bowl retains a smaller pool while drying.
  const basin = new Uint8Array(pos.count), width = 2 * n + 1;
  for (let i = 3 * width; i < pos.count - 3 * width; i++) {
    const col = i % width, y = pos.getY(i);
    if (y < -.53 || col < 3 || col >= width - 3) continue;
    const dip = (d: number) => .25 * (pos.getY(i - d) + pos.getY(i + d)
      + pos.getY(i - d * width) + pos.getY(i + d * width)) - y;
    const near = dip(1), far = dip(3);
    const hollow = smooth(near, -.0003, .003) * .55 + smooth(far, .0003, .012) * .45;
    basin[i] = Math.round(255 * hollow);
  }
  geometry.setAttribute('basin', new T.BufferAttribute(basin, 1, true));
  geometry.setAttribute('color', colors);
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    map: scan?.color ?? null,
    normalMap: scan?.normal ?? null,
    vertexColors: true,
    metalness: 0.024,
    roughness: 0.82,
    normalScale: new T.Vector2(0.65, 0.65),
  });
  if (scan)
    material.onBeforeCompile = (shader) => {
      const strata = atlas?.rock ?? scan;
      shader.uniforms.wall = { value: strata.color };
      shader.uniforms.wallN = { value: strata.normal };
      shader.vertexShader =
        'varying vec3 vPlateau, faceSlope;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n vPlateau=position; faceSlope=normal;',
        );
      shader.fragmentShader =
        'varying vec3 vPlateau,faceSlope;uniform sampler2D wall,wallN;\n' +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
        #include <map_fragment>
        vec2 q=vPlateau.xz;
        vec3 fleck=texture2D(map,mat2(.61,.79,-.79,.61)*q*.47+.147).rgb;
        vec3 weights=abs(normalize(faceSlope));
        float mixXZ=smoothstep(-.3,.3,weights.z-weights.x);
        float rock=max(1.-smoothstep(.44,.94,weights.y),smoothstep(.056,.36,-vPlateau.y));
        vec2 faceZ=vPlateau.xy*.83;
        vec2 faceX=vPlateau.zy*.83;
        vec3 face=mix(texture2D(wall,faceX).rgb,texture2D(wall,faceZ).rgb,mixXZ);
        vec3 turf=mix(diffuseColor.rgb,fleck,.19);
        turf=mix(turf,vec3(dot(turf,vec3(.23,.71,.06))),.14);
        turf*=.9+.16*smoothstep(-.11,.16,vPlateau.y);
        float wet=smoothstep(.15,.53,-vPlateau.y);
        diffuseColor.rgb=mix(turf,face*mix(vec3(.92,.9,.98),vec3(.54,.65,.76),wet),rock);
      `,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `
        vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
        mapN.xy*=normalScale;
        vec3 n=normalize(tbn*mapN);
        mat3 tx=getTangentFrame(-vViewPosition,normal,faceX);
        mat3 tz=getTangentFrame(-vViewPosition,normal,faceZ);
        vec3 xN=texture2D(wallN,faceX).xyz*2.-1.;
        vec3 zN=texture2D(wallN,faceZ).xyz*2.-1.;
        normal=normalize(mix(n,mix(tx*xN,tz*zN,mixXZ),rock));
      `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.24,smoothstep(.3,.55,-vPlateau.y));
      `,
          );
    };
  const mesh = new T.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.name = 'Continental shelf';
  return mesh;
}

/** Real radially staggered branch whorls. Each sprays outwards and
 * bends at the tip, leaving a continuous crown from above. */
function cedar(light: boolean) {
  const sprays = light ? 12 : 20;
  const fan: T.BufferGeometry[] = [];
  for (let i = 0; i < sprays; i++) {
    const t = i / (sprays - 1),
      length = 0.382 - 0.196 * t;
    const g = new T.PlaneGeometry(length * 1.1, length, 2, 2);
    const p = g.getAttribute('position'),
      uv = g.getAttribute('uv');
    for (let j = 0; j < p.count; j++) {
      const u = uv.getX(j) * 2 - 1,
        v = uv.getY(j);
      p.setXYZ(
        j,
        p.getX(j),
        0.13 + 0.66 * t + length * v * (0.59 + 0.32 * t + 0.19 * v) - u * u * 0.049,
        length * v * (1 - 0.46 * t) + u * u * 0.04 - 0.02,
      );
    }
    g.rotateY(i * 2.39);
    g.computeVertexNormals();
    fan.push(g);
  }
  const geo = mergeGeometries(fan);
  fan.forEach((g) => g.dispose());
  return geo;
}

function plants(climate: Climate, field: Elevation, grid: Field, seed: number, light: boolean, atlas?: Topography) {
  const biome = new T.Group();
  const next = randomFrom(seed);
  const halfW = grid.cols * 0.5,
    halfD = grid.rows * 0.5;
  const matrix = new T.Matrix4(),
    rotation = new T.Quaternion(),
    angles = new T.Euler(),
    center = new T.Vector3(),
    stretch = new T.Vector3();
  const wet = climate === 'temperate',
    cold = climate === 'cold',
    toxic = climate === 'poison';
  const basalt = new T.IcosahedronGeometry(1, 1);
  const corners = basalt.getAttribute('position');
  for (let i = 0; i < corners.count; i++) {
    const x = corners.getX(i),
      y = corners.getY(i),
      z = corners.getZ(i);
    const r = 1 + 0.205 * Math.sin(x * 5.36 + y * 8.81 + z * 13.9);
    corners.setXYZ(i, r * x + 0.275 * y, Math.min(0.83, r * y), r * z + 0.216 * x);
  }
  basalt.computeVertexNormals();
  const rock = new T.InstancedMesh(
    basalt,
    new T.MeshStandardMaterial({
      roughness: 0.76,
      map: atlas?.rock?.color ?? null,
      normalMap: atlas?.rock?.normal ?? null,
    }),
    510,
  );
  const conifer = (y: number, r: number, h: number) => {
    const g = new T.ConeGeometry(r, h, 8, 2);
    // Asymmetric wind-swept branches share a low-cost prototype.
    const v = g.getAttribute('position');
    for (let i = 0; i < v.count; i++) {
      const n = v.getY(i) + 0.5 * h;
      v.setXYZ(
        i,
        v.getX(i) * (1 + Math.sin(v.getZ(i) * 21) * 0.27) + 0.14 * n,
        n + y,
        v.getZ(i) * (1 + Math.sin(v.getX(i) * 38) * 0.17),
      );
    }
    g.computeVertexNormals();
    return g;
  };
  const mineral=toxic||climate==='hot';
  const fallback=()=>{
    const parts=[conifer(.09,.24,.53),conifer(.32,.204,.48),conifer(.54,.155,.46)];
    const combined=mergeGeometries(parts);
    parts.forEach(g=>g.dispose());
    return combined;
  };
  const geo=mineral?shoreCluster(toxic,seed):atlas?.foliage?cedar(light):fallback();
  const rockSkin=toxic?atlas?.ground:atlas?.rock;
  const exposed=mineral&&rockSkin;
  const canopy = new T.MeshStandardMaterial({
    roughness: 0.92,
    metalness: toxic ? 0.09 : 0.02,
    vertexColors:mineral,
    map:exposed?rockSkin!.color:atlas?.foliage??null,
    normalMap:exposed?rockSkin!.normal:null,
    normalScale:new T.Vector2(.58,.58),
    side: atlas?.foliage ? T.DoubleSide : T.FrontSide,
    alphaTest: atlas?.foliage?.isTexture ? 0.35 : 0,
  });
  const trees = new T.InstancedMesh(geo, canopy, 480);
  const stems = atlas?.foliage
    ? new T.InstancedMesh(
        new T.CylinderGeometry(0.012, 0.029, 0.87, 5, light ? 4 : 6, true).translate(0, 0.435, 0),
        new T.MeshStandardMaterial({ color: 0x493227, roughness: 0.9 }),
        480,
      )
    : undefined;
  const foliage = wet
    ? [0x26402c, 0x354f29, 0x35604c, 0x566332, 0x807135]
    : cold
      ? [0x376066, 0x52757b, 0x6a8e97, 0x93aaad]
      : toxic
        ? [0xbedaca,0xc2edde,0xb7d2ca,0xf3cb99]
        : [0xe3c7b1,0xcacdd6,0xffcbba];
  const stone = wet
    ? [0x716757, 0x4d5053, 0x5e6459]
    : cold
      ? [0x738a98, 0xb7c9d1, 0x8496ab]
      : toxic
        ? [0x574257, 0x685851, 0x454451]
        : [0x683629, 0x984f35, 0x512d28];
  const colors = atlas?.foliage
    ? cold
      ? [0xb3dfe2, 0xe3fbff, 0xd7e9ef]
      : [0x76a09d, 0x98c1a8, 0x728a76, 0xb8a279, 0x87a79c]
    : foliage;
  let j = 0,
    k = 0;
  const stones: { x: number; z: number; matrix: T.Matrix4 }[] = [];
  const roots: { x: number; z: number; height: number; matrix: T.Matrix4 }[] = [];
  for (let i = 0; i < 4500 && k < 480; i++) {
    const x = (next() * 2 - 1) * (halfW + 2.6),
      z = (next() * 2 - 1) * (halfD + 2.6);
    const m = field.margin(x, z),
      y = field.height(x, z);
    if (m < 0.2 || y < -0.72) continue;
    const col = ridge(x * 2.67, z * 2.67 + (seed % 49));
    if (j < 510) {
      const size = 0.014 + next() ** 4 * 0.201 * smooth(m, 0.17, 0.75);
      center.set(x, y - size * 0.18, z);
      stretch.set(size * (0.6 + next()), size * (0.35 + next()), size * (0.68 + next()));
      rotation.setFromEuler(angles.set(next() * 0.6, next() * TAU, next() * 0.4));
      rock.setMatrixAt(j, matrix.compose(center, rotation, stretch));
      stones.push({ x, z, matrix: matrix.clone() });
      rock.setColorAt(
        j++,
        new T.Color(stone[Math.floor(next() * stone.length)]!).lerp(
          new T.Color(0xffffff),
          atlas?.rock ? 0.63 : 0,
        ),
      );
    }
    if (col < (wet ? 0.39 : cold ? 0.49 : toxic ? 0.39 : 0.55) || y < -0.14) continue;
    for (let l = 0; l < (wet ? 6 : toxic ? 4 : 3) && k < 480; l++) {
      const x1 = x + (next() - 0.5) * 0.49,
        z1 = z + (next() - 0.5) * 0.49;
      if (field.margin(x1, z1) < 0.16) continue;
      const y1 = field.height(x1, z1);
      if (y1 < -0.38) continue;
      const h =
        (0.074 + next() ** 1.34 * (wet ? 0.358 : toxic ? 0.24 : cold ? 0.29 : 0.36)) *
        smooth(m, 0.06, 0.45);
      center.set(x1, y1 - h * 0.12, z1);
      stretch.set(h * (0.5 + next() * 0.41), h * (wet ? 1.12 : 1), h * 0.77);
      rotation.setFromEuler(angles.set(next() * 0.12, next() * TAU, (next() - 0.5) * (wet ? 0.26 : 0.79)));
      trees.setMatrixAt(k, matrix.compose(center, rotation, stretch));
      stems?.setMatrixAt(k, matrix);
      roots.push({ x: x1, z: z1, height: stretch.y, matrix: matrix.clone() });
      trees.setColorAt(
        k++,
        new T.Color(colors[Math.floor(next() * colors.length)]!).multiplyScalar(cold?1.7:exposed?toxic?3.7:5.8:1.21),
      );
    }
  }
  rock.count = j;
  trees.count = k;
  if (stems) {
    stems.name = 'trunks';
    stems.receiveShadow = stems.castShadow = true;
    stems.count = k;
    biome.add(stems);
  }
  for (const mesh of [rock, trees]) {
    mesh.receiveShadow = mesh.castShadow = true;
    biome.add(mesh);
  }
  trees.name = mineral ? (toxic ? 'stalks' : 'basalt') : 'crowns';
  const low = mineral ? [] : [true, false].map(woody => undergrowth(grid, field, seed, cold, woody, light));
  const layers = mineral && !toxic ? [] : [
    animateCanopy(trees, stems, seed, wet ? 1.32 : cold ? 1.15 : .66),
    ...low.map(({ mesh }, i) => {
      biome.add(mesh);
      return animateCanopy(mesh, undefined, seed + i + 1, i ? 3.2 : 1.85);
    }),
  ];
  const sway = !layers.length ? undefined : {
    blow(heading: number, gale: number, origin?: { x: number; z: number }) {
      for (const layer of layers) layer.blow(heading, gale, origin);
    },
    tick(seconds: number, still: boolean) { for (const layer of layers) layer.tick(seconds, still); },
    dispose() { for (const layer of layers) layer.dispose(); },
  };
  /** Fell the plants on a gun pad and those that hide it from the camera at
   * rest, which looks down at 26 to 30 degrees from the +x and +z corner.
   * Keep the instance count and order, so they grow back in place. `dug` tells
   * where the ground is lowered: neither plant nor stone stays in the air. */
  function clear(posts: readonly { x: number; z: number }[], dug?: (x: number, z: number) => boolean) {
    const felled = new T.Matrix4().makeScale(0, 0, 0);
    stones.forEach(({ x, z, matrix }, i) => rock.setMatrixAt(i, dug?.(x, z) ? felled : matrix));
    rock.instanceMatrix.needsUpdate = true;
    const prune = (plants: typeof roots, meshes: (T.InstancedMesh | undefined)[]) => {
      plants.forEach(({ x, z, height, matrix }, i) => {
        const hides = dug?.(x, z) || posts.some((p) => {
          const dx = x - p.x, dz = z - p.z;
          const ahead = (dx + dz) / Math.SQRT2, aside = Math.abs(dx - dz) / Math.SQRT2;
          const wide = 0.24 + 0.35 * height;
          return Math.hypot(dx, dz) < wide || (ahead > 0 && ahead < 0.24 + 2 * height && aside < wide);
        });
        for (const mesh of meshes) mesh?.setMatrixAt(i, hides ? felled : matrix);
      });
      for (const mesh of meshes) if (mesh) mesh.instanceMatrix.needsUpdate = true;
    };
    prune(roots, [trees, stems]);
    for (const layer of low) prune(layer.roots, [layer.mesh]);
  }
  return { biome, sway, clear };
}

export function coastline(
  grid: Field,
  climate: Climate,
  seed: number,
  atlas?: Topography,
  settlement?: { x: number; z: number; reach: number },
  light = false,
) {
  const field = reliefField(grid, seed, atlas?.ground.sample, settlement);
  const scenery = new T.Group();
  const { biome, sway, clear } = plants(climate, field, grid, seed, light, atlas);
  const shelf = landscape(grid, climate, seed, field, atlas);
  scenery.add(shelf, biome);
  const ground = shelf.geometry.getAttribute('position') as T.BufferAttribute;
  const rest = Float32Array.from({ length: ground.count }, (_, i) => ground.getY(i));
  let floor: ((x: number, z: number) => number) | undefined;
  const height = (x: number, z: number) => Math.min(field.height(x, z), floor?.(x, z) ?? Infinity);
  const dug = (x: number, z: number) => !!floor && floor(x, z) < field.height(x, z) - 0.02;
  const roam = () => climate === 'temperate' || climate === 'cold'
    ? wildlife(seed, { height, margin: (x, z) => (dug(x, z) ? 0 : field.margin(x, z)) }, grid.cols, grid.rows, climate === 'cold')
    : undefined;
  let herd = roam();
  if (herd) scenery.add(herd.root);
  const debris = stormDebris(grid.cols, grid.rows, seed, climate, light);
  scenery.add(debris.root);
  return {
    scenery, sway,
    get herd() { return herd; },
    height,
    clear: (posts: readonly { x: number; z: number }[]) => clear(posts, dug),
    /** Lowers the shore under a structure, or gives it back. The herd learns its
     * paths again, so that no animal walks through a pile. */
    dig(next?: (x: number, z: number) => number) {
      if (!next && !floor) return;
      floor = next;
      for (let i = 0; i < ground.count; i++)
        ground.setY(i, Math.min(rest[i]!, floor?.(ground.getX(i), ground.getZ(i)) ?? Infinity));
      ground.needsUpdate = true;
      shelf.geometry.computeVertexNormals();
      if (herd) disposeTree(herd.root);
      herd = roam();
      if (herd) scenery.add(herd.root);
    },
    weather(look: SkyLook, phase: number, seconds: number, still: boolean, origin?: { x: number; z: number }) {
      // The sky already holds the phase when still. No second clock or
      // catch-up offset when a view is resumed.
      sway?.blow(look.heading, look.gale, origin);
      sway?.tick(phase, false);
      herd?.tick(seconds, still, look.roost, look.heading);
      debris.tick(phase, still, look);
    },
  };
}
