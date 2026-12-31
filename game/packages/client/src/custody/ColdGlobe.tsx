/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
// @spec docs/BACKLOG.md#O1-126 | docs/DAT.md §14.228
import { pictureDensity } from '../desktopPage/density';
import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { celestial } from '../scenes/three/celestials';
import { ownViewport } from '../scenes/three/viewport';
import { disposeTree, seedOf } from '../scenes/three/atelier';
import { filmLoop } from '../components/filmLoop';
import { orbitCradle, type CradleState } from './orbitCradle';
import { polarSight } from './polarSight';
import { orbitalTraffic } from './orbitalTraffic';
import { airglow, setAirglowSun } from './airglow';
import type { Magazine } from './useCustody';
import type { Lang } from './CustodyCounter';
import { createRenderer } from '../scenes/three/renderer';

function serialCoordinates(x: number, y: number, lang: Lang) {
  const n = new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return n.format(x) + '  /  ' + n.format(y) + ' pc';
}

/** Same body, relief seed and weather atlas as in the navigation chart. The
 * outer machinery represents the security seal, not a physical defence. */
export function ColdGlobe({ stock, lang }: { stock: Magazine; lang: Lang }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [lost, fail] = useState(false);
  const phase = stock.planet.receipt?.phase;
  const cradleMode: CradleState = phase === 'packing' ? 'closing' : phase === 'sealed' ? 'held' : 'open';
  const mode = useRef(cradleMode);
  mode.current = cradleMode;
  const { id, name, planet } = stock;
  const residents = useRef(planet.population);
  residents.current = planet.population;
  const { artificial, climate, starter, quality, size, x, y } = planet.appearance;
  const pose = useRef({ yaw: -0.81, tilt: 0.32 });
  const repaint = useRef(() => {});
  const drag = useRef<{ id: number; x: number; y: number }>();
  function turn(dx: number, dy: number) {
    pose.current.yaw += dx;
    pose.current.tilt = Math.max(-1.22, Math.min(1.22, pose.current.tilt + dy));
    repaint.current();
  }
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let renderer: T.WebGLRenderer;
    try {
      renderer = createRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      fail(true);
      return;
    }
    const close = ownViewport(renderer);
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1.68, 1.68, 1.68, -1.68, 0.1, 18);
    const lit = new T.DirectionalLight(0xffefd7, 3.8);
    lit.position.set(-5, 5, 3);
    const cold = new T.DirectionalLight(0x71bfff, 2.7);
    cold.position.set(1, 2, -4);
    scene.add(lit, cold, new T.HemisphereLight(0xc8dfff, 0x40576c, 1.32));
    let closed = false;
    const loaded = { value: false };
    const map = new T.TextureLoader().load('/generated/cirrus.webp', () => {
      if (!closed) {
        loaded.value = true;
        repaint.current();
      }
    });
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.userData.library = true;
    const sphere = celestial(
      {
        id,
        bodyType: 'planet',
        name,
        x,
        y,
        size,
        climate,
        quality,
        ownerId: null,
        ownerName: null,
        isStarter: starter,
        artificial,
        starClass: null,
        starFuelType: null,
        flaring: false,
        annihilated: false,
        starFieldPc: null,
        owned: true,
      },
      undefined,
      { map, loaded },
    );
    sphere.root.position.set(0, 0, 0);
    sphere.root.scale.setScalar(1 / sphere.radius);
    const cradle = orbitCradle(1, seedOf(id));
    const sight = polarSight(1);
    const traffic = orbitalTraffic(1, seedOf(id));
    scene.add(sight.root, traffic.root);
    let previous = 0;
    const atmosphere = artificial ? null : airglow(1);
    if (atmosphere) {
      setAirglowSun(atmosphere.root, new T.Vector3(-1, 0.451, -0.58));
      scene.add(atmosphere.root);
    }
    scene.add(sphere.root, cradle.root);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.09;
    let sizePx = 0,
      last = 0,
      still = true;
    const render = () => {
      if (closed || renderer.getContext().isContextLost()) return;
      const px = Math.max(
        2,
        Math.min(1000, Math.round(canvas.clientWidth * pictureDensity(2))),
      );
      if (sizePx !== px) {
        renderer.setSize(px, px, false);
        sizePx = px;
      }
      const { yaw, tilt } = pose.current;
      camera.position.setFromSphericalCoords(7, Math.PI / 2 - tilt, yaw);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const state = mode.current,
        held = state === 'held';
      // Keep cloud activity on the stellar clock even when the economy stops.
      sphere.tick(camera, still ? 0 : last, sizePx / (3.36 * sphere.radius), !held);
      atmosphere?.tick(last, climate, held, still);
      cradle.tick(last, state, still);
      sight.root.quaternion.copy(camera.quaternion);
      sight.tick(last - previous, T.MathUtils.radToDeg(yaw), still);
      previous = last;
      // Liner traffic is a population cue, never an intelligence contact.
      traffic.tick(last, held ? 0 : Math.min(1, Math.sqrt(Math.max(0, residents.current) / 900)), still);
      renderer.render(scene, camera);
      canvas.dataset.rendered = 'true';
    };
    repaint.current = render;
    const observer = new ResizeObserver(render);
    observer.observe(canvas);
    const lost = () => {
      if (!closed) fail(true);
    };
    canvas.addEventListener('webglcontextlost', lost);
    const stop = filmLoop((t, reduced) => {
      last = t;
      still = reduced;
      render();
    }, 1000 / 30);
    return () => {
      closed = true;
      repaint.current = () => {};
      stop();
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      sight.dispose();
      traffic.dispose();
      cradle.dispose();
      atmosphere?.dispose();
      disposeTree(scene);
      map.dispose();
      close();
    };
  }, [id, name, x, y, size, artificial, climate, quality, starter]);
  useEffect(() => repaint.current(), [phase, planet.population]);
  const fr = lang === 'fr';
  return (
    <div className="winter-orbit">
      {lost ? (
        <div
          className="winter-still"
          style={{
            backgroundImage:
              'url("/generated/' + (artificial ? 'assembly' : 'biome-' + climate) + '.webp")',
          }}
          aria-hidden="true"
        >
          <b>{serialCoordinates(x, y, lang)}</b>
        </div>
      ) : (
        <canvas
          ref={ref}
          tabIndex={0}
          role="img"
          aria-label={(fr ? 'Inspection orbitale de ' : 'Orbital inspection of ') + name}
          aria-describedby="winter-navigation"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          }}
          onLostPointerCapture={() => (drag.current = undefined)}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || d.id !== e.pointerId) return;
            turn((d.x - e.clientX) * 0.013, (e.clientY - d.y) * 0.009);
            d.x = e.clientX;
            d.y = e.clientY;
          }}
          onKeyDown={(e) => {
            const k = e.key;
            if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Home'].includes(k)) return;
            e.stopPropagation();
            e.preventDefault();
            if (k === 'Home') pose.current = { yaw: -0.81, tilt: 0.32 };
            turn(
              k === 'ArrowLeft' ? -0.21 : k === 'ArrowRight' ? 0.21 : 0,
              k === 'ArrowUp' ? 0.15 : k === 'ArrowDown' ? -0.15 : 0,
            );
          }}
        />
      )}
      <span id="winter-navigation">
        {lost
          ? fr
            ? 'Relevé de surface'
            : 'Surface register'
          : fr
            ? 'Glisser ou flèches · Origine pour recentrer'
            : 'Drag or arrows · Home to centre'}
      </span>
    </div>
  );
}
