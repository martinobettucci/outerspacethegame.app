/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { motionSignal } from '../access/motionSignal';
/** @spec docs/BACKLOG.md#O1-31 | docs/GAME_BOOK.md §3/17 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Group, Vector3 } from 'three';
import { X, Compass } from 'lucide-react';
import { displayInstrument } from '../scenes/three/panelHardware';
import { filmLoop } from '../components/filmLoop';
import { WorldFinder } from './WorldFinder';
import { makeMeridian } from './meridian';
import { type IndexLanguage, type Destination, circuitOf, worldCopy } from './worldCopy';
import './directory.css';

function Orrery({ mode, slot }: { mode: ReturnType<typeof circuitOf>; slot: number }) {
  const screen = useRef<HTMLCanvasElement>(null);
  const update = useRef({ mode, slot });
  const repaint = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    const canvas = screen.current;
    if (!canvas) return;
    const model = makeMeridian(859);
    const display = displayInstrument(canvas);
    const mount = new Group();
    mount.add(model.root);
    mount.scale.setScalar(0.91);
    mount.lookAt(new Vector3(2, 1.4, 3.8));
    mount.quaternion.invert();
    function paint(seconds: number, still: boolean) {
      const { mode, slot } = update.current;
      model.sample(seconds, mode, slot, still);
      const visible = display.draw(mount);
      if (canvas) canvas.hidden = !visible;
    }
    const stop = filmLoop(paint, 1000 / 16);
    repaint.current = () => {
      if (motionSignal().matches) paint(0, true);
    };
    return () => {
      stop();
      repaint.current = undefined;
      model.dispose();
      display.unmount();
    };
  }, []);
  useLayoutEffect(() => {
    update.current = { mode, slot };
    repaint.current?.();
  }, [mode, slot]);
  return (
    <div className="wd-view" aria-hidden="true">
      <canvas ref={screen} />
      <Compass />
    </div>
  );
}

export default function WorldIndex({
  worlds,
  language,
  current,
  close,
  choose,
}: {
  worlds: readonly Destination[];
  language: IndexLanguage;
  current?: string;
  close: () => void;
  choose: (target: Destination) => void;
}) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [picked, preview] = useState<string | undefined>(current ?? worlds[0]?.id);
  const selected = worlds.find((x) => x.id === picked);
  const mode = circuitOf(selected);
  const slot = worlds.findIndex((x) => x.id === picked);
  const copy = worldCopy[language];
  useLayoutEffect(() => {
    const panel = sheet.current;
    if (!panel) return;
    panel.showModal();
    panel.querySelector('input')?.focus();
    return () => panel.close();
  }, []);
  function open(id: string) {
    const target = worlds.find((w) => w.id === id);
    if (target) {
      close();
      choose(target);
    }
  }
  return (
    <dialog
      className="wd-shell"
      ref={sheet}
      lang={language}
      aria-modal="true"
      aria-labelledby="wd-name"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          close();
        }
        e.stopPropagation();
      }}
    >
      <header>
        <b>
          <Compass size={21} aria-hidden="true" />
          <span>{copy.heading}</span>
        </b>
        <h2 id="wd-name">{copy.title}</h2>
        <button type="button" className="wd-dismiss" onClick={close} aria-label={copy.close}>
          <X size={21} />
        </button>
      </header>
      <div className="wd-console">
        <aside className="wd-scope" data-circuit={mode}>
          <div className="wd-legend">
            <span>{copy.count}</span> <b>{worlds.length}</b>
          </div>
          <Orrery mode={mode} slot={Math.max(0, slot)} />
          <div className="wd-trace">
            <strong dir="auto">{selected?.name ?? '—'}</strong>
            <span>{copy[mode]}</span>
          </div>
          <div className="wd-home">
            {worlds.length > 0 && (
              <>
                <span>{copy.home}</span>
                <kbd>P</kbd>
                <b dir="auto">{worlds[0]!.name}</b>
              </>
            )}
          </div>
        </aside>
        <div className="wd-tube">
          <WorldFinder
            language={language}
            worlds={worlds}
            activeId={current}
            onSelect={open}
            onPreview={preview}
          />
        </div>
      </div>
      <footer>
        <i aria-hidden="true" />
        {copy.hint}
      </footer>
    </dialog>
  );
}
