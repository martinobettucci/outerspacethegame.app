/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 | docs/MANUAL_PLAN.md §10.111 */
/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_SYSTEM_APP.md §14.194 | docs/MANUAL_PLAN.md §10.172 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 | docs/MANUAL_PLAN.md §10.177 */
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
import { ResourceBreakdown, ResourceFigures, type LedgerWorld } from './ResourceLedger';
import { readResource } from './resourceReading';
import { StockUsesBlock } from '../stockUses/StockUsesBlock';
import { BurnKey } from '../burn/BurnReview';

type Props = { world: LedgerWorld; selected: ResourceId; select: (id: ResourceId) => void; close: () => void };

export function nextResource(key: ResourceId, direction: -1 | 1) {
  const count = ALL_RESOURCE_IDS.length;
  return ALL_RESOURCE_IDS[(ALL_RESOURCE_IDS.indexOf(key) + count + direction) % count]!;
}

const copy = {
  fr: {
    title: 'Inspection des stocks',
    close: 'Fermer l’inspection',
    sample: 'Échantillon',
    previous: 'Échantillon précédent',
    next: 'Échantillon suivant',
    help: 'Flèches pour changer de produit. Sur le modèle, elles orientent la caméra.',
    detail: 'Voir les autres produits de cette famille',
  },
  en: {
    title: 'Stock inspection',
    close: 'Close inspection',
    sample: 'Specimen',
    previous: 'Previous specimen',
    next: 'Next specimen',
    help: 'Arrow keys change product. On the model they turn the camera.',
    detail: 'Other products in this family',
  },
} as const;

/** The same figures and the same lines as the planet ledger. */
export function StockReadings({ world, selected, lang }: { world: LedgerWorld; selected: ResourceId; lang: 'en' | 'fr' }) {
  const flow = world.stock[selected];
  const reading = readResource(world.ledger?.[selected], flow);
  return (
    <>
      <ResourceFigures amount={flow?.amount ?? 0} reading={reading} known={!!world.ledger} lang={lang} />
      {reading.moves && <ResourceBreakdown resource={selected} reading={reading} buildings={world.buildings} aboard={world.aboard} orders={world.orders} lang={lang} />}
    </>
  );
}

/** Mounted only on request. The catalog belongs to the player already.
 * Nothing in this layer issues a transfer, purchase or build command. */
export function StockMonitor({ world, selected, select, close }: Props) {
  const lang = useLanguage(),
    t = copy[lang];
  const heading = useId(), help = useId();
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
      aria-describedby={help}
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
      {/* Said to a screen reader as the window opens; it takes no room on screen. */}
      <p id={help} hidden>{t.help}</p>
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
            <StockUsesBlock good={selected} leave={close} />
            <StockReadings world={world} selected={selected} lang={lang} />
            <BurnKey key={selected} good={selected} stock={world.stock} />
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
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
