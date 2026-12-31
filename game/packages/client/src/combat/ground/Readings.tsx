/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
import { useMemo, type ReactNode } from 'react';
import { Clock3, UsersRound } from 'lucide-react';
import { PEOPLE_UNIT, TRADES, people, rollSize, type CombatShip, type TradeTargets } from '@atg/shared';
import { remainingPair } from '../../hooks/durations';
import { useGameClock } from '../../hooks/useGameClock';
import { formatWatch, peopleFieldName } from '../../i18n/displayUnits';
import { groundLabels } from '../../i18n/groundLabels';
import { useLanguage } from '../../i18n/session';
import { tradeLabels } from '../../i18n/tradeLabels';
import { useCombatText } from '../copy';
import { HullArt } from '../Instruments';
import { parseCall, validCount, type Counts } from './model';
import { combatCraft, placeTitle } from '../../scenes/whereabouts';

export function useGroundText() {
  const lang = useLanguage();
  return useMemo(() => ({
    lang, t:groundLabels(lang), names:tradeLabels[lang].names, count:(n:number) => people(n,lang),
  }),[lang]);
}

export function useReadingTime(now:number) {
  const clock = useGameClock();
  const received = useMemo(() => Date.now(),[now]);
  return now + Math.max(0,clock-received);
}

type Reading = { at:number; now:number; scale:number; label:string };

/** A single reading advances from its receipt, even on a paused or
 * accelerated calendar. The assault and its review share that work. */
export function When({ now, ...props }:Reading) {
  const current = useReadingTime(now);
  return <Deadline {...props} now={current}/>;
}

export function Deadline({ at, now, scale, label }:Reading) {
  const { lang,t } = useGroundText();
  const remaining = at - now;
  return <div className="gd-when">
    <strong><Clock3 size={16} aria-hidden />{label}</strong>
    <time dateTime={new Date(at).toISOString()}>{formatWatch(lang,at,true,false)}</time>
    <span>{remaining <= 0 ? t.resolving : remainingPair(remaining,scale,lang)}</span>
  </div>;
}

export function Facts({ pairs }: {pairs:[string,ReactNode][]}) {
  return <dl className="gd-facts">{pairs.map(([label,value]) =>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

export function ShipInfo({ ship, fleet }: {ship:CombatShip; fleet:readonly CombatShip[]}) {
  const { copy, format } = useCombatText();
  const lang = useLanguage();
  return <div className="def-subject gd-hull">
    <HullArt ship={ship} size={62}/>
    <div><strong>{ship.name}</strong>
      <span>{format.hull(ship)} · {placeTitle(combatCraft(ship), lang, fleet.map(combatCraft))}</span>
      <small>{format.integrity(ship.hp, ship.maxHp)} · {copy.crew} {format.numeric(ship.crew)}
        {' · '}{copy.fuel} {format.fuel(ship.fuel)}</small>
    </div>
  </div>;
}

export function Roll({ title, first, second }: {
  title:string; first:[string,TradeTargets]; second?:[string,TradeTargets];
}) {
  const { t,names,count } = useGroundText();
  return <table className="gd-table">
    <caption>{title}</caption>
    <thead><tr><th scope="col">{t.trade}</th><th scope="col">{first[0]}</th>
      {second && <th scope="col">{second[0]}</th>}</tr></thead>
    <tbody>{TRADES.map(k => <tr key={k}>
      <th scope="row">{names[k]}</th><td>{count(first[1][k])}</td>
      {second && <td>{count(second[1][k])}</td>}
    </tr>)}</tbody>
    <tfoot><tr><th scope="row">{t.total}</th><td>{count(rollSize(first[1]))}</td>
      {second && <td>{count(rollSize(second[1]))}</td>}</tr></tfoot>
  </table>;
}

export function CallFields({ available, entry, edit, load, readOnly }: {
  available?:TradeTargets; entry:Counts; edit:(counts:Counts) => void; load?:boolean; readOnly:boolean;
}) {
  const { lang,t,names,count } = useGroundText();
  const call = parseCall(entry);
  const caption = load ? t.take : t.call;
  const exceeds = call && available && TRADES.some(k => call[k] > available[k]);
  return <section className="def-card gd-entry">
    <h3 className="def-kicker"><UsersRound size={17} aria-hidden />{caption}</h3>
    <p>{t.counts}</p>
    <div className="gd-fields"><span>{t.trade}</span><span>{t.ready}</span><span>{caption}</span></div>
    {TRADES.map(k => {
      const wrong = !validCount(entry[k]) || !!(load && available && Number(entry[k]) > available[k]);
      return <label key={k} className="gd-fields">
        <span>{names[k]}</span><b>{available ? count(available[k]) : t.unknown}</b>
        <span className="people-field">
          <input type="text" inputMode="numeric" autoComplete="off" readOnly={readOnly}
            aria-label={peopleFieldName(lang,names[k])} aria-invalid={wrong || undefined}
            value={entry[k]} onChange={event => edit({...entry,[k]:event.currentTarget.value})}/>
          <i className="people-unit" aria-hidden>{PEOPLE_UNIT}</i>
        </span>
      </label>;
    })}
    <div className="gd-fields gd-sum"><strong>{t.total}</strong>
      <b>{available ? count(rollSize(available)) : t.unknown}</b><b>{call ? count(rollSize(call)) : '—'}</b>
    </div>
    {!call ? <p data-risk>{t.invalid}</p> : !load && exceeds && <p className="gd-warning">{t.exceeds}</p>}
  </section>;
}
