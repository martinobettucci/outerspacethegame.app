/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
import * as T from 'three';

import type { SkyLook } from './skyLook';
import { bendCrop, plantWeights } from './cropWind';

type Finish = 'soil' | 'leaves' | 'road' | 'solid';

function finishOf(mesh: T.Mesh): Finish {
  if (mesh.geometry.hasAttribute('basin')) return 'soil';
  if (mesh.userData.skin === 'road-asphalt') return 'road';
  if (['crowns', 'stalks', 'shrubs', 'grass'].includes(mesh.name)) return 'leaves';
  return 'solid';
}

const plot = 'uniform mat4 skyFrame;\n';

/** Positions remain in the coordinates of the island even in a scaled field.
 * Rain and melt expose the same patches in reverse order. */
function surface(kind: Finish) {
  const soil = kind === 'soil', leaf = kind === 'leaves', road = kind === 'road';
  return `
  if(skyWet+skySnow+skySand+skyRain>.001) {
    float up = dot(normal,viewMatrix[1].xyz);
    vec3 at = vSkyAt.xyz;
    vec2 grain = texture2D(skyNoise,at.xz*.78+at.y*.18).rg;
    float patchy = clamp(.5+1.6*(grain.r-.5),0.,1.);
    float flatness = smoothstep(.54,.91,up);
    if(skyWet+skyRain>.001){
      float wet = max(skyWet,skyRain*.42);
      float bowl = ${soil ? 'vSkyAt.w*.78+patchy*.22' : road ? 'patchy*.55+grain.g*.45' : '0.'};
      float pool = flatness*smoothstep(.94-.57*wet,1.04-.57*wet,bowl)*smoothstep(.0,.32,wet);
      diffuseColor.rgb *= 1.-wet*(.21+.32*flatness);
      roughnessFactor = mix(roughnessFactor,min(roughnessFactor,.29),wet);
      roughnessFactor = mix(roughnessFactor,.14,pool);
      // A skylight in the low points, even when the sun is behind cloud.
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.11,.18,.23),.63*pool);
      normal = normalize(mix(normal,viewMatrix[1].xyz,.74*pool));
      ${leaf ? '' : `
      if(skyRain>.001){
        // Narrow streams on steep faces and the lips of the pavement.
        float edge = 1.-smoothstep(.05,.46,abs(up));
        float thread = dot(at.xz,vec2(13.,11.))+.37*grain.g;
        float spacing = max(.013,fwidth(thread));
        float distanceToRun = abs(fract(thread+.5)-.5);
        float rivulet = (1.-smoothstep(.043-.45*spacing,.067+.45*spacing,distanceToRun))
                      * (1.-smoothstep(.24,.56,spacing));
        float drop = smoothstep(.08,.98,cos(39.*at.y+skyTime*7.539822+thread*.2));
        float run = skyRain*edge*rivulet*(.24+.76*drop);
        diffuseColor.rgb += run*vec3(.11,.16,.19);
        roughnessFactor = mix(roughnessFactor,.17,run);
      }`}
    }
    if(skySnow>.001){
      float face = ${leaf ? 'max(up,.52+.26*vSkyAt.w)' : 'up'};
      float ledge = smoothstep(.28,.78,face+.25*(grain.g-.5));
      float cap = .68*patchy+.32*clamp(face,0.,1.);
      float lie = ledge*smoothstep(.98-.96*skySnow,1.18-.96*skySnow,cap);
      diffuseColor.rgb = mix(diffuseColor.rgb,skyChill*(.53+.24*patchy),.93*lie);
      roughnessFactor = mix(roughnessFactor,.91,lie);
      metalnessFactor *= 1.-.94*lie;
    }
    if(skySand>.001){
      float lee = dot(normal,mat3(viewMatrix)*vec3(skyWind.x,0.,skyWind.y));
      float top = skySand*(.086+.113*grain.g+.056*patchy+.043*lee);
      float bank = (1.-smoothstep(top-.035,top+.018,at.y))*smoothstep(-.18,-.045,at.y);
      // Only a steep face can hold a bank. Leave gaps across flat paving
      // and anchor the fine ridges to the ground as the wind turns.
      float steep = 1.-smoothstep(.16,.76,abs(up));
      float ripple = sin(dot(at.xz,vec2(8.,23.))+5.*grain.g);
      float grit = smoothstep(.96-.63*skySand,1.09-.63*skySand,patchy+.11*ripple);
      float dust = smoothstep(0.,.26,skySand)*max(bank*steep,.57*flatness*grit);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.62,.324,.119)*(.78+.36*grain.g),.92*dust);
      metalnessFactor *= 1.-.91*dust;
      roughnessFactor = mix(roughnessFactor,.95,dust);
    }
  }`;
}

/** One set of uniforms for a whole view. Preserve each material's own shader
 * (including terrain maps, foliage, markings and the library's late repaint). */
export function weathering(noise: T.IUniform<T.Texture | null> = { value: null }, frame = new T.Matrix4()) {
  const uniforms = {
    skyNoise: noise, skyFrame: { value: frame }, skyWind: { value: new T.Vector3() }, skyTime: { value: 0 },
    skyWet: { value: 0 }, skySnow: { value: 0 }, skyRain: { value: 0 }, skySand: { value: 0 },
    skyChill: { value: new T.Color(.74, .83, .93) }, skyGleam: { value: 1.5 },
  };
  const hooks = new WeakSet<object>(), keys = new WeakSet<object>();
  function dress(root: T.Object3D) {
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!(m instanceof T.MeshStandardMaterial) || hooks.has(m.onBeforeCompile)) continue;
        const before = m.onBeforeCompile;
        const kind = finishOf(o);
        const crops = !m.transparent && plantWeights(o);
        if (crops && !o.customDepthMaterial) {
          const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
          depth.onBeforeCompile = shader => {
            Object.assign(shader.uniforms, uniforms);
            shader.vertexShader = plot + bendCrop(shader.vertexShader);
          };
          o.customDepthMaterial = depth;
          o.geometry.addEventListener('dispose', () => depth.dispose());
        }
        const key = (keys.has(m.customProgramCacheKey) ? before.toString() : m.customProgramCacheKey())
          + (m.transparent ? '|pane' : '|sky-' + kind + (crops ? '-crop' : ''));
        const hook: typeof before = function (this: T.Material, shader, renderer) {
          before.call(this, shader, renderer);
          Object.assign(shader.uniforms, uniforms);
          shader.fragmentShader = 'uniform float skyGleam;\n' + shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
            {vec3 gleam=reflectedLight.directSpecular;
            reflectedLight.directSpecular=gleam/(1.+max(gleam.r,max(gleam.g,gleam.b))/skyGleam);}`);
          if (m.transparent) return;
          const weight = kind === 'soil' ? 'basin' : kind === 'leaves' ? 'position.y' : '0.';
          const vertex = crops ? bendCrop(shader.vertexShader) : shader.vertexShader;
          shader.vertexShader = plot + (kind === 'soil' ? 'attribute float basin;\n' : '')
            + 'varying vec4 vSkyAt;\n' + vertex.replace('#include <project_vertex>', `#include <project_vertex>
            vec4 skyAt=vec4(transformed,1.);
            #ifdef USE_INSTANCING
              skyAt=instanceMatrix*skyAt;
            #endif
            vSkyAt=vec4((skyFrame*modelMatrix*skyAt).xyz,${weight});`);
          shader.fragmentShader = `varying vec4 vSkyAt;
            uniform float skyWet,skySnow,skySand,skyRain,skyTime;
            uniform vec3 skyChill,skyWind;
            uniform sampler2D skyNoise;
            ` + shader.fragmentShader.replace('#include <emissivemap_fragment>',
              '#include <emissivemap_fragment>\n' + surface(kind));
        };
        hooks.add(hook);
        m.onBeforeCompile = hook;
        m.customProgramCacheKey = () => key;
        keys.add(m.customProgramCacheKey);
        m.needsUpdate = true;
      }
    });
  }
  return {
    dress,
    apply(look: SkyLook, seconds: number) {
      uniforms.skyWet.value = look.wet;
      uniforms.skySnow.value = look.snow;
      uniforms.skySand.value = look.sand;
      uniforms.skyRain.value = look.rain;
      uniforms.skyTime.value = seconds;
      uniforms.skyWind.value.set(Math.cos(look.heading), Math.sin(look.heading), look.gale);
      uniforms.skyGleam.value = 1.5 - 1.25 * look.cover * look.day;
    },
  };
}
