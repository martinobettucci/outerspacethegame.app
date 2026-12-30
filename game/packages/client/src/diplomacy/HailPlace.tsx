/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.203 | docs/MANUAL_PLAN.md §10.192 */
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { refusals } from '@atg/shared';
import { useLanguage } from '../i18n/session';
import './entries.css';

const sentence = refusals.notices.hailAlreadyAwaitingTheirReply;

export interface Hailing {
  /** The sentence stands where the key was. */
  awaits: boolean;
  /** Set on the key, to know whether it held the focus when it left. */
  key: (element: HTMLElement | null) => void;
  /** The line takes the focus: the player's own act put it there. */
  claim: { current: boolean };
  /** The order was accepted. */
  sent: () => void;
  /** True when the refusal says a hail already awaits: the line answers it. */
  refused: (error: unknown) => boolean;
}

/** One control that opens a hail. `waiting` is what the reading says and
 * `reading` the object that says it: after a press the line stands until a
 * newer reading takes over. A place that does not name who is hailed cannot
 * explain a refusal from its reading, and keeps the line until it is left. */
export function useHail(waiting: boolean, reading: unknown, named = true): Hailing {
  const latest = useRef(reading);
  latest.current = reading;
  const [held, hold] = useState<{ reading: unknown; keep: boolean } | null>(null);
  if (held && !held.keep && (waiting || held.reading !== reading)) hold(null);
  const claim = useRef(false), node = useRef<HTMLElement | null>(null);
  const key = useCallback((element: HTMLElement | null) => {
    if (!element && node.current && document.activeElement === node.current) claim.current = true;
    node.current = element;
  }, []);
  const sent = useCallback(() => {
    claim.current = true;
    hold({ reading: latest.current, keep: false });
  }, []);
  const refused = useCallback((error: unknown) => {
    if ((error as { detail?: { key?: string } })?.detail?.key !== sentence.key) return false;
    claim.current = true;
    hold({ reading: latest.current, keep: !named });
    return true;
  }, [named]);
  return { awaits: waiting || !!held && (held.keep || held.reading === reading), key, claim, sent, refused };
}

/** The key, or the sentence in its place. The line stays in the page, empty,
 * so that a screen reader hears it when a reading alone fills it. */
export function HailPlace({ state, children }: {
  state: Hailing; children: (key: Ref<HTMLButtonElement>) => ReactNode;
}) {
  const lang = useLanguage();
  const line = useRef<HTMLParagraphElement>(null);
  const { awaits, claim } = state;
  useLayoutEffect(() => {
    const element = line.current!;
    if (!awaits) element.setAttribute('aria-live', 'polite');
    else if (claim.current) {
      // Focus reads it; announcing it too would say it twice.
      claim.current = false;
      element.setAttribute('aria-live', 'off');
      element.focus({ preventScroll: false });
    }
  });
  return <>
    <p ref={line} className="hail-line" tabIndex={-1} aria-live="polite">{awaits ? sentence[lang] : ''}</p>
    {!awaits && children(state.key)}
  </>;
}
