/** @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137 | docs/DESIGN_SYSTEM.md §7/9 */
/**
 * The plate beside a held picture: why it stands still, and the live key that
 * moves it for the whole game. While pictures move it draws `children`, the
 * control of that screen (a still frame, a pause).
 */
import { useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Play } from 'lucide-react';
import { chooseMotion } from './motionChoice';
import { useMotionHold } from './useReducedMotion';
import './motionHold.css';

const WORDS = {
  en: {
    device: 'Your device asks for less motion.',
    choice: 'Motion is set to Reduce.',
    play: 'Play',
    hint: 'Turns motion on in the whole game',
    done: 'Motion is on.',
  },
  fr: {
    device: 'Votre appareil demande moins d’animations.',
    choice: 'Les animations sont réglées sur «\u00a0Réduire\u00a0».',
    play: 'Animer',
    hint: 'Active les animations dans tout le jeu',
    done: 'Les animations sont actives.',
  },
} as const;

export function MotionHold({
  lang,
  children,
  label,
  className,
  playing = false,
  focusTo,
}: {
  lang: keyof typeof WORDS;
  children?: ReactNode;
  /** The name the screen already gives to its play key. */
  label?: string;
  className?: string;
  /** The picture moves anyway, on an explicit replay: the screen keeps its own control. */
  playing?: boolean;
  /** The control that takes over, when it does not stand where the plate stood. */
  focusTo?: RefObject<HTMLElement>;
}) {
  const held = useMotionHold();
  const id = useId();
  /** Where the plate stood when its key was pressed: what takes its place gets the focus. */
  const pressed = useRef<{ parent: Element; at: number }>();
  const played = useRef(false);
  const words = WORDS[lang];

  useLayoutEffect(() => {
    const place = pressed.current;
    if (held || !place) return;
    pressed.current = undefined;
    if (focusTo) return focusTo.current?.focus();
    const next = place.parent.children[place.at];
    const control = next?.matches('button, [tabindex]') ? next : next?.querySelector('button, [tabindex]');
    (control as HTMLElement | null | undefined)?.focus();
  }, [held, focusTo]);

  if (held && !playing)
    return (
      <div className={className ? `motion-hold ${className}` : 'motion-hold'} data-held={held}>
        <p id={id}>{words[held]}</p>
        <button
          type="button"
          className="motion-hold-key"
          aria-describedby={id}
          title={words.hint}
          onClick={(event) => {
            const plate = event.currentTarget.parentElement!;
            const parent = plate.parentElement;
            if (parent) pressed.current = { parent, at: [...parent.children].indexOf(plate) };
            played.current = true;
            chooseMotion('full');
          }}
        >
          <Play size={16} aria-hidden="true" />
          {label ?? words.play}
        </button>
      </div>
    );
  if (children) return <>{children}</>;
  // Nothing replaces the key: keep a line, so that the focus is not lost.
  return played.current && !focusTo ? (
    <p className="motion-hold-done" role="status" tabIndex={-1}>
      {words.done}
    </p>
  ) : null;
}
