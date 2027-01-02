/** @spec docs/BACKLOG.md#O4-12 | docs/COMBAT.md §§4–5/14/23 | docs/DAT.md §14.52 | docs/DESIGN_SYSTEM_APP.md §14.72 | docs/MANUAL_PLAN.md §10.51 */
export function approachBriefing(fr: boolean, focused: boolean) {
  return fr
    ? {
        summary: 'Qui ouvre le feu ?',
        orbit: 'En orbite',
        duel: 'Vous pouvez attaquer les chasseurs avant le raid. Ceux qui restent peuvent défendre le site.',
        overflight: 'En survol',
        first:
          'Une batterie à portée peut ouvrir le feu sur ordre ou sur détection. Votre survol seul ne bombarde rien.',
        volley: 'À chaque salve',
        reply:
          'Un seul tireur par camp. Vaisseaux et batteries se relaient en défense. Les deux tirs partent ensemble.',
        objective: focused
          ? 'Les défenses alimentées interceptent vos tirs. Une fois la voie libre, le tir suivant vise le bâtiment choisi.'
          : 'Le raid s’arrête à la chute des défenses alimentées. En leur absence, vous visez un seul bâtiment exposé.',
        commitment: 'Aucun repli pendant le raid. Les occupants d’un bâtiment détruit périssent.',
      }
    : {
        summary: 'Who opens fire?',
        orbit: 'In orbit',
        duel: 'You may engage opposing ships first. Those still in orbit can defend the site.',
        overflight: 'On arrival',
        first:
          'A battery in range can open fire on command or on detection. Hovering alone starts no bombardment.',
        volley: 'Each volley',
        reply: 'One shooter per side. Ships and batteries take turns defending. Both shots fire together.',
        objective: focused
          ? 'Powered defenses take your fire first. Once they fall, the next shot targets the selected building.'
          : 'The raid ends when powered defenses fall. If none are present, you target one exposed building.',
        commitment: 'No withdrawal during a raid. Destroying a building kills its occupants.',
      };
}
