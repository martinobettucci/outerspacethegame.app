/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
import { useId } from 'react';
import { Fuel, RotateCcw } from 'lucide-react';
import { fuelLimits, validFuelLimits, type FuelLimits } from '@atg/shared';
import { fuelLimitLabels } from '../i18n/fuelLimitLabels';
import { routeValue } from '../i18n/issuedNames';
import type { Language } from '../i18n/terms';
import './fuel.css';

export type LimitDraft = { maxFuelT: string; reserveU: string };

/** Keep the same decimal syntax when a saved fraction is small enough
 * for the number formatter to switch to exponential notation. */
function decimal(n: number, lang: Language) {
  return routeValue(n, lang).replace(/^(\d)[.,]?(\d*)e-(\d+)$/,
    (_, digit, tail, places) => (lang === 'fr' ? '0,' : '0.') + '0'.repeat(Number(places) - 1) + digit + tail);
}

export function editLimits(limits?: FuelLimits, lang: Language = 'en'): LimitDraft {
  const text = (value?: number) => value === undefined ? '' : decimal(value, lang);
  return { maxFuelT: text(limits?.maxFuelT), reserveU: text(limits?.reserveU) };
}

function value(raw: string) {
  const text = raw.trim();
  if (!text) return undefined;
  if (!/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text)) return NaN;
  const n = Number(text.replace(',', '.'));
  return n === 0 && /[1-9]/.test(text) ? NaN : n;
}

export function readLimits(draft: LimitDraft): FuelLimits | null {
  const limits: FuelLimits = {};
  for (const key of ['maxFuelT', 'reserveU'] as const) {
    const next = value(draft[key]);
    if (next !== undefined) limits[key] = next;
  }
  return validFuelLimits(limits) ? limits : null;
}

export const sameLimits = (left?: FuelLimits, right?: FuelLimits) =>
  left?.maxFuelT === right?.maxFuelT && left?.reserveU === right?.reserveU;

export function limitSummary(lang: Language, ship?: FuelLimits, order?: FuelLimits) {
  const terms = fuelLimits(0, ship, order);
  const t = fuelLimitLabels[lang];
  return terms.maxFuelT === 0 ? t.noFuel : t.effective(decimal(terms.maxFuelT, lang), decimal(terms.reserveU, lang));
}

/** The saved numbers can differ from today's effective numbers. In
 * particular a later ship change can relax an inherited limit. */
export function recordedLimits(lang: Language, limits: FuelLimits, order = false) {
  const t = fuelLimitLabels[lang];
  const empty = order ? t.follow : t.auto;
  return t.recorded(limits.maxFuelT === undefined ? empty : decimal(limits.maxFuelT, lang) + ' T',
    limits.reserveU === undefined ? empty : decimal(limits.reserveU, lang) + ' u');
}

/** The ship, one purchase and the whole circuit share the same controls. */
export function FuelFields({ lang, scope, draft, change, ship, disabled }: {
  lang: Language; scope: 'ship' | 'order' | 'flight'; draft: LimitDraft;
  change: (draft: LimitDraft) => void; ship?: FuelLimits; disabled?: boolean;
}) {
  const t = fuelLimitLabels[lang];
  const id = useId();
  const reading = readLimits(draft);
  const onShip = scope === 'ship';
  return <fieldset className="fuel-policy" data-scope={scope} disabled={disabled}>
    <legend><Fuel size={15} aria-hidden /> {t[scope]}</legend>
    {(onShip || scope === 'flight') && <p>{t.default}</p>}
    {!onShip && <p>{t.tighter}</p>}
    <div className="fuel-policy__fields">
      {(['maxFuelT', 'reserveU'] as const).map(key => {
        const price = key === 'maxFuelT';
        const n = value(draft[key]);
        const invalid = n !== undefined && !validFuelLimits({ [key]: n });
        const field = id + key;
        return <div key={key}>
          <label htmlFor={field}>{price ? t.ceiling : t.floor}</label>
          <input id={field} type="text" inputMode="decimal" autoComplete="off"
            placeholder={onShip ? t.auto : t.follow} value={draft[key]}
            aria-invalid={invalid || undefined} aria-describedby={field + '-help'}
            onChange={event => change({ ...draft, [key]: event.target.value })} />
          <small id={field + '-help'} role={invalid ? 'alert' : undefined}>
            {invalid ? t.invalid : price ? t.priceHelp : t.tankHelp}
          </small>
        </div>;
      })}
    </div>
    <div className="fuel-policy__footer">
      <span role="status">{reading && (onShip ? limitSummary(lang, reading) : limitSummary(lang, ship, reading))}</span>
      <button type="button" aria-disabled={!draft.maxFuelT && !draft.reserveU}
        onClick={() => { if (draft.maxFuelT || draft.reserveU) change(editLimits()); }}>
        <RotateCcw size={15} aria-hidden />{onShip ? t.reset : t.follow}
      </button>
    </div>
  </fieldset>;
}
