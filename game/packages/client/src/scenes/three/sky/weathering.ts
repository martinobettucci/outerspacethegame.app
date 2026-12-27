/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
import * as T from 'three';

/** Wet and white ground, on every lit material of a view: the soil, the roads,
 * the roofs and the craft. The same few numbers move them all. The gleam of the
 * sun on a pane or a wet roof has a ceiling, lower under the clouds: the sun
 * crosses every angle in a day and would burn a white hole in the picture. At
 * night the small gleams of the roofs stay, they draw the buildings.
 * `noise` is the cloud field of the air pass: its patches of several sizes come
 * from one reading a pixel, for every material and every overlap. */
export function weathering(noise: T.IUniform<T.Texture | null> = { value: null }) {
  const uniforms = { skyNoise: noise, skyWet: { value: 0 }, skySnow: { value: 0 }, skyChill: { value: new T.Color(0.74, 0.83, 0.93) }, skyGleam: { value: 1.5 } };
  const hooks = new WeakSet<object>(), keys = new WeakSet<object>();
  function dress(root: T.Object3D) {
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        // The library may repaint a material after this. Its new hook is then taken up again.
        if (!(m instanceof T.MeshStandardMaterial) || hooks.has(m.onBeforeCompile)) continue;
        const before = m.onBeforeCompile;
        const key = (keys.has(m.customProgramCacheKey) ? before.toString() : m.customProgramCacheKey()) + (m.transparent ? '|pane' : '|sky');
        const hook: typeof before = function (this: T.Material, shader, renderer) {
          before.call(this, shader, renderer);
          Object.assign(shader.uniforms, uniforms);
          shader.fragmentShader = 'uniform float skyGleam;\n' + shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
            {vec3 gleam=reflectedLight.directSpecular;
            reflectedLight.directSpecular=gleam/(1.+max(gleam.r,max(gleam.g,gleam.b))/skyGleam);}`);
          if (m.transparent) return;
          shader.vertexShader = 'varying vec3 vSkyAt;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
            vec4 skyAt=vec4(transformed,1.);
            #ifdef USE_INSTANCING
              skyAt=instanceMatrix*skyAt;
            #endif
            vSkyAt=(modelMatrix*skyAt).xyz;`);
          shader.fragmentShader = `varying vec3 vSkyAt;uniform float skyWet,skySnow;uniform vec3 skyChill;uniform sampler2D skyNoise;
            ` + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            if(skyWet+skySnow>.004){
              float up=dot(normal,viewMatrix[1].xyz);
              float patchy=clamp(.5+1.25*(texture2D(skyNoise,vSkyAt.xz*.78).r-.5),0.,1.);
              float pool=skyWet*smoothstep(.55,.93,up)*smoothstep(.66-.18*skyWet,.8-.14*skyWet,patchy);
              diffuseColor.rgb*=1.-skyWet*(.26+.26*smoothstep(.1,.8,up));
              roughnessFactor=mix(max(min(.46,roughnessFactor),roughnessFactor*(1.-.3*skyWet)),.34,pool);
              float lie=smoothstep(.42,.86,up+.34*(patchy-.5))*smoothstep(1.-.94*skySnow,1.36-.94*skySnow,patchy*.72+.28*up);
              diffuseColor.rgb=mix(diffuseColor.rgb,skyChill*(.42+.26*patchy),.84*lie);
              roughnessFactor=mix(roughnessFactor,.9,lie);
              metalnessFactor*=1.-.92*lie;
            }`);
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
    /** `veil`: clouds in front of the sun, none at night. */
    set(wet: number, snow: number, veil: number) {
      uniforms.skyWet.value = wet;
      uniforms.skySnow.value = snow;
      uniforms.skyGleam.value = 1.5 - 1.25 * veil;
    },
  };
}
