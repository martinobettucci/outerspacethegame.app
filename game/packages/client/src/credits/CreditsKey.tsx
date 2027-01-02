/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 | docs/DESIGN_SYSTEM_APP.md §§14.95, 14.131 | docs/MANUAL_PLAN.md §10.113 */
import { Info, X } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useDialogFocus } from '../components/useDialogFocus';
import { creditsLabels } from '../i18n/creditsLabels';
import type { Language } from '../i18n/terms';
import { CreditsSheet } from './CreditsSheet';

/** A native modal dialog, so that it also stands above the settings cabinet. */
function CreditsWindow({ lang, opener, onClose }: {
  lang: Language; opener: RefObject<HTMLButtonElement>; onClose: () => void;
}) {
  const words = creditsLabels[lang];
  const title = useId();
  const layer = useRef<HTMLDialogElement>(null);
  const panel = useDialogFocus(onClose);
  useLayoutEffect(() => {
    const dialog = layer.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      dialog.close();
      opener.current?.focus({ preventScroll: true });
    };
  }, [opener]);
  return createPortal(
    <dialog
      ref={layer}
      className="hw-window-layer credits-layer"
      lang={lang}
      aria-modal="true"
      aria-labelledby={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // A late event of a dialog that has been opened again is ignored.
      onClose={() => {
        if (!layer.current?.open) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={panel} className="hw-window credits-window" tabIndex={-1}>
        <header className="hw-window__header">
          <Info size={22} aria-hidden="true" />
          <div className="hw-window__name">
            <h2 id={title}>{words.title}</h2>
          </div>
          <button type="button" className="hw-key" aria-label={words.close} onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="hw-window__glass credits-glass" tabIndex={0}>
          <CreditsSheet lang={lang} />
        </div>
      </div>
    </dialog>,
    document.body,
  );
}

/** The key that opens the credits and takes the focus back when they close. */
export function CreditsKey({ lang, className }: { lang: Language; className?: string }) {
  const words = creditsLabels[lang];
  const key = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button ref={key} type="button" className={className ? `credits-key ${className}` : 'credits-key'}
        aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Info size={17} aria-hidden="true" />
        {words.key}
      </button>
      {open && <CreditsWindow lang={lang} opener={key} onClose={() => setOpen(false)} />}
    </>
  );
}
