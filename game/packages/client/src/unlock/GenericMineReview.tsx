/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
import { useMemo, useState } from 'react';
import { Pickaxe, TriangleAlert } from 'lucide-react';
import { BASIC_RESOURCES, GENERIC_MINE, gatherFlows, levelThreeMineCrew, percentSign, settleShift } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { MineOutputs, minePurpose, mineReason } from '../components/GenericMine';
import { FirstMineNotice } from '../components/FirstMineNotice';
import { freePosts } from '../components/teamWatch';
import { teamAdvice } from '../i18n/noTeam';
import { formatPeople } from '../i18n/displayUnits';
import { mineWords } from '../i18n/genericMine';
import { useLanguage } from '../i18n/session';
import { resourceName } from '../i18n/terms';
import { ReviewBlock, SpendReview, TimeBlock } from './SpendReview';
import { tonnes } from './unlockCopy';
import { forecastWorks, worksHours } from './worksForecast';

export function GenericMineReview({ world, site, scale, pay, close }: {
  world: PlanetDetail; site: PlanetBuilding; scale: number; pay: () => Promise<void>; close: () => void;
}) {
  const lang = useLanguage(), words = mineWords[lang];
  const [name, typeName] = useState('');
  const ore = site.recipe?.startsWith('extract:') ? site.recipe.slice(8) : null;
  const seam = world.deposits.find(d => d.resource === ore);
  const left = seam ? tonnes(seam.remainingT, lang, 'stock') : words.trace;
  const team = formatPeople(lang, site.workforce);
  const shift = world.shift;
  // Only the recipe changes. The same assignments can yield different
  // attendance if the new silicon lets a plant supply cells to the Forged.
  const [now, next] = useMemo(() => {
    if (!shift) return [null, null] as const;
    const posts = shift.posts.map(post => post.buildingId === site.id
      ? { ...post, recipe: GENERIC_MINE.recipe } : post);
    return [settleShift(shift), settleShift({ ...shift, posts })] as const;
  }, [shift, site.id]);
  const preview = next?.rates.industries.find(i => i.buildingId === site.id);
  const total = preview?.effBatchesPerDay ?? 0;
  const present = (reading: typeof next) =>
    formatPeople(lang, reading?.rateInput.industries.find(i => i.buildingId === site.id)?.workforce ?? 0);
  const rows = [
    [words.good, ore ? resourceName(lang, ore) : '—', words.all(BASIC_RESOURCES.length)],
    [words.perDay, tonnes(site.effBatchesPerDay ?? 0, lang), tonnes(Math.round(total * 100) / 100, lang)],
    [words.crew, team, team],
    [words.present, present(now), present(next)],
    [words.left, left, seam ? words.free(left) : left],
  ] as const;
  return (
    <SpendReview where={world.name} title={words.title} icon={<Pickaxe size={22} aria-hidden />}
      action={words.action} pay={pay} close={close} confirmed={name === world.name}
      refusal={mineReason(world, site, lang)} works={forecastWorks(world, 'mine', 'generic', { raised: site.id })}
      before={<>
        <ReviewBlock title={words.compare} wide part="mine-change">
          <p className="unlock-final"><strong>{words.permanent}</strong></p>
          <p>{minePurpose(lang)}</p>
          <p className="mine-crew">{words.rule(formatPeople(lang, levelThreeMineCrew(world.population)))}</p>
          {preview?.limiting === 'no_team' &&
            <p className="mine-refusal">{teamAdvice(lang, site.workforce, freePosts(world))}</p>}
          <table className="level-table">
            <thead><tr><th /><th scope="col">{words.now}</th><th scope="col">{words.after}</th></tr></thead>
            <tbody>{rows.map(([label, today, after]) =>
              <tr key={label}><th scope="row">{label}</th><td>{today}</td><td>{after}</td></tr>)}</tbody>
          </table>
          <p>{words.basis(site.runPct + percentSign(lang))}</p>
          <MineOutputs ledger={next ? gatherFlows(next.rates.flows) : undefined} site={site} lang={lang} />
        </ReviewBlock>
        <TimeBlock hours={worksHours(world.tech, 'generic')} scale={scale} note={words.stop} />
        <ReviewBlock title={words.cost} icon={<TriangleAlert size={16} aria-hidden />}>
          <p>{words.abandon}</p>
          <FirstMineNotice world={world} oreT={GENERIC_MINE.cost.ore} instalments recipe={GENERIC_MINE.recipe} />
        </ReviewBlock>
      </>}
    >
      <ReviewBlock title={words.confirm} wide part="mine-confirmation">
        <label className="mine-confirmation">
          {words.type(world.name)}
          <input type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} value={name}
            onChange={event => typeName(event.currentTarget.value)} />
        </label>
        {name && name !== world.name && <p className="mine-refusal" role="status">{words.mismatch}</p>}
      </ReviewBlock>
    </SpendReview>
  );
}
