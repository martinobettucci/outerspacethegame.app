/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @spec docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §11.4 | docs/DESIGN_SYSTEM_APP.md §14.116 | docs/MANUAL_PLAN.md §10.97 */
/** The recruit of the pod just opened, with what the pod cost. */
import { characterTerm, type Gender, type NpcRole, type People, type Rarity, type ResourceId } from '@atg/shared';
import { CrewPortrait } from '../components/CrewPortrait';
import { SpecialityLines } from '../components/SpecialityLines';
import { formatWatch } from '../i18n/displayUnits';
import { useText } from '../i18n/language';
import { ofGood, RARITY_COLOR, tonnes } from './figures';

export interface Recruit {
  role: NpcRole;
  rarity: Rarity;
  people: People;
  gender: Gender;
  face: number;
  statRolls: Record<string, number>;
  accountBoundUntil: string;
  paid: { tons: number; resource: ResourceId };
}

export function PodReveal({ lang, recruit }: { lang: 'en' | 'fr'; recruit: Recruit }) {
  const t = useText();
  const role = characterTerm(lang, recruit.gender, recruit.role);
  return (
    <article aria-label={role} className="pod-reveal">
      <div className="pod-reveal__portrait" aria-hidden="true">
        <CrewPortrait {...recruit} size={96} />
      </div>
      <div className="pod-reveal__body">
        <div className="pod-reveal__heading">
          <strong>{role}</strong>
          <span className="rarity-badge" style={{ color: RARITY_COLOR[recruit.rarity] }}>
            {characterTerm(lang, recruit.gender, recruit.rarity)}
          </span>
          <span className="pod-reveal__people">{characterTerm(lang, recruit.gender, recruit.people)}</span>
        </div>
        <SpecialityLines person={recruit} />
        <span className="pod-reveal__binding">
          {t.market.recruitPaid(tonnes(lang, recruit.paid.tons) + ' ' + ofGood(lang, recruit.paid.resource))} ·{' '}
          {t.market.recruitBoundUntil} {formatWatch(lang, Date.parse(recruit.accountBoundUntil), false)}
        </span>
      </div>
    </article>
  );
}
