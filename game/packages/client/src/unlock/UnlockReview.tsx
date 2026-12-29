/** @spec docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** @spec docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §§9, 18 | docs/DESIGN_GUIDE.md §5 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.94 | docs/MANUAL_PLAN.md §§5, 10.76 */
import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Hammer, KeyRound, LockOpen, MapPin, TriangleAlert, Wallet, X } from 'lucide-react';
import { technologySubject, type PurposeKind, type TechNodeKey } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { AboutSection } from '../components/About';
import { FirstMineNotice } from '../components/FirstMineNotice';
import { ResourceIcon } from '../components/InventoryVisuals';
import { useDialogFocus } from '../components/useDialogFocus';
import { useOwnerFocus } from '../components/useOwnerFocus';
import { crewWords } from '../i18n/construction';
import { technologyNote } from '../i18n/technologyLabels';
import { problemText } from '../i18n/problems';
import { useLanguage } from '../i18n/session';
import { type Language, resourceName } from '../i18n/terms';
import { bill, nodeName, refusalReason, siteText, tonnes, unlockCopy } from './unlockCopy';
import { termsOf, unlockBrief, type MaterialLine, type UnlockBrief } from './unlockBrief';
import './unlock.css';

type Held = 'inStore' | 'afterwards' | 'delivered';

/** A programme is not a thing of the catalogues: its review says what it grants. */
const PURPOSE_KINDS: Partial<Record<UnlockBrief['kind'], PurposeKind>> = {
  building: 'building', unit: 'unit', accessory: 'gear',
};

/** One order, sent once: a second press, a second click or a late close does nothing. */
export function useOrderOnce(pay: () => Promise<void>, close: () => void) {
  const sent = useRef(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<{ error: unknown } | null>(null);
  const dismiss = () => {
    if (!sent.current) close();
  };
  const confirm = async (event: MouseEvent<HTMLButtonElement>, ready: boolean) => {
    // The second half of the click that opened this window is not consent.
    if (!ready || sent.current || event.detail > 1) return;
    sent.current = true;
    setBusy(true);
    setRefusal(null);
    try {
      await pay();
    } catch (error) {
      sent.current = false;
      setBusy(false);
      setRefusal({ error });
      return;
    }
    close();
  };
  return { sent, busy, refusal, dismiss, confirm };
}

export interface ReviewDialogProps {
  testId: string;
  order: ReturnType<typeof useOrderOnce>;
  eyebrow: string;
  title: string;
  icon: ReactNode;
  closeLabel: string;
  cancelLabel: string;
  /** Element that states what the key does. */
  describedBy?: string;
  /** Whether the key that pays can send the order. */
  ready: boolean;
  action: ReactNode;
  /** Why the key cannot pay, or what moved since the window opened. */
  answer?: ReactNode;
  children: ReactNode;
}

/** The one window of an order that spends goods or cannot be undone. */
export function ReviewDialog({
  testId, order, eyebrow, title, icon, closeLabel, cancelLabel, describedBy, ready, action, answer, children,
}: ReviewDialogProps) {
  const id = useId();
  const cancel = useRef<HTMLButtonElement>(null);
  const { busy, dismiss, confirm } = order;
  useOwnerFocus();
  const dialog = useDialogFocus(dismiss);
  // The focus opens on Cancel, never on the key that pays.
  useEffect(() => cancel.current?.focus(), []);

  return createPortal(
    <div className="unlock-layer" data-testid={testId}>
      <div
        ref={dialog}
        className="unlock-review"
        role="dialog"
        aria-modal="true"
        aria-labelledby={id + '-title'}
        aria-describedby={describedBy}
        aria-busy={busy}
        tabIndex={-1}
        // The key that opened this window, held down, neither closes nor pays.
        onKeyDown={(event) => {
          if (event.repeat && event.key === 'Enter') event.preventDefault();
        }}
      >
        <header>
          {icon}
          <div>
            <small>{eyebrow}</small>
            <h2 id={id + '-title'}>{title}</h2>
          </div>
          <button type="button" className="unlock-close" aria-label={closeLabel} disabled={busy} onClick={dismiss}>
            <X size={18} aria-hidden />
          </button>
        </header>

        <div className="unlock-body" tabIndex={0} role="group" aria-labelledby={id + '-title'}>
          {children}
        </div>

        <footer>
          <div className="unlock-answer" aria-live="polite">{answer}</div>
          <button
            ref={cancel}
            type="button"
            className="unlock-cancel"
            disabled={busy}
            // A double click on the key that opened the window does not close it.
            onClick={(event) => event.detail > 1 || dismiss()}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="unlock-confirm"
            aria-disabled={!ready}
            data-ready={ready || undefined}
            onClick={(event) => void confirm(event, ready)}
          >
            {action}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

export function Materials({ lines, lang, held }: { lines: readonly MaterialLine[]; lang: Language; held: Held }) {
  const copy = unlockCopy[lang];
  return (
    <ul className="unlock-bill">
      {lines.map((line) => (
        <li key={line.key} data-short={line.missing > 0 || undefined}>
          <ResourceIcon resource={line.key} size={26} decorative />
          <span>{resourceName(lang, line.key)}</span>
          <strong>{tonnes(line.need, lang)}</strong>
          <small>
            {tonnes(line.held, lang, 'stock')} {copy[held]}
            {line.missing > 0 && <b> · {copy.short(tonnes(line.missing, lang))}</b>}
          </small>
        </li>
      ))}
    </ul>
  );
}

/** What an unlock gives, what one construction still costs, and where it goes. */
export function UnlockOutcome({
  brief,
  name,
  world,
  lang,
  delivery,
}: {
  brief: UnlockBrief;
  name: string;
  world: string;
  lang: Language;
  /** A programme is paid in deliveries. Only the last one unlocks it. */
  delivery?: { final: boolean };
}) {
  const copy = unlockCopy[lang];
  if (brief.kind === 'study') return (
    <section className="unlock-block" data-part="grant" data-wide>
      <h3><KeyRound size={15} aria-hidden /> {copy.grants}</h3>
      <p>{crewWords[lang].applies(name, world)}</p>
    </section>
  );
  const make = brief.kind === 'accessory';
  return (
    <>
      <section className="unlock-block" data-part="grant">
        <h3>
          <KeyRound size={15} aria-hidden /> {delivery && !delivery.final ? copy.grantsLater : copy.grants}
        </h3>
        <p>{copy.grant[brief.kind](name, world)}</p>
      </section>
      <section className="unlock-block" data-part="build">
        <h3>
          <Hammer size={15} aria-hidden /> {copy.build[brief.kind]}
        </h3>
        <Materials lines={brief.build} lang={lang} held={delivery ? 'delivered' : brief.price.length ? 'afterwards' : 'inStore'} />
        {brief.kind === 'building' ? <p>{copy.alongTheWay}</p> : brief.instalments && <p>{copy.instalments}</p>}
      </section>
      <section className="unlock-block" data-part="site">
        <h3>
          <MapPin size={15} aria-hidden /> {copy.site[brief.kind]}
        </h3>
        <p>{siteText(brief.site, lang)}</p>
      </section>
      {brief.waits.length > 0 && (
        <div className="unlock-warning" role="note">
          <TriangleAlert size={17} aria-hidden />
          <div>
            <strong>
              {brief.payable && !brief.bar && !brief.known && (delivery?.final ?? true)
                ? make ? copy.makeTitle : copy.waitTitle
                : make ? copy.makeLater : copy.waitLater}
            </strong>
            <ul>
              {brief.waits.map((wait) => (
                <li key={wait}>{copy.waits[wait]}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

export interface UnlockReviewProps {
  /** Live reading of the world. The review follows each new one. */
  world: PlanetDetail | undefined;
  node: TechNodeKey;
  /** Name used by the screen that opened the review. */
  title?: string;
  /** A printed plan pays instead of materials. */
  withPlan?: boolean;
  /** Sends the order. Resolves once it is accepted and throws when refused. */
  pay: () => Promise<void>;
  close: () => void;
}

/**
 * The one confirmation before an unlock is paid, whatever screen asks for it.
 * Only the confirm button sends the order.
 */
export function UnlockReview({ world, node, title, withPlan = false, pay, close }: UnlockReviewProps) {
  const lang = useLanguage();
  const copy = unlockCopy[lang];
  const id = useId();
  const order = useOrderOnce(pay, close);
  const { busy, refusal, sent } = order;

  const brief = world && unlockBrief(world, node, withPlan ? 'plan' : 'materials');
  const terms = brief && termsOf(brief);
  const agreed = useRef(terms);
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    // The accepted order also changes the world. Only a price that moves
    // before the payment needs a second look.
    if (sent.current || !terms) return;
    if (agreed.current && agreed.current !== terms) setMoved(true);
    agreed.current = terms;
  }, [terms, sent]);

  const name = title ?? nodeName(lang, node);
  const reason = brief && !busy ? refusalReason(brief, lang) : null;
  const ready = !!brief && !busy && !reason;
  const price = brief && (brief.plans === null ? bill(brief.price, lang) : copy.onePlan);

  return (
    <ReviewDialog
      testId="unlock-review"
      order={order}
      eyebrow={copy.eyebrow + (world ? ' · ' + world.name : '')}
      title={copy.dialog(name)}
      icon={<LockOpen size={22} aria-hidden />}
      closeLabel={copy.close}
      cancelLabel={copy.cancel}
      describedBy={id + '-paid'}
      ready={ready}
      answer={refusal && !brief?.known ? (
        <p role="alert">{problemText(refusal.error, lang, true)}</p>
      ) : reason ? (
        <p>{reason}</p>
      ) : moved && !busy ? (
        <p>{copy.moved}</p>
      ) : null}
      action={<>
        {brief?.known && !busy ? <Check size={16} aria-hidden /> : <LockOpen size={16} aria-hidden />}
        <span>{busy ? copy.busy : price ? copy.action(name, price) : copy.dialog(name)}</span>
      </>}
    >
      {brief ? (
        <>
          {brief.kind === 'study' && (
            <section className="unlock-block" data-part="about" data-wide>
              <p>{technologyNote(lang, node)}</p>
            </section>
          )}
          {PURPOSE_KINDS[brief.kind] && (
            <AboutSection kind={PURPOSE_KINDS[brief.kind]!} itemKey={technologySubject(node)} world={world}
              said={{ one: brief.waits.includes('max'), plot: brief.site.kind === 'none' }} />
          )}
          <section className="unlock-block" data-part="price" id={id + '-paid'}>
            <h3>
              <Wallet size={15} aria-hidden /> {copy.paid}
            </h3>
            {brief.plans === null ? (
              <Materials lines={brief.price} lang={lang} held="inStore" />
            ) : (
              <p className="unlock-plan">
                <strong>{copy.plan}</strong> <small>{copy.planLeft(Math.max(0, brief.plans - 1))}</small>
              </p>
            )}
            {brief.schema?.lines(lang).map((line) => <p key={line} className="unlock-schema">{line}</p>)}
            <p className="unlock-final">{brief.plans === null ? copy.paidNote : copy.planNote}</p>
          </section>
          <UnlockOutcome brief={brief} name={name} world={world.name} lang={lang} />
          {!reason && brief.plans === null && (
            <FirstMineNotice
              world={world}
              node={node}
              oreT={brief.price.find((line) => line.key === 'ore')?.need ?? 0}
            />
          )}
        </>
      ) : (
        <p role="status">{copy.reading}</p>
      )}
    </ReviewDialog>
  );
}
