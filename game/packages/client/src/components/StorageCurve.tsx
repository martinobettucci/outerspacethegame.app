/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.110 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
import { DueTime } from './DueTime';
import { STORAGE_EDGE_FRACTIONS, storageBrake, type StorageReading } from '@atg/shared';
import { useId } from 'react';
import { defineCopy, formatTonnes, LOCALES, type Lang } from '../access/bridgeCopy';
import './StorageCurve.css';
import { routeValue } from '../i18n/issuedNames';

const copy = defineCopy({
  title: { en: 'Colony storage', fr: 'Stockage de la colonie' },
  fill: { en: 'Filled', fr: 'Rempli' },
  factor: { en: 'Output', fr: 'Production' },
  ready: { en: 'Ready', fr: 'Disponible' },
  pools: { en: 'Market pools', fr: 'Réserves du marché' },
  clear: { en: 'No brake', fr: 'Sans frein' },
  braking: { en: 'Braking', fr: 'Frein actif' },
  full: { en: 'Full · halted', fr: 'Plein · arrêt' },
  over: { en: 'Over capacity · halted', fr: 'Surcharge · arrêt' },
  next: { en: 'Next {edge}', fr: 'Seuil suivant {edge}' },
  forecast: { en: 'At current rates', fr: 'Au rythme actuel' },
  none: { en: 'No forecast at this rate', fr: 'Pas de prévision à ce rythme' },
  limit: { en: 'No higher threshold', fr: 'Dernier seuil atteint' },
  mass: {
    en: '{state}. {used} used out of {cap}. Ready {ready}. Market pools {pools}, included in the total.',
    fr: '{state}. Stock occupé de {used} sur {cap}. Disponible {ready}. Réserves du marché {pools}, comprises dans le total.',
  },
  rule: {
    en: 'Full output through {start}. At {check} storage allows {yield} of output. Production stops at {cap}.',
    fr: 'Pleine production jusqu’à {start}. À {check}, le stockage permet {yield} de la production. Arrêt à {cap}.',
  },
});

const [start, check, halt] = STORAGE_EDGE_FRACTIONS;
const scale = (u: number) => `${u * 100}%`;

function formats(locale: string) {
  return {
    percent: new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }),
    number: new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }),
  };
}
const readings = { en: formats(LOCALES.en), fr: formats(LOCALES.fr) };

// Sample both shoulders of the last, discontinuous step at the same pixel.
const trace = [
  0,
  ...Array.from({ length: 60 }, (_, i) => start + (halt - start) * i / 60),
  halt - Number.EPSILON,
  halt,
].map((u, i) => `${i ? 'L' : 'M'}${u} ${1 - storageBrake(u)}`).join(' ');

function plotLabel(format: Intl.NumberFormat, fraction: number) {
  const label = format.format(fraction);
  // A rounded reading must never claim a threshold has been crossed early.
  const edge = STORAGE_EDGE_FRACTIONS.find((u) => fraction !== u && format.format(u) === label);
  return edge === undefined ? label : `${fraction < edge ? '<' : '>'}${label}`;
}

export function StorageCurve({ storage, lang = 'en' }: { storage: StorageReading; lang?: Lang }) {
  const { storageUsedT: used, storageCapT: cap, storagePooledT: pooled, storageU: u, storageNext: next } = storage;
  const id = useId();
  const { number, percent } = readings[lang];
  const factor = storageBrake(u);
  const multiplier = factor < 1 && number.format(factor) === number.format(1) ? '<1' : `×${number.format(factor)}`;
  const state = u > halt ? 'over' : u === halt ? 'full' : u > start ? 'braking' : 'clear';
  // Extend the scale for deliveries above the cap. The dot stays on the zero branch.
  const extent = Math.max(halt, u);
  const x = (fraction: number) => scale(fraction / extent);
  const ready = used - pooled;
  const at = next?.atMs == null ? null : new Date(next.atMs);

  return (
    <figure
      className="storage-curve"
      data-testid="storage-curve"
      data-state={state}
      data-ls-surface="well"
      lang={lang}
      tabIndex={0}
      aria-label={copy(lang, 'title')}
      aria-describedby={`${id}-now ${id}-mass ${id}-next ${id}-rule`}
    >
      <figcaption id={`${id}-now`}>
        <span>{copy(lang, 'fill')} <b>{plotLabel(percent, u)}</b></span>
        <span>{copy(lang, 'factor')} <b>{multiplier}</b></span>
      </figcaption>
      <div className="storage-curve__screen" aria-hidden="true">
        <svg width="100%" height="44">
          <rect width={x(start)} height="100%" fill="var(--light-blue)" opacity=".07" />
          <rect x={x(start)} width={x(halt - start)} height="100%" fill="#ffbe60" opacity=".1" />
          {u > halt && <rect x={x(halt)} width={x(u - halt)} height="100%" fill="#ff8868" opacity=".13" />}
          {STORAGE_EDGE_FRACTIONS.map((edge) => (
            <line key={edge} x1={x(edge)} x2={x(edge)} y2="100%" stroke="currentColor" strokeDasharray="2 2" />
          ))}
          <line x2="100%" y1="50%" y2="50%" stroke="currentColor" opacity=".22" />
          <svg viewBox={`0 0 ${extent} 1`} preserveAspectRatio="none" overflow="visible">
            <path
              d={`${trace} L${extent} ${1 - storageBrake(extent)}`}
              fill="none" stroke="var(--light-blue)" strokeWidth="2" vectorEffect="non-scaling-stroke"
            />
          </svg>
          <line x1={x(u)} x2={x(u)} y2="100%" stroke="var(--light-warm)" />
          <circle cx={x(u)} cy={scale(1 - factor)} r="4" fill="var(--light-warm)" stroke="var(--bg-space)" />
        </svg>
        <div className="storage-curve__bar">
          <i style={{ width: x(ready / cap) }} />
          <i className="storage-curve__pool" style={{ width: x(pooled / cap) }} />
        </div>
        <div className="storage-curve__ticks" data-condensed={extent > 1.2}>
          {(extent > 2.5 ? [halt] : [0, ...STORAGE_EDGE_FRACTIONS]).map((edge) => (
            <span key={edge} style={{ left: x(edge) }}>{routeValue(edge * 100, lang) + (edge === halt ? '%' : '')}</span>
          ))}
        </div>
      </div>
      <div>
        <div className="storage-curve__row">
          <b>{number.format(used)} / {formatTonnes(lang, cap)}</b>
          <strong>{copy(lang, state)}</strong>
        </div>
        <div className="storage-curve__row">
          <span><i />{copy(lang, 'ready')} <b>{formatTonnes(lang, ready)}</b></span>
          <span><i className="storage-curve__pool" />{copy(lang, 'pools')} <b>{formatTonnes(lang, pooled)}</b></span>
        </div>
      </div>
      <span hidden id={`${id}-mass`}>
        {copy(lang, 'mass', {
          state: copy(lang, state), used: formatTonnes(lang, used, 'long'), cap: formatTonnes(lang, cap, 'long'),
          ready: formatTonnes(lang, ready, 'long'), pools: formatTonnes(lang, pooled, 'long'),
        })}
      </span>
      <div className="storage-curve__row storage-curve__next" id={`${id}-next`}>
        {next ? (
          <>
            <b>{copy(lang, 'next', { edge: percent.format(next.u) })}</b>
            <span>{copy(lang, at ? 'forecast' : 'none')}</span>
            {/* At accelerated development speeds two crossings can be less than a minute apart. */}
            {at && <DueTime lang={lang} at={at.getTime()} seconds />}
          </>
        ) : copy(lang, 'limit')}
      </div>
      <span hidden id={`${id}-rule`}>
        {copy(lang, 'rule', {
          start: percent.format(start), check: percent.format(check),
          yield: percent.format(storageBrake(check)), cap: percent.format(halt),
        })}
      </span>
    </figure>
  );
}
