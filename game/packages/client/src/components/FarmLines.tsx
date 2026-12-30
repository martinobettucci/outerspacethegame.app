/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-114 | docs/DESIGN_SYSTEM_APP.md §14.202 | docs/MANUAL_PLAN.md §10.180 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.198 | docs/MANUAL_PLAN.md §10.176 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §5.1 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.150 | docs/MANUAL_PLAN.md §10.128 */
/**
 * The foods of a farm, one by line: what goes in, what comes out, what is
 * missing and whom it feeds best. The rates and the reasons come from the
 * server. Each order acts on one line and leaves the others alone.
 */
import { Pause, Play, Plus, Repeat2 } from 'lucide-react';
import { farmLineLimit, FOODS, RECIPES } from '@atg/shared';
import type { FarmLineReading, PlanetBuilding } from '../api';
import { InnerHelpMark } from '../codex/help';
import { weight } from '../i18n/displayUnits';
import { noTeam } from '../i18n/noTeam';
import { mealWords } from '../i18n/mealWords';
import { resourceName, type Language } from '../i18n/terms';
import { FoodValue } from './FoodValue';
import { ResourceIcon } from './InventoryVisuals';
import { OperationTimer } from './OperationTimer';
import './farmLines.css';

export interface FarmOrders {
  /** Opens the choice of a food for this line. A free line is the next one. */
  choose: (line: number, fitted: boolean) => void;
  switchLine: (line: number, on: boolean) => void;
}

type Tone = 'success' | 'warning' | 'idle';
export function lineState(line: FarmLineReading, others: boolean, lang: Language): { tone: Tone; text: string; note?: string } {
  const words = mealWords[lang].lines;
  if (line.readyAt) return { tone: 'warning', text: words.refit };
  if (!line.on) return { tone: 'idle', text: words.stopped };
  if (line.limiting === 'no_team') return { tone: 'warning', text: noTeam[lang].stop };
  const made = line.effBatchesPerDay ?? 0;
  if (line.limiting?.startsWith('input:')) {
    return made > 1e-6 ? { tone: 'warning', text: words.slowed }
      : { tone: 'warning', text: words.starved, note: others ? words.resumes : words.alone };
  }
  return made > 1e-6 ? { tone: 'success', text: words.working } : { tone: 'idle', text: words.idle };
}

export function FarmLines({ building, levelCap, lang, orders, timedAbove, known, sleeping }: {
  building: PlanetBuilding; levelCap: number; lang: Language; orders?: FarmOrders;
  /** The panel already shows the works of this farm with their countdown. */
  timedAbove?: boolean;
  /** The reason of a stop that the head of the panel already gives. */
  known?: string | null;
  sleeping?: boolean;
}) {
  const words = mealWords[lang].lines, lines = building.lines ?? [], limit = farmLineLimit(building.level);
  // A line can change while the farm stands: its works stop every line.
  const open = !!orders && building.status === 'active' && !building.condition?.repairDueAt;
  const spare = lines.length < FOODS.length;
  const said = (line: FarmLineReading) => (lines.length === 1 || (sleeping && known === 'no_team')) && !!known && line.limiting === known && !known.startsWith('input:');
  const busy = (line: FarmLineReading) => line.on && !line.readyAt && (line.effBatchesPerDay ?? 0) > 1e-6;
  return (
    <section className="farm-lines" aria-label={words.title} data-testid="farm-lines">
      <div className="ls-help-row">
        <strong>{words.title} <span>{words.room(String(lines.length), String(limit))}</span></strong>
        <InnerHelpMark topic="farm" />
      </div>
      {limit > 1 && <p className="ls-section-subtitle">{words.rule}</p>}
      <ol>
        {lines.map((line, i) => {
          const food = resourceName(lang, line.recipe), { inputs, outputs } = RECIPES[line.recipe];
          const state = lineState(line, lines.some((other) => other !== line && busy(other)), lang);
          const lacks = line.limiting?.startsWith('input:') ? line.limiting.slice(6) : null;
          const day = line.effBatchesPerDay ?? 0;
          const flow = (goods: object, named = true, share = 1) => Object.entries(goods).map(([good, tonnes]) => (
            <span key={good} className="farm-line__good" data-lacks={good === lacks || undefined}>
              <ResourceIcon resource={good} size={20} />
              {named && <span>{resourceName(lang, good)}{good === lacks && ` · ${day > 1e-6 ? words.short : words.missing}`}</span>}{day > 1e-6 && <> <b>{words.perDay(weight(lang, tonnes * day * share))}</b></>}
            </span>
          ));
          return (
            <li key={line.recipe} className="farm-line" data-food={line.recipe} data-use-target={'line:' + line.recipe} data-line={i} data-tone={state.tone}>
              <strong className="farm-line__name">{words.line(i + 1, food)}</strong>
              {!said(line) &&
                <p className="farm-line__state"><i className="farm-line__lamp" aria-hidden /> {state.text}</p>}
              {state.note && <p className="farm-line__note">{state.note}</p>}
              {line.readyAt && !timedAbove && <OperationTimer completesAt={line.readyAt} label={`${words.refit} · ${food}`} compact />}
              <dl className="farm-line__flows">
                <div><dt>{words.takes}</dt><dd>{flow(inputs, true, line.inputShare)}</dd></div>
                {/* The line already bears the name of what it makes. */}
                {day > 1e-6 && <div><dt>{words.gives}</dt><dd>{flow(outputs, false)}</dd></div>}
              </dl>
              <FoodValue food={line.recipe} lang={lang} />
              {open && !line.readyAt && (
                <div className="farm-line__keys">
                  <button type="button" className="ls-button" data-use-key aria-label={line.on ? words.stopName(food) : words.startName(food)}
                    onClick={() => orders.switchLine(i, !line.on)}>
                    {line.on ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />} {line.on ? words.stop : words.start}
                  </button>
                  {spare && (
                    <button type="button" className="ls-button" data-use-target="line-change" data-use-key aria-label={words.changeName(food)} onClick={() => orders.choose(i, true)}>
                      <Repeat2 size={14} aria-hidden /> {words.change}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {open && lines.length < limit && (
        <div className="farm-line__add" data-use-target="line-add">
          <button type="button" className="ls-button ls-button--block" data-use-key onClick={() => orders.choose(lines.length, false)}>
            <Plus size={14} aria-hidden /> {words.add}
          </button>
          <small>{words.addNote}</small>
        </div>
      )}
      {FOODS.slice(limit, farmLineLimit(levelCap)).map((food, i) => (
        <p key={food} className="farm-line__locked">{words.opens(String(limit + i + 1))}</p>
      ))}
    </section>
  );
}
