/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
import { ArrowDown, ArrowUp, Check, ListOrdered, X } from 'lucide-react';
import { BPS_BASE, GROUND, groundTaken, rollSize, type GroundContact } from '@atg/shared';
import { titleTerm } from '../../i18n/catalogue';
import { useCombatText } from '../copy';
import { controlText, moveSite, toggleSite, type Site } from './model';
import { Roll, useGroundText } from './Readings';

export function useSiteNames(contacts: GroundContact[]) {
  const { t,lang } = useGroundText();
  const { format } = useCombatText();
  const marked = new Map(contacts.map((c,index) =>
    [c.id,format.ordinal(index + 1) + ' · ' + format.grade(titleTerm(lang,c.key),c.level)]));
  return (id:string) => marked.get(id) ?? t.unknown;
}

export function Priority({ contacts, priority, label }: {
  contacts:GroundContact[]; priority:readonly string[]; label:string;
}) {
  const {t} = useGroundText();
  const name = useSiteNames(contacts);
  return <div className="gd-priority"><h3>{label}</h3>
    {priority.length ? <ol>{priority.map(id => <li key={id}>{name(id)}</li>)}</ol> : <p>{t.noPriority}</p>}
  </div>;
}

function Control({ site }: {site: Site}) {
  const { lang,t,count } = useGroundText();
  const { control, posted, lost } = site;
  const taken = control != null && groundTaken(control);
  return <>
    <div className="gd-control" data-taken={taken || undefined}>
      <span>{t.control}</span>
      <strong>{control == null ? t.unknown : controlText(control,lang) + ' · ' + (taken ? t.taken : t.contested)}</strong>
      {control != null && <span className="gd-meter" aria-hidden>
        <i style={{width:control * 100 / BPS_BASE + '%'}}/>
        <b style={{left:GROUND.threshold * 100 / BPS_BASE + '%'}}/>
      </span>}
    </div>
    <div className="def-head">
      {posted ? <details className="gd-post"><summary>{t.posted} · {count(rollSize(posted))}</summary>
        <Roll title={t.byTrade} first={[t.posted,posted]}/></details> : <span>{t.posted} · {t.unknown}</span>}
      <span>{t.losses} · {lost == null ? t.unknown : count(lost)}</span>
    </div>
  </>;
}

/** Keep contacts in the order of the survey. Changing a rank must not
 * move a focused key to another part of a long scroller. */
export function Sites({ contacts, priority, edit, readings, local, locked }: {
  contacts:Site[]; priority:string[]; edit?:(next:string[]) => void; readings?:boolean; local?:boolean; locked?:boolean;
}) {
  const { t } = useGroundText();
  const name = useSiteNames(contacts);
  const missing = priority.filter(id => !contacts.some(c => c.id === id));
  return <section className="def-stack gd-sites" aria-label={t.sites}>
    <h3 className="def-kicker"><ListOrdered size={17} aria-hidden/>{t.sites}</h3>
    {!contacts.length ? <p className="def-hint">{local ? t.noSites : t.blind}</p> : edit && <>
      <p>{t.firstSites}</p><p className="def-hint">{t.posting}</p>
    </>}
    {edit && missing.map(id => <div key={id} className="def-card" data-engaged>
      <p>{t.priority} {priority.indexOf(id)+1} · {t.lostSite}</p>
      <button type="button" className="def-btn" disabled={locked} onClick={() => edit(toggleSite(priority,id))}>
        <X aria-hidden size={16}/>{t.remove} · {priority.indexOf(id)+1}
      </button>
    </div>)}
    {contacts.map(c => {
      const index = priority.indexOf(c.id);
      const marked = index >= 0;
      const title = name(c.id);
      return <article className="def-card gd-site" key={c.id}>
        {edit ? <div className="gd-rank">
          <button type="button" className="def-btn" aria-pressed={marked}
            disabled={locked || (!marked && priority.length >= 500)}
            onClick={() => edit(toggleSite(priority,c.id))}>
            <span>{title}</span>
            {marked && <strong><Check size={15} aria-hidden/>{t.priority} {index+1}</strong>}
          </button>
          {marked && ([-1,1] as const).map(step => {
            const Icon = step < 0 ? ArrowUp : ArrowDown;
            const canMove = !!priority[index+step];
            return <button type="button" className="def-btn def-icon" key={step} disabled={locked}
              aria-disabled={!canMove} aria-label={(step<0?t.up:t.down) + ' · ' + title}
              onClick={() => { if (canMove) edit(moveSite(priority,c.id,step)); }}>
              <Icon size={18} aria-hidden/>
            </button>;
          })}
        </div> : <h3>{title}</h3>}
        {readings && <Control site={c}/>}
      </article>;
    })}
  </section>;
}
