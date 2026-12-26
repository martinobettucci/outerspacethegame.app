/** @spec docs/BACKLOG.md#O5-20 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DESIGN_GUIDE.md §16 | docs/DESIGN_SYSTEM.md §§1.5 bis, 6.14 | docs/DESIGN_SYSTEM_APP.md §14.126 | docs/MANUAL_PLAN.md §10.108 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { useEffect, useId, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { ArrowRight, Check, Lock, X } from 'lucide-react';
import {
  DEPOSIT_COUNT_MAX,
  DEPOSIT_COUNT_MIN,
  DEPOSIT_WINDOW_DAYS,
  depositRanges,
  isDepositPercent,
} from '@atg/shared';
import './charterDesk.css';

/* -------------------------------------------------------------------------- */
/* Public types                                                               */
/* -------------------------------------------------------------------------- */

export type Language = 'en' | 'fr';

/** A is the best grade, F the most ordinary. */
export type Grade = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export interface Order {
  worlds: 1 | 5;
  minimumGrade: 'C' | 'D' | 'E' | null;
}

export interface Quote {
  simulated: true;
  currency: 'EUR';
  order: Order;
  /** Base price of the whole order, not of a single world. */
  baseCents: number;
  surchargeCentsPerWorld: number;
  totalCents: number;
  originalWeights: Record<Grade, number>;
  offeredWeights: Record<Grade, number>;
  totalWeight: number;
  /** Share of the ordinary deposits in every world of this quote. */
  depositPercent: number;
}

export interface ReceiptWorld {
  id: string;
  name: string;
  grade: Grade;
  distance: number;
}

export interface CharterDeskProps {
  language: Language;
  /** Server state. Every price and every odd on screen comes from here. */
  quote: Quote;
  /** Must be true from the moment a callback starts work until it settles. */
  busy: boolean;
  error?: string;
  /**
   * An order different from `quote.order` asks for a new preview. An order
   * equal to `quote.order` asks for the final, reserved quote.
   */
  review: (draft: Order) => void;
  commit: () => void;
  cancel: () => void;
  close: () => void;
  approved: boolean;
  /** Optional guarded hardware in place of the ordinary confirmation buttons. */
  guard?: ReactNode;
  /** Present only once the simulated debit has succeeded on the server. */
  receipt?: readonly ReceiptWorld[];
  visit: (id: string) => void;
}

export type QuoteIssue = 'nature' | 'amount' | 'odds' | 'grade' | 'content';

/* -------------------------------------------------------------------------- */
/* Pure rules, exported for tests                                             */
/* -------------------------------------------------------------------------- */

export const GRADES: readonly Grade[] = ['A', 'B', 'C', 'D', 'E', 'F'];

const WORLD_CHOICES: readonly Order['worlds'][] = [1, 5];
const MINIMUM_CHOICES: readonly Order['minimumGrade'][] = [null, 'E', 'D', 'C'];

const LOCALES: Record<Language, string> = { en: 'en-GB', fr: 'fr-FR' };
const MISSING = '—';

export function sameOrder(a: Order, b: Order): boolean {
  return a.worlds === b.worlds && a.minimumGrade === b.minimumGrade;
}

/** True when the order's minimum still lets this grade be drawn. */
export function isGradeIncluded(grade: Grade, minimum: Order['minimumGrade']): boolean {
  return minimum === null || GRADES.indexOf(grade) <= GRADES.indexOf(minimum);
}

function isCents(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

export function formatShare(percent: number, language: Language): string {
  if (!isDepositPercent(percent)) return MISSING;
  return new Intl.NumberFormat(LOCALES[language], { style: 'percent' }).format(percent / 100);
}

export function formatCents(cents: number, language: Language): string {
  if (!isCents(cents)) return MISSING;
  return new Intl.NumberFormat(LOCALES[language], {
    style: 'currency',
    currency: 'EUR',
  }).format(cents / 100);
}

/**
 * Two decimals, without ever rounding a possible grade down to 0% or an
 * uncertain one up to 100%.
 */
export function formatOdds(ratio: number | null, language: Language): string {
  if (ratio === null || !Number.isFinite(ratio) || ratio < 0 || ratio > 1) return MISSING;
  const percent = (value: number, digits: number): string =>
    new Intl.NumberFormat(LOCALES[language], {
      style: 'percent',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  if (ratio === 0 || ratio === 1) return percent(ratio, 0);
  if (ratio < 0.0001) return `<${percent(0.0001, 2)}`;
  if (ratio > 0.9999) return `>${percent(0.9999, 2)}`;
  return percent(ratio, 2);
}

function sumWeights(weights: Partial<Record<Grade, number>> | undefined): number | null {
  if (!weights) return null;
  let sum = 0;
  for (const grade of GRADES) {
    const weight = weights[grade];
    if (weight === undefined || !Number.isFinite(weight) || weight < 0) return null;
    sum += weight;
  }
  return Number.isFinite(sum) && sum > 0 ? sum : null;
}

/**
 * Odds of one grade within its own set of weights. A set with any missing or
 * invalid weight yields null for every grade, since each share would be wrong.
 */
export function gradeOdds(
  weights: Partial<Record<Grade, number>> | undefined,
  grade: Grade,
): number | null {
  const sum = sumWeights(weights);
  const weight = weights?.[grade];
  return sum === null || weight === undefined ? null : weight / sum;
}

function nearlyEqual(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

/** First reason this quote must not be confirmed, or null when it is coherent. */
export function quoteIssue(quote: Quote): QuoteIssue | null {
  // Server data can break its declared type, so these literals are rechecked.
  const received: { simulated: unknown; currency: unknown } = quote;
  if (received.simulated !== true || received.currency !== 'EUR') return 'nature';

  const { baseCents, surchargeCentsPerWorld, totalCents, order } = quote;
  if (![baseCents, surchargeCentsPerWorld, totalCents].every(isCents)) return 'amount';
  if (baseCents + surchargeCentsPerWorld * order.worlds !== totalCents) return 'amount';

  const offered = sumWeights(quote.offeredWeights);
  const original = sumWeights(quote.originalWeights);
  if (offered === null || original === null) return 'odds';
  // The total may describe the offered set or the unfiltered one.
  if (!nearlyEqual(quote.totalWeight, offered) && !nearlyEqual(quote.totalWeight, original)) {
    return 'odds';
  }

  const leaks = GRADES.some(
    (grade) => !isGradeIncluded(grade, order.minimumGrade) && quote.offeredWeights[grade] > 0,
  );
  if (leaks) return 'grade';
  return isDepositPercent(quote.depositPercent) ? null : 'content';
}

/**
 * Selection still to be requested once the desk is idle. A selection already
 * sent is never repeated automatically, so a failing server is not hammered.
 */
export function followUpOrder(pending: Order | null, lastSent: Order | null, quoted: Order): Order | null {
  if (pending === null || sameOrder(pending, quoted)) return null;
  if (lastSent !== null && sameOrder(pending, lastSent)) return null;
  return pending;
}

export interface SubmitLatch {
  held: () => boolean;
  /** Runs the action unless one is already in progress. Returns whether it ran. */
  run: (action: () => void) => boolean;
  release: () => void;
}

/** Synchronous guard covering the gap between a click and `busy` coming back. */
export function createSubmitLatch(): SubmitLatch {
  let held = false;
  return {
    held: () => held,
    run: (action) => {
      if (held) return false;
      held = true;
      try {
        action();
      } catch (cause) {
        held = false;
        throw cause;
      }
      return true;
    },
    release: () => {
      held = false;
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Copy                                                                       */
/* -------------------------------------------------------------------------- */

interface Copy {
  title: string;
  close: string;
  notice: string;
  worldsLegend: string;
  worlds: (count: number) => string;
  gradeLegend: string;
  anyGrade: string;
  orBetter: (grade: Grade) => string;
  quoteTitle: Record<'draft' | 'confirm', string>;
  previous: string;
  order: string;
  base: string;
  surcharge: string;
  total: string;
  oddsTitle: string;
  oddsHead: { grade: string; gauge: string; offered: string; standard: string };
  gauge: (grade: Grade) => string;
  gaugeValue: (offered: string, standard: string, included: boolean) => string;
  contentTitle: string;
  deposits: string;
  ofNormal: (share: string) => string;
  drawn: (least: number, most: number) => string;
  reduced: (days: number) => string;
  contentHead: { deposit: string; offered: string; normal: string };
  sizes: Record<'s' | 'm' | 'l', string>;
  range: (low: string, high: string) => string;
  reserve: string;
  retry: string;
  cancel: string;
  commit: string;
  status: {
    draft: string;
    confirm: string;
    receipt: string;
    stale: string;
    preview: string;
    reserve: string;
    commit: string;
    cancel: string;
    wait: string;
  };
  issues: Record<QuoteIssue, string>;
  receiptTitle: string;
  receiptEmpty: string;
  unnamed: string;
  gradeLabel: (grade: string) => string;
  gradeUnknown: string;
  distance: (value: string) => string;
  distanceUnknown: string;
  visit: string;
  visitWorld: (name: string) => string;
}

const COPY: Record<Language, Copy> = {
  en: {
    title: 'World charter',
    close: 'Close the charter desk',
    notice: 'Simulation. No real money is charged.',
    worldsLegend: 'Number of worlds',
    worlds: (count) => (count === 1 ? '1 world' : `${count} worlds`),
    gradeLegend: 'Minimum grade',
    anyGrade: 'Any grade',
    orBetter: (grade) => (grade === 'C' ? 'C, B or A' : `${grade} or better`),
    quoteTitle: { draft: 'Quote preview', confirm: 'Reserved quote' },
    previous: 'Previous selection',
    order: 'Order',
    base: 'Base price',
    surcharge: 'Grade surcharge per world',
    total: 'Simulated total',
    oddsTitle: 'Odds by grade',
    oddsHead: { grade: 'Grade', gauge: 'Gauge', offered: 'This quote', standard: 'Standard' },
    gauge: (grade) => `Odds of grade ${grade}`,
    gaugeValue: (offered, standard, included) =>
      `${offered}, standard ${standard}${included ? '' : ', excluded by the minimum grade'}`,
    contentTitle: 'What each world holds',
    deposits: 'Deposits',
    ofNormal: (share) => `${share} of normal`,
    drawn: (least, most) => `${least} to ${most} deposits per world, drawn at delivery.`,
    reduced: (days) =>
      `Every deposit is smaller, because the universe holds many more fuel cells per inhabitant than ${days} days ago. The price, the grade, the size and the tiles do not change. This quote keeps these amounts.`,
    contentHead: { deposit: 'One deposit', offered: 'This quote', normal: 'Normal' },
    sizes: { s: 'Small world', m: 'Medium world', l: 'Large world' },
    range: (low, high) => `${low} to ${high}\u00a0T`,
    reserve: 'Reserve this quote',
    retry: 'Request this price again',
    cancel: 'Cancel',
    commit: 'Confirm simulated debit',
    status: {
      draft: 'Live preview. The price and the deposits are locked once you reserve the quote.',
      confirm: 'Quote reserved. Confirm it or cancel to change the order.',
      receipt: 'Simulated debit recorded.',
      stale: 'The price shown is for the previous selection.',
      preview: 'Updating the quote…',
      reserve: 'Reserving the quote…',
      commit: 'Recording the simulated debit…',
      cancel: 'Cancelling the reservation…',
      wait: 'Please wait…',
    },
    issues: {
      nature: 'This quote is not marked as a simulation in euros. It cannot be confirmed.',
      amount: 'The amounts in this quote do not add up. It cannot be confirmed.',
      odds: 'The odds in this quote are incomplete. It cannot be confirmed.',
      grade: 'This quote includes grades below your minimum. It cannot be confirmed.',
      content: 'This quote does not say what the worlds hold. It cannot be confirmed.',
    },
    receiptTitle: 'Worlds received',
    receiptEmpty: 'The debit is recorded, but no world has been listed yet.',
    unnamed: 'Unnamed world',
    gradeLabel: (grade) => `Grade ${grade}`,
    gradeUnknown: 'Grade not reported',
    distance: (value) => `Distance ${value}`,
    distanceUnknown: 'Distance not reported',
    visit: 'Visit',
    visitWorld: (name) => `Visit ${name}`,
  },
  fr: {
    title: 'Charte de mondes',
    close: 'Fermer le bureau des chartes',
    notice: 'Simulation. Aucun argent réel n’est débité.',
    worldsLegend: 'Nombre de mondes',
    worlds: (count) => (count === 1 ? '1 monde' : `${count} mondes`),
    gradeLegend: 'Classe minimale',
    anyGrade: 'Toutes classes',
    orBetter: (grade) => (grade === 'C' ? 'C, B ou A' : `${grade} ou mieux`),
    quoteTitle: { draft: 'Aperçu du devis', confirm: 'Devis réservé' },
    previous: 'Sélection précédente',
    order: 'Commande',
    base: 'Prix de base',
    surcharge: 'Supplément de classe par monde',
    total: 'Total simulé',
    oddsTitle: 'Probabilités par classe',
    oddsHead: { grade: 'Classe', gauge: 'Jauge', offered: 'Ce devis', standard: 'Standard' },
    gauge: (grade) => `Probabilité de la classe ${grade}`,
    gaugeValue: (offered, standard, included) =>
      `${offered}, standard ${standard}${included ? '' : ', exclue par la classe minimale'}`,
    contentTitle: 'Ce que contient chaque monde',
    deposits: 'Gisements',
    ofNormal: (share) => `${share} de la normale`,
    drawn: (least, most) => `${least} à ${most} gisements par monde, tirés à la livraison.`,
    reduced: (days) =>
      `Chaque gisement est plus petit, car l’univers compte beaucoup plus de piles par habitant qu’il y a ${days} jours. Le prix, la classe, la taille et les tuiles ne changent pas. Ce devis garde ces quantités.`,
    contentHead: { deposit: 'Un gisement', offered: 'Ce devis', normal: 'Normale' },
    sizes: { s: 'Petit monde', m: 'Monde moyen', l: 'Grand monde' },
    range: (low, high) => `${low} à ${high}\u00a0T`,
    reserve: 'Réserver ce devis',
    retry: 'Redemander ce prix',
    cancel: 'Annuler',
    commit: 'Confirmer le débit simulé',
    status: {
      draft: 'Aperçu en direct. Le prix et les gisements sont verrouillés dès la réservation du devis.',
      confirm: 'Devis réservé. Confirmez-le, ou annulez pour modifier la commande.',
      receipt: 'Débit simulé enregistré.',
      stale: 'Le prix affiché correspond à la sélection précédente.',
      preview: 'Mise à jour du devis…',
      reserve: 'Réservation du devis…',
      commit: 'Enregistrement du débit simulé…',
      cancel: 'Annulation de la réservation…',
      wait: 'Veuillez patienter…',
    },
    issues: {
      nature: 'Ce devis n’est pas marqué comme une simulation en euros. Confirmation impossible.',
      amount: 'Les montants de ce devis ne concordent pas. Confirmation impossible.',
      odds: 'Les probabilités de ce devis sont incomplètes. Confirmation impossible.',
      grade: 'Ce devis contient des classes sous votre minimum. Confirmation impossible.',
      content: 'Ce devis ne dit pas ce que contiennent les mondes. Confirmation impossible.',
    },
    receiptTitle: 'Mondes reçus',
    receiptEmpty: 'Le débit est enregistré, mais aucun monde n’est encore listé.',
    unnamed: 'Monde sans nom',
    gradeLabel: (grade) => `Classe ${grade}`,
    gradeUnknown: 'Classe non communiquée',
    distance: (value) => `Distance ${value}`,
    distanceUnknown: 'Distance non communiquée',
    visit: 'Visiter',
    visitWorld: (name) => `Visiter ${name}`,
  },
};

function minimumLabel(minimum: Order['minimumGrade'], copy: Copy): string {
  return minimum === null ? copy.anyGrade : copy.orBetter(minimum);
}

/* -------------------------------------------------------------------------- */
/* Console parts                                                              */
/* -------------------------------------------------------------------------- */

interface CapButtonProps {
  tone: 'primary' | 'plain';
  /** Uses aria-disabled so that keyboard focus survives a busy period. */
  blocked: boolean;
  onPress: (event: MouseEvent<HTMLButtonElement>) => void;
  label?: string;
  children: ReactNode;
}

function CapButton({ tone, blocked, onPress, label, children }: CapButtonProps) {
  return (
    <button
      type="button"
      className={`atg-charter__cap atg-charter__cap--${tone}`}
      aria-disabled={blocked}
      aria-label={label}
      onClick={(event) => {
        if (!blocked) onPress(event);
      }}
    >
      {children}
    </button>
  );
}

interface KeyRowProps<T extends string | number | null> {
  legend: string;
  name: string;
  choices: readonly T[];
  selected: T;
  locked: boolean;
  describe: (choice: T) => string;
  onPick: (choice: T) => void;
}

function KeyRow<T extends string | number | null>({
  legend,
  name,
  choices,
  selected,
  locked,
  describe,
  onPick,
}: KeyRowProps<T>) {
  return (
    <fieldset className="atg-charter__keys">
      <legend className="atg-charter__legend">{legend}</legend>
      <div className="atg-charter__key-row">
        {choices.map((choice) => (
          <label className="atg-charter__key" key={String(choice)}>
            <input
              type="radio"
              className="atg-charter__radio"
              name={name}
              value={choice ?? 'any'}
              checked={choice === selected}
              aria-disabled={locked}
              onChange={() => {
                if (!locked) onPick(choice);
              }}
            />
            <span className="atg-charter__key-face">
              <span className="atg-charter__key-lamp" aria-hidden="true" />
              {describe(choice)}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Mechanical counter: one drum per character, read out as a single amount. */
function Counter({ value }: { value: string }) {
  return (
    <span className="atg-charter__counter">
      <span className="atg-charter__sr">{value}</span>
      <span className="atg-charter__drums" aria-hidden="true">
        {Array.from(value, (character, index) => (
          <span
            key={index}
            className={
              /\d/.test(character) ? 'atg-charter__drum' : 'atg-charter__drum atg-charter__drum--mark'
            }
          >
            {character}
          </span>
        ))}
      </span>
    </span>
  );
}

function OddsTable({ quote, language }: { quote: Quote; language: Language }) {
  const copy = COPY[language];
  return (
    <table className="atg-charter__odds">
      <caption className="atg-charter__legend">{copy.oddsTitle}</caption>
      <thead>
        <tr>
          <th scope="col" className="atg-charter__col-grade">
            <span className="atg-charter__sr">{copy.oddsHead.grade}</span>
          </th>
          <th scope="col">
            <span className="atg-charter__sr">{copy.oddsHead.gauge}</span>
          </th>
          <th scope="col" className="atg-charter__col-value">
            {copy.oddsHead.offered}
          </th>
          <th scope="col" className="atg-charter__col-value">
            {copy.oddsHead.standard}
          </th>
        </tr>
      </thead>
      <tbody>
        {GRADES.map((grade) => {
          const offered = gradeOdds(quote.offeredWeights, grade);
          const standard = gradeOdds(quote.originalWeights, grade);
          const included = isGradeIncluded(grade, quote.order.minimumGrade);
          const offeredText = formatOdds(offered, language);
          const standardText = formatOdds(standard, language);
          return (
            <tr key={grade} data-included={included}>
              <th scope="row">
                <span className="atg-charter__grade">{grade}</span>
              </th>
              <td>
                {offered === null ? (
                  <span className="atg-charter__gauge" aria-hidden="true" />
                ) : (
                  <span
                    className="atg-charter__gauge"
                    role="meter"
                    aria-label={copy.gauge(grade)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Number((offered * 100).toFixed(4))}
                    aria-valuetext={copy.gaugeValue(offeredText, standardText, included)}
                  >
                    <span className="atg-charter__gauge-fill" style={{ width: `${offered * 100}%` }} />
                    {standard === null ? null : (
                      <span
                        className="atg-charter__gauge-mark"
                        style={{ insetInlineStart: `${standard * 100}%` }}
                      />
                    )}
                  </span>
                )}
              </td>
              <td className="atg-charter__value">{offeredText}</td>
              <td className="atg-charter__value atg-charter__value--standard">{standardText}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** The worlds are drawn after the payment, so the quote gives every figure that is certain before. */
function ContentTable({ quote, language }: { quote: Quote; language: Language }) {
  const copy = COPY[language];
  const { depositPercent: share, order } = quote;
  if (!isDepositPercent(share)) return null;
  const reduced = share < 100;
  const number = new Intl.NumberFormat(LOCALES[language]);
  const offered = depositRanges(order.minimumGrade, share);
  const normal = depositRanges(order.minimumGrade, 100);
  const text = (range: { low: number; high: number } | undefined): string =>
    range ? copy.range(number.format(range.low), number.format(range.high)) : MISSING;
  return (
    <section className="atg-charter__content" data-reduced={reduced}>
      <h4 className="atg-charter__legend">{copy.contentTitle}</h4>
      <p className="atg-charter__share">
        {copy.deposits} <strong>{copy.ofNormal(formatShare(share, language))}</strong>
      </p>
      {reduced ? <p className="atg-charter__reason">{copy.reduced(DEPOSIT_WINDOW_DAYS)}</p> : null}
      <p>{copy.drawn(DEPOSIT_COUNT_MIN, DEPOSIT_COUNT_MAX)}</p>
      <table>
        <thead>
          <tr>
            <th scope="col">{copy.contentHead.deposit}</th>
            <th scope="col">{copy.contentHead.offered}</th>
            {reduced ? <th scope="col">{copy.contentHead.normal}</th> : null}
          </tr>
        </thead>
        <tbody>
          {offered.map((range, index) => (
            <tr key={range.size}>
              <th scope="row">{copy.sizes[range.size]}</th>
              <td>{text(range)}</td>
              {reduced ? <td>{text(normal[index])}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

interface QuoteScreenProps {
  quote: Quote;
  language: Language;
  screen: 'draft' | 'confirm';
  stale: boolean;
  busy: boolean;
}

function QuoteScreen({ quote, language, screen, stale, busy }: QuoteScreenProps) {
  const copy = COPY[language];
  const { order } = quote;
  return (
    <div className="atg-charter__crt" data-stale={stale} aria-busy={busy}>
      <div className="atg-charter__crt-head">
        <h3 className="atg-charter__crt-title">
          {screen === 'confirm' ? <Lock size={14} aria-hidden="true" /> : null}
          {copy.quoteTitle[screen]}
        </h3>
        {stale ? <span className="atg-charter__tag">{copy.previous}</span> : null}
      </div>
      <dl className="atg-charter__lines">
        <div>
          <dt>{copy.order}</dt>
          <dd>
            {copy.worlds(order.worlds)}, {minimumLabel(order.minimumGrade, copy)}
          </dd>
        </div>
        <div>
          <dt>{copy.base}</dt>
          <dd>{formatCents(quote.baseCents, language)}</dd>
        </div>
        <div>
          <dt>{copy.surcharge}</dt>
          <dd>
            {formatCents(quote.surchargeCentsPerWorld, language)} × {order.worlds}
          </dd>
        </div>
        <div className="atg-charter__total">
          <dt>{copy.total}</dt>
          <dd>
            <Counter value={formatCents(quote.totalCents, language)} />
          </dd>
        </div>
      </dl>
      <ContentTable quote={quote} language={language} />
      <OddsTable quote={quote} language={language} />
    </div>
  );
}

interface ReceiptScreenProps {
  receipt: readonly ReceiptWorld[];
  language: Language;
  visit: (id: string) => void;
}

function ReceiptScreen({ receipt, language, visit }: ReceiptScreenProps) {
  const copy = COPY[language];
  const number = new Intl.NumberFormat(LOCALES[language], { maximumFractionDigits: 2 });
  return (
    <div className="atg-charter__crt">
      <div className="atg-charter__crt-head">
        <h3 className="atg-charter__crt-title">
          <Check size={14} aria-hidden="true" />
          {copy.receiptTitle}
        </h3>
        {receipt.length > 0 ? (
          <span className="atg-charter__count">{copy.worlds(receipt.length)}</span>
        ) : null}
      </div>
      {receipt.length === 0 ? (
        <p className="atg-charter__empty">{copy.receiptEmpty}</p>
      ) : (
        <ul className="atg-charter__worlds">
          {receipt.map((world, index) => {
            // Rows may arrive before the server has filled every field.
            const { id, name, grade, distance }: Partial<ReceiptWorld> = world;
            const shownName = name?.trim() || copy.unnamed;
            const knownGrade = grade !== undefined && GRADES.includes(grade) ? grade : null;
            const knownDistance =
              distance !== undefined && Number.isFinite(distance) && distance >= 0 ? distance : null;
            return (
              <li key={`${id ?? ''}:${index}`} className="atg-charter__world">
                <span className="atg-charter__grade" aria-hidden="true">
                  {knownGrade ?? MISSING}
                </span>
                <span className="atg-charter__world-text">
                  <strong>{shownName}</strong>
                  <span>
                    {knownGrade === null ? copy.gradeUnknown : copy.gradeLabel(knownGrade)}
                    {', '}
                    {knownDistance === null
                      ? copy.distanceUnknown
                      : copy.distance(number.format(knownDistance))}
                  </span>
                </span>
                <CapButton
                  tone="plain"
                  blocked={!id}
                  label={copy.visitWorld(shownName)}
                  onPress={() => {
                    if (id) visit(id);
                  }}
                >
                  {copy.visit}
                  <ArrowRight size={14} aria-hidden="true" />
                </CapButton>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Desk                                                                       */
/* -------------------------------------------------------------------------- */

type DeskAction = 'preview' | 'reserve' | 'commit' | 'cancel';
type Screen = 'draft' | 'confirm' | 'receipt';

export function CharterDesk({
  language,
  quote,
  busy,
  error,
  review,
  commit,
  cancel,
  close,
  approved,
  guard,
  receipt,
  visit,
}: CharterDeskProps) {
  const copy = COPY[language];
  const id = useId();
  const rootRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const [latch] = useState(createSubmitLatch);
  const [pending, setPending] = useState<Order | null>(null);
  const [action, setAction] = useState<DeskAction | null>(null);
  const lastSent = useRef<Order | null>(null);
  const latestReview = useRef(review);

  const screen: Screen = receipt !== undefined ? 'receipt' : approved ? 'confirm' : 'draft';

  // A selection is dropped once the server has quoted it or locked the order.
  // While busy it is kept: the quote on its way may be for an older selection.
  if (pending !== null && (screen !== 'draft' || (!busy && sameOrder(pending, quote.order)))) {
    setPending(null);
  }

  const selection = screen === 'draft' ? (pending ?? quote.order) : quote.order;
  const stale = !sameOrder(selection, quote.order);
  const issue = quoteIssue(quote);
  // Choices stay open during a preview, and close during any other work.
  const choicesLocked = busy && action !== 'preview';

  useEffect(() => {
    latestReview.current = review;
  }, [review]);

  // Any answer from the host while idle ends the submission in progress.
  useEffect(() => {
    if (!busy) latch.release();
  }, [busy, quote, approved, error, receipt, latch]);

  // Selections made during a preview are merged into one request afterwards.
  useEffect(() => {
    if (busy || screen !== 'draft' || latch.held()) return;
    const next = followUpOrder(pending, lastSent.current, quote.order);
    if (next === null) return;
    lastSent.current = next;
    latch.run(() => latestReview.current(next));
  }, [busy, screen, pending, quote, latch]);

  // Replacing a screen removes the focused control, so focus goes to the title.
  const shownScreen = useRef(screen);
  useEffect(() => {
    if (shownScreen.current === screen) return;
    shownScreen.current = screen;
    const active = document.activeElement;
    if (active === null || active === document.body || rootRef.current?.contains(active)) {
      titleRef.current?.focus();
    }
  }, [screen]);

  const submit = (kind: DeskAction, run: () => void): void => {
    if (busy) return;
    latch.run(() => {
      setAction(kind);
      run();
    });
  };

  const requestPreview = (order: Order): void => {
    submit('preview', () => {
      lastSent.current = order;
      review(order);
    });
  };

  const pick = (order: Order): void => {
    if (!busy && !latch.held() && sameOrder(order, quote.order)) {
      // Sending the quoted order back would reserve it, so just restore it.
      setPending(null);
      return;
    }
    setPending(order);
    requestPreview(order);
  };

  let status: string;
  if (busy) status = action === null ? copy.status.wait : copy.status[action];
  else if (stale) status = copy.status.stale;
  else status = copy.status[screen];

  const canRetry = stale && !busy;

  return (
    <section ref={rootRef} className="atg-charter" lang={language} aria-labelledby={`${id}-title`}>
      <div className="atg-charter__shell">
        <header className="atg-charter__header">
          <h2 ref={titleRef} id={`${id}-title`} className="atg-charter__title" tabIndex={-1}>
            {copy.title}
          </h2>
          <button
            type="button"
            className="atg-charter__close"
            aria-label={copy.close}
            onClick={() => close()}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <p className="atg-charter__notice">
          <span className="atg-charter__lamp" aria-hidden="true" />
          {copy.notice}
        </p>

        {screen === 'receipt' ? (
          <ReceiptScreen key="receipt" receipt={receipt ?? []} language={language} visit={visit} />
        ) : (
          <div className="atg-charter__body" data-screen={screen} key="quote">
            {screen === 'draft' ? (
              <div className="atg-charter__controls">
                <KeyRow
                  legend={copy.worldsLegend}
                  name={`${id}-worlds`}
                  choices={WORLD_CHOICES}
                  selected={selection.worlds}
                  locked={choicesLocked}
                  describe={copy.worlds}
                  onPick={(worlds) => pick({ ...selection, worlds })}
                />
                <KeyRow
                  legend={copy.gradeLegend}
                  name={`${id}-grade`}
                  choices={MINIMUM_CHOICES}
                  selected={selection.minimumGrade}
                  locked={choicesLocked}
                  describe={(minimum) => minimumLabel(minimum, copy)}
                  onPick={(minimumGrade) => pick({ ...selection, minimumGrade })}
                />
              </div>
            ) : null}
            <QuoteScreen quote={quote} language={language} screen={screen} stale={stale} busy={busy} />
          </div>
        )}

        <div className="atg-charter__messages">
          <p className="atg-charter__status" role="status" data-busy={busy}>
            {status}
          </p>
          <div role="alert">
            {screen !== 'receipt' && issue !== null ? (
              <p className="atg-charter__fault">{copy.issues[issue]}</p>
            ) : null}
            {error ? <p className="atg-charter__fault">{error}</p> : null}
          </div>
        </div>

        {/* Distinct keys keep a reserve button from turning into a confirm one. */}
        {screen === 'draft' ? (
          <div className="atg-charter__actions" key="draft-actions">
            <CapButton
              tone="primary"
              blocked={busy}
              onPress={() => {
                if (canRetry) requestPreview(selection);
                else submit('reserve', () => review(quote.order));
              }}
            >
              {canRetry ? copy.retry : copy.reserve}
            </CapButton>
          </div>
        ) : null}
        {screen === 'confirm' && guard && issue === null ? (
          guard
        ) : screen === 'confirm' ? (
          <div className="atg-charter__actions" key="confirm-actions">
            <CapButton tone="plain" blocked={busy} onPress={() => submit('cancel', cancel)}>
              {copy.cancel}
            </CapButton>
            <CapButton
              tone="primary"
              blocked={busy || issue !== null}
              onPress={(event) => {
                // The second half of a double click on "reserve" is not consent.
                if (event.detail > 1) return;
                submit('commit', commit);
              }}
            >
              {copy.commit}
            </CapButton>
          </div>
        ) : null}
      </div>
    </section>
  );
}
