/** @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
import { Download, Maximize, Minimize, Share, SquarePlus, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useDialogFocus } from '../components/useDialogFocus';
import { screenLabels } from '../i18n/screenLabels';
import type { Language } from '../i18n/terms';
import { installOffer, screenAction, toggleScreen, topPage } from './rule';

function HomeSheet({ lang, opener, close }: {
  lang: Language; opener: RefObject<HTMLButtonElement>; close: () => void;
}) {
  const words = screenLabels[lang], title = useId();
  const layer = useRef<HTMLDialogElement>(null);
  const panel = useDialogFocus(close);
  useLayoutEffect(() => {
    const dialog = layer.current!;
    dialog.showModal();
    return () => {
      dialog.close();
      opener.current?.focus({ preventScroll: true });
    };
  }, [opener]);
  return createPortal(
    <dialog ref={layer} className="hw-window-layer home-layer" lang={lang} aria-labelledby={title}
      onCancel={(event) => { event.preventDefault(); close(); }}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="hw-window home-sheet" ref={panel} tabIndex={-1}>
        <header className="hw-window__header">
          <div className="hw-window__name"><h2 id={title}>{words.enter}</h2></div>
          <button type="button" className="hw-key" aria-label={words.close} onClick={close}><X size={18} aria-hidden /></button>
        </header>
        <ol className="hw-window__glass">
          <li><Share size={32} aria-hidden />{words.share}</li>
          <li><SquarePlus size={32} aria-hidden />{words.home}</li>
        </ol>
      </div>
    </dialog>, document.body,
  );
}

function subscribe(notify: () => void) {
  const top = topPage(window);
  const mode = top?.matchMedia?.('(display-mode: fullscreen)');
  top?.document.addEventListener('fullscreenchange', notify);
  mode?.addEventListener?.('change', notify);
  return () => {
    top?.document.removeEventListener('fullscreenchange', notify);
    mode?.removeEventListener?.('change', notify);
  };
}

const readAction = () => screenAction(window);
const noScreen = () => 'hidden' as const;

export function FullScreenKey({ lang }: { lang: Language }) {
  const words = screenLabels[lang];
  const action = useSyncExternalStore(subscribe, readAction, noScreen);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<'unavailable' | 'refused'>();
  const key = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(undefined), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  if (action === 'hidden') return null;
  const label = words[action === 'share' ? 'enter' : action];
  const Icon = action === 'leave' ? Minimize : Maximize;
  async function press() {
    if (action === 'share') return setOpen(true);
    if (action === 'unavailable') return setNotice('unavailable');
    setNotice(undefined);
    if (!await toggleScreen(window)) setNotice('refused');
  }
  return <>
    <span role="status" className="screen-notice">{notice && words[notice]}</span>
    <button ref={key} type="button" className="screen-key" aria-label={label} title={label}
      aria-haspopup={action === 'share' ? 'dialog' : undefined}
      aria-pressed={action === 'share' ? undefined : action === 'leave'} onClick={press}>
      <Icon size={19} aria-hidden />
    </button>
    {open && <HomeSheet lang={lang} opener={key} close={() => setOpen(false)} />}
  </>;
}

const noOffer = () => false;
const noSubscription = () => () => {};

export function InstallKey({ lang }: { lang: Language }) {
  const words = screenLabels[lang];
  const store = typeof window !== 'undefined' ? installOffer(window) : undefined;
  const available = useSyncExternalStore(store?.subscribe ?? noSubscription, store?.available ?? noOffer, noOffer);
  const [failed, setFailed] = useState(false);
  if (!available) return failed ? <span className="screen-notice" role="status">{words.failed}</span> : null;
  return (
    <button type="button" className="install-game" onClick={(event) => {
      const area = event.currentTarget.closest('dialog, .wake-broadcast');
      area?.querySelector<HTMLButtonElement>('.hw-key, .screen-key, .credits-key')?.focus({ preventScroll: true });
      setFailed(false);
      void store?.prompt().catch(() => setFailed(true));
    }}>
      <Download size={18} aria-hidden />{words.install}
    </button>
  );
}
