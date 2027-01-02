/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4 | docs/DESIGN_SYSTEM_APP.md §14.16 | docs/MANUAL_PLAN.md §4 */
import { siteName } from '../i18n/genericMine';
import { formatPeople } from '../i18n/displayUnits';
import { colonyLabels } from '../i18n/colonyLabels';
import type { Language } from '../i18n/terms';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { EFFICIENCY_MU, industryEfficiency, runsAlone } from '@atg/shared';

export type ShiftSample = Pick<
  PlanetBuilding,
  'key' | 'id' | 'status' | 'tileIndex' | 'workforce' | 'workforceOptimal'
> & Partial<Pick<PlanetBuilding, 'workforceU' | 'works' | 'recipe'>>;
export type Census = Pick<PlanetDetail, 'workforceAssignable' | 'planetEfficiency'> & {
  buildings: readonly ShiftSample[];
  demographics?: Pick<PlanetDetail['demographics'], 'onWorks' | 'onShift'>;
};

export const reservedPosts = (world: Pick<Census, 'buildings' | 'demographics'>) =>
  world.buildings.reduce((n, b) => n + (runsAlone(b.key, b.recipe) ? 0 : b.workforce), world.demographics?.onWorks ?? 0);

export function shiftScope(world: Census, lang: Language = 'en') {
  const legends = colonyLabels[lang];
  const crews = world.demographics?.onShift === 0 ? [] : world.buildings.filter(
    (b) => b.status === 'active' && !runsAlone(b.key, b.recipe) && b.workforceOptimal > 0,
  );
  const assigned = reservedPosts(world);
  const adults = world.workforceAssignable;
  const markers = crews.map((b) => {
    const u = b.workforceU ?? b.workforce / b.workforceOptimal;
    return {
      id: b.id,
      workers: b.workforce,
      u,
      e: industryEfficiency(u),
      name: siteName(lang, { ...b, recipe: b.recipe ?? null }) + (b.tileIndex === null ? '' : ' · ' + (b.tileIndex + 1)),
    };
  }).filter(marker => marker.e > 0);
  const average = markers.length ? world.planetEfficiency : null;
  const label =
    average === null ? legends.noShifts : Math.round(100 * average) + (lang === 'fr' ? ' %' : '%');
  const jobs = formatPeople(lang, assigned) + ' / ' + formatPeople(lang, adults);
  const shifts = markers
    .map((m) => m.name + legends.shiftPair(Math.round(m.u / EFFICIENCY_MU * 100), Math.round(m.e * 100)))
    .join('. ');
  return {
    markers,
    assigned,
    adults,
    average,
    label,
    jobs,
    description:
      legends.assignedReservations +
      ' ' +
      jobs +
      '. ' +
      legends.weightedShift +
      ' ' +
      label +
      '. ' +
      shifts,
  };
}
