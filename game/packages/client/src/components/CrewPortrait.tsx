/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { POD_ROLES, PEOPLES } from '@atg/shared';
import { titleTerm, term } from '../i18n/catalogue';
import { useLanguage } from '../i18n/session';

export interface CrewIdentity { role: string; people: string; rarity?: string }

export function portraitPosition({role, people}: CrewIdentity) {
  const pos = POD_ROLES.findIndex(r=>r===role);
  const family=PEOPLES.find(p=>p===people);
  if (!family || pos<0) return null;
  return {
    backgroundImage:'url(/generated/crew-'+family+'.webp)',
    backgroundSize:'300% 200%',
    backgroundPosition:(pos%3)*50+'% '+Math.floor(pos/3)*100+'%',
  };
}

/** Atlas coordinates follow the same six roles as the recruitment roll. */
export function CrewPortrait({ people, role, rarity, size=52 }: CrewIdentity & { size?: number }) {
  const lang=useLanguage(),style=portraitPosition({role,people});
  return <span className="atg-portrait" data-rarity={rarity} role="img"
    aria-label={[titleTerm(lang,people),term(lang,role),rarity&&term(lang,rarity)].filter(Boolean).join(' · ')}
    style={{ display:'inline-grid', placeContent:'center', width:size, height:size,
      flex:'0 0 '+size+'px', borderRadius:'6px', backgroundColor:'#0b141f',
      boxShadow:'inset 0 0 0 1px var(--rank-edge, #53718b)',...style }}>
    {!style && role.slice(0,1).toUpperCase()}
  </span>;
}
