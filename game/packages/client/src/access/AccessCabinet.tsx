/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type {
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  ReactElement,
  ReactNode,
} from 'react';
import './AccessCabinet.css';

export type AccessCabinetLang = 'fr' | 'en';

export interface AccessCabinetPanel {
  /** Unique within `panels`; identifies the tab across reorders. */
  readonly id: string;
  readonly label: string;
  readonly content: ReactNode;
}

export interface AccessCabinetProps {
  readonly lang: AccessCabinetLang;
  /** Called on every close request. The parent closes the cabinet by unmounting it. */
  readonly onClose: () => void;
  readonly panels: readonly AccessCabinetPanel[];
  readonly title: string;
  /** Id of the panel shown first. Read at mount only; an unknown id selects the first panel. */
  readonly initial?: string | undefined;
}

const TEXT = {
  fr: { close: 'Fermer', sections: 'Sections des réglages', empty: 'Aucun réglage disponible.' },
  en: { close: 'Close', sections: 'Settings sections', empty: 'No settings available.' },
} as const satisfies Record<AccessCabinetLang, Record<'close' | 'sections' | 'empty', string>>;

const SCREWS = ['top-start', 'top-end', 'bottom-start', 'bottom-end'] as const;

// React 18 warns when useLayoutEffect is rendered on the server.
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Index of the tab a key leads to, or null when the key is not a tab navigation key. */
export function tabIndexForKey(key: string, current: number, count: number, rtl: boolean): number | null {
  if (count < 1) return null;
  const forward = rtl ? -1 : 1;
  switch (key) {
    case 'ArrowRight':
      return (current + forward + count) % count;
    case 'ArrowLeft':
      return (current - forward + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

type FocusableElement = Element & HTMLOrSVGElement;

function isFocusable(element: Element | null): element is FocusableElement {
  return element !== null && 'focus' in element;
}

const TAB_STOP_CANDIDATES = [
  'a[href]',
  'area[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'summary',
  'iframe',
  'audio[controls]',
  'video[controls]',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
].join(',');

function isRendered(element: Element, boundary: Element): boolean {
  if (element.closest('[hidden], [inert]')) return false;
  const view = element.ownerDocument.defaultView;
  if (!view) return true;
  if (view.getComputedStyle(element).visibility === 'hidden') return false;
  for (let node: Element | null = element; node && node !== boundary; node = node.parentElement) {
    if (view.getComputedStyle(node).display === 'none') return false;
  }
  return true;
}

function isRadio(element: Element): element is HTMLInputElement {
  return element.matches('input[type="radio"]');
}

/** Tab only stops on the checked radio of a group, so its siblings are not fence ends. */
function isSkippedRadio(element: Element, among: readonly Element[]): boolean {
  if (!isRadio(element) || element.checked || element.name === '') return false;
  return among.some(
    (other) =>
      isRadio(other) && other.checked && other.name === element.name && other.form === element.form,
  );
}

function tabStops(dialog: HTMLElement): HTMLElement[] {
  const reachable = Array.from(dialog.querySelectorAll<HTMLElement>(TAB_STOP_CANDIDATES)).filter(
    (element) => element.tabIndex >= 0 && !element.matches(':disabled') && isRendered(element, dialog),
  );
  return reachable.filter((element) => !isSkippedRadio(element, reachable));
}

/** Opens the dialog; false means the browser gave no modal and the keyboard fence is needed. */
function openAsModal(dialog: HTMLDialogElement): boolean {
  if (typeof dialog.showModal === 'function') {
    try {
      dialog.showModal();
      return true;
    } catch {
      // Refused by the browser (InvalidStateError): stay usable through the fence.
    }
  }
  dialog.setAttribute('open', '');
  return false;
}

function isOnBackdrop(dialog: HTMLElement, event: MouseEvent): boolean {
  // Both the backdrop and the dialog's own padding report the dialog as target.
  if (event.target !== dialog) return false;
  const box = dialog.getBoundingClientRect();
  return (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  );
}

/** Keeps focus, Tab and Escape inside a dialog that the browser does not make modal. */
function raiseFence(dialog: HTMLElement, requestClose: () => void): () => void {
  const doc = dialog.ownerDocument;
  let lastInside: FocusableElement | null = isFocusable(doc.activeElement) ? doc.activeElement : null;

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      requestClose();
      return;
    }
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;

    const stops = tabStops(dialog);
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (!first || !last) {
      event.preventDefault();
      dialog.focus();
      return;
    }
    const active = doc.activeElement;
    const inside = active !== dialog && dialog.contains(active);
    if (!inside || active === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };

  const onFocusIn = (): void => {
    const active = doc.activeElement;
    if (dialog.contains(active)) {
      if (isFocusable(active)) lastInside = active;
      return;
    }
    if (lastInside && dialog.contains(lastInside)) lastInside.focus();
    else tabStops(dialog)[0]?.focus();
  };

  // On document, in the bubble phase: content may handle a key first and prevent it.
  doc.addEventListener('keydown', onKeyDown);
  doc.addEventListener('focusin', onFocusIn);
  return () => {
    doc.removeEventListener('keydown', onKeyDown);
    doc.removeEventListener('focusin', onFocusIn);
  };
}

export function AccessCabinet({
  lang,
  onClose,
  panels,
  title,
  initial,
}: AccessCabinetProps): ReactElement {
  const text = TEXT[lang];
  const baseId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);

  const [selectedId, setSelectedId] = useState(initial);
  /** Tab holding the roving tabindex while focus is in the tab list; null follows the selection. */
  const [rovingId, setRovingId] = useState<string | null>(null);
  const [fenced, setFenced] = useState(false);

  const selectedIndex = Math.max(
    0,
    panels.findIndex((panel) => panel.id === selectedId),
  );
  const foundRoving = panels.findIndex((panel) => panel.id === rovingId);
  const rovingIndex = foundRoving === -1 ? selectedIndex : foundRoving;

  useIsomorphicLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  useIsomorphicLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const opener = dialog.ownerDocument.activeElement;
    const requestClose = (): void => onCloseRef.current();
    const isModal = openAsModal(dialog);
    setFenced(!isModal);
    dialog
      .querySelector<HTMLElement>('.cab-opt-tab[tabindex="0"], .cab-opt-close--only')
      ?.focus({ preventScroll: true });
    const lowerFence = isModal ? undefined : raiseFence(dialog, requestClose);

    let pressedOnBackdrop = false;
    const onMouseDown = (event: MouseEvent): void => {
      pressedOnBackdrop = event.button === 0 && isOnBackdrop(dialog, event);
    };
    const onClick = (event: MouseEvent): void => {
      // Requiring the press too ignores a text selection dragged out of the cabinet.
      const dismiss = pressedOnBackdrop && isOnBackdrop(dialog, event);
      pressedOnBackdrop = false;
      if (dismiss) requestClose();
    };
    const onCancel = (event: Event): void => {
      // A file input inside a panel also emits a bubbling "cancel".
      // A non-cancelable one is followed by "close", handled below.
      if (event.target !== dialog || !event.cancelable) return;
      event.preventDefault();
      requestClose();
    };
    const onNativeClose = (event: Event): void => {
      // Browsers may close without "cancel" on repeated Escape. The dialog is open again
      // when the late event comes from a StrictMode remount.
      if (event.target === dialog && !dialog.open) requestClose();
    };

    if (isModal) {
      dialog.addEventListener('mousedown', onMouseDown);
      dialog.addEventListener('click', onClick);
      dialog.addEventListener('cancel', onCancel);
      dialog.addEventListener('close', onNativeClose);
    }

    return () => {
      lowerFence?.();
      dialog.removeEventListener('mousedown', onMouseDown);
      dialog.removeEventListener('click', onClick);
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('close', onNativeClose);
      if (isModal) dialog.close();
      else dialog.removeAttribute('open');
      if (isFocusable(opener) && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const onTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const tabList = event.currentTarget.parentElement;
    if (!tabList) return;
    const rtl = window.getComputedStyle(tabList).direction === 'rtl';
    const nextIndex = tabIndexForKey(event.key, index, panels.length, rtl);
    const nextPanel = nextIndex === null ? undefined : panels[nextIndex];
    if (nextIndex === null || !nextPanel) return;
    event.preventDefault();
    setRovingId(nextPanel.id);
    const nextTab = tabList.children.item(nextIndex);
    if (isFocusable(nextTab)) nextTab.focus();
  };

  const onTabListBlur = (event: ReactFocusEvent<HTMLDivElement>): void => {
    // Coming back with Tab must land on the selected tab, not on the last one browsed.
    if (!event.currentTarget.contains(event.relatedTarget)) setRovingId(null);
  };

  const isEmpty = panels.length === 0;
  const titleId = `${baseId}-title`;

  return (
    <>
      {fenced && <div className="cab-opt-scrim" aria-hidden="true" onClick={onClose} />}
      <dialog
        ref={dialogRef}
        className={fenced ? 'cab-opt cab-opt--fenced' : 'cab-opt'}
        lang={lang}
        aria-labelledby={titleId}
        role={fenced ? 'dialog' : undefined}
        aria-modal="true"
        tabIndex={fenced ? -1 : undefined}
      >
        {SCREWS.map((corner) => (
          <span key={corner} className={`cab-opt-screw cab-opt-screw--${corner}`} aria-hidden="true" />
        ))}

        <header className="cab-opt-header">
          <h2 id={titleId} className="cab-opt-title">
            {title}
          </h2>
          <button
            type="button"
            className={isEmpty ? 'cab-opt-close cab-opt-close--only' : 'cab-opt-close'}
            onClick={onClose}
          >
            <span aria-hidden="true">✕</span>
            <span>{text.close}</span>
          </button>
        </header>

        {isEmpty ? (
          <p className="cab-opt-empty">{text.empty}</p>
        ) : (
          <>
            <div
              className="cab-opt-tabs"
              role="tablist"
              aria-label={text.sections}
              aria-orientation="horizontal"
              onBlur={onTabListBlur}
            >
              {panels.map((panel, index) => (
                <button
                  key={panel.id}
                  type="button"
                  role="tab"
                  id={`${baseId}-tab-${index}`}
                  className="cab-opt-tab"
                  aria-selected={index === selectedIndex}
                  aria-controls={`${baseId}-panel-${index}`}
                  tabIndex={index === rovingIndex ? 0 : -1}
                  onClick={() => {
                    setSelectedId(panel.id);
                    setRovingId(panel.id);
                  }}
                  onFocus={() => setRovingId(panel.id)}
                  onKeyDown={(event) => onTabKeyDown(event, index)}
                >
                  <span className="cab-opt-lamp" aria-hidden="true" />
                  <span>{panel.label}</span>
                </button>
              ))}
            </div>

            {/* Every panel stays mounted so that switching tabs keeps unsaved input. */}
            {panels.map((panel, index) => (
              <div
                key={panel.id}
                role="tabpanel"
                id={`${baseId}-panel-${index}`}
                className="cab-opt-panel"
                aria-labelledby={`${baseId}-tab-${index}`}
                hidden={index !== selectedIndex}
                tabIndex={0}
              >
                {panel.content}
              </div>
            ))}
          </>
        )}
      </dialog>
    </>
  );
}
