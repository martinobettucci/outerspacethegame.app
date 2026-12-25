/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import {
  CIVIL_LINES,
  CLIMATE_CRYSTAL,
  RESOURCES,
  availableDelivery,
  climatePlan,
  habitatManifest,
  outstanding,
  siteStock,
  type Contributions,
  type Programme,
  type ResourceBundle,
} from '@atg/shared';
import type { PlanetDetail } from '../api';
import type { Language } from '../i18n/terms';

export function projectData(
  world: PlanetDetail,
  node: Programme,
  hull?: import('@atg/shared').HabitatProject,
) {
  const project = hull ?? world.civil.projects[node];
  const material: ResourceBundle = Object.fromEntries(
    Object.entries(world.stock).map(([id, line]) => [id, line.amount]),
  );
  const climate = CLIMATE_CRYSTAL[world.climate];
  const stock = siteStock(material, world.climate, world.colony.stored);
  const need = outstanding(project);
  const payable = availableDelivery(project, stock);
  const labels: Record<keyof Contributions, string> = {
    steel: RESOURCES.steel_h.name,
    cells: RESOURCES.fuel_cells.name,
    crystal: RESOURCES[climate].name,
    cores: 'Colonizers',
  };
  const lines = CIVIL_LINES.filter((k) => project.total[k] > 0);
  const blocked = node === 'terraformer' && !climatePlan(world.size, world.quality, world.civil).next;
  return { project, labels, lines, stock, need, payable, blocked, climate };
}
export const programmeTitle = (node: Programme) =>
  node === 'terraformer' ? 'Terraformer' : 'Artificial planet yard';
export const lineUnit = (key: keyof Contributions) => (key === 'cores' ? '' : ' T');

/**
 * Why the cabins cannot open. The service words this survey in English only.
 * The same shared rule words it here, in the active language, from the same stock.
 */
export function cabinIssue(world: PlanetDetail, lang: Language): string | null {
  const survey = world.orbital?.cabins;
  if (!survey?.issue) return null;
  const stored = Object.fromEntries(Object.entries(world.stock).map(([key, store]) => [key, store.amount]));
  return habitatManifest(world.pyramid, stored, world.climate, lang).issue ?? survey.issue;
}
