/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §4/§6/§15 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
/** @spec docs/BACKLOG.md §P4 “Ping/ping-back” | docs/GAME_BOOK.md §4/§5 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { bridgeLabels } from '../i18n/bridgeLabels';
import { useRef, useState, type KeyboardEvent } from 'react';
import { Antenna, Flag, KeyRound, Map as MapIcon, MessagesSquare, RefreshCw } from 'lucide-react';
import { HAIL_WINDOW_REAL_HOURS, type CommunicationTab, type SignalDesk } from '@atg/shared';
import { useAppState } from '../state.tsx';
import { Council, requestUpdate, useFeed, useOrders, type Selection } from '../diplomacy/orders.js';
import { DecisionDialog, Delayed, Notice, Waiting } from '../diplomacy/Pieces.js';
import { Access } from '../diplomacy/Access.js';
import { Charters } from '../diplomacy/Charters.js';
import { Charts } from '../diplomacy/Charts.js';
import { Signals } from '../diplomacy/Signals.js';
import { Tables } from '../diplomacy/Tables.js';
import '../styles/operations.css';
import '../diplomacy/entries.css';
import '../diplomacy/diplomacy.css';

const tabs = [
  { id: 'signals', title: 'tabSignal', Icon: Antenna },
  { id: 'tables', title: 'tabTable', Icon: MessagesSquare },
  { id: 'charters', title: 'tabCharter', Icon: Flag },
  { id: 'charts', title: 'tabChart', Icon: MapIcon },
  { id: 'access', title: 'tabAccess', Icon: KeyRound },
] as const;

interface Props {
  initialTab?: CommunicationTab;
  bodyId?: string;
}

export function CommsScreen({ initialTab, bodyId }: Props) {
  const legends = bridgeLabels[usePanelLanguage()];
  const { view, setView } = useAppState();
  const active = initialTab ?? (view.kind === 'comms' ? view.tab : undefined) ?? 'signals';
  const [selection, select] = useState<Selection>({});
  const [drafts] = useState(() => new Map<string, string>());
  const bar = useRef<HTMLDivElement>(null);
  const desk = useFeed<SignalDesk>('/comms', 4_000);
  const { data } = desk;
  const { issue, run, busy, decision, notice, clearNotice } = useOrders();

  function navigate(tab: CommunicationTab, next: Selection = {}) {
    select(next);
    setView({ kind: 'comms', tab, bodyId: next.bodyId ?? bodyId });
    if (tab !== active) {
      clearNotice();
      bar.current?.querySelector<HTMLButtonElement>(`#dip-tab-${tab}`)?.focus();
    }
  }

  function switchTab(e: KeyboardEvent, index: number) {
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 :
      e.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length :
      e.key === 'ArrowRight' ? (index + 1) % tabs.length : null;
    if (next === null) return;
    e.preventDefault();
    navigate(tabs[next]!.id);
  }

  return (
    <div className="operations-page dip-screen">
      <header className="dip-top">
        <div className="dip-tabs" role="tablist" aria-label={legends.communications} ref={bar}>
          {tabs.map(({ id, title, Icon }, index) => (
            <button type="button" className="dip-tab" id={`dip-tab-${id}`} key={id}
              role="tab" aria-selected={active === id} aria-controls="dip-panel"
              tabIndex={active === id ? 0 : -1} onClick={() => navigate(id)}
              onKeyDown={(e) => switchTab(e, index)}>
              <Icon size={16} aria-hidden /> {legends[title]}
              {id === 'signals' && !!data?.incoming.length &&
                <span className="dip-count" aria-label={`${data.incoming.length} ${legends.incomingHails}`}>
                  {data.incoming.length}
                </span>}
            </button>
          ))}
        </div>
        {data && (
          <dl className="dip-usage" aria-label={legends.diplomaticAllowance}>
            <div title={`${legends.hailsSentDuringTheLast} ${HAIL_WINDOW_REAL_HOURS} ${legends.realHours}`}>
              <dt>{legends.hails} {HAIL_WINDOW_REAL_HOURS} h</dt>
              <dd>{data.allowance.pings}/{data.allowance.maxPings}</dd>
            </div>
            <div title={legends.standingGrantsForPlanetsTelescopes}>
              <dt>{legends.grants}</dt>
              <dd>{data.allowance.shares}/{data.allowance.maxShares}</dd>
            </div>
          </dl>
        )}
        <button type="button" className="dip-icon" aria-label={legends.refreshCommunications}
          title={legends.refreshCommunications} disabled={busy} onClick={requestUpdate}>
          <RefreshCw size={16} aria-hidden />
        </button>
      </header>

      {notice && <Notice message={notice} dismiss={clearNotice} />}
      {data && <Delayed retry={desk.retry} error={desk.error} />}
      <div className="comms-screen dip-body" role="tabpanel" id="dip-panel"
        aria-labelledby={`dip-tab-${active}`} aria-busy={busy}>
        {!data ? <Waiting retry={desk.retry} error={desk.error} /> :
          <Council.Provider value={{
            ...selection, bodyId: bodyId ?? selection.bodyId, navigate, drafts,
            issue, run, busy, channels: data.channels, allowance: data.allowance,
          }}>
            {active === 'signals' ? <Signals desk={data} /> :
              active === 'tables' ? <Tables /> :
              active === 'charters' ? <Charters /> :
              active === 'charts' ? <Charts /> : <Access />}
          </Council.Provider>}
      </div>
      {decision && <DecisionDialog decision={decision} />}
    </div>
  );
}
