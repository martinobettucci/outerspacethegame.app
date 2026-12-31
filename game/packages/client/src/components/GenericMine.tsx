/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
import { useId } from 'react';
import { Pickaxe } from 'lucide-react';
import {
  BASIC_RESOURCES, GENERIC_MINE, TRACE_MINING_T_PER_DAY, genericMineBlock, refusals,
  type Language, type ResourceId, type ResourceLedger, type ShiftInput,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { formatMetric } from '../i18n/displayUnits';
import { mineWords } from '../i18n/genericMine';
import { resourceName } from '../i18n/terms';
import { tonnes } from '../unlock/unlockCopy';
import { ResourceIcon } from './InventoryVisuals';
import { PanelBlock } from './panel/PanelBlock';
import '../styles/generic-mine.css';

export function mineReason(world: PlanetDetail, site: PlanetBuilding, lang: Language) {
  const taken = world.buildings.some(b => b.id !== site.id && (b.recipe === GENERIC_MINE.recipe || b.works?.kind === 'generic'));
  const reason = genericMineBlock(site, !!world.civil?.artificial, taken);
  return reason ? refusals.notices[reason][lang] : null;
}

// The old reservation lasts through the works, including school and standby.
// The review starts from an active post. During works draftShift adds the idle line.
export function afterMineWork(shift: ShiftInput, site: PlanetBuilding): ShiftInput {
  const posts = shift.posts.map(post => post.buildingId === site.id
    ? { ...post, workforce: 0, postBonus: 0, recipe: GENERIC_MINE.recipe } : post);
  return { ...shift, posts, assigned: Math.max(0, shift.assigned - site.workforce) };
}

export const minePurpose = (lang: Language) => mineWords[lang].purpose(
  BASIC_RESOURCES.length, tonnes(TRACE_MINING_T_PER_DAY, lang), tonnes(GENERIC_MINE.totalPerDay, lang));

/** The review already gives the total in its comparison. */
export function MineOutputs({ ledger, site, lang, total }: {
  ledger?: ResourceLedger; site: PlanetBuilding; lang: Language; total?: number;
}) {
  const words = mineWords[lang];
  const made = (good: ResourceId) => ledger?.[good]?.made.find(line =>
    line.source.kind === 'building' && line.source.id === site.id)?.tPerDay ?? 0;
  const amount = (t: number) => formatMetric(lang, t, 'T', 2);
  return (
    <section className="mine-yield" aria-label={words.name}>
      {total === undefined ? <strong>{words.daily}</strong> : <p><strong>{words.perDay}</strong><b>{amount(total)}</b></p>}
      <ul className="mine-outputs">
        {BASIC_RESOURCES.map(good => (
          <li key={good}>
            <ResourceIcon resource={good} size={20} decorative />
            <span>{resourceName(lang, good)}</span>
            <b>{amount(made(good))}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MineOrder({ world, site, lang, ask }: {
  world: PlanetDetail; site: PlanetBuilding; lang: Language; ask: () => void;
}) {
  const id = useId(), words = mineWords[lang];
  const reason = mineReason(world, site, lang);
  return (
    <PanelBlock id="generic" icon={Pickaxe} target="generic">
      <div className="mine-order">
      <p>{minePurpose(lang)}</p>
      <ul className="mine-outputs" aria-label={words.cost}>
        {Object.entries(GENERIC_MINE.cost).map(([key, amount]) => (
          <li key={key}>
            <ResourceIcon resource={key} size={20} decorative />
            <span>{resourceName(lang, key)}</span><b>{tonnes(amount, lang)}</b>
          </li>
        ))}
      </ul>
      {reason && <p className="mine-refusal" id={id}>{reason}</p>}
      <button type="button" className="ls-button ls-button--block" aria-haspopup="dialog"
        data-testid="generic-mine-review" data-use-key disabled={!!reason} aria-describedby={reason ? id : undefined} onClick={ask}>
        <Pickaxe size={16} aria-hidden /> {words.review}
      </button>
      </div>
    </PanelBlock>
  );
}
