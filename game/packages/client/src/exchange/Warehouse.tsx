/** @spec docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { useState, type ReactNode } from 'react';
import { ArrowRightLeft, Boxes, Eye, EyeOff, Search, Warehouse } from 'lucide-react';
import { ALL_RESOURCE_IDS, FREE_GROUND_BUFFER, characterTerm, type ExchangeAsset, type ResourceId } from '@atg/shared';
import { api } from '../api';
import { useAppState } from '../state';
import { Empty, Form, Heading, LotArt, LotLabel, LotPreview, Resource, lotName } from './controls';
import { usePortText } from './portText';
import {post,useDesk,type Selected} from './desk';

import { ProposalForm } from './Proposals';

type Store = Selected['warehouses'][number];

function MoveObject({ lot }: { lot: ExchangeAsset }) {
  const messages=usePortText(); const {exchangeText: t}=messages;
  const { port, local, review } = useDesk();
  const current = local.warehouses.find((w) => w.id === lot.warehouseId);
  const stores = local.warehouses.filter((w) => w.id !== lot.warehouseId);
  const buffer = lot.warehouseId && FREE_GROUND_BUFFER[lot.size ?? 'items'] > 0;
  const [where, setWhere] = useState(stores.find((w) => w.public)?.id ?? stores[0]?.id ?? '');
  const target = stores.find((w) => w.id === where);
  const text = (store?: Store) => store ? `${store.name} · ${store.public ? t.public : t.private}` : t.buffer;
  return <Form onSubmit={() => review({
    title: t.moveAsset, rows: [[t.port, port.name], [t.asset, lotName(messages, lot)], [t.from, text(current)], [t.to, text(target)]],
    note: target?.public ? t.reveal : t.privateNote,
    confirm: t.moveAsset, done: 'displayed',
    execute: () => post('display', { bodyId: port.id, assetId: lot.id, kind: lot.kind, warehouseId: where || null }),
  })} reason={!where && !buffer ? t.chooseStore : ''} label={t.review}>
    <LotPreview lot={lot} />
    <p>{t.from} · {text(current)}</p>
    <label className="ex-field">
      <span>{t.destination}</span>
      <select value={where} onChange={(e) => setWhere(e.target.value)}>
        {stores.map((w) => <option value={w.id} key={w.id}>{text(w)}</option>)}
        {buffer && <option value="">{t.buffer}</option>}
      </select>
    </label>
  </Form>;
}

function StoreVisibility({ store }: { store: Store }) {
  const {exchangeText: t}=usePortText();
  const { port, local, review } = useDesk();
  const count = local.assets.filter((a) => a.warehouseId === store.id).length;
  const label = store.public ? t.closeWarehouse : t.openWarehouse;
  const Glyph = store.public ? Eye : EyeOff;
  return <div className="ex-row">
    <Glyph aria-hidden size={19} />
    <div className="ex-lot-title">
      <strong>{store.name}</strong><small>{store.public ? t.public : t.private} · {t.objects} {count}</small>
    </div>
    <button className="ex-action" type="button" onClick={() => review({
      title: label, rows: [[t.port, port.name], [t.namedWarehouse, store.name], [t.objects, count]],
      confirm: label, note: store.public ? t.cloak : t.reveal,
      execute: () => api.setBuildingSettings(port.id, store.id, { visibility: store.public ? 'private' : 'public' }),
      done: 'displayed',
    })}>{label}</button>
  </div>;
}

/** Filter the known set only. No private goods are returned to a visitor. */
export function AssetShelf({ assets, controls, info }: {
  assets: ExchangeAsset[]; controls: (lot: ExchangeAsset) => ReactNode; info: (lot: ExchangeAsset) => ReactNode;
}) {
  const messages=usePortText(); const {pretty, exchangeText: t, lang}=messages;
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('');
  const kinds = [...new Set(assets.map((a) => a.kind))];
  const query = search.trim().toLowerCase();
  const shown = assets.filter((a) => (!kind || kind === a.kind) &&
    [lotName(messages, a), pretty(a.key), ...(a.npc ? [a.npc.rarity, a.npc.people].flatMap((k) => [k, characterTerm(lang, a.npc!.gender, k)]) : []), t.assetTypes[a.kind]]
      .some((value) => value?.toLowerCase().includes(query)));
  return <div className="ex-shelf">
    {(assets.length > 3 || !!kind || !!search) && <div className="ex-filters">
      <label className="ex-select">
        <Search size={17} aria-hidden />
        <input type="search" aria-label={t.search} placeholder={t.search} autoComplete="off"
          value={search} onChange={(e) => setSearch(e.target.value)} />
      </label>
      <select value={kind} aria-label={t.category} onChange={(e) => setKind(e.target.value)}>
        <option value="">{t.showAll}</option>
        {kinds.map((k) => <option value={k} key={k}>{t.assetTypes[k]}</option>)}
      </select>
    </div>}
    {!shown.length && <p role="status">{t.noLots}</p>}
    {shown.map((lot) => <article className="ex-row" key={lot.id}>
      <LotArt lot={lot} />
      <div className="ex-info"><LotLabel lot={lot} />{info(lot)}</div>
      <div className="ex-actions">{controls(lot)}</div>
    </article>)}
  </div>;
}

function Stock({ resources, canPropose }: { resources: ResourceId[]; canPropose: boolean }) {
  const {exchangeText: t}=usePortText();
  const { local, port, open } = useDesk();
  return <div className="ex-card">
    <h3>{t.stock}</h3>
    {!resources.length && <p>{t.noCargo}</p>}
    <div className="ex-stock">
      {resources.map((id) => !port.own && canPropose ? <button type="button" key={id}
        title={t.propose} onClick={() => open(t.propose, <ProposalForm resource={id} />)}>
        <Resource id={id} amount={local.stock[id]} size={30} />
      </button> : <Resource key={id} id={id} amount={local.stock[id]} size={30} />)}
    </div>
  </div>;
}

export function WarehousePanel() {
  const messages=usePortText(); const {exchangeText: t}=messages;
  const { local, port, ship, open, trade, sales } = useDesk();
  const { setView } = useAppState();
  const stored = local.assets.filter((a) => a.kind === 'item' || a.kind === 'ship' || a.kind === 'unit');
  const resources = ALL_RESOURCE_IDS.filter((r) => (local.stock[r] ?? 0) > 0);
  const canPropose = local.canTrade && !!ship?.docked && !!ship.capacity;
  const noWarehouse = !local.warehouses.length || !local.canBrowse;
  if (noWarehouse && (!port.own || !stored.length)) return <Empty icon={Warehouse} art="building-warehouse-1"
    title={port.own ? t.noWarehouse : t.noDisplay}
    message={port.own ? t.noWarehouseHelp : !local.canTrade ? t.orbitHelp : t.noDisplayHelp}>
    {port.own ? <button type="button" className="ex-action ex-primary"
      onClick={() => setView({ kind: 'planet', planetId: port.id })}>{t.colony}</button>
      : <button type="button" className="ex-action" onClick={() => trade('pairs')}>{t.pairs}</button>}
  </Empty>;
  const inspect = (lot: ExchangeAsset) => open(lotName(messages, lot), <LotPreview lot={lot} />);
  return <>
    <Heading icon={Warehouse} title={port.own ? t.stores : t.warehouse} side={port.own
      ? <button type="button" className="ex-action" onClick={() => sales('sell')}>{t.newListing}</button>
      : !!resources.length && <button type="button" className="ex-action ex-primary" disabled={!canPropose}
          onClick={() => open(t.propose, <ProposalForm />)}>{t.propose}</button>}>
      {port.own ? local.publicWarehouse ? t.publicNote : t.privateNote
        : canPropose ? t.expiresHelp : t.chooseShip}
    </Heading>
    {port.own && noWarehouse && <Empty icon={Warehouse} art="building-warehouse-1"
      title={t.noWarehouse} message={t.noWarehouseHelp}>
      <button type="button" className="ex-action" onClick={() => setView({ kind: 'planet', planetId: port.id })}>
        {t.colony}
      </button>
    </Empty>}
    {port.own && !noWarehouse && <div className="ex-shelf">
      {local.warehouses.map((w) => <StoreVisibility key={w.id} store={w} />)}
    </div>}
    {stored.length ? <AssetShelf assets={stored} info={(lot) => {
      const room = local.warehouses.find((w) => w.id === lot.warehouseId);
      return <small>{room ? `${room.name} · ${room.public ? t.public : t.private}` : t.buffer}</small>;
    }} controls={(lot) => <>
      <button type="button" className="ex-action" onClick={() => inspect(lot)}>{t.inspect}</button>
      {port.own ? !noWarehouse && <button type="button" className="ex-action"
        onClick={() => open(t.moveAsset, <MoveObject lot={lot} />)}>
        <ArrowRightLeft size={16} aria-hidden />{t.moveAsset}
      </button> : <button type="button" className="ex-action ex-primary" disabled={!canPropose}
        onClick={() => open(t.propose, <ProposalForm item={lot} />)}>{t.propose}</button>}
    </>} /> : port.own ? <Empty icon={Boxes} title={t.noObjects} message={t.noObjectsHelp} />
      : <p>{t.noObjectsPublic}</p>}
    <Stock resources={resources} canPropose={canPropose} />
  </>;
}
