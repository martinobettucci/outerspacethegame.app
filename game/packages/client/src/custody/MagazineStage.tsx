/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { gearPicture } from '../components/gearPicture';
import { useEffect, useRef } from 'react';
import { Box3, Group, Vector3 } from 'three';
import { displayInstrument } from '../scenes/three/panelHardware';
import { disposeTree } from '../scenes/three/atelier';
import { buildGear } from '../scenes/three/props';
import { filmLoop } from '../components/filmLoop';
import { createClamps } from './clamps';
import { SealClocks } from './SealClocks';
import type { Lang } from './CustodyCounter';
import type { StoredCopy } from './useCustody';
export function MagazineStage({
  copy,
  now,
  lang,
  scale,
}: {
  copy: StoredCopy;
  now: number;
  lang: Lang;
  scale: number;
}) {
  const screen = useRef<HTMLCanvasElement>(null);
  const r = copy.receipt;
  const phase = r?.phase ?? 'available';
  const elapsed = useRef(0);
  elapsed.current = r
    ? Math.max(0, Math.min(1, (now - r.orderedMs) / Math.max(1, r.dueMs - r.orderedMs)))
    : 0;
  useEffect(() => {
    const el = screen.current;
    if (!el) return;
    const display = displayInstrument(el);
    const cradle = createClamps(parseInt(copy.id.slice(0, 6), 16) || 19);
    const stage = new Group();
    const prop = buildGear(copy.key);
    const box = new Box3().setFromObject(prop, true);
    const length = box.getSize(new Vector3()).length();
    prop.position.sub(box.getCenter(new Vector3()));
    const pivot = new Group();
    pivot.add(prop);
    pivot.scale.setScalar(1.05 / Math.max(0.01, length));
    pivot.rotation.set(0.16, -0.6, 0.15);
    stage.add(cradle.root, pivot);
    stage.lookAt(new Vector3(2.6, 1.8, 4));
    stage.quaternion.invert();
    stage.scale.setScalar(0.77);
    stage.position.y = -0.065;
    const capsule = cradle.root.getObjectByName('clamps:capsule');
    const stop = filmLoop((seconds, reduced) => {
      const progress = elapsed.current;
      cradle.sample(seconds, phase, progress, reduced);
      // Let the actual item be seen until the shell is closed.
      if (capsule) capsule.visible = phase === 'sealed' || progress > 0.94;
      pivot.visible = !capsule?.visible;
      pivot.position.y = 0.12 + 0.21 * (1 - progress) + (reduced ? 0 : 0.023 * Math.sin(seconds * 1.6));
      pivot.rotation.y = -0.6 + (reduced ? 0 : seconds * 0.28);
      el.hidden = !display.draw(stage);
    }, 1000 / 18);
    return () => {
      stop();
      cradle.dispose();
      disposeTree(pivot);
      display.unmount();
    };
  }, [copy.id, copy.key, phase]);
  return (
    <div className="magazine-stage">
      <div className="magazine-port" aria-hidden="true">
        <canvas ref={screen} />
        <img src={gearPicture(copy.key)} alt="" />
      </div>
      {r ? (
        <SealClocks
          lang={lang}
          nowMs={now}
          startMs={r.orderedMs}
          endMs={r.dueMs}
          unlockMs={r.unlockMs}
          scale={scale}
          phase={r.phase}
        />
      ) : (
        <div className="magazine-ready">
          <img alt="" src={gearPicture(copy.key)} />
          <div>
            <b>{lang === 'fr' ? 'Magasin au sol' : 'Surface magazine'}</b>
            <p>
              {lang === 'fr'
                ? 'Cet exemplaire occupe une place, même sous scellés.'
                : 'This copy takes one slot, including under seal.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
