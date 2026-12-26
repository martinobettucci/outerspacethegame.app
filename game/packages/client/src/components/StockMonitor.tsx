/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X, ScanLine } from 'lucide-react';
import { ALL_RESOURCE_IDS, RESOURCES, type ResourceId } from '@atg/shared';
import { useLanguage } from '../i18n/session';
import { term } from '../i18n/catalogue';
import { resourceName } from '../i18n/terms';
import { ObjectStage } from '../scenes/three/VesselStage';
import { useDialogFocus } from './useDialogFocus';

type Stock = Record<string, { amount: number; ratePerDay: number } | undefined>;
type Props = { stock: Stock; selected: ResourceId; select: (id: ResourceId) => void; close: () => void };

export function nextResource(key: ResourceId, direction: -1 | 1) {
  const count = ALL_RESOURCE_IDS.length;
  return ALL_RESOURCE_IDS[(ALL_RESOURCE_IDS.indexOf(key) + count + direction) % count]!;
}

const amount = {
  fr: new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }),
  en: new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 }),
};
const copy = {
  fr: {
    title: 'Inspection des stocks',
    close: 'Fermer l’inspection',
    live: 'Stock de la colonie',
    flow: 'Solde quotidien',
    sample: 'Échantillon',
    previous: 'Échantillon précédent',
    next: 'Échantillon suivant',
    note: 'Le modèle montre le conditionnement. Seuls les relevés indiquent les quantités disponibles.',
    family: 'Famille',
    empty: 'Stock vide',
    day: '/j',
    help: 'Flèches pour changer de produit. Sur le modèle, elles orientent la caméra.',
    detail: 'Voir les autres produits de cette famille',
  },
  en: {
    title: 'Stock inspection',
    close: 'Close inspection',
    live: 'Colony stock',
    flow: 'Daily balance',
    sample: 'Specimen',
    previous: 'Previous specimen',
    next: 'Next specimen',
    note: 'The model shows the packaging. Read the instruments for the quantities available.',
    family: 'Family',
    empty: 'Out of stock',
    day: '/d',
    help: 'Arrow keys change product. On the model they turn the camera.',
    detail: 'Other products in this family',
  },
} as const;

export function StockReadings({
  stock,
  selected,
  lang,
}: {
  stock: Stock;
  selected: ResourceId;
  lang: 'en' | 'fr';
}) {
  const t = copy[lang],
    n = amount[lang];
  const balance = stock[selected];
  const flow = balance?.ratePerDay ?? 0;
  const mass = balance?.amount ?? 0;
  const show = (v: number) =>
    v !== 0 && Math.abs(v) < 0.005 ? '<' + n.format(0.01) : n.format(Math.abs(v));
  return (
    <dl className="sample-readings">
      <div>
        <dt>{t.live}</dt>
        <dd data-empty={mass <= 0 || undefined} aria-label={mass <= 0 ? t.empty : undefined}>
          {show(mass)} <small>T</small>
        </dd>
      </div>
      <div>
        <dt>{t.flow}</dt>
        <dd data-tone={flow > 0 ? 'plus' : flow < 0 ? 'minus' : 'idle'}>
          {flow < 0 ? '−' : flow > 0 ? '+' : ''}
          {show(flow)} <small>T{t.day}</small>
        </dd>
      </div>
    </dl>
  );
}

/** Mounted only on request. The catalog belongs to the player already.
 * Nothing in this layer issues a transfer, purchase or build command. */
export function StockMonitor({ stock, selected, select, close }: Props) {
  const lang = useLanguage(),
    t = copy[lang];
  const heading = useId();
  const dialog = useDialogFocus(close);
  const next = useRef<HTMLButtonElement>(null);
  const tier = RESOURCES[selected].tier;
  const family = ALL_RESOURCE_IDS.filter((k) => RESOURCES[k].tier === tier);
  const name = resourceName(lang, selected);
  const step = (direction: -1 | 1) => {
    const dest = nextResource(selected, direction);
    if (RESOURCES[dest].tier !== tier && document.activeElement?.closest('.sample-index'))
      next.current?.focus();
    select(dest);
  };
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      ref={dialog}
      aria-labelledby={heading}
      tabIndex={-1}
      className="sample-screen"
      onKeyDown={(e) => {
        if (
          e.altKey ||
          e.ctrlKey ||
          e.metaKey ||
          e.shiftKey ||
          e.defaultPrevented ||
          e.target instanceof HTMLCanvasElement
        )
          return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          step(e.key === 'ArrowRight' ? 1 : -1);
        }
      }}
    >
      <div className="sample-housing">
        <header className="sample-head">
          <ScanLine aria-hidden size={24} />
          <h2 id={heading}>{t.title}</h2>
          <i aria-hidden />
          <button
            type="button"
            className="sample-key"
            aria-label={t.close}
            title={t.close}
            onClick={close}
          >
            <X size={19} />
          </button>
        </header>
        <div className="sample-bench">
          <div className="sample-view">
            <ObjectStage name={name} resource stockKey={selected} />
            <div className="sample-lens" aria-hidden>
              {t.sample}
            </div>
          </div>
          <div className="sample-panel">
            <div className="sample-selector">
              <button
                type="button"
                className="sample-key"
                title={t.previous}
                aria-label={t.previous}
                onClick={() => step(-1)}
              >
                <ChevronLeft />
              </button>
              <div className="sample-name" aria-live="polite" aria-atomic="true">
                <small>{term(lang, tier)}</small>
                <h3>{name}</h3>
              </div>
              <button
                type="button"
                className="sample-key"
                ref={next}
                title={t.next}
                aria-label={t.next}
                onClick={() => step(1)}
              >
                <ChevronRight />
              </button>
            </div>
            <StockReadings stock={stock} selected={selected} lang={lang} />
            <p>{t.note}</p>
            <div className="sample-family">
              <strong>{t.family}</strong> · {term(lang, tier)}
            </div>
            <div className="sample-index" role="group" aria-label={t.detail}>
              {family.map((k) => (
                <button
                  type="button"
                  key={k}
                  className="sample-key"
                  onClick={() => select(k)}
                  title={resourceName(lang, k)}
                  aria-label={resourceName(lang, k)}
                  aria-pressed={selected === k}
                >
                  <img src={'/generated/models/resource-' + k + '.webp'} width="36" height="36" alt="" />
                </button>
              ))}
            </div>
            <p className="sample-guidance">{t.help}</p>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
