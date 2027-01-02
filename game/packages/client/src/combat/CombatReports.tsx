/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.103, 14.135 | docs/MANUAL_PLAN.md §10.146 */
/** @spec docs/BACKLOG.md#O4-25 | docs/DAT.md §14.151 | docs/DESIGN_SYSTEM_APP.md §14.152 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §7 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, Camera, Clock3, FileText, Radar, ShieldAlert, Swords } from 'lucide-react';
import type { CombatBoard, CombatReport } from '@atg/shared';
import { call } from '../api';
import { FloatingGoods } from '../components/FloatingGoods';
import { useAppState } from '../state';
import { lineWords } from '../i18n/lineStops';
import { useLanguage } from '../i18n/session';
import {doctrineText} from './fleet/tacticsCopy';
import { useCombatText } from './copy';
import { GroundLink, GroundSignal, type GroundFeed } from './ground/GroundStation';
import { activeFront } from './ground/model';
import { radarLabels } from '../i18n/radarLabels';
import { useGroundText } from './ground/Readings';
import { shotBill } from './Ammo';
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/COMBAT.md §7 | docs/MANUAL_PLAN.md §5 */
import { hazardReport } from '../i18n/hazardLabels';
import { localReport } from '../i18n/combatMail';

import { EncounterStage } from './EncounterStage';
import { replayEncounter } from './encounter';
import { Operation, Readout, State } from './Instruments';
import { mergeReports, sessionDenied, useDefenseFeed, type Controls } from './useDefense';

const pageSize = 40;

export function GroundAlert({ report, open }: { report: CombatReport; open: () => void }) {
  const { t } = useGroundText();
  const receipt = localReport(report, useLanguage());
  return <button type="button" className="def-banner def-ground-alert" onClick={open}>
    <ShieldAlert size={18} aria-hidden />
    <strong role="status">{receipt.title}</strong>
    <ArrowRight size={17} aria-hidden />{t.open}
  </button>;
}

export function ReportDetail({ report, entries, choose, openShip, openGround, openRadar }: {
  openRadar?: () => void;
  openGround?: () => void;
  openShip?: () => void;
  report: CombatReport; entries: CombatReport[]; choose: (id: string) => void;
}) {
  const {copy, format}=useCombatText();
  const fr = useLanguage()==='fr';
  const actions=doctrineText(fr);
  const { t } = useGroundText();
  const hits=fr?{drive:'Repli retardé',guns:'Armement affaibli',sensors:'Visée perturbée',breach:'Soute touchée'}
    :{drive:'Escape delayed',guns:'Weapons impaired',sensors:'Aim disrupted',breach:'Hold hit'};
  const events = entries.filter((entry) => entry.incident === report.incident);
  const [picked,inspect]=useState<{ report:string; index:number }>();
  const hitIndex = picked?.report===report.id ? picked.index : report.hits.findIndex((hit)=>!!hit.replay);
  const shot=replayEncounter(report,hitIndex);
  const position = events.findIndex((entry)=>entry.id===report.id);
  const salvo = (entry:CombatReport)=>entry.kind==='round'||(entry.kind==='lost'&&entry.round!=null);
  const earlier = events.slice(position+1).find(salvo);
  const later = events.slice(0,position).reverse().find(salvo);
  const strongest = Math.max(1,...report.hits.map((hit) => hit.damage));
  const total = report.hits.reduce((n, hit) => n + hit.damage, 0);
  return <section className="def-lane def-cockpit" aria-label={copy.reportDetail}>
    <div className="def-head">
      <span className="def-kicker">
        <FileText size={17} aria-hidden />{copy.reportKinds[report.kind]}
      </span>
      <time dateTime={new Date(report.eventAt).toISOString()}>{format.date(report.eventAt)}</time>
    </div>
    <h2>{report.title}</h2>
    <p>{report.detail}</p>
    {report.radar && openRadar && <button type="button" className="def-btn" onClick={openRadar}>
      {radarLabels[fr ? 'fr' : 'en'].return} <ArrowRight size={17} aria-hidden />
    </button>}
    {openGround && <button type="button" className="def-btn" onClick={openGround}>
      {t.open} <ArrowRight size={17} aria-hidden/>
    </button>}
    {openShip && <button type="button" className="def-btn" onClick={openShip}>
      {lineWords[fr ? 'fr' : 'en'].openShip} <ArrowRight size={17} aria-hidden />
    </button>}
    {!!report.hits.length && <>
      <div className="def-stats def-dual">
        <Readout label={copy.impact} icon={Swords} tone="warm">{format.numeric(total)} {copy.hp}</Readout>
        <Readout label={copy.round} icon={Clock3}>{report.round ?? '—'}</Readout>
      </div>
      {shot && <EncounterStage shot={shot} />}
      <div className="def-report-frame" role="region" aria-label={copy.damage} tabIndex={0}>
      <table className="def-report">
        <caption>{copy.damage}</caption>
        <thead><tr><th>{copy.firedBy}</th><th>{copy.firedOn}</th><th>{copy.impact}</th>
          {shot && <th className="def-view-cell">{copy.shot}</th>}
        </tr></thead>
        <tbody>
          {report.hits.map((hit, i) => <tr key={i}>
            <td>{hit.source}
              {hit.ammo && <small className="def-salvo-detail">
                {(fr ? 'Dépensé : ' : 'Spent: ') + shotBill(fr ? 'fr' : 'en', hit.ammo.spent)}
              </small>}
              {hit.action && <small className="def-salvo-detail">
                {actions[hit.action.tactic][0]}
                {hit.action.cover && (fr?' · interposition':' · intercepted')}
                {hit.action.patch && <> · +{format.numeric(hit.action.patch.hp)} {copy.hp}
                  {hit.action.patch.source==='steel_l'?(fr?' · acier léger':' · light steel'):' · cassette'}</>}
              </small>}
            </td>
            <td>{hit.target}{hit.fault && <small className="def-salvo-detail">{hits[hit.fault]}</small>}</td>
            <td><span className="def-hit">{format.numeric(hit.damage)} {copy.hp}
              <i style={{ width: (100 * hit.damage / strongest) + '%' }} /></span></td>
            {shot && <td className="def-view-cell">{hit.replay &&
              <button type="button" className="def-btn def-icon" aria-label={format.shot(i,hit.source,hit.target)}
                aria-pressed={i===hitIndex} title={copy.project} onClick={()=>inspect({report:report.id,index:i})}>
                <Camera size={17} aria-hidden />
              </button>}</td>}
          </tr>)}
        </tbody>
      </table>
      </div>
      {report.hits.map((hit, i) => hit.floating &&
        <FloatingGoods key={i} goods={hit.floating} lost={hit.target} />)}
    </>}
    {events.length > 1 && <>
      <div className="def-actions">
        <button type="button" className="def-btn" disabled={!earlier}
          onClick={() => { if (earlier) choose(earlier.id); }}>
          <ArrowLeft size={17} aria-hidden />{copy.previous}
        </button>
        <button type="button" className="def-btn" disabled={!later}
          onClick={() => { if (later) choose(later.id); }}>
          {copy.next}<ArrowRight size={17} aria-hidden />
        </button>
      </div>
      <details className="def-fold">
        <summary>{copy.events} · {events.length}</summary>
        <div className="def-stack">
          {events.map((event) => <button key={event.id} type="button" className="def-choice"
            aria-pressed={report.id === event.id} onClick={() => choose(event.id)}>
            <span className="def-ident"><strong>{event.title}</strong><small>{format.date(event.eventAt)}</small></span>
          </button>)}
        </div>
      </details>
    </>}
  </section>;
}

export function CombatReports({ board, revision, retry, controls, opened, ground, openGround, loseSession, boardStale }: {
  loseSession?:() => void; boardStale?:boolean;
  ground?:GroundFeed;
  openGround?:(id:string,report?:CombatReport) => void;
  opened?: CombatReport;
  board: CombatBoard; revision: number; retry: () => void; controls: Controls;
}) {
  const lang = useLanguage();
  const { setView, me } = useAppState();
  const viewer = me?.player.id;
  const { t } = useGroundText();
  const assaults = ground?.value?.operations.filter(activeFront) ?? [];
  const count = board.operations.length + assaults.length;
  const {copy, format}=useCombatText();
  const feed = useDefenseFeed<CombatReport[]>('/combat/reports', revision, 4500,viewer,loseSession);
  const [received, setEntries] = useState<CombatReport[]>([]);
  const entries = useMemo(() => received.map((r) => localReport(hazardReport(r, lang), lang)), [received, lang]);
  const [focus, choose] = useState(opened?.id);
  const [ended, setEnded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const fetching = useRef(false);
  useEffect(() => {
    if (!feed.value) return;
    const incoming = feed.value;
    setEntries((old) => mergeReports(incoming, old));
    if (incoming.length < pageSize) setEnded(true);
  }, [feed.value]);
  // A later message might have landed between the alert and this read.
  // Keep the clicked receipt separate from pagination until its page arrives.
  const selected = entries.find((item) => item.id === focus)
    ?? (opened && focus === opened.id ? localReport(opened,lang) : entries[0]);
  const own = board.ships.find(s => s.id === selected?.stopShipId);
  const last = entries.at(-1);
  async function older() {
    if (fetching.current || !last) return;
    fetching.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const page = await call<CombatReport[]>('GET', '/combat/reports?before=' + last.id,undefined,viewer);
      setEntries((items) => mergeReports(page, items));
      if (page.length < pageSize) setEnded(true);
    } catch (error) {
      if (sessionDenied(error)) loseSession?.();
      else setFailed(true);
    } finally {
      fetching.current = false;
      setBusy(false);
    }
  }
  if (ground?.denied || feed.denied) return <GroundSignal failure={t.session} retry={retry}/>;
  return <div className="def-grid def-reports">
    <section className="def-lane def-roster" aria-label={copy.history}>
      <h2 className="def-kicker"><FileText size={17} aria-hidden />{copy.logs} <b>{entries.length}</b></h2>
      {feed.error && <div className="def-stack" role="alert">
        <p data-risk>{feed.error}</p>
        <button type="button" className="def-btn" onClick={retry}>{copy.retry}</button>
      </div>}
      {entries.map((report) => {
        const threat = report.kind === 'lost' || report.kind === 'hazard';
        const Icon = threat ? ShieldAlert : report.kind === 'round' ? Swords : FileText;
        return <button key={report.id} type="button" className="def-choice" data-risk={threat || undefined}
          aria-pressed={report.id === selected?.id} onClick={() => choose(report.id)}>
          <Icon aria-hidden size={21} />
          <span className="def-ident"><strong>{report.title}</strong><small>{format.date(report.eventAt)}</small>
            {report.radar && <small>{report.detail}</small>}</span>
        </button>;
      })}
      {failed && <p role="alert" data-risk>{copy.unavailable}</p>}
      {!ended && !!last && <button type="button" disabled={busy} className="def-btn" onClick={older}>
        <ArrowDown size={16} aria-hidden />{busy ? copy.loading : failed ? copy.retry : copy.older}
      </button>}
    </section>
    {selected ? <ReportDetail report={selected} entries={entries} choose={choose}
      openRadar={selected.radar && (() => setView({ kind: 'galaxy', radarPoint: selected.radar }))}
      openGround={openGround && (selected.kind === 'ground' || ground?.value?.operations.some(f => f.id === selected.incident))
        ? () => openGround(selected.incident,selected) : undefined}
      openShip={own && (() => setView({ kind: 'galaxy', shipId: own.id, bank: 'Flight' }))} />
      : <section className="def-lane def-cockpit">
        <State title={feed.error ?? (feed.value ? copy.absentReports : copy.loading)} icon={FileText}>{copy.reportHint}</State>
      </section>}
    <section className="def-lane def-right" aria-label={copy.activity}>
      <h2 className="def-kicker"><Radar size={17} aria-hidden />{copy.activity} <b>{ground?.value ? count : '—'}</b></h2>
      {board.operations.map((hold) => <Operation key={hold.id} hold={hold} controls={controls} />)}
      {assaults.map(front => <GroundLink front={front} key={front.id} select={s => openGround?.(s.id)}/>)}
      {(!ground?.value || ground.error) && <GroundSignal failure={ground?.error} retry={retry}/>}
      {ground?.value && !ground.stale && !boardStale && !count && <State icon={Radar} title={copy.noOperations} />}
      <p className="def-hint">{copy.reportsNote}</p>
    </section>
  </div>;
}
