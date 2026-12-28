/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { RoadMap, Site } from './streetTypes';
import type { SkyLook } from './sky/skyLook';
import { GUST_RATE, windPulse } from './sky/wind';

type Weather = Pick<SkyLook, 'heading' | 'gale' | 'shelter'>;

/** A foot stop seen from the road. Local X runs between junctions, Z points
 * away from the vehicles. The surface of the pavement is the local zero. */
function stop() {
  const parts: T.BufferGeometry[] = [];
  function add(shape: T.BufferGeometry, tint: number, role: number, foot = 0) {
    const n = shape.getAttribute('position').count;
    const colour = new T.Color(tint);
    const paint = new T.BufferAttribute(new Float32Array(n * 3), 3);
    const flex = new T.BufferAttribute(new Float32Array(n * 2), 2);
    for (let i = 0; i < n; i++) {
      paint.setXYZ(i, colour.r, colour.g, colour.b);
      flex.setXY(i, role, foot);
    }
    parts.push(shape.setAttribute('color', paint).setAttribute('kerbPart', flex));
  }
  for (const sign of [-1, 1]) {
    add(new T.BoxGeometry(.004, .092, .004).translate(.075 * sign, .046, .056), 0x383c44, 0);
    // Each uniform has a different colour, with boots and a pale hard hat.
    add(new T.BoxGeometry(.01, .014, .011).translate(0, .019, .048), sign < 0 ? 0x328c99 : 0xe09242, sign);
    add(new T.SphereGeometry(.005, 6, 4).translate(0, .03, .048), 0xffe6bc, sign);
    for (const leg of [-1, 1])
      add(new T.BoxGeometry(.004, .014, .004).translate(0, .007, .048 + leg * .003), 0x273342, sign, leg);
  }
  for (let i = -3; i <= 3; i++) {
    const panel = new T.BoxGeometry(.024, .002, .05, 2, 1, 3).rotateX(-.2);
    add(panel.translate(i * .024, .057, .035), i % 2 ? 0xd98937 : 0xffdead, 2);
  }
  const cable = new T.QuadraticBezierCurve3(
    new T.Vector3(-.075, .092, .056), new T.Vector3(0, .059, .056), new T.Vector3(.075, .092, .056),
  );
  add(new T.TubeGeometry(cable, 10, .0016, 4), 0x262b35, 3);
  const geometry = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return geometry;
}

/** One draw for the stops, their free canvas edges, slack cable and walkers.
 * Only exterior kerbs can take a shelter. Thin the row on small devices. */
export function streetShelter(roads: RoadMap, sites: readonly Site[], light: boolean) {
  const kerbs: T.Matrix4[] = [];
  const occupied = new Set(sites.map(s => s.x + ',' + s.z));
  const inside = (x: number, z: number) => occupied.has(x + ',' + z);
  for (const { from, to } of roads.lanes) {
    const x = (to.x + from.x) / 2, z = (to.z + from.z) / 2;
    const dx = to.x - from.x, dz = to.z - from.z;
    const right = inside(x - dz / 2, z + dx / 2);
    if (right && inside(x + dz / 2, z - dx / 2)) continue;
    const turn = Math.atan2(-dz, dx) + (right ? Math.PI : 0);
    kerbs.push(new T.Matrix4().makeRotationY(turn).setPosition(x, .024, z));
  }
  const stride = Math.max(light ? 4 : 2, Math.ceil(kerbs.length / (light ? 6 : 14)));
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
  const root = new T.InstancedMesh(stop(), material, Math.ceil(kerbs.length / stride));
  root.name = 'kerb-shelters';
  root.raycast = () => {};
  root.frustumCulled = false;
  root.receiveShadow = true;
  root.visible = root.count > 0;
  for (let i = 0; i < root.count; i++) root.setMatrixAt(i, kerbs[i * stride]!);
  const uniforms = {
    kerbTime: { value: new T.Vector2() }, kerbWind: { value: new T.Vector3(1, 0, 0) },
    kerbShelter: { value: 0 }, kerbOccupied: { value: 0 },
  };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `attribute vec2 kerbPart;
      uniform vec2 kerbTime;
      uniform vec3 kerbWind;
      uniform float kerbOccupied,kerbShelter;
      ${windPulse}
      ` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec2 centre=instanceMatrix[3].xz;
      float role=kerbPart.x;
      if(abs(role)==1.) {
        float a=kerbTime.x*.62831853+dot(centre,vec2(4.1,2.7))+role;
        float stride=sin(a*16.)*(1.-kerbShelter);
        float walk=.17+.155*sin(a);
        transformed.x+=role*mix(walk,.023,kerbShelter);
        float stepSize=stride*kerbPart.y;
        transformed.x+=.006*stepSize*(1.-smoothstep(.0,.014,position.y));
        transformed.y+=.003*max(0.,stepSize);
        transformed=mix(vec3(0.,0.,.048),transformed,kerbOccupied);
      } else if(role>=2.) {
        float gust=windPulse(centre,kerbWind.xy,kerbTime.y);
        vec2 local=vec2(dot(instanceMatrix[0].xz,kerbWind.xy),dot(instanceMatrix[2].xz,kerbWind.xy));
        float pressure=kerbWind.z*(.5+.5*gust);
        if(role==2.) {
          float loose=1.-smoothstep(.009,.055,position.z);
          transformed.y+=loose*pressure*(.009+.004*sin(position.x*85.-kerbTime.x*7.539822));
          transformed.xz+=.006*loose*pressure*local;
        } else {
          float slack=1.-smoothstep(.003,.073,abs(position.x));
          transformed.xz+=.018*slack*pressure*local;
          transformed.y+=.009*slack*pressure;
        }
      }`);
  };
  return {
    root,
    tick(seconds: number, still: boolean, busy: boolean, look?: Weather) {
      if (!still) uniforms.kerbTime.value.set(seconds, seconds * GUST_RATE);
      const heading = look?.heading ?? 0;
      uniforms.kerbWind.value.set(Math.cos(heading), Math.sin(heading), look?.gale ?? 0);
      uniforms.kerbShelter.value = look?.shelter ?? 0;
      uniforms.kerbOccupied.value = busy ? 1 : 0;
    },
  };
}
