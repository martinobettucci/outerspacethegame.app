/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
import { Flag } from 'lucide-react';
import { GROUND, LEAFLET, decideLeaflet, type GroundOrder, type GroundReading, type LeafletAnswer } from '@atg/shared';
import { pendingTerms, type Home } from './model';
import { reviewCheck, type Form } from './orders';
import { Deadline, Facts, useGroundText } from './Readings';

export function StandingReply({ home,form }: {home:Home; form:Form}) {
  const { t:{terms:t} } = useGroundText();
  const saved = home.instructions.leaflet;
  const draft = form.entry.leaflet ?? saved;
  return <section className="def-card">
    <h3 className="def-kicker"><Flag size={17} aria-hidden/>{t.standing}</h3>
    <div role="group" aria-label={t.standing} className="def-actions">
      {(['refuse','accept'] as const).map(value =>
        <button type="button" className="def-btn" key={value} aria-pressed={draft===value} disabled={form.frozen}
          onClick={() => form.edit({leaflet:value})}>{t.choice(value)}</button>)}
    </div>
    {draft === 'accept' && <p data-risk>{t.warning}</p>}
  </section>;
}

export function Transfer() {
  const { t:{terms:t} } = useGroundText();
  return <>
    <p>{t.transfer}</p>
    <Facts pairs={[[t.stores,t.stock],[t.ships,LEAFLET.ships]]}/>
    <p>{t.collect}</p>
  </>;
}

export function ReviewStanding({ choice }: {choice:GroundOrder['leaflet']}) {
  const { t:{terms:t} } = useGroundText();
  return <section className="hw-block">
    <strong>{t.standing} · {t.choice(choice)}</strong>
    {choice==='accept' && <><p data-risk>{t.warning}</p><Transfer/></>}
  </section>;
}

export function ReviewTerms({ answer,attack }: {answer?:LeafletAnswer; attack:boolean}) {
  const { t:{terms:t} } = useGroundText();
  if (answer==='refuse') return <p>{t.resume}</p>;
  if (answer==='counter') return <><p>{t.response}</p><p>{t.exit}</p></>;
  if (answer==='accept') return attack ? <p data-risk>{t.exit}</p> : <Transfer/>;
  return <>
    <Facts pairs={[[t.duration,LEAFLET.hours],[t.expiry,GROUND.hours]]}/>
    <p className="gd-warning">{t.cost}</p>
    <p>{t.pause}</p>
    <strong>{t.condition}</strong>
    <Transfer/>
  </>;
}

export function Leaflet({ front,form }: {front:GroundReading; form:Form}) {
  const { board,desk,ask,locked } = form;
  const { t:{terms:t,action} } = useGroundText();
  const { leaflet,side,id:operationId,version } = front;
  if (!leaflet) return null;
  const flag = <Flag size={18} aria-hidden/>;
  const attack = side==='attack';
  if (leaflet.phase==='ready') {
    const order = { action:'offer',operationId,version } as const;
    return attack && <button type="button" className="def-btn gd-commit" disabled={locked || !reviewCheck(order,board,desk)}
      onClick={() => ask(order)}>{flag}{action.offer}</button>;
  }
  const terms = pendingTerms(front);
  if (!terms) return leaflet.phase==='refused' && front.phase==='fighting' && <section className="def-card">
    <strong>{t.refused}</strong>{attack && <p>{t.closed}</p>}
  </section>;
  const counter = terms.phase==='countered';
  const reply = !!decideLeaflet(terms.phase,side);
  const silence = counter ? 'refuse' : front.instructions?.leaflet;
  const choices:LeafletAnswer[] = counter ? ['accept','refuse'] : ['accept','counter','refuse'];
  return <section className="def-stack gd-terms">
    <strong className="gd-warning">{flag}{reply ? t[terms.phase] : counter ? t.waitingAttack : t.waiting}</strong>
    <Deadline at={terms.dueAt} now={form.now} scale={desk.timeScale} label={t.due}/>
    {reply && <>
      {silence && <p data-risk={silence==='accept' || undefined}>{t.silence} · {t.choice(silence)}</p>}
      {choices.map(answer => {
        const order = {action:'answer',operationId,version,answer} as const;
        return <button type="button" key={answer} disabled={locked || !reviewCheck(order,board,desk)}
          className={'def-btn ' + (answer==='accept' ? 'def-danger' : answer==='counter' ? 'gd-commit' : '')}
          onClick={() => ask(order)}>{t.choice(answer,attack)}</button>;
      })}
    </>}
    <p>{t.pause}</p>
    {counter ? <p>{t.exit}</p> : <><strong>{t.condition}</strong><Transfer/></>}
  </section>;
}
