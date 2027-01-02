/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-34 | docs/BACKLOG.md#O5-27 | docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §§14.150, 14.157, 14.191 */
/** What an industry makes: the product, the people, the pace and the forecast of the order. */
import { useMemo } from 'react';
import { Factory } from 'lucide-react';
import { GENERIC_MINE, isService, percentSign, settleShift } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { recipeName, term } from '../../i18n/catalogue';
import { colonyLabels } from '../../i18n/colonyLabels';
import { bestCrew } from '../serviceLevel';
import { formatMetric, formatPeople } from '../../i18n/displayUnits';
import { siteName } from '../../i18n/genericMine';
import { textFor } from '../../i18n/language';
import { panelWords } from '../../i18n/panelBlocks';
import type { Language } from '../../i18n/terms';
import { CrewSlider, shiftBudget } from '../CrewSlider';
import { EfficiencyCurve } from '../EfficiencyCurve';
import { FarmLines } from '../FarmLines';
import { afterMineWork, MineOutputs } from '../GenericMine';
import { Analog } from '../Hardware';
import { ResourceIcon } from '../InventoryVisuals';
import { useRefusedKey } from '../refusal';
import { ServiceReading } from '../ServiceReading';
import { previewShift, ShiftForecast } from '../ShiftForecast';
import { shiftCommand, useSavedDraft } from '../useSavedDraft';
import { routeResources } from '../route';
import { PanelBlock } from './PanelBlock';
import { limitWords, stopOf } from './PanelHead';
import type { PanelProps } from './panelProps';

/** What the building gives today, all goods together. */
function useOutput(world: PlanetDetail | undefined, id: string) {
  const shift = world?.shift;
  return useMemo(() => {
    const made = shift ? settleShift(shift).rates.flows.filter((flow) => flow.made && flow.source.kind === 'building' && flow.source.id === id) : [];
    return made.length ? made.reduce((sum, flow) => sum + flow.tPerDay, 0) : null;
  }, [shift, id]);
}

function Product({ building, lang }: { building: PlanetBuilding; lang: Language }) {
  const legends = colonyLabels[lang], recipe = building.recipe!;
  return (
    <p className="panel-product">
      <span className="panel-product__icons" aria-hidden="true">
        {routeResources(recipe).map((resource) => <ResourceIcon key={resource} resource={resource} size={25} />)}
      </span>
      <strong>{recipe.startsWith('extract:') ? legends.extracting(term(lang, recipe.slice(8))) : legends.minting + ' ' + recipeName(lang, recipe)}</strong>
    </p>
  );
}

export function ProductionBlock({ sleeping, building, world, lang, levelCap, assigned, adults, farmOrders, onApply }: {
  sleeping?: boolean; building: PlanetBuilding; world?: PlanetDetail; lang: Language; levelCap: number;
  assigned: number; adults: number; farmOrders: PanelProps['farmOrders']; onApply: PanelProps['onApply'];
}) {
  const words = textFor(lang).planet;
  const generic = building.recipe === GENERIC_MINE.recipe;
  const converting = building.works?.kind === 'generic';
  const staffable = !generic && !converting;
  const [draft, setWorkforce] = useSavedDraft(building.workforce);
  // A local draft may outlive the end of the works. Never send it to the separator.
  const workforce = staffable ? draft : building.workforce;
  const [runPct, setRunPct] = useSavedDraft(building.runPct);
  const { limit, free } = shiftBudget(building.workforce, assigned, adults);
  const illegal = staffable && (!Number.isSafeInteger(workforce) || workforce < 0 || workforce > limit);
  const applyKey = useRefusedKey(illegal, workforce);
  const shift = converting && world?.shift ? afterMineWork(world.shift, building) : world?.shift;
  const preview = !illegal && shift
    ? previewShift(shift, building.id, { workforce, runPct }, world?.idle?.find((line) => line.buildingId === building.id))
    : undefined;
  const forecast = preview?.industries.find((line) => line.buildingId === building.id);
  const output = useOutput(world, building.id);
  const changed = workforce !== building.workforce || runPct !== building.runPct;
  const stop = stopOf(building);
  // A site under works makes nothing: its crew waits in a closed block.
  const working = !['constructing', 'demolishing', 'retooling'].includes(building.status);
  return (
    <PanelBlock id="make" icon={Factory} open={working} help={staffable ? building.lines ? 'farm' : 'shift' : 'separator'} target="pace" warn={!!stop || (staffable && free < 0)}
      figure={output === null ? staffable && building.workforce > 0 && formatPeople(lang, building.workforce)
        : panelWords[lang].perDay(formatMetric(lang, output, 'T', 2))}>
      {building.lines ? <FarmLines building={building} levelCap={levelCap} lang={lang} orders={farmOrders} known={stop} sleeping={sleeping}
        timedAbove={world?.orders?.some((work) => work.kind === 'retool' && work.subject?.hostId === building.id)} />
        : generic ? <MineOutputs ledger={world?.ledger} site={building} lang={lang} total={output ?? building.effBatchesPerDay ?? 0} />
        : building.recipe && !converting && building.status !== 'retooling' && <Product building={building} lang={lang} />}
      {isService(building.key) && <ServiceReading building={building} world={world} />}
      {staffable && (building.workforceU !== null || forecast) && (building.status === 'active' || workforce > 0) && (
        <EfficiencyCurve sleeping={sleeping} label={siteName(lang, building)}
          u={forecast?.workforceU ?? (workforce !== building.workforce && building.workforceOptimal > 0
            ? workforce / building.workforceOptimal : building.workforceU ?? 0)} />
      )}
      {staffable && <CrewSlider room="shift" fieldClass="production-workforce" value={workforce} edit={setWorkforce}
        current={building.workforce} assigned={assigned} adults={adults}
        best={building.workforceOptimal > 0 ? bestCrew(building, world?.population) ?? 0 : 0} />}
      <label className="ls-field" data-room-desk="pace">
        <span>{words.runPct} {runPct}{percentSign(lang)}</span>
        <Analog kind="horizontal" name={words.runPct} value={runPct} step={5} formatted={runPct + percentSign(lang)} onValue={setRunPct} />
      </label>
      {!illegal && world && (
        <ShiftForecast shift={shift ?? null} idle={world.idle ?? []} buildingId={building.id} order={{ workforce, runPct }}
          preview={preview} limit={limit} limitWords={(limiting) => limitWords(lang, limiting)} known={stop} shown={!!building.lines || generic} />
      )}
      <button ref={applyKey} type="button" className="ls-button ls-button--block" data-use-key data-preview={changed}
        disabled={illegal} onClick={() => onApply(shiftCommand(building, { workforce, runPct }))}>
        {words.apply}
      </button>
    </PanelBlock>
  );
}
