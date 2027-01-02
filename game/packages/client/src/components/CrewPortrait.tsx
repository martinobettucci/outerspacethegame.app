/** @spec docs/BACKLOG.md#O1-68 | docs/ASSET_PIPELINE.md §10.14 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { characterTerm, characterTitle } from '@atg/shared';
import { genderOf } from '../i18n/characterWords';
import { useLanguage } from '../i18n/session';
import { crewPicture, type CrewLook } from './crewPicture';

export interface CrewIdentity extends CrewLook { rarity?: string }

/** The picture of a character, named in the words of that person. */
export function CrewPortrait({ people, role, gender, face, rarity, size=52 }: CrewIdentity & { size?: number }) {
  const lang=useLanguage(),style=crewPicture({role,people,gender,face}),known=genderOf(gender);
  return <span className="atg-portrait" data-rarity={rarity} role="img"
    aria-label={[characterTitle(lang,known,people),characterTerm(lang,known,role),rarity&&characterTerm(lang,known,rarity)].filter(Boolean).join(' · ')}
    style={{ display:'inline-grid', placeContent:'center', width:size, height:size,
      flex:'0 0 '+size+'px', borderRadius:'6px', backgroundColor:'#0b141f',
      boxShadow:'inset 0 0 0 1px var(--rank-edge, #53718b)',...style }}>
    {!style && role.slice(0,1).toUpperCase()}
  </span>;
}
