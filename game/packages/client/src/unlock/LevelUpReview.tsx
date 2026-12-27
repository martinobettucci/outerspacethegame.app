/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §§14.139, 14.142 | docs/MANUAL_PLAN.md §10.121 */
import { ChevronsUp, Clock, Info, PauseCircle, Sparkles, Table2 } from 'lucide-react';
import {
  BUILD_HOURS_BY_LEVEL, BUILDINGS, levelChanges, purposeOf, resolveCost,
  type BuildingKey, type LevelGain, type LevelValue,
} from '@atg/shared';
import type { PlanetDetail } from '../api';
import { FirstMineNotice } from '../components/FirstMineNotice';
import { durationPair } from '../hooks/durations';
import { levelMark, term } from '../i18n/catalogue';
import { formatPeople } from '../i18n/displayUnits';
import { useLanguage } from '../i18n/session';
import { resourceName, type Language } from '../i18n/terms';
import { spendCopy } from './spendCopy';
import { ReviewBlock, SpendReview } from './SpendReview';
import { tonnes } from './unlockCopy';

export function levelFigure(value: LevelValue, row: string, lang: Language): string {
  const units = spendCopy[lang].units;
  const number = (n: number) => n.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 2 });
  switch (value.kind) {
    case 'count':
      return row === 'crew' ? formatPeople(lang, value.n) : number(value.n);
    case 'percent':
      return number(value.p) + '\u00a0%';
    case 'tonnes':
      return number(value.t) + '\u00a0' + units.t;
    case 'pc':
      return number(value.n) + '\u00a0' + units.pc;
    case 'hours':
      return number(value.h) + '\u00a0' + units.h;
    case 'docks':
      return `${value.s} / ${value.m} / ${value.l}`;
    case 'rooms':
      return `${value.s} / ${value.m} / ${value.l} · ${value.items}`;
    case 'flows':
      return Object.entries(value.flows)
        .map(([id, t]) => tonnes(t!, lang, 'stock') + ' ' + resourceName(lang, id as never))
        .join(', ');
  }
}

const gainText = (gain: LevelGain, lang: Language) =>
  gain.id === 'makes'
    ? spendCopy[lang].gain.makes(gain.items.map((key) => term(lang, key)).join(', '))
    : spendCopy[lang].gain[gain.id];

export function LevelUpReview({ world, buildingId, instalments, scale, pay, close }: {
  world: PlanetDetail;
  buildingId: string;
  /** The world has a line that pays constructions in steps. */
  instalments?: boolean;
  scale: number;
  pay: () => Promise<void>;
  close: () => void;
}) {
  const lang = useLanguage();
  const copy = spendCopy[lang];
  const building = world.buildings.find((b) => b.id === buildingId);
  if (!building || building.level >= 3) return null;
  const key = building.key as BuildingKey;
  const def = BUILDINGS[key];
  const from = building.level as 1 | 2;
  const to = (from + 1) as 2 | 3;
  const name = term(lang, key);
  const mark = levelMark(lang, to);
  const reading = levelChanges(key, from, {
    population: world.population,
    recipe: building.recipe,
    tiles: world.tiles,
    otherDistrictLevels: world.buildings
      .filter((b) => b.key === 'military_district' && b.status === 'active' && b.id !== buildingId)
      .reduce((sum, b) => sum + b.level, 0),
  });
  const cost = resolveCost(def.levelUpCost[from - 1]!, world.climate);
  const rule = def.politicsFromLevel;
  const governors = world.tech.governingArchetypes;
  const refusal = building.status !== 'active'
    ? copy.level.busy
    : to > (world.tech.maxLevel?.[key] ?? 3)
      ? copy.level.capped(mark)
      : rule && to >= rule.level && !(governors.length && governors.every((a) => a === rule.archetype))
      ? copy.level.government(term(lang, rule.archetype).toLocaleLowerCase(lang), mark)
      : null;
  const hours = BUILD_HOURS_BY_LEVEL[to - 1]! * (world.tech.worksFactor ?? 1);

  return (
    <SpendReview
      where={world.name}
      title={copy.level.title(name, mark)}
      action={copy.level.action(mark)}
      icon={<ChevronsUp size={22} aria-hidden />}
      cost={cost}
      held={(resource) => world.stock[resource]?.amount ?? 0}
      instalments={instalments}
      refusal={refusal}
      pay={pay}
      close={close}
      before={<>
        <ReviewBlock title={copy.about} icon={<Info size={15} aria-hidden />} wide>
          <p>{purposeOf('building', key, lang)}</p>
        </ReviewBlock>
        <ReviewBlock title={copy.level.table} icon={<Table2 size={15} aria-hidden />} wide>
          <table className="level-table">
            <thead>
              <tr>
                <th scope="col">{copy.level.figure}</th>
                <th scope="col">{copy.level.now(levelMark(lang, from))}</th>
                <th scope="col">{copy.level.next(mark)}</th>
              </tr>
            </thead>
            <tbody>
              {reading.rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{copy.rows[row.id]}</th>
                  <td>{levelFigure(row.from, row.id, lang)}</td>
                  <td>{levelFigure(row.to, row.id, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {reading.needsStaff && <p className="unlock-final">{copy.level.staff}</p>}
        </ReviewBlock>
        {reading.gains.length > 0 && (
          <ReviewBlock title={copy.level.gains} icon={<Sparkles size={15} aria-hidden />} wide>
            <ul>
              {reading.gains.map((gain) => <li key={gain.id}>{gainText(gain, lang)}</li>)}
            </ul>
          </ReviewBlock>
        )}
      </>}
    >
      <ReviewBlock title={copy.time} icon={<Clock size={15} aria-hidden />}>
        <p>{durationPair(hours * 3_600_000, scale, lang)}</p>
      </ReviewBlock>
      <ReviewBlock title={copy.meanwhile} icon={<PauseCircle size={15} aria-hidden />}>
        <p>
          {def.batchesPerDayByLevel ? copy.level.stopIndustry : copy.level.stopOther}
          {key === 'depot' ? copy.level.stopDepot : ''}
        </p>
      </ReviewBlock>
      <FirstMineNotice world={world} instalments={instalments} oreT={cost.ore ?? 0} />
    </SpendReview>
  );
}
