/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { motionSignal } from '../../access/motionSignal';
/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { rotary } from './rotary';
import { toggle } from './switchgear';
import { fader } from './fader';
import { createRenderer } from './renderer';

const parts = { rotary, toggle, fader };
export type Mechanism = keyof typeof parts;
const resolution = 176;

/**
 * One tiny off-screen WebGL drawing surface for the whole bridge. Copy
 * only the frames that move. An instrument that stays put has no RAF,
 * no WebGL framebuffer and no independent copy of the geometry.
 */
class Panel {
  private renderer: T.WebGLRenderer;
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 12);
  private scene = new T.Scene();
  private models = new Map<Mechanism, ReturnType<typeof rotary>>();
  private cache = new Map<string, HTMLCanvasElement>();
  constructor() {
    this.renderer = createRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.setSize(resolution, resolution, false);
    this.renderer.setClearColor(0, 0);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.09;
    this.camera.position.set(0, 0, 6);
    this.scene.add(new T.HemisphereLight(0xfffaff, 0xacc6df, 1.18));
    const key = new T.DirectionalLight(0xffe6c6, 3.8);
    key.position.set(-2, 4, 4);
    const rim = new T.DirectionalLight(0xbbe8ff, 3);
    rim.position.set(3, 1, 0.8);
    const accent = new T.DirectionalLight(0xfde5c6, 0.82);
    accent.position.set(0, -2, 3);
    this.scene.add(key, rim, accent);
  }
  instrument(root:T.Object3D,canvas:HTMLCanvasElement) {
    if(this.renderer.getContext().isContextLost())return false;
    const target=canvas.getContext('2d');
    if(!target)return false;
    this.models.forEach(model=>{model.base.visible=model.moving.visible=false;});
    this.scene.add(root);
    try{
      this.renderer.render(this.scene,this.camera);
      target.clearRect(0,0,resolution,resolution);
      target.drawImage(this.renderer.domElement,0,0);
      return true;
    }finally{
      this.scene.remove(root);
    }
  }
  draw(which: Mechanism, fraction: number, canvas: HTMLCanvasElement) {
    if (this.renderer.getContext().isContextLost()) return false;
    const steps = which === 'rotary' ? 270 : which === 'toggle' ? 16 : 1;
    const position = which === 'fader' ? 0 : Math.round(fraction * steps);
    const key = which + position;
    let copy = this.cache.get(key);
    if (!copy) {
      let model = this.models.get(which);
      if (!model) {
        model = parts[which]();
        this.models.set(which, model);
        this.scene.add(model.base, model.moving);
      }
      this.models.forEach((v, id) => {
        v.base.visible = v.moving.visible = id === which;
      });
      if (which === 'toggle') model.moving.rotation.x = (0.5 - position / steps) * 1.36;
      if (which === 'rotary') model.moving.rotation.z = (0.5 - position / steps) * Math.PI * 1.5;
      this.renderer.render(this.scene, this.camera);
      copy = document.createElement('canvas');
      copy.width = copy.height = resolution;
      const ctx = copy.getContext('2d');
      if (!ctx) return false;
      ctx.drawImage(this.renderer.domElement, 0, 0);
      if (this.cache.size >= 48) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key, copy);
    }
    const target = canvas.getContext('2d');
    if (!target) return false;
    target.clearRect(0, 0, resolution, resolution);
    target.drawImage(copy, 0, 0);
    return true;
  }
  dispose() {
    this.scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      if (obj instanceof T.InstancedMesh) obj.dispose();
      obj.geometry.dispose();
      for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) mat.dispose();
    });
    this.cache.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

let panel: Panel | null | undefined;
let users = 0;
let idle = 0;
function acquire(canvas: HTMLCanvasElement) {
  clearTimeout(idle);
  users++;
  canvas.width = canvas.height = resolution;
  try {
    if (panel === undefined) panel = new Panel();
  } catch {
    panel = null;
  }
}
function release(){
  if (--users === 0)
    idle = window.setTimeout(() => {
      if (users) return;
      panel?.dispose();
      panel = undefined;
    }, 6000);
}
export function displayInstrument(canvas:HTMLCanvasElement){
  acquire(canvas);
  return {draw:(root:T.Object3D)=>panel?.instrument(root,canvas)??false,unmount:release};
}
export function mountPart(canvas: HTMLCanvasElement, part: Mechanism) {
  acquire(canvas);
  let frame = 0;
  let previous: number | undefined;
  const motion = motionSignal();
  function render(fraction: number) {
    previous = fraction;
    if (panel?.draw(part, fraction, canvas)) canvas.dataset.rendered = 'true';
    else delete canvas.dataset.rendered;
  }
  return {
    set(value: number) {
      cancelAnimationFrame(frame);
      const start = previous;
      const end = T.MathUtils.clamp(value, 0, 1);
      if (part !== 'toggle' || start === undefined || start === end || motion.matches) {
        render(end);
        return;
      }
      const then = performance.now();
      const advance = (now: number) => {
        const t = T.MathUtils.smoothstep(now - then, 0, 116);
        render(T.MathUtils.lerp(start, end, t));
        if (t < 1) frame = requestAnimationFrame(advance);
      };
      frame = requestAnimationFrame(advance);
    },
    unmount() {
      cancelAnimationFrame(frame);
      release();
    },
  };
}
