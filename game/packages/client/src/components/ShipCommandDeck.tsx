/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.209 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §§14.128, 14.139 (the keys of an item stay in sight) */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM.md §6/8/9 | docs/DESIGN_SYSTEM_APP.md §14.118 | docs/MANUAL_PLAN.md §10.99 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109, §14.106 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93, §10.90 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/** @spec docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4 | docs/DESIGN_SYSTEM_APP.md §14.16 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.1 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.11 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { OrderAccount } from './OrderAccount';
import { supplyName } from '../watch/crewReserves';
import { assessSupplies, formatMass } from '../watch/supplyScale';
import {slotName, term} from '../i18n/catalogue';
import { placeWord } from '../scenes/whereabouts';
import { GearAbout } from './About';
import { freightLabels } from '../i18n/freightLabels';
import { resourceName } from '../i18n/terms';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { routeValue } from '../i18n/issuedNames';
import { helmLabels } from '../i18n/helmLabels';
import { ConversionForecastPanel } from './OutputForecast';
import { fittingAdvice, removalAdvice, replacementNotice } from './fittingAdvice';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { Analog, Switch } from './Hardware';
import {
  FreightCells, FreightDossier, FreightNotice, useVehicleFreight, vehicleKey,
} from './VehicleFreight';
import { CargoTransfer, QuaySelector, SupplyShelf, useQuay, type FreightCommand } from './CargoTransfer';
import { cargoMass } from './freight';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P0.3 “Icon-first command deck” and §P3 “Ship hulls”; docs/GAME_BOOK.md §14/§26; docs/DESIGN_GUIDE.md §7–§8.8; docs/DESIGN_SYSTEM_APP.md §5.1/§8/§9. */
import { useMemo, useState, useLayoutEffect, useRef } from 'react';
import { Activity, Boxes, Gauge, PackageOpen, Rocket, Trash2, Users, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import {
  conversionOf,
  containersUsedTotal,
  fittedContainers,
  percentSign,
  totalFuelUnits,
  GEAR,
  engineTravel,
  HULLS,
  type ItemSlot,
} from '@atg/shared';
import type { ShipView } from '../api.js';
import { ObjectStage, VesselStage } from '../scenes/three/VesselStage';
import {
  EmptyGridCell,
  ItemIcon,
  ItemTile,
  ResourceCost,
  ResourceIcon,
} from './InventoryVisuals.tsx';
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

type Selection =
  | { kind: 'installed'; key: string }
  | { kind: 'available'; key: string }
  | { kind: 'cargo-item'; key: string; index: number }
  | { kind: 'cargo-resource'; key: string }
  | { kind: 'vehicle'; key: string; portId: string | null }
  | null;

type ConversionInput = {
  itemKey: string;
  runPct: number;
  direction?: 'forward' | 'reverse';
  hours?: number;
  target?: { x: number; y: number };
};

export function ShipCommandDeck({
  ship, refresh,
  availableItems: inventory,
  onInstall,
  onUninstall,
  onLoadItem,
  onUnloadItem,
  onTransfer,
  homeBerth,
  carrier,
  formationLeader,
  refitWorld, fittingAccount,
  notice,
  onSetConversion,
  onClose,
}: {
  ship: ShipView;
  refresh: () => Promise<unknown>;
  availableItems: { itemKey: string; count: number }[];
  onInstall: (itemKey: string) => Promise<void> | void;
  onUninstall: (itemKey: string) => Promise<void> | void;
  onLoadItem: (itemKey: string) => Promise<void> | void;
  onUnloadItem: (itemKey: string) => Promise<void> | void;
  onTransfer: FreightCommand;
  homeBerth?: string;
  carrier?: ShipView;
  formationLeader?:ShipView;
  refitWorld?: string;
  fittingAccount?: React.ReactNode;
  notice?: string | null;
  onSetConversion: (input: ConversionInput) => Promise<void> | void;
  onClose: () => void;
}) {
  const lang=usePanelLanguage();
  const legends = helmLabels[lang];
  const vf = freightLabels[lang];
  const dialogRef = useDialogFocus(() => {
    if (preview) setPreview(false);
    else if (selection) {
      // The focused slider or command is unmounted with the dossier.
      // Return to the object that opened it, keeping Escape inside the hull.
      const prior = opener.current;
      if (prior?.isConnected && !prior.matches(':disabled')) prior.focus({ preventScroll: true });
      else cargoRack.current?.focus({ preventScroll: true });
      setSelection(null);
    } else onClose();
  });
  const hullKey =
    ship.hullSize && ['combat', 'cargo', 'civil'].includes(ship.hullCategory)
      ? (`${ship.hullCategory}_${ship.hullSize}` as keyof typeof HULLS)
      : null;
  const hull = hullKey ? HULLS[hullKey] : null;
  const engine = engineTravel(ship.hullCategory, ship.engineType);
  const installed = useMemo(
    () => [
      ...Object.entries(ship.upgrades).map(([family, level]) => ({
        key: `${family}_l${level}`,
        family: family as ItemSlot,
      })),
      ...ship.accessories.map((key) => ({
        key,
        family: GEAR[key]?.slot ?? ('accessory' as ItemSlot),
      })),
    ],
    [ship.accessories, ship.upgrades],
  );
  const [selection, setSelection] = useState<Selection>(
    installed[0] ? { kind: 'installed', key: installed[0].key } : null,
  );
  const guest = !!carrier && carrier.id !== ship.id && ship.status === 'docked';
  const mayFit = !ship.installingItem && (ship.status === 'warehoused' || guest || !!refitWorld);
  const availableItems = useMemo(() => mayFit ? inventory.filter(item => GEAR[item.itemKey] && !GEAR[item.itemKey]?.freightOnly) : inventory, [inventory,mayFit]);
  const quay = useQuay(ship, homeBerth, carrier);
  const freight = useVehicleFreight(
    ship.containers || ship.vehicleContainers ? '/ships/' + ship.id + '/vehicles' : null, lang, refresh,
  );
  const portId = freight.value?.port?.id ?? null;
  const shelf = freight.value?.port?.site === 'carrier' ? vf.inColony : vf.ashore;
  const sealed = freight.value?.carriers[0]?.sealedContainers ?? 0;
  const freightKey = selection?.kind === 'vehicle' && selection.portId === portId ? selection.key : null;
  const vehicle = freight.vehicles.find(v => vehicleKey(v) === freightKey);
  const workbench = useRef<HTMLDivElement>(null);
  const cargoRack = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const dossier = useRef<HTMLElement>(null);
  const selectedKind = selection?.kind,
    selectedKey = selection?.key;
  useLayoutEffect(() => {
    // A transfer can complete while the dossier is open. Never retain a
    // zero-tonne unload button or let an old index point at different gear.
    if (!selection) return;
    const present = selection.kind === 'vehicle' ? !!vehicle :
      selection.kind === 'cargo-resource'
        ? !!homeBerth || (ship.cargo[selection.key] ?? 0) > 0
        : selection.kind === 'cargo-item'
          ? ship.itemCargo[selection.index] === selection.key
          : selection.kind === 'installed'
            ? installed.some((item) => item.key === selection.key)
            : availableItems.some((item) => item.itemKey === selection.key && item.count > 0);
    if (!present) {
      setSelection(null);
      setPreview(false);
      if (dossier.current?.contains(document.activeElement) || document.activeElement === document.body)
        cargoRack.current?.focus({ preventScroll: true });
    }
  }, [selection, vehicle, homeBerth, ship.cargo, ship.itemCargo, installed, availableItems]);
  useLayoutEffect(() => {
    if (dossier.current) dossier.current.scrollTop = 0;
  }, [selectedKind, selectedKey]);
  const [runPct, setRunPct] = useState<Record<string, number>>({});
  const [reverse, setReverse] = useState<Record<string, boolean>>({});
  const [hours, setHours] = useState<Record<string, number>>({});
  const [target, setTarget] = useState<Record<string, { x: number; y: number }>>({});
  const usedContainers = containersUsedTotal(ship.cargo, ship.itemCargo, ship.vehicleContainers);
  const selectedDefinition = selection && selection.kind !== 'vehicle' && selection.kind !== 'cargo-resource' ? GEAR[selection.key] : null;

  const [preview, setPreview] = useState(false);
  const fitting =
    selection?.kind === 'available' && selectedDefinition && mayFit ? selectedDefinition : null;
  const blocked = fittingAdvice(ship, fitting, lang);
  const removal = selection?.kind === 'installed' && selectedDefinition && mayFit
    ? removalAdvice(ship, selectedDefinition, lang) : null;
  const candidate =
    fitting && !blocked && hull && availableItems.some((item) => item.itemKey === fitting.key)
      ? fitting.kind === 'accessory'
        ? { ...ship, accessories: [...ship.accessories, fitting.key] }
        : { ...ship, upgrades: { ...ship.upgrades, [fitting.slot]: fitting.level ?? 1 } }
      : null;
  const replacement = candidate ? replacementNotice(ship, fitting, lang) : null;
  const trial = preview ? candidate : null;
  const projected = candidate ? fittedContainers(hull, candidate.accessories, candidate.upgrades) : null;
  const select = (next: Selection) => {
    if (
      document.activeElement instanceof HTMLElement &&
      !dossier.current?.contains(document.activeElement)
    )
      opener.current = document.activeElement;
    setPreview(false);
    setSelection(next);
  };

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${legends.openHull} ${ship.name}`}
      tabIndex={-1}
      className="ls-modal-layer"
    >
      <section className="cmd-modal cmd-ship-modal">
        <header className="cmd-modal__header">
          <span className="cmd-modal__mark" aria-hidden>
            <Rocket size={22} />
          </span>
          <div>
            <span className="ls-panel-kicker">{legends.openHullTitle} {placeWord(ship, lang, [carrier, formationLeader].filter((c) => !!c))}</span>
            <h2>{ship.name}</h2>
            {notice ? (
              <p role="status" className="cmd-service-receipt">
                {notice}
              </p>
            ) : (
              <p>
                {term(lang, ship.hullCategory ?? '')}
                {ship.hullSize ? ` ${ship.hullSize.toUpperCase()}` : ''} {legends.selectInstalledGearReserveItems}
              </p>
            )}
          </div>
          <button type="button" className="ls-icon-button" onClick={onClose} aria-label={legends.closeHull}>
            <X size={17} aria-hidden />
          </button>
        </header>

        <div className="cmd-ship-layout">
          <div ref={workbench} className="cmd-ship-workbench">
            {fittingAccount}
            <section className="cmd-hull-bay" aria-label={legends.installedShipEquipment}>
              <div className="cmd-hull-bay__visual">
                <VesselStage ship={trial ? { ...trial, id: undefined, status: undefined } : ship}
                  leader={formationLeader} compact />
                {trial && (
                  <button className="cmd-hull-callout cmd-hull-trial" onClick={() => setPreview(false)}>
                    {legends.previewBackToFittedHull}
                  </button>
                )}
                <span className="cmd-hull-callout cmd-hull-callout--fuel">
                  <Gauge size={12} aria-hidden />
                  {ship.tankU > 0
                    ? routeValue(totalFuelUnits(ship.fuel), lang, 1) + '/' + routeValue(ship.tankU, lang) + ' u'
                    : legends.noFuelRequired}
                </span>
                <span className="cmd-hull-callout cmd-hull-callout--hp">
                  <Activity size={12} aria-hidden />
                  {ship.hull.maxHp > 0
                    ? routeValue(ship.hull.hp, lang, 0) + '/' + routeValue(ship.hull.maxHp, lang) + ` ${legends.hp}`
                    : ship.hullCategory === 'personal'
                      ? legends.protected
                      : legends.noPlating}
                </span>
              </div>

              <div className="cmd-slot-banks">
                {SLOT_FAMILIES.filter((family) => (hull?.slots[family] ?? 0) > 0).map((family) => {
                  const capacity = hull?.slots[family] ?? 0;
                  const fitted = installed.filter((item) => item.family === family);
                  return (
                    <article className="cmd-slot-bank" key={family}>
                      <header>
                        <span>{slotName(lang, family)}</span>
                        <strong>
                          {fitted.length}/{capacity}
                        </strong>
                      </header>
                      <div className="cmd-slot-grid" data-family={family}>
                        {fitted.map((item) => {
                          const conversion = ship.conversions[item.key];
                          const active =
                            !!conversion && (conversion.runPct > 0 || !!conversion.processEndsAtMs);
                          return (
                            <button
                              type="button"
                              className="cmd-slot-cell"
                              data-selected={
                                selection?.kind === 'installed' && selection.key === item.key
                                  ? 'true'
                                  : 'false'
                              }
                              onClick={() => select({ kind: 'installed', key: item.key })}
                              aria-pressed={selection?.kind === 'installed' && selection.key === item.key}
                              key={item.key}
                            >
                              <ItemIcon
                                itemKey={item.key}
                                size={48}
                                state={active ? 'active' : 'installed'}
                              />
                              <span>{term(lang,item.key)}</span>
                            </button>
                          );
                        })}
                        {Array.from({ length: Math.max(0, capacity - fitted.length) }, (_, index) => (
                          <EmptyGridCell key={index} label={legends.emptySlot(slotName(lang, family))} />
                        ))}
                      </div>
                    </article>
                  );
                })}
                {!hull && (
                  <div className="cmd-no-slots">
                    <Rocket size={24} aria-hidden />
                    <span>{legends.thisCraftHasNoConfigurable}</span>
                  </div>
                )}
              </div>
            </section>

            <section ref={cargoRack} tabIndex={-1} className="cmd-deck-bank" aria-label={legends.cargoContainers}>
              <header>
                <span>
                  <PackageOpen size={14} aria-hidden /> {legends.cargoHold}
                </span>
                {homeBerth && ship.containers > 0 && (
                  <QuaySelector select={(key) => select({ kind: 'cargo-resource', key })} />
                )}
                <strong>
                  {ship.containers ? usedContainers + '/' + ship.containers + ` ${legends.containers}` : legends.noHold}
                </strong>
              </header>

              <div className="cmd-cargo-grid">
                {Object.entries(ship.cargo).flatMap(([resource, amount]) =>
                  Array.from({ length: Math.ceil(Math.max(0, amount) - 1e-9) }, (_, index) => {
                    const inCell = Math.min(1, Math.max(0, amount - index));
                    return (
                      <button
                        type="button"
                        className="cmd-cargo-cell"
                        data-selected={
                          selection?.kind === 'cargo-resource' && selection.key === resource
                            ? 'true'
                            : 'false'
                        }
                        onClick={() => select({ kind: 'cargo-resource', key: resource })}
                        aria-pressed={selection?.kind === 'cargo-resource' && selection.key === resource}
                        key={`${resource}:${index}`}
                      >
                        <ResourceIcon resource={resource} size={38} />
                        <span>{cargoMass(inCell, lang)} T</span>
                        <small>{resourceName(lang,resource)}</small>
                      </button>
                    );
                  }),
                )}
                {ship.itemCargo.map((itemKey, index) => (
                  <button
                    type="button"
                    className="cmd-cargo-cell"
                    data-selected={
                      selection?.kind === 'cargo-item' && selection.index === index ? 'true' : 'false'
                    }
                    onClick={() => select({ kind: 'cargo-item', key: itemKey, index })}
                    aria-pressed={selection?.kind === 'cargo-item' && selection.index === index}
                    key={`${itemKey}:${index}`}
                  >
                    <ItemIcon itemKey={itemKey} size={44} />
                    <small>{term(lang,itemKey)}</small>
                  </button>
                ))}
                <FreightCells vehicles={freight.aboard} lang={lang} selected={freightKey}
                  select={key => select({ kind: 'vehicle', key, portId })} />
                {sealed > 0 && (
                  <div className="vehicle-reservation vf-reserved">
                    <strong>{sealed}</strong>{vf.sealedParcels}
                  </div>
                )}
                {!freight.value && (ship.vehicleContainers ?? 0) > 0 && (
                  <div className="vehicle-reservation vf-reserved">
                    <strong>{ship.vehicleContainers}</strong> {legends.heldByVehicles}
                  </div>
                )}
                {Array.from({ length: Math.max(0, ship.containers - usedContainers) }, (_, index) => (
                  <EmptyGridCell
                    key={`empty:${index}`}
                    label={legends.emptyContainer(usedContainers + index + 1)}
                  />
                ))}
                {ship.containers === 0 && <EmptyGridCell label={legends.noHold} />}
              </div>
            </section>

            {freight.stored.length > 0 && (
              <section className="cmd-deck-bank vf-banks" aria-label={shelf}>
                <header>
                  <span>{shelf}</span>
                  <strong>{freight.value?.port?.name}</strong>
                </header>
                <div className="vf-cells">
                  <FreightCells vehicles={freight.stored} lang={lang} selected={freightKey}
                    select={key => select({ kind: 'vehicle', key, portId })} />
                </div>
              </section>
            )}
            {homeBerth && ship.containers > 0 && (
              <SupplyShelf
                source={carrier ? legends.shipStores(carrier.name) : undefined}
                stock={quay.stock}
                selected={selection?.kind === 'cargo-resource' ? selection.key : undefined}
                select={(key) => select({ kind: 'cargo-resource', key })}
              />
            )}
            {availableItems.length > 0 && (mayFit || ship.status === 'docked') && (
              <section className="cmd-deck-bank" aria-label={legends.availableFabricatedItems}>
                <header>
                  <span>
                    <Boxes size={14} aria-hidden />{' '}
                    {guest
                      ? `${legends.carrierReserve} ` + carrier!.name
                      : refitWorld
                        ? `${legends.refit} ` + refitWorld
                        : legends.planetItemReserve}
                  </span>
                  <small>{mayFit ? legends.installToCompatibleSlot : legends.loadAsFreight}</small>
                </header>
                <div className="cmd-cell-grid">
                  {availableItems.map((item) => (
                    <ItemTile
                      key={item.itemKey}
                      itemKey={item.itemKey}
                      count={item.count}
                      selected={selection?.kind === 'available' && selection.key === item.itemKey}
                      onSelect={() => select({ kind: 'available', key: item.itemKey })}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>

          <aside
            ref={dossier}
            className="cmd-dossier cmd-ship-dossier"
            aria-live="polite"
            data-hold-fit={(projected !== null && projected !== ship.containers) || undefined}
          >
            <span className="ls-panel-kicker">{legends.objectDossier}</span>
            <FreightNotice freight={freight} />
            {selection ? (
              <>
                {selection.kind === 'vehicle' ? (
                  vehicle && <FreightDossier key={freightKey} freight={freight} vehicle={vehicle} />
                ) : selection.kind === 'cargo-resource' ? (
                  <>
                    <ObjectStage
                      resource
                      name={resourceName(lang,selection.key)}
                      stockKey={selection.key}
                    />
                    <h3>{resourceName(lang,selection.key)}</h3>
                    <div className="quay-aboard">
                      <ResourceIcon resource={selection.key} size={25} />
                      {cargoMass(ship.cargo[selection.key] ?? 0, lang)} {legends.tAboard}
                      <span>
                        {usedContainers}/{ship.containers} {legends.boxes}
                      </span>
                    </div>
                    {homeBerth && (
                      <CargoTransfer
                        {...quay}
                        key={(carrier?.id ?? ship.dockedBodyId) + ':' + selection.key}
                        ship={ship}
                        port={homeBerth}
                        resource={selection.key}
                        transfer={onTransfer}
                      />
                    )}
                    <p>{legends.oneBoxPerStartedTonne}</p>
                  </>
                ) : (
                  <>
                    <ObjectStage name={term(lang,selection.key)} stockKey={selection.key} />
                    <h3>{term(lang,selection.key)}</h3>
                    {selection.kind === 'installed' &&
                    (ship.conversions[selection.key]?.runPct ||
                      ship.conversions[selection.key]?.processEndsAtMs) ? (
                      <span className="ls-status-pill" data-tone="success">
                        {legends.active}
                      </span>
                    ) : null}
                    {selectedDefinition ? (
                      <>
                        <dl>
                          <div>
                            <dt>{legends.location}</dt>
                            <dd>{term(lang, selection.kind)}</dd>
                          </div>
                          <div>
                            <dt>{legends.slotFamily}</dt>
                            <dd>{slotName(lang, selectedDefinition.slot)}</dd>
                          </div>
                          <div>
                            <dt>{legends.class}</dt>
                            <dd>{term(lang, selectedDefinition.kind)}</dd>
                          </div>
                        </dl>
                        <GearAbout itemKey={selection.key} said={{ fitted: selection.kind === 'installed' || mayFit }} />
                      </>
                    ) : (
                      <p>{legends.portableFabricatedItem}</p>
                    )}

                    {selection.kind === 'installed' &&
                      selectedDefinition &&
                      (() => {
                        const conversion = conversionOf(selection.key);
                        const state = ship.conversions[selection.key];
                        if (!conversion) return null;
                        const pct = runPct[selection.key] ?? state?.runPct ?? 0;
                        const chosenHours =
                          conversion.mode === 'batch'
                            ? (hours[selection.key] ??
                              conversion.charge?.minHours ??
                              conversion.processHours)
                            : 0;
                        return (
                          <section className="cmd-object-controls">
                            <header>
                              <Activity size={13} aria-hidden />
                              {conversion.mode === 'continuous' ? legends.activeSystem : legends.batchSystem}
                            </header>
                            {conversion.mode === 'continuous' ? (
                              <>
                                <label>
                                  <span>{legends.outputThrottle} {pct}{percentSign(lang)}</span>
                                  <Analog
                                    kind="horizontal"
                                    name={legends.throttleControl}
                                    value={pct}
                                    step={5}
                                    formatted={pct + percentSign(lang)}
                                    onValue={(v) =>
                                      setRunPct((current) => ({
                                        ...current,
                                        [selection.key]: v,
                                      }))
                                    }
                                  />
                                </label>
                                {conversion.reversible && (
                                  <label className="cmd-check">
                                    <Switch
                                      checked={reverse[selection.key] ?? false}
                                      onChange={(event) =>
                                        setReverse((current) => ({
                                          ...current,
                                          [selection.key]: event.target.checked,
                                        }))
                                      }
                                    />
                                    <span>{legends.reverseConversion}</span>
                                  </label>
                                )}
                                <ConversionForecastPanel ship={ship} itemKey={selection.key} runPct={pct}
                                  direction={reverse[selection.key] ? 'reverse' : 'forward'} />
                                <button
                                  type="button"
                                  className="ls-button ls-button--accent ls-button--block"
                                  onClick={() =>
                                    onSetConversion({
                                      itemKey: selection.key,
                                      runPct: pct,
                                      ...(reverse[selection.key] ? { direction: 'reverse' as const } : {}),
                                    })
                                  }
                                >
                                  {pct === 0
                                    ? legends.deactivateSystem
                                    : state?.runPct
                                      ? legends.applyThrottle
                                      : legends.activateSystem}
                                </button>
                              </>
                            ) : (
                              <>
                                {(conversion.charge ||
                                  (conversion.stasis && selection.key.endsWith('_enhanced'))) &&
                                  !state?.processEndsAtMs && (
                                    <label>
                                      <span>{legends.durationGameHours}</span>
                                      <input
                                        className="ls-input"
                                        type="number"
                                        min={conversion.charge?.minHours ?? 1}
                                        max={
                                          conversion.charge?.maxHours ?? conversion.stasis?.maxHours ?? 240
                                        }
                                        value={chosenHours}
                                        onChange={(event) =>
                                          setHours((current) => ({
                                            ...current,
                                            [selection.key]: Number(event.target.value),
                                          }))
                                        }
                                      />
                                    </label>
                                  )}
                                {conversion.kedge && !state?.workId && !state?.processEndsAtMs && (
                                  <div className="cmd-target-fields">
                                    {(['x', 'y'] as const).map((axis) => (
                                      <label key={axis}>
                                        <span>{legends.target} {axis.toUpperCase()}</span>
                                        <input
                                          className="ls-input"
                                          type="number"
                                          value={target[selection.key]?.[axis] ?? ''}
                                          onChange={(event) =>
                                            setTarget((current) => ({
                                              ...current,
                                              [selection.key]: {
                                                x:
                                                  axis === 'x'
                                                    ? Number(event.target.value)
                                                    : (current[selection.key]?.x ?? 0),
                                                y:
                                                  axis === 'y'
                                                    ? Number(event.target.value)
                                                    : (current[selection.key]?.y ?? 0),
                                              },
                                            }))
                                          }
                                        />
                                      </label>
                                    ))}
                                  </div>
                                )}
                                <ConversionForecastPanel ship={ship} itemKey={selection.key} runPct={100}
                                  direction={'forward'} />
                                {ship.aboard?.works.filter(w => w.id === state?.workId).map(work =>
                                  <OrderAccount key={work.id} work={work} owner={ship} refresh={refresh} />)}
                                {!state?.workId && <button
                                  type="button"
                                  className="ls-button ls-button--accent ls-button--block"
                                  onClick={() =>
                                    onSetConversion({
                                      itemKey: selection.key,
                                      runPct: state?.processEndsAtMs ? 0 : 100,
                                      ...((conversion.charge ||
                                        (conversion.stasis && selection.key.endsWith('_enhanced'))) &&
                                      !state?.processEndsAtMs
                                        ? { hours: chosenHours }
                                        : {}),
                                      ...(conversion.kedge &&
                                      target[selection.key] &&
                                      !state?.processEndsAtMs
                                        ? { target: target[selection.key] }
                                        : {}),
                                    })
                                  }
                                >
                                  {state?.processEndsAtMs ? legends.abortWake : legends.useSelectedSystem}
                                </button>}
                              </>
                            )}
                          </section>
                        );
                      })()}

                    {selection.kind === 'available' && selectedDefinition && (
                      <>
                        <div>
                          <small>{mayFit ? legends.installationMatter : legends.freightObject}</small>
                          {mayFit && <ResourceCost cost={selectedDefinition.installCost} size={21} />}
                        </div>
                        <div className="cmd-dossier__keys">
                          {blocked && <p className="cmd-gear-unavailable">{blocked}</p>}
                          {projected !== null && projected !== ship.containers && (
                            <p>{legends.afterFitting} · {ship.containers} → {projected} {legends.containers}</p>
                          )}
                          {replacement && <p className="cmd-gear-unavailable">{replacement}</p>}
                          {fitting && !blocked && (
                            <button
                              className="ls-button ls-button--block"
                              type="button"
                              aria-pressed={!!trial}
                              onClick={() => {
                                // The reserve can sit many cargo rows below the ship.
                                if (!trial && workbench.current) workbench.current.scrollTop = 0;
                                setPreview(!trial);
                              }}
                            >
                              {trial ? legends.showFittedHull : legends.previewOnHull}
                            </button>
                          )}
                          <button
                            disabled={!!blocked}
                            type="button"
                            className="ls-button ls-button--accent ls-button--block"
                            onClick={() => (mayFit ? onInstall(selection.key) : onLoadItem(selection.key))}
                          >
                            {mayFit ? `${legends.installIn} ${slotName(lang, selectedDefinition.slot)} ${legends.bay}` : legends.loadIntoCargoBox}
                          </button>
                          {guest && (
                            <button
                              type="button"
                              className="ls-button ls-button--block"
                              onClick={() => onLoadItem(selection.key)}
                            >
                              {legends.loadIntoCargoBox}
                            </button>
                          )}
                        </div>
                      </>
                    )}

                    {selection.kind === 'cargo-item' && ship.status === 'docked' && (
                      <button
                        type="button"
                        className="ls-button ls-button--block"
                        onClick={() => onUnloadItem(selection.key)}
                      >
                        {legends.unloadSelectedItem}
                      </button>
                    )}

                    {removal && removal.containers !== ship.containers && (
                      <p>{legends.afterRemoval} · {ship.containers} → {removal.containers} {legends.containers}</p>
                    )}
                    {removal?.reason && <p className="cmd-gear-unavailable">{removal.reason}</p>}
                    {removal && (
                      <button
                        type="button"
                        disabled={!!removal.reason}
                        className="ls-button ls-button--danger ls-button--block"
                        // The review of the chart says what a removal loses.
                        onClick={() => void onUninstall(selection.key)}
                      >
                        <Trash2 size={14} aria-hidden />
                        {legends.removeFromHull}
                      </button>
                    )}
                  </>
                )}
              </>
            ) : (
              <div className="cmd-dossier__empty">
                <Boxes size={30} aria-hidden />
                <p>{legends.selectABoxOrInstalled}</p>
              </div>
            )}

            <section className="cmd-instruments" aria-label={legends.shipStatistics}>
              <header>
                <Gauge size={13} aria-hidden /> {legends.hullInstruments}
              </header>
              <dl>
                <div>
                  <dt>{legends.fuelFlow}</dt>
                  <dd>
                    {ship.fuelRatePerDay > 0 ? '+' : ''}
                    {routeValue(ship.fuelRatePerDay, lang, 2)} {legends.uDay}
                  </dd>
                </div>
                <div>
                  <dt>{legends.hullFlow}</dt>
                  <dd>
                    {ship.hull.wearPerDay > 0 ? '−' : ship.hull.wearPerDay < 0 ? '+' : ''}
                    {routeValue(Math.abs(ship.hull.wearPerDay), lang, 2)} {legends.hpDay}
                  </dd>
                </div>
                <div>
                  <dt>{legends.containersTitle}</dt>
                  <dd>
                    {usedContainers}/{ship.containers}
                  </dd>
                </div>
                <div>
                  <dt>{legends.crew}</dt>
                  <dd>{ship.crewCount}</dd>
                </div>
                {hull && (
                  <div>
                    <dt>{legends.baseSpeed}</dt>
                    <dd>{routeValue(+(hull.speedPcPerDay * engine.speed).toFixed(2), lang)} {legends.pcDayInline}</dd>
                  </div>
                )}
                {hull && (
                  <div>
                    <dt>{legends.baseBurn}</dt>
                    <dd>{routeValue(+(hull.burnUPerPc * engine.burn).toFixed(4), lang)} u/pc</dd>
                  </div>
                )}
                <div>
                  <dt>Position</dt>
                  <dd>
                    {routeValue(ship.x, lang, 0)}{lang === 'fr' ? ' · ' : ', '}{routeValue(ship.y, lang, 0)}
                  </dd>
                </div>
              </dl>
              {ship.crewCount > 0 && (
                <span className="cmd-crew-line">
                  <Users size={12} aria-hidden />{' '}
                  {assessSupplies(ship.survival, ship.crewPeople).readings.map(({ key, grams }) =>
                    supplyName(lang, key) + ' ' + (grams === null ? '?' : formatMass(grams, lang))).join(' · ')}
                </span>
              )}
            </section>
          </aside>
        </div>
      </section>
    </div>,
    document.body,
  );
}
