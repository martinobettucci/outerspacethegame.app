/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { ArrowLeftRight, Fuel, MailQuestion, Warehouse } from 'lucide-react';
import { ChoiceBar } from './controls';
import { useDesk, type TradePanel } from './desk';
import { usePortText } from './portText';
import type { HelpTopic } from '../codex/help';

import { Hospitality } from './Hospitality';
import { Pairs } from './Pairs';
import { Proposals } from './Proposals';
import { WarehousePanel } from './Warehouse';

export function Trading({ panel, topic }: { panel: TradePanel; topic: HelpTopic }) {
  const {exchangeText: t}=usePortText();
  const { trade, board, nowMs } = useDesk();
  const waiting = board.proposals.filter((p) => p.status === 'open' && p.visitor === p.counter &&
    Date.parse(p.expiresAt) > nowMs).length;
  return <ChoiceBar<TradePanel> topic={topic} label={t.tradingDesk} value={panel} onChange={trade} options={[
    { id: 'pairs', title: t.pairs, icon: ArrowLeftRight },
    { id: 'warehouse', title: t.warehouse, icon: Warehouse },
    { id: 'proposals', title: t.proposals, icon: MailQuestion, count: waiting },
    { id: 'hospitality', title: t.hospitality, icon: Fuel },
  ]}>
    {panel === 'pairs' && <Pairs />}
    {panel === 'warehouse' && <WarehousePanel />}
    {panel === 'proposals' && <Proposals />}
    {panel === 'hospitality' && <Hospitality />}
  </ChoiceBar>;
}
