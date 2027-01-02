/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactElement, SyntheticEvent } from 'react';

export type PledgeLang = 'fr' | 'en';
export type PledgeKind = 'call' | 'put';

/** Quantités en milli-tonnes ; `strike` en millionièmes de quote par unité de base. */
export type PledgeTerms = {
  kind: PledgeKind;
  mT: number;
  strike: number;
  premium: { resource: string; mT: number };
  days: number;
  depot: string;
};

export type PledgeDepot = { id: string; label: string };

export type PledgeEditorProps = {
  lang: PledgeLang;
  base: string;
  quote: string;
  label: (id: string) => string;
  resources: readonly string[];
  days: readonly number[];
  depots: readonly PledgeDepot[];
  busy: boolean;
  onReview: (input: PledgeTerms) => void;
};

/* ------------------------------------------------------------------ */
/* Lecture et validation, sans React                                   */
/* ------------------------------------------------------------------ */

export type NumericField = 'amount' | 'strike' | 'premium';
export type ChoiceField = 'kind' | 'premiumResource' | 'days' | 'depot';
export type PledgeField = NumericField | ChoiceField;

export type NumericProblem = 'empty' | 'comma' | 'format' | 'precision' | 'range' | 'swap';
export type ChoiceProblem = 'choose' | 'gone' | 'none';

/** Saisie brute : le texte reste tel que tapé, `null` signifie « pas encore choisi ». */
export type PledgeDraft = {
  kind: PledgeKind | null;
  amount: string;
  strike: string;
  premium: string;
  premiumResource: string | null;
  days: number | null;
  depot: string | null;
};

export type PledgeOptions = Pick<PledgeEditorProps, 'lang' | 'resources' | 'days' | 'depots'>;

export type PledgeErrors = Partial<Record<NumericField, NumericProblem>> &
  Partial<Record<ChoiceField, ChoiceProblem>>;

export type SwapTotal = { mT: bigint; exact: boolean };

export type PledgeCheck = {
  terms: PledgeTerms | null;
  errors: PledgeErrors;
  /** Total de quote, présent dès que quantité et taux sont lisibles, même hors limites. */
  swap: SwapTotal | null;
};

export type DecimalReading =
  | { ok: true; value: bigint }
  | { ok: false; problem: Exclude<NumericProblem, 'swap'> };

export const EMPTY_DRAFT: Readonly<PledgeDraft> = {
  kind: null,
  amount: '',
  strike: '',
  premium: '',
  premiumResource: null,
  days: null,
  depot: null,
};

type NumericRule = { places: number; min: bigint; max: bigint };

export const RULES: Readonly<Record<NumericField, NumericRule>> = {
  amount: { places: 3, min: 100n, max: 1_000_000_000n },
  strike: { places: 6, min: 1n, max: BigInt(Number.MAX_SAFE_INTEGER) },
  premium: { places: 3, min: 1n, max: 1_000_000_000n },
};

const MICROS = 1_000_000n;
const MAX_DIGITS = 20;

/** Ordre visuel des champs : le premier en erreur reçoit le focus. */
const FIELD_ORDER: readonly PledgeField[] = [
  'kind',
  'amount',
  'strike',
  'premium',
  'premiumResource',
  'days',
  'depot',
];

/**
 * Lit un décimal en entier mis à l'échelle, sans passer par un flottant.
 * La virgule n'est admise qu'en français : en anglais, « 1,500 » serait ambigu.
 */
export function readDecimal(text: string, lang: PledgeLang, rule: NumericRule): DecimalReading {
  const trimmed = text.trim();
  if (trimmed === '') return { ok: false, problem: 'empty' };
  if (lang === 'en' && trimmed.includes(',')) return { ok: false, problem: 'comma' };

  const match = /^([0-9]*)(?:[.,]([0-9]*))?$/.exec(trimmed);
  const whole = match?.[1] ?? '';
  const fraction = match?.[2] ?? '';
  if (match === null || whole + fraction === '') return { ok: false, problem: 'format' };
  if (fraction.length > rule.places) return { ok: false, problem: 'precision' };

  const digits = (whole + fraction.padEnd(rule.places, '0')).replace(/^0+/, '');
  if (digits.length > MAX_DIGITS) return { ok: false, problem: 'range' };
  const value = BigInt(digits === '' ? '0' : digits);
  if (value < rule.min || value > rule.max) return { ok: false, problem: 'range' };
  return { ok: true, value };
}

/** Quantité de quote pour toute la base, arrondie au plus proche, moitié vers le haut. */
export function swapTotal(baseMt: bigint, strike: bigint): SwapTotal {
  const product = baseMt * strike;
  return { mT: (product + MICROS / 2n) / MICROS, exact: product % MICROS === 0n };
}

function checkChoice<T>(chosen: T | null, offered: readonly T[]): ChoiceProblem | null {
  if (offered.length === 0) return 'none';
  if (chosen === null) return 'choose';
  return offered.includes(chosen) ? null : 'gone';
}

export function checkPledge(draft: PledgeDraft, options: PledgeOptions): PledgeCheck {
  const errors: PledgeErrors = {};

  const amount = readDecimal(draft.amount, options.lang, RULES.amount);
  const strike = readDecimal(draft.strike, options.lang, RULES.strike);
  const premium = readDecimal(draft.premium, options.lang, RULES.premium);
  if (!amount.ok) errors.amount = amount.problem;
  if (!strike.ok) errors.strike = strike.problem;
  if (!premium.ok) errors.premium = premium.problem;

  const swap = amount.ok && strike.ok ? swapTotal(amount.value, strike.value) : null;
  if (swap !== null && (swap.mT < RULES.amount.min || swap.mT > RULES.amount.max)) {
    errors.strike = 'swap';
  }

  if (draft.kind === null) errors.kind = 'choose';
  const resourceProblem = checkChoice(draft.premiumResource, options.resources);
  if (resourceProblem !== null) errors.premiumResource = resourceProblem;
  const daysProblem = checkChoice(draft.days, options.days);
  if (daysProblem !== null) errors.days = daysProblem;
  const depotProblem = checkChoice(
    draft.depot,
    options.depots.map((depot) => depot.id),
  );
  if (depotProblem !== null) errors.depot = depotProblem;

  if (
    Object.keys(errors).length > 0 ||
    !amount.ok ||
    !strike.ok ||
    !premium.ok ||
    draft.kind === null ||
    draft.premiumResource === null ||
    draft.days === null ||
    draft.depot === null
  ) {
    return { terms: null, errors, swap };
  }

  return {
    terms: {
      kind: draft.kind,
      mT: Number(amount.value),
      strike: Number(strike.value),
      premium: { resource: draft.premiumResource, mT: Number(premium.value) },
      days: draft.days,
      depot: draft.depot,
    },
    errors,
    swap,
  };
}

/* ------------------------------------------------------------------ */
/* Langue                                                              */
/* ------------------------------------------------------------------ */

/** Écrit exactement un entier mis à l'échelle ; indépendant des locales du serveur. */
export function formatScaled(value: bigint, places: number, lang: PledgeLang): string {
  const digits = value.toString().padStart(places + 1, '0');
  const cut = digits.length - places;
  const whole = digits.slice(0, cut).replace(/\B(?=(\d{3})+$)/g, lang === 'fr' ? '\u202f' : ',');
  const fraction = digits.slice(cut).replace(/0+$/, '');
  return fraction === '' ? whole : `${whole}${lang === 'fr' ? ',' : '.'}${fraction}`;
}

export function formatTonnes(mT: bigint, lang: PledgeLang): string {
  return `${formatScaled(mT, 3, lang)}\u00a0T`;
}

const en = {
  title: 'Write an agreement',
  kindLegend: 'What do you promise?',
  callName: 'Deliver on demand',
  putName: 'Take in on demand',
  callSides: (base: string, quote: string) => `You give: ${base}. You receive: ${quote}.`,
  putSides: (base: string, quote: string) => `You give: ${quote}. You receive: ${base}.`,
  amount: (base: string) => `Amount: ${base}`,
  strike: (base: string, quote: string) => `Rate: ${quote} for 1 T of ${base}`,
  premium: 'Premium',
  premiumResource: 'Premium paid in',
  days: 'Open for',
  dayCount: (count: number) => (count === 1 ? '1 day' : `${count} days`),
  depot: 'Depot',
  pick: 'Choose…',
  nothing: 'None available',
  limits: (min: string, max: string) => `${min} to ${max}`,
  decimals: (places: number) => `${places} decimals at most`,
  total: (goods: string) => `Swap total: ${goods}`,
  totalPending: 'Swap total: enter an amount and a rate',
  rounded: 'rounded to 0.001 T',
  aside: 'You set aside',
  against: 'The buyer can swap it for',
  reward: 'The buyer pays you, once',
  missing: 'to fill in',
  explainNone: 'Choose a promise to see what each side commits to.',
  explain: (held: string) =>
    `You set aside the full amount: ${held}. The buyer pays the premium once. Until expiry, the buyer decides whether to make the swap, always for the whole amount. You cannot refuse it.`,
  submit: 'Review the agreement',
  notYet: 'Nothing is set aside or posted at this step.',
  working: 'One moment…',
  toFix: (count: number) => (count === 1 ? '1 entry to complete.' : `${count} entries to complete.`),
  empty: 'Enter a number.',
  comma: 'Use a dot for decimals, and no commas.',
  format: 'Use digits only, with a dot for decimals.',
  precision: (places: number) => `Use ${places} decimals at most.`,
  range: (min: string, max: string) => `Enter a value from ${min} to ${max}.`,
  swap: (min: string, max: string) =>
    `The swap total must be from ${min} to ${max}. Change the rate or the amount.`,
  choose: 'Make a choice.',
  gone: 'Your earlier choice is no longer offered. Choose again.',
  none: 'Nothing is available here right now.',
};

const fr: typeof en = {
  title: 'Rédiger un accord',
  kindLegend: 'Que promettez-vous ?',
  callName: 'Livrer sur demande',
  putName: 'Reprendre sur demande',
  callSides: (base, quote) => `Vous donnez : ${base}. Vous recevez : ${quote}.`,
  putSides: (base, quote) => `Vous donnez : ${quote}. Vous recevez : ${base}.`,
  amount: (base) => `Quantité : ${base}`,
  strike: (base, quote) => `Taux : ${quote} pour 1 T (${base})`,
  premium: 'Prime',
  premiumResource: 'Prime payée en',
  days: 'Valable pendant',
  dayCount: (count) => (count <= 1 ? `${count} jour` : `${count} jours`),
  depot: 'Dépôt',
  pick: 'Choisir…',
  nothing: 'Aucun choix disponible',
  limits: (min, max) => `De ${min} à ${max}`,
  decimals: (places) => `${places} décimales au plus`,
  total: (goods) => `Total de l’échange : ${goods}`,
  totalPending: 'Total de l’échange : saisissez une quantité et un taux',
  rounded: 'arrondi à 0,001 T',
  aside: 'Vous mettez de côté',
  against: 'L’acheteur peut l’échanger contre',
  reward: 'L’acheteur vous paie, une seule fois',
  missing: 'à remplir',
  explainNone: 'Choisissez une promesse pour voir à quoi chacun s’engage.',
  explain: (held) =>
    `Vous mettez de côté toute la quantité : ${held}. L’acheteur paie la prime une seule fois. Jusqu’à l’échéance, c’est l’acheteur qui décide de faire ou non l’échange, toujours en totalité. Vous ne pouvez pas le refuser.`,
  submit: 'Relire l’accord',
  notYet: 'Rien n’est mis de côté ni publié à cette étape.',
  working: 'Un instant…',
  toFix: (count) => (count < 2 ? `${count} champ à compléter.` : `${count} champs à compléter.`),
  empty: 'Saisissez un nombre.',
  comma: 'Utilisez un point pour les décimales, sans virgule.',
  format: 'Chiffres uniquement, avec une virgule ou un point pour les décimales.',
  precision: (places) => `Utilisez ${places} décimales au plus.`,
  range: (min, max) => `Saisissez une valeur de ${min} à ${max}.`,
  swap: (min, max) =>
    `Le total de l’échange doit aller de ${min} à ${max}. Changez le taux ou la quantité.`,
  choose: 'Faites un choix.',
  gone: 'Votre choix précédent n’est plus proposé. Choisissez à nouveau.',
  none: 'Rien n’est disponible ici pour le moment.',
};

const COPY: Readonly<Record<PledgeLang, typeof en>> = { fr, en };

export function describeNumericProblem(
  problem: NumericProblem,
  field: NumericField,
  lang: PledgeLang,
): string {
  const copy = COPY[lang];
  const { places, min, max } = RULES[field];
  switch (problem) {
    case 'precision':
      return copy.precision(places);
    case 'range':
      return copy.range(formatScaled(min, places, lang), formatScaled(max, places, lang));
    case 'swap':
      return copy.swap(formatTonnes(RULES.amount.min, lang), formatTonnes(RULES.amount.max, lang));
    default:
      return copy[problem];
  }
}

export function describeChoiceProblem(problem: ChoiceProblem, lang: PledgeLang): string {
  return COPY[lang][problem];
}

/* ------------------------------------------------------------------ */
/* Composant                                                           */
/* ------------------------------------------------------------------ */

const DOUBLE_CLICK_MS = 600;

/**
 * La relecture peut s'ouvrir sous le pointeur : le second clic d'un double-clic
 * ne doit pas y activer un bouton. Les clics simples ne sont jamais retenus.
 */
function absorbSecondClick(doc: Document): void {
  const absorb = (event: MouseEvent): void => {
    if (event.detail <= 1) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  doc.addEventListener('click', absorb, true);
  setTimeout(() => doc.removeEventListener('click', absorb, true), DOUBLE_CLICK_MS);
}

function joinIds(...ids: readonly (string | null)[]): string {
  return ids.filter((id) => id !== null).join(' ');
}

function ErrorNote({ id, text }: { id: string; text: string | null }): ReactElement | null {
  return text === null ? null : (
    <p id={id} className="pledge__error">
      {text}
    </p>
  );
}

type NumberFieldProps = {
  id: string;
  field: NumericField;
  label: string;
  hint: string;
  value: string;
  error: string | null;
  readOnly: boolean;
  onChange: (text: string) => void;
  onLeave: () => void;
};

function NumberField(props: NumberFieldProps): ReactElement {
  const { id, field, label, hint, value, error, readOnly, onChange, onLeave } = props;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className="pledge__field">
      <label className="pledge__label" htmlFor={id}>
        {label}
      </label>
      <div className="pledge__entry">
        <input
          id={id}
          className="pledge__input"
          data-field={field}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          required
          readOnly={readOnly}
          value={value}
          aria-invalid={error !== null}
          aria-describedby={joinIds(error === null ? null : errorId, hintId)}
          onChange={(event) => onChange(event.currentTarget.value)}
          onBlur={onLeave}
        />
        <span className="pledge__unit" aria-hidden="true">
          T
        </span>
      </div>
      <p id={hintId} className="pledge__hint">
        {hint}
      </p>
      <ErrorNote id={errorId} text={error} />
    </div>
  );
}

type ChoiceListProps = {
  id: string;
  field: 'premiumResource' | 'depot';
  label: string;
  choices: readonly PledgeDepot[];
  value: string | null;
  placeholder: string;
  error: string | null;
  busy: boolean;
  onChange: (id: string) => void;
};

function ChoiceList(props: ChoiceListProps): ReactElement {
  const { id, field, label, choices, value, placeholder, error, busy, onChange } = props;
  const errorId = `${id}-error`;
  const shown = choices.some((choice) => choice.id === value) ? (value ?? '') : '';
  return (
    <div className="pledge__field">
      <label className="pledge__label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="pledge__input pledge__select"
        data-field={field}
        required
        value={shown}
        aria-disabled={busy}
        aria-invalid={error !== null}
        aria-describedby={error === null ? undefined : errorId}
        onChange={(event) => onChange(event.currentTarget.value)}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {choices.map((choice) => (
          <option key={choice.id} value={choice.id}>
            {choice.label}
          </option>
        ))}
      </select>
      <ErrorNote id={errorId} text={error} />
    </div>
  );
}

function PledgeForm(props: PledgeEditorProps): ReactElement {
  const { lang, base, quote, label, resources, days, depots, busy, onReview } = props;
  const copy = COPY[lang];
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const enterHeld = useRef(false);
  const submitQueued = useRef(false);

  const [draft, setDraft] = useState<PledgeDraft>(EMPTY_DRAFT);
  const [left, setLeft] = useState<Partial<Record<NumericField, boolean>>>({});
  const [refusal, setRefusal] = useState<{ field: PledgeField } | null>(null);

  // Après le rendu, pour que le message d'erreur soit déjà relié au champ focalisé.
  useEffect(() => {
    if (refusal === null) return;
    formRef.current?.querySelector<HTMLElement>(`[data-field="${refusal.field}"]`)?.focus();
  }, [refusal]);

  const { terms, errors, swap } = checkPledge(draft, { lang, resources, days, depots });
  const errorCount = Object.keys(errors).length;

  const edit = (patch: Partial<PledgeDraft>): void => {
    if (!busy) setDraft((current) => ({ ...current, ...patch }));
  };

  const numericError = (field: NumericField): string | null => {
    const problem = errors[field];
    if (problem === undefined) return null;
    const due = refusal !== null || (left[field] === true && problem !== 'empty');
    return due ? describeNumericProblem(problem, field, lang) : null;
  };

  const choiceError = (field: ChoiceField): string | null => {
    const problem = errors[field];
    if (problem === undefined) return null;
    const due = refusal !== null || problem !== 'choose';
    return due ? describeChoiceProblem(problem, lang) : null;
  };

  const review = (): void => {
    if (busy) return;
    if (terms === null) {
      const field = FIELD_ORDER.find((name) => errors[name] !== undefined);
      if (field !== undefined) setRefusal({ field });
      return;
    }
    setRefusal(null);
    if (formRef.current !== null) absorbSecondClick(formRef.current.ownerDocument);
    onReview(terms);
  };

  // Au clavier, l'envoi attend le relâchement d'Entrée : la touche maintenue ne
  // répète pas l'envoi et ne valide pas la relecture qui vient de s'ouvrir.
  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>): void => {
    event.preventDefault();
    event.stopPropagation();
    if (enterHeld.current) submitQueued.current = true;
    else review();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>): void => {
    if (event.key !== 'Enter') return;
    if (event.repeat) event.preventDefault();
    else enterHeld.current = true;
  };
  const handleKeyUp = (event: KeyboardEvent<HTMLFormElement>): void => {
    if (event.key !== 'Enter') return;
    const queued = submitQueued.current;
    enterHeld.current = false;
    submitQueued.current = false;
    if (queued) review();
  };
  const dropGesture = (): void => {
    enterHeld.current = false;
    submitQueued.current = false;
  };

  const baseName = label(base);
  const quoteName = label(quote);
  const goods = (mT: bigint, name: string): string => `${formatTonnes(mT, lang)} · ${name}`;

  const amount = readDecimal(draft.amount, lang, RULES.amount);
  const premium = readDecimal(draft.premium, lang, RULES.premium);
  const baseGoods = amount.ok ? goods(amount.value, baseName) : null;
  const quoteGoods =
    swap !== null && errors.strike === undefined ? goods(swap.mT, quoteName) : null;
  const premiumGoods =
    premium.ok && draft.premiumResource !== null && errors.premiumResource === undefined
      ? goods(premium.value, label(draft.premiumResource))
      : null;

  const limits = (field: NumericField): string =>
    copy.limits(
      formatScaled(RULES[field].min, RULES[field].places, lang),
      formatScaled(RULES[field].max, RULES[field].places, lang),
    );
  const totalText =
    swap === null
      ? copy.totalPending
      : `${copy.total(goods(swap.mT, quoteName))}${swap.exact ? '' : ` (${copy.rounded})`}`;

  const ledger: readonly { term: string; value: string | null }[] = [
    {
      term: copy.aside,
      value: draft.kind === null ? null : draft.kind === 'call' ? baseGoods : quoteGoods,
    },
    {
      term: copy.against,
      value: draft.kind === null ? null : draft.kind === 'call' ? quoteGoods : baseGoods,
    },
    { term: copy.reward, value: premiumGoods },
  ];

  const kinds = [
    { kind: 'call', name: copy.callName, sides: copy.callSides(baseName, quoteName) },
    { kind: 'put', name: copy.putName, sides: copy.putSides(baseName, quoteName) },
  ] as const;

  const kindError = choiceError('kind');
  const daysError = choiceError('days');
  const status = busy
    ? copy.working
    : refusal !== null && errorCount > 0
      ? copy.toFix(errorCount)
      : '';

  return (
    <form
      ref={formRef}
      className="pledge"
      lang={lang}
      noValidate
      aria-labelledby={`${uid}-title`}
      aria-busy={busy}
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={dropGesture}
    >
      <header className="pledge__head">
        <h2 id={`${uid}-title`} className="pledge__title">
          {copy.title}
        </h2>
        <p className="pledge__pair">{`${baseName} ⇄ ${quoteName}`}</p>
      </header>

      <fieldset
        className="pledge__group"
        role="radiogroup"
        aria-required="true"
        aria-invalid={kindError !== null}
        aria-describedby={joinIds(
          kindError === null ? null : `${uid}-kind-error`,
          `${uid}-explain`,
        )}
      >
        <legend className="pledge__label">{copy.kindLegend}</legend>
        <div className="pledge__pairing">
          {kinds.map(({ kind, name, sides }) => (
            <label key={kind} className="pledge__key pledge__key--wide">
              <input
                className="pledge__lamp"
                data-field="kind"
                type="radio"
                name={`${uid}-kind`}
                value={kind}
                checked={draft.kind === kind}
                aria-disabled={busy}
                onChange={() => edit({ kind })}
              />
              <span className="pledge__key-text">
                <strong>{name}</strong>
                <span className="pledge__hint">{sides}</span>
              </span>
            </label>
          ))}
        </div>
        <ErrorNote id={`${uid}-kind-error`} text={kindError} />
      </fieldset>

      <div className="pledge__pairing">
        <NumberField
          id={`${uid}-amount`}
          field="amount"
          label={copy.amount(baseName)}
          hint={limits('amount')}
          value={draft.amount}
          error={numericError('amount')}
          readOnly={busy}
          onChange={(text) => edit({ amount: text })}
          onLeave={() => setLeft((current) => ({ ...current, amount: true }))}
        />
        <NumberField
          id={`${uid}-strike`}
          field="strike"
          label={copy.strike(baseName, quoteName)}
          hint={`${copy.decimals(RULES.strike.places)}. ${totalText}`}
          value={draft.strike}
          error={numericError('strike')}
          readOnly={busy}
          onChange={(text) => edit({ strike: text })}
          onLeave={() => setLeft((current) => ({ ...current, strike: true }))}
        />
        <NumberField
          id={`${uid}-premium`}
          field="premium"
          label={copy.premium}
          hint={limits('premium')}
          value={draft.premium}
          error={numericError('premium')}
          readOnly={busy}
          onChange={(text) => edit({ premium: text })}
          onLeave={() => setLeft((current) => ({ ...current, premium: true }))}
        />
        <ChoiceList
          id={`${uid}-resource`}
          field="premiumResource"
          label={copy.premiumResource}
          choices={resources.map((id) => ({ id, label: label(id) }))}
          value={draft.premiumResource}
          placeholder={resources.length === 0 ? copy.nothing : copy.pick}
          error={choiceError('premiumResource')}
          busy={busy}
          onChange={(id) => edit({ premiumResource: id })}
        />
      </div>

      <fieldset
        className="pledge__group"
        role="radiogroup"
        aria-required="true"
        aria-invalid={daysError !== null}
        aria-describedby={daysError === null ? undefined : `${uid}-days-error`}
      >
        <legend className="pledge__label">{copy.days}</legend>
        <div className="pledge__keys">
          {days.map((count) => (
            <label key={count} className="pledge__key">
              <input
                className="pledge__lamp"
                data-field="days"
                type="radio"
                name={`${uid}-days`}
                value={count}
                checked={draft.days === count}
                aria-disabled={busy}
                onChange={() => edit({ days: count })}
              />
              <span className="pledge__key-text">{copy.dayCount(count)}</span>
            </label>
          ))}
        </div>
        <ErrorNote id={`${uid}-days-error`} text={daysError} />
      </fieldset>

      <ChoiceList
        id={`${uid}-depot`}
        field="depot"
        label={copy.depot}
        choices={depots}
        value={draft.depot}
        placeholder={depots.length === 0 ? copy.nothing : copy.pick}
        error={choiceError('depot')}
        busy={busy}
        onChange={(id) => edit({ depot: id })}
      />

      <div className="pledge__screen">
        <dl className="pledge__ledger">
          {ledger.map(({ term, value }) => (
            <div key={term} className="pledge__line">
              <dt>{term}</dt>
              <dd className={value === null ? 'pledge__missing' : undefined}>
                {value ?? copy.missing}
              </dd>
            </div>
          ))}
        </dl>
        <p id={`${uid}-explain`} className="pledge__explain">
          {draft.kind === null
            ? copy.explainNone
            : copy.explain(draft.kind === 'call' ? baseName : quoteName)}
        </p>
      </div>

      <footer className="pledge__foot">
        <p className="pledge__status" role="status">
          {status}
        </p>
        <button
          type="submit"
          className="pledge__submit"
          aria-disabled={busy}
          aria-describedby={`${uid}-not-yet`}
        >
          {copy.submit}
        </button>
        <p id={`${uid}-not-yet`} className="pledge__hint">
          {copy.notYet}
        </p>
      </footer>
    </form>
  );
}

/** La clé vide la saisie si la paire change : un taux n'a de sens que pour sa paire. */
export function PledgeEditor(props: PledgeEditorProps): ReactElement {
  return <PledgeForm key={JSON.stringify([props.base, props.quote])} {...props} />;
}
