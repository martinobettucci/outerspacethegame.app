/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.103, 14.135 | docs/MANUAL_PLAN.md §10.146 */
/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §§5, 7 | docs/DAT.md §§14.33, 14.64 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.83 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { localFleet, localHull } from '../i18n/issuedNames';
import { localOperation } from '../i18n/combatMail';
import { useLanguage } from '../i18n/session';
import { Swords, AlertTriangle, Check, FileText, Radar, RefreshCw, Shield, ShieldAlert, X } from 'lucide-react';
import type { CombatBoard, CombatReport } from '@atg/shared';
import { useAppState } from '../state';
import { useCombatText } from './copy';

import { AccountDefense, Confirmation, State } from './Instruments';
import { FlightDeck } from './FlightDeck';
import { Garrison } from './Garrison';
import { CombatReports, GroundAlert } from './CombatReports';
import { useDefenseFeed, useDefenseOrders } from './useDefense';
import { EngagementWatch } from './fleet/EngagementWatch';
import './combat.css';

const stations = [
  { id: 'contacts', icon: Radar }, { id:'battles', icon:Swords }, { id: 'garrison', icon: Shield }, { id: 'reports', icon: FileText },
] as const;

export function CombatScreen() {
  const {copy}=useCombatText();
  const { view, setView } = useAppState();
  const active = view.kind === 'combat' ? view : { kind: 'combat' as const };
  const tab = active.tab ?? 'contacts';
  const actions = useDefenseOrders();
  const [opened, openReport] = useState<CombatReport>();
  function openReports(report?: CombatReport) {
    openReport(report);
    setView({ ...active, tab: 'reports' });
  }
  const [cadence, setCadence] = useState(4500);
  const feed = useDefenseFeed<CombatBoard>('/combat', actions.revision, cadence);
  const lang = useLanguage();
  const board = useMemo(() => {
    const raw = feed.value;
    if (!raw || lang === 'en') return raw;
    const ships = localFleet(raw.ships, lang);
    return { ...raw, ships, operations: raw.operations.map((operation) => localOperation(operation, ships)),
      harvesting: raw.harvesting.map((site) => ({ ...site, shipName: localHull({ ...site, name: site.shipName }, lang).name })) };
  }, [feed.value, lang]);
  const pending=board?.battles?.length??0
  const engaged = !!pending || !!board?.ships.some((s) => !!s.engagement);
  useEffect(() => {
    setCadence(engaged ? 1500 : 4500);
  }, [engaged]);
  const controls = { reload: actions.reload, busy: actions.busy || feed.stale, send: actions.send, confirm: actions.confirm };
  const AlertIcon = actions.notice?.refused ? AlertTriangle : Check;
  const operations = board?.operations.length ?? 0;
  const hostile = !!board?.operations.some((operation) => !operation.own);
  return <section className="def" aria-label={copy.title}>
    <header className="def-header">
      <div className="def-title"><Radar size={29} aria-hidden /><h1>{copy.title}</h1></div>
      <nav aria-label={copy.navigation}>
        {stations.map(({ id, icon: Icon }) => <button key={id} type="button" className="def-btn"
          data-risk={id === 'reports' && hostile || id==='battles'&&!!pending || undefined} aria-pressed={tab === id}
          onClick={() => { openReport(undefined); setView({ ...active, tab: id }); }}>
          <Icon size={18} aria-hidden />{copy.tabs[id]}
          {id==='battles'&&pending>0&&<b>{pending}</b>}
          {id === 'reports' && operations > 0 && <b aria-label={copy.activity}>{operations}</b>}
        </button>)}
      </nav>
      <div className="def-inline">
        {board && <AccountDefense board={board} />}
        <button type="button" className="def-btn def-icon" title={copy.refresh} aria-label={copy.refresh}
          onClick={actions.reload} disabled={actions.busy}>
          <RefreshCw size={18} aria-hidden />
        </button>
      </div>
    </header>
    {feed.error && <div className="def-notice" data-risk role="alert">
      <ShieldAlert size={19} aria-hidden /><span>{feed.error}</span>
      <button type="button" className="def-btn" onClick={actions.reload}>{copy.retry}</button>
    </div>}
    {(actions.notice || actions.busy) && <div className="def-notice"
      data-risk={actions.notice?.refused || undefined} role={actions.notice?.refused ? 'alert' : 'status'}>
      {actions.busy ? <Radar size={19} aria-hidden /> : <AlertIcon size={19} aria-hidden />}
      <span>{actions.busy ? copy.sending : actions.notice?.message}</span>
      {!actions.busy && <button className="def-btn def-icon" type="button" onClick={actions.clear} aria-label={copy.dismiss}>
        <X size={17} aria-hidden />
      </button>}
    </div>}
    {board?.groundAlert && tab !== 'reports' && <GroundAlert report={board.groundAlert}
      open={() => openReports(board.groundAlert)} />}
    {!!operations && tab !== 'reports' && <button type="button" className="def-banner" data-risk={hostile || undefined}
      onClick={() => openReports()}>
      <ShieldAlert size={18} aria-hidden />{hostile ? copy.defending : copy.activity} · {operations}
      <strong>{board?.operations[0]?.targetName}</strong>
      <FileText size={17} aria-hidden />{copy.tabs.reports}
    </button>}
    {board ? tab === 'contacts' ? <FlightDeck board={board} shipId={active.shipId} controls={controls} />
      : tab==='battles'? <EngagementWatch board={board} selected={active.battleId} controls={controls} />
      : tab === 'garrison' ? <Garrison board={board} bodyId={active.bodyId} controls={controls}
        revision={actions.revision} retry={actions.reload} />
      : <CombatReports board={board} opened={opened} controls={controls} revision={actions.revision} retry={actions.reload} />
      : !feed.error && <div className="def-loading" role="status"><State title={copy.loading} icon={Radar} /></div>}
    {actions.pending && <Confirmation pending={actions.pending} cancel={() => actions.confirm(null)}
      accept={() => { if (actions.pending) void actions.send(actions.pending.order); }} />}
  </section>;
}
