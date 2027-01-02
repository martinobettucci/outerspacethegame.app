/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { useState } from 'react';
import { liquidityDeposit, liquidityWithdrawal, validExchangeQuantity, percentSign, type ExchangePair,
  type ExchangePosition } from '@atg/shared';
import { Details, Form, Quantity, Resource } from './controls';
import { usePortText } from './portText';
import {post,useDesk,type ReviewRow} from './desk';
import { useLanguage } from '../i18n/session';


function preview<T>(calculate: () => T) {
  try {
    return calculate();
  } catch (e) {
    if (e instanceof RangeError) return null;
    throw e;
  }
}

export function Reserves({ pair }: { pair: Pick<ExchangePosition, 'x' | 'y' | 'rx' | 'ry'> }) {
  return <div className="ex-reserves">
    <Resource id={pair.x} amount={pair.rx} size={30} />
    <Resource id={pair.y} amount={pair.ry} size={30} />
  </div>;
}

export function AddLiquidity({ marketId, pair }: {
  marketId: string; pair: Extract<ExchangePair, { mode: 'amm' }>;
}) {
  const lang = useLanguage();
  const {exchangeText: t, number, resourceName, tonnes}=usePortText();
  const { port, ship, local, board, review } = useDesk();
  const [amount, setAmount] = useState('1');
  const funds = port.own ? local.stock : ship?.cargo;
  const { x, y, rx, ry } = pair;
  const held = board.positions.find((p) => p.marketId === marketId && p.slotIndex === pair.index)?.share ?? 0;
  const deposit = preview(() => liquidityDeposit(rx, ry, 1, Number(amount)));
  const availableX = funds?.[x] ?? 0, availableY = funds?.[y] ?? 0;
  const reason = !port.own && (!ship?.docked || !ship.capacity) ? t.chooseShip
    : !deposit || !validExchangeQuantity(deposit.x) || !validExchangeQuantity(deposit.y) ? t.badPool
      : deposit.x > availableX || deposit.y > availableY ? t.lowStock : '';
  const rows: ReviewRow[] = deposit ? [
    [t.deposit, <Resource id={x} amount={deposit.x} />], [t.matching, <Resource id={y} amount={deposit.y} />],
    [t.share, `${number(100 * held)}${percentSign(lang)} → ${number(100 * (held + deposit.units) / (1 + deposit.units))}${percentSign(lang)}`],
  ] : [];
  const submit = () => {
    if (!deposit) return;
    review({
      title: t.add, rows: [[t.port, port.name], [t.from, port.own ? t.stock : ship?.name], ...rows],
      ore: port.own ? { worldId: port.id, tons: x === 'ore' ? deposit.x : y === 'ore' ? deposit.y : 0 } : undefined,
      confirm: t.deposit, note: t.shareHelp, transfer: !port.own, done: 'deposited',
      execute: () => post('liquidity', {
        bodyId: port.id, marketId, slotIndex: pair.index, action: 'add', tonsX: deposit.x,
        shipId: port.own ? undefined : ship?.id, expected: { x, y, maxY: deposit.y },
      }),
    });
  };
  return <Form onSubmit={submit} label={t.review} reason={reason}
    footnote={port.own ? t.shareHelp : t.depositFromHold}>
    <span className="ex-kicker">{port.name} · {t.reserves}</span>
    <Reserves pair={pair} />
    <Quantity label={`${t.deposit} · ${resourceName(x)} (T)`} value={amount} onChange={setAmount}
      fill={Math.min(availableX, availableY * rx / ry)}
      hint={`${t.available} · ${tonnes(availableX)} ${resourceName(x)} · ${tonnes(availableY)} ${resourceName(y)}`} />
    {deposit && <Details rows={rows} />}
  </Form>;
}

export function Withdrawal({ position }: { position: ExchangePosition }) {
  const lang = useLanguage();
  const {exchangeText: t, number}=usePortText();
  const { board, review, claims } = useDesk();
  const { bodyId, marketId, slotIndex, x, y, rx, ry, share } = position;
  const owner = board.ports.find((p) => p.id === bodyId)?.own;
  const [pct, setPct] = useState('100');
  const output = preview(() => liquidityWithdrawal(rx, ry, 1, share, Number(pct)));
  const reason = !(Number(pct) > 0 && Number(pct) <= 100) ? t.enterPct : !output ? t.badPool : '';
  const rows: ReviewRow[] = output ? [
    [t.receive, <Resource id={x} amount={output.x} />], [t.receive, <Resource id={y} amount={output.y} />],
    [t.delivery, owner ? t.stock : t.collectAtPort],
  ] : [];
  const submit = () => {
    if (!output) return;
    review({
      title: t.remove,
      rows: [[t.port, position.port], [t.slot, slotIndex + 1], [t.portion, `${number(Number(pct))}${percentSign(lang)}`], ...rows],
      confirm: t.remove, note: output.closes ? t.poolCloses : t.shareHelp,
      dangerous: output.closes, done: 'withdrawnShare', after: owner ? undefined : () => claims('collect'),
      execute: () => post('liquidity', {
        bodyId, marketId, slotIndex, action: 'remove', pct: Number(pct),
        expected: { x, y, minX: output.x, minY: output.y },
      }),
    });
  };
  return <Form onSubmit={submit} label={t.review} reason={reason}
    footnote={output?.closes ? t.poolCloses : t.shareHelp}>
    <span className="ex-kicker">{position.port} · {t.reserves}</span>
    <Reserves pair={position} />
    <Quantity label={t.portion} value={pct} onChange={setPct} max={100} fill={100}
      hint={`${t.share} · ${number(100 * share)}${percentSign(lang)}`} />
    {output && <Details rows={rows} />}
  </Form>;
}
