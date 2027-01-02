/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-47 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81 | docs/DAT.md §14.61 | docs/MANUAL_PLAN.md §10.62 */
/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P0.3 “Icon-first command deck”; docs/GAME_BOOK.md §8/§9/§26; docs/DESIGN_GUIDE.md §6–§8.8; docs/DESIGN_SYSTEM_APP.md §5.1/§9. */
import { gearPicture } from './gearPicture';
import {term} from '../i18n/catalogue';
import {resourceName} from '../i18n/terms';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { bridgeLabels } from '../i18n/bridgeLabels';
import { lazy, Suspense, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import {
  Boxes,
  Crosshair,
  Cpu,
  Fuel,
  Package,
  Radar,
  Shield,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import {
  ALL_RESOURCE_IDS,
  GEAR,
  RESOURCES,
  type CostBundle,
  type ItemSlot,
  type ResourceTier,
  type ResourceId,
} from '@atg/shared';
import { printBalance, readResource } from './resourceReading';
import { textFor } from '../i18n/language';
import type { LedgerWorld } from './ResourceLedger';
import '../styles/command-deck.css';

const TIER_ORDER: readonly ResourceTier[] = [
  'basic',
  'crystal',
  'refined',
  'propulsion',
  'salvage',
];

const SLOT_ICON: Record<ItemSlot, LucideIcon> = {
  engine: Cpu,
  armor: Shield,
  fuel: Fuel,
  obs: Radar,
  weapon: Crosshair,
  cargo: Package,
  accessory: Wrench,
};

const PAYMENT = {en:new Intl.NumberFormat('en-US',{maximumFractionDigits:6}),fr:new Intl.NumberFormat('fr-FR',{maximumFractionDigits:6})};
const NUMBER = {en:new Intl.NumberFormat('en-US',{maximumFractionDigits:1}),fr:new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1})};


export function ResourceIcon({
  resource,
  size = 32,
  className = '',
  decorative=false,
}: {
  decorative?:boolean;
  resource: string;
  size?: number;
  className?: string;
}) {
  const definition = RESOURCES[resource as keyof typeof RESOURCES];
  const name=resourceName(usePanelLanguage(),resource);
  return (
    <span
      className={`cmd-resource-icon ${className}`}
      data-tier={definition?.tier ?? 'basic'}
      style={{ '--resource-icon-size': `${size}px` } as CSSProperties}
      title={name}
      role="img"
      aria-hidden={decorative||undefined}
      aria-label={decorative?undefined:name}
    >
      {definition ? (
        <img src={'/generated/models/resource-'+resource+'.webp'} alt=""
          width={size} height={size} loading="lazy" decoding="async" />
      ) : <strong aria-hidden="true">{resource.slice(0,2).toUpperCase()}</strong>}
    </span>
  );
}

export function ResourceInline({
  resource,
  amount,
  suffix = '',
  size = 22,
}: {
  resource: string;
  amount?: number;
  suffix?: string;
  size?: number;
}) {
  const lang=usePanelLanguage();
  const name=resourceName(lang,resource);
  return (
    <span className="cmd-resource-inline">
      <ResourceIcon resource={resource} size={size} />
      <span>{name}</span>
      {amount !== undefined && <strong>{NUMBER[lang].format(amount)}{suffix}</strong>}
    </span>
  );
}

export function ResourceCost({
  cost,
  size = 24,
  className = '',
}: {
  cost: CostBundle;
  size?: number;
  className?: string;
}) {
  const lang=usePanelLanguage();
  const legends = bridgeLabels[lang];
  return (
    <span className={`cmd-cost ${className}`} aria-label={legends.resourceCost}>
      {Object.entries(cost).map(([resource, amount]) => (
        <span className="cmd-cost__token" key={resource}>
          {resource === 'crystal_any' ? (
            <span className="cmd-resource-icon cmd-resource-icon--any" aria-hidden="true">
              ◇
            </span>
          ) : (
            <ResourceIcon resource={resource} size={size} />
          )}
          <span>{resource === 'crystal_any' ? legends.climateCrystal : resourceName(lang,resource)}</span>
          <strong>{PAYMENT[lang].format(amount as number)}</strong>
        </span>
      ))}
    </span>
  );
}

function initials(key: string): string {
  const parts = key
    .replace(/_enhanced$/, '')
    .replace(/_l[23]$/, '')
    .split('_')
    .filter(Boolean);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
}

export function ItemIcon({
  itemKey,
  size = 56,
  state = 'stored',
}: {
  itemKey: string;
  size?: number;
  state?: 'stored' | 'fabricating' | 'installed' | 'active' | 'disabled';
}) {
  const lang=usePanelLanguage();
  const legends = bridgeLabels[lang];
  const definition = GEAR[itemKey];
  const slot = definition?.slot ?? 'accessory';
  const SlotIcon = SLOT_ICON[slot];
  const enhanced = itemKey.endsWith('_enhanced');
  return (
    <span
      className="cmd-item-icon"
      data-slot={slot}
      data-state={state}
      style={{ '--item-icon-size': `${size}px` } as CSSProperties}
      role="img"
      aria-label={`${term(lang,itemKey.replace(/_enhanced$/, ''))}${enhanced ? legends.enhanced : ''}, ${term(lang,state)}`}
    >
      {definition ? (
        <img src={gearPicture(itemKey)} alt="" width={size}
          height={size} loading="lazy" decoding="async" />
      ) : <>
        <SlotIcon size={Math.max(15, Math.round(size * .38))} aria-hidden />
        <strong aria-hidden="true">{initials(itemKey)}</strong>
      </>}
      {enhanced && <i aria-hidden="true">E</i>}
    </span>
  );
}

export function ItemTile({
  itemKey,
  count,
  state = 'stored',
  selected = false,
  onSelect,
  footer,
}: {
  itemKey: string;
  count?: number;
  state?: 'stored' | 'fabricating' | 'installed' | 'active' | 'disabled';
  selected?: boolean;
  onSelect?: () => void;
  footer?: ReactNode;
}) {
  const lang=usePanelLanguage();
  const content = (
    <>
      <ItemIcon itemKey={itemKey} state={state} />
      <span className="cmd-item-tile__name">{term(lang,itemKey)}</span>
      {count !== undefined && <strong className="cmd-item-tile__count">×{count}</strong>}
      {footer}
    </>
  );

  return onSelect ? (
    <button
      type="button"
      className="cmd-item-tile"
      data-selected={selected ? 'true' : 'false'}
      data-state={state}
      onClick={onSelect}
      aria-pressed={selected}
      title={term(lang,itemKey)}
    >
      {content}
    </button>
  ) : (
    <span className="cmd-item-tile" data-state={state}>
      {content}
    </span>
  );
}

export const StockMonitor = lazy(() => import('./StockMonitor').then(module => ({ default: module.StockMonitor })));

export function ResourceStockDeck({
  world,
  requested,
  compact = false,
}: {
  world: LedgerWorld;
  requested?: ResourceId;
  compact?: boolean;
}) {
  const [selected, inspect] = useState<ResourceId | null>(null);
  useEffect(() => { if (requested) inspect(requested); }, [requested]);
  const lang=usePanelLanguage();
  const legends = bridgeLabels[lang];
  return (
    <div className="cmd-resource-deck" data-compact={compact ? 'true' : 'false'}>
      {TIER_ORDER.map((tier) => (
        <section className="cmd-resource-group" key={tier} aria-label={lang==='fr'?`${legends.resources} · ${term(lang,tier)}`:`${tier} ${legends.resources}`}>
          <header>{term(lang,tier)}</header>
          <div className="cmd-resource-grid">
            {ALL_RESOURCE_IDS.filter((id) => RESOURCES[id].tier === tier).map((resource) => {
              const value = world.stock[resource] ?? { amount: 0, ratePerDay: 0 };
              const reading = readResource(world.ledger?.[resource], value);
              return (
                <button type="button" className="cmd-resource-cell" key={resource} data-resource={resource}
                  data-empty={value.amount <= 0 ? 'true' : 'false'} aria-haspopup="dialog"
                  title={(lang === 'fr' ? 'Examiner · ' : 'Inspect · ') + resourceName(lang,resource)}
                  aria-expanded={selected === resource} onClick={() => inspect(resource)}>
                  <ResourceIcon resource={resource} size={compact ? 15 : 32} decorative />
                  <span>
                    <small>{resourceName(lang,resource)}</small>
                    <strong>{NUMBER[lang].format(value.amount)} T</strong>
                  </span>
                  <em data-tone={reading.balance < 0 ? 'danger' : reading.balance > 0 ? 'success' : 'idle'}>
                    {reading.balance === 0 ? NUMBER[lang].format(0) : printBalance(lang, reading)} {textFor(lang).planet.perDay}
                  </em>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      {selected && <Suspense fallback={<div role="status">{lang==='fr'?'Ouverture du moniteur…':'Opening monitor…'}</div>}>
        <StockMonitor world={world} selected={selected} select={inspect} close={()=>inspect(null)}/>
      </Suspense>}
    </div>
  );
}

export function EmptyGridCell({ label:given }: { label?: string }) {
  const lang=usePanelLanguage();
  const label=given??(lang==='fr'?'Vide':'Empty');
  return (
    <span className="cmd-empty-cell" aria-label={label}>
      <Boxes size={18} aria-hidden />
      <small>{label}</small>
    </span>
  );
}
