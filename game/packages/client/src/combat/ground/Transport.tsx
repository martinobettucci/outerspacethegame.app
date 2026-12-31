/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
import { ArrowRight, Check, ClipboardList, PlaneLanding, Rocket } from 'lucide-react';
import { LANDING_SEATS, rollSize, type CombatShip } from '@atg/shared';
import { useAppState } from '../../state';
import { useCombatText } from '../copy';
import { Inactive } from '../Instruments';
import { planetLocks } from '../tactics';
import { CivilRisk } from './GroundReview';
import { activeFront, canName, loadProblem, openAttack, parseCall, type Carrier, type Home } from './model';
import { corridor, over, portOf, portProblem, reviewCheck, shipProblem, type Form, type Proposal } from './orders';
import { Panes } from './Panes';
import { CallFields, Facts, Roll, ShipInfo, When, useGroundText } from './Readings';
import { Priority, Sites } from './Sites';

type Sailing = Form & {carrier:Carrier; ship:CombatShip};
type Transfer = Sailing & {home:Home};

function FleetKey({ship}: {ship:CombatShip}) {
  const { t } = useGroundText();
  const { setView } = useAppState();
  return <button type="button" className="def-btn" onClick={() =>
    setView({kind:'galaxy',shipId:ship.id,bank:'Flight'})}>
    <Rocket size={17} aria-hidden/>{t.shipOrders}
  </button>;
}

function Berth({ home,carrier,ship,board,desk,entry,edit,ask,locked }:Transfer) {
  const { t,count } = useGroundText();
  const { copy } = useCombatText();
  const { manifest,shipId,capacity } = carrier;
  const { bodyId } = home;
  const { operationId } = entry;
  const active = desk.operations.filter(openAttack);
  const closed = operationId && !active.some(f => f.id === operationId);
  const trades = parseCall(entry.counts);
  const problem = portProblem(carrier,ship,home);
  const amount = !manifest && trades && loadProblem(trades,capacity,home,!!operationId);
  const blocked = problem ? (problem === 'port' ? t.problem.port : t[problem])
    : manifest ? null : !board.militaryAuthority ? copy.authority : closed ? t.missing : amount ? t.problem[amount] : null;
  const draft = manifest ? { kind:'return' as const,bodyId,shipId,partyId:manifest.id }
    : trades && {kind:'load' as const,bodyId,shipId,trades,...(operationId && {operationId})};
  return <>
    <h3>{home.name}</h3>
    {!manifest && <>
      <div className="def-card" role="group" aria-label={t.mission}>
        <h3>{t.mission}</h3>
        <button type="button" className="def-btn" disabled={locked} aria-pressed={!operationId}
          onClick={() => edit({operationId:undefined})}>
          {!operationId && <Check size={16} aria-hidden/>}{t.first}
        </button>
        {active.map(f => <button key={f.id} type="button" className="def-btn" disabled={locked}
          aria-pressed={operationId===f.id} onClick={() => edit({operationId:f.id})}>
          {operationId===f.id && <Check size={16} aria-hidden/>}{t.bound} · {f.name}
        </button>)}
        <p className="def-hint">{t.assignment}</p>
      </div>
      <Facts pairs={[[t.take,trades ? count(rollSize(trades)) : '—'],[t.capacity,count(capacity)],
        [t.limit,home.portLimit == null ? t.problem.port : count(home.portLimit)]]}/>
    </>}
    {carrier.quayOpensAt != null && <When label={t.quay} at={carrier.quayOpensAt} now={desk.nowMs} scale={desk.timeScale}/>}
    <Inactive reason={problem === 'quay' ? null : blocked}/>
    <button type="button" className="def-btn gd-commit" disabled={locked || !!blocked || !draft}
      onClick={() => { if (draft) ask({action:'review',draft}); }}>
      <ClipboardList size={17} aria-hidden/>{manifest ? t.action.return : t.action.load}
    </button>
    <p className="def-hint">{manifest ? t.returnHint : t.reviewCost}</p>
  </>;
}

function Embark(props:Transfer) {
  const { home,entry,edit,frozen,ship,carrier,board } = props;
  const { t,count } = useGroundText();
  return <Panes title={ship.name} label={t.ships} orders={<><Berth {...props}/><FleetKey ship={ship}/></>}>
    <ShipInfo ship={ship} fleet={board.ships}/>
    <Facts pairs={[[t.atPort,home.name],[t.free,Math.max(0,ship.containers-ship.used)],
      [t.perBox,ship.size ? count(LANDING_SEATS[ship.size]) : t.unknown]]}/>
    <p>{t.reserve}</p>
    <CallFields available={home.available} load entry={entry.counts} edit={counts => edit({counts})} readOnly={frozen}/>
    <p className="def-hint">{t.voyage}</p>
  </Panes>;
}

function Landing({ board,carrier,entry,edit,ask,locked,desk }:Sailing) {
  const { t,lang } = useGroundText();
  const { copy } = useCombatText();
  const { shipId,manifest,bodyId } = carrier;
  const { actorId,priority } = entry;
  const candidates = board.ships.filter(s => corridor(s,carrier));
  const actor = candidates.find(s => s.id === actorId);
  const ship = board.ships.find(s => s.id === shipId);
  const target = board.targets.find(w => w.id === bodyId);
  const locks = target && planetLocks(target,lang);
  const problem = shipProblem(ship) ?? (actor && shipProblem(actor));
  const reason = !board.militaryAuthority ? copy.authority
    : problem ? t[problem] : !canName(priority,carrier.contacts) ? t.lostSite
    : locks?.raid ?? locks?.occupy ?? (actorId && !actor ? t.lostM : !candidates.length ? (
      board.ships.some(s => s.category==='combat' && s.size==='m') ? t.arriveM : t.noM
    ) : !target ? t.noTarget : !actor ? t.chooseM : null);
  const order:Proposal | undefined = actorId && manifest && bodyId
    ? {action:'land',bodyId,actorId,shipId,partyId:manifest.id,priority} : undefined;
  return <>
    {target && <h3>{target.name} · {target.ownerName}</h3>}
    <div className="def-card" role="group" aria-label={t.corridor}>
      <h3>{t.corridor}</h3><p>{t.passage}</p>
      {candidates.map(m => <button key={m.id} type="button" className="def-choice" disabled={locked}
        aria-pressed={m.id === actorId} onClick={() => edit({actorId:m.id})}>
        <span className="def-ident"><strong>{m.name}</strong>
          <small>{shipProblem(m) ? t[shipProblem(m)!] : t.corridor}</small></span>
        {m.id===actorId && <Check size={18} aria-hidden/>}
      </button>)}
      {actor && <ShipInfo ship={actor} fleet={board.ships}/>}
    </div>
    <Priority label={t.priorities} contacts={carrier.contacts} priority={priority}/>
    <p data-risk>{copy.startsWar}</p>
    <Inactive reason={reason}/>
    <button type="button" className="def-btn def-danger"
      disabled={locked || !!reason || !order || !reviewCheck(order,board,desk)}
      onClick={() => { if (order) ask(order); }}>
      <PlaneLanding size={18} aria-hidden/>{t.action.land}
    </button>
  </>;
}

export function Transport(props:Sailing) {
  const { board,desk,ship,carrier,entry,edit,locked,choose } = props;
  const { t,count } = useGroundText();
  const home = portOf(desk,ship);
  const {manifest,bodyId} = carrier;
  if (home && !manifest) return <Embark {...props} home={home}/>;
  const assigned = manifest?.operationId;
  const front = desk.operations.find(f => f.side === 'attack' && activeFront(f) &&
    (assigned ? f.id === assigned : f.bodyId === bodyId));
  const own = desk.worlds.find(w => w.bodyId === bodyId);
  const offered = manifest && !assigned && !front && !own && carrier.descent && over(ship,bodyId);
  const docked = home && manifest;
  const destination = board.targets.find(w => w.id === bodyId);
  const where = own?.name ?? destination?.name ?? front?.name;
  return <Panes label={t.ships} title={ship.name} orders={<>
    {docked ? <Berth {...props} home={home}/> : offered ? <Landing {...props}/>
      : front && manifest ? <>
        <button type="button" className="def-btn" onClick={() => choose({kind:'operation',id:front.id})}>
          {t.open} · {front.name}<ArrowRight size={17} aria-hidden/>
        </button>
        <p>{front.leaflet && !openAttack(front) ? t.terms.closed : t.waitRelief}</p>
      </> : <p>{assigned ? t.ended : !manifest ? t.dock : shipProblem(ship) ? t[shipProblem(ship)!] : t.fly}</p>}
    {manifest && !offered && !assigned && home && <p>{t.fly}</p>}
    {manifest && !home && <p className="def-hint">{t.dock}</p>}
    <FleetKey ship={ship}/>
  </>}>
    {where && <h3>{where}</h3>}
    {offered ? <CivilRisk carrier={carrier} board={board} first/> : <ShipInfo ship={ship} fleet={board.ships}/>}
    {manifest ? <>
      <Roll title={t.ships} first={[t.aboard,manifest.aboard.trades]} second={[t.trip,manifest.lost.trades]}/>
      <Facts pairs={[[t.containers,manifest.containers],[t.aboard,count(rollSize(manifest.aboard.trades))]]}/>
      {assigned && <p>{t.bound} · {front?.name ?? t.unknown}</p>}
      {assigned && !front && <p>{t.ended}</p>}
      {offered && <Sites contacts={carrier.contacts} priority={entry.priority} locked={locked}
        edit={priority => edit({priority})}/>}
    </> : <p>{t.reserve}</p>}
  </Panes>;
}
