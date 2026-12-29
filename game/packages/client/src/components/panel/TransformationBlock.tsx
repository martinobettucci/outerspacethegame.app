/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-111 | docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/DESIGN_SYSTEM_APP.md §14.197 */
/** The last block: the next level or the limit of the world, the refit and the end of the building. */
import { useState } from 'react';
import { ChevronsUp, Dna, Repeat2, Shapes, Trash2 } from 'lucide-react';
import {
  ARTIFICIAL_LAND, BUILDINGS, ENGINE_TYPES, engineRecipe, GENERIC_MINE, resolveCost,
  type CostBundle, type EngineType,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { levelMark, term } from '../../i18n/catalogue';
import { tankLabel } from '../../i18n/displayUnits';
import { routeValue } from '../../i18n/issuedNames';
import { landLabels } from '../../i18n/landLabels';
import { textFor } from '../../i18n/language';
import { panelWords } from '../../i18n/panelBlocks';
import type { Language } from '../../i18n/terms';
import { worldLimitText } from '../../i18n/worldLimit';
import { FirstMineNotice } from '../FirstMineNotice';
import { ResourceCost } from '../InventoryVisuals';
import { canLevelUp, canRetool } from '../orderRules';
import { PanelBlock } from './PanelBlock';
import type { PanelProps } from './panelProps';

const costText = (cost: CostBundle, lang: Language) =>
  Object.entries(cost).map(([good, tons]) =>
    routeValue(tons as number, lang) + ' ' + term(lang, good === 'crystal_any' ? 'crystal' : good)).join(' + ');

/** The engine that this yard fits on the hulls to come. */
function EngineTooling({ fitted, lang, onRetoolRecipe }: {
  fitted?: EngineType; lang: Language; onRetoolRecipe: (recipe: string) => void;
}) {
  const words = textFor(lang).planet;
  const [chosen, choose] = useState<EngineType>(fitted ?? 'cold');
  return (
    <div className="panel-fields" data-use-target="recipe">
      <label className="ls-field">
        <span>{words.yardEngine}</span>
        <select className="ls-select" value={chosen} onChange={(event) => choose(event.target.value as EngineType)}>
          {ENGINE_TYPES.map((type) => <option key={type} value={type}>{tankLabel(lang, type)}</option>)}
        </select>
      </label>
      <p className="ls-section-subtitle">{words.yardEngineHint}</p>
      <button type="button" className="ls-button" data-room-desk="recipe" data-use-key disabled={chosen === fitted}
        onClick={() => onRetoolRecipe(engineRecipe(chosen))}>
        <Repeat2 size={14} aria-hidden /> {words.retool}
      </button>
    </div>
  );
}

export function TransformationBlock({ building, world, climate = 'temperate', levelCap, yardEngine, lang, onLevelUp, onRetool, onRetoolRecipe, onDemolish }: {
  building: PlanetBuilding; world?: PlanetDetail; climate?: PlanetDetail['climate'];
  /** The highest level that the building and its world allow. */
  levelCap: number;
  yardEngine?: EngineType; lang: Language;
} & Pick<PanelProps, 'onLevelUp' | 'onRetool' | 'onRetoolRecipe' | 'onDemolish'>) {
  // The works under way have their own keys, in their own block.
  if (building.works) return null;
  const words = textFor(lang).planet, said = panelWords[lang];
  const next = building.level + 1;
  const generic = building.recipe === GENERIC_MINE.recipe;
  // The land draws its limit from the size and climate of the world, never from its DNA.
  const worldLimit = levelCap < 3 && building.level >= levelCap && building.key !== ARTIFICIAL_LAND;
  const rises = !generic && building.level < levelCap;
  const ready = canLevelUp(building, levelCap);
  const cost = rises ? resolveCost(BUILDINGS[building.key].levelUpCost[(building.level - 1) as 0 | 1]!, climate) : null;
  const yard = building.key === 'shipyard';
  const refits = canRetool(building) && (yard ? !!onRetoolRecipe
    : !!BUILDINGS[building.key].batchesPerDayByLevel && !!onRetool && !generic && !building.lines);
  return (
    <PanelBlock id="change" icon={Shapes} help={refits ? 'retool' : undefined}
      figure={rises ? levelMark(lang, building.level) + ' → ' + levelMark(lang, next)
        : !generic && said.max(levelMark(lang, building.level))}>
      {rises && cost && (
        <div className="panel-fields" data-use-target="level">
          {ready && <ResourceCost cost={cost} size={22} />}
          {ready && <FirstMineNotice id="level-first-mine" world={world} instalments oreT={cost.ore ?? 0} />}
          <button type="button" className="ls-button" data-room-desk="level" data-use-key aria-describedby="level-first-mine"
            onClick={onLevelUp} disabled={!ready} title={ready ? costText(cost, lang) : words.constructing}>
            <ChevronsUp size={14} aria-hidden /> {words.levelUp} → {levelMark(lang, next)}
          </button>
        </div>
      )}
      {worldLimit && (
        <p className="ls-limiting-line" data-tone="success" data-world-limit>
          <Dna size={15} aria-hidden /> <span>{worldLimitText(lang, levelCap, building.key === 'farm')}</span>
        </p>
      )}
      {!rises && !generic && !worldLimit && <p className="ls-section-subtitle" data-last-level>{said.lastLevel}</p>}
      {refits && (yard
        ? <EngineTooling fitted={yardEngine} lang={lang} onRetoolRecipe={onRetoolRecipe!} />
        : <div data-use-target="recipe">
          <button type="button" className="ls-button ls-button--block" data-room-desk="recipe" data-use-key onClick={onRetool}>
            <Repeat2 size={14} aria-hidden /> {words.retool}
          </button>
        </div>)}
      <button type="button" className="ls-button ls-button--danger" onClick={onDemolish}
        disabled={building.status === 'demolishing' || building.status === 'occupied' || !!building.condition?.repairDueAt}>
        <Trash2 size={14} aria-hidden />
        {building.key === ARTIFICIAL_LAND ? landLabels[lang].dismantleLevel(levelMark(lang, building.level)) : words.demolish}
      </button>
    </PanelBlock>
  );
}
