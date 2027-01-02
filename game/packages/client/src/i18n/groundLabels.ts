/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
import {
  COMBAT, GROUND, HABITAT, INTEL_TIER_STRATEGIC, LANDING_SEATS, people,
} from '@atg/shared';
import { leafletLabels } from './groundLeaflet';
import type { Language } from './terms';

export function groundLabels(lang: Language) {
  const fr = lang === 'fr';
  const n = (value: number) => people(value,lang);
  const scope = INTEL_TIER_STRATEGIC;
  return {
    terms:leafletLabels(lang),
    tab: fr ? 'Assauts' : 'Assaults',
    open: fr ? 'Ouvrir l’assaut' : 'Open assault',
    receipt: fr ? 'Lire le rapport' : 'Read report',
    active: fr ? 'Assauts en cours' : 'Live assaults',
    past: fr ? 'Assauts terminés' : 'Past assaults',
    ships: fr ? 'Transports civils' : 'Civil transports',
    worlds: fr ? 'Consignes permanentes' : 'Standing orders',
    command: fr ? 'Ordres au sol' : 'Ground orders',
    reading: fr ? 'Situation au sol' : 'Ground reading',
    selection: fr ? 'Choisir un assaut, un transport ou une planète' : 'Choose an assault, a transport or a world',
    waiting: fr ? 'Lecture des assauts…' : 'Reading ground operations…',
    emptyDesk: fr ? 'Aucun assaut à suivre. Préparez une planète ou construisez un Civil au chantier naval.'
      : 'No assaults to follow. Set orders on a world or build a Civil at the shipyard.',
    noShips: fr ? 'Construisez un Civil au chantier naval pour embarquer un groupe.'
      : 'Build a Civil at the shipyard to embark a party.',
    noWorlds: fr ? 'Seules vos planètes reçoivent des consignes.' : 'Only your worlds take standing orders.',
    noFights: fr ? 'Aucun assaut en cours.' : 'No live assaults.',
    noOperations: fr ? 'Aucun abordage, atterrissage forcé ou assaut en cours.'
      : 'No boarding, forced landing or ground assault underway.',
    missing: fr ? 'Ce relevé n’est plus disponible. Actualisez ou choisissez une autre ligne.'
      : 'This reading is no longer available. Refresh or choose another entry.',
    session: fr ? 'La session a changé. Reconnectez-vous pour retrouver vos ordres.'
      : 'Your session changed. Sign in again to see your orders.',
    stale: fr ? 'Les ordres en vigueur ont changé. Comparez-les à votre saisie avant de la reprendre.'
      : 'The orders in force have changed. Compare them with your entry before reusing it.',
    changed: fr ? 'La situation a changé. Fermez cette fenêtre et vérifiez le nouveau relevé.'
      : 'Conditions changed. Close this window and check the new reading.',
    saved: fr ? 'Votre saisie reste disponible.' : 'Your entry is still here.',
    reuse: fr ? 'Reprendre ma saisie' : 'Reuse my entry',
    unknown: fr ? 'Inconnu' : 'Unknown',
    side: { attack:fr ? 'Votre attaque' : 'Your attack', defence:fr ? 'Votre défense' : 'Your defense' },
    phase: {
      descent:fr ? 'Descente en cours' : 'Descending', fighting:fr ? 'Combat au sol' : 'Fighting ashore',
      taken:fr ? 'Planète conquise' : 'World taken', repelled:fr ? 'Assaut repoussé' : 'Assault repelled',
      cancelled:fr ? 'Assaut interrompu' : 'Assault ended early',
    },
    landing: {
      descent:fr ? 'En descente' : 'Descending', waiting:fr ? 'À terre, en attente de la prochaine heure' : 'Ashore, waiting for the next hour',
      ashore:fr ? 'À terre' : 'Ashore', turned:fr ? 'Demi-tour' : 'Turned back', wreck:fr ? 'Détruit, tous les passagers perdus' : 'Wrecked, everyone aboard lost',
    },
    action: {
      offer:fr ? 'Demander la reddition' : 'Ask for surrender',
      answer:fr ? 'Répondre' : 'Answer',
      load:fr ? 'Vérifier l’embarquement' : 'Review embarkation', return:fr ? 'Vérifier le retour' : 'Review return',
      land:fr ? 'Débarquer le groupe' : 'Land the party', relieve:fr ? 'Envoyer des renforts' : 'Send relief',
      priorities:fr ? 'Envoyer les priorités' : 'Send priorities', defend:fr ? 'Répondre à l’assaut' : 'Answer the assault',
      withdraw:fr ? 'Se retirer de l’assaut' : 'Withdraw from the assault',
      standing:fr ? 'Enregistrer les consignes' : 'Save standing orders',
    },
    done: {
      load:fr ? 'Groupe à bord. Prévoyez les vivres dans Flotte avant de partir.' : 'Party aboard. Provision the ship in Fleet before departure.',
      return:fr ? 'Groupe revenu dans la colonie.' : 'Party returned to the colony.',
      land:fr ? 'Descente ordonnée.' : 'Descent ordered.', relieve:fr ? 'Renforts envoyés.' : 'Relief sent.',
      priorities:fr ? 'Priorités transmises.' : 'Priorities sent.', defend:fr ? 'Réponse transmise.' : 'Answer sent.',
      withdraw:fr ? 'Repli ordonné.' : 'Withdrawal ordered.', standing:fr ? 'Consignes enregistrées.' : 'Standing orders saved.',
    },
    trade:fr ? 'Métier' : 'Trade', ready:fr ? 'Disponibles' : 'Available', take:fr ? 'Embarquer' : 'Embark',
    call:fr ? 'Appeler' : 'Call', total:fr ? 'Total' : 'Total',
    counts:fr ? 'Saisissez des milliers entiers, zéro compris.' : 'Enter whole thousands, including zero.',
    invalid:fr ? 'Utilisez des nombres entiers positifs ou nuls dans chaque case.'
      : 'Enter a whole number or zero in every field.',
    exceeds:fr ? 'Si l’effectif manque, seuls les adultes disponibles répondront.'
      : 'If numbers fall short, only available adults will answer.',
    available:fr ? 'Adultes de la colonie' : 'Adults in the colony',
    ashore:fr ? 'À terre' : 'Ashore', losses:fr ? 'Pertes' : 'Losses', posted:fr ? 'En poste' : 'Posted',
    aboard:fr ? 'À bord' : 'Aboard', trip:fr ? 'Pertes en vol' : 'Flight losses',
    uponDescent:fr ? 'Au départ de la descente' : 'At start of descent',
    roll:fr ? 'Votre groupe au sol' : 'Your party ashore', finalRoll:fr ? 'Votre dernier relevé' : 'Your final reading',
    defenders:fr ? 'Vos défenseurs' : 'Your defenders', byTrade:fr ? 'Par métier' : 'By trade',
    next:fr ? 'Prochaine affectation' : 'Next posting', hour:fr ? 'Heures de jeu écoulées' : 'Game hours elapsed',
    resolving:fr ? 'Résolution en cours…' : 'Awaiting the result…',
    beforeLanding:fr ? 'Les affectations commencent au posé.' : 'Posting begins at touchdown.',
    corridor:fr ? 'Vaisseau de combat M' : 'Combat ship M',
    passage:fr ? 'Le M se pose et doit rester en place. Le Civil risque les tirs et reste en survol après le débarquement.'
      : 'The M docks and must hold the corridor. The Civil risks incoming fire and stays in hover after landing.',
    shipOrders:fr ? 'Ouvrir dans Flotte' : 'Open in Fleet',
    chooseM:fr ? 'Choisissez le M qui tiendra le passage.' : 'Choose the M to hold the corridor.',
    arriveM:fr ? 'Dans Flotte, envoyez un vaisseau de combat M libre survoler la même planète étrangère que le Civil.'
      : 'In Fleet send a free combat M to hover with the Civil over the same foreign world.',
    noTarget:fr ? 'Aucune colonie étrangère identifiée. Vérifiez la destination des deux vaisseaux dans Flotte.'
      : 'No foreign colony identified. Check the destination of both ships in Fleet.',
    noM:fr ? 'Construisez un vaisseau de combat M au chantier naval. Envoyez-le survoler la cible avec le Civil.'
      : 'Build a combat M at the shipyard. Fly it into hover with the Civil over the target.',
    lostM:fr ? 'Le M choisi a quitté la position. Choisissez à nouveau.' : 'Your chosen M left the position. Choose again.',
    dock:fr ? 'Dans Flotte, posez le Civil à un port actif de votre empire.'
      : 'In Fleet dock the Civil at an active port on one of your worlds.',
    fly:fr ? 'Dans Flotte, faites les provisions et envoyez ce Civil et un vaisseau de combat M survoler la même planète étrangère. Revenez ici pour débarquer.'
      : 'In Fleet provision this Civil and fly it with a combat M into hover over the same foreign world. Return here to land.',
    voyage:fr ? 'Le groupe consomme des vivres et risque des pertes à chaque trajet. Le premier groupe doit débarquer avec un soldat en vie.'
      : 'The party needs provisions and risks losses on each flight. The first party must land with a living soldier.',
    noSoldier:fr ? 'Sans soldat en vie au posé, le premier assaut échoue. Renforcez un assaut ou ramenez le groupe au port.'
      : 'Without a living soldier at touchdown the first assault fails. Reinforce a fight or return the party to port.',
    unprepared:fr ? 'Sans préparation, même si le ciel est libre, seuls ' + n(GROUND.unprepared) + ' adultes peuvent tenir les postes à la fois.'
      : 'An unprepared first party can post only ' + n(GROUND.unprepared) + ' adults at a time even under clear skies.',
    crew:fr ? 'Complétez l’équipage et faites le plein dans Flotte.' : 'Complete the crew and refuel in Fleet.',
    busy:fr ? 'Vaisseau indisponible. Dans Flotte, vérifiez l’état, les ordres et les travaux en cours.'
      : 'Ship unavailable. Check its condition, orders and work in Fleet.',
    atPort:fr ? 'Port de départ' : 'Departure port',
    quay:fr ? 'Ouverture du quai' : 'Quay opens',
    capacity:fr ? 'Places libres à bord' : 'Room aboard', limit:fr ? 'Départs possibles au port' : 'Port departure limit',
    free:fr ? 'Conteneurs libres' : 'Free containers', perBox:fr ? 'Par conteneur' : 'Per container',
    reserve:fr ? 'Les places dépendent des passagers et des conteneurs libres. Le port garde au moins ' + n(HABITAT.leaveAtHome) + ' habitants, dont un millier d’adultes actifs.'
      : 'Both passenger seats and free containers limit the party. The port keeps at least ' + n(HABITAT.leaveAtHome) + ' residents, including a thousand working adults.',
    problem: {
      port:fr ? 'Activez un port sur cette planète ou choisissez un autre port.' : 'Activate a spaceport here or choose another port.',
      empty:fr ? 'Choisissez les adultes à embarquer.' : 'Choose the adults to embark.',
      trade:fr ? 'Un métier dépasse l’effectif disponible. Réduisez la quantité.' : 'One trade exceeds the available adults. Reduce its count.',
      space:fr ? 'Libérez des conteneurs et des places ou réduisez le groupe.' : 'Free containers and seats or reduce the party.',
      reserve:fr ? 'Réduisez le groupe pour garder la réserve de la colonie.' : 'Reduce the party to keep the home reserve.',
      minimum:fr ? 'Pour partir sans affectation, embarquez au moins ' + n(LANDING_SEATS.s) + ' adultes.'
        : 'Embark at least ' + n(LANDING_SEATS.s) + ' adults to leave without an assignment.',
    },
    mission:fr ? 'Destination du groupe' : 'Party assignment',
    first:fr ? 'Groupe libre' : 'Unassigned party',
    assignment:fr ? 'Dès ' + n(LANDING_SEATS.s) + ' adultes, un groupe libre peut ouvrir un assaut ou en renforcer un. Un groupe affecté ne peut servir que cet assaut.'
      : 'With at least ' + n(LANDING_SEATS.s) + ' adults a free party can start or reinforce an assault. An assigned party can only serve its own assault.',
    bound:fr ? 'Renforts pour' : 'Relief for',
    ended:fr ? 'Cet assaut n’est plus ouvert. Revenez à un de vos ports pour faire descendre le groupe.'
      : 'This assault is no longer open. Bring the party back to one of your ports.',
    noRelief:fr ? 'Dans Flotte, envoyez un autre Civil chargé survoler cette planète. Un petit groupe peut embarquer pour cet assaut depuis un de vos ports.'
      : 'In Fleet bring another loaded Civil into hover here. A small party can embark for this assault at one of your ports.',
    relief:fr ? 'Renforts' : 'Relief', ownFlights:fr ? 'Vos descentes' : 'Your descents',
    waitRelief:fr ? 'Les renforts débarqués attendent la prochaine heure avant de rejoindre les postes.'
      : 'Relief that lands waits for the next hour before joining the posts.',
    withdrawn:fr ? 'Le repli arrête l’assaut sans remboursement. Les groupes encore en vol font demi-tour. Tous les survivants à terre rejoignent la colonie, même les renforts en attente.'
      : 'Withdrawal ends the assault without a refund. Parties still aloft turn back. All survivors ashore join the colony, including waiting relief.',
    settled:fr ? 'Les survivants à terre rejoignent la population de la planète, quel que soit le vainqueur.'
      : 'Survivors ashore join the local population, whoever wins.',
    rules: (share: string) => fr
      ? 'Les assaillants prennent un bâtiment dès ' + share + ' de contrôle. Pour gagner, ils doivent tenir ensemble au moins ' + share + ' des bâtiments qui comptent. S’il y en a un ou deux, il les faut tous.'
      : 'Attackers take a building at ' + share + ' control or more. To win they must hold at least ' + share + ' of the buildings that count at the same time. With one or two they need them all.',
    protection:fr
      ? 'Sans réponse à cet assaut au posé, les consignes permanentes s’appliquent et la planète est protégée au moins ' + GROUND.absentHours + ' heures de jeu. Avec une réponse au posé, le minimum est de ' + COMBAT.occupationHours + ' heures de jeu. Une réponse plus tardive ne réduit jamais ce délai.'
      : 'Without a reply to this assault by touchdown, standing orders apply and the world is safe for at least ' + GROUND.absentHours + ' game hours. With a reply by touchdown the minimum is ' + COMBAT.occupationHours + ' game hours. A later reply never shortens it.',
    standing:fr ? 'En votre absence, ces adultes sont appelés au posé. Sans consignes, personne n’est appelé. Une réponse à un assaut reste prioritaire.'
      : 'In your absence these adults are called at touchdown. Without orders no one is called. A reply to a specific assault takes precedence.',
    firstCall:fr ? 'Votre réponse remplace les consignes pour ce débarquement et fixe le premier appel.'
      : 'Your reply replaces standing orders for this landing and sets the first call.',
    extra:fr ? 'Appelez des adultes supplémentaires pour la prochaine heure. Laissez les quantités à zéro pour ne changer que les priorités.'
      : 'Call additional adults for the next hour. Leave counts at zero to change only priorities.',
    keepCall:fr ? 'Pour changer seulement les priorités, conservez les quantités en attente.'
      : 'To change priorities alone, keep the waiting counts.',
    replacement:fr ? 'Une nouvelle réponse remplace tout l’appel en attente, même avec des zéros.'
      : 'A new answer replaces the entire waiting call, even with zeros.',
    reviewCost:fr ? 'Vérifiez les postes libérés, les formations perdues et la production avant de confirmer.'
      : 'Check vacancies, lost lessons and daily output before confirming.',
    cost:fr ? 'Un appel retire des adultes de la colonie. Des postes peuvent rester vides et des élèves perdre leur formation.'
      : 'A call takes adults out of the colony. Jobs can fall vacant and pupils can lose their lessons.',
    pending:fr ? 'Appel en attente' : 'Call waiting',
    unknownCall:fr ? 'État de l’appel inconnu. Actualisez pour vérifier vos consignes.'
      : 'Call status unknown. Refresh to check your orders.',
    spent:fr ? 'Dernier appel appliqué' : 'Last call applied',
    signed:fr ? 'Consignes en vigueur' : 'Orders in force',
    priorities:fr ? 'Ordre des bâtiments' : 'Site order',
    priority:fr ? 'Priorité' : 'Priority',
    ordered:fr ? 'Priorités transmises' : 'Submitted priorities',
    edit:fr ? 'Votre saisie' : 'Your entry',
    sites:fr ? 'Bâtiments repérés' : 'Surveyed sites',
    site:fr ? 'Repère' : 'Contact',
    control:fr ? 'Contrôle des assaillants' : 'Attacker control',
    taken:fr ? 'Pris' : 'Taken', contested:fr ? 'Sous le seuil' : 'Below threshold',
    firstSites:fr ? 'Choisissez les bâtiments dans l’ordre voulu. Appuyez de nouveau pour retirer un choix. Les flèches changent son rang. Les autres suivent dans l’ordre habituel.'
      : 'Choose sites in order. Press again to remove a choice. Use the arrows to change rank. The rest follow in their usual order.',
    blind:fr ? 'Bâtiments inconnus. Placez la cible à portée d’un télescope de niveau ' + scope + '. Sans priorité, les postes suivent l’ordre habituel.'
      : 'Sites unknown. Bring the target within range of a level ' + scope + ' telescope. Without priorities the posts follow the usual order.',
    noSites:fr ? 'Aucun bâtiment signalé.' : 'No sites reported.',
    noPriority:fr ? 'Ordre habituel' : 'Usual order',
    up:fr ? 'Monter' : 'Move up', down:fr ? 'Descendre' : 'Move down',
    lostSite:fr ? 'Repère perdu. Retirez-le ou retrouvez sa position.' : 'Contact lost. Remove it or restore sight.',
    remove:fr ? 'Retirer' : 'Remove',
    posting:fr ? 'Les priorités s’appliquent à la prochaine affectation. Un repère peut être un chantier qui ne compte pas pour la conquête.'
      : 'Priorities apply at the next posting. A contact may be a construction site that does not count towards conquest.',
    confirmLoad:fr ? 'Embarquer le groupe' : 'Embark the party',
    confirmReturn:fr ? 'Réintégrer la colonie' : 'Return to the colony',
    containers:fr ? 'Conteneurs du groupe' : 'Party containers',
    remaining:fr ? 'Restent dans la colonie' : 'Left in the colony',
    leaving:fr ? 'Départ' : 'Leaving', returning:fr ? 'Retour' : 'Returning',
    vacancies:fr ? 'Postes libérés' : 'Vacant posts', lessons:fr ? 'Élèves perdant leur formation' : 'Pupils losing lessons',
    work:fr ? 'Chantier' : 'Construction work',
    daily:fr ? 'Besoins du groupe par jour de jeu' : 'Daily needs of this party',
    meals:fr ? 'Repas' : 'Meals',
    net:fr ? 'Solde de la colonie par jour de jeu, consommation déduite' : 'Daily net output of the colony after local use',
    before:fr ? 'Avant' : 'Before', after:fr ? 'Après' : 'After', resource:fr ? 'Matière' : 'Material',
    unchanged:fr ? 'Aucun changement de production nette.' : 'No change in net output.',
    returnHint:fr ? 'Les survivants rejoignent la population de cette planète. Les anciens postes et les cours perdus ne sont pas rétablis automatiquement.'
      : 'Survivors join the population of this world. Previous jobs and lost lessons are not restored automatically.',
  };
}
