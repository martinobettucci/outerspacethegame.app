/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DESIGN_SYSTEM_APP.md §14.135 | docs/MANUAL_PLAN.md §10.118 */
import { DESCENT, type CombatShip } from '@atg/shared';
import { routeValue } from '../i18n/issuedNames';

/** The surface is deliberately not an input. A clear scope is not a clear path. */
export function landingRisk(fr: boolean, ship: Pick<CombatShip,'hp'|'descent'>) {
  const plan = ship.descent;
  if (!plan) return '';
  const hp = routeValue(Math.floor(ship.hp), fr ? 'fr' : 'en');
  const percent = (n: number) => Math.round(n * 100) + (fr ? ' %' : '%');
  const shots = DESCENT.bands.length - Number(plan.cover);
  const approach = plan.cover ? (fr ? 'Diversion : survol sans tir.' : 'Diversion: no hover shot.')
    : plan.shield ? (fr ? `Bouclier : dégâts réduits de ${percent(plan.shield)}.`
      : `Shield: ${percent(plan.shield)} less damage.`)
    : (fr ? `Sans préparation : demi-tour si le sol est défendu. Prévoyez un blindage de niveau ${DESCENT.armour} ou une diversion.`
      : `Unprepared: turn back if defended. Fit level ${DESCENT.armour} armour or draw fire with an escort.`);
  const exposure = !plan.prepared ? '' : fr ? ` Jusqu’à ${shots} tirs.` : ` Up to ${shots} shots.`;
  const pilot = plan.cover ? 0 : plan.hover;
  const crew = !pilot && !plan.landing ? '' : fr
    ? ` Équipage : ${percent(pilot)} de moins en survol, ${percent(plan.landing)} à la descente.`
    : ` Crew saves ${percent(pilot)} in hover, ${percent(plan.landing)} on descent.`;
  return fr
    ? `${hp} PV · Tirs possibles inconnus. ${approach}${exposure}${crew} Si le vaisseau est détruit, tout le monde à bord et toute la cargaison sont perdus.`
    : `${hp} HP · Incoming fire unknown. ${approach}${exposure}${crew} If destroyed, everyone aboard and all cargo are lost.`;
}
