/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @spec docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @spec docs/BACKLOG.md#O2-42 | docs/DAT.md §14.85 | docs/MANUAL_PLAN.md §10.85 */
/** Words of the discovery chapter. Every number arrives from the shared rules. */
import { WEATHER_TELESCOPE_LEVEL } from '@atg/shared';

export const discoveryCopy = {
  en: {
    title: 'Discovery & telescopes',
    journalTitle: 'Probe journal',
    journal: (opacity: string) =>
      `Select a probe on the chart and press Probe journal. Press again to close it. The newest readings come first. The faint marks and their names show where things were at the date given, at ${opacity} opacity. You cannot select them, hail them or set a course for them. Send a craft back within range to see what is there now. Live contacts appear as usual.`,
    journalLife: 'Every probe watches in flight and at rest, even while you are away. A return visit updates the last reading and keeps the first date. Storage or a cradle pauses the watch. You can read the journal from the cradle. Only the current holder can read the journal. It changes hands with the probe. If the probe runs out of fuel, is destroyed or is dismantled, its journal goes with it. Raising the pad changes only the probes you build later.',
    lead: 'Your chart holds what your worlds and craft can see now, and the views other Sovereigns lend you. A world that none of them covers leaves the chart. Your own worlds stay on it.',
    telescope: (base: number, step: number) =>
      `A colony sees ${base} pc around it on its own. An active telescope adds ${step} pc per level, and its blue sweep shows the radius on the chart. Select your world and press the range beside Local telescope to frame it. While a telescope is being built or raised, it adds nothing. From level ${WEATHER_TELESCOPE_LEVEL}, select a world in range and open Weather bulletin. A shared telescope works too. A short crew reduces range. Without a crew, or if coverage ends, the bulletin closes. Radar alone cannot give a forecast. Only the owner sees production.`,
    levelsLead: 'Select another world on the chart to open its card. The badge gives the level you reach, and each locked line names what is missing. The best single instrument that covers the world counts: levels do not add up. These readings apply to planets.',
    levels: [
      ['Level 1', 'Position, size, climate and ruler. Any cover gives it: a colony, a probe or the radar of a ship.'],
      ['Level 2', 'Tiles used, estimated population, spaceport access, market pairs and base offers. Takes a level 2 telescope.'],
      ['Level 3', 'Buildings and their state, powered defenses, which deposits are there, deaths and departures. Takes a level 3 telescope.'],
      ['Deep sight', 'Quality, tonnage left in each deposit and technology DNA.'],
    ],
    deep: (probe: number) =>
      `Deep sight takes a probe within ${probe} pc of the world, or a level 3 telescope with a scientific eye.`,
    science: (bonus: number) =>
      `A scientific voice on the telescope’s own world adds ${bonus} level, once: a Scientist governor, or your ship landed there if your politics are Scientific. See the Governance chapter.`,
    gear: 'Some ship equipment raises what a craft reads where it stands, or records a reading.',
    agingTitle: 'How knowledge ages',
    aging: 'The card shows the world as it is now, at the level you reach now. When your instruments lose range, the deeper lines lock again. A probe keeps its own dated journal.',
    scanPicture: (lasts: string, step: number) =>
      `A dated note on a survey sheet means that part comes from a deep scan. It shows the world as it was when the pulse ended, with its date and age, and never a later change. What your instruments see now always comes first. A pulse takes ${lasts} and reaches intel step ${step} at most. A new pulse on the same world replaces the picture. An older scan without a picture says so.`,
    copies: 'A scan report is different: it keeps the day it was taken and never changes. A lent view stays current and ends when it is withdrawn. Both travel through Comms, under Charts. See the Comms & diplomacy chapter for their terms and price.',
    radarTitle: 'Ship radar',
    radar: (ship: number, probe: number) =>
      `Select a ship to see its radar on the chart: a solid blue circle with a turning beam, usually ${ship} pc around the hull. A simple probe reaches ${probe} pc. Some equipment extends the circle. Under Flight, press the range in parsecs to frame it. While a ship is docked aboard a carrier, it has no radar and reveals nothing of its own.`,
    radarWay:
      'The circle travels with the ship. Every ship shows the worlds inside its circle, in flight and at rest. When the last instrument loses sight of a world, it leaves the chart and its card closes. A ship docked aboard a carrier shows no circle: the carrier watches for other ships. Dashed circles are different: they show the limits of fuel and supplies. If you reduce motion, the beam rests and the circle stays.',
    signals: 'The Defense & conquest chapter explains what a ship contact tells you. To hail a world or a ship you can see, turn to Comms & diplomacy.',
    probes: (range: number) =>
      `Select your colony on the chart and order a probe. The telescope and tanker designs carry a level 1 telescope that sees ${range} pc, in flight too. A world has one pad. On the colony view, tap or click its service pier at the edge of the island to open the pad. Its level sets how many probes it starts over the last game day, and a short crew lowers that figure. Losing a probe does not refund its place. The pad level controls which designs you can build. Open Fleet to inspect the scout, telescope or tanker. Look for the telescopic mirror, the high-gain dish and, on the tanker, the jointed fuel boom and twin tanks. Set the order of its reserves before you leave. Hovering also consumes fuel.`,
    exact: {
      intro: 'Ranges and orders:',
      colony: 'Colony without telescope, pc',
      telescope: (level: number) => `Telescope level ${level}, pc`,
      ship: 'Ship radar, pc',
      probe: 'Simple probe radar, pc',
      pads: (level: number) => `Probe orders per rolling game day, pad level ${level}, full crew`,
    },
  },
  fr: {
    journalTitle: 'Journal de la sonde',
    journal: (opacity: string) =>
      `Sur la carte, sélectionnez une sonde et appuyez sur Journal de la sonde. Appuyez à nouveau pour le fermer. Les relevés les plus récents viennent en premier. Les silhouettes et leurs noms, à ${opacity} d’opacité, indiquent la position à la date du relevé. Vous ne pouvez ni les sélectionner, ni les appeler, ni les choisir comme destination. Renvoyez un appareil à portée pour voir ce qui s’y trouve aujourd’hui. Les contacts en vue s’affichent comme d’habitude.`,
    journalLife: 'Chaque sonde observe en vol et à l’arrêt, même en votre absence. Un nouveau passage remplace le dernier relevé et garde la date du premier. En entrepôt ou dans un berceau, la veille s’arrête. Vous pouvez lire le journal depuis le berceau. Seul le propriétaire actuel peut lire le journal. Il change de mains avec la sonde. Si elle tombe à court de carburant, est détruite ou démontée, son journal disparaît avec elle. Améliorer la rampe ne change que les sondes construites ensuite.',
    title: 'Découverte et télescopes',
    lead: 'Votre carte montre ce que vos mondes et vos appareils voient en ce moment, et les vues que d’autres souverains vous prêtent. Un monde que rien de cela ne couvre quitte la carte. Vos propres mondes y restent.',
    telescope: (base: number, step: number) =>
      `Seule, une colonie voit à ${base} pc. Un télescope actif ajoute ${step} pc par niveau, et son balayage bleu montre le rayon sur la carte. Sélectionnez votre monde et appuyez sur la portée à côté de Télescope local pour la cadrer. Pendant sa construction ou sa montée de niveau, le télescope n’ajoute rien. Dès le niveau ${WEATHER_TELESCOPE_LEVEL}, sélectionnez un monde à portée et ouvrez Bulletin météo. Un télescope partagé convient aussi. Une équipe réduite limite la portée. Sans équipe ou si la couverture cesse, le bulletin se ferme. Le radar seul ne donne pas les prévisions. Seul le propriétaire voit la production.`,
    levelsLead: 'Sélectionnez un autre monde sur la carte pour ouvrir sa fiche. La pastille indique le niveau atteint, et chaque ligne verrouillée nomme ce qui manque. Le meilleur instrument qui couvre le monde compte à lui seul : les niveaux ne s’additionnent pas. Ces relevés concernent les planètes.',
    levels: [
      ['Niveau 1', 'Position, taille, climat et maître des lieux. Toute couverture le donne : une colonie, une sonde ou le radar d’un vaisseau.'],
      ['Niveau 2', 'Cases occupées, population estimée, accès au spatioport, paires de marché et offres de base. Demande un télescope de niveau 2.'],
      ['Niveau 3', 'Bâtiments et leur état, défenses alimentées, nature des gisements, décès et départs. Demande un télescope de niveau 3.'],
      ['Observation approfondie', 'Qualité, tonnage restant de chaque gisement et ADN technologique.'],
    ],
    deep: (probe: number) =>
      `L’observation approfondie demande une sonde à ${probe} pc au plus du monde, ou un télescope de niveau 3 doublé d’un regard scientifique.`,
    science: (bonus: number) =>
      `Une voix scientifique sur le monde du télescope ajoute ${bonus} niveau, une seule fois : un gouverneur Scientifique, ou votre vaisseau posé là si votre politique est Scientifique. Voir le chapitre Salle du conseil.`,
    gear: 'Certains équipements de vaisseau élèvent ce qu’un appareil lit sur place, ou enregistrent un relevé.',
    agingTitle: 'L’âge du savoir',
    aging: 'La fiche montre le monde tel qu’il est, au niveau que vous atteignez maintenant. Quand vos instruments perdent de la portée, les lignes détaillées se verrouillent de nouveau. La sonde garde son propre journal daté.',
    scanPicture: (lasts: string, step: number) =>
      `Une note datée sur une fiche de relevé indique que cette partie vient d’un scan profond. Elle montre le monde tel qu’il était à la fin de l’impulsion, avec sa date et son ancienneté, et jamais un changement ultérieur. Ce que vos instruments voient maintenant passe toujours en premier. Une impulsion dure ${lasts} et atteint au plus le palier de renseignement ${step}. Une nouvelle impulsion sur le même monde remplace l’image. Un scan ancien sans image le signale.`,
    copies: 'Un rapport de sondage est différent : il garde le jour de sa prise et ne change plus. Une vue prêtée reste à jour et cesse quand elle est retirée. Les deux passent par Communications, onglet Cartes. Voyez le chapitre Salon des ambassades pour leurs conditions et leur prix.',
    radarTitle: 'Radar de bord',
    radar: (ship: number, probe: number) =>
      `Sélectionnez un vaisseau pour voir son radar sur la carte : un cercle bleu continu où tourne un faisceau, en général à ${ship} pc autour de la coque. Une sonde simple porte à ${probe} pc. Certains équipements agrandissent le cercle. Dans Vol, appuyez sur la portée en parsecs pour la cadrer. Tant qu’un vaisseau est à quai à bord d’un transporteur, il n’a pas de radar et ne révèle rien par lui-même.`,
    radarWay:
      'Le cercle suit le vaisseau. Chaque vaisseau montre les mondes dans son cercle, en vol comme à l’arrêt. Quand le dernier instrument perd un monde de vue, il quitte la carte et sa fiche se ferme. Un vaisseau amarré à bord d’un porteur n’affiche pas de cercle : le porteur guette les autres vaisseaux. Les cercles en pointillés sont différents : ils montrent les limites du carburant et des vivres. Si vous réduisez les animations, le faisceau s’arrête et le cercle reste.',
    signals: 'Le chapitre Poste de défense explique ce qu’un contact vous apprend d’un vaisseau. Pour appeler un monde ou un appareil visible, voyez le chapitre Salon des ambassades.',
    probes: (range: number) =>
      `Pour observer de plus près, sélectionnez la colonie sur la carte et commandez une sonde. Les modèles télescope et ravitailleur portent un télescope de niveau 1 qui voit à ${range} pc, même en vol. Un monde a une seule rampe. Sur la vue de la colonie, touchez le ponton de service au bord de l’île ou cliquez dessus pour ouvrir la rampe. Son niveau fixe le nombre de sondes qu’elle lance sur le dernier jour de jeu, et un équipage réduit abaisse ce nombre. Une perte de sonde ne restitue pas son quota. Le niveau de la rampe détermine les modèles constructibles. Dans Flotte, inspectez l’éclaireur, le télescope ou le ravitailleur. Repérez le miroir, la parabole à haut gain et, sur le ravitailleur, la perche articulée et les deux réservoirs. Réglez la priorité des réserves avant le départ. Le vol stationnaire consomme aussi du carburant.`,
    exact: {
      intro: 'Portées et commandes :',
      colony: 'Colonie sans télescope, pc',
      telescope: (level: number) => `Télescope de niveau ${level}, pc`,
      ship: 'Radar de bord, pc',
      probe: 'Radar d’une sonde simple, pc',
      pads: (level: number) => `Commandes de sondes sur le dernier jour de jeu, rampe de niveau ${level}, équipage complet`,
    },
  },
} as const;
