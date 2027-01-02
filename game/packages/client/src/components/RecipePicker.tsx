/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.95 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P0.3 “Icon-first command deck” and §P2 “Industry”; docs/GAME_BOOK.md §9; docs/DESIGN_GUIDE.md §3.3/§5.1/§6; docs/DESIGN_SYSTEM_APP.md §5.1. */
/**
 * Choix de recette à la construction — canon GB §9 : « une industrie mint
 * exactement une chose », choisie en posant la carte.
 */
import { localeFor, term, titleTerm } from '../i18n/catalogue';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import {
  BASIC_RESOURCES,
  CLIMATE_CRYSTAL,
  isFood,
  recipesForBuilding,
  TRACE_MINING_T_PER_DAY,
  type BuildingKey,
} from '@atg/shared';
import { ArrowRight, Factory, Pickaxe, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import type { PlanetDetail } from '../api.js';
import { useText } from '../i18n/language';
import { weight } from '../i18n/displayUnits';
import { mealWords } from '../i18n/mealWords';
import { resourceName, type Language } from '../i18n/terms';
import { FoodValue } from './FoodValue';
import { ResourceIcon } from './InventoryVisuals.tsx';
import { useDialogFocus } from './useDialogFocus.ts';
import { HelpMark } from '../codex/help';
import '../styles/station-windows.css';

/** Where this world finds what a food needs: in store, in the ground, or nowhere.
 * @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.150 */
function InputsHere({ planet, inputs, lang }: { planet: PlanetDetail; inputs: readonly string[]; lang: Language }) {
  const words = mealWords[lang];
  return (
    <span className="food-inputs">
      <span>{words.here}</span>
      {inputs.map((good) => {
        const held = planet.stock[good]?.amount ?? 0, rate = planet.stock[good]?.ratePerDay ?? 0;
        const deposit = planet.deposits.find((d) => d.resource === good)?.remainingT ?? 0;
        const found = [
          ...(held >= 0.05 ? [words.stored(weight(lang, held))] : []),
          ...(rate >= 0.05 ? [words.arrives('+' + weight(lang, rate))] : []),
          ...(deposit > 0 ? [words.deposit(weight(lang, deposit))] : []),
        ];
        return (
          <span key={good} className="food-inputs__good" data-absent={!found.length || undefined}>
            <b>{resourceName(lang, good)}</b> {found.length ? found.join(' · ') : planet.orbital ? words.absent : words.traces}
          </span>
        );
      })}
    </span>
  );
}

export function RecipePicker({
  planet,
  building,
  retool = false,
  taken = [],
  onPick,
  onCancel,
}: {
  planet: PlanetDetail;
  building: BuildingKey;
  /** The building already works and will stop for the change. */
  retool?: boolean;
  /** Foods that this farm already grows on another line. */
  taken?: readonly string[];
  onPick: (recipe: string) => void;
  onCancel: () => void;
}) {
  const lang = usePanelLanguage();
  const legends = colonyLabels[lang];
  const tons = (value: number) => Math.round(value).toLocaleString(localeFor(lang));
  const t = useText();
  const dialogRef = useDialogFocus(onCancel);
  const options: {
    recipe: string;
    label: string;
    hint: string;
    inputs: string[];
    outputs: string[];
  }[] = [];

  if (building === 'mine' || building === 'crystal_extractor') {
    const depositByRes = new Map(planet.deposits.map((d) => [d.resource, d]));
    if (building === 'mine') {
      for (const res of BASIC_RESOURCES) {
        const dep = depositByRes.get(res);
        options.push({
          recipe: `extract:${res}`,
          label: `${legends.extract} ${term(lang, res)}`,
          hint: dep
            ? `${t.planet.recipeDeposit} ${tons(dep.remainingT)} T`
            : `${t.planet.recipeTrace.replace('2', String(TRACE_MINING_T_PER_DAY))}`,
          inputs: [],
          outputs: [res],
        });
      }
      // Gisements d'abord (les plus rentables), puis la trace.
      options.sort((a, b) => {
        const da = a.hint.startsWith(t.planet.recipeDeposit) ? 0 : 1;
        const db = b.hint.startsWith(t.planet.recipeDeposit) ? 0 : 1;
        return da - db;
      });
    } else {
      const crystal = CLIMATE_CRYSTAL[planet.climate];
      const dep = depositByRes.get(crystal);
      if (dep) {
        options.push({
          recipe: `extract:${crystal}`,
          label: `${legends.extract} ${term(lang, crystal)}`,
          hint: `${t.planet.recipeDeposit} ${tons(dep.remainingT)} T`,
          inputs: [],
          outputs: [crystal],
        });
      }
    }
  } else {
    for (const r of recipesForBuilding(building)) {
      if (r.extraction || taken.includes(r.id)) continue;
      // The name of the production, then the tonnes of one batch.
      const ins = Object.entries(r.inputs)
        .map(([res, q]) => `${q} T ${term(lang, res)}`)
        .join(' + ');
      const outs = Object.entries(r.outputs)
        .map(([res, q]) => `${q} T ${term(lang, res)}`)
        .join(' + ');
      options.push({
        recipe: r.id,
        label: Object.keys(r.outputs).map((res) => resourceName(lang, res)).join(' + '),
        hint: `${ins} → ${outs}`,
        inputs: Object.keys(r.inputs),
        outputs: Object.keys(r.outputs),
      });
    }
  }

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-label={t.planet.chooseRecipe}
      aria-modal="true"
      tabIndex={-1}
      className="hw-window-layer"
    >
      <div className="hw-window ls-recipe-modal">
        <header className="hw-window__header">
          <Factory size={22} aria-hidden />
          <div className="hw-window__name">
            <small>{legends.productionRouting}</small>
            <h3>{titleTerm(lang, building)}</h3>
            <p>{t.planet.chooseRecipe}</p>
          </div>
          <button type="button" className="hw-key" onClick={onCancel} aria-label={t.planet.cancel}>
            <X size={18} aria-hidden />
          </button>
        </header>

        <div className="hw-window__glass ls-recipe-list">
          {options.map((o) => (
            <button
              key={o.recipe}
              type="button"
              className="ls-recipe-option"
              onClick={() => onPick(o.recipe)}
            >
              {o.recipe.startsWith('extract:') ? (
                <Pickaxe size={18} aria-hidden />
              ) : (
                <Factory size={18} aria-hidden />
              )}
              <span className="ls-recipe-option__copy">
                <span className="ls-recipe-option__label">{o.label}</span>
                <span className="cmd-recipe-flow" aria-hidden="true">
                  {o.inputs.map((resource) => (
                    <ResourceIcon key={`in:${resource}`} resource={resource} size={22} />
                  ))}
                  {o.inputs.length > 0 && <ArrowRight size={12} />}
                  {o.outputs.map((resource) => (
                    <ResourceIcon key={`out:${resource}`} resource={resource} size={22} />
                  ))}
                </span>
                <span className="ls-recipe-option__hint">{o.hint}</span>
                {isFood(o.recipe) && <>
                  <FoodValue food={o.recipe} lang={lang} />
                  <InputsHere planet={planet} inputs={o.inputs} lang={lang} />
                </>}
              </span>
              <ArrowRight size={16} aria-hidden />
            </button>
          ))}
        </div>

        <footer className="hw-window__footer">
          {retool && <HelpMark topic="retool" />}
          <button
            type="button"
            className="hw-key"
            onClick={onCancel}
          >
            {t.planet.cancel}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
