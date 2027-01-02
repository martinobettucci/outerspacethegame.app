/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** What each people receives of each good against its need for a game day. */
import { breathesFromStock, emptyResidents, hasLivingResidents, headcount, PEOPLES, residentNeeds, type Climate, type People, type ResourceId } from '@atg/shared';
import { Droplets, UtensilsCrossed } from 'lucide-react';
import type { PlanetDetail } from '../api';
import { weight } from '../i18n/displayUnits';
import { needsLabels } from '../i18n/needsLabels';
import { peopleLabels } from '../i18n/peopleLabels';
import { censusOf } from './colonyCensus';
import { ResourceIcon } from './InventoryVisuals';
import { PEOPLE_ICONS } from './peopleIcons';
import './stackTable.css';

const GOODS = { meals: null, water: 'water', oxygen: 'oxygen', cells: 'fuel_cells', parts: 'silicon' } as const satisfies
  Record<string, ResourceId | null>;
type Column = keyof typeof GOODS;
interface Cell { need: number; got: number | null }

/** Exported for its test. Real meals come from the table of the peoples, the
 * other goods from the lines of the ledger. */
export function needCells(planet: PlanetDetail, who: People): Partial<Record<Column, Cell>> {
  const daily = residentNeeds({ ...emptyResidents(), [who]: censusOf(planet)[who] }, breathesFromStock(planet.climate as Climate), 0);
  const drawn = (good: ResourceId) => !planet.ledger ? null : (planet.ledger[good]?.used ?? [])
    .reduce((sum, line) => sum + (line.source.kind === 'people' && line.source.people === who ? line.tPerDay : 0), 0);
  const cells: Partial<Record<Column, Cell>> = {};
  if (who !== 'forged' && daily.food > 0) {
    const need = planet.peoples.needs.meals[who], served = planet.peoples.table.served[who];
    // The ration of whole residents, and the share of it really served.
    cells.meals = { need: daily.food, got: daily.food * (need > 1e-9 ? Math.min(1, served / need) : 1) };
  }
  for (const [column, need] of [['water', daily.water + daily.coolant], ['oxygen', daily.oxygen],
    ['cells', daily.cells], ['parts', daily.parts]] as const)
    if (need > 1e-12) cells[column] = { need, got: drawn(GOODS[column]) };
  return cells;
}

/** Under half a percent the cell would call a full ration short. */
export const isShort = ({ need, got }: Cell) => got !== null && got < need * 0.995;

export function NeedsTable({ planet, lang }: { planet: PlanetDetail; lang: 'en' | 'fr' }) {
  const words = needsLabels[lang], census = censusOf(planet);
  const rows = PEOPLES.filter(who => headcount(census[who]) > 0).map(who => ({ who, cells: needCells(planet, who) }));
  const columns = (Object.keys(GOODS) as Column[]).filter(column => rows.some(row => row.cells[column]));
  if (!columns.length) return null;
  const living = hasLivingResidents(census), Symbol = living ? UtensilsCrossed : Droplets;
  // A stopped chassis draws less of every good. Mark only what ran out.
  const shortages = !living ? planet.peoples.forged.shortages : undefined;
  const label = (column: Column) => !living && column === 'water' ? words.coolant : words.goods[column];
  return (
    <section className="hw-block needs" data-testid="needs">
      <h4 className="hw-block__title"><Symbol size={14} aria-hidden /> {living ? words.title : words.chassis}</h4>
      <p className="ls-window-note">{words.note}</p>
      <table className="stack-table">
        <thead><tr><th scope="col">{words.people}</th>
          {columns.map(column => <th key={column} scope="col">
            {GOODS[column] ? <ResourceIcon resource={GOODS[column]} size={20} decorative /> : <UtensilsCrossed size={18} aria-hidden />}{' '}
            {label(column)}
          </th>)}
        </tr></thead>
        <tbody>{rows.map(({ who, cells }) => {
          const Icon = PEOPLE_ICONS[who];
          return <tr key={who} data-people={who}>
            <th scope="row"><Icon size={15} aria-hidden /> {peopleLabels[lang].names[who]}</th>
            {columns.map(column => {
              const cell = cells[column];
              if (!cell) return <td key={column} data-label={label(column)} data-none><span>—</span></td>;
              const short = isShort(cell) && (!shortages || shortages.some(s => s.now && s.supply === column));
              return <td key={column} data-need={column} data-label={label(column)} data-short={short || undefined}>
                <span><b>{cell.got === null ? '—' : weight(lang, Math.min(cell.got, cell.need))}</b> / {weight(lang, cell.need)}
                  {short && <small> {words.short}</small>}</span>
              </td>;
            })}
          </tr>;
        })}</tbody>
      </table>
    </section>
  );
}
