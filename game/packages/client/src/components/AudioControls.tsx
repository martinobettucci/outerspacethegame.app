/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §5/14 | docs/DESIGN_SYSTEM_APP.md §13/14.143 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { Receiver } from '../audio/Receiver';
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
import { Analog, Indicator } from './Hardware';
/**
 * @spec Implements docs/BACKLOG.md §P0.3-audio “A — Audio layer”; docs/AUDIO_PLAN.md
 * §5 (mute + per-bus sliders, keyboard-accessible, persisted); docs/DESIGN_SYSTEM_APP.md
 * §13 Audio + §6/§8 (interactive states, accessibility) + §9 (Lucide, no emoji).
 * Compact mixer in the GameShell ribbon: a mute toggle that opens a popover of
 * master/music/ambience/machines/sfx sliders. Levels are read from the live AudioManager
 * snapshot (anti-drift with @atg/shared defaults).
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { percentSign, type AudioBus } from '@atg/shared';
import { useText, useLanguage } from '../i18n/language';
import { useAudio } from '../audio/useAudio.js';

export function AudioControls() {
  const t = useText();
  const lang = useLanguage();
  const BUSES: { bus: AudioBus; label: string }[] = [
    { bus: 'master', label: t.audio.master },
    { bus: 'music', label: t.audio.music },
    { bus: 'ambience', label: t.audio.ambience },
    { bus: 'machines', label: t.audio.machines },
    { bus: 'sfx', label: t.audio.sfx },
  ];
  const { manager, snapshot } = useAudio();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const openButton = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const muted = snapshot.prefs.muted;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        openButton.current?.focus();
      }
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="ls-audio" ref={rootRef}>
      <span className="ls-audio__off" aria-live="polite" data-testid="audio-silent">
        {snapshot.silent && t.audio.silent[snapshot.silent]}
      </span>
      <button
        type="button"
        className="ls-audio__toggle"
        aria-label={muted ? t.audio.unmute : t.audio.mute}
        aria-pressed={muted}
        title={muted ? t.audio.unmute : t.audio.mute}
        data-testid="audio-mute"
        onClick={() => manager.toggleMuted()}
        onContextMenu={(e) => {
          e.preventDefault();
          setOpen((v) => !v);
        }}
      >
        <Indicator on={!muted && snapshot.prefs.master > 0} />
        {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
      </button>

      <button
        ref={openButton}
        type="button"
        className="ls-audio__more"
        aria-label={t.audio.open}
        aria-expanded={open}
        aria-controls={panelId}
        title={t.audio.open}
        data-testid="audio-open"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="ls-audio__more-dot" aria-hidden="true" />
      </button>

      {open && (
        <div className="ls-audio__panel" id={panelId} role="group" aria-label={t.audio.open}>
          <div className="hw-mixer-head">
            {t.audio.open}
            <span>{t.audio.fine}</span>
          </div>
          <Receiver />
          {BUSES.map(({ bus, label }) => (
            <label className="ls-audio__row" key={bus}>
              <span className="ls-audio__row-label">{label}</span>
              <Analog
                kind="vertical"
                name={label}
                testId={`audio-slider-${bus}`}
                formatted={Math.round(snapshot.prefs[bus] * 100) + percentSign(lang)}
                value={Math.round(snapshot.prefs[bus] * 100)}
                onValue={(v) => manager.setBusVolume(bus, v / 100)}
              />
              <span className="ls-audio__row-value">{Math.round(snapshot.prefs[bus] * 100)}</span>
            </label>
          ))}
          <p className="ls-audio__hint">{t.audio.hint}</p>
        </div>
      )}
    </div>
  );
}
