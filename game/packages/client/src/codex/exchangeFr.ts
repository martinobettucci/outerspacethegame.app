/** @spec docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O1-115 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O1-113 | docs/MANUAL_PLAN.md §10.178 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/MANUAL_PLAN.md §10.115 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 | docs/MANUAL_PLAN.md §10.110 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O1-68 | docs/MANUAL_PLAN.md §10.101 | docs/GAME_BOOK.md §12 */
/** @spec docs/BACKLOG.md#O6-71 | docs/DAT.md §14.100 | docs/MANUAL_PLAN.md §10.104 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/MANUAL_PLAN.md §§5, 10.97 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1 | docs/MANUAL_PLAN.md §10.100 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import type { TextFields } from '../i18n/en';
import type { exchangeEn, PodSide } from './exchangeStrings';
import { routeValue } from '../i18n/issuedNames';

export const exchangeFr = {
  title: 'Marché et retraits',
  announcements: {
    post: (days: string, limit: string) => `Ouvrez Marché puis Annonces, même sans port ni vaisseau. Dans Nouvelle annonce, choisissez Recherche ou Propose, une famille et un bien. Indiquez une masse en kg ou en T pour une ressource, un nombre entier pour les objets, accessoires, pièces de vaisseau, plans et véhicules emballés. Choisissez une durée en jours réels (${days}). Vérifiez et publiez. Tous les capitaines voient l’annonce. Aucun dépôt, aucun stock réservé, aucun engagement. Vous pouvez garder jusqu’à ${limit} annonces en cours. Retirez-les dans Mes annonces ou laissez-les expirer.`,
    mass: (kg: string) => `Le marché affiche les masses en kilogrammes en dessous de ${kg} kg et en tonnes (T) à partir de ce seuil. À l’échéance, l’annonce disparaît même si vous la consultez.`,
    find: (size: string) => `Combinez une demande ou une offre avec une famille ou un bien précis. Connus exige un vaisseau ou un monde visible sur votre radar en ce moment. Le marché examine jusqu’à ${size} annonces par page. Essayez Page suivante même si la page en cours reste vide.`,
    reach: 'À portée estime si une flotte de chaque côté pourrait atteindre un même point dans l’espace profond et revenir. Ce point doit être visible sur l’un des radars. Le vaisseau le plus limité en carburant ou en vivres fixe la portée de sa flotte. Une petite marge d’erreur protège les positions. La réponse pour ces capitaines reste la même pour la journée de jeu.',
    hail: 'Appelez l’auteur pour citer l’annonce. Sa réponse ouvre le canal privé dans Communications ou reprend la conversation existante. La citation reste après la disparition de l’annonce. Une interdiction de part ou d’autre ou une guerre empêche cette prise de contact.',
  },
  lead: 'Dans Marché, ouvrez Échanges et choisissez le port. Vous pouvez gérer vos mondes à distance. Pour commercer ailleurs, accostez avec de quoi payer. La soute donne d’abord le bien demandé, puis le carburant peut payer le reste. Sélectionnez le portrait du vaisseau pour voir la cargaison et les équipements.',
  protection:
    'Tout échange avec un autre souverain lève votre protection initiale et la sienne. L’écran de signature contrôle le montant que vous pouvez encore recevoir aujourd’hui, en temps UTC. La fin de la protection ne lève pas ce plafond. Le solde affiché avant signature reste une estimation, car un vaisseau à l’arrêt peut consommer du carburant et des vivres. Un refus ne déplace aucun bien.',
  pairs:
    'Sous Paires, lisez les conditions du point de vue du visiteur. Le vaisseau choisi paie et reçoit. Une fraction de tonne occupe un conteneur entier. Chez vous, utilisez Transférer pour charger de quoi payer ou décharger les biens du retour.',
  terms:
    'Sur votre marché, sélectionnez un emplacement libre pour publier un prix fixe ou créer un fonds. Dans Conditions, fixez les plafonds d’entrée sur le dernier jour de jeu et sur toute la durée de vie de l’emplacement. Zéro supprime un plafond. Réservez la paire aux souverains de votre choix ou ouvrez-la à tous les visiteurs autorisés à commercer.',
  pools:
    'Le rapport des premiers dépôts fixe le cours initial. Un échange modifie ce rapport. Un gros ordre peut donc rapporter moins par tonne. Meilleur itinéraire compare les fonds directs à un passage par une autre ressource. Chaque étape entraîne ses propres frais. Modifiez le paiement pour connaître le montant à recevoir. La courbe en pointillé estime le retour au cours initial. Le trait plein tient compte de l’évolution des réserves. Les deux incluent les frais.',
  shares:
    'Ajouter des liquidités dépose les deux ressources dans la proportion actuelle. La commission du fournisseur alimente le fonds. Un changement de gouvernement ne vous prive pas de votre part. Dans Retraits, ouvrez Parts du fonds pour en retirer tout ou partie. Le dernier retrait libère l’emplacement.',
  hospitality:
    'Sous Accueil, un monde entièrement marchand peut vendre ses excédents de vivres et de carburant, même sans marché. L’hôte fixe sa réserve et le visiteur peut acheter depuis l’orbite.',
  fuel:
    'Chaque monde accepte le carburant pour ses prix. Quand le bien demandé manque en soute, le formulaire montre la part manquante et son coût en carburant froid, chaud et gazeux. Choisissez un type. Il est pris en soute, puis au réservoir si ce vaisseau brûle ce type. Lisez ce qui reste au réservoir avant de signer, car le retour en a besoin. Le port ne prend jamais plus que le montant signé. Si le taux a monté entre-temps, il refuse et ne prélève rien.',
  fuelWhere:
    'Les paires, les fonds, les itinéraires, l’accueil, les ventes, les offres manuelles, les péages des portes, les rapports de balayage et les Services du port suivent cette règle. Un carburant ne peut pas payer son propre achat : pour du carburant chaud, choisissez le froid, le gazeux ou le bien demandé.',
  fuelOffer:
    'Le propriétaire répond à une offre manuelle en votre absence. Choisissez, à l’envoi, le type et le montant prélevé au plus. L’offre garde le taux de ce moment. Le vaisseau vérifie ses limites à la signature puis à l’acceptation. L’acceptation est refusée si votre vaisseau ne peut plus payer comme signé. Si le propriétaire répond avec d’autres conditions, vous signez à nouveau en les acceptant.',
  fuelSale:
    'Avant de publier, d’acheter ou d’enchérir, lisez les taux de carburant par tonne sur le récapitulatif. Les taux du port s’appliquent seulement si le vendeur en est propriétaire. Pour un autre vendeur, le jeu applique la juste valeur. À prix fixe, le taux est celui du moment de l’achat. Si le coût dépasse le montant signé, l’achat est refusé. Si le coût baisse, vous payez moins.',
  fuelSealed:
    'Une vente sous pli garde les taux de carburant de son ouverture, et chaque enchérisseur les lit. Votre maximum reste dans le bien demandé : le carburant ne fait que le financer. Vous récupérez sous Retraits ce que la vente ne dépense pas, le bien en bien et le carburant en carburant. Il arrive en cargaison : le carburant pris à votre réservoir n’y retourne pas. Si le port change de propriétaire, les ventes en cours sont annulées et chaque enchérisseur récupère la totalité de son dépôt.',
  fuelStock:
    'Le jeu demande certains prix en piles à combustible, comme le dépôt d’une vente ou les frais d’une charte. Quand les piles manquent sur votre monde, choisissez un type de carburant pour la part manquante. Il est pris dans le stock planétaire au taux que le jeu propose, quels que soient les taux fixés pour vos visiteurs.',
  fuelRates: (min: number, max: number) =>
    `Ouvrez Taux du carburant dans Échanges pour lire ce qu’un monde demande pour une tonne de chaque bien, depuis son quai ou son orbite. Sur votre monde, vous y fixez ces taux, de ${routeValue(min, 'fr')} à ${routeValue(max, 'fr')} T de carburant. Le jeu propose un taux, et un taux que vous n’avez pas fixé suit la proposition. Aucun type ne peut être refusé. Le carburant versé au monde rejoint son stock. Le vendeur retrouve le produit de sa vente sous Retraits.`,
  hover:
    'Ouvrez le commerce de votre vaisseau ou sélectionnez-le au port marchand. Dans Ordres automatiques, choisissez Ajouter un ordre. Réglez la ressource, le seuil et la quantité avec les curseurs ou saisissez les valeurs. Vérifiez et enregistrez. Revoir les conditions conserve les modifications. Fermer abandonne les changements sans signature. Pour désactiver les achats, supprimez tous les ordres et signez à nouveau. En orbite étrangère, la première offre admissible, à prix fixe ou sur un fonds, puise dans la soute de ce vaisseau. Le carburant compatible rejoint le réservoir. Les vivres, l’oxygène et l’eau rejoignent les provisions. Le reste va en soute. Un changement de propriétaire annule les ordres d’achat.',
  guard: (multiple: number) =>
    `Un ordre paie au plus ${routeValue(multiple, 'fr')} fois le cours du dernier recensement par tonne reçue. Avant le premier recensement, ce cours vaut un. Le calcul comprend l’effet sur le prix et les deux commissions du fonds. Le vaisseau ignore les offres au-dessus du plafond. Si aucune ne convient, il continue à puiser dans son réservoir.`,
  orderFuel:
    'Le contrôle du prix inclut la part payée en carburant, comptée dans la marchandise demandée. En cas d’arrêt, chargez cette marchandise, cherchez une offre moins chère ou faites le plein. Quand un ordre n’achète rien, sa ligne donne la date et la raison de la dernière tentative.',
  automatic:
    'Les livraisons et les véhicules de retour rejoignent d’abord un entrepôt privé, puis votre réserve au sol. Les salles publiques ne reçoivent aucune livraison automatique. Si une commande attend, déplacez une unité ou rendez un entrepôt privé. Une commande payée reprend sans second prélèvement. Les biens de vos invités restent cachés et leur stationnement exige une salle privée ouverte aux invités.',
  warehouse:
    'Dans Entrepôt, Ouvrir aux visiteurs révèle les quantités du stock planétaire et vos objets dans la salle choisie. Avec Déplacer l’objet, choisissez ce qui rejoint une salle publique ou retourne dans la réserve privée. Un plan se vend ou se troque comme un objet unique. Le lecteur ne peut pas utiliser un plan en vente. Retirez le plan acheté dans une place libre de la soute puis déchargez-le à destination. Les autres objets restent privés. Une petite réserve privée accueille l’équipement au sol avant même la construction d’un entrepôt. Un allié détenant une part de la planète peut consulter l’étalage depuis l’orbite.',
  barter:
    'Accostez pour proposer un troc. Choisissez des biens exposés et offrez une ressource ou un équipement de la soute. Consultez la réponse sous Propositions. Le propriétaire peut accepter, refuser ou proposer d’autres conditions. La contre-offre conserve l’échéance initiale. Gardez le vaisseau désigné à quai et les deux lots disponibles jusqu’à l’accord. Si votre soute contient plusieurs exemplaires, le premier change de mains.',
  listing:
    'Sous Enchères, Mettre en vente occupe un emplacement libre sur votre marché. Choisissez un objet exposé, un personnage libre ou une planète admissible. Fixez la ressource de paiement et le prix. La signature prélève un dépôt en piles à combustible, sans remboursement. Videz une coque avant de la vendre. La mise en vente libère son équipage. La clôture impose à cet objet un délai de remise en vente. Les transferts, rééquipements et changements de propriétaire conservent ce délai. L’avis d’une mise en vente ou d’une proposition envoyée reste affiché tant que cette offre attend sa réponse.',
  world:
    'Pour une planète, examinez les relevés, les gouverneurs et les technologies disponibles. Comparez l’influence du vaisseau personnel au sol avec celle du gouvernement permanent. Cochez la case pour confirmer. La colonie et les réserves au sol changent de mains avec lui. Les vaisseaux gardent leur propriétaire. Dès la vente, les vôtres en orbite puisent dans leurs réservoirs et leurs rations. Les touches des mondes suivent le changement en quelques secondes, quel que soit le poste que vous occupez.',
  auction:
    'Acheter règle la vente au prix affiché. Pour un pli fermé, le port retient votre maximum entier. Si vous l’augmentez, seule la différence est prélevée. Les autres joueurs ne voient pas votre maximum. Un retrait avant la première enchère remet l’objet dans votre étalage. Une vente expirée le rend en privé. Si votre réserve est pleine, l’équipement invendu attend dans Retraits.',
  pricing:
    'Le maximum le plus élevé l’emporte. En cas d’égalité, la première offre gagne. Un seul enchérisseur paie le prix de réserve. Sinon le prix dépasse le maximum du deuxième sans excéder celui du gagnant.',
  claims:
    'Ouvrez Retraits pour les produits de vente, remboursements, équipements et retraits du visiteur. Sur votre monde, récupérez les biens dans le stock local. Ailleurs, envoyez un vaisseau au port d’origine. Il peut les retirer depuis l’orbite même si le droit d’atterrir a été retiré. Dans un port en sous-effectif, charger un colis dans un vaisseau à quai attend l’ouverture du quai, comme le fret. Manque de place en soute ? Prenez une partie du lot. Si le monde a été détruit, choisissez une colonie restante.',
  vehicles:
    'Un vaisseau acheté reste en entrepôt. Affectez-lui un équipage complet pour le lancer à l’étranger. Dans Quai, choisissez Services du port pour lui acheter des provisions, de l’air ou du carburant. Un autre de vos vaisseaux sur place peut payer. Embarquez les unités terrestres achetées depuis la garnison locale. Les personnages rejoignent votre effectif. Retrouvez le reçu dans l’historique des ventes.',
  history:
    'L’historique des ventes réunit vos propres ventes, vos achats et les ventes où vous avez enchéri. Les ventes ouvertes viennent en premier, puis les dernières clôtures.',
  census:
    'Le recensement publie les totaux de l’univers, y compris les fonds et les séquestres. Il ne dit pas qui détient quoi.',
  recruit: {
    what: 'Une capsule amène un nouveau personnage sur votre compte. Il a l’une des six spécialités ci-dessous, toutes avec la même chance, et une rareté tirée au sort.',
    chances: (list: string) => `Chances par rareté : ${list}.`,
    bound: (days: number) => `Une nouvelle recrue ne peut pas être vendue pendant les ${days} premiers jours réels.`,
    tiles: 'À l’écran, chaque case est une marchandise : son prix pour une capsule, et une jauge de ce que le monde choisi en détient face à ce prix. Les marchandises que ce monde peut payer viennent en premier ; celle qui prend la plus petite part de sa réserve ouvre la marche. Une case grisée dit combien il manque. Les marchandises que ce monde ne détient pas sont repliées sous « Absentes de la réserve ».',
    why: 'Plus la galaxie détient d’une marchandise, plus une capsule en coûte. Payez avec ce qui est rare.',
    example: (dear: PodSide, cheap: PodSide) => `En ce moment, une capsule coûte ${dear.price} ${dear.of} mais seulement ${cheap.price} ${cheap.of} : la galaxie compte plus ${dear.of} que ${cheap.of}.`,
    same: (one: PodSide) => `En ce moment, une capsule coûte ${one.price} ${one.of}, autant qu’avec tout autre matériau de base.`,
    counts: 'Les prix sont fixés au recensement de la galaxie et ne bougent plus jusqu’au suivant. Une capsule ouverte ne les change pas. L’écran montre le temps restant, puis lit seul les nouveaux prix. Une flèche signale un prix qui a changé.',
    grace: (minutes: number) => `Un prix vu juste avant un recensement reste valable ${minutes} ${minutes > 1 ? 'minutes réelles' : 'minute réelle'}. Ensuite, si le prix a monté, rien n’est payé et le nouveau prix s’affiche. S’il a baissé, vous payez le plus bas.`,
    cap: (pods: number) => `Vous pouvez ouvrir ${pods} capsules par jour réel. Chaque ouverture libère sa place un jour réel plus tard.`,
    closed: 'Quand une capsule ne peut pas être ouverte, la touche dit pourquoi.',
    short: 'Pas assez de la marchandise : la touche indique la quantité qui manque. Choisissez-en une autre, apportez-en sur ce monde, ou prenez un autre monde.',
    spent: 'Toutes les capsules du jour sont ouvertes : attendez le temps indiqué sur la touche.',
    sealed: 'Aucun recrutement sous scellés\u00a0: un monde scellé reste grisé dans le choix du monde. Prenez-en un autre.',
    young: (days: number) => `Nouveau compte : la première capsule s’ouvre après ${days} jours de jeu. La touche montre le temps restant.`,
  },
  specialities: {
    look: 'Chaque personnage est féminin, masculin ou androgyne, et a son visage. Les deux sont tirés au recrutement et gardés à vie, même après une vente. Ils ne changent ni ses capacités ni son prix.',
    lead: 'Chaque fiche dit ce que fait la spécialité, avec le chiffre tiré pour cette personne. Ce chiffre ne change jamais. Deux personnages de même spécialité et de même rareté peuvent être très différents. Comparez les fiches avant toute affectation.',
    post: 'Un personnage sans poste n’a aucun effet. Affectez la recrue à un vaisseau, au gouvernement ou à un bâtiment. Chaque bâtiment indique les métiers acceptés et le gain avant cette affectation définitive. La fiche du personnage indique ensuite son lieu de travail. À bord, un spécialiste travaille pour votre monde tant que le vaisseau y est à quai. En orbite ou en vol, ce travail s’arrête.',
    best: 'Pour un même effet sur un monde ou à bord, seul le meilleur spécialiste compte. Les pilotes à bord du même vaisseau se cumulent. Chaque poste permanent sert son propre bâtiment.',
    roles: {
      pilot: (divisor: number, base: string) => `Moins de colons perdus à chaque vol du vaisseau. Sans pilote, le risque de base d’une traversée est de ${base}. Un pilote en retire le chiffre tiré divisé par ${divisor}, et la fiche donne les points retirés. Avec assez de pilotes, la traversée elle-même ne fait plus de victime. Aucun effet au gouvernement.`,
      engineer: 'Construction et améliorations plus courtes sur ce monde. La durée est fixée au moment de l’ordre. Les vaisseaux du chantier gardent la leur.',
      merchant: 'À bord d’un vaisseau à quai, des frais de marché réduits pour vous dans les fonds de ce port. Au gouvernement, des frais de marché plus élevés au profit du monde, à la charge de quiconque y commerce.',
      diplomat: (points: number) => `Davantage d’appels par période, depuis n’importe lequel de vos mondes. La fiche donne un appel pour environ ${points} points tirés, et toujours un au moins.`,
      soldier: 'À bord, un tir plus puissant pour les batteries de ce vaisseau. Au gouvernement, un tir plus puissant pour vos propres armes au sol sur ce monde. Les armes d’un allié y gardent leur puissance habituelle.',
      scientist: 'Un déblocage moins cher sur ce monde. La réduction maximale du déblocage reste applicable.',
    },
    draw: 'Chiffre tiré selon la rareté',
  },
  exampleTitle: 'Essayer une enchère sous pli fermé',
  exampleLead:
    'Saisissez un prix de réserve et deux offres admissibles. La première offre est prioritaire en cas d’égalité. Cette simulation applique la règle du jeu sans rien dépenser.',
  reserve: 'Réserve (T)',
  earlier: 'Première offre (T)',
  later: 'Seconde offre (T)',
  invalid: 'Saisissez des montants positifs. Les deux offres doivent atteindre le prix de réserve.',
  first: 'La première offre gagne',
  second: 'La seconde offre gagne',
  price: 'Prix',
  unused: 'Rendu au gagnant',
  facts: {
    shield: 'Plafond de réception par jour UTC pour les nouveaux comptes',
    age: 'Durée du plafond à partir de la création du compte',
    starter: 'Durée du lien au monde natal',
    slots: 'Emplacements par marché et par niveau',
    reprice: 'Délai minimal entre deux changements de prix fixe',
    proposal: 'Propositions ouvertes par objet demandé et par port',
    daily: 'Propositions par jour glissant',
    expiry: 'Échéance initiale d’une proposition',
    minimum: 'Dépôt initial minimal par ressource',
    provider: 'Commission du fournisseur par niveau de fonds',
    house: 'Frais de base du marché sur chaque entrée',
    casino: 'Hausse relative des frais par niveau de casino',
    district: 'Hausse du plafond quotidien par niveau de district commercial',
    hover: 'Ordres automatiques par vaisseau',
    ceiling: 'Prix maximal par rapport au cours du recensement',
    buffer: 'Réserve privée au sol',
    room: 'Places par niveau d’un entrepôt actif',
    bond: 'Part de l’estimation versée en dépôt',
    upgrade: 'Niveau minimal du marché pour les plis fermés',
    duration: 'Durées de vente sous pli fermé',
    bump: 'Majoration sur le maximum du deuxième',
    relist: 'Délai de remise en vente après clôture',
    trim: 'Part retranchée aux deux extrémités avant la moyenne pondérée',
    base: 'Base et prix minimal de la capsule',
    exponent: 'Exposant du rapport des stocks',
    poolRule:
      'À chaque étape, retranchez les deux commissions de la quantité entrante. Multipliez cette entrée nette par la réserve de sortie, puis divisez par la somme de la réserve d’entrée et de l’entrée nette. La commission du fournisseur reste dans le fonds. Les frais du marché rejoignent le stock planétaire.',
    appraisal:
      'Pour obtenir le cours du recensement, divisez le prix de la capsule dans la ressource de paiement par son prix dans la ressource demandée. Le cours vaut un avant le premier recensement. Les mêmes prix servent à évaluer en piles à combustible les matériaux de remplacement.',
    podRule:
      'Pour calculer le prix de recrutement, divisez le stock de cette ressource par la moyenne pondérée des stocks après retrait des extrêmes. Élevez le résultat à la puissance indiquée, multipliez par la base, arrondissez au centième de tonne et appliquez le prix minimal.',
  },
  units: {
    items: 'objets',
    tonnes: 'T',
    seconds: 'secondes réelles',
    hours: 'heures réelles',
    days: 'jours réels', gameDays: 'jours de jeu',
    duration: 'heures de jeu',
    bp: 'pb',
  },
} as const satisfies TextFields<typeof exchangeEn>;
