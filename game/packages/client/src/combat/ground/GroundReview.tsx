/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, ClipboardCheck, X } from 'lucide-react';
import {
  NEED_KEYS, resourceName, type CombatBoard, type GroundDesk, type PartyReview, type ResourceId,
} from '@atg/shared';
import { ConfirmCheck } from '../../components/ConfirmCheck';
import { ResourceIcon } from '../../components/InventoryVisuals';
import { useDialogFocus } from '../../components/useDialogFocus';
import { useOwnerFocus } from '../../components/useOwnerFocus';
import { useCombatText } from '../copy';
import { landingRisk } from '../descent';
import { ReviewStanding, ReviewTerms } from './Leaflet';
import type { Carrier, Home } from './model';
import { actionOf, reviewCheck, type Pending } from './orders';
import { Deadline, Facts, Roll, ShipInfo, useGroundText } from './Readings';
import { digitsApart, forNextAssault, pendingTerms } from './model';
import { Priority, useSiteNames } from './Sites';

function Good({ resource }: { resource:ResourceId }) {
  const {lang} = useGroundText();
  return <span className="gd-good"><ResourceIcon resource={resource} size={22} decorative/>
    {resourceName(lang,resource)}</span>;
}

/** A sparse rate bundle omits a resource with no flow. Only show differences.
 * The kilogram is enough, unless the change is smaller. */
function Departure({ receipt:r, home }: { receipt:PartyReview; home:Home }) {
  const { lang,t,count } = useGroundText();
  const site = useSiteNames(home.contacts);
  const load = r.draft.kind === 'load';
  const resources = [...new Set([...Object.keys(r.before),...Object.keys(r.after)])] as ResourceId[];
  const changes = resources.filter(k => (r.before[k] ?? 0) !== (r.after[k] ?? 0));
  const figure = new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US',{maximumSignificantDigits:9});
  const tons = (value:number,digits:number) => (value>0?'+':'') +
    value.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US',{maximumFractionDigits:digits}) + ' T';
  const destination = r.draft.kind === 'load' ? r.draft.operationId : undefined;
  return <>
    <Facts pairs={[[t.containers,r.containers],[t.lessons,count(r.pupilsLost)],
      [t.vacancies,count(r.vacancies.reduce((n,j) => n+j.count,0))]]}/>
    <Roll title={home.name} first={[load?t.leaving:t.returning,r.party.trades]} second={[t.remaining,r.remaining]}/>
    {!!r.vacancies.length && <section className="hw-block">
      <h3>{t.vacancies}</h3>
      <Facts pairs={r.vacancies.map((v,i) => [v.buildingId ? site(v.buildingId) : t.work + ' ' + (i+1),count(v.count)])}/>
    </section>}
    <section className="hw-block">
      <h3>{t.net}</h3>
      {!changes.length ? <p>{t.unchanged}</p> :
        <table className="gd-table"><thead><tr>
          <th scope="col">{t.resource}</th><th scope="col">{t.before}</th><th scope="col">{t.after}</th>
        </tr></thead><tbody>{changes.map(k => {
          const before = r.before[k] ?? 0, after = r.after[k] ?? 0, digits = digitsApart(before,after);
          return <tr key={k}>
            <th scope="row"><Good resource={k}/></th>
            <td>{tons(before,digits)}</td><td>{tons(after,digits)}</td>
          </tr>;
        })}</tbody></table>}
    </section>
    <section className="hw-block">
      <h3>{t.daily}</h3>
      <dl className="gd-facts">{NEED_KEYS.map(k =>
        <div key={k}><dt>{k === 'food' ? t.meals : <Good resource={k==='cells'?'fuel_cells':k}/>}</dt>
          <dd>{figure.format(r.needs[k])}{k !== 'food' && ' T'}</dd></div>)}</dl>
    </section>
    <p>{load ? t.voyage : t.returnHint}</p>
    {load && !destination && !r.party.trades.soldier && <p data-risk>{t.noSoldier}</p>}
  </>;
}

export function CivilRisk({ carrier,board,first }: {carrier:Carrier; board:CombatBoard; first?:boolean}) {
  const {lang,t} = useGroundText();
  const ship = board.ships.find(s => s.id === carrier.shipId);
  return <section className="def-card gd-risk">
    {ship ? <ShipInfo ship={ship} fleet={board.ships}/> : <strong>{carrier.name}</strong>}
    <p>{ship && carrier.descent ? landingRisk(lang === 'fr',{ hp:ship.hp,descent:carrier.descent }) : t.unknown}</p>
    {first && carrier.descent && !carrier.descent.prepared && <p>{t.unprepared}</p>}
    {first && !carrier.manifest?.aboard.trades.soldier && <p data-risk>{t.noSoldier}</p>}
  </section>;
}

function Summary({ pending:{ order:o,receipt },board,desk,now }: {
  pending:Pending; board:CombatBoard; desk:GroundDesk; now:number;
}) {
  const { t } = useGroundText();
  const { copy } = useCombatText();
  const front = 'operationId' in o ? desk.operations.find(f => f.id === o.operationId) : undefined;
  const terms = front && pendingTerms(front);
  if (o.action === 'review') {
    const d = o.draft;
    const home = desk.worlds.find(w => w.bodyId === d.bodyId);
    const assignment = d.kind === 'load' && d.operationId && desk.operations.find(f => f.id === d.operationId);
    return home && receipt && <>
      <strong>{board.ships.find(s => s.id === d.shipId)?.name} · {home.name}</strong>
      {assignment && <p>{t.bound} · {assignment.name}</p>}
      <Departure receipt={receipt} home={home}/>
    </>;
  }
  if (o.action === 'land' || o.action === 'relieve') {
    const transport = desk.carriers.find(c => c.shipId === o.shipId);
    if (!transport?.manifest) return null;
    const target = o.action === 'land' && board.targets.find(w => w.id === o.bodyId);
    return <>
      <strong>{target ? target.name + ' · ' + target.ownerName : front?.name}</strong>
      {o.action === 'land' && <>
        <p data-risk>{copy.startsWar}</p>
        <p>{t.corridor} · {board.ships.find(s => s.id === o.actorId)?.name}</p><p>{t.passage}</p>
      </>}
      <CivilRisk carrier={transport} board={board} first={o.action === 'land'}/>
      <Roll title={t.ships} first={[t.aboard,transport.manifest.aboard.trades]} second={[t.trip,transport.manifest.lost.trades]}/>
      {o.action === 'land' ? <Priority contacts={transport.contacts} priority={o.priority} label={t.priorities}/>
        : <p>{t.waitRelief}</p>}
    </>;
  }
  if ((o.action === 'offer' || o.action === 'answer') && front) return <>
    <strong>{front.name}</strong>
    {terms && <Deadline label={t.terms.due} at={terms.dueAt} scale={desk.timeScale} now={now}/>}
    <ReviewTerms attack={front.side==='attack'} answer={o.action==='answer' ? o.answer : undefined}/>
  </>;
  if (o.action === 'withdraw' && front) return <>
    <strong>{front.name}</strong><p data-risk>{t.withdrawn}</p>
    {front.landings?.filter(l => l.phase === 'descent' || l.phase === 'waiting').map(l =>
      <section className="hw-block" key={l.manifest.id}>
        <strong>{board.ships.find(s => s.id === l.shipId)?.name ?? t.unknown} · {t.landing[l.phase]}</strong>
        <Roll title={t.uponDescent} first={[t.aboard,l.manifest.aboard.trades]}/>
      </section>)}
    <Roll title={t.roll} first={[t.ashore,front.roll.trades]} second={[t.losses,front.lost.trades]}/>
  </>;
  if (o.action === 'priorities' && front) return <>
    <strong>{front.name}</strong><Priority contacts={front.contacts} priority={o.priority} label={t.priorities}/>
    <p>{t.posting}</p>
  </>;
  if (o.action !== 'standing' && o.action !== 'defend') return null;
  const subject = o.action === 'standing' ? desk.worlds.find(w => w.bodyId === o.bodyId) : front;
  return subject && <>
    <strong>{subject.name}</strong>
    <p>{o.action === 'standing' ? forNextAssault(desk,subject.bodyId) ? t.terms.next : t.standing
      : front?.phase === 'descent' ? t.firstCall : front?.callPending ? t.keepCall : t.extra}</p>
    {front?.callPending && <p data-risk>{t.replacement}</p>}
    {o.action==='standing' && <ReviewStanding choice={o.instructions.leaflet}/>}
    <p>{t.cost}</p>
    <Roll title={t.edit} first={[t.call,o.instructions.call]}/>
    <Priority contacts={subject.contacts} priority={o.instructions.priority} label={t.priorities}/>
    <p>{t.protection}</p>
  </>;
}

export function GroundReview({ board,desk,now,pending,cancel,accept,stale }: {
  board:CombatBoard; desk:GroundDesk; now:number; pending:Pending; cancel:() => void; accept:() => void; stale:boolean;
}) {
  const { t } = useGroundText();
  const { copy } = useCombatText();
  const id = useId();
  useOwnerFocus();
  const ref = useDialogFocus(cancel);
  const action = actionOf(pending.order);
  const current = !stale && reviewCheck(pending.order,board,desk) === pending.check;
  const order = pending.order;
  const risk = action === 'land' || action === 'withdraw' || (order.action==='answer' && order.answer==='accept')
    || (order.action==='standing' && order.instructions.leaflet==='accept');
  const sign = action==='standing' || action==='offer' || action==='answer';
  const [checked,check] = useState(false);
  useEffect(() => { if (!current) check(false); },[current]);
  const checkId = useId();
  const heading = order.action==='answer' ? t.terms.choice(order.answer,
    desk.operations.some(f => f.id===order.operationId && f.side==='attack'))
    : action === 'load' ? t.confirmLoad : action === 'return' ? t.confirmReturn : t.action[action];
  const Icon = risk ? AlertTriangle : ClipboardCheck;
  return createPortal(<div className="def hw-window-layer gd-layer">
    <div className="hw-window gd-window" ref={ref} role="dialog" aria-modal="true" tabIndex={-1} aria-labelledby={id}>
      <header className="hw-window__header">
        <Icon size={22} aria-hidden/>
        <div className="hw-window__name"><small>{copy.confirmTitle}</small>
          <h2 id={id}>{heading}</h2>
        </div>
        <button type="button" className="hw-key" aria-label={copy.dismiss} onClick={cancel}><X size={19} aria-hidden/></button>
      </header>
      <div className="hw-window__glass def-stack" tabIndex={0}>
        {current ? <Summary pending={pending} board={board} desk={desk} now={now}/> : <p role="alert" data-risk>{t.changed}</p>}
        {sign && current && <ConfirmCheck id={checkId} checked={checked} onChange={check}/>}
      </div>
      <footer className="hw-window__footer">
        <button type="button" className="hw-key" onClick={cancel}>{copy.cancel}</button>
        <button type="button" className="hw-key gd-confirm" data-risk={risk || undefined}
          aria-describedby={sign && current ? checkId : undefined} disabled={!current || (sign && !checked)} onClick={accept}><Check size={18} aria-hidden/>{copy.confirm}</button>
      </footer>
    </div>
  </div>,document.body);
}
