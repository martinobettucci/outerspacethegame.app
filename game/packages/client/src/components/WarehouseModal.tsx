/** @spec docs/BACKLOG.md#O1-58 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { gearNote, slotName, term, titleTerm } from '../i18n/catalogue';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import { freightLabels } from '../i18n/freightLabels';
import { textFor } from '../i18n/language';
import { TicketFooter } from './Machining';
import type {ItemTicket} from '@atg/shared';
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P0.3 “Icon-first command deck” and §P2 “Warehouse”; docs/GAME_BOOK.md §9; docs/DESIGN_GUIDE.md §6; docs/DESIGN_SYSTEM_APP.md §5.1/§8/§9. */
import {lazy,Suspense} from 'react';
import {
  FreightCells, FreightDossier, FreightNotice, reservedPlaces, useVehicleFreight, vehicleKey,
} from './VehicleFreight';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Boxes, Rocket, Trash2, Warehouse, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { GEAR, type ItemSlot } from '@atg/shared';
import { ObjectStage } from '../scenes/three/VesselStage';
import { COLONIZER_ITEM_KEY } from '@atg/shared';
import type { PlanetDetail,PlanetDocks } from '../api.js';
import { EmptyGridCell, ItemTile, ResourceCost } from './InventoryVisuals.tsx';
import { useDialogFocus } from './useDialogFocus.ts';
import '../styles/command-deck.css';

const SLOT_FAMILIES: readonly ItemSlot[] = [
  'engine',
  'armor',
  'fuel',
  'obs',
  'weapon',
  'cargo',
  'accessory',
];

const Lane=lazy(()=>import('../custody/WarehouseLane'));
export function WarehouseModal({
  lang='en', bodyId, refresh,
  warehouseLevel,
  colony,
  items,
  capacity,
  privateFree,
  fabricating,
  vehicles,
  docks,
  onDisassemble,
  onClose,
  first,
}: {
  lang?:'en'|'fr';
  bodyId: string;
  refresh: () => Promise<unknown>;
  warehouseLevel: number;
  colony?:PlanetDetail['colony'];
  items: { itemKey: string; count: number }[];
  capacity: number;
  privateFree?: number;
  fabricating: ItemTicket[];
  vehicles: PlanetDetail['vehicles'] | null | undefined;
  docks?: PlanetDocks | null;
  onDisassemble?: (itemKey: string) => Promise<void> | void;
  onClose: () => void;
  /** The object chosen in the room, shown first. */
  first?: { item?: string; vehicle?: string };
}) {
  const spoken = usePanelLanguage(lang), legends = colonyLabels[spoken], words = textFor(spoken).planet;
  const vf = freightLabels[spoken];
  const freight = useVehicleFreight('/planets/' + bodyId + '/vehicles', spoken, refresh);
  const [picked, pick] = useState<string | null>(first?.vehicle ?? null);
  const vehicle = freight.vehicles.find(v => vehicleKey(v) === picked);
  const collection = freight.stored.filter(v => v.kind === 'unit' && v.escrow);
  const opener = useRef<HTMLElement | null>(null);
  const banks = useRef<HTMLElement>(null);
  const dossier = useRef<HTMLElement>(null);
  function closeVehicle() {
    pick(null);
    const target = opener.current?.isConnected ? opener.current : banks.current;
    target?.focus({ preventScroll: true });
  }
  function selectVehicle(key: string) {
    if (document.activeElement instanceof HTMLElement) opener.current = document.activeElement;
    setSelectedItem(null);
    setConfirmTrash(false);
    pick(key);
  }
  useLayoutEffect(() => {
    // Before the first reading, a vehicle chosen in the room is not missing yet.
    if (picked && !vehicle && freight.value) closeVehicle();
    if (dossier.current) dossier.current.scrollTop = 0;
  }, [picked, !!vehicle, !!freight.value]);
  const dialogRef = useDialogFocus(()=>{
    if(confirmTrash)setConfirmTrash(false);
    else if(picked)closeVehicle();
    else if(selectedItem)setSelectedItem(null);
    else onClose();
  });
  const [selectedItem, setSelectedItem] = useState<string | null>(
    first?.item ?? (first?.vehicle ? null : items[0]?.itemKey ?? null),
  );
  const [confirmTrash, setConfirmTrash] = useState(false);
  const used = items.reduce((sum, item) => sum + item.count, 0);
  const held=items.find(item=>item.itemKey===selectedItem);
  const selected = selectedItem && held ? GEAR[selectedItem] : null;
  const itemsByFamily = useMemo(
    () =>
      Object.fromEntries(
        SLOT_FAMILIES.map((family) => [
          family,
          items.filter((item) => (GEAR[item.itemKey]?.slot ?? 'accessory') === family),
        ]),
      ) as Record<ItemSlot, { itemKey: string; count: number }[]>,
    [items],
  );

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={legends.warehouseCommandDeck}
      tabIndex={-1}
      className="ls-modal-layer"
    >
      <section className="cmd-modal cmd-warehouse-modal">
        <header className="cmd-modal__header">
          <span className="cmd-modal__mark" aria-hidden><Warehouse size={22} /></span>
          <div>
            <span className="ls-panel-kicker">{legends.physicalReserveLevel} {warehouseLevel}</span>
            <h2>{legends.warehouseCommandDeck}</h2>
            <p>{legends.separateBalancesSelectAStored}</p>
          </div>
          <button type="button" className="ls-icon-button" onClick={onClose} aria-label={legends.closeWarehouse}>
            <X size={17} aria-hidden />
          </button>
        </header>

        <div className="cmd-warehouse-layout">
          <div className="cmd-warehouse-banks">
           <Suspense fallback={null}><Lane lang={lang} close={onClose}/></Suspense>
            <section className="cmd-deck-bank" aria-label={legends.fabricatedItemBalance}>
              <header>
                <span><Boxes size={14} aria-hidden /> {legends.fabricatedItems}</span>
                <strong>{used} {legends.available} / {capacity}</strong>
              </header>
              <div className="cmd-family-banks">
                {SLOT_FAMILIES.map((family) => {
                  const familyItems = itemsByFamily[family];
                  const visibleEmptyCells = Math.max(1, 3 - familyItems.length);
                  return (
                    <div className="cmd-family-bank" key={family}>
                      <div className="cmd-family-bank__label">
                        <span>{slotName(spoken, family)}</span>
                        <small>{familyItems.reduce((sum, item) => sum + item.count, 0)} {legends.stored}</small>
                      </div>
                      <div className="cmd-cell-grid" data-family={family}>
                        {familyItems.map((item) => (
                          <ItemTile
                            key={item.itemKey}
                            itemKey={item.itemKey}
                            count={item.count}
                            selected={selectedItem === item.itemKey}
                            onSelect={() => {
                              pick(null);
                              setSelectedItem(item.itemKey);
                              setConfirmTrash(false);
                            }}
                          />
                        ))}
                        {Array.from({ length: visibleEmptyCells }, (_, index) => (
                          <EmptyGridCell key={`empty-${index}`} label={legends.emptyBay(slotName(spoken, family), index + 1)} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              {privateFree !== undefined && <p className="ls-section-subtitle">
                {words.privateFree} · {privateFree}
                {privateFree === 0 && <> · {words.itemFull} {words.itemWait}</>}
              </p>}
              {privateFree !== undefined && privateFree > 0 && (
                <div className="cmd-reserve-strip" aria-label={`${privateFree} ${legends.freeItemCells}`}>
                  {Array.from({ length: Math.min(6, privateFree) }, (_, index) => (
                    <EmptyGridCell key={index} label={legends.freeItemCell} />
                  ))}
                  {privateFree > 6 && <strong>+{privateFree - 6} {legends.reserveCells}</strong>}
                </div>
              )}
            </section>

            {fabricating.length > 0 && (
              <section className="cmd-deck-bank" aria-label={legends.fabricationQueue}>
                <header>
                  <span>{legends.fabricationLine}</span>
                  <strong>{fabricating.length} {legends.active}</strong>
                </header>
                <div className="cmd-cell-grid cmd-cell-grid--queue">
                  {fabricating.map((item) => (
                    <ItemTile
                      key={item.id}
                      itemKey={item.itemKey}
                      state="fabricating"
                      footer={<TicketFooter ticket={item}/>}
                    />
                  ))}
                </div>
              </section>
            )}

            <section ref={banks} tabIndex={-1} className="cmd-deck-bank vf-banks" aria-label={legends.vehicleBalances}>
              <header>
                <span><Rocket size={14} aria-hidden /> {legends.vehicleVaults}</span>
                <small>{legends.docksReady} {docks ? Object.values(docks.total).reduce((a, b) => a + b, 0) : 0}</small>
              </header>
              <div className="cmd-vehicle-banks">
                {(['s', 'm', 'l'] as const).map((size) => {
                  const cap = vehicles?.capacity[size] ?? 0;
                  const stored = vehicles?.stored[size] ?? 0;
                  const free = vehicles?.privateFree?.[size] ?? 0;
                  const available = freight.stored.filter(v => v.size === size && !(v.kind === 'unit' && v.escrow));
                  const reserved = reservedPlaces(freight.value, stored, available.length);
                  return (
                    <article className="cmd-vehicle-bank" key={size}>
                      <header>
                        <span>{size.toUpperCase()} {legends.hulls}</span>
                        <strong>{stored}/{cap}</strong>
                      </header>
                      {vehicles?.privateFree && <small>{words.privateFree} · {free}</small>}
                      <div className="vf-cells">
                        <FreightCells lang={spoken} vehicles={available} selected={picked} select={selectVehicle} />
                        {reserved > 0 && <span className="vf-reserved">{vf.reservedPlaces(reserved)}</span>}
                        {Array.from({ length: Math.min(free, Math.max(1, 8 - stored)) }, (_, index) => (
                          <EmptyGridCell key={`free-${index}`} label={legends.freeBerth(size.toUpperCase())} />
                        ))}
                        {cap === 0 && <EmptyGridCell label={legends.noCapacity(size.toUpperCase())} />}
                      </div>
                    </article>
                  );
                })}
              </div>
              {collection.length > 0 && <>
                <header>{vf.awaiting}</header>
                <div className="vf-cells">
                  <FreightCells lang={spoken} vehicles={collection} selected={picked} select={selectVehicle} />
                </div>
              </>}
              {freight.value?.carriers.map(c => {
                const loaded = freight.aboard.filter(v => v.carrierId === c.id);
                if (!loaded.length) return null;
                return <article className="cmd-vehicle-bank" key={c.id}>
                  <header><span>{vf.aboard} · {c.name} · #{c.id.slice(0, 6)}</span>
                    <strong>{c.used}/{c.containers}</strong>
                  </header>
                  <div className="vf-cells">
                    <FreightCells vehicles={loaded} lang={spoken} selected={picked} select={selectVehicle} />
                  </div>
                </article>;
              })}
            </section>
          </div>

          <aside className="cmd-dossier" ref={dossier} aria-live="polite">
            <span className="ls-panel-kicker">{legends.selectedObject}</span>
            <FreightNotice freight={freight} />
            {vehicle ? <FreightDossier key={picked} freight={freight} vehicle={vehicle} />
              : selectedItem && selected ? (
              <>
                <ObjectStage name={titleTerm(spoken, selectedItem)} stockKey={selectedItem}/>
                <h3>{titleTerm(spoken, selectedItem)} × {held?.count}</h3>
                <dl>
                  <div><dt>{legends.class}</dt><dd>{selected.design?legends.buildingPlan:legends.gearKinds[selected.kind]}</dd></div>
                  <div><dt>{legends.slotFamily}</dt><dd>{slotName(spoken, selected.slot)}</dd></div>
                  <div><dt>{legends.fabricator}</dt><dd>{term(spoken, selected.fabricator)}</dd></div>
                  {selected.freightOnly?<div><dt>{legends.use}</dt><dd>{legends.freight}</dd></div>:
                  <div><dt>{legends.installTime}</dt><dd>{selected.installHours} h</dd></div>}
                </dl>
                <p>{gearNote(spoken, selectedItem)}</p>
                <div>
                  <small>{legends.fabricationMatter}</small>
                  {selectedItem===COLONIZER_ITEM_KEY&&!colony?<p>{legends.consultTheSpaceportOnThe}</p>:
                  <ResourceCost cost={selectedItem===COLONIZER_ITEM_KEY&&colony?colony.cost:selected.fabricationCost} size={21}/>}
                </div>
                {onDisassemble && !selected.design && selectedItem!==COLONIZER_ITEM_KEY && (
                  <button
                    type="button"
                    className="ls-button ls-button--danger ls-button--block"
                    data-confirm={confirmTrash ? 'true' : 'false'}
                    onClick={() => {
                      if (!confirmTrash) {
                        setConfirmTrash(true);
                        return;
                      }
                      Promise.resolve(onDisassemble(selectedItem)).then(() => {
                        setConfirmTrash(false);
                        setSelectedItem(null);
                      });
                    }}
                  >
                    <Trash2 size={14} aria-hidden />
                    {confirmTrash ? legends.confirmDisassembly : legends.disassembleSelectedItem}
                  </button>
                )}
              </>
            ) : (
              <div className="cmd-dossier__empty">
                <Boxes size={30} aria-hidden />
                <p>{vf.selectObject}</p>
              </div>
            )}
          </aside>
        </div>
      </section>
    </div>,
    document.body,
  );
}
