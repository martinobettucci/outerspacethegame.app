/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/MANUAL_PLAN.md §10.107 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
import { useState } from 'react';
import { CircleDollarSign, Coins, PackageCheck, ReceiptText } from 'lucide-react';
import type { ExchangeClaim, ExchangeParcel, ExchangePort, ExchangePosition, ExchangeShip } from '@atg/shared';
import { Balance, ChoiceBar, Details, Empty, Form, Heading, Parcel, Quantity } from './controls';
import { percentSign } from '@atg/shared';
import { useLanguage } from '../i18n/session';
import { exchangeCraft, placeTitle } from '../scenes/whereabouts';
import { PortKey } from '../port/PortServices';
import { usePortText } from './portText';
import type { HelpTopic } from '../codex/help';
import { QuayWait } from '../components/QuayWait';
import {packAfter,post,useDesk,type ClaimPanel,type ReviewRow} from './desk';

import { Reserves, Withdrawal } from './Liquidity';

function collectable(claim: ExchangeClaim, amount?: number): ExchangeParcel {
  const part = claim.parcel;
  return 'itemKey' in part ? { kind: 'item', key: part.itemKey }
    : { kind: 'resource', key: part.resource, tons: amount ?? part.tons };
}

interface Destination {
  key: string;
  label: string;
  ship?: ExchangeShip;
  body?: ExchangePort;
}

function destinations({exchangeText: t}: ReturnType<typeof usePortText>, lang: 'en' | 'fr', claim: ExchangeClaim,
  ports: ExchangePort[]): Destination[] {
  const at = ports.find((p) => p.id === claim.bodyId);
  const local = at?.own ? [at] : [];
  const homes = claim.annihilated ? ports.filter((p) => p.own && p.id !== claim.bodyId) : local;
  const fleet = !claim.annihilated ? at?.ships.filter((s) => s.capacity > 0) ?? [] : [];
  const where = 'itemKey' in claim.parcel ? t.buffer : t.stock;
  return [
    ...homes.map((body) => ({ key: body.id, label: `${body.name} · ${where}`, body })),
    ...fleet.map((ship) => ({ key: ship.id, label: `${ship.name} · ${placeTitle(exchangeCraft(ship), lang)}`, ship })),
  ];
}

function ClaimForm({ claim, choices }: { claim: ExchangeClaim; choices: Destination[] }) {
  const {exchangeText: t, cargoProblem, tonnes}=usePortText();
  const { ship, review } = useDesk();
  const [address, setAddress] = useState(choices.find((c) => c.body || c.ship?.id === ship?.id)?.key ?? choices[0]!.key);
  const target = choices.find((c) => c.key === address)!;
  const max = 'tons' in claim.parcel ? claim.parcel.tons : null;
  const [amount, setAmount] = useState(String(max ?? 0));
  const tons = Number(amount);
  const part = collectable(claim, tons);
  const vessel = target.ship;
  const invalid = max !== null && (!(tons > 0) || !Number.isFinite(tons) || tons > max);
  const reason = invalid ? t.tooSmall : vessel ? cargoProblem(vessel, undefined, part) : '';
  const after = vessel ? packAfter(vessel, undefined, part) : 0;
  let fill = max ?? 0;
  if (vessel && 'resource' in claim.parcel) {
    const present = vessel.cargo[claim.parcel.resource] ?? 0;
    fill = Math.min(fill, Math.max(0, vessel.capacity - vessel.occupied + Math.ceil(present) - present));
  }
  const submit = () => {
    const rows: ReviewRow[] = [[t.deliveryAt, claim.port], [t.delivery, target.label], [t.parcel, <Parcel value={part} />]];
    if (vessel) rows.push([t.capacity, `${after} / ${vessel.capacity}`]);
    if (max !== null) rows.push([t.remaining, tonnes(max - tons)]);
    review({
      title: t.collectReview, rows, confirm: t.collect,
      done: max !== null && tons < max ? 'collectedPart' : 'collected',
      execute: () => post('collect', {
        claimId: claim.id, shipId: vessel?.id, targetBodyId: target.body?.id,
        tons: max === null ? undefined : tons,
      }),
    });
  };
  return <Form onSubmit={submit} label={t.collectReview} reason={reason}
    footnote={claim.annihilated ? t.portClosed : t.claimHelp}>
    <QuayWait at={vessel?.quayOpensAt} />
    <Details rows={[[t.deliveryAt, claim.port], [t.available, <Parcel value={collectable(claim)} />]]} />
    <label className="ex-field">
      <span>{t.chooseTarget}</span>
      <select value={address} onChange={(e) => setAddress(e.target.value)}>
        {choices.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
      </select>
    </label>
    {max !== null && <Quantity value={amount} onChange={setAmount} min={0} max={max} fill={fill}
      hint={`${t.remaining} · ${tonnes(Math.max(0, max - tons))}`} />}
    {vessel && <Balance label={t.capacity} used={after} max={vessel.capacity} />}
  </Form>;
}

function ClaimCard({ claim }: { claim: ExchangeClaim }) {
  const messages=usePortText(); const {exchangeText: t, pretty, date}=messages;
  const { board, port, open, visit } = useDesk();
  const where = destinations(messages, useLanguage(), claim, board.ports);
  return <article className="ex-card">
    <div className="ex-between">
      <span className="ex-kicker">{t.claimTypes[claim.reason] ?? pretty(claim.reason)}</span>
      <time dateTime={claim.placedAt}>{date(claim.placedAt)}</time>
    </div>
    <h3>{claim.port}</h3>
    <Parcel value={collectable(claim)} />
    {claim.annihilated && <p className="ex-hint">{where.length ? t.portClosed : t.noRefuge}</p>}
    {!claim.annihilated && !where.length && <p className="ex-hint">{t.noPickup}</p>}
    <div className="ex-actions">
      <button type="button" className="ex-action ex-primary" disabled={!where.length}
        onClick={() => open(t.collect, <ClaimForm claim={claim} choices={where} />)}>
        <PackageCheck size={16} aria-hidden />{t.collect}
      </button>
      {claim.bodyId !== port.id && !claim.annihilated && <button type="button" className="ex-action"
        onClick={() => visit(claim.bodyId)}>{t.viewPort}</button>}
    </div>
  </article>;
}

function ProviderCard({ position: p }: { position: ExchangePosition }) {
  const lang = useLanguage();
  const {exchangeText: t, number}=usePortText();
  const { open } = useDesk();
  return <article className="ex-card">
    <div className="ex-between">
      <h3>{p.port}</h3>
      <span className="ex-kicker">{t.slot} {p.slotIndex + 1}</span>
    </div>
    <Balance label={t.share} used={p.share * 100} max={100} />
    <div className="ex-between">
      <small>{t.receive}</small>
      <strong>{number(100 * p.share)}{percentSign(lang)}</strong>
    </div>
    <Reserves pair={{ ...p, rx: p.rx * p.share, ry: p.ry * p.share }} />
    <div className="ex-actions">
      <button type="button" className="ex-action" onClick={() => open(t.remove, <Withdrawal position={p} />)}>
        {t.remove}
      </button>
    </div>
  </article>;
}

export function Claims({ panel, topic }: { panel: ClaimPanel; topic: HelpTopic }) {
  const {exchangeText: t}=usePortText();
  const { board, claims, trade, sales } = useDesk();
  const parcels = board.claims;
  const holdings = board.positions;
  return <ChoiceBar<ClaimPanel> topic={topic} label={t.collectionDesk} value={panel} onChange={claims} options={[
    { id: 'collect', title: t.toCollect, icon: PackageCheck, count: parcels.length },
    { id: 'positions', title: t.positions, icon: Coins, count: holdings.length },
  ]}>
    {panel === 'collect' && <PortKey />}
    {panel === 'collect' && (!parcels.length
      ? <Empty icon={PackageCheck} title={t.noClaims} message={t.noClaimsHelp}>
          <button type="button" className="ex-action" onClick={() => sales('history')}>{t.receipts}</button>
        </Empty> : <>
          <Heading title={t.toCollect} icon={ReceiptText}>{t.claimHelp}</Heading>
          <div className="ex-tiles">{parcels.map((c) => <ClaimCard key={c.id} claim={c} />)}</div>
        </>)}
    {panel === 'positions' && (!holdings.length
      ? <Empty icon={Coins} title={t.noPositions} message={t.noPositionsHelp}>
          <button type="button" className="ex-action" onClick={() => trade('pairs')}>{t.pairs}</button>
        </Empty> : <>
          <Heading title={t.positions} icon={CircleDollarSign}>{t.shareHelp}</Heading>
          <div className="ex-tiles">{holdings.map((p) =>
            <ProviderCard key={p.marketId + '/' + p.slotIndex} position={p} />)}</div>
        </>)}
  </ChoiceBar>;
}
