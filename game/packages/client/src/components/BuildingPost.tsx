/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/DESIGN_SYSTEM_APP.md §14.159 | docs/GAME_BOOK.md §12 */
import {
  BUILDING_POSTS, COMBAT, HABITAT, TERRAFORM_HOURS, breathesFromStock, buildingBonus, buildingPostSupply, runsAlone,
  characterTerm, competesForSpeciality, gateBuildHours, governancePrivileges, isService, pooledEffect,
  refusals, researchCostFactor, settleShift, specialityHails, specialityRoll, telescopeRangePc, term,
  type BuildingHolder, type Language,
} from '@atg/shared';
import { useState } from 'react';
import { ConfirmCheck } from './ConfirmCheck';
import { UserRound } from 'lucide-react';
import { api, type PlanetBuilding, type PlanetDetail } from '../api';
import { characterName, postEffect, postPercent, postRoles, postWords } from '../i18n/buildingPosts';
import { teamAdvice } from '../i18n/noTeam';
import { routeValue } from '../i18n/issuedNames';
import { panelWords } from '../i18n/panelBlocks';
import { useLanguage } from '../i18n/session';
import { ReviewBlock, SpendReview } from '../unlock/SpendReview';
import { CrewPortrait } from './CrewPortrait';
import { PanelBlock } from './panel/PanelBlock';
import './buildingPost.css';

export type PostPerson = Omit<BuildingHolder, 'supplied' | 'bonus'>;
interface Site { world: PlanetDetail; building: PlanetBuilding }
interface Reading extends Site { person: PostPerson }

const available = (b: PlanetBuilding) => b.status === 'active' && !b.condition?.abandoned && (b.condition?.hp ?? 1) > 0;

/** Run the same shift with the same hands, ingredients, storage and other holders.
 * Keep the personal figure distinct from the actual gain when a limit bites. */
function result(lang: Language, { building: b, world, person }: Reading, share: number) {
  const t = postWords[lang];
  const { shift } = world;
  if (!available(b) || !shift) return t.waiting;
  const supplied = b.holder?.supplied ?? buildingPostSupply(person.people, shift.world.stocks, breathesFromStock(world.climate));
  if (!supplied) return person.people === 'forged' ? t.asleep : t.hungry;
  const effect = BUILDING_POSTS[b.key]?.effect;
  if (!effect || !share) return null;
  const show = (n: number) => routeValue(Math.round(n * 100) / 100, lang);
  const change = (label: string, before: number, after: number, unit = '') =>
    label + ' · ' + show(before) + ' → ' + show(after) + unit;
  if (effect === 'batches') {
    if (b.limiting === 'no_team') return teamAdvice(lang, b.workforce);
    if (b.limiting === 'deposit_dry') return t.dry;
    if (b.recipe?.startsWith('extract:') && !(b.recipe.slice(8) in shift.world.deposits)) return t.trace;
    if (!shift.posts.some((p) => p.buildingId === b.id)) return t.quiet;
    const run = (postBonus: number) => settleShift({
      ...shift, posts: shift.posts.map((p) => p.buildingId === b.id ? { ...p, postBonus } : p),
    }).rates.industries.find((p) => p.buildingId === b.id)?.effBatchesPerDay ?? 0;
    const before = run(0), after = run(share);
    if (!after) return t.quiet;
    return change(t.now, before, after);
  }
  if (effect === 'storage') {
    const total = (postBonus: number) => settleShift({
      ...shift, services: shift.services.map((s) => s.id === b.id ? { ...s, postBonus } : s),
    }).crewed.storageCapT;
    return change(t.room, total(0), total(share), ' T');
  }
  const peers = world.buildings.filter((site) => site.id !== b.id && BUILDING_POSTS[site.key]?.effect === effect);
  const best = Math.max(0, ...peers.map((site) => site.holder?.bonus ?? 0));
  const level = Math.max(b.level, ...peers.filter(available).map((site) => site.level));
  if (isService(b.key) && pooledEffect(b.key)) {
    if (!b.holder && best >= share) return t.unchanged;
    if (best > share) return t.rival;
    const rate = b.service?.rate ?? 1;
    const compare = (label: string, measure: (rate: number) => number, unit: string) =>
      change(label, measure(rate * (1 + best)), measure(rate * (1 + share)), unit);
    if (effect === 'sight') return compare(t.reach, (r) => telescopeRangePc(level, r), ' pc');
    if (effect === 'support') return compare(t.reach, (r) => COMBAT.stationRadiiPc[level - 1]! * r, ' pc');
    if (effect === 'habitats') return compare(t.next, (r) => HABITAT.buildingDays / r, t.days);
    if (effect === 'cycles') return compare(t.next, (r) => TERRAFORM_HOURS / r, t.hours);
    if (effect === 'gates') {
      const industrial = governancePrivileges(world.tech.governingArchetypes).industrialDuration;
      return compare(t.next, (r) => gateBuildHours(industrial, r), t.hours);
    }
  }
  if (effect === 'studies') {
    const current = world.tech.researchCostFactor ?? 1;
    const price = researchCostFactor(world.tech.governingArchetypes, level * (b.service?.rate ?? 1), share);
    if (!b.holder && price >= current) return t.unchanged;
    if (price > current + 1e-9) return t.rival;
    return t.bill + ' ' + postPercent(lang, Math.min(price, current));
  }
  if (effect === 'hails' || effect === 'fee' || effect === 'limits') {
    const other = effect === 'hails' ? world.bestHails ?? 0
      : effect === 'fee' ? Math.max(best, ...world.governance.governors
        .filter((g) => g.role === 'merchant').map((g) => specialityRoll('merchant', g.statRolls)))
      : best;
    const own = effect === 'hails' ? specialityHails(share) : share;
    if (!b.holder && other >= own) return t.unchanged;
    if (other > own) return t.rival;
  }
  if (effect === 'units' || effect === 'arms') {
    if (!b.runPct) return t.quiet;
    if (!world.tech.maskAllowed.includes('military_district')) {
      return (effect === 'units' ? refusals.notices.militaryProductionRequiresMilitaristGovernment
        : refusals.notices.militaristGovernmentRequiredWeaponProduction)[lang];
    }
  }
  return null;
}

export function PostFigure({ building, person, world }: Reading) {
  const lang = useLanguage();
  const rule = BUILDING_POSTS[building.key];
  if (!rule) return null;
  const automatic = runsAlone(building.key, building.recipe);
  const share = automatic ? 0 : buildingBonus(building.key, person);
  const reading = automatic ? null : result(lang, { building, person, world }, share);
  return <span className="building-post__person">
    <CrewPortrait {...person} size={48} />
    <span>
      <strong>{characterName(person.id)}</strong>
      <span>{characterTerm(lang, person.gender, person.people)} · {characterTerm(lang, person.gender, person.role)} · {characterTerm(lang, person.gender, person.rarity)}</span>
      {!automatic && <b>{postEffect(lang, rule.effect, share)}</b>}
      {reading && <span data-testid="post-result">{reading}</span>}
    </span>
  </span>;
}

function PostReview({ building, world, person, refresh, close }: Reading & { refresh: () => Promise<void>; close: () => void }) {
  const lang = useLanguage(), t = postWords[lang];
  const [sure, setSure] = useState(false);
  const name = characterName(person.id);
  const [stale, mark] = useState(false);
  const changed = stale || !available(building) || !!building.holder || world.hibernation?.mode === 'sealed';
  return <SpendReview where={world.name} title={t.appoint(name, term(lang, building.key))} action={t.confirm}
    refusal={changed ? t.changed : null} confirmed={sure && !changed}
    pay={async () => {
      try {
        await api.assignBuildingPost(world.id, building.id, person.id);
      } catch (error) {
        mark(true);
        throw error;
      } finally {
        await refresh();
      }
    }} close={close}>
    <ReviewBlock wide title={t.work}>
      <PostFigure person={person} building={building} world={world} />
    </ReviewBlock>
    <ReviewBlock wide title={t.duty}>
      <p className="building-post__warning">{t.fate(name)}</p>
      <ConfirmCheck checked={sure} onChange={setSure} disabled={changed} />
    </ReviewBlock>
  </SpendReview>;
}

/** The list expands in place. The review has its own focus and state, apart
 * from the team's draft and the review of the next level. */
export function BuildingPost({ building, world, hand, refresh }: Site & {
  hand: PostPerson[] | null | undefined;
  refresh: () => Promise<void>;
}) {
  const lang = useLanguage(), t = postWords[lang];
  const [chosen, choose] = useState<PostPerson | null>(null);
  const [open, expand] = useState(false);
  const rule = BUILDING_POSTS[building.key];
  // A permanent appointment survives conversion. There is no new vacancy or bonus.
  if (!rule || (!building.holder && runsAlone(building.key, building.recipe))) return null;
  const score = (p: PostPerson) => buildingBonus(building.key, p, !world.shift
    || buildingPostSupply(p.people, world.shift.world.stocks, breathesFromStock(world.climate)));
  const candidates = hand?.filter((p) => rule.roles.includes(p.role)).sort((a, b) => score(b) - score(a)) ?? [];
  const holder = building.holder;
  return <PanelBlock id="post" icon={UserRound} figure={holder ? characterName(holder.id) : panelWords[lang].vacant}>
    <div className="building-post" data-testid="building-post">
    <h4>{holder ? t.held : t.empty} · {postRoles(lang, building.key)}</h4>
    {holder ? <PostFigure building={building} person={holder} world={world} /> : <>
      <span>{postEffect(lang, rule.effect)}</span>
      {world.hibernation?.mode === 'sealed' ? <span>{t.waiting}</span>
        : !available(building) ? <span>{t.inactive}</span>
        : hand === null ? <button className="ls-button" type="button" onClick={() => void refresh()}>{t.unavailable}</button>
        : hand === undefined ? <span role="status">{t.loading}</span>
        : !candidates.length ? <span>{t.none}</span>
        : <details onToggle={(e) => expand(e.currentTarget.open)}>
          <summary>{t.choose} ({candidates.length})</summary>
          {open && candidates.map((p) => <button key={p.id} type="button" className="building-post__choice"
            onClick={() => choose(p)}>
            <PostFigure building={building} person={p} world={world} />
            <span>{t.review}</span>
          </button>)}
        </details>}
    </>}
    {(competesForSpeciality(rule.effect) || rule.effect === 'limits') && <span>{t.best}</span>}
    {chosen && <PostReview person={chosen} building={building} world={world} refresh={refresh} close={() => choose(null)} />}
    </div>
  </PanelBlock>;
}
