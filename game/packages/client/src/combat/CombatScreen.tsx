/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.103, 14.135 | docs/MANUAL_PLAN.md §10.146 */
/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §§5, 7 | docs/DAT.md §§14.33, 14.64 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.83 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { localFleet, localHull } from '../i18n/issuedNames';
import { localOperation } from '../i18n/combatMail';
import { useLanguage } from '../i18n/session';
import { RadarDesk } from '../components/RadarSwitch';
import { radarLabels } from '../i18n/radarLabels';
import { Bell, BellRing, Swords, AlertTriangle, Check, FileText, Radar, RefreshCw, Shield, ShieldAlert, Flag, X } from 'lucide-react';
import type { CombatBoard, CombatReport, GroundDesk } from '@atg/shared';
import { useAppState } from '../state';
import { useCombatText } from './copy';

import { AccountDefense, Confirmation, State } from './Instruments';
import { FlightDeck } from './FlightDeck';
import { Garrison } from './Garrison';
import { CombatReports, GroundAlert } from './CombatReports';
import { useDefenseFeed, useDefenseOrders } from './useDefense';
import { EngagementWatch } from './fleet/EngagementWatch';
import './combat.css';
import { GroundSignal, GroundStation } from './ground/GroundStation';
import { useGroundText } from './ground/Readings';
import { activeFront, type Selection } from './ground/model';

const stations = [
  { id: 'contacts', icon: Radar }, { id:'battles', icon:Swords }, { id: 'garrison', icon: Shield },
  { id: 'assaults', icon: Flag }, { id: 'reports', icon: FileText }, { id: 'radar', icon: Bell },
] as const;

export function CombatScreen() {
  const viewer = useAppState().me?.player.id;
  return viewer ? <DefenseConsole key={viewer} viewer={viewer}/> : null;
}

function DefenseConsole({ viewer }: {viewer:string}) {
  const {copy}=useCombatText();
  const { view, setView, me } = useAppState();
  const active = view.kind === 'combat' ? view : { kind: 'combat' as const };
  const tab = active.tab ?? 'contacts';
  const actions = useDefenseOrders();
  const [opened, openReport] = useState<CombatReport>();
  const [selection,choose] = useState<Selection>();
  function openGround(id:string, report?:CombatReport) {
    openReport(report);
    choose({kind:'operation',id});
    setView({ ...active, tab:'assaults' });
  }
  function openReports(report?: CombatReport) {
    openReport(report);
    setView({ ...active, tab: 'reports' });
  }
  const [cadence, setCadence] = useState(4500);
  // A denial on an order, a single operation or a report also closes
  // the board and its badges. Reopen from fresh private readings only.
  const [lockedOut, lock] = useState(false);
  const loseSession = useCallback(() => lock(true), []);
  const { t } = useGroundText();
  const feed = useDefenseFeed<CombatBoard>(lockedOut ? null : '/combat', actions.revision, cadence, viewer);
  const ground = useDefenseFeed<GroundDesk>(!lockedOut && (tab === 'assaults' || tab === 'reports' || feed.value?.groundAlert)
    ? '/combat/ground' : null, actions.revision, tab === 'assaults' ? 2500 : 4500, viewer);
  const live = ground.value?.operations.filter(activeFront) ?? [];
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
  const denied = lockedOut || feed.denied || ground.denied;
  const { confirm, clear } = actions;
  useEffect(() => {
    if (!denied) return;
    openReport(undefined);
    confirm(null);
    clear();
  },[denied,confirm,clear]);
  if (denied) return <section className="def" aria-label={copy.title}>
    <div className="def-loading">
      <GroundSignal failure={t.session} retry={() => { lock(false); actions.reload(); }}/>
    </div>
  </section>;
  const controls = { reload: actions.reload, busy: actions.busy || feed.stale, send: actions.send, confirm: actions.confirm };
  const AlertIcon = actions.notice?.refused ? AlertTriangle : Check;
  const operations = board?.operations.length ?? 0;
  const allOperations = operations + live.length;
  const hostile = !!board?.operations.some((operation) => !operation.own);
  return <section className="def" aria-label={copy.title}>
    <header className="def-header">
      <div className="def-title"><Radar size={29} aria-hidden /><h1>{copy.title}</h1></div>
      <nav aria-label={copy.navigation}>
        {stations.map(({ id, icon: Icon }) => <button key={id} type="button" className="def-btn"
          data-risk={id === 'reports' && hostile || id==='battles'&&!!pending ||
            id==='assaults'&&live.some(f => f.side==='defence') || undefined} aria-pressed={tab === id}
          onClick={() => { openReport(undefined); setView({ ...active, tab: id, contactId: undefined }); }}>
          {id === 'reports' && me?.radarBell
            ? <BellRing className="radar-bell" size={18} aria-hidden />
            : <Icon size={18} aria-hidden />}
          {id === 'radar' ? radarLabels[lang].title : copy.tabs[id]}
          {id==='battles'&&pending>0&&<b>{pending}</b>}
          {id === 'assaults' && !!live.length && <b>{live.length}</b>}
          {id === 'reports' && allOperations > 0 && <b aria-label={copy.activity}>{allOperations}</b>}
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
    {board?.groundAlert && tab !== 'reports' &&
      !(tab === 'assaults' && selection?.kind === 'operation' && selection.id === board.groundAlert.incident) &&
      <GroundAlert report={board.groundAlert} open={() => openGround(board.groundAlert!.incident,board.groundAlert)}/>}
    {!!operations && tab !== 'reports' && <button type="button" className="def-banner" data-risk={hostile || undefined}
      onClick={() => openReports()}>
      <ShieldAlert size={18} aria-hidden />{hostile ? copy.defending : copy.activity} · {operations}
      <strong>{board?.operations[0]?.targetName}</strong>
      <FileText size={17} aria-hidden />{copy.tabs.reports}
    </button>}
    {board ? tab === 'contacts' ? <FlightDeck board={board} shipId={active.shipId} controls={controls} />
      : tab === 'radar' ? <RadarDesk viewer={viewer} revision={actions.revision} denied={loseSession} />
      : tab==='battles'? <EngagementWatch board={board} selected={active.battleId} controls={controls} />
      : tab === 'garrison' ? <Garrison board={board} bodyId={active.bodyId} controls={controls}
        revision={actions.revision} retry={actions.reload} />
      : tab === 'assaults' ? <GroundStation board={board} viewer={viewer} feed={ground} loseSession={loseSession} selection={selection} choose={choose}
        stale={feed.stale} revision={actions.revision} reload={actions.reload} receipt={() => openReports(board.groundAlert)}/>
      : <CombatReports board={board} opened={opened} controls={controls} revision={actions.revision} retry={actions.reload}
        ground={ground} openGround={openGround} loseSession={loseSession} boardStale={feed.stale}/>
      : !feed.error && <div className="def-loading" role="status"><State title={copy.loading} icon={Radar} /></div>}
    {actions.pending && <Confirmation pending={actions.pending} cancel={() => actions.confirm(null)}
      accept={() => { if (actions.pending) void actions.send(actions.pending.order); }} />}
  </section>;
}
