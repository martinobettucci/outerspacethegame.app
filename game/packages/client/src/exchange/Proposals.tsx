/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/DESIGN_SYSTEM_APP.md §14.108 | docs/BACKLOG.md#O3-3 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { localHull } from '../i18n/issuedNames';
import { useState } from 'react';
import { MailCheck, MailQuestion } from 'lucide-react';
import { ALL_RESOURCE_IDS, GEAR, validExchangeQuantity, type ExchangeAsset, type ExchangeParcel,
  type ExchangeProposal, type ResourceId } from '@atg/shared';
import { ItemIcon, ResourceIcon } from '../components/InventoryVisuals';
import { Balance, Countdown, Empty, Flow, Form, Heading, LotPreview, Parcel, Quantity, ResourceSelect } from './controls';
import { usePortText } from './portText';
import {packAfter,payload,post,useDesk,type ReviewRow, awaitingReply } from './desk';


function tag(value: ExchangeParcel) {
  return value.kind === 'resource' ? value.key : 'item/' + value.key;
}

function identical(a: ExchangeParcel, b: ExchangeParcel) {
  if (a.kind !== b.kind || a.key !== b.key) return false;
  return a.kind !== 'resource' || (b.kind === 'resource' && a.tons === b.tons);
}

function parcels(p: Pick<ExchangeProposal, 'give' | 'get' | 'visitor'>) {
  return p.visitor ? { pay: p.give, receive: p.get } : { pay: p.get, receive: p.give };
}

/** Ore the owner of the port hands over from local stock if the deal closes. */
function oreHandedOver(worldId: string, get: ExchangeParcel) {
  return get.kind === 'resource' && get.key === 'ore' ? { worldId, tons: get.tons } : undefined;
}

function settlementNote({exchangeText: t}: ReturnType<typeof usePortText>, get: ExchangeParcel, visitor: boolean) {
  return get.kind === 'ship' ? visitor ? t.foreignCrew : t.releaseCrew
    : get.kind === 'unit' && visitor ? t.unitPickup : t.termsWarning;
}

type Props = { item?: ExchangeAsset; resource?: ResourceId; counter?: ExchangeProposal };

/** A counter can name a different tender. Only the visitor sees the contents of the hold. */
export function ProposalForm({ item, resource, counter }: Props) {
  const messages=usePortText(); const {exchangeText: t, cargoProblem, date, resourceName, tonnes, pretty}=messages;
  const { port, ship, local, review, trade, board } = useDesk();
  const posted = counter?.get;
  const stockKeys = ALL_RESOURCE_IDS.filter((r) => (local.stock[r] ?? 0) > 0);
  const [requested, setRequested] = useState<ResourceId>(resource ?? stockKeys[0] ?? 'ore');
  const [requestT, setRequestT] = useState(String(posted?.kind === 'resource' ? posted.tons : 1));
  const get: ExchangeParcel = posted && posted.kind !== 'resource' ? posted
    : item && (item.kind === 'item' || item.kind === 'ship' || item.kind === 'unit')
      ? { kind: item.kind, key: item.key, id: item.id, name: item.name }
      : { kind: 'resource', key: posted?.key ?? requested, tons: Number(requestT) };
  const tender = counter ? ALL_RESOURCE_IDS : ALL_RESOURCE_IDS.filter((r) => (ship?.cargo[r] ?? 0) > 0);
  const gear = counter ? Object.keys(GEAR).sort() : [...new Set(ship?.items)];
  const [selection, setSelection] = useState(() => counter ? tag(counter.give) :
    tender.find((k) => get.kind !== 'resource' || k !== get.key)
      ?? gear.map((k) => 'item/' + k).find((k) => k !== tag(get)) ?? tender[0] ?? (gear.length ? 'item/' + gear[0] : ''));
  const [offerT, setOfferT] = useState(String(counter?.give.kind === 'resource' ? counter.give.tons : 1));
  const give: ExchangeParcel = selection.startsWith('item/') ? { kind: 'item', key: selection.slice(5) }
    : { kind: 'resource', key: selection, tons: Number(offerT) };
  const { pay, receive } = parcels({ get, give, visitor: !counter });
  const available = get.kind === 'resource' ? local.stock[get.key as ResourceId] ?? 0 : 0;
  const duplicates = !counter && board.proposals.some((p) => p.status === 'open' && p.visitor && p.bodyId === port.id &&
    p.get.kind === get.kind && (get.kind === 'resource' ? p.get.key === get.key :
      p.get.kind !== 'resource' && get.id === p.get.id));
  const reason = !counter && (!ship?.docked || !ship.capacity) ? t.chooseShip
    : !selection ? t.loadBefore
      : give.kind === get.kind && give.key === get.key ? t.chooseGoods
        : duplicates ? t.duplicate
          : [give, get].some((p) => p.kind === 'resource' && !validExchangeQuantity(p.tons)) ? t.tooSmall
            : !counter && get.kind === 'resource' && get.tons > available ? t.noStock
              : counter ? identical(give, counter.give) && identical(get, counter.get) ? t.changeOffer : ''
                : cargoProblem(ship, give, get);
  const title = counter ? t.newTerms : t.propose;
  const delay = counter ? t.counterHelp : t.expiresHelp;
  const submit = () => {
    const rows: ReviewRow[] = [[t.port, counter?.port ?? port.name], [t.vessel, counter?.ship ?? ship?.name],
      [t.pay, <Parcel value={pay} />], [t.receive, <Parcel value={receive} />]];
    if (counter) rows.push([t.expires, date(counter.expiresAt)]);
    else if (ship) rows.push([t.capacity, `${packAfter(ship, give, get)} / ${ship.capacity}`]);
    review({
      title, rows, confirm: counter ? t.sendCounter : t.send,
      ore: counter && !counter.visitor ? oreHandedOver(counter.bodyId, get) : undefined,
      note: <>{delay} {settlementNote(messages, get, !counter)} {t.proposalProtection}</>,
      done: counter ? 'answered' : 'proposed', after: () => trade('proposals'),
      standing: (board, answer) => counter ? awaitingReply(board, counter.id, counter.revision + 1)
        : awaitingReply(board, (answer as { id: string }).id, 0),
      execute: () => counter ? post('answer', {
        id: counter.id, revision: counter.revision, action: 'counter', give,
        getTons: get.kind === 'resource' ? get.tons : undefined,
      }) : post('offer', { bodyId: port.id, shipId: ship?.id, get: payload(get), give }),
    });
  };
  return <Form onSubmit={submit} label={t.review} reason={reason} footnote={delay}>
    {item && <LotPreview lot={item} />}
    {counter && <div className="ex-between">
      <strong>{counter.partner} · {counter.port}</strong>
      <Countdown human until={counter.expiresAt} label={t.expires} />
    </div>}
    {get.kind === 'resource' && <div className="ex-fields">
      {counter ? <strong>{resourceName(get.key)}</strong>
        : <ResourceSelect label={t.ask} value={requested} onChange={setRequested} choices={stockKeys} stock={local.stock} />}
      <Quantity label={`${counter ? t.pay : t.receive} · ${resourceName(get.key)} (T)`}
        value={requestT} onChange={setRequestT} fill={counter ? undefined : available} />
    </div>}
    {!!selection && <div className="ex-fields">
      <label className="ex-field">
        <span>{counter ? t.receive : t.tender}</span>
        <span className="ex-select">
          <span aria-hidden>{give.kind === 'item' ? <ItemIcon itemKey={give.key} size={29} />
            : <ResourceIcon resource={give.key} size={29} />}</span>
          <select value={selection} onChange={(e) => setSelection(e.target.value)}>
            {!!tender.length && <optgroup label={t.resource}>
              {tender.map((r) => <option key={r} value={r}>
                {resourceName(r)}{!counter && ` · ${tonnes(ship?.cargo[r] ?? 0)}`}
              </option>)}
            </optgroup>}
            {!!gear.length && <optgroup label={t.gear}>
              {gear.map((key) => <option key={key} value={'item/' + key}>{pretty(key)}</option>)}
            </optgroup>}
          </select>
        </span>
      </label>
      {give.kind === 'resource' && <Quantity label={`${counter ? t.receive : t.pay} · ${resourceName(give.key)} (T)`}
        value={offerT} onChange={setOfferT} fill={counter ? undefined : ship?.cargo[give.key as ResourceId] ?? 0} />}
    </div>}
    {!!selection && <Flow from={<Parcel value={pay} />} to={<Parcel value={receive} />} />}
    {!counter && ship && !!selection && <Balance label={t.capacity} used={packAfter(ship, give, get)} max={ship.capacity} />}
  </Form>;
}

function ProposalCard({ proposal: p }: { proposal: ExchangeProposal }) {
  const messages=usePortText(); const {exchangeText: t, cargoProblem, date}=messages;
  const { nowMs, board, review, open } = useDesk();
  const { pay, receive } = parcels(p);
  const active = p.status === 'open' && Date.parse(p.expiresAt) > nowMs;
  const mine = p.visitor === p.counter;
  const vessel = localHull({ name: p.ship, issuedName: p.issuedName }, messages.lang).name;
  const state = active ? mine ? t.answer : t.wait : t.states[p.status === 'open' ? 'expired' : p.status];
  const craft = board.ports.find((w) => w.id === p.bodyId)?.ships.find((s) => s.id === p.shipId);
  const block = !p.visitor || !mine ? '' : !craft?.docked ? t.notHere : cargoProblem(craft, pay, receive);
  const decide = (action: 'accept' | 'cancel' | 'decline') => {
    const label = action === 'accept' ? t.accept : action === 'cancel' ? t.recall : t.decline;
    const rows: ReviewRow[] = [
      [t.port, p.port], [t.partner, p.partner], [t.vessel, vessel], [t.pay, <Parcel value={pay} />],
      [t.receive, <Parcel value={receive} />], [t.expires, date(p.expiresAt)],
    ];
    if (action === 'accept' && p.visitor && craft) rows.push(
      [t.capacity, `${packAfter(craft, pay, receive)} / ${craft.capacity}`]);
    review({
      ore: action === 'accept' && !p.visitor ? oreHandedOver(p.bodyId, p.get) : undefined,
      title: label, rows, confirm: label, transfer: action === 'accept', dangerous: action !== 'accept',
      note: action === 'accept' ? settlementNote(messages, p.get, p.visitor) : t.noTransfer,
      done: action === 'accept' ? 'proposalDone' : 'answered',
      execute: () => post('answer', { id: p.id, revision: p.revision, action }),
    });
  };
  return <article className="ex-card">
    <div className="ex-between">
      <h3>{p.partner} · {p.port}</h3>
      <span className="ex-chip" data-highlight={active && mine || undefined}>{state}</span>
    </div>
    <div className="ex-between">
      <small>{p.visitor ? t.outgoing : t.incoming} · {vessel}{p.counter && ` · ${t.newTerms}`}</small>
      {active && <Countdown human until={p.expiresAt} label={t.expires} />}
    </div>
    <Flow from={<Parcel value={pay} />} to={<Parcel value={receive} />} />
    {active && block && <p className="ex-hint">{block}</p>}
    {active && <div className="ex-actions">
      {mine ? <>
        <button type="button" className="ex-action ex-primary" disabled={!!block}
          onClick={() => decide('accept')}>{t.accept}</button>
        {!p.counter && <button type="button" className="ex-action"
          onClick={() => open(t.counter, <ProposalForm counter={p} />)}>{t.counter}</button>}
        <button type="button" className="ex-action ex-critical" onClick={() => decide('decline')}>{t.decline}</button>
      </> : <button type="button" className="ex-action ex-critical" onClick={() => decide('cancel')}>{t.recall}</button>}
    </div>}
  </article>;
}

export function Proposals() {
  const {exchangeText: t}=usePortText();
  const { board, nowMs, trade } = useDesk();
  const current = board.proposals.filter((p) => p.status === 'open' && Date.parse(p.expiresAt) > nowMs);
  const recent = board.proposals.filter((p) => !current.includes(p));
  return <>
    {current.length ? <>
      <Heading title={t.proposals} icon={MailQuestion}>{t.expiresHelp}</Heading>
      <div className="ex-tiles">{current.map((p) => <ProposalCard key={p.id} proposal={p} />)}</div>
    </> : <Empty title={t.noOffers} message={t.noOffersHelp} icon={MailQuestion}>
      <button type="button" className="ex-action" onClick={() => trade('warehouse')}>{t.warehouse}</button>
    </Empty>}
    {!!recent.length && <>
      <Heading title={t.previous} icon={MailCheck} />
      <div className="ex-tiles">{recent.map((p) => <ProposalCard key={p.id} proposal={p} />)}</div>
    </>}
  </>;
}
