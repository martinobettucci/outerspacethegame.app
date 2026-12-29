/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O5-20 | docs/GAME_BOOK.md §19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DESIGN_GUIDE.md §16 | docs/DESIGN_SYSTEM.md §§1.5 bis, 6.14 | docs/DESIGN_SYSTEM_APP.md §14.126 | docs/MANUAL_PLAN.md §10.108 */
/** @spec docs/BACKLOG.md#O5-24 | docs/MANUAL_PLAN.md §10.102 */
/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2/§3 | docs/MANUAL_PLAN.md §10.103 */
/** @spec docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
const en = {
  effRate: 'efficiency × richness',
  exhausted: '0 T/day, permanent',
  oneContainer: '1 T of one resource, or 1 item',
  upContainer: 'round up to a full container',
  grace: 'grace',
  cells: 'T fuel cells',
  silicon: 'T silicon →',
  route:
    'The drive takes local fuel cells as the world moves. With an empty store, the course waits. Abandon it to stop at the last position reached. Check the target position and confirm the cost. Track course shows your progress. Docked vessels travel with the colony. Hovering ships stay behind and incoming flights still arrive at their original coordinates. A blockade, a change of ownership or something in the way can stop the journey. If an obstacle stopped it, the surface shows Course stopped, and navigation gives the time. Survey the place, then set a new course.',
  start:
    'The new colony opens with a warehouse, a spaceport and a two-way gate to its parent. Bring supplies through the gate. There is no native ore or crystal, even in trace amounts. A sealed deck has a lower population ceiling. An enemy can capture it.',
  deploy:
    'When the yard is ready, open Prepare deployment. Name the habitat, then choose its place on the chart. Distance does not matter and adds no cost. Click or tap a place in a lit area. On the keyboard, move the chart with the arrows, zoom with plus and minus, and press Enter on the center. Show everything I see frames all the lit areas. Bearing, Distance and the coordinates give a finer setting.',
  lit: 'A lit area is one you see at the moment: the whole surroundings of the place must be lit. If you read “Survey this place first”, bring a ship, a probe or a telescope that sees it.',
  review: 'The review gives the distance from this world and the flight time and fuel of a ship stationed here. For each people aboard, it shows what they take and how long it lasts for them. The drive keeps its own fuel cells. The Forged carry theirs, then draw on those of the drive. Check the passenger manifest and home reserves, then choose Commission world. Keep an adult at each end and leave at least a day of food, water and any required oxygen at home.',
  yard: 'As an Industrialist, use Review funding in Technology for the artificial planet yard. Finish research, place the yard, then select its tile. These are separate bills. Agree to the bill in full or in parts. Once you approve it all, assembly draws supplies as it advances. Each colonizer leaves local storage when fitted. A missing one stops the yard until a copy is available.',
  orbit: 'Living in orbit',
  restart:
    'From the surface use Inspect deed or R to return to the same planet. Lift the cover and choose Restart to resume the work that survived. Only the controller can do this. A world cannot be given to a beneficiary. Conquest closes the original receipt and restores operations under the new controller. Destruction closes the receipt permanently.',
  exposure:
    'A sealed planet remains vulnerable to raids, conquest and supernovas. Guests can recover stored ships and depart. Their stay still expires. Keep enough fuel and provisions aboard for independent flight. The port stops supplying ships and collecting tolls. Free transit remains available.',
  damage:
    'game hours. An attack that damages a local building or resident defence interrupts preparation. Once sealed, population, domestic production and repairs stop. Visit surface to inspect the stores and the time left on suspended jobs. The clock above the list shows real time under seal. Work durations are in game time.',
  work: 'only actives work',
  prepare:
    'In Registry, open Custody, choose Planet, then select a settled world other than your home. Recover its stored goods and vehicles first. Close the market, withdraw liquidity, settle outstanding offers, collect parcels and deliver or cancel chart sales. Check the name on the red safety cover. Lift cover reveals the switch. Cancel or press Escape to close it. Choose Hibernate to start preparation.',
  pause: 'Pause a colony',
  handover:
    "Once the initial restriction ends, the recipient needs a ship at the same port for vehicles. A personal handover also needs a visit to one of the owner's ports. Open Fleet and pick the warehoused ship by its serial. Use Crew manifest to assign the pilot, then Command ship and Retrieve. The new owner needs a spare dock and the usual launch time. While Redeploying is shown the vessel remains in storage. Once Docked, look for Port check beside the location. The time shown is the next check for this visit. A delayed check stays pending until the port acts. Make sure the ship has fuel and life support for a return to hover. In Defense, choose Garrison and the host world. Select the reserved unit and Load it into your docked carrier. Check Carriers to see the loaded vehicle. Owning a unit does not grant deployment rights at the visitor's port.",
  officers:
    'Personnel lists officers without a post. An officer cannot be sold before the date written on their file. Check it before packing. A person already held cannot take a post or enter a sale. A warehouse hit cannot affect an independent personnel pass.',
  inspect:
    'Use Ships or Ground units to inspect a reserve. In Trade, move the vehicle out of surface storage into an active private warehouse on your own planet. Read the plate for space by size, damage and mounted equipment. Store the ship with its hold empty, passengers disembarked and orders stopped. Storing releases the crew. A vehicle under seal still uses a place. Its fittings, tank, life support and any existing damage go with it. Use Inspect seal from Fleet or Defense to return to the record. On the record, choose Inspect to bring the model onto the table. Drag or use the arrows to turn and tilt. Use the wheel, the fader or the plus and minus keys to zoom. Home resets the view. Escape returns to the same record. The flat preview is available without 3D. Neither view changes the order.',
  vehicles: 'Vehicles and personnel',
  again:
    'A holding that came back can go under seal again. Each time starts a new packing and gives a new receipt. The former receipt is void for ever and says so in Receipts.',
  maker:
    'Each record names its maker: the captain who held the workshop on the day of delivery. The maker stays the same after a sale. The receipt asks for the maker',
  share:
    'of each resale. An outside marketplace may ignore this share, and this local register pays nothing. If you sold something you made, the top of Receipts counts the receipts under seal that name you. It does not say who holds them.',
  noMaker:
    'Nobody made a discovered world, a recruited officer or what you were given at the start. They carry no share. Not recorded means that the article was made before the register kept makers. It carries no share either.',
  beneficiary:
    'real days under seal, you can instead select a player docked here. That player collects it from Market, Claims, at the same port. Leave room on the ship.',
  release:
    'Open Receipts to check the history. Once sealed you can choose your own account under Review release and confirm to recover the same copy immediately. After',
  risk: 'game hours. Damage to its warehouse interrupts packing. A sealed copy can still be lost to conquest, extinction or a supernova. Clear every holding before selling or leaving a world.',
  packing:
    'Review packing and read the terms. You can go back until you confirm. Once signed, the selected copy stays in its slot. Only the other copies can be loaded, used or sold. The clamps close after',
  age: 'real days. Check the displayed date if it is still too early.',
  deposit:
    'Open Registry with R, then Custody, or follow the link from the warehouse. Select a world and compare the short serial beside each name. In Goods & plans you can deposit loose private items and printed plans. Remove public offers first. The local simulation opens when your account reaches',
  custody: 'Custody at the port',
  firstWorkshop:
    'Plan the first workshop before you disembark. Compare the voyage with the water and food on the surface. A freighter can land ahead of the passengers and wait with building supplies. The first mine needs both research and construction materials. Unload them in the Hold at the destination. The planet can only spend what has reached the ground.',
  arrival:
    'Land the transports and open the passenger controls. Select any other transports needed at the same berth, review the combined manifest and disembark. Every selected passenger leaves their Civil ship. Ships and crews stay. You receive no new stores, buildings or technology. Later boarding and disembarkation require an active spaceport. The last resident leaving may end your title.',
  berths:
    'Check both ports before launch. Travel can end in hover even if there is enough fuel. A newly built port can be too small to take its own returning ship. The dock forecast describes current berths and does not reserve a place.',
  passengers:
    'surviving passengers on Civil transports. Carry a margin for accidents. A hostile surface needs one day of oxygen for those passengers on the ground. Include the oxygen drawn by hovering ships. The cabin gauges use the full groups you selected and show how many days their reserves will last.',
  deed: 'A title gives you the site. Fly in water, food and construction materials. Unload the supplies at the surface. Bring at least',
  expiry:
    'real minutes. Cancel to change it. Reopen Registry after a lost connection to retrieve a pending order or look up a filed receipt in the archive.',
  quote: 'Review the amount, arm the switch and confirm. A quote lasts',
  poison:
    '%) is orbital only. Use a Nox winch. No landing, settlers or surface industry. Another title may end the last-world protection of a starter.',
  draw:
    'A purchase is a draw, never a choice. The world is drawn after you confirm: nobody sees it before, and no figure of what it could hold is given. The offer gives the price, the number of worlds, the minimum grade and the odds of each grade. A drawn world cannot be refused, exchanged or drawn again.',
  holds:
    'Worlds normally come with whole deposits. Every deposit is lowered while the fuel cells per inhabitant of the whole universe have grown by more than',
  holdsWindow: 'over the last',
  holdsShare: 'game days and worlds are being sold, never below',
  holdsKept:
    'of normal. The offer and the docket then give the percentage in one sentence. A reserved quote keeps its percentage, the title shows it, and a world already delivered never changes. If the deposits recover, cancel the quote without charge and ask for a new one.',
  climate: 'Climate and size stay uncertain. A poison draw (',
  chanceB: '% and B remains',
  chance: '. The chance of A remains',
  grade: 'A minimum grade raises only lower rolls to the chosen grade. Supplements apply per world.',
  range: 'pc before checks for obstacles. Check your loaded range.',
  distance:
    '). Each planet has an independent draw. The chart estimates distances from the centre of your current worlds. Half the ordinary distances are below',
  five: ') or five (',
  single: 'File a survey for one world (',
  registry:
    'Press R to open Registry. This optional development counter simulates an order. No real card, wallet or payment is involved. You can also settle a wild world with an expedition, trade for one, or conquer one.',
  active: 'Actives',
  children: 'Children',
  axisTime: 'time →',
  output: 'output',
  dry: 'dry → 0 forever',
  trace: 'trace',
  depositSummary:
    'A finite deposit drains to zero and stops; the trace floor is a much lower, constant trickle.',
  onSite: 'On the surface',
  bestCrew: 'Best crew',
  hull: 'Hull · heavy steel / cells / local crystal in tonnes',
  cores: 'Whole colonizers',
  time: 'Assembly time in game days',
  travelers: 'Passengers / minimum staying home',
  supplies: 'Food and water for a crew of humans / drive fuel cells, in tonnes',
  placement: 'Shortest distance from this world and from any other body, in pc',
  capacity: 'Sealed population ceiling',
  drive: 'Drive range per order in pc',
  clearance: 'Clearance along the route in pc',
  speed: 'Speed in pc per game day',
  fuel: 'Fuel cells in tonnes per moving day',
};
const fr: typeof en = {
  effRate: 'rendement × richesse',
  exhausted: '0 T/j, définitif',
  oneContainer: '1 T d’une seule ressource ou 1 objet',
  upContainer: 'arrondir au conteneur entier supérieur',
  grace: 'de grâce',
  cells: 'T piles à combustible',
  silicon: 'T silicium →',
  route:
    'Les moteurs prélèvent les piles à combustible locales à mesure que le monde avance. Si le stock est vide, le trajet attend. Abandonnez-le pour rester à la dernière position atteinte. Vérifiez la position visée, confirmez le coût et suivez le trajet. Les vaisseaux à quai accompagnent la colonie. Les appareils en vol stationnaire restent sur place et les vols en approche visent toujours les coordonnées initiales. Un blocus, un changement de propriétaire ou un obstacle peut interrompre le trajet. Si un obstacle l’a arrêté, la surface affiche « Trajet arrêté » et la navigation donne l’heure. Explorez l’endroit, puis choisissez un nouveau cap.',
  start:
    'La colonie dispose dès l’ouverture d’un entrepôt, d’un spatioport et d’une porte vers le monde d’origine dans les deux sens. Faites venir des provisions par cette porte. À bord, vous ne trouverez ni minerai ni cristal, même à l’état de traces. Le plafond de population des ponts fermés est plus bas. Un ennemi peut s’emparer de cette colonie.',
  deploy:
    'Une fois le chantier prêt, préparez le déploiement. Nommez l’habitat. Choisissez ensuite son emplacement sur la carte. La distance est libre et n’ajoute aucun coût. Cliquez ou touchez un endroit d’une zone éclairée. Au clavier, déplacez la carte avec les flèches, zoomez avec plus et moins, puis appuyez sur Entrée au centre. « Montrer tout ce que je vois » cadre toutes les zones éclairées. Le cap, la distance et les coordonnées servent au réglage fin.',
  lit: 'Une zone éclairée est une zone que vous voyez en ce moment : tous les abords de l’endroit doivent l’être. Si vous lisez « Explorez d’abord cet endroit », amenez un vaisseau, une sonde ou un télescope qui le voit.',
  review: 'La vérification donne la distance depuis ce monde, ainsi que le temps de vol et le carburant d’un vaisseau stationné ici. Pour chaque peuple à bord, elle montre ce qu’il emporte et combien de temps cela lui dure. La propulsion garde ses propres piles. Les Forgés emportent les leurs, puis puisent dans celles de la propulsion. Vérifiez le manifeste des passagers et les réserves du monde d’origine avant la mise en service. Gardez un adulte à chaque extrémité et laissez au moins un jour de vivres, d’eau et, si nécessaire, d’oxygène au départ.',
  yard: 'Sous un gouvernement industriel, ouvrez Vérifier le financement dans l’arbre technologique du chantier planétaire. Terminez la recherche, construisez le chantier puis sélectionnez sa parcelle. La recherche et la construction se paient séparément. Acceptez le devis en entier ou par parties. Dès que vous l’avez accepté en entier, l’assemblage prend ses matières au fil des travaux. Chaque colonisateur quitte le stock local à sa pose. S’il en manque un, le chantier attend son arrivée.',
  orbit: 'Vivre en orbite',
  restart:
    'Depuis la surface, consultez le titre ou appuyez sur R pour revenir au même monde. Soulevez le capot et choisissez Réactiver pour reprendre les travaux préservés. Seul le détenteur du monde le peut. La planète ne peut pas être remise à un bénéficiaire. Une conquête clôt le reçu d’origine et rétablit l’activité sous le nouveau propriétaire. La destruction du monde clôt définitivement le reçu.',
  exposure:
    'Un monde scellé reste exposé aux raids, aux conquêtes et aux supernovas. Les invités peuvent reprendre leurs vaisseaux et repartir. Leur séjour reste limité. Prévoyez le carburant et les provisions nécessaires pour voler seuls. Le port cesse de ravitailler les vaisseaux et de percevoir les péages. Le passage gratuit reste disponible.',
  damage:
    'heures de jeu. Une attaque endommageant un bâtiment ou une défense résidente interrompt la préparation. Une fois le monde scellé, la population, la production intérieure et les réparations se figent. Ouvrez la surface pour vérifier les stocks et les durées restantes. L’horloge au-dessus de la liste indique la durée réelle sous scellés. Les travaux sont exprimés en temps de jeu.',
  work: 'seuls les actifs travaillent',
  prepare:
    'Dans le registre, ouvrez la garde puis Planète. Choisissez un monde habité différent de votre monde natal. Reprenez ses biens et véhicules entreposés. Fermez le marché, retirez les liquidités, soldez les offres, récupérez les lots et livrez ou annulez les ventes de cartes. Vérifiez le nom sur le capot rouge. Soulevez-le pour découvrir l’interrupteur. Annuler ou Échap le referme. Choisissez Mettre en veille pour commencer la préparation.',
  pause: 'Mettre une colonie en veille',
  handover:
    'À la fin de la restriction initiale, le bénéficiaire d’un véhicule doit avoir un vaisseau au même port. Une remise de personnel exige aussi une visite à un port du propriétaire. Dans Flotte, identifiez le vaisseau remisé par son numéro. Affectez le pilote dans Registre de l’équipage, puis choisissez Commander le vaisseau et Récupérer. Le nouveau propriétaire doit disposer d’un quai libre et attendre la durée normale de lancement. Pendant le redéploiement, le vaisseau reste remisé. À quai, le contrôle du port apparaît près du lieu. Son horaire indique le prochain contrôle de cette visite. En cas de retard, il reste en attente d’intervention du port. Prévoyez carburant et provisions pour un retour en vol stationnaire. Dans Défense, choisissez Garnison et le monde hôte. Sélectionnez l’unité en réserve puis chargez-la sur votre transporteur à quai. Consultez Transporteurs pour la retrouver à bord. L’acquisition ne donne aucun droit de déploiement au port visité.',
  officers:
    'Personnel recense les officiers sans poste. Un officier ne peut pas être vendu avant la date écrite sur sa fiche. Vérifiez-la avant de préparer le dépôt. Un officier en dépôt ne peut prendre de poste ni être mis en vente. Un impact sur un entrepôt n’affecte pas un dépôt de personnel indépendant.',
  inspect:
    'Ouvrez Vaisseaux ou Unités terrestres pour inspecter une réserve. Dans Échanges, déplacez le véhicule de la réserve de surface vers un entrepôt privé actif de votre planète. La plaque donne les places par taille, les dégâts et les équipements installés. Avant de remiser la coque, videz la soute, débarquez les passagers et arrêtez les ordres. Le remisage libère l’équipage. Un véhicule scellé occupe toujours une place. Il conserve son équipement, son réservoir, ses réserves vitales et ses dégâts. Depuis Flotte ou Défense, inspectez les scellés pour retrouver la fiche. Choisissez Inspecter pour poser le modèle sur la table. Glissez ou utilisez les flèches pour tourner et incliner. La molette, le curseur et les touches plus et moins règlent le zoom. Début rétablit la vue. Échap revient à la fiche. Un aperçu fixe reste disponible sans 3D. Ces vues ne modifient aucun ordre.',
  vehicles: 'Véhicules et personnel',
  again:
    'Un bien revenu peut repartir sous scellés. Chaque fois commence un nouveau conditionnement et donne un nouveau reçu. L’ancien reçu est nul pour toujours, et la page des reçus le signale.',
  maker:
    'Chaque dossier nomme le fabricant\u00a0: le capitaine qui tenait l’atelier le jour de la livraison. Ce nom reste le même après une vente. Le reçu demande pour ce compte',
  share:
    'de chaque revente. Une place de marché extérieure peut ignorer cette part, et ce registre local ne verse rien. Si vous avez vendu un bien fabriqué par vous, le haut de la page des reçus compte les reçus sous scellés qui vous nomment. Il ne dit pas qui les détient.',
  noMaker:
    'Personne n’a fabriqué un monde découvert, un officier recruté ou ce qui vous a été donné au départ. Ils ne portent aucune part. «\u00a0Non consigné\u00a0» veut dire que l’article a été fabriqué avant la tenue de ce registre. Il ne porte aucune part non plus.',
  beneficiary:
    'jours réels sous scellés, vous pouvez aussi choisir un joueur à quai ici. Celui-ci récupère l’objet au même port dans Marché puis Retraits. Prévoyez de la place à bord.',
  release:
    'Consultez les reçus pour retrouver l’historique. Une fois les scellés posés, choisissez votre propre compte dans l’examen du retrait et confirmez pour récupérer immédiatement le même exemplaire. Après',
  risk: 'heures de jeu. Un impact sur l’entrepôt interrompt la préparation. Une conquête, une extinction ou une supernova peuvent encore vous faire perdre l’objet scellé. Videz les dépôts avant de vendre ou de quitter un monde.',
  packing:
    'Examinez la mise sous scellés et les conditions. Vous pouvez revenir en arrière jusqu’à la confirmation. Après signature, la copie choisie garde son emplacement. Seules les autres copies restent disponibles au chargement, à l’utilisation ou à la vente. Les verrous se ferment après',
  age: 'jours réels. Vérifiez la date affichée si le guichet est encore fermé.',
  deposit:
    'Ouvrez le registre avec R puis la garde, ou empruntez le lien de l’entrepôt. Choisissez un monde et comparez le numéro court près de chaque nom. Le guichet des biens et plans accepte les objets privés libres et les plans imprimés. Retirez d’abord les annonces publiques. La simulation locale ouvre lorsque le compte atteint',
  custody: 'Garde au port',
  firstWorkshop:
    'Préparez le premier atelier avant de débarquer. Comparez la durée du voyage aux stocks d’eau et de vivres en surface. Un cargo de matériaux peut se poser avant les passagers et attendre. La première mine exige des matériaux pour la recherche et pour la construction. À destination, déchargez-les depuis Soute. La planète ne peut utiliser que les biens déjà au sol.',
  arrival:
    'Posez les transports et ouvrez les commandes des passagers. Sélectionnez les autres transports nécessaires au même quai, vérifiez le manifeste commun et débarquez. Chaque passager choisi quitte son vaisseau civil. Les coques et leurs équipages restent sur place. Vous ne recevez ni stocks, ni bâtiments, ni technologies supplémentaires. Les prochains embarquements et débarquements exigent un spatioport actif. Le départ du dernier habitant peut mettre fin à votre titre.',
  berths:
    'Vérifiez les deux ports avant le lancement. Même avec assez de carburant, le trajet peut se terminer en vol stationnaire. Un port récent peut être trop petit pour accueillir son propre vaisseau au retour. La prévision décrit les quais actuels sans réserver de place.',
  passengers:
    'passagers survivants à bord des transports civils. Gardez une marge en cas d’accident. Sur une surface hostile, déposez aussi un jour d’oxygène pour ces passagers. Prévoyez la consommation des vaisseaux en vol stationnaire. Les jauges indiquent l’autonomie des groupes entiers sélectionnés.',
  deed: 'Le titre vous attribue le site. Acheminez l’eau, les vivres et les matériaux de construction. Déchargez-les en surface. Il vous faut au moins',
  expiry:
    'minutes réelles. Annulez-le pour le modifier. Après une coupure, rouvrez le registre pour retrouver une demande en attente ou un reçu archivé.',
  quote: 'Vérifiez le montant, armez l’interrupteur et confirmez. Un devis reste valable',
  poison:
    '\u00a0%) autorise uniquement les opérations orbitales. Utilisez le treuil de Nox. Aucun atterrissage, colon ni chantier de surface. Un autre titre peut lever la protection du dernier monde natal.',
  climate: 'Le climat et la taille restent incertains. Un monde toxique (',
  chanceB: '\u00a0% et celle du rang B de',
  chance: '. La probabilité du rang A reste de',
  draw:
    'Un achat est un tirage, jamais un choix. Le monde est tiré après votre confirmation : personne ne le voit avant, et aucun chiffre de ce qu’il pourrait contenir n’est donné. L’offre indique le prix, le nombre de mondes, le rang minimal et la probabilité de chaque rang. Un monde tiré ne se refuse pas, ne s’échange pas et ne se retire pas au sort une seconde fois.',
  holds:
    'Un monde arrive normalement avec des gisements entiers. Chaque gisement est abaissé tant que les piles par habitant de tout l’univers ont augmenté de plus de',
  holdsWindow: 'sur les',
  holdsShare: 'derniers jours de jeu et que des mondes se vendent, jamais sous',
  holdsKept:
    'de la normale. L’offre et le reçu donnent alors la part en une phrase. Un devis réservé garde sa part, le titre l’affiche, et un monde déjà livré ne change jamais. Si les gisements remontent, annulez le devis sans frais et demandez-en un autre.',
  grade:
    'Un rang minimal relève seulement les résultats inférieurs au rang choisi. Chaque monde a son supplément.',
  range: 'pc. Contrôlez votre rayon d’action à pleine charge.',
  distance:
    '). Chaque planète fait l’objet d’un tirage indépendant. La carte estime les distances depuis le centre de vos possessions. Avant vérification des obstacles, la moitié des distances ordinaires se situent sous',
  five: ') ou cinq (',
  single: 'Déposez une demande pour un monde (',
  registry:
    'Appuyez sur R pour ouvrir le registre. Ce guichet facultatif de développement simule une commande sans carte bancaire, portefeuille ou paiement réel. Vous pouvez également coloniser un monde sauvage par expédition, en acquérir un par échange ou en conquérir un.',
  active: 'Actifs',
  children: 'Enfants',
  axisTime: 'temps →',
  output: 'production',
  dry: 'épuisé → 0 définitif',
  trace: 'traces',
  depositSummary:
    'Un gisement fini s’épuise puis la production cesse. En l’absence de gisement naturel, les traces donnent un débit constant bien plus faible.',
  onSite: 'À la surface',
  bestCrew: 'Meilleure équipe',
  hull: 'Coque · acier lourd / piles / cristal local en tonnes',
  cores: 'Colonisateurs entiers',
  time: 'Durée d’assemblage en jours de jeu',
  travelers: 'Passagers / minimum restant sur place',
  supplies: 'Vivres et eau d’un équipage humain / piles de propulsion, en tonnes',
  placement: 'Distance minimale de ce monde et de tout autre corps, en pc',
  capacity: 'Plafond de population en milieu fermé',
  drive: 'Portée de déplacement par ordre en pc',
  clearance: 'Marge de sécurité sur le trajet en pc',
  speed: 'Vitesse en pc par jour de jeu',
  fuel: 'Piles à combustible en tonnes par jour de trajet',
};
export const guideLabels = { en, fr };
