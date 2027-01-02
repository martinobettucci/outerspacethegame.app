/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { PlanetBuilding } from '../api';
import { cropsOf } from '../scenes/three/crops';
import { plantRecipe } from '../scenes/three/siteActivity';
import { flightParts, flightTools, type FlightPart } from '../i18n/flightTools';
import { civicParts, civicTools, type CivicPart } from '../i18n/civicTools';
import { civicLevel, type CivicState } from '../scenes/three/architecture/civicWork';
import { yardParts, yardWords, type YardPart } from '../i18n/yardTools';
import { tradeParts, tradeTools, type TradePart } from '../i18n/tradeTools';
import { factoryParts, factoryTools, type FactoryPart } from '../i18n/factoryTools';
import { generatorParts, generatorTools, type GeneratorPart } from '../i18n/generatorTools';
import { serviceParts, serviceTools, type ServicePart } from '../i18n/serviceTools';
import { productionParts, productionTools, type MachinePart, type ProductionPart } from '../i18n/productionTools';
import type { Language } from '../i18n/terms';
import { waterParts, waterPlant, type WaterPart } from '../i18n/waterPlant';

interface Choice<P extends MachinePart = MachinePart> {
  lang: Language;
  selected?: MachinePart;
  choose(part?: P): void;
}

export function MachineTools({ building, lang, choose, selected, fit, civic }: Choice & {
  civic?: CivicState;
  building: PlanetBuilding; fit?: import('../scenes/three/architecture/yardOrders').YardFit;
}) {
  const { key, level } = building;
  const recipe = plantRecipe(building);
  if (key === 'waterworks')
    return <WaterTools lang={lang} level={level} recipe={recipe} selected={selected} choose={choose} />;
  const generator = generatorParts(key, level);
  if (generator) return <PartList<GeneratorPart> lang={lang} selected={selected} choose={choose}
    words={generatorTools[lang]} parts={generator} />;
  const flight = flightParts(key, level);
  if (flight) return <PartList<FlightPart> lang={lang} selected={selected} choose={choose}
    words={flightTools[lang]} parts={flight} />;
  const civil = civicParts(key, civicLevel(building), civic);
  if (civil) return <PartList<CivicPart> lang={lang} selected={selected} choose={choose}
    words={civicTools[lang]} parts={civil} />;
  const yard = yardParts(key, level, recipe, fit);
  if (yard) return <PartList<YardPart> lang={lang} selected={selected} choose={choose}
    words={yardWords(lang, fit)} parts={yard} />;
  const trade = tradeParts(key, level, recipe);
  if (trade) return <PartList<TradePart> lang={lang} selected={selected} choose={choose}
    words={tradeTools[lang]} parts={trade} />;
  const factory = factoryParts(key, level);
  if (factory) return <PartList<FactoryPart> lang={lang} selected={selected} choose={choose}
    words={factoryTools[lang]} parts={factory} />;
  const fitted = serviceParts(key, level);
  if (fitted) return <PartList<ServicePart> lang={lang} selected={selected} choose={choose}
    words={serviceTools[lang]} parts={fitted} />;
  if (key !== 'mine' && key !== 'farm') return null;
  const foods = cropsOf(building)?.map(c => c.food) ?? [];
  return <PartList<ProductionPart> lang={lang} selected={selected} choose={choose} words={productionTools[lang]}
    parts={productionParts(key, level, recipe, foods)} />;
}

export function WaterTools({ lang, level, recipe, selected, choose }:
    Choice<WaterPart> & { level: number; recipe: string | null }) {
  const words = waterPlant[lang];
  const parts = waterParts(level, recipe);
  return <PartList lang={lang} selected={selected} choose={choose} words={words} parts={parts} />;
}

/** The same names for a tap on a face and a selection with the keyboard.
 * The list occupies only one corner, leaving the camera controls free. */
function PartList<P extends MachinePart>({ lang, parts, words, selected, choose }: Choice<P> & {
  parts: P[];
  words: Record<P, readonly [string, string]> & { parts: string };
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, show] = useState<{ previous?: P }>();
  const list = useId();
  // Keep the highlight in the list. Free the selection so a second
  // touch of that same piece will bring back its description too.
  useEffect(() => { if (selected) show(undefined); }, [selected]);
  function toggle() {
    if (open) select(open.previous);
    else {
      show({ previous: current });
      choose();
    }
  }
  const actions = waterPlant[lang];
  const current = parts.find(id => id === selected);
  function select(part?: P) {
    choose(part);
    show(undefined);
    button.current?.focus({ preventScroll: true });
  }
  return (
    <div className="work-tools">
      <button ref={button} type="button" aria-expanded={!!open} aria-controls={open ? list : undefined}
        onClick={toggle}>{actions.key}</button>
      {open && (
        <div className="work-tools-list" id={list} role="group" aria-label={words.parts}>
          {parts.map(part => (
            <button key={part} type="button" aria-pressed={open.previous === part}
              onClick={() => select(part)}>{words[part][0]}</button>
          ))}
        </div>
      )}
      {!open && current && (
        <div className="work-tool">
          <div role="status"><strong>{words[current][0]}</strong>{words[current][1]}</div>
          <button type="button" onClick={() => select()} aria-label={actions.clear}><X size={16} aria-hidden /></button>
        </div>
      )}
    </div>
  );
}
