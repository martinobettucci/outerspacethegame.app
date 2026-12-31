/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O4-23 | docs/DESIGN_SYSTEM_APP.md §14.103 | docs/MANUAL_PLAN.md §10.146 */
import { BPS_BASE, BUILDINGS, GROUND, term, type BuildingKey } from '@atg/shared';

const pct = GROUND.threshold * 100 / BPS_BASE;
export const groundMail = {
  offered: ['Surrender requested', 'Reddition demandée',
    'Fire has stopped here. The defender can yield, ask for a withdrawal or refuse.',
    'Le feu cesse ici. La défense peut céder la planète, demander le retrait ou refuser.'],
  countered: ['Withdrawal requested', 'Retrait demandé',
    'The attacker can withdraw or refuse. The deadline stays the same.',
    'L’assaillant peut se retirer ou refuser. Le délai reste le même.'],
  refused: ['Terms refused', 'Accord refusé',
    'Fighting can resume. No more attacking parties can land.',
    'Le combat peut reprendre. Les assaillants ne peuvent plus débarquer de renforts.'],
  surrendered: ['World surrendered', 'Planète cédée',
    'Survivors join the colony. The former owner may collect one reserve ship if available.',
    'Les survivants rejoignent la colonie. L’ancien propriétaire peut récupérer un vaisseau en réserve s’il en avait un.'],
  withdrawn: ['Withdrawal agreed', 'Retrait accepté',
    'The defender keeps the world. The survivors ashore stay with the colony.',
    'La défense garde la planète. Les survivants à terre restent dans la colonie.'],
  approach: ['Civil on approach', 'Civil en approche',
    'A combat ship holds the corridor. The landing party is still aboard.',
    'Un vaisseau de combat tient le passage. Le groupe de débarquement est encore à bord.'],
  landed: ['Party ashore', 'Groupe à terre',
    'The ground assault has begun. Follow the reports for changes of control.',
    'L’assaut au sol commence. Suivez les changements de contrôle dans les rapports.'],
  relief: ['Relief ashore', 'Renforts à terre',
    'The reinforcements can take their posts at the next hour.',
    'Les renforts pourront rejoindre leurs postes à la prochaine heure de jeu.'],
  turned: ['Landing turned back', 'Descente interrompue',
    'The surviving passengers remain aboard. Check the transport before trying again.',
    'Les passagers survivants restent à bord. Vérifiez le transport avant de réessayer.'],
  wreck: ['Transport lost', 'Transport perdu',
    'Nobody aboard reached the ground.', 'Personne à bord n’a pu atteindre le sol.'],
  captured: ['Site taken', 'Bâtiment pris',
    `The attackers now control at least ${pct}% of this site.`,
    `Les assaillants contrôlent au moins ${pct} % de ce bâtiment.`],
  recovered: ['Site won back', 'Bâtiment repris',
    'The defenders have won back this site.', 'Les défenseurs ont repris ce bâtiment.'],
  majority: ['Ground threshold reached', 'Seuil de prise atteint',
    `The attackers hold at least ${pct}% of the sites. They must still hold them when control can pass.`,
    `Les assaillants tiennent au moins ${pct} % des bâtiments. Ils doivent encore les tenir au moment du transfert.`],
  minority: ['Ground threshold lost', 'Seuil de prise perdu',
    'The attackers no longer hold enough sites.', 'Les assaillants ne tiennent plus assez de bâtiments.'],
  taken: ['World taken', 'Monde conquis',
    'The colony changes hands. Survivors ashore join the population. Captured sites reopen in stages.',
    'La colonie change de main. Les survivants à terre rejoignent la population. Les bâtiments pris rouvrent progressivement.'],
  repelled: ['Assault repelled', 'Assaut repoussé',
    'The defenders keep the world. Survivors ashore join the population.',
    'Les défenseurs gardent la planète. Les survivants à terre rejoignent la population.'],
  lost: ['Ground force lost', 'Forces au sol perdues',
    'The colony was lost. Nobody on the ground survived.',
    'La colonie est perdue. Personne n’a survécu au sol.'],
  cancelled: ['Ground assault ended', 'Fin de l’assaut au sol',
    'The hold ends without a transfer. Survivors ashore stay with the colony.',
    'L’occupation prend fin sans transfert. Les survivants à terre restent dans la colonie.'],
} as const;

export type GroundNews = keyof typeof groundMail;

export function groundMessage(action: GroundNews, world: string, key?: BuildingKey) {
  const [title,, detail] = groundMail[action];
  const visible = key && (action === 'captured' || action === 'recovered');
  return { title: title + ' · ' + world, detail: visible ? term('en',key) + ' · ' + detail : detail };
}

/** The saved English receipt contains only the name already seen at this
 * edge. Translating an old report never looks up today's building. */
const names = new Map(Object.keys(BUILDINGS).map(key => [term('en',key),term('fr',key)]));
export function readGroundMessage(title: string, detail: string) {
  for (const [en,fr,text,translated] of Object.values(groundMail)) {
    if (!title.startsWith(en + ' · ')) continue;
    const label = fr + title.slice(en.length);
    if (detail === text) return { title: label, detail: translated };
    if (detail.endsWith(' · ' + text)) {
      const site = names.get(detail.slice(0,-text.length - 3));
      if (site) return {title:label, detail:site + ' · ' + translated};
    }
  }
}
