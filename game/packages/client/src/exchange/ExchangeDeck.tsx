/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/DESIGN_SYSTEM_APP.md §14.108 | docs/BACKLOG.md#O3-3 */
/** @spec docs/BACKLOG.md#O1-54 | docs/DAT.md §14.68 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §9 | docs/DESIGN_GUIDE.md §18 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { gameNow, useClockSetting } from '../hooks/devClock';
import {
  useCallback, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import { BadgeCheck, CircleAlert, RadioTower, X } from 'lucide-react';
import type { ExchangeBoard } from '@atg/shared';
import { call } from '../api';
import { ReadingOrder } from '../hooks/readingOrder';
import { useAppState } from '../state';
import { Empty } from './controls';
import { DeskContext, type ClaimPanel, type Decision, type Desk, type MarketPage, type PortLine,
  type SalePanel, type TradePanel } from './desk';
import { localSites, usePortText } from './portText';

import { ExchangeDialog, type Overlay } from './ExchangeDialog';
import { Port } from './Port';
import { Trading } from './Trading';
import { Auctions } from './Auctions';
import { Claims } from './Claims';
import { useStationTopic, type HelpTopic } from '../codex/help';
import './exchange.css';

/** The Codex part for each inner tab. Every tab has one. */
export const PANEL_TOPICS = {
  trading: { pairs: 'pairs', warehouse: 'warehouse', proposals: 'proposals', hospitality: 'hospitality', rates: 'fuelRates' },
  auctions: { live: 'sales', sell: 'sales', history: 'sales' },
  claims: { collect: 'collect', positions: 'positions' },
} as const satisfies {
  trading: Record<TradePanel, HelpTopic>;
  auctions: Record<SalePanel, HelpTopic>;
  claims: Record<ClaimPanel, HelpTopic>;
};

interface Props {
  page: MarketPage;
  onPage: (page: MarketPage) => void;
  /** The port and the sales panel a stock led here for. */
  initialPort?: string;
  initialSale?: SalePanel;
}

/** Each operation uses an immutable quote while its dialog is open.
 * A late poll or a previous port response can never replace the active selection. */
export function ExchangeDeck({ page, onPage, initialPort, initialSale }: Props) {
  const {exchangeText: t}=usePortText();
  const { me, setView, refreshMe } = useAppState();
  const [receipt, setBoard] = useState<ExchangeBoard>();
  const board = useMemo(() => localSites(receipt, t), [receipt, t]);
  const [portId, setPortId] = useState<string | undefined>(initialPort);
  const [shipId, setShipId] = useState<string>();
  const [tradePanel, setTradePanel] = useState<TradePanel>('pairs');
  const [salePanel, setSalePanel] = useState<SalePanel>(initialSale ?? 'live');
  const [claimPanel, setClaimPanel] = useState<ClaimPanel>('collect');
  const topic = page === 'trading' ? PANEL_TOPICS.trading[tradePanel]
    : page === 'auctions' ? PANEL_TOPICS.auctions[salePanel] : PANEL_TOPICS.claims[claimPanel];
  useStationTopic(topic);
  const [displaySlot, setSlot] = useState<Desk['displaySlot']>();
  const [overlay, setOverlay] = useState<Overlay>();
  const [status, setStatus] = useState<{ line: PortLine; standing?: (board: ExchangeBoard) => boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [stamp, setNow] = useState(() => Date.now());
  const nowMs = useClockSetting() ? gameNow() : stamp;
  const clockOffset = useRef(0);
  const [order] = useState(() => new ReadingOrder());
  const root = useRef<HTMLDivElement>(null);
  const modal = useRef(false);

  const refresh = useCallback(async (silent = false) => {
    if (modal.current) return;
    if (!silent) {
      order.supersede();
      setRefreshing(true);
    }
    const read = order.begin();
    try {
      const address = portId ? `/exchange?bodyId=${encodeURIComponent(portId)}` : '/exchange';
      const next = await call<ExchangeBoard>('GET', address);
      if (modal.current || !order.settle(read)) return;
      if (portId && !next.selected) {
        setShipId(undefined);
        setPortId(undefined);
        return;
      }
      clockOffset.current = Date.parse(next.serverTime) - Date.now();
      setNow(Date.parse(next.serverTime));
      setFailed(false);
      setBoard(next);
      // Only a board read after the order gets here: the earlier ones are superseded.
      setStatus((held) => held?.standing && !held.standing(next) ? null : held);
    } catch {
      if (order.settle(read)) setFailed(true);
    } finally {
      if (!silent && !order.isDropped(read)) setRefreshing(false);
    }
  }, [portId, order]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (!document.hidden && !modal.current) void refresh(true);
    }, 15_000);
    const focus = () => { if (!document.hidden && !modal.current) void refresh(true); };
    document.addEventListener('visibilitychange', focus);
    return () => { order.supersede(); window.clearInterval(timer); document.removeEventListener('visibilitychange', focus); };
  }, [refresh, order]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now() + clockOffset.current), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const visit = (id: string) => {
    if (board?.selected?.bodyId === id) return;
    order.supersede();
    setBoard(undefined);
    setPortId(id);
    setSlot(undefined);
    setShipId(undefined);
    setFailed(false);
    setStatus(null);
  };
  const top = () => root.current?.closest('.market-screen')?.scrollTo({ top: 0 });
  const trade: Desk['trade'] = (panel) => { setTradePanel(panel); onPage('trading'); top(); };
  const sales: Desk['sales'] = (panel, slot) => { setSlot(slot); setSalePanel(panel); onPage('auctions'); top(); };
  const claims: Desk['claims'] = (panel) => { setClaimPanel(panel); onPage('claims'); top(); };
  const open = (title: string, body: ReactNode) => {
    modal.current = true;
    setOverlay({ title, body });
    setStatus(null);
  };
  const review = (decision: Decision) => {
    modal.current = true;
    setOverlay((prior) => ({ ...(prior ?? { title: decision.title }), decision }));
    setStatus(null);
  };
  const close = () => { setOverlay(undefined); modal.current = false; };
  const complete = (decision: Decision, answer: unknown) => {
    close();
    const { done, standing } = decision;
    setStatus(done ? { line: done, standing: standing && ((next) => standing(next, answer)) } : null);
    void refresh();
    decision.after?.();
    if (decision.worldName || decision.transfer) void refreshMe();
    top();
  };

  if (!board) return <div className="ex-deck ex-stack" ref={root}>
    {failed ? <Empty icon={RadioTower} title={t.error} message={t.portHelp}>
      <button className="ex-action" type="button" onClick={() => void refresh()}>{t.retry}</button>
    </Empty> : <p role="status" className="ex-loading">{t.loading}</p>}
  </div>;
  const local = board.selected;
  const port = board.ports.find((p) => p.id === local?.bodyId);
  if (!local || !port) return <div className="ex-deck ex-stack" ref={root}>
    <Empty title={t.noPort} message={t.noPortHelp} icon={RadioTower}>
      <button type="button" className="ex-action" onClick={() => setView({ kind: 'galaxy', fleet: true })}>
        {t.fleet}
      </button>
    </Empty>
  </div>;
  const ship = port.ships.find((s) => s.id === shipId) ??
    port.ships.find((s) => s.docked && s.capacity > 0) ??
    port.ships.find((s) => s.capacity > 0) ?? port.ships[0];

  return <DeskContext.Provider value={{
    account: me?.player.id ?? '', board, local, port, ship, nowMs, open, review, visit, trade, sales, claims, displaySlot,
  }}>
    <div className="ex-deck" ref={root}>
      {(failed || status) && <div className={failed ? 'ex-status ex-error' : 'ex-status'} role={failed ? 'alert' : 'status'}>
        {failed ? <CircleAlert aria-hidden size={19} /> : <BadgeCheck aria-hidden size={19} />}
        <span>{failed ? t.stalled : status && t[status.line]}</span>
        {failed && <button type="button" className="ex-action" onClick={() => void refresh()}>{t.retry}</button>}
        {!failed && <button type="button" className="ex-icon" aria-label={t.close} onClick={() => setStatus(null)}>
          <X size={17} aria-hidden />
        </button>}
      </div>}
      <div className="ex-grid">
        <Port chooseShip={setShipId} refresh={() => void refresh()} refreshing={refreshing} />
        {page === 'trading' && <Trading panel={tradePanel} topic={topic} />}
        {page === 'auctions' && <Auctions panel={salePanel} topic={topic} />}
        {page === 'claims' && <Claims panel={claimPanel} topic={topic} />}
      </div>
      {overlay && <ExchangeDialog overlay={overlay} close={close} complete={complete}
        back={() => setOverlay({ ...overlay, decision: undefined })} />}
    </div>
  </DeskContext.Provider>;
}
