/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
import { useEffect, useRef } from 'react';
import { AlertTriangle, Check, Globe2, History, Rocket, Shield, Swords, X } from 'lucide-react';
import { rollSize, type CombatBoard, type GroundDesk, type GroundReading } from '@atg/shared';
import { useStationTopic } from '../../codex/help';
import { SignalState } from '../../components/SignalState';
import { problemText } from '../../i18n/problems';
import { useCombatText } from '../copy';
import { HullArt } from '../Instruments';
import { useDefenseFeed } from '../useDefense';
import { Front, Standing } from './Front';
import { GroundReview } from './GroundReview';
import { activeFront, blankEntry, editOrder, pendingTerms, type Selection } from './model';
import type { Form } from './orders';
import { useGroundText, useReadingTime } from './Readings';
import { Transport } from './Transport';
import { useGroundOrders } from './useGroundOrders';
import './ground.css';
import { combatCraft, placeTitle } from '../../scenes/whereabouts';
import { useLanguage } from '../../i18n/session';

export type GroundFeed = ReturnType<typeof useDefenseFeed<GroundDesk>>;
type Navigate = (selection:Selection) => void;

function firstChoice(desk:GroundDesk):Selection | undefined {
  const operation = desk.operations.find(activeFront);
  if (operation) return {kind:'operation',id:operation.id};
  if (desk.carriers[0]) return {kind:'ship',id:desk.carriers[0].shipId};
  if (desk.worlds[0]) return {kind:'world',id:desk.worlds[0].bodyId};
  if (desk.operations[0]) return {kind:'operation',id:desk.operations[0].id};
}

export function GroundLink({ front, select, picked }: {front:GroundReading;select:Navigate;picked?:boolean}) {
  const { t } = useGroundText();
  const Icon = front.side === 'attack' ? Swords : Shield;
  return <button type="button" className="def-choice gd-link" aria-pressed={picked}
    onClick={() => select({kind:'operation',id:front.id})}>
    <Icon size={19} aria-hidden/>
    <span className="def-ident"><strong>{front.name}</strong>
      <small>{t.side[front.side]}{(!picked || !front.leaflet) &&
        <> · {pendingTerms(front) ? t.terms.truce : t.phase[front.phase]}</>}</small>
      {picked === undefined && <span>{t.open}</span>}
    </span>
  </button>;
}

function Roster({ desk,board,choice,choose }: {desk:GroundDesk;board:CombatBoard;choice?:Selection;choose:Navigate}) {
  const { t,count } = useGroundText();
  const { format } = useCombatText();
  const lang = useLanguage();
  const live = desk.operations.filter(activeFront);
  const closed = desk.operations.filter(f => !activeFront(f));
  const link = (front:GroundReading) => <GroundLink key={front.id} front={front} select={choose}
    picked={choice?.kind==='operation' && choice.id===front.id}/>;
  return <section className="def-lane def-roster" aria-label={t.selection}>
    <h2 className="def-kicker"><Swords size={17} aria-hidden/>{t.active}<b>{live.length}</b></h2>
    {live.length ? live.map(link) : <p className="def-hint">{t.noFights}</p>}
    <h2 className="def-kicker"><Rocket size={17} aria-hidden/>{t.ships}</h2>
    {!desk.carriers.length && <p className="def-hint">{t.noShips}</p>}
    {desk.carriers.map(c => {
      const ship = board.ships.find(s => s.id === c.shipId);
      return <button type="button" className="def-choice" key={c.shipId}
        aria-pressed={choice?.kind==='ship' && choice.id===c.shipId}
        onClick={() => choose({kind:'ship',id:c.shipId})}>
        {ship && <HullArt ship={ship} size={45}/>}
        <span className="def-ident">
          <strong>{ship?.name ?? c.name}</strong>
          <small>{ship ? placeTitle(combatCraft(ship), lang, board.ships.map(combatCraft)) : t.unknown}</small>
          <span>{c.manifest ? t.aboard : t.capacity} · {count(c.manifest
            ? rollSize(c.manifest.aboard.trades) : c.capacity)}</span>
        </span>
      </button>;
    })}
    <h2 className="def-kicker"><Globe2 size={17} aria-hidden/>{t.worlds}</h2>
    {!desk.worlds.length && <p className="def-hint">{t.noWorlds}</p>}
    {desk.worlds.map(w => <button type="button" className="def-choice" key={w.bodyId}
      aria-pressed={choice?.kind==='world' && choice.id===w.bodyId}
      onClick={() => choose({kind:'world',id:w.bodyId})}>
      <Globe2 size={18} aria-hidden/><strong>{w.name}</strong>
    </button>)}
    {closed.length>0 && <>
      <h2 className="def-kicker"><History size={17} aria-hidden/>{t.past}</h2>
      {closed.map(link)}
    </>}
  </section>;
}

export function GroundSignal({failure,retry}: {failure?:string|null;retry:()=>void}) {
  const { t } = useGroundText();
  const { copy } = useCombatText();
  return <SignalState kind={failure?'failed':'wait'} actions={failure &&
    <button className="def-btn" type="button" onClick={retry}>{copy.retry}</button>}>
    {failure || t.waiting}
  </SignalState>;
}

interface Props {
  board:CombatBoard; viewer:string; selection?:Selection; choose:Navigate; receipt:() => void;
  reload:() => void; revision:number; stale:boolean; feed:GroundFeed; loseSession:() => void;
}
export function GroundStation(props:Props) {
  useStationTopic('ground');
  const { t } = useGroundText();
  const { feed,selection,choose } = props;
  const desk = feed.value;
  const choice = selection ?? (desk && firstChoice(desk)) ?? undefined;
  useEffect(() => {
    if (!selection && choice) choose(choice);
  },[selection,choice,choose]);
  if (!desk) return <div className="def-loading">
    <GroundSignal failure={feed.denied ? t.session : feed.error} retry={props.reload}/>
  </div>;
  if (!choice) return <SignalState area kind="empty">{t.emptyDesk}</SignalState>;
  return <Selected {...props} desk={desk} choice={choice}/>;
}

function Selected({ desk,choice,board,viewer,choose,reload,revision,feed,stale,receipt,loseSession }: Props & {desk:GroundDesk;choice:Selection}) {
  const { lang,t } = useGroundText();
  const { copy } = useCombatText();
  const id = choice.id;
  const home = choice.kind === 'world' ? desk.worlds.find(w => w.bodyId === id) : undefined;
  const carrier = choice.kind === 'ship' ? desk.carriers.find(c => c.shipId === id) : undefined;
  const ship = carrier && board.ships.find(s => s.id === carrier.shipId);
  const operation = choice.kind === 'operation' ? desk.operations.find(f => f.id === id) : undefined;
  const archive = choice.kind === 'operation' && !operation;
  const older = useDefenseFeed<GroundReading>(archive ? '/combat/ground/'+encodeURIComponent(id) : null,revision,0,viewer,loseSession);
  const front = operation ?? (archive && older.value?.id === id ? older.value : undefined);
  const subject = home ?? front;
  const key = [viewer,choice.kind,id,carrier?.bodyId,carrier?.manifest?.id].join('/');
  const source = subject?.name ?? ship?.name ?? carrier?.name ?? t.tab;
  const due = front?.phase === 'fighting' && front.nextAt != null && front.nextAt <= desk.nowMs;
  const clock = useReadingTime(desk.nowMs);
  const deadline = front && (front.leaflet?.phase==='ready' ? front.nextAt : pendingTerms(front)?.dueAt);
  const outdated = feed.stale || archive || due || (deadline != null && deadline <= clock);
  const disabled = stale || outdated;
  const orders = useGroundOrders({viewer,board,desk,key,source,stale:disabled,choose,reload,loseSession});
  const entry = orders.entry ?? (subject ? editOrder(subject) : blankEntry());
  const form:Form = { board,desk,now:clock,entry,choose,ask:orders.ask,locked:disabled || orders.busy,
    frozen:outdated || orders.busy,
    edit:change => orders.update({...entry,...change}) };
  const failed = orders.notice?.error;
  const notice = orders.notice;
  const Icon = failed ? AlertTriangle : Check;
  const container = useRef<HTMLDivElement>(null);
  const lastKey = useRef<Element | null>(null);
  useEffect(() => {
    if (lastKey.current && !lastKey.current.isConnected && document.activeElement === document.body) {
      lastKey.current = null;
      container.current?.querySelector<HTMLElement>('.gd-heading h2')?.focus();
    }
  });
  if (older.denied) return <GroundSignal failure={t.session} retry={reload}/>;
  return <>
    {feed.error && <div role="alert" data-risk className="def-notice">
      <span>{feed.error}</span><button type="button" className="def-btn" onClick={reload}>{copy.retry}</button>
    </div>}
    {(orders.busy || notice) && <div className="def-notice gd-notice" data-risk={failed ? true : undefined}
      role={failed ? 'alert' : 'status'}>
      <Icon aria-hidden size={18}/>
      <span>{orders.busy ? copy.sending : notice && <>{notice.source} · {notice.done
        ? t.done[notice.done] : problemText(failed,lang,true) + ' ' + t.saved}</>}</span>
      {!orders.busy && <button className="def-btn def-icon" type="button" aria-label={copy.dismiss} onClick={orders.clear}>
        <X aria-hidden size={17}/></button>}
    </div>}
    <div className="def-grid gd-station" ref={container}
      onFocusCapture={event => { lastKey.current = event.target; }}
      onClickCapture={event => { lastKey.current = (event.target as Element).closest('button,summary,input'); }}>
      <Roster board={board} desk={desk} choice={choice} choose={choose}/>
      {home ? <Standing key={key} world={home} form={form}/>
        : front ? <Front key={key} front={front} form={form} receipt={board.groundAlert?.incident===id ? receipt : undefined}/>
        : carrier && ship ? <Transport key={key} carrier={carrier} ship={ship} {...form}/>
        : <div className="def-center-error def-lane">
          <GroundSignal failure={archive ? older.error : t.missing} retry={reload}/>
        </div>}
    </div>
    {orders.pending && <GroundReview pending={orders.pending} board={board} desk={desk} now={clock}
      stale={disabled} cancel={orders.cancel} accept={orders.accept}/>}
  </>;
}
