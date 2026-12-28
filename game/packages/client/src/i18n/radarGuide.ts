/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
import { INTEL_TIER_DEVELOPMENT, INTEL_TIER_SILHOUETTE, INTEL_TIER_STRATEGIC, RADAR_QUIET_MINUTES } from '@atg/shared';

const quiet = RADAR_QUIET_MINUTES;
const minute = quiet === 1 ? 'minute' : 'minutes';
const en = {
  chart: 'An amber diamond marks a foreign ship. Select it to read the name and captain. A number groups nearby ships. Choose a name in the group or zoom in. You can also use the contact index with the keyboard. Open in Defense takes you to the same contact.',
  sight: 'The chart and Defense see the same ships, moving or stopped. A personal ship stays hidden. A friend broadcasting a position keeps a single beacon mark. Choose Radar reading on that beacon while it is in range. When the last radar loses the ship, its live reading closes. A separate broadcast can continue.',
  instrument: 'Select your world on the chart, or open Flight on your ship or probe. Beside the radar range, turn Warn me on or off. Only you can read and change the setting. Worlds start on, ships and probes off. The same defaults apply after a transfer. A stored instrument keeps your choice until it works again. A borrowed telescope gives sight without warnings.',
  groups: 'In Defense, open Radar watch. All worlds, All ships and All probes each change the whole group. If only some are on, press once to turn them all on and again to turn them all off. Turning on a watch is silent for ships already inside.',
  levels: `A local radar gives the ship’s name, captain and position. A telescope at level ${INTEL_TIER_SILHOUETTE} adds the heading, level ${INTEL_TIER_DEVELOPMENT} adds the estimated destination and level ${INTEL_TIER_STRATEGIC} shows cargo and equipment. Only the best instrument in range counts.`,
  entries: 'A bell on Defense and Reports signals a recent entry. In Reports, open a radar entry to see which instrument picked up the visitor, who owns it and where it crossed the rim. A formation entering together has a single line with its count. Show the crossing on the chart takes you to the recorded place, even if the ship has gone.',
  silence: `The watch runs while you are away. A ship must come from outside all your active watches. Stopping or moving between overlapping circles stays quiet. Captains with an open channel to you and members of your faction raise no warning. After an entry the same ship stays quiet for ${quiet} game ${minute}.`,
  cargo: 'A ship’s cargo can be read from its amber diamond when the telescope is strong enough. Open the radar reading to tell the goods in the hold from the equipment in use.',
};
const fr: typeof en = {
  chart: 'Un losange ambré indique un vaisseau étranger. Sélectionnez-le pour lire son nom et celui du capitaine. Un nombre regroupe les vaisseaux proches. Choisissez un nom dans le groupe ou zoomez. Au clavier, utilisez l’index des contacts. Ouvrir dans Défense mène au même contact.',
  sight: 'La carte et Défense montrent les mêmes vaisseaux, en vol ou à l’arrêt. Le vaisseau personnel reste caché. Un ami qui émet garde une seule balise. Tant qu’il est à portée, ouvrez le Relevé radar depuis cette balise. Quand le dernier radar perd le vaisseau, le relevé se ferme. La balise peut continuer à émettre.',
  instrument: 'Sur la carte, choisissez votre monde ou ouvrez Vol sur votre vaisseau ou votre sonde. À côté de la portée radar, réglez Me prévenir. Vous seul pouvez lire et modifier ce choix. La veille commence active sur les mondes et coupée sur les vaisseaux et les sondes. Ces mêmes réglages reviennent lors d’un changement de propriétaire. Un appareil rangé garde votre choix jusqu’à sa remise en service. Un télescope emprunté donne la vue sans les alertes.',
  groups: 'Dans Défense, ouvrez Veille radar. Tous les mondes, Tous les vaisseaux et Toutes les sondes règlent chaque groupe en une fois. Si une partie seulement est active, appuyez pour tout activer, puis de nouveau pour tout couper. Activer la veille ne signale aucun vaisseau déjà à portée.',
  levels: `Un radar local indique le nom du vaisseau, son capitaine et sa position. Un télescope de niveau ${INTEL_TIER_SILHOUETTE} ajoute le cap. Le niveau ${INTEL_TIER_DEVELOPMENT} ajoute la destination estimée, le niveau ${INTEL_TIER_STRATEGIC} révèle la cargaison et les équipements. Le meilleur instrument à portée fait foi.`,
  entries: 'Une cloche sur Défense et Rapports signale une entrée récente. Dans Rapports, ouvrez une entrée radar pour lire quel instrument a repéré le vaisseau, à qui il appartient et où il a franchi la limite. Une formation qui entre ensemble tient sur une ligne avec son effectif. Voir le point d’entrée sur la carte vous ramène au lieu du passage, même si le vaisseau est parti.',
  silence: `La veille continue en votre absence. Un vaisseau doit venir de l’extérieur de tous les cercles surveillés. S’arrêter ou passer d’un cercle à l’autre sans sortir ne déclenche rien. Les capitaines avec qui vous avez un canal ouvert et les membres de votre faction ne déclenchent aucune alerte. Après une entrée, ce vaisseau reste silencieux pendant ${quiet} ${minute} de jeu.`,
  cargo: 'Si le télescope est assez puissant, le losange ambré du vaisseau donne accès à sa cargaison. Ouvrez le relevé radar pour distinguer les marchandises en soute des équipements en service.',
};
export const radarGuide = { en, fr };

export const radarBell = {
  en: 'New radar entry in Defense, Reports.',
  fr: 'Nouvelle entrée radar dans Défense, Rapports.',
};
