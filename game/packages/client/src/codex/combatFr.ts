/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.103, 14.135 | docs/MANUAL_PLAN.md §10.146 */
/** @spec docs/BACKLOG.md#O4-25 | docs/DESIGN_GUIDE.md §10.1.1 | docs/DAT.md §14.151 | docs/MANUAL_PLAN.md §10.130 */
/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DESIGN_SYSTEM_APP.md §14.135 | docs/MANUAL_PLAN.md §10.118 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 | docs/MANUAL_PLAN.md §10.110 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O4-18 | docs/COMBAT.md §§2/4/5/9 | docs/DIPLOMACY.md §5 | docs/MANUAL_PLAN.md §§5/6 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import type { TextFields } from '../i18n/en';
import type { combatCopy } from './combatCopy';
import { routeValue } from '../i18n/issuedNames';

export const combatFr = {
  title: 'Défense et conquête',
  lead: 'Ouvrez Défense pour repérer les forces à portée. Suivez les vaisseaux proches dans Contacts, un engagement en cours dans Combats, les armes du monde dans Garnison et les échanges passés dans Rapports. Sur un écran étroit, descendez sous la liste pour lire la fiche de l’unité. Un grand tableau de dégâts défile de côté dans son cadre.',
  contacts:
    'Sélectionnez un vaisseau, puis une trace sur le radar ou un nom dans la liste. Appuyez plusieurs fois pour parcourir les vaisseaux au même endroit. Élargissez la carte pour voir les contacts lointains. Le cercle intérieur en surbrillance représente la portée réelle de vos armes.',
  theater:
    'Rencontre rapproche les deux modèles sélectionnés pour en faciliter l’observation. Lisez la distance en parsecs ou consultez le radar pour connaître leur séparation réelle. Glissez pour déplacer la vue. Maintenez Maj en glissant pour pivoter et incliner. Quand la caméra a le focus, les flèches déplacent la vue. Q et E la font pivoter. Page haut et Page bas règlent l’inclinaison, plus et moins le zoom. Début réinitialise la vue. Agrandir la rencontre ouvre une vue plus large. Échap revient aux instruments.',
  replay:
    'Dans Rapports, ouvrez une salve et sélectionnez la caméra à côté d’un impact. Revoir la salve montre cet échange, la riposte et les pertes. Un éclair signale un coup enregistré. Consultez le tableau des dégâts pour connaître le résultat exact. Un repère simple figure les cibles inconnues. Suspendre l’animation fige l’image. Les ordres continuent. Les écrans d’ordres et de déploiement indiquent la durée en jeu et le temps réel correspondant.',
  sight: (level: number) =>
    `Un balayage local identifie le visiteur. Une meilleure couverture télescopique révèle son cap, une destination estimée, puis un manifeste avec équipement, cargaison et état de la coque. Appelez le vaisseau pour ouvrir une conversation sans tirer. Un télescope de niveau ${level} qui couvre un champ de débris nomme tous les Souverains qui y ont largué du fret, jusqu’à la disparition du champ. Les épaves et les collectes n’ajoutent aucun nom à ce registre. Au-dessus d’une étoile, le même télescope identifie les vaisseaux collecteurs en activité et leurs propriétaires, même hors du balayage. La position indiquée est celle de l’étoile. Ce relevé ne donne ni verrouillage de tir ni niveau de réserve.`,
  shield:
    'Ouvrez le bouclier près des onglets pour consulter la zone de fondation et son état. Un appareil peut franchir sa limite en vol. Il s’expose en sortant et retrouve sa protection en revenant tant que le bouclier reste actif.',
  forfeiture:
    'Déclencher les hostilités, lancer un abordage ou forcer un atterrissage désactive votre bouclier fondateur. Commercer avec un autre souverain désactive les deux boucliers, même sans échange de matériaux. Le plafond de réception demeure jusqu’au terme de la période de fondation.',
  protectedSites:
    'Une nouvelle colonie bénéficie d’un délai de grâce contre le bombardement et l’occupation. Ses vaisseaux en vol stationnaire restent exposés à un blocus. Un monde natal encore lié ne peut être vendu ni conquis. Seul son fondateur peut le recoloniser pendant cette période. Le dernier monde natal résiste aussi à la conquête après la fin du lien.',
  sanctuary:
    'Un monde moyen ou grand devient un sanctuaire quand des diplomates occupent tous les sièges permanents et que son district diplomatique atteint le niveau maximal. Un souverain de passage ne peut pas remplir ces sièges. Le sanctuaire protège le sol et les quais autorisés. Les vaisseaux de combat ont besoin d’une autorisation explicite. Ceux qui restent en vol stationnaire sont toujours dans l’espace libre.',
  watch: 'Régler les ordres permanents',
  policies:
    'Une escorte extérieure peut riposter aux côtés d’un transporteur en mouvement. Un vaisseau à l’intérieur d’un quai reste hors du combat. Les relevés d’un petit chasseur indiquent si un OBS externe allié le couvre. Cette couverture suit le vaisseau qui la fournit, même en vol. Ouvrez Ordres, choisissez une réaction et une priorité puis Appliquer les ordres. Cessez le feu laisse le tir en commande manuelle. Riposte répond même à un ami. Escorte protège les alliés proches. Inconnus intercepte les visiteurs sans liaison ni alliance. Tous inclut les amis.',
  priority:
    'Tirs concentrés suit le contact choisi. Moins de PV et Attaque la plus forte redirigent chaque salve vers un adversaire admissible. Il faut assez de carburant et de personnel pour tirer. Une liaison de ravitaillement active neutralise les armes des deux vaisseaux.',
  attack:
    'Choisissez Engager. Avant de confirmer, ajoutez des vaisseaux proches sous Groupe d’assaut. Ouvrir le feu déclare la guerre. Tous les attaquants encore en état au début d’une manche tirent, même si la riposte les détruit. Consultez Rapports pour retrouver chaque tir, sa cible et ses dégâts.',
  escape:
    'Fuir en cas d’attaque demande une tentative automatique. Pendant un combat spatial, utilisez Demander le repli. Un défenseur survivant se dégage plus vite face à un poursuivant plus lent. L’initiateur reste engagé plus longtemps. Le repli libère le vaisseau sur place. Tracez une route pour quitter les lieux.',
  loss: 'Une coque à zéro entraîne l’équipage dans sa perte. Les survivants gardent leurs dégâts. Les débris peuvent endommager un autre voyageur qui traverse la zone. Les vaisseaux personnels sont immunisés. Une sonde peut être détruite mais ne peut ni aborder ni être abordée. Pendant un ravitaillement, le carburant déjà transféré reste chez le destinataire. La destruction d’un vaisseau emporte le carburant encore à bord.',
  units: 'Production et déploiement',
  district:
    'Dans Garnison, sélectionnez un monde puis ouvrez Production. Utilisez les ressources locales pour débloquer une carte d’unité. Le prix comprend déjà les économies de recherche de ce monde et correspond à celui de l’arbre de recherche. La vérification indique d’abord le prix, puis ce que coûtera chaque unité. Sous un gouvernement militariste, un district militaire doté de personnel construit les modèles jusqu’à son propre niveau. Chaque district a sa file indépendante. Le district se sert à mesure qu’il construit. Vous pouvez commander avec un stock vide et livrer ensuite ce qui manque. Un véhicule terminé rejoint d’abord un entrepôt privé actif, puis la réserve au sol. L’espace d’exposition public ne reçoit pas de livraison. Si la chaîne attend, déplacez une unité ou rendez un entrepôt privé. La commande payée reste dans la file.',
  deployment:
    'Dans Réserves, choisissez un véhicule puis Déployer. Un véhicule déjà entreposé se déploie plus vite. Une unité en position occupe des places en garnison sans utiliser de case de construction. L’hôte paie l’entretien en piles à combustible locales dès l’activation puis chaque jour de jeu. Une unité impayée reste sur place mais cesse de protéger les bâtiments. Le service réessaie à la prochaine échéance.',
  targets:
    'Sélectionnez une unité alimentée pour donner des ordres ou viser un visiteur. Chaque batterie conserve sa cible. Passez à Cessez le feu pour annuler son ordre de tir. Un tir manuel reste possible ensuite. La patrouille Inconnus vérifie à nouveau l’identité avant de tirer. Les tourelles visent les vaisseaux en vol stationnaire. Le canon orbital ne couvre que la bande intérieure. Les chars terrestres touchent les vaisseaux au sol ou en atterrissage forcé. Les chars antiaériens et polyvalents peuvent aussi viser les vaisseaux en vol stationnaire.',
  guests:
    'L’hôte doit autoriser les déploiements alliés. Chaque visiteur commande ses propres unités. Une expulsion ou la perte du droit verrouille les armes. L’entretien et l’occupation des places continuent jusqu’à la fin de la saisie. Le véhicule rejoint ensuite le dépôt ou attend un retrait local.',
  siege:
    'Un siège bloque les mouvements de réserves, les déploiements et les lancements. Une défense alimentée intercepte tout tir avant qu’il atteigne une structure. Sans cible précise, le bombardement s’arrête à la chute des défenses ou à la destruction d’un bâtiment exposé. Cibler un bâtiment exige une couverture stratégique actuelle. Les structures ne se replient pas.',
  holds: 'Prendre le contrôle',
  board:
    'Près d’un vaisseau sans défense appartenant à un autre souverain, choisissez Aborder et tenez la position. Un vaisseau avec équipage et carburant résiste. Un mouvement interrompt l’abordage. Le retour à bord du carburant et de l’équipage l’interrompt aussi. Le carburant seul ne suffit pas. Une prise conserve les survivants, les dégâts, la cargaison et l’équipement. Pour une épave sans propriétaire, déposez une revendication de récupération.',
  conquest:
    'Placez-vous en vol stationnaire au-dessus d’une colonie étrangère et choisissez Surface. Écartez les défenseurs en orbite avant le posé et la garnison alimentée avant la prise de contrôle. Un monde militariste gouverné doté d’un district militaire actif doit autoriser l’occupation. Choisissez un vaisseau de combat moyen puis Atterrissage forcé. Un défenseur de retour peut interrompre l’occupation. Suivez ou annulez l’ordre dans Rapports. Les touches des mondes suivent le changement en quelques secondes, quel que soit le poste que vous occupez.',
  groundParty: 'Groupe de débarquement',
  groundLoad: (places: string, minimum: number, home: number, limit: number, armour: number) =>
    `Un vaisseau de combat moyen tient le passage pour votre transport Civil. Chaque conteneur libre accueille ${places} adultes selon la taille du Civil, petite, moyenne ou grande, dans la limite des places à bord. Envoyez au moins ${minimum} adultes au premier voyage. Le premier groupe doit débarquer avec un soldat en vie. Des groupes plus petits peuvent ensuite servir de renforts. Laissez au moins ${home} habitants sur place, dont un adulte actif. Le départ libère les postes de travail et les places en formation. Équipez le Civil d’un blindage de niveau ${armour} ou plus, ou créez une diversion. Sinon, seuls ${limit} adultes peuvent combattre à la fois, même si le ciel est libre.`,
  groundPosts: (share: string) =>
    `Chaque heure de jeu, les soldats se disputent les bâtiments. Les ingénieurs réduisent la protection, les médecins limitent les pertes et les fonctionnaires freinent l’avancée. Les assaillants prennent un bâtiment dès ${share} de contrôle. Les défenseurs peuvent le reprendre. Pour conquérir la planète, il faut tenir au moins ${share} des bâtiments en jeu en même temps. Le travail cesse sur un site disputé. Les stocks restent sur place. Dans une école occupée, les cours et les rations supplémentaires sont suspendus. Si l’école reste fermée au prochain recensement, la classe prend fin sans remboursement. Suivez chaque changement dans Rapports.`,
  groundHold: (live: number, absent: number, last: number) =>
    `Un ordre de défense donné pour cet assaut au plus tard au posé permet le transfert après ${live} heures de jeu. Sinon, les consignes permanentes s’appliquent et la planète reste à l’abri pendant au moins ${absent} heures de jeu après le posé. Sans consigne, personne n’est appelé. Un appel plus tardif renforce la défense sans réduire ce délai. Si les assaillants n’ont toujours pas la majorité au bout de ${last} heures de jeu, la défense l’emporte.`,
  groundEnd: (hours: number) =>
    `Vous ne pouvez pas abandonner la planète tant que les combats au sol continuent. Un repli laisse sur place le groupe débarqué. Chaque survivant à terre rejoint la population, quel que soit le vainqueur. Un échec libère aussitôt les lieux de travail. Après une conquête, les bâtiments pris rouvrent en ${hours} heures de jeu au plus, plus vite avec des fonctionnaires.`,
  transfer:
    'Après occupation, la population, les bâtiments, les gisements et le personnel lié restent sur la planète. Les défenses installées et les vaisseaux entreposés la suivent, y compris ceux des alliés. L’occupant conserve une part des matériaux et des objets entiers dans une limite de valeur. Les propriétaires peuvent retirer le reste sur place. Les droits de retrait et les parts des fonds sont préservés.',
  siteDamage: (hours: number) =>
    'La veille de surface signale les sites endommagés ou abandonnés. Choisissez un site pour y déplacer la caméra ou ouvrez le bâtiment pour inspecter les dégâts de près. Pointez le site ou atteignez-le avec Tab pour lire son état et son blindage restant. Une installation active continue de servir même en feu. Sans vidéo de surface, retrouvez ces valeurs sur le bouton de la parcelle. L’inspection rapprochée agrandit le modèle et les relevés du radar de surface. Le délai de réparation peut atteindre zéro avant la nouvelle lecture du blindage. Attendez la disparition du repère de veille. Le feu s’éteint en ' +
    hours +
    ' heures de jeu. Un site brûlé conserve ses services. Le personnel et la production ont des relevés distincts. Un bâtiment survivant conserve ses dégâts lors d’une amélioration ou d’un changement de propriétaire. Le blindage supplémentaire arrive en fin de chantier.',
  repair: (hp: number, ore: number, hours: number) =>
    'Quand le site est actif, hors siège et occupation, ouvrez le devis de réparation. Le site prélève le minerai à mesure que la réparation avance. En cas de manque, l’équipe attend puis repart au ravitaillement. Chaque tranche commencée de ' +
    routeValue(hp, 'fr') +
    ' PV coûte une tonne de minerai. Remettre en état un bâtiment abandonné ajoute ' +
    routeValue(ore, 'fr') +
    ' T par niveau. Les travaux durent ' +
    hours +
    ' heures de jeu. Un nouvel impact ou un changement de propriétaire interrompt le travail sans remboursement. À zéro PV, le bâtiment est perdu.',
  orbital:
    'En vol stationnaire au-dessus d’une de vos planètes, sélectionnez le vaisseau dans Défense et ouvrez Rééquipement orbital. L’installation prélève les équipements et matériaux sur ce monde. Une amélioration supérieure remplace la précédente. Le retrait peut entraîner le démontage d’un accessoire si le stock est plein à la fin de l’opération. Le vaisseau doit attendre la fin du rééquipement pour voyager.',
  freight: (weight: string) =>
    `Les véhicules petits, moyens et grands occupent respectivement ${weight} conteneurs, partagés avec les marchandises et l’équipement. Mettez votre transporteur à quai. Dans Examiner la coque, choisissez un véhicule sous Véhicules à terre. Dans Ouvrir l’entrepôt, sélectionnez-le dans Hangars à véhicules, puis choisissez le transporteur. Vérifiez son numéro et le nouveau total de la soute, puis choisissez Charger le véhicule. Les unités terrestres voyagent aussi par Garnison et Transporteurs dans Défense.`,
  freightArrival:
    'Après l’atterrissage, sélectionnez le véhicule en soute et choisissez Décharger le véhicule. Il lui faut une place privée libre de sa taille. Si seules des salles publiques ont de la place, rendez d’abord un entrepôt privé. Chez un allié, l’hôte doit autoriser le stationnement sur la planète et dans un entrepôt privé. Un droit de garnison suffit pour les unités terrestres. Un visiteur à quai peut toujours récupérer ses biens après la fin de l’autorisation. Un siège bloque les transferts dans les deux sens.',
  freightRisk:
    'Débarquez les colons et videz la soute avant de remiser un vaisseau. La mise en réserve libère l’équipage. Avant le chargement, laissez-le sans équipage, terminez les travaux, annulez la vente et levez les scellés. Les véhicules en soute restent à l’arrêt. En cas de panne, récupérez le transporteur et mettez-le à quai. Son prochain propriétaire prend le chargement. Sa destruction fait perdre tout ce qui est à bord.',
  sizes:
    'Les valeurs séparées par une barre oblique suivent les tailles petite, moyenne et grande ou les niveaux croissants.',
  age: 'Rayon du bouclier fondateur et durée réelle',
  quota: 'Réception maximale par jour UTC à la création',
  binding: 'Lien au monde natal en jours réels',
  grace: 'Grâce coloniale en jours de jeu',
  crew: 'Équipage minimal de combat',
  batteryCount: 'Emplacements d’armes des coques de combat',
  room: 'Portée d’interception de base',
  optics: 'Coefficients de portée avec OBS',
  accuracy: 'Coefficients de précision avec OBS',
  unsupported: 'Puissance du petit chasseur sans OBS externe',
  stations: 'OBS planétaire par niveau',
  armor: 'Réduction des dégâts par amélioration de blindage',
  ammoTitle: 'Munitions',
  ammo: (half: string, more: string) => `Une unité de garnison tire avec les matériaux des stocks du monde. Chaque tir prend du minerai, et le minerai seul donne ${half} de la puissance de feu. Avec le deuxième matériau de l’unité en stock, le tir donne ${more}. Avec le troisième, la pleine puissance. Un tir prend le meilleur des deux, jamais les deux. Sans minerai, l’unité ne tire pas : son tour passe à l’arme suivante, et un ordre manuel lui est refusé. L’hôte paie, même pour l’unité d’un allié. Les piles à combustible restent nécessaires au service.`,
  ammoRead: 'Dans Combats, choisissez une pièce et lisez ses munitions au-dessus de la carte du combat. La molette règle le zoom de la carte. Pour faire défiler la veille, placez le pointeur hors de la carte. Dans Garnison, sélectionnez une unité pour lire son feu actuel, les tirs possibles et le matériau qui le renforce. Les rapports de combat donnent les tonnes de chaque tir. Les ressources du monde indiquent ce que la garnison a tiré au dernier jour de jeu. Un allié lit la part de puissance et le matériau manquant de sa propre unité, jamais le stock de l’hôte.',
  ammoShots: 'Un tir au niveau 1. Un niveau supérieur consomme davantage, selon le coefficient ci-dessus.',
  ammoRow: (ore: string, mid: string, full: string, other: string, share: string) => `minerai ${ore} · ${mid} ${other} (${share}) ou ${full} ${other} (plein feu)`,
  shot: 'À chaque impact',
  damage: 'Attaque × part non absorbée',
  pulse: 'Intervalle entre salves en secondes de jeu',
  defender: 'Engagement du défenseur en manches, arrondi au supérieur',
  lock: 'Engagement de l’initiateur en manches',
  wreck: 'Masse de construction et cargaison converties en débris',
  base: 'Places en garnison par case',
  extra: 'Places supplémentaires par niveau de district actif',
  charges: 'Places occupées par niveau d’unité',
  times: 'Heures de production de base par niveau de district',
  scale: 'Coefficients de puissance, de santé, de matériaux et de tir des unités',
  teams: 'Équipes de déploiement simultanées',
  buffer: 'Stockage libre au sol par classe',
  wait: 'Déploiement ou retrait ordinaire',
  fast: 'Déploiement depuis un entrepôt en minutes de jeu',
  upkeep: 'Piles à combustible payées par l’hôte par unité déployée et par jour de jeu',
  detention: 'Saisie hors siège',
  takeover: 'Rayon d’abordage et durée de maintien',
  duration: 'Durée de l’occupation',
  pillage: 'Part des matériaux et plafond de valeur des objets entiers',
  gameHours: (n: number) => `${n} h de jeu`,
  escapeFormula: (ratio: number, limit: number) =>
    `${routeValue(ratio, 'fr')} × vitesse du poursuivant / vitesse propre, maximum ${routeValue(limit, 'fr')}`,
  pocket: (pc: number, days: number) => `${routeValue(pc, 'fr')} pc · ${days} jours`,
  hold: (pc: number, hours: number) => `${routeValue(pc, 'fr')} pc · ${hours} h de jeu`,
  tons: (n: number) => `${n} T`,
  parsecs: (value: string | number) => `${value} pc`,
  timesLabel: (value: number) => `×${routeValue(value, 'fr')}`,
} as const satisfies TextFields<typeof combatCopy>;
