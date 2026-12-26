/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.111 */
/** @spec docs/BACKLOG.md#O6-31 | docs/DAT.md §2/§14 | docs/DESIGN_SYSTEM_APP.md §5/§8 | CLAUDE.md §21/22 */
import {
  Component,
  type ComponentType,
  type ReactNode,
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { type Station, StationLoadError } from './station';
import { SignalState } from '../components/SignalState';
import { stationCopy } from './stationCopy';
import './stationGate.css';

type Lang = 'en' | 'fr';

/** Handles a missing station only. Any other error keeps its previous path. */
class LoadBoundary extends Component<
  { children: ReactNode; failed: ReactNode },
  { error: unknown }
> {
  override state: { error: unknown } = { error: null };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  override render() {
    const { error } = this.state;
    if (error === null) return this.props.children;
    if (error instanceof StationLoadError) return this.props.failed;
    throw error;
  }
}

/** A screen-sized wait. It never takes the focus and announces itself politely. */
export function StationWait({ lang = 'en' }: { lang?: Lang }) {
  return (
    <div className="station-wait">
      <SignalState area lang={lang}>{stationCopy[lang].loading}</SignalState>
    </div>
  );
}

/** Browsers remember a module that failed until the page is reloaded, and Vite
 * asks for a stylesheet once. Only a reload recovers from every cause. Check the
 * connection first: a reload without one would lose the bridge that still runs. */
async function reloadWhenReachable() {
  await fetch('/', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) });
  location.reload();
}

function StationFailure({ lang, close }: { lang: Lang; close?: (() => void) | undefined }) {
  const before = useRef<Element | null>(null);
  const [link, setLink] = useState<'failed' | 'checking' | 'offline'>('failed');
  useLayoutEffect(() => {
    before.current = document.activeElement;
  }, []);
  function reload() {
    if (link === 'checking') return;
    setLink('checking');
    reloadWhenReachable().catch(() => setLink('offline'));
  }
  /** The pressed button is about to disappear. Hand the focus back first. */
  function dismiss() {
    const opener = before.current;
    if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected)
      opener.focus({ preventScroll: true });
    close?.();
  }
  const text = stationCopy[lang];
  return (
    <div className="station-failure" data-overlay={close ? true : undefined}>
      <SignalState
        kind="failed"
        area={!close}
        lang={lang}
        actions={
          <>
            <button type="button" aria-disabled={link === 'checking'} onClick={reload}>
              {link === 'checking' ? text.checking : text.reload}
            </button>
            {close && (
              <button type="button" onClick={dismiss}>
                {text.close}
              </button>
            )}
          </>
        }
      >
        {link === 'offline' ? text.offline : text.failed}
      </SignalState>
    </div>
  );
}

interface Props<P> {
  station: Station<P>;
  lang?: Lang;
  /** Replaces the screen-sized wait, for an instrument that opens over a station. */
  fallback?: ReactNode;
  /** Present for an overlay, which can be put away when it does not load. */
  close?: () => void;
  children: (Screen: ComponentType<P>) => ReactNode;
}

function Gate<P>({ station, lang = 'en', fallback, close, children }: Props<P>) {
  // Chosen once. Swapping the component type later would remount the screen.
  const [Screen] = useState(() => station.view());
  return (
    <LoadBoundary failed={<StationFailure lang={lang} close={close} />}>
      <Suspense fallback={fallback ?? <StationWait lang={lang} />}>{children(Screen)}</Suspense>
    </LoadBoundary>
  );
}

/**
 * Opens a station whose code arrives on demand. Only the area of the station
 * waits: the command rail, the ribbon and the focused control stay mounted.
 */
export function StationGate<P>(props: Props<P>) {
  return <Gate key={props.station.id} {...props} />;
}
