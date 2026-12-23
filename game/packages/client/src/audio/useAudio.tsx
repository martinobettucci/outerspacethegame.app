/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { listenOrders } from './orders';
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/**
 * @spec Implements docs/BACKLOG.md §P0.3-audio “A — Audio layer”; docs/AUDIO_PLAN.md
 * §5 (autoplay-gesture gate, controls, persistence). React binding around
 * AudioManager: one manager per app, a snapshot for the UI, a one-time gesture
 * listener that resumes the AudioContext, and a deterministic `window.__atgAudio`
 * hook for E2E (§15) that exposes state without needing real playback.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AudioManager, type AudioSnapshot } from './audioManager.js';

import { hearSignals } from './effects';

interface AudioApi {
  manager: AudioManager;
  snapshot: AudioSnapshot;
}

const Ctx = createContext<AudioApi | null>(null);

declare global {
  interface Window {
    __atgAudio?: {
      snapshot: () => AudioSnapshot;
      manager: AudioManager;
    };
  }
}

export function AudioProvider({ children }: { children: ReactNode }) {
  const managerRef = useRef<AudioManager | null>(null);
  if (!managerRef.current) managerRef.current = new AudioManager();
  const manager = managerRef.current;

  const [snapshot, setSnapshot] = useState<AudioSnapshot>(() => manager.snapshot());

  // React's development mount runs setup, cleanup and setup again before
  // microtasks. Release the device only when this provider really goes away.
  const ownership = useRef(0);
  useEffect(() => {
    const owner = ++ownership.current;
    const unsub = manager.subscribe(setSnapshot);
    const off = listenOrders((receipt) => manager.acknowledge(receipt));
    const unbind = hearSignals((key, pan) => manager.playEffect(key, pan));
    const keyPress = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest('button');
      if (!button || button.disabled || button.closest('[data-relay]')) return;
      if (button.classList.contains('atg-signal')) manager.playEffect('power');
      else if (button.hasAttribute('data-testid') && button.dataset.testid === 'audio-mute') {
        manager.playEffect('on');
      } else if (button.classList.contains('ls-rail-button') || button.hasAttribute('aria-expanded')) {
        manager.playEffect('latch');
      } else manager.playEffect('key');
    };
    const contact = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement) || target.disabled) return;
      if (target.type === 'checkbox') manager.playEffect(target.checked ? 'on' : 'off');
    };
    window.addEventListener('click', keyPress);
    window.addEventListener('change', contact);
    // Deterministic E2E hook (§15): read live audio state from the page.
    window.__atgAudio = { snapshot: () => manager.snapshot(), manager };

    // Autoplay policy: resume the AudioContext on the first user gesture.
    const onGesture = () => {
      void manager.resume();
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
    window.addEventListener('pointerdown', onGesture);
    window.addEventListener('keydown', onGesture);

    return () => {
      unsub();
      unbind();
      off();
      window.removeEventListener('click', keyPress);
      window.removeEventListener('change', contact);
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
      if (window.__atgAudio?.manager === manager) delete window.__atgAudio;
      queueMicrotask(() => {
        if (ownership.current === owner) manager.dispose();
      });
    };
  }, [manager]);

  const value = useMemo(() => ({ manager, snapshot }), [manager, snapshot]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAudio(): AudioApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAudio hors AudioProvider');
  return ctx;
}
