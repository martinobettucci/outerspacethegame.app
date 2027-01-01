/** @spec docs/BACKLOG.md#O1-132 | docs/DAT.md §14.247 */
/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { useEffect, useId, useReducer, useRef, useState } from 'react';
import type { MouseEvent, ReactNode, Ref } from 'react';
import { InnerHelpMark } from '../codex/help';
import './designPress.css';

export type PressLocale = 'en' | 'fr';

export interface PressMaterial {
  readonly key: string;
  readonly label: string;
  readonly tons: number;
}

export interface PressDesign {
  readonly key: string;
  readonly label: string;
  readonly image: string;
  readonly materials: readonly PressMaterial[];
  /** Game hours on this site, its government and its speed counted. */
  readonly hours: number;
}

export interface DesignPressProps {
  readonly locale: PressLocale;
  readonly designs: readonly PressDesign[];
  /** The plan to show first, when the player came for one. */
  readonly initial?: string;
  /** Resolves once the job is accepted (not finished); rejects otherwise. */
  readonly onPrint: (key: string) => Promise<void>;
  /** What the plan of this key is for, shown above its price (§14.139). */
  readonly about?: (key: string) => ReactNode;
  /** What printing this plan leaves on the world, when that matters. */
  readonly outlook?: (design: PressDesign) => ReactNode;
  /** Scanner canvas, displayed at 86 x 86 CSS pixels. */
  readonly stage: ReactNode;
}

/** The terms the player reviewed, frozen when the review opened. */
export interface PrintOrder {
  readonly design: PressDesign;
  readonly fingerprint: string;
}

export type PrintOutcome = 'accepted' | 'rejected';

export type PressState =
  | { readonly phase: 'idle' }
  | { readonly phase: 'review' | 'sending' | PrintOutcome; readonly order: PrintOrder };

export type PressAction =
  | { readonly type: 'review'; readonly order: PrintOrder }
  | { readonly type: 'reset' }
  | { readonly type: 'send' }
  | { readonly type: 'settle'; readonly outcome: PrintOutcome };

export interface PressNotice {
  readonly status: string;
  readonly alert: string;
}

interface PressCopy {
  readonly title: string;
  readonly select: string;
  readonly choose: string;
  readonly empty: string;
  readonly unavailable: string;
  readonly preview: (label: string) => string;
  readonly time: string;
  readonly hour: string;
  readonly hours: string;
  readonly recipe: string;
  readonly noMaterials: string;
  readonly teaching: string;
  readonly placement: string;
  readonly review: string;
  readonly reviewAgain: string;
  readonly print: string;
  readonly cancel: string;
  readonly onePlan: (label: string) => string;
  readonly stale: string;
  readonly sending: string;
  readonly accepted: (label: string) => string;
  readonly rejected: (label: string) => string;
}

const COPY: Readonly<Record<PressLocale, PressCopy>> = {
  en: {
    title: 'Plan press',
    select: 'Building plan',
    choose: 'Choose a plan',
    empty: 'No plan can be printed here right now.',
    unavailable: 'The selected plan is not available right now. Choose another one.',
    preview: (label) => `Building preview: ${label}`,
    time: 'Production time',
    hour: 'game hour',
    hours: 'game hours',
    recipe: 'Recipe for one plan',
    noMaterials: 'No materials required.',
    teaching: 'A single copy teaches the design where eligible.',
    placement: 'Placing the building costs extra.',
    review: 'Review print',
    reviewAgain: 'Review again',
    print: 'Print one plan',
    cancel: 'Cancel',
    onePlan: (label) => `1 plan: ${label}`,
    stale: 'This plan changed after your review. Nothing was ordered. Review it again.',
    sending: 'Sending the order…',
    accepted: (label) => `Order accepted: ${label}. Fabrication is pending; the plan is not ready yet.`,
    rejected: (label) =>
      `Order not accepted: ${label}. Check the press and your current jobs before trying again.`,
  },
  fr: {
    title: 'Presse à plans',
    select: 'Plan de bâtiment',
    choose: 'Choisir un plan',
    empty: 'Aucun plan ne peut être imprimé ici pour le moment.',
    unavailable: 'Le plan choisi est indisponible pour le moment. Choisissez-en un autre.',
    preview: (label) => `Aperçu du bâtiment\u00a0: ${label}`,
    time: 'Durée de fabrication',
    hour: 'heure de jeu',
    hours: 'heures de jeu',
    recipe: 'Recette pour un plan',
    noMaterials: 'Aucun matériau requis.',
    teaching: 'Un seul exemplaire enseigne le modèle là où il est admissible.',
    placement: 'La pose du bâtiment coûte un supplément.',
    review: 'Vérifier l’impression',
    reviewAgain: 'Vérifier à nouveau',
    print: 'Imprimer un plan',
    cancel: 'Annuler',
    onePlan: (label) => `1 plan\u00a0: ${label}`,
    stale: 'Ce plan a changé depuis votre vérification. Rien n’a été commandé. Vérifiez-le à nouveau.',
    sending: 'Envoi de la commande…',
    accepted: (label) =>
      `Commande acceptée\u00a0: ${label}. Fabrication en attente\u00a0; le plan n’est pas encore prêt.`,
    rejected: (label) =>
      `Commande non acceptée\u00a0: ${label}. Vérifiez la presse et les travaux en cours avant de réessayer.`,
  },
};

// Fifteen significant digits keep every authored decimal and drop binary noise.
const NUMBERS: Readonly<Record<PressLocale, Intl.NumberFormat>> = {
  en: new Intl.NumberFormat('en', { maximumSignificantDigits: 15 }),
  fr: new Intl.NumberFormat('fr', { maximumSignificantDigits: 15 }),
};

const PLURALS: Readonly<Record<PressLocale, Intl.PluralRules>> = {
  en: new Intl.PluralRules('en'),
  fr: new Intl.PluralRules('fr'),
};

const IDLE: PressState = { phase: 'idle' };
const SILENT: PressNotice = { status: '', alert: '' };

export function formatHours(hours: number, locale: PressLocale): string {
  const copy = COPY[locale];
  const tenths = Math.round(hours * 10) / 10;
  const unit = PLURALS[locale].select(tenths) === 'one' ? copy.hour : copy.hours;
  return `${NUMBERS[locale].format(tenths)}\u00a0${unit}`;
}

export function formatTons(tons: number, locale: PressLocale): string {
  return `${NUMBERS[locale].format(tons)}\u00a0T`;
}

export function findDesign(designs: readonly PressDesign[], key: string | null): PressDesign | undefined {
  return designs.find((design) => design.key === key);
}

/**
 * Identifies what an order commits to: plan, time and recipe. Labels, artwork
 * and material order are left out, so a locale switch or a reordered refresh
 * does not invalidate a review.
 */
export function fingerprintDesign(design: PressDesign): string {
  const recipe = design.materials
    .map(({ key, tons }) => [key, tons] as const)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return JSON.stringify([design.key, design.hours, recipe]);
}

export function createOrder(design: PressDesign): PrintOrder {
  return { design, fingerprint: fingerprintDesign(design) };
}

/** Returns the offered design if it still carries the reviewed terms. */
export function matchOrder(order: PrintOrder, designs: readonly PressDesign[]): PressDesign | undefined {
  const current = findDesign(designs, order.design.key);
  return current && fingerprintDesign(current) === order.fingerprint ? current : undefined;
}

export function pressReducer(state: PressState, action: PressAction): PressState {
  switch (action.type) {
    case 'review':
      return state.phase === 'sending' ? state : { phase: 'review', order: action.order };
    case 'reset':
      return state.phase === 'sending' ? state : IDLE;
    case 'send':
      return state.phase === 'review' ? { phase: 'sending', order: state.order } : state;
    case 'settle':
      return state.phase === 'sending' ? { phase: action.outcome, order: state.order } : state;
  }
}

/** Calls onPrint once. The failure reason is dropped so it can never be shown. */
export async function placeOrder(
  key: string,
  onPrint: DesignPressProps['onPrint'],
): Promise<PrintOutcome> {
  try {
    await onPrint(key);
    return 'accepted';
  } catch {
    return 'rejected';
  }
}

export function describeNotice(
  state: PressState,
  designs: readonly PressDesign[],
  locale: PressLocale,
): PressNotice {
  if (state.phase === 'idle') return SILENT;

  const copy = COPY[locale];
  const { design } = state.order;
  const label = findDesign(designs, design.key)?.label ?? design.label;

  switch (state.phase) {
    case 'review':
      return matchOrder(state.order, designs) ? SILENT : { status: '', alert: copy.stale };
    case 'sending':
      return { status: copy.sending, alert: '' };
    case 'accepted':
      return { status: copy.accepted(label), alert: '' };
    case 'rejected':
      return { status: '', alert: copy.rejected(label) };
  }
}

export interface ReviewPanelProps {
  readonly locale: PressLocale;
  readonly order: PrintOrder;
  readonly designs: readonly PressDesign[];
  readonly sending: boolean;
  readonly onConfirm: (event: MouseEvent<HTMLButtonElement>) => void;
  readonly onReviewAgain: () => void;
  readonly onCancel: () => void;
  readonly panelRef?: Ref<HTMLDivElement>;
  readonly outlook?: (design: PressDesign) => ReactNode;
}

export function ReviewPanel({
  locale,
  order,
  designs,
  sending,
  onConfirm,
  onReviewAgain,
  onCancel,
  panelRef,
  outlook,
}: ReviewPanelProps) {
  const id = useId();
  const copy = COPY[locale];
  const match = matchOrder(order, designs);
  const stale = !sending && !match;
  const shown = match ?? order.design;
  const recipe = shown.materials
    .map((material) => `${material.label} ${formatTons(material.tons, locale)}`)
    .join(', ');

  return (
    <div
      ref={panelRef}
      className="design-press__review"
      role="group"
      onKeyDown={event => {
        if (event.key === 'Escape' && !sending) {
          event.stopPropagation();
          onCancel();
        }
      }}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      aria-describedby={stale ? undefined : `${id}-summary`}
    >
      <h4 id={`${id}-title`} className="design-press__subtitle">
        {copy.review}
      </h4>
      {stale ? null : (
        <div id={`${id}-summary`} className="design-press__summary">
          <p>{copy.onePlan(shown.label)}</p>
          <p>{formatHours(shown.hours, locale)}</p>
          <p>{recipe || copy.noMaterials}</p>
          {outlook?.(shown)}
        </div>
      )}
      <div className="design-press__actions">
        {/* One element for both labels: focus survives a refresh that makes the review stale. */}
        <button
          type="button"
          className="ls-button" data-preview={true}
          aria-disabled={sending || (stale && !findDesign(designs, order.design.key))}
          onClick={stale ? onReviewAgain : onConfirm}
        >
          {stale ? copy.reviewAgain : recipe ? `${copy.print} · ${recipe}` : copy.print}
        </button>
        <button type="button" className="ls-button" aria-disabled={sending} onClick={onCancel}>
          {copy.cancel}
        </button>
      </div>
    </div>
  );
}

export function DesignPress({ locale, designs, onPrint, outlook, stage, about, initial }: DesignPressProps) {
  const id = useId();
  const copy = COPY[locale];
  const firstKey = designs[0]?.key ?? null;
  const [selectedKey, setSelectedKey] = useState(initial ?? firstKey);
  const [state, dispatch] = useReducer(pressReducer, IDLE);

  const inFlight = useRef(false);
  const restoreFocus = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Pin the first plan ever offered, so later refreshes cannot swap the selection.
  if (selectedKey === null && firstKey !== null) setSelectedKey(firstKey);

  const design = findDesign(designs, selectedKey);
  const notice = describeNotice(state, designs, locale);
  const sending = state.phase === 'sending';

  useEffect(() => {
    if (state.phase === 'review') {
      panelRef.current?.querySelector<HTMLButtonElement>('.design-press__actions button:last-child')?.focus();
    } else if (state.phase !== 'sending' && restoreFocus.current) {
      restoreFocus.current = false;
      triggerRef.current?.focus();
    }
  }, [state]);

  const select = (key: string) => {
    if (inFlight.current) return;
    setSelectedKey(key);
    dispatch({ type: 'reset' });
  };

  const review = () => {
    if (!design || inFlight.current) return;
    dispatch({ type: 'review', order: createOrder(design) });
  };

  const cancel = () => {
    if (inFlight.current) return;
    restoreFocus.current = true;
    dispatch({ type: 'reset' });
  };

  const confirm = async (event: MouseEvent<HTMLButtonElement>) => {
    // detail > 1 is the tail of a double click that began on "Review print".
    if (event.detail > 1 || inFlight.current) return;
    if (state.phase !== 'review' || !matchOrder(state.order, designs)) return;

    inFlight.current = true;
    dispatch({ type: 'send' });
    const outcome = await placeOrder(state.order.design.key, onPrint);
    inFlight.current = false;
    // Leave focus alone if the player moved on while the order was in flight.
    restoreFocus.current = panelRef.current?.contains(document.activeElement) ?? false;
    dispatch({ type: 'settle', outcome });
  };

  return (
    <section className="design-press" lang={locale} aria-labelledby={`${id}-title`} aria-busy={sending}>
      <div className="ls-help-title">
        <h3 id={`${id}-title`} className="design-press__title">
          {copy.title}
        </h3>
        <InnerHelpMark topic="press" />
      </div>

      <div className="design-press__field">
        <label htmlFor={`${id}-select`}>{copy.select}</label>
        <select
          id={`${id}-select`}
          className="ls-select design-press__select"
          value={design?.key ?? ''}
          disabled={sending || designs.length === 0}
          onChange={(event) => select(event.currentTarget.value)}
        >
          {design ? null : (
            <option value="" disabled>
              {copy.choose}
            </option>
          )}
          {designs.map(({ key, label }) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="design-press__optics">
        <div className="design-press__optic design-press__optic--stage">{stage}</div>
        <div className="design-press__optic">
          {design ? (
            <img
              key={design.key}
              src={design.image}
              alt={copy.preview(design.label)}
              width={86}
              height={86}
              decoding="async"
              draggable={false}
            />
          ) : null}
        </div>
      </div>

      {design ? (
        <div className="design-press__details">
          {about?.(design.key)}
          <dl className="design-press__terms">
            <div>
              <dt>{copy.time}</dt>
              <dd>{formatHours(design.hours, locale)}</dd>
            </div>
          </dl>
          <h4 className="design-press__subtitle">{copy.recipe}</h4>
          {design.materials.length > 0 ? (
            <dl className="design-press__terms">
              {design.materials.map((material) => (
                <div key={material.key}>
                  <dt>{material.label}</dt>
                  <dd>{formatTons(material.tons, locale)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>{copy.noMaterials}</p>
          )}
          <p className="design-press__note">{`${copy.teaching} ${copy.placement}`}</p>
        </div>
      ) : (
        <p className="design-press__note">{designs.length === 0 ? copy.empty : copy.unavailable}</p>
      )}

      {/* Both live regions stay mounted so that assistive tech announces changes. */}
      <div className="design-press__notices">
        <p role="status" className="design-press__notice">
          {notice.status}
        </p>
        <p role="alert" className="design-press__notice design-press__notice--alert">
          {notice.alert}
        </p>
      </div>

      {state.phase === 'review' || state.phase === 'sending' ? (
        <ReviewPanel
          panelRef={panelRef}
          outlook={outlook}
          locale={locale}
          order={state.order}
          designs={designs}
          sending={sending}
          onConfirm={(event) => void confirm(event)}
          onReviewAgain={review}
          onCancel={cancel}
        />
      ) : (
        <button
          ref={triggerRef}
          type="button"
          data-use-key
          className="ls-button" data-preview={true}
          aria-disabled={!design}
          onClick={review}
        >
          {copy.review}
        </button>
      )}
    </section>
  );
}
