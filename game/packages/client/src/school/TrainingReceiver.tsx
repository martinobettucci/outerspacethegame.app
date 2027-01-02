/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import * as React from 'react';
import { Check, GripHorizontal, PanelLeft, PanelRight, X } from 'lucide-react';
import './receiver.css';

// The receiver mounts in a browser. Static rendering for the manual
// needs no synchronous focus transfer or viewport measurement.
const useReceiverLayout = typeof document === 'undefined' ? React.useEffect : React.useLayoutEffect;

export type LessonProps = {
  locale: 'en' | 'fr';
  steps: readonly { id: string; label: string; done: boolean }[];
  active: string;
  title: string;
  body: string;
  status: string;
  action: string;
  figure: React.ReactNode;
  dial?: React.ReactNode;
  initialSide?: DockSide;
  onSide?: (value: DockSide) => void;
  onLanguage?: () => void;
  onSelect: (id: string) => void;
  onAction: () => void;
  onClose: () => void;
};

export type Point = { readonly x: number; readonly y: number };
export type Size = { readonly width: number; readonly height: number };
export type DockSide = 'left' | 'right';
export type PanelKeyRoute = 'close' | 'contain' | 'pass';

type Placement = { readonly side: DockSide; readonly point: Point | null };

type DragSession = {
  readonly pointerId: number;
  readonly start: Point;
  readonly offset: Point;
  moved: boolean;
};

type Copy = {
  readonly receiver: string;
  readonly plate: string;
  readonly move: string;
  readonly dockLeft: string;
  readonly dockRight: string;
  readonly close: string;
  readonly display: string;
  readonly keys: string;
  readonly key: (position: number, label: string, done: boolean) => string;
  readonly progress: (done: number, total: number) => string;
};

export const KEYS_PER_ROW = 7;
export const VIEWPORT_MARGIN = 8;
export const NUDGE_STEP = 16;
export const NUDGE_STEP_LARGE = 64;

const DRAG_THRESHOLD = 4;

const SCROLL_KEYS: ReadonlySet<string> = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
]);

const COPY: Readonly<Record<LessonProps['locale'], Copy>> = {
  en: {
    receiver: 'Training receiver',
    plate: 'Flight school',
    move: 'Move receiver with arrow keys',
    dockLeft: 'Dock left',
    dockRight: 'Dock right',
    close: 'Close receiver',
    display: 'Caller display',
    keys: 'Lesson keys',
    key: (position, label, done) => `Lesson ${position}, ${label}${done ? ', completed' : ''}`,
    progress: (done, total) => `${done} of ${total} complete`,
  },
  fr: {
    receiver: 'Récepteur de formation',
    plate: 'École de vol',
    move: 'Déplacer le récepteur avec les flèches',
    dockLeft: 'Ancrer à gauche',
    dockRight: 'Ancrer à droite',
    close: 'Fermer le récepteur',
    display: 'Écran du correspondant',
    keys: 'Touches des leçons',
    key: (position, label, done) => `Leçon ${position}, ${label}${done ? ', terminée' : ''}`,
    progress: (done, total) => `${done} sur ${total} terminées`,
  },
};

function clampAxis(value: number, extent: number, available: number, margin: number): number {
  const furthest = Math.max(margin, available - extent - margin);
  return Math.round(Math.min(furthest, Math.max(margin, value)));
}

/** Keeps the panel inside the viewport. An oversized panel is pinned to the margin. */
export function clampPoint(
  point: Point,
  panel: Size,
  viewport: Size,
  margin: number = VIEWPORT_MARGIN,
): Point {
  return {
    x: clampAxis(point.x, panel.width, viewport.width, margin),
    y: clampAxis(point.y, panel.height, viewport.height, margin),
  };
}

/** Returns the next key position, or null when the pressed key does not navigate. */
export function nextKeyIndex(key: string, current: number, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (current + 1) % count;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (current - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

/** Finds the single tabbable key. Focus wins, then the active lesson, then the first key. */
export function resolveKeyIndex(
  steps: LessonProps['steps'],
  focusedId: string | null,
  active: string,
): number {
  const focusedIndex = steps.findIndex((step) => step.id === focusedId);
  if (focusedIndex >= 0) return focusedIndex;
  const activeIndex = steps.findIndex((step) => step.id === active);
  if (activeIndex >= 0) return activeIndex;
  return steps.length > 0 ? 0 : -1;
}

/** Counts the blanking plates needed to complete the last row of keys. */
export function blankSlotCount(count: number): number {
  if (count <= 0) return KEYS_PER_ROW;
  return (KEYS_PER_ROW - (count % KEYS_PER_ROW)) % KEYS_PER_ROW;
}

/** Converts an arrow key into a panel displacement. */
export function nudgeFor(key: string, large: boolean): Point | null {
  const distance = large ? NUDGE_STEP_LARGE : NUDGE_STEP;
  switch (key) {
    case 'ArrowLeft':
      return { x: -distance, y: 0 };
    case 'ArrowRight':
      return { x: distance, y: 0 };
    case 'ArrowUp':
      return { x: 0, y: -distance };
    case 'ArrowDown':
      return { x: 0, y: distance };
    default:
      return null;
  }
}

/** Decides whether a key closes the panel, stays inside it, or reaches the game. */
export function routePanelKey(key: string, fromControl: boolean): PanelKeyRoute {
  if (key === 'Escape') return 'close';
  if (fromControl && (key === 'Enter' || key === ' ')) return 'contain';
  return 'pass';
}

function readViewport(): Size {
  return {
    width: document.documentElement.clientWidth,
    height: window.innerHeight,
  };
}

function hasCommandModifier(event: React.KeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey;
}

function withPoint(current: Placement, point: Point): Placement {
  if (current.point?.x === point.x && current.point.y === point.y) return current;
  return { side: current.side, point };
}

// Choose the clearer side on opening. This temporary displacement never
// changes a pilot's saved dock or overrides a subsequent manual movement.
type Obstacle = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;
export function openSide(
  preferred: DockSide,
  room: Obstacle,
  available: Obstacle,
  blocks: readonly Obstacle[],
): DockSide {
  const width = room.right - room.left;
  const overlap = (left: number) =>
    blocks.reduce(
      (cost, b) =>
        cost +
        Math.max(0, Math.min(left + width, b.right) - Math.max(left, b.left)) *
          Math.max(0, Math.min(room.bottom, b.bottom) - Math.max(room.top, b.top)),
      0,
    );
  if (available.right - available.left < width) return preferred;
  const left = overlap(available.left);
  const right = overlap(available.right - width);
  return left === right ? preferred : left < right ? 'left' : 'right';
}

export function TrainingReceiver(props: LessonProps) {
  const { locale, steps, active, title, body, status, action, figure, onSelect, onAction, onClose } =
    props;

  const copy = COPY[locale];
  const titleId = React.useId();

  const panelRef = React.useRef<HTMLDivElement>(null);
  const lessonRef = React.useRef<HTMLDivElement>(null);
  const keyRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const dragRef = React.useRef<DragSession | null>(null);

  const [placement, setPlacement] = React.useState<Placement>({
    side: props.initialSide ?? 'right',
    point: null,
  });
  const [dragging, setDragging] = React.useState(false);
  const [focusedId, setFocusedId] = React.useState<string | null>(null);
  const [hoveredId, setHoveredId] = React.useState<string | null>(null);

  const isFree = placement.point !== null;
  const rovingIndex = resolveKeyIndex(steps, focusedId, active);
  const readoutStep =
    steps.find((step) => step.id === hoveredId) ?? steps.find((step) => step.id === (focusedId ?? active));
  const doneCount = steps.filter((step) => step.done).length;
  const hasAction = action.trim().length > 0;

  // Focus enters the panel on opening and returns to the opener on removal.
  useReceiverLayout(() => {
    const panel = panelRef.current;
    if (panel === null) return undefined;
    const main = document.querySelector('.ls-command-rail')?.getBoundingClientRect();
    const available = {
      left: (main?.right ?? 0) + 12,
      right: window.innerWidth - 12,
      top: 0,
      bottom: window.innerHeight,
    };
    const obstacles = Array.from(
      document.querySelectorAll(
        '.galaxy-panel:not([hidden]),.relay-set,.ls-building-panel,.planet-inspector:not([hidden])',
      ),
      (e) => e.getBoundingClientRect(),
    );
    const room = panel.getBoundingClientRect();
    setPlacement((p) => ({ point: null, side: openSide(p.side, room, available, obstacles) }));
    const previous = document.activeElement;
    const opener = previous instanceof HTMLElement && previous !== document.body ? previous : null;
    panel.focus({ preventScroll: true });
    return () => {
      if (panel.contains(document.activeElement) && opener?.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  React.useEffect(() => {
    if (lessonRef.current !== null) lessonRef.current.scrollTop = 0;
  }, [active]);

  React.useEffect(() => {
    if (!isFree) return undefined;
    const keepInside = () => {
      const panel = panelRef.current;
      if (panel === null) return;
      const size = { width: panel.offsetWidth, height: panel.offsetHeight };
      const viewport = readViewport();
      setPlacement((current) =>
        current.point === null ? current : withPoint(current, clampPoint(current.point, size, viewport)),
      );
    };
    window.addEventListener('resize', keepInside);
    return () => window.removeEventListener('resize', keepInside);
  }, [isFree]);

  const moveTo = (point: Point) => {
    const panel = panelRef.current;
    if (panel === null) return;
    const size = { width: panel.offsetWidth, height: panel.offsetHeight };
    const next = clampPoint(point, size, readViewport());
    setPlacement((current) => withPoint(current, next));
  };

  const dock = (side: DockSide) => {
    setPlacement({ side, point: null });
    props.onSide?.(side);
  };

  const beginDrag = (event: React.PointerEvent<HTMLElement>) => {
    const panel = panelRef.current;
    if (panel === null || event.button !== 0 || !event.isPrimary) return;
    if (event.target instanceof Element && event.target.closest('[data-no-drag]')) return;
    const bounds = panel.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      offset: { x: event.clientX - bounds.left, y: event.clientY - bounds.top },
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const continueDrag = (event: React.PointerEvent<HTMLElement>) => {
    const session = dragRef.current;
    if (session === null || session.pointerId !== event.pointerId) return;
    if (!session.moved) {
      const distance = Math.hypot(event.clientX - session.start.x, event.clientY - session.start.y);
      if (distance < DRAG_THRESHOLD) return;
      session.moved = true;
      setDragging(true);
    }
    moveTo({ x: event.clientX - session.offset.x, y: event.clientY - session.offset.y });
  };

  const endDrag = (event: React.PointerEvent<HTMLElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
  };

  const handlePanelKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || hasCommandModifier(event)) return;
    const route = routePanelKey(event.key, event.target !== event.currentTarget);
    if (route === 'pass') return;
    event.stopPropagation();
    if (route === 'close') {
      event.preventDefault();
      onClose();
    }
  };

  const handleGripKey = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (hasCommandModifier(event)) return;
    const nudge = nudgeFor(event.key, event.shiftKey);
    const panel = panelRef.current;
    if (nudge === null || panel === null) return;
    event.preventDefault();
    event.stopPropagation();
    const bounds = panel.getBoundingClientRect();
    moveTo({ x: bounds.left + nudge.x, y: bounds.top + nudge.y });
  };

  const handleStripKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (hasCommandModifier(event)) return;
    const next = nextKeyIndex(event.key, rovingIndex, steps.length);
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    keyRefs.current[next]?.focus();
  };

  const handleStripBlur = (event: React.FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    setFocusedId(null);
  };

  const handleLessonKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!hasCommandModifier(event) && SCROLL_KEYS.has(event.key)) event.stopPropagation();
  };

  const freeStyle: React.CSSProperties | undefined =
    placement.point === null
      ? undefined
      : { left: placement.point.x, top: placement.point.y, right: 'auto', bottom: 'auto' };

  return (
    <div
      ref={panelRef}
      className="flight-school"
      role="dialog"
      aria-label={copy.receiver}
      lang={locale}
      tabIndex={-1}
      data-dock={isFree ? 'free' : placement.side}
      data-dragging={dragging}
      style={freeStyle}
      onKeyDown={handlePanelKey}
    >
      <header
        className="flight-school-header"
        onPointerDown={beginDrag}
        onPointerMove={continueDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      >
        <button
          type="button"
          className="flight-school-control flight-school-grip"
          aria-label={copy.move}
          title={copy.move}
          onKeyDown={handleGripKey}
        >
          <GripHorizontal size={16} aria-hidden="true" />
        </button>
        <span className="flight-school-plate">{copy.plate}</span>
        <div className="flight-school-controls" data-no-drag="">
          {props.onLanguage && (
            <button
              type="button"
              className="flight-school-control"
              aria-label={locale === 'en' ? 'Passer en français' : 'Switch to English'}
              onClick={props.onLanguage}
            >
              {locale === 'en' ? 'FR' : 'EN'}
            </button>
          )}
          <button
            type="button"
            className="flight-school-control"
            aria-label={copy.dockLeft}
            title={copy.dockLeft}
            aria-pressed={!isFree && placement.side === 'left'}
            onClick={() => dock('left')}
          >
            <PanelLeft size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="flight-school-control"
            aria-label={copy.dockRight}
            title={copy.dockRight}
            aria-pressed={!isFree && placement.side === 'right'}
            onClick={() => dock('right')}
          >
            <PanelRight size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="flight-school-control flight-school-close"
            aria-label={copy.close}
            title={copy.close}
            aria-keyshortcuts="Escape"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="flight-school-interior">
        <div className="flight-school-mount">
          <figure className="flight-school-display" aria-label={copy.display}>
            {figure}
          </figure>
        </div>

        <div className="flight-school-signal">
          <p className="flight-school-status" role="status">
            {status}
          </p>
          <span className="flight-school-bulbs" aria-hidden="true">
            {steps.map((step) => (
              <span
                key={step.id}
                className="flight-school-bulb"
                data-state={step.id === active ? 'active' : step.done ? 'done' : 'idle'}
              />
            ))}
          </span>
        </div>

        <div
          className="flight-school-strip"
          role="toolbar"
          aria-label={copy.keys}
          onKeyDown={handleStripKey}
          onBlur={handleStripBlur}
          onPointerLeave={() => setHoveredId(null)}
        >
          {steps.map((step, index) => (
            <button
              key={step.id}
              ref={(node) => {
                keyRefs.current[index] = node;
              }}
              type="button"
              className="flight-school-key"
              aria-label={copy.key(index + 1, step.label, step.done)}
              aria-current={step.id === active ? 'step' : undefined}
              data-done={step.done}
              tabIndex={index === rovingIndex ? 0 : -1}
              onFocus={() => setFocusedId(step.id)}
              onPointerEnter={() => setHoveredId(step.id)}
              onClick={() => onSelect(step.id)}
            >
              <span className="flight-school-legend">
                <span className="flight-school-numeral">{index + 1}</span>
                <span className="flight-school-flag">
                  {step.done ? <Check size={11} strokeWidth={3} aria-hidden="true" /> : null}
                </span>
              </span>
            </button>
          ))}
          {Array.from({ length: blankSlotCount(steps.length) }, (_, index) => (
            <span key={`blank-${index}`} className="flight-school-blank" aria-hidden="true" />
          ))}
        </div>

        <div className="flight-school-readout">
          <span className="flight-school-readout-label" aria-hidden="true">
            {readoutStep?.label ?? ''}
          </span>
          <span className="flight-school-progress">{copy.progress(doneCount, steps.length)}</span>
        </div>

        <div
          ref={lessonRef}
          className="flight-school-lesson"
          role="region"
          aria-labelledby={titleId}
          tabIndex={0}
          onKeyDown={handleLessonKey}
        >
          <h2 id={titleId} className="flight-school-title">
            {title}
          </h2>
          <p className="flight-school-body">{body}</p>
        </div>
      </div>

      {hasAction ? (
        <div className="flight-school-footer">
          {props.dial}
          <button type="button" className="flight-school-action" onClick={onAction}>
            {action}
          </button>
        </div>
      ) : null}
    </div>
  );
}
