/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/MANUAL_PLAN.md §10.192 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/MANUAL_PLAN.md §§5, 10.97 */
/** @spec docs/BACKLOG.md#O2-37 | docs/BACKLOG.md#O3-5 | docs/GAME_BOOK.md §9/14/19 | docs/DIPLOMACY.md §4 | docs/MANUAL_PLAN.md §5, §10.87 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import type { TextFields } from '../i18n/en';
import type { diplomacyEn } from './diplomacyStrings';

export const diplomacyFr = {
  title: 'Communications et diplomatie',
  lead: 'Appelez un monde habité ou un vaisseau visible. Vous pouvez aussi appeler l’auteur d’une annonce du marché. Un seul appel à la fois par capitaine : le bouton revient dès qu’une réponse arrive ou que l’appel est écarté. Sa réponse insère une copie dans le canal. Si vous appelez une faction par le monde d’un membre, son fondateur reçoit l’appel. L’antenne de la barre de commandes signale les appels et les invitations à signer une charte.',
  signals:
    'Dans Communications, ouvrez Signaux. Répondez pour ouvrir un canal privé ou écartez l’appel. Seule la réponse établit le contact. Vous pouvez continuer à discuter même en guerre.',
  typing:
    'Entrée envoie le message. Maj + Entrée ajoute une ligne. Vos brouillons restent attachés à chaque conversation tant que vous passez d’un onglet à l’autre. Quitter les communications les efface.',
  tableTitle: 'Tables de médiation',
  tables:
    'Un monde diplomatique peut ouvrir une table et lui donner un nom. Invitez des contacts directs ou recevez un visiteur à quai. Les échanges restent réservés aux participants. Rejoindre la table n’ouvre aucun canal privé. L’hôte peut exclure un invité ou clore la discussion.',
  neutral:
    'Les cargos et les vaisseaux civils peuvent se poser dans un port neutre sans présentation préalable. Une interdiction locale ou une guerre leur ferme néanmoins le port. La perte du gouvernement diplomatique suspend la table et la vente de la planète la ferme.',
  factionTitle: 'Fonder ou rejoindre une faction',
  found:
    'Dans Factions, rédigez une charte depuis un quartier général actif. Invitez des contacts et attendez chaque signature. Le fondateur paie la ratification sur les réserves du siège. Le carburant stellaire peut remplacer les piles manquantes. Vous pouvez annuler le projet. Après ratification, le nom, l’insigne et le blason sont définitifs.',
  members:
    'Si la ratification intervient pendant votre lecture, relisez les conditions avant de décider. Signer la charte et adhérer ont des effets différents. Le fondateur modifie la charte et nomme les modérateurs. Ceux-ci peuvent inviter des contacts, exclure de simples membres ou les réintégrer. Les membres peuvent partir. Le fondateur reste. Une bannière retirée ne confère aucun droit. Seuls les membres actuels lisent le canal de la faction dans Tables rondes.',
  chartTitle: 'Partager une carte',
  charts:
    'Dans les archives, parcourez les rapports anciens et récents pour retrouver les offres en attente et les copies reçues. Revenez en tête pour voir les derniers rapports. Dans Cartes, partagez avec un contact la vue en direct d’une planète ou la portée d’un télescope actif. Chaque partage occupe une autorisation permanente. Sa révocation retire uniquement les informations empruntées. Une carte ne donne aucun contrôle sur le monde ou son stock.',
  copies:
    'Un rapport de balayage conserve vos propres observations à longue portée. L’envoi d’une copie est définitif. Avant une vente, seuls la cible, la date, le lieu et le prix sont dévoilés. L’acheteur doit accoster au port indiqué avec un vaisseau admissible et la cargaison demandée, ou du carburant stellaire pour la part manquante. Le paiement libère le rapport. Chaque partie peut annuler une vente en attente.',
  caveat:
    'Payer un rapport ou un passage constitue un échange. Les deux parties perdent leur protection initiale. Le plafond de réception quotidien des nouveaux comptes reste en vigueur.',
  grantsTitle: 'Gérer ses autorisations',
  grants:
    'Chaque niveau de district diplomatique et chaque voix diplomatique supplémentaire sur un monde augmentent vos plafonds. Un laissez-passer privé occupe aussi une autorisation permanente. Si votre capacité baisse, les autorisations existantes restent en place. Attendez de libérer une place pour en accorder une nouvelle. Un diplomate en poste sur un de vos mondes ajoute des appels, comme l’indique sa fiche. Le chapitre Salle du conseil explique qui porte une voix sur un monde.',
  illustrate: 'Essayer avec un seul monde',
  preview:
    'Modifiez le district et les voix pour mesurer leur apport sur un compte sans autre avantage. Cet essai ne conserve rien.',
  district: 'Niveau du district',
  voices: 'Voix diplomatiques',
  hails: 'Appels',
  slots: 'Autorisations',
  accessTitle: 'Admission et services',
  access:
    'Dans Accès, choisissez une colonie. La règle Amis admet un allié local ou un membre actuel de la même faction. La règle Voisins exige un vol direct depuis une planète proche. Un détour ou une porte ne convient pas. Parmi les ports actifs, la règle la plus souple et le séjour le plus long prévalent.',
  visit:
    'Les réservations occupent d’abord les plus petits quais. Si tous les quais adaptés à votre coque sont pris, attendez en orbite. Si aucun n’est assez grand, cherchez un autre port. À la fin du séjour, le visiteur retourne en orbite et recommence à consommer du carburant. Dans un sanctuaire, tout vaisseau de combat visiteur exige une autorisation explicite, même pour se poser hors port. Les limites portuaires et les risques en orbite demeurent. L’autorisation militaire qu’un hôte vous a accordée figure sur la fiche du monde dès que vous voyez ce monde.',
  facilities:
    'L’hôte choisit qui peut accéder à l’atelier et fixe son prix dans Services du port. Le visiteur signe pour des points de coque avant le début des travaux. Le remisage d’un allié exige l’accord du monde et un entrepôt privé ouvert aux invités, avec une place de sa taille. À quai chez l’hôte, choisissez Remiser chez cet allié. Sur la carte, la ligne Stationnement des visiteurs de la fiche du monde indique les tailles qui ont encore une place. Un véhicule admis par ce seul stationnement n’entre pas dans une salle fermée aux invités. La réserve au sol reste à l’hôte. Le vaisseau d’un invité reste caché même si la salle s’ouvre plus tard. L’hôte choisit aussi s’il accepte les unités terrestres alliées. Il paie l’entretien. L’invité garde le commandement.',
  guest:
    'Entreposer un vaisseau libère son équipage. Même après la perte de vos droits, vous pouvez récupérer une coque remisée ou achetée. Reconstituez d’abord son équipage dans l’entrepôt d’accueil et achetez ses provisions dans Services du port. La remise demande un spatioport actif sur ce monde. La sortie demande un quai libre, sauf si le monde n’a plus aucun spatioport. Un siège, un séquestre ou un rééquipement peuvent retarder le départ.',
  gates:
    'Inspectez la porte depuis le chantier ou depuis un vaisseau à l’une des extrémités. Chaque monde fournit sa part au fil des travaux. Une porte commune attend la fin des deux parts. Si un monde abandonne, les deux commandes s’arrêtent et chaque monde récupère la moitié de ce qu’il a fourni. Attendez l’ouverture du passage. Des barres ambrées signalent une autorisation manquante. Une liaison hors de votre champ de vision ne dévoile aucune carte lointaine. Le propriétaire peut délivrer un laissez-passer nominatif à ses contacts. Sans laissez-passer, une porte privée est réservée aux propriétaires des deux extrémités. Le laissez-passer ne paie pas le péage. Le vaisseau paie avec la cargaison demandée. S’il en manque en soute, choisissez un type de carburant sous la porte et lisez ce qui reste au réservoir. Si le monde distant a disparu, la porte débouche encore dans l’espace près des ruines, sans porte de retour. Vérifiez le carburant et les vivres. Les colons et vaisseaux personnels ne peuvent pas prendre cette sortie.',
  warTitle: 'Guerre et paix',
  war: 'Dans Accès, déclarez la guerre à un contact direct. Ouvrir le feu peut aussi déclencher les hostilités. La guerre suspend le commerce, les autorisations mutuelles et les droits des alliés entre les deux empires. Une interdiction locale se limite à la colonie choisie. Les unités terrestres alliées risquent une saisie dès la perte des droits.',
  peace:
    'Proposez la paix dans Guerre et paix. L’autre souverain doit l’accepter. Une nouvelle attaque peut interrompre les négociations. La paix peut rétablir les anciens droits sauf en présence d’une interdiction locale. L’avis d’une offre encore en attente, paix ou rapport à payer, disparaît dès que l’autre partie répond.',
  exact: {
    messages: 'Messages récents par canal',
    lengths: 'Longueur du message ou de la charte',
    tableLength: 'Longueur du nom de la table',
    name: 'Longueur du nom de la faction',
    tag: 'Longueur de l’insigne',
    founders: 'Fondateurs, auteur du projet compris',
    mint: 'Ratification en piles à combustible',
    grace: 'Bannière retirée',
    window: 'Période de décompte des appels',
    baseHails: 'Appels de base par période',
    baseGrants: 'Autorisations permanentes de base',
    diplomat: 'Meilleur diplomate en poste, appels ajoutés au plus',
    increment: 'Par niveau ou voix supplémentaire',
    tier: 'Niveau de partage d’une planète',
    deep: 'Niveau de copie de rapport',
    report: 'Fourchette de prix d’un rapport',
    young: 'Plafond de réception par jour UTC',
    age: 'Durée du plafond de réception',
    distance: 'Distance maximale du vol direct',
    docks: 'Réservations par groupe et par port',
    defaultStay: 'Séjour ordinaire du visiteur',
    limits: 'Durée de séjour autorisée',
    wear: 'Usure à l’atterrissage en part de la coque maximale',
    guestCrew: 'Équipage par taille',
    retrieval: 'Déploiement par taille',
    impound: 'Durée de la saisie',
  },
  units: {
    hours: 'h de jeu',
    real: 'h réelles',
    days: 'jours réels',
    pcs: 'pc',
    tonnes: 'T',
    chars: 'caractères',
    sizes: 'S / M / L',
  },
} as const satisfies TextFields<typeof diplomacyEn>;
