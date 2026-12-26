/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { readChart, tellChart, type ChartNotice } from '../scenes/chartNotice';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { fleetLabels } from '../i18n/fleetLabels';
import { resourceName } from '../i18n/terms';
import { useState, useEffect, useRef } from 'react';
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { ALL_RESOURCE_IDS, CRUSADER } from '@atg/shared';
import { api, type ApiError, type ShipView, type PlanetDetail } from '../api';
import { Analog, Indicator } from './Hardware';
import { cargoMass, freightLimits } from './freight';
import { FirstMineNotice } from './FirstMineNotice';
import { QuayWait } from './QuayWait';
import { ResourceIcon } from './InventoryVisuals';
import { routeValue } from '../i18n/issuedNames';

export type FreightCommand = (
  resource: string,
  tons: number,
  direction: 'load' | 'unload',
) => Promise<void>;

type Stock = PlanetDetail['stock'] | null | undefined;

export function useQuay(ship: ShipView, homeBerth?: string, carrier?: ShipView) {
  const [inventory, setInventory] = useState<{ body: string; stock: Stock; world?: PlanetDetail }>();
  const [revision, revise] = useState(0);
  const dock = !carrier && homeBerth && ship.containers > 0 ? ship.dockedBodyId : null;
  useEffect(() => {
    if (!dock) return;
    let active = true;
    api
      .planet(dock)
      .then((detail) => {
        if (active) setInventory({ body: dock, stock: detail.stock, world: detail });
      })
      .catch(() => {
        if (active) setInventory({ body: dock, stock: null });
      });
    return () => {
      active = false;
    };
  }, [ship, dock, revision]);
  if (carrier?.crusader) {
    const goods = Object.entries(carrier.crusader.stock);
    const total = goods.reduce((n, [, t]) => n + t, 0);
    return {
      stock: Object.fromEntries(goods.map(([k, amount]) => [k, { amount, ratePerDay: 0 }])),
      carrierRoom: Math.max(0, CRUSADER.stockCapT - total),
      refresh: () => revise((n) => n + 1),
    };
  }
  return {
    stock: dock && inventory?.body === dock ? inventory.stock : undefined,
    world: dock && inventory?.body === dock ? inventory.world : undefined,
    refresh: () => revise((n) => n + 1),
  };
}

export function SupplyShelf({
  source: named,
  stock,
  selected,
  select,
}: {
  stock: Stock;
  source?: string;
  selected?: string;
  select: (resource: string) => void;
}) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const source = named ?? legends.suppliesAshore;
  if (!stock) return null;
  const supplies = ALL_RESOURCE_IDS.filter((key) => (stock[key]?.amount ?? 0) > 1e-9);
  if (!supplies.length) return null;
  return (
    <section className="cmd-deck-bank" aria-label={source}>
      <header>
        <span>{source}</span>
        <strong>{supplies.length} {legends.inStock}</strong>
      </header>
      <div className="quay-shelf">
        {supplies.map((key) => (
          <button
            type="button"
            className="cmd-cargo-cell"
            key={key}
            aria-pressed={key === selected}
            data-selected={key === selected}
            onClick={() => select(key)}
          >
            <ResourceIcon resource={key} size={34} />
            <span>{resourceName(lang, key)}</span>
            <strong>{cargoMass(stock[key]!.amount, lang)} T</strong>
          </button>
        ))}
      </div>
    </section>
  );
}

export function QuaySelector({ select }: { select: (resource: string) => void }) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  return (
    <label className="cmd-quay">
      {legends.dockStock}
      <select aria-label={legends.inspectDockStock} value="" onChange={(event) => select(event.target.value)}>
        <option disabled value="">
          {legends.inspectSupply}
        </option>
        {ALL_RESOURCE_IDS.map((id) => (
          <option key={id} value={id}>
            {resourceName(lang, id)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function CargoTransfer({
  ship,
  resource,
  transfer,
  port,
  carrierRoom,
  stock,
  world,
  refresh,
}: {
  stock: Stock;
  /** The world ashore. Absent when the cargo comes from a carrier. */
  world?: PlanetDetail;
  refresh: () => void;
  ship: ShipView;
  resource: string;
  transfer: FreightCommand;
  port: string;
  carrierRoom?: number;
}) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const [pending, setPending] = useState(false);
  const [draft, setDraft] = useState('1');
  const [receipt, setReceipt] = useState<ChartNotice | null>(null);
  const [failed, setFailed] = useState(false);
  const controls = useRef<HTMLDivElement>(null);
  const fader = useRef<HTMLDivElement>(null);
  const shore = stock?.[resource]?.amount ?? 0;
  const { aboard, room, load } = freightLimits(ship, resource, shore);
  const unload = Math.min(aboard, carrierRoom ?? Infinity);
  const max = Math.max(load, unload);
  const amount = Number(draft);
  const valid = Number.isFinite(amount) && amount > 0;
  const canLoad = valid && amount <= load + 1e-9 && load > 1e-9;
  const canUnload = valid && amount <= unload + 1e-9 && unload > 1e-9;
  const clean = (v: number) => Number(v.toFixed(9));
  const stop = Math.max(0.1, Math.floor(max * 10 + 1e-8) / 10);
  function adjust(value: string) {
    setReceipt(null);
    setFailed(false);
    setDraft(value);
  }
  async function send(direction: 'load' | 'unload') {
    if (pending || !(direction === 'load' ? canLoad : canUnload)) return;
    setReceipt(null);
    setFailed(false);
    setPending(true);
    try {
      await transfer(resource, amount, direction);
      setReceipt(tellChart('cargoMoved', direction, amount, resource));
    } catch (e) {
      setFailed(true);
      setReceipt(tellChart('failed', e));
    } finally {
      refresh();
      setPending(false);
      // A successful delivery can remove or disable the focused key.
      requestAnimationFrame(() => {
        if (document.activeElement === document.body || controls.current?.contains(document.activeElement))
          fader.current?.querySelector('input')?.focus({ preventScroll: true });
      });
    }
  }
  return (
    <section aria-label={legends.quaysideTransfer} aria-busy={pending} className="quay-meter">
      <div className="quay-source">
        <Indicator on={!!stock} />
        <span title={port}>{port}</span>
        <b>{stock ? cargoMass(shore, lang) + ' T' : stock === null ? legends.offline : legends.reading}</b>
      </div>
      {carrierRoom !== undefined && (
        <div className="quay-source">
          <span>{legends.carrierCapacityLeft}</span>
          <b>
            {cargoMass(carrierRoom, lang)} / {routeValue(CRUSADER.stockCapT, lang)} T
          </b>
        </div>
      )}
      <div className="quay-amount">
        <div ref={fader}>
          <Analog
            kind="horizontal"
            name={legends.freightFader}
            min={0}
            max={stop}
            step={0.1}
            value={Math.min(stop, Math.max(0, valid ? amount : 0))}
            formatted={cargoMass(Math.min(stop, valid ? amount : 0), lang) + ' T'}
            disabled={pending || max < 0.1 - 1e-9}
            onValue={(value) => adjust(String(value))}
          />
        </div>
        <label>
          <input
            aria-label={legends.transferTonnes}
            min={0}
            step="any"
            type="number"
            value={draft}
            disabled={pending}
            onChange={(e) => adjust(e.target.value)}
          />{' '}
          T
        </label>
      </div>
      <FirstMineNotice
        id="quay-first-mine"
        world={world}
        loadingShipId={ship.id}
        oreT={resource === 'ore' && canLoad ? amount : 0}
      />
      <QuayWait at={ship.quayOpensAt} />
      <div ref={controls} className="quay-keys">
        <button className="ls-button" aria-describedby="quay-first-mine" disabled={pending || !canLoad} onClick={() => void send('load')}>
          <ArrowDownToLine size={15} aria-hidden />
          {legends.load} {valid ? cargoMass(amount, lang) : '—'} T
        </button>
        {aboard > 1e-9 ? (
          <button
            className="ls-button"
            disabled={pending || !canUnload}
            onClick={() => void send('unload')}
          >
            <ArrowUpFromLine size={15} aria-hidden />
            {legends.unload} {valid ? cargoMass(amount, lang) : '—'} T
          </button>
        ) : (
          <span>{legends.noneAboard}</span>
        )}
        <button
          className="quay-limit"
          disabled={pending || load <= 1e-9}
          onClick={() => adjust(String(clean(load)))}
        >
          {legends.fit} {cargoMass(load, lang)} T
        </button>
        {aboard > 1e-9 && (
          <button
            className="quay-limit"
            disabled={pending || unload <= 0}
            onClick={() => adjust(String(clean(unload)))}
          >
            {unload < aboard ? legends.fill : legends.all} {cargoMass(unload, lang)} T
          </button>
        )}
      </div>
      <span role="status" data-alert={failed}>
        {pending
          ? legends.transferring
          : (receipt && readChart(lang, receipt)) ||
            (stock === null
              ? legends.dockBalanceUnavailable
              : !valid
                ? legends.setTheTransferQuantity
                : carrierRoom !== undefined && aboard >= amount && !canUnload
                  ? legends.noRoomOnTheCarrier
                  : canLoad || canUnload
                    ? `${legends.roomFor} ` + cargoMass(room, lang) + ` ${legends.tOf} ` + resourceName(lang, resource).toLowerCase()
                    : room <= 1e-9
                      ? legends.noSpaceForAnotherLoad
                      : !shore
                        ? legends.noStockAtThisBerth
                        : legends.quantityExceedsSupplyOrHold)}
      </span>
    </section>
  );
}
