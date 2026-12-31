/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
import { Check, LogOut, PlaneLanding, ShieldCheck, Signpost } from 'lucide-react';
import { GROUND, rollSize, type CombatBoard, type GroundReading } from '@atg/shared';
import { CivilRisk } from './GroundReview';
import { Leaflet, StandingReply } from './Leaflet';
import { activeFront, controlText, forNextAssault, issueOrder, openAttack, overtaken, pendingTerms, reuse, type Home, type Subject } from './model';
import { over, reliefFor, reviewCheck, shipProblem, type Form, type Proposal } from './orders';
import { Panes } from './Panes';
import { CallFields, Deadline, Facts, Roll, ShipInfo, useGroundText } from './Readings';
import { Priority, Sites } from './Sites';

function Signed({ subject }: {subject: Subject}) {
  const { t } = useGroundText();
  const front = 'side' in subject ? subject : undefined;
  const { instructions,contacts } = subject;
  const title = front && front.callPending == null ? t.unknownCall
    : front?.callPending ? t.pending : front?.phase === 'fighting' ? t.spent : t.signed;
  return <section className="def-card">
    {instructions ? <Roll title={title} first={[t.call,instructions.call]}/>
      : front?.side === 'defence' && <p>{t.call} · {t.unknown}</p>}
    {front?.side === 'attack' && !contacts.length ? <p>{t.ordered} · {t.unknown}</p>
      : <Priority contacts={contacts} priority={front?.priority ?? instructions?.priority ?? []} label={t.ordered}/>}
  </section>;
}

function Command({ subject,form }: {subject:Subject; form:Form}) {
  const { entry,edit,ask,locked,frozen,desk } = form;
  const { t } = useGroundText();
  const front = 'side' in subject ? subject : undefined;
  const attack = front?.side === 'attack';
  const world = desk.worlds.find(w => w.bodyId === subject.bodyId);
  const stale = overtaken(subject,entry);
  const order = issueOrder(subject,entry);
  const Icon = attack ? Signpost : ShieldCheck;
  return <>
    {!attack && <>
      <p>{!front ? forNextAssault(desk,subject.bodyId) ? t.terms.next : t.standing
        : !front.instructions || front.callPending == null ? t.unknownCall
        : front.phase === 'descent' ? t.firstCall : front.callPending ? t.keepCall : t.extra}</p>
      {front?.callPending && <strong className="gd-warning">{t.replacement}</strong>}
      <CallFields available={world?.available} entry={entry.counts} edit={counts => edit({counts})} readOnly={frozen}/>
      {!('side' in subject) && <StandingReply home={subject} form={form}/>}
    </>}
    {(!attack || subject.contacts.length > 0 || entry.priority.length > 0) && <>
      <Priority label={t.edit} priority={entry.priority} contacts={subject.contacts}/>
      {stale && <div className="def-card" data-engaged>
        <p role="alert">{t.stale}</p>
        <button type="button" className="def-btn" disabled={locked} onClick={() => edit(reuse(subject,entry))}>
          <Check size={17} aria-hidden/>{t.reuse}
        </button>
      </div>}
      <button type="button" className="def-btn gd-commit" disabled={locked || !order}
        onClick={() => { if (order) ask(order); }}>
        <Icon size={18} aria-hidden/>{!front ? t.action.standing : attack ? t.action.priorities : t.action.defend}
      </button>
    </>}
    {!attack && <p className="def-hint">{t.cost}</p>}
  </>;
}

export function Standing({ world,form }: {world:Home; form:Form}) {
  const {t} = useGroundText();
  return <Panes title={world.name} label={t.worlds} orders={<Command subject={world} form={form}/>}>
    <p>{t.protection}</p>
    <Signed subject={world}/>
    {form.entry.leaflet && form.entry.leaflet !== world.instructions.leaflet &&
      <p>{t.signed} · {t.terms.choice(world.instructions.leaflet)}</p>}
    <Sites local contacts={world.contacts} priority={form.entry.priority}
      edit={priority => form.edit({priority})} locked={form.locked}/>
  </Panes>;
}

function Relief({ front,form }: {front:GroundReading; form:Form}) {
  const { desk,board,ask,locked } = form;
  const { t } = useGroundText();
  const choices = desk.carriers.filter(c => reliefFor(c,front) && c.descent);
  return <section className="def-stack gd-relief">
    <h3 className="def-kicker"><PlaneLanding size={17} aria-hidden/>{t.relief}</h3>
    {!choices.length ? <p>{t.noRelief}</p> : <p>{t.waitRelief}</p>}
    {choices.map(c => {
      const ship = board.ships.find(s => s.id === c.shipId);
      const problem = ship && over(ship,front.bodyId) ? shipProblem(ship) : 'busy';
      const order:Proposal = {action:'relieve',operationId:front.id,version:front.version,
        shipId:c.shipId,partyId:c.manifest!.id};
      return <div key={c.shipId} className="def-stack">
        <CivilRisk carrier={c} board={board}/>
        {problem && <p className="gd-warning">{t[problem]}</p>}
        <button type="button" className="def-btn gd-commit" disabled={locked || !reviewCheck(order,board,desk)}
          onClick={() => ask(order)}>
          <PlaneLanding size={17} aria-hidden/>{t.action.relieve} · {ship?.name ?? c.name}
        </button>
      </div>;
    })}
  </section>;
}

function Landings({ front,board }: {front:GroundReading; board:CombatBoard}) {
  const {t} = useGroundText();
  const m = board.ships.find(s => s.id === front.actorId);
  return <section className="def-card">
    <h3>{t.corridor}</h3>
    {m ? <ShipInfo ship={m} fleet={board.ships}/> : <p>{t.unknown}</p>}
    <h3>{t.ownFlights}</h3>
    {front.landings?.map(({shipId,phase,manifest},i) => {
      const civil = board.ships.find(s => s.id === shipId);
      return <details className="def-fold" key={manifest.id}>
        <summary>{i+1} · {civil?.name ?? t.unknown} · {t.landing[phase]}</summary>
        {civil && <ShipInfo ship={civil} fleet={board.ships}/>}
        <Roll title={t.uponDescent} first={[t.aboard,manifest.aboard.trades]} second={[t.trip,manifest.lost.trades]}/>
      </details>;
    }) ?? <p>{t.unknown}</p>}
  </section>;
}

export function Front({ front,form,receipt }: {front:GroundReading; form:Form; receipt?:() => void}) {
  const {lang,t,count} = useGroundText();
  const { locked,board,desk,edit,ask,entry } = form;
  const attack = front.side === 'attack';
  const active = activeFront(front);
  const {phase,nextAt,leaflet} = front;
  const pending = pendingTerms(front);
  const title = pending ? t.terms.truce : leaflet && (leaflet.phase==='surrendered' || leaflet.phase==='withdrawn'
    || leaflet.phase==='void') ? t.terms[leaflet.phase] : t.phase[phase];
  return <Panes label={t.side[front.side]} title={front.name} orders={<>
    <Leaflet front={front} form={form}/>
    {!pending && (active ? <Command subject={front} form={form}/> : <p>{t.settled}</p>)}
    {openAttack(front) && <Relief form={form} front={front}/>}
    {attack && active && !pending && <div className="def-card" data-engaged>
      <p>{t.withdrawn}</p>
      <button type="button" className="def-btn def-danger" disabled={locked}
        onClick={() => ask({action:'withdraw',operationId:front.id,version:front.version})}>
        <LogOut size={17} aria-hidden/>{t.action.withdraw}
      </button>
    </div>}
    {receipt && <button className="def-btn" type="button" onClick={receipt}>{t.receipt}</button>}
  </>}>
    <div className="gd-speech" role="status" aria-atomic="true">
      {title} · {t.hour} {front.hour} · {attack ? t.ashore : t.posted} {count(rollSize(front.roll.trades))}
      {' · '}{t.losses} {count(rollSize(front.lost.trades))}
      {front.callPending && ' · ' + t.pending}
      {front.landings?.map((l,i) => ' · ' + (i+1) + ' ' + t.landing[l.phase]).join('')}
    </div>
    <div className="gd-watch">
      <strong className="def-chip">{title}</strong>
      {phase !== 'descent' && <Facts pairs={[[t.hour,front.hour]]}/>}
      {phase === 'descent' && <p>{t.beforeLanding}</p>}
      {!pending && phase === 'fighting' && (nextAt == null ? <p>{t.next} · {t.unknown}</p>
        : <Deadline label={t.next} at={nextAt} now={form.now} scale={desk.timeScale}/>)}
    </div>
    {!attack && !pending && <p>{t.protection}</p>}
    <Roll title={active ? attack ? t.roll : t.defenders : t.finalRoll} first={[attack ? t.ashore : t.posted,front.roll.trades]} second={[t.losses,front.lost.trades]}/>
    {pending ? <details className="def-fold">
      <summary>{t.reading}</summary>
      <Sites contacts={front.contacts} local={!attack} priority={front.priority} readings locked/>
      {attack && <Landings front={front} board={board}/>}
    </details> : <>
      <p>{t.rules(controlText(GROUND.threshold,lang))}</p>
      {active && <Signed subject={front}/>}
      <Sites contacts={front.contacts} local={!attack} priority={active ? entry.priority : front.priority}
        readings={phase !== 'descent'} locked={locked} edit={active ? priority => edit({priority}) : undefined}/>
      {attack && <Landings front={front} board={board}/>}
    </>}
  </Panes>;
}
