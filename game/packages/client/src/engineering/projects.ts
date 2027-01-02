/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import {
  CIVIL_LINES,
  CLIMATE_CRYSTAL,
  availableDelivery,
  climatePlan,
  outstanding,
  siteStock,
  type Contributions,
  type Programme,
  type ResourceBundle,
} from '@atg/shared';
import type { PlanetDetail } from '../api';
import { detailText } from '../i18n/problems';
import { resourceName, type Language } from '../i18n/terms';
import { titleTerm } from '../i18n/catalogue';

export function projectData(
  world: PlanetDetail,
  node: Programme,
  hull?: import('@atg/shared').HabitatProject,
  lang: Language = 'en',
) {
  const project = hull ?? world.civil.projects[node];
  const material: ResourceBundle = Object.fromEntries(
    Object.entries(world.stock).map(([id, line]) => [id, line.amount]),
  );
  const climate = CLIMATE_CRYSTAL[world.climate];
  const stock = siteStock(material, world.climate, world.colony.stored);
  const need = outstanding(project);
  // A yard records the agreed bill only. A research grant is an immediate transfer.
  const payable = hull ? need : availableDelivery(project, stock);
  const labels: Record<keyof Contributions, string> = {
    steel: resourceName(lang, 'steel_h'),
    cells: resourceName(lang, 'fuel_cells'),
    crystal: resourceName(lang, climate),
    cores: lang === 'fr' ? 'Colonisateurs' : 'Colonizers',
  };
  const lines = CIVIL_LINES.filter((k) => project.total[k] > 0);
  const blocked = node === 'terraformer' && !climatePlan(world.size, world.quality, world.civil).next;
  return { project, labels, lines, stock, need, payable, blocked, climate };
}
export const programmeTitle = (node: Programme, lang: Language) => titleTerm(lang, node);
export const lineUnit = (key: keyof Contributions) => (key === 'cores' ? '' : ' T');

/** Why the cabins cannot open, in the active language. */
export function cabinIssue(world: PlanetDetail, lang: Language): string | null {
  const survey = world.orbital?.cabins;
  return survey?.issue ? detailText(survey.detail, lang) ?? survey.issue : null;
}
