/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228
import { pictureDensity } from '../desktopPage/density';
import { gameNow } from '../hooks/devClock';
import * as T from 'three';
import { motionSignal } from '../access/motionSignal';
import type { AudioManager } from '../audio/audioManager';
import { Picture } from '../scenes/three/picture';
import { createRenderer } from '../scenes/three/renderer';
import { SurfaceLibrary } from '../scenes/three/surfaces';
import { Matter } from '../scenes/three/sideview/matter';
import { Pace } from '../scenes/three/sideview/pace';
import { deviceOf, firstGrade, Governor, grades } from '../scenes/three/sideview/quality';
import type { Entry, Place } from './layout';
import type { Deck } from './manifest';
import { UpperWorks } from './model';
import { DeckSpace } from './optics';
import { emissions } from './sound';

type Events = {
  choose: (p: Place) => void;
  hover: (id?: string) => void;
  opened: () => void;
  failed: () => void;
};
export type DeckPicture = ReturnType<typeof openPicture>;

/** Lifetime of one eyepiece. Keep the last complete frame on screen while the
 * kit assembles a changed manifest. No animation runs behind another tab. */
export function openPicture(
  mount: HTMLElement, deck: Deck, selected: Entry, manager: AudioManager, events: Events,
) {
  // A constructor can fail before the caller receives its dispose key.
  // Release even a partial picture, in reverse order of acquisition.
  const exits: (() => void)[] = [];
  const leave = () => { while (exits.length) exits.pop()!(); };
  try { return attach(mount, deck, selected, manager, events, exits, leave); }
  catch (error) { leave(); throw error; }
}

function attach(
  mount: HTMLElement, deck: Deck, selected: Entry, manager: AudioManager, events: Events,
  exits: (() => void)[], leave: () => void,
) {
  function own<T extends { dispose: () => void }>(resource: T) {
    exits.push(() => resource.dispose());
    return resource;
  }
  const renderer = createRenderer({ powerPreference: 'high-performance' });
  exits.push(() => { renderer.dispose(); renderer.forceContextLoss(); });
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  const governor = new Governor(firstGrade(deviceOf(renderer.getContext())));
  const scene = new T.Scene();
  const movement = motionSignal();
  const end = new AbortController();
  const options = { signal: end.signal };
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.info.autoReset = false;
  let closed = false, drawing = false, dirty = true, started = false, editing = false, sized = false;
  let alarm: ReturnType<typeof setTimeout> | undefined;
  let last = 0, listen = 0, frame = 0, n = 0, revision = deck, current = selected;
  const waiting: (() => void)[] = [];
  const pace = new Pace(() => !closed);
  const lens = own(new Picture(renderer, {
    bloom: 0.35, exposure: 0.96, contact: 1.55, samples: Math.min(2, grades[governor.grade].samples),
  }, paint));
  const library = own(new SurfaceLibrary(scene, paint));
  const works = own(new UpperWorks(new Matter(), (group) => library.finish(group)));
  const space = own(new DeckSpace(scene, works, paint)), { rig } = space;
  const sun = scene.children.find((o): o is T.DirectionalLight => o instanceof T.DirectionalLight && o.castShadow)!;
  scene.add(works.root);
  exits.push(() => works.root.removeFromParent());
  mount.append(canvas);
  exits.push(() => canvas.remove());

  function silence() {
    manager.listener.clear(mount);
    manager.action.visible(mount, null);
  }

  function schedule() {
    if (!closed && drawing && !editing && !frame && !document.hidden) frame = requestAnimationFrame(render);
  }

  function paint() {
    dirty = true;
    schedule();
  }

  function resume() {
    last = 0;
    if (document.hidden) {
      clearTimeout(alarm);
      cancelAnimationFrame(frame);
      frame = 0;
      silence();
    } else paint();
  }

  function resize() {
    const { width: w, height: h } = mount.getBoundingClientRect();
    if (closed) return;
    sized = w >= 1 && h >= 1;
    if (!sized) {
      last = 0;
      if (started) silence();
      return;
    }
    const quality = grades[governor.grade];
    canvas.dataset.grade = governor.grade;
    renderer.setPixelRatio(Math.min(pictureDensity(quality.ratio), Math.sqrt(4000000 / w / h)));
    renderer.setSize(Math.round(w), Math.round(h), false);
    space.resize(w, h);
    const size = Math.min(2048, quality.shadow[0]);
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(size, size);
    }
    paint();
  }

  let maxCalls = 0, maxTriangles = 0, samples = 0, spent = 0;
  function render(now: number) {
    frame = 0;
    clearTimeout(alarm);
    if (closed || document.hidden || editing || !drawing || !sized) return;
    const still = movement.matches;
    const elapsed = last ? Math.max(0, now - last) : 0;
    const q = grades[governor.grade];
    if (!dirty && elapsed < q.pace) return schedule();
    last = now;
    const fresh = dirty;
    dirty = false;
    try {
      const t0 = performance.now();
      const burn = space.step(gameNow(), elapsed * 0.001, still, renderer.getPixelRatio());
      if (fresh || now - listen > 85) {
        manager.listener.field(mount, emissions(deck, rig, works.signal, current.area, works.companions), rig.view.zoom * 1.38, 12);
        manager.action.visible(mount, deck.active && burn.power ? 'work' : null);
        listen = now;
      }
      renderer.shadowMap.needsUpdate = fresh || n++ % q.shadowEvery === 0;
      const update = performance.now() - t0;
      renderer.info.reset();
      lens.draw(scene, rig.camera, now);
      const { calls, triangles } = renderer.info.render;
      maxCalls = Math.max(maxCalls, calls);
      maxTriangles = Math.max(maxTriangles, triangles);
      spent += update;
      samples++;
      if (fresh || samples % 15 === 0 || !started) {
        Object.assign(canvas.dataset, { calls: maxCalls, triangles: maxTriangles,
          updateMs: spent / samples, frames: samples, phase: works.signal.phase,
          zoom: rig.view.zoom, bearing: rig.view.yaw, still, selected: current.id });
      }
      if (!started) {
        started = true;
        events.opened();
      }
      if (!still && elapsed > 0 && governor.frame(elapsed)) resize();
      if (!still) schedule();
      else if (works.signal.changing || works.companions.some(s => s.frame?.changing)) alarm = setTimeout(paint, 250);
    } catch { failed(); }
  }

  function hover(p?: Place) {
    space.point(p);
    events.hover(p?.id);
    canvas.style.cursor = p ? 'pointer' : 'grab';
    paint();
  }
  /** A command given while the kit is being assembled waits for the new
   * picture. Commands keep their order, so none is silently lost. */
  function command(run: () => void) {
    if (closed || !drawing) return;
    if (editing) waiting.push(run);
    else run();
  }
  function choose(x: number, y: number) {
    command(() => {
      const p = space.pick(x, y);
      if (p) events.choose(p);
    });
  }
  const detach = rig.attach(canvas, paint, {
    wheel: true, select: choose,
    hover: (x, y) => { if (drawing && !editing) hover(space.pick(x, y)); },
    leave: () => hover(),
  });
  exits.push(detach);
  canvas.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    choose(rig.width / 2, rig.height / 2);
  }, options);

  const observer = new ResizeObserver(resize);
  exits.push(() => observer.disconnect());
  observer.observe(mount);
  movement.addEventListener('change', resume);
  exits.push(() => movement.removeEventListener('change', resume));
  document.addEventListener('visibilitychange', resume, options);
  canvas.addEventListener('webglcontextlost', failed, options);
  exits.push(() => {
    closed = true;
    end.abort();
    clearTimeout(alarm);
    cancelAnimationFrame(frame);
    silence();
  });

  function dispose() {
    if (!closed) leave();
  }
  function failed() {
    if (closed) return;
    dispose();
    events.failed();
  }

  async function assemble() {
    if (editing || closed) return;
    editing = true;
    if (!drawing && !(await pace.run(works.build(deck)))) return;
    while (deck !== revision) {
      deck = revision;
      if (!(await pace.run(works.refresh(deck)))) return;
    }
    space.set(deck);
    space.show(current);
    void works.matter.ready.then(paint);
    drawing = true;
    editing = false;
    waiting.splice(0).forEach((run) => run());
    paint();
  }

  resize();
  void assemble().catch(failed);
  return {
    dispose,
    update(next: Deck, entry: Entry) {
      if (closed) return;
      current = entry;
      if (next !== revision) {
        revision = next;
        void assemble().catch(failed);
      } else if (drawing && !editing) {
        space.show(entry);
        paint();
      }
    },
    key(k: string) {
      command(() => {
        if (k === 'inspect') space.look(current);
        else rig.key(k);
        hover();
      });
    },
  };
}
