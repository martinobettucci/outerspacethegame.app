/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 (air over a ground) */
/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { motionSignal } from '../../access/motionSignal';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { airGLSL, type AirPass } from './sky/airPass';
import { acquisitionLoss, directSignal } from './pictureSignal';

const fullFrame = `varying vec2 coord;
void main(){
  coord=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`;

// Downsample emissive texels before blurring. A dark surface does not
// produce a halo, even when it fills most of the picture.
const lights = `uniform sampler2D image;
uniform vec2 pixel;
uniform float threshold;
varying vec2 coord;
vec3 hot(vec2 uv) {
  vec3 c=texture2D(image,uv).rgb;
  float l=max(c.r,max(c.g,c.b));
  return c*smoothstep(.72*threshold,1.42*threshold,l);
}
void main() {
  vec2 stepUV=pixel*.78;
  vec3 a=hot(coord+stepUV)+hot(coord-stepUV);
  stepUV.y=-stepUV.y;
  a+=hot(coord+stepUV)+hot(coord-stepUV);
  gl_FragColor=vec4(a*.25,1.);
}`;

const diffuse = `uniform sampler2D image;
uniform vec2 stepUV;
varying vec2 coord;
void main(){
  vec3 b=texture2D(image,coord).rgb*.227;
  b+=(texture2D(image,coord+stepUV*1.3846).rgb+
      texture2D(image,coord-stepUV*1.3846).rgb)*.3162;
  b+=(texture2D(image,coord+stepUV*3.2307).rgb+
      texture2D(image,coord-stepUV*3.2307).rgb)*.0703;
  gl_FragColor=vec4(b,1.);
}`;

const develop = `uniform sampler2D image, bloom, zBuffer;
uniform vec2 pixel;
uniform float exposure, halation, directFeed, clock, syncLoss, nearClip, farClip, aperture;
varying vec2 coord;
#ifdef AIR
${airGLSL}
#endif
float signal(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.103,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float gap(vec2 uv,float z) {
  float depth=texture2D(zBuffer,uv).r;
  float delta=(z-depth)*(farClip-nearClip);
  return smoothstep(.001,.018,delta)*(1.-smoothstep(.028,.44,delta));
}
float contact(vec2 p) {
  if(aperture<=.0)return 1.;
  float z=texture2D(zBuffer,p).r;
  if(z>.99998)return 1.;
  vec2 stepUV=vec2(1.,.32)*pixel*aperture;
  float sum=0.;
  // Near-field ambient occlusion on an orthographic depth buffer.
  for(int i=0;i<5;i++){
    sum+=gap(p+stepUV,z)+gap(p-stepUV,z);
    stepUV=mat2(-.943,1.102,-1.102,-.943)*stepUV;
  }
  return 1.-min(.47,.092*sum);
}
vec3 film(vec3 x){
  // Fitted ACES response. Compress highlights before the phosphor mask.
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
void main(){
  vec2 uv=coord, xy=coord*2.-1.;
  float signalGain=1.-directFeed;
  float row=gl_FragCoord.y;
  float band=fract(uv.y+clock*1.75);
  float loss=syncLoss*signalGain*(1.-smoothstep(.005,.055,abs(band-.46)));
  float tear=signal(vec2(floor(row/4.),floor(clock*26.)))-.5;
  uv.x=clamp(uv.x+.018*loss*tear,0.,1.);
  #ifdef AIR
    uv=airBend(uv);
  #endif
  vec4 c=texture2D(image,uv);
  vec2 fringe=xy*dot(xy,xy)*pixel*.52*signalGain;
  fringe.x+=loss*.003;
  if(signalGain>.5){
    c.r=texture2D(image,uv+fringe).r;
    c.b=texture2D(image,uv-fringe).b;
  }
  vec3 b=texture2D(bloom,uv).rgb;
  vec3 body=c.rgb*contact(uv);
  #ifdef AIR
    body=airOver(body,uv);
  #endif
  vec3 light=max(vec3(0.),body+b*halation);
  // Additive coronas may have alpha > 1 in an HDR target.
  float alpha=clamp(max(c.a,max(light.r,max(light.g,light.b))*1.13),0.,1.);
  if(alpha<.001) { gl_FragColor=vec4(0.);return; }
  vec3 result=film(light*exposure/max(.24,alpha));
  if(signalGain>.5) {
    float grain=signal(floor(gl_FragCoord.xy)+mod(floor(clock*17.),128.))-.5;
    float mask=1.-.058*(1.+cos(2.0944*row));
    vec3 subpixel=vec3(1.)-.023*(1.+sin(gl_FragCoord.x*2.0944+vec3(0.,2.094,4.189)));
    float vignette=1.-.105*pow(dot(xy,xy)*.68,1.62);
    float textureGain=.00125+.006*smoothstep(.002,.12,max(result.r,max(result.g,result.b)));
    result=result*mask*subpixel*vignette*1.061+(textureGain+loss*.4)*grain+.0011;
  }
  gl_FragColor=vec4(max(vec3(0.),result),alpha);
  #include <colorspace_fragment>
  gl_FragColor.rgb*=alpha;
}`;

/** Rendering and picture treatment have separate lifetimes from the game
 * clock. Direct signal always retains physically based light and contact. */
export class Picture {
  private image: T.WebGLRenderTarget;
  private soft: T.WebGLRenderTarget;
  private horizontal: T.WebGLRenderTarget;
  private hot: T.ShaderMaterial;
  private scatter: T.ShaderMaterial;
  private grade: T.ShaderMaterial;
  private quad = new FullScreenQuad();
  private pixel = new T.Vector2();
  private radius = new T.Vector2();
  private direct = directSignal();
  private motion = motionSignal();
  private acquired = performance.now();
  private switch = (e: Event) => {
    this.direct = (e as CustomEvent<boolean>).detail;
    this.acquired = performance.now();
    this.invalidate();
  };
  private readonly resizeBloom = T.MathUtils.clamp;
  constructor(
    private renderer: T.WebGLRenderer,
    private opts: {
      studio?: boolean;
      recorded?: boolean;
      exposure?: number;
      bloom?: number;
      contact?: number;
      samples?: number;
      /** Clouds, mist and dust over a ground, drawn in the last pass. */
      air?: AirPass;
    } = {},
    private invalidate: () => void = () => {},
  ) {
    const hdr = !!renderer.extensions.get('EXT_color_buffer_float');
    const type = hdr ? T.HalfFloatType : T.UnsignedByteType;
    this.image = new T.WebGLRenderTarget(1, 1, {
      type,
      samples: Math.min(renderer.capabilities.maxSamples, opts.samples ?? 2),
    });
    this.image.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
    this.soft = new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
    this.horizontal = this.soft.clone();
    const shader = (fragmentShader: string, values: Record<string, unknown>) =>
      new T.ShaderMaterial({
        vertexShader: fullFrame,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        blending: T.NoBlending,
        uniforms: Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value }])),
      });
    this.hot = shader(lights, {
      pixel: this.pixel,
      image: this.image.texture,
      threshold: hdr ? 1.13 : 0.8,
    });
    this.scatter = shader(diffuse, { image: this.soft.texture, stepUV: this.radius });
    this.grade = shader(develop, {
      pixel: this.pixel,
      image: this.image.texture,
      bloom: this.soft.texture,
      zBuffer: this.image.depthTexture,
      exposure: opts.exposure ?? 0.85,
      halation: opts.bloom ?? 0.35,
      directFeed: 1,
      clock: 0,
      syncLoss: 0,
      nearClip: 0,
      farClip: 1,
      aperture: opts.contact ?? 1.6,
    });
    if (opts.air) {
      this.grade.defines = { AIR: 1 };
      Object.assign(this.grade.uniforms, opts.air.uniforms);
    }
    if (!opts.studio) window.addEventListener('atg-picture', this.switch);
  }
  draw(scene: T.Scene, camera: T.OrthographicCamera | T.PerspectiveCamera, now = performance.now()) {
    const renderer = this.renderer,
      w = renderer.domElement.width,
      h = renderer.domElement.height;
    if (w < 1 || h < 1) return;
    const bw = Math.max(1, Math.ceil(w / 3)),
      bh = Math.max(1, Math.ceil(h / 3));
    this.image.setSize(w, h);
    this.soft.setSize(bw, bh);
    this.horizontal.setSize(bw, bh);
    this.pixel.set(1 / w, 1 / h);
    const target = renderer.getRenderTarget();
    renderer.setRenderTarget(this.image);
    renderer.render(scene, camera);
    this.quad.material = this.hot;
    renderer.setRenderTarget(this.soft);
    this.quad.render(renderer);
    const r = this.resizeBloom(h / 480, 0.67, 2.1);
    this.quad.material = this.scatter;
    this.scatter.uniforms.image!.value = this.soft.texture;
    this.radius.set(r / bw, 0);
    renderer.setRenderTarget(this.horizontal);
    this.quad.render(renderer);
    this.scatter.uniforms.image!.value = this.horizontal.texture;
    this.radius.set(0, r / bh);
    renderer.setRenderTarget(this.soft);
    this.quad.render(renderer);
    const u = this.grade.uniforms;
    u.nearClip!.value = camera.near;
    u.farClip!.value = camera instanceof T.PerspectiveCamera ? camera.near + 16 : camera.far;
    u.directFeed!.value = this.opts.studio || this.direct ? 1 : 0;
    u.clock!.value = this.motion.matches ? 0 : (now % 600000) * 0.001;
    u.syncLoss!.value = acquisitionLoss(now, this.acquired, this.motion.matches || !!this.opts.recorded);
    this.opts.air?.see(camera);
    this.quad.material = this.grade;
    renderer.setRenderTarget(target);
    this.quad.render(renderer);
  }
  dispose() {
    window.removeEventListener('atg-picture', this.switch);
    this.quad.dispose();
    for (const res of [this.image, this.soft, this.horizontal, this.hot, this.scatter, this.grade])
      res.dispose();
  }
}
