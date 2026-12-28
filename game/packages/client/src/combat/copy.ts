/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.2 | docs/DESIGN_SYSTEM_APP.md §14.135 | docs/MANUAL_PLAN.md §10.118 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O6-71 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §§5, 7 | docs/DAT.md §§14.33, 14.64 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.83 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-12 | docs/COMBAT.md §§4–5/14/23 | docs/DAT.md §14.52 | docs/DESIGN_SYSTEM_APP.md §14.72 | docs/MANUAL_PLAN.md §10.51 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§9.2/§10 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6/§14 | docs/MANUAL_PLAN.md §6 */
import { groundLabels } from '../i18n/groundLabels';
import { formatWatch } from '../i18n/displayUnits';
import { term, titleTerm } from '../i18n/catalogue';
import { useLanguage } from '../i18n/session';
import {
  COMBAT,
  MIN_CREW,
  people,
  UNIT_INSTALL_CONCURRENCY,
  UNIT_UPKEEP_CELLS_PER_DAY,
  type CombatOrder,
  type CombatPosture,
  type CombatPriority,
  type CombatShip,
  type GroundPosture,
  type HullIdentity,
  type ReportKind,
  ALL_UNIT_KEYS,
  type UnitKey,
  type UnitState,
} from '@atg/shared';
import { durationPair, remainingPair, span } from '../hooks/durations';
import { routeValue } from '../i18n/issuedNames';

export const groundPolicies: readonly GroundPosture[] = ['hold', 'respond', 'unknown', 'all'];

function messages(french: boolean) {
  // Retain every pilot's established precision on the narrow scope.
  const reading = (value: number, precision?: number, fixed = false) => {
    const shown = precision === undefined || fixed ? value : Number(value.toFixed(precision));
    return routeValue(shown, french ? 'fr' : 'en', fixed ? precision : undefined);
  };
  // The names of the catalogue: the technology map and the Codex say the same.
  const unitNames = Object.fromEntries(
    ALL_UNIT_KEYS.map((key) => [key, titleTerm(french ? 'fr' : 'en', key)]),
  ) as Record<UnitKey, string>;
  const targets: Record<UnitKey, string> = {
    turret_light: french ? 'Vaisseaux en vol stationnaire' : 'Hovering ships',
    turret_heavy: french ? 'Vaisseaux en vol stationnaire' : 'Hovering ships',
    cannon: french
      ? `Vol stationnaire jusqu’à ${reading(COMBAT.bandPc)} pc inclus`
      : `Hovering within ${reading(COMBAT.bandPc)} pc`,
    tank_ground: french
      ? `Vaisseaux au sol ou en atterrissage forcé ×${reading(COMBAT.tankSpecialty)}`
      : `Landed and force-landing ships ×${COMBAT.tankSpecialty}`,
    tank_antiair: french
      ? `Survol, atterrissage forcé et sol ×${reading(COMBAT.tankSpecialty)}`
      : `Hovering, landing and landed ships ×${COMBAT.tankSpecialty}`,
    tank_combined: french ? 'Survol, atterrissage forcé et sol' : 'Hovering, landing and landed ships',
  };
  const deployment: Record<UnitState, string> = {
    stored: french ? 'En réserve' : 'In reserve',
    cargo: french ? 'À bord' : 'Aboard',
    installing: french ? 'Déploiement' : 'Deploying',
    installed: french ? 'En position' : 'Deployed',
    returning: french ? 'Retour' : 'Returning',
    impounded: french ? 'Saisi' : 'Impounded',
    escrow: french ? 'Retrait local' : 'Local collection',
  };
  const postures: Record<CombatPosture, string> = {
    hold: french ? 'Cessez le feu' : 'Hold fire',
    respond: french ? 'Riposte' : 'Return fire',
    escort: french ? 'Escorte' : 'Escort',
    unknown: french ? 'Inconnus' : 'Unknowns',
    all: french ? 'Tous' : 'Everyone',
  };
  const policyHint: Record<CombatPosture, string> = {
    hold: french
      ? 'Ordres manuels uniquement. Aucun tir automatique.'
      : 'Manual orders only. No automatic fire.',
    respond: french
      ? 'Riposter à toute attaque, même d’un ami.'
      : 'Fire back when attacked, including by a friend.',
    escort: french
      ? 'Défendre un membre proche de la flotte ou un allié attaqué.'
      : 'Defend a nearby fleet mate or ally under attack.',
    unknown: french
      ? 'Intercepter les visiteurs sans liaison ni alliance.'
      : 'Intercept visitors without a channel or alliance.',
    all: french
      ? 'Intercepter tous les visiteurs à portée, alliés compris.'
      : 'Intercept every visitor in range, including allies.',
  };
  const priorityNames: Record<CombatPriority, string> = {
    focus: french ? 'Tirs concentrés' : 'Focus fire',
    weakest: french ? 'Moins de PV' : 'Lowest HP',
    strongest: french ? 'Attaque la plus forte' : 'Highest attack',
  };

  const copy = {
    title: french ? 'Défense' : 'Defense',
    navigation: french ? 'Postes de défense' : 'Defense stations',
    overview: french ? 'Commandement de la flotte' : 'Fleet command',
    tabs: {
      contacts: 'Contacts',
      battles: french ? 'Combats' : 'Battles',
      garrison: french ? 'Garnison' : 'Garrison',
      assaults: groundLabels(french?'fr':'en').tab,
      reports: french ? 'Rapports' : 'Reports',
    },
    refresh: french ? 'Actualiser la défense' : 'Refresh defense',
    retry: french ? 'Réessayer' : 'Try again',
    loading: french ? 'Connexion en cours…' : 'Establishing contact…',
    unavailable: french
      ? 'Aucun signal de la défense. Vérifiez la connexion puis réessayez.'
      : 'No signal from Defense. Check the connection and try again.',
    refused: french
      ? 'Ordre refusé. Vérifiez votre sélection puis réessayez.'
      : 'Order refused. Check the selection and try again.',
    sending: french ? 'Transmission…' : 'Transmitting…',
    confirm: french ? 'Confirmer l’ordre' : 'Confirm order',
    cancel: french ? 'Annuler' : 'Cancel',
    dismiss: french ? 'Fermer' : 'Dismiss',
    shield: french ? 'Bouclier fondateur' : 'Founder shield',
    shieldLost: french ? 'Bouclier perdu' : 'Shield forfeited',
    shieldExpired: french ? 'Bouclier expiré' : 'Shield expired',
    shieldHint: french
      ? `Pendant ${COMBAT.shieldDays} jours réels, votre monde natal protège les biens à moins de ${reading(COMBAT.shieldPc)} pc. Une action hostile ou un échange avec un autre souverain lève cette protection.`
      : `Your starter protects assets within ${reading(COMBAT.shieldPc)} pc for ${COMBAT.shieldDays} real days. Hostile action or trading with another Sovereign ends this protection.`,
    shieldLostHint: french
      ? 'Les hostilités ou le commerce ont désactivé votre bouclier. Le plafond de réception des nouveaux comptes reste en vigueur.'
      : 'Hostilities or trade ended your account shield. The new-account receiving limit still applies.',
    shieldExpiredHint: french
      ? 'La période de fondation est terminée. Le délai de grâce des colonies et le sanctuaire s’appliquent séparément.'
      : 'The founding period has ended. Colony grace and sanctuary apply separately.',
    protected: french ? 'Protégé' : 'Protected',
    unprotected: french ? 'Exposé' : 'Exposed',
    quota: french ? 'Reçu aujourd’hui' : 'Received today',
    quotaHint: french
      ? `Les nouveaux comptes peuvent recevoir ${reading(COMBAT.receiptLimitT)} T par jour UTC pendant ${COMBAT.shieldDays} jours réels.`
      : `New accounts may receive ${reading(COMBAT.receiptLimitT)} T per UTC day for ${COMBAT.shieldDays} real days.`,
    noQuota: french ? 'Aucun plafond initial' : 'No founding limit',
    local: 'Local',
    station: 'Station',
    telemetry: french ? 'Position actuelle' : 'Live position',
    ships: french ? 'Vaisseaux' : 'Ships',
    ground: 'Surface',
    activity: french ? 'Opérations' : 'Operations',
    fleet: french ? 'Votre flotte' : 'Your fleet',
    chooseShip: french ? 'Choisir un vaisseau' : 'Select a ship',
    inspect: french ? 'Voir la flotte' : 'Open fleet',
    search: french ? 'Chercher un vaisseau' : 'Find a ship',
    noShip: french ? 'Aucun vaisseau ne correspond.' : 'No ships match this search.',
    noFleet: french
      ? 'Pour commencer la surveillance, construisez un vaisseau au chantier ou lancez une sonde depuis une rampe.'
      : 'Build a ship at a shipyard or launch a probe from a pad to establish your first watch.',
    selection: french ? 'Vaisseau sélectionné' : 'Selected ship',
    armament: french ? 'Conduite de tir' : 'Fire control',
    condition: french ? 'État' : 'Condition',
    integrity: french ? 'Coque' : 'Hull',
    crew: french ? 'Équipage' : 'Crew',
    fuel: french ? 'Carburant' : 'Fuel',
    speed: french ? 'Vitesse' : 'Speed',
    air: french ? 'Antivaisseau' : 'Anti-ship',
    groundFire: french ? 'Tir au sol' : 'Ground fire',
    range: french ? 'Portée' : 'Range',
    nearest: french ? 'Plus proche' : 'Nearest',
    hp: french ? 'PV' : 'HP',
    cells: french ? 'piles' : 'cells',
    armor: french ? 'Réduction' : 'Mitigation',
    watch: french ? 'Ordres' : 'Orders',
    priority: french ? 'Priorité de tir' : 'Target priority',
    apply: french ? 'Appliquer les ordres' : 'Apply orders',
    returnFire: french ? 'Riposter en cas d’attaque' : 'Retaliate if attacked',
    automatic: french ? 'Fuir en cas d’attaque' : 'Escape when attacked',
    unarmed: french
      ? 'Coque sans arme. Choisissez si elle doit esquiver les tirs.'
      : 'Unarmed hull. Choose whether to evade incoming fire.',
    opActive: french ? 'Opération en cours' : 'Operation in progress',
    ward: french ? 'Portée des armes' : 'Weapons range',
    widen: french ? 'Afficher les abords' : 'Show nearby space',
    tighten: french ? 'Afficher la portée des armes' : 'Show weapons range',
    radar: french ? 'Carte tactique locale' : 'Local tactical plot',
    own: french ? 'Votre vaisseau' : 'Your ship',
    plotted: french ? 'À l’écran' : 'On scope',
    outside: french ? 'Hors écran' : 'Outside scope',
    radarHint: french
      ? 'Sélectionnez un contact sur la carte ou dans la liste. Appuyez plusieurs fois pour parcourir un groupe.'
      : 'Select a contact on the plot or in the list. Repeated selections cycle a group.',
    active: french ? 'Engagé' : 'Engaged',
    nextRound: french ? 'Prochaine salve' : 'Next salvo',
    round: french ? 'Manche' : 'Round',
    retreat: french ? 'Demander le repli' : 'Request retreat',
    retreatSet: french ? 'Repli ordonné' : 'Retreat ordered',
    lock: french
      ? `Les attaquants sont engagés pour ${COMBAT.initiatorLock} manches. La vitesse relative détermine la fuite des défenseurs.`
      : `Attackers stay committed for ${COMBAT.initiatorLock} rounds. Defenders escape by relative speed.`,
    siegeLock: french
      ? 'Aucun repli face à une structure. Les tirs cessent à la chute de la cible ou quand toutes les armes sont hors de portée.'
      : 'No retreat against structures. Fire ends when the objective falls or no weapon can reach it.',
    anchored: french
      ? 'Le transfert de carburant sous ancrage neutralise les armes des deux vaisseaux.'
      : 'Anchored fuel transfer suppresses weapons on both hulls.',
    fighterPenalty: french
      ? `Aucun OBS externe. Ce chasseur tire à ${Math.round(COMBAT.unsupportedFighter * 100)} % de sa puissance.`
      : `No external OBS. This fighter fires at ${Math.round(COMBAT.unsupportedFighter * 100)}% power.`,
    supported: french ? 'Couverture OBS alliée' : 'Friendly OBS coverage',
    cooldown: french ? 'Ordre actuel' : 'Current order',
    refitting: french ? 'Rééquipement' : 'Refitting',
    refit: french ? 'Rééquipement orbital' : 'Orbital refit',
    install: french ? 'Installer' : 'Install',
    remove: french ? 'Retirer' : 'Remove',
    shipFit: french ? 'Équipement installé' : 'Installed fit',
    inventory: french ? 'Stock local' : 'Local inventory',
    refitHint: french
      ? 'Pour rééquiper un grand vaisseau de combat, stabilisez-le au-dessus de votre planète. Il restera immobilisé jusqu’à la fin des travaux.'
      : 'Hover above your own planet to refit a large combat ship. The ship stays immobilized until completion.',
    emptyGear: french
      ? 'Aucun équipement compatible dans le stock local.'
      : 'No compatible equipment in local stock.',
    gearLoss: french
      ? 'L’amélioration existante sera remplacée définitivement.'
      : 'This replaces the previous upgrade permanently.',
    flight: french ? 'Cap' : 'Heading',
    destination: french ? 'Destination estimée' : 'Estimated destination',
    noHeading: french ? 'À l’arrêt' : 'At rest',
    manifest: french ? 'Manifeste' : 'Manifest',
    harvesting: french ? 'Collecte de lumière stellaire' : 'Harvesting starlight',
    dump: french ? 'Origine des débris' : 'Debris attribution',
    harvest: french ? 'Collectes stellaires' : 'Harvest attribution',
    cargo: french ? 'Cargaison' : 'Cargo',
    emptyHold: french ? 'Soute vide' : 'Empty hold',
    detected: french ? 'Vaisseaux détectés' : 'Detected ships',
    signal: french ? 'Détails du contact' : 'Contact details',
    engage: french ? 'Engager' : 'Engage',
    board: french ? 'Aborder' : 'Board',
    protectedTarget: french ? 'Ce contact est protégé.' : 'This contact is protected.',
    attackCost: french
      ? 'Ouvrir le feu déclare la guerre et met fin à votre bouclier fondateur. Vous risquez vos vaisseaux et leurs équipages.'
      : 'Opening fire declares war and ends your founder shield. Ships and crews can be lost.',
    autoCost: french
      ? 'Ces ordres peuvent déclencher un tir sans autre confirmation, déclarer la guerre et mettre fin à votre bouclier fondateur.'
      : 'These orders can open fire without asking again, declare war and end your founder shield.',
    boardCost: french
      ? `Restez à moins de ${reading(COMBAT.boardingPc)} pc pendant ${COMBAT.boardingHours} heures de jeu. Un vaisseau avec équipage et carburant résiste à l’abordage. Cet acte déclare la guerre.`
      : `Hold within ${reading(COMBAT.boardingPc)} pc for ${COMBAT.boardingHours} game hours. A crewed and fueled ship resists boarding. This declares war.`,
    boardRange: french
      ? `Abordez une coque sans défense à moins de ${reading(COMBAT.boardingPc)} pc.`
      : `Board a defenseless hull within ${reading(COMBAT.boardingPc)} pc.`,
    boardImpossible: french ? 'Les sondes ne peuvent pas être abordées.' : 'Probes cannot be boarded.',
    outOfRange: french
      ? 'Mettez-vous à portée de tir avant d’attaquer.'
      : 'Move within weapons range before attacking.',
    confirmTitle: french ? 'Vérifier l’ordre' : 'Check the order',
    policyWarning: french ? 'Tir automatique' : 'Automatic fire',
    group: french ? 'Groupe d’assaut' : 'Strike group',
    lead: french ? 'Tête de groupe' : 'Lead',
    noContacts: french ? 'Aucun vaisseau étranger détecté' : 'No foreign ships detected',
    noContactsHint: french
      ? 'Envoyez un éclaireur dans un secteur inconnu ou étendez la portée du télescope pour repérer le trafic.'
      : 'Fly a scout into new space or extend telescope coverage to locate traffic.',
    noPlanet: french ? 'Aucune colonie étrangère en dessous' : 'No foreign colony below',
    noPlanetHint: french
      ? 'Placez un vaisseau de combat en vol stationnaire au-dessus d’une colonie étrangère pour consulter les ordres au sol.'
      : 'Hover a combat ship over a foreign colony to inspect ground orders.',
    raid: french ? 'Bombarder' : 'Strike surface',
    occupy: french ? 'Atterrissage forcé' : 'Force landing',
    selectBuilding: french ? 'Bâtiment ciblé' : 'Building focus',
    clear: french ? 'Percer la défense' : 'Clear the screen',
    conquestRule: french
      ? `Libérez l’orbite. Pour conquérir, neutralisez aussi la garnison. Avec un vaisseau de combat moyen, tenez ${COMBAT.occupationHours} heures de jeu.`
      : `Clear orbit. To take the world, also clear its garrison. Hold for ${COMBAT.occupationHours} game hours with a medium combat ship.`,
    occupationCost: french
      ? `Tenez ${COMBAT.occupationHours} heures de jeu pour conquérir ce monde, sa population et ${reading(COMBAT.plunderFraction * 100)} % du stock de matériaux. Le retour d’un défenseur peut interrompre l’occupation.`
      : `Maintain control for ${COMBAT.occupationHours} game hours to take the world, its residents and ${reading(COMBAT.plunderFraction * 100)}% of material stock. A returning defender can interrupt the hold.`,
    mediumOnly: french
      ? 'Choisissez un vaisseau de combat moyen pour forcer l’atterrissage.'
      : 'Select a medium combat ship for the forced landing.',
    authority: french
      ? 'Un gouvernement militariste doté d’un district militaire actif doit autoriser l’atterrissage.'
      : 'A governed militarist world with an active military district must authorize the landing.',
    cancelOp: french ? 'Annuler l’ordre' : 'Withdraw order',
    cancelOpHint: french
      ? 'L’opération prend fin immédiatement. Le temps accumulé est perdu.'
      : 'The hold ends immediately and accumulated time is lost.',
    crossing: french ? 'Abordage' : 'Boarding',
    control: 'Occupation',
    defending: french ? 'Sous le feu' : 'Under attack',
    complete: french ? 'Vérification du contrôle' : 'Control check',
    worlds: french ? 'Mondes' : 'Worlds',
    host: french ? 'Hôte' : 'Host',
    home: french ? 'Votre monde' : 'Your world',
    colony: french ? 'Ouvrir la colonie' : 'Open colony',
    noWorld: french
      ? 'Aucune garnison locale ni aucun transporteur à quai.'
      : 'No local garrison or docked carrier.',
    watchFloor: french ? 'Commandement au sol' : 'Surface command',
    reserves: french ? 'Réserves' : 'Reserves',
    production: 'Production',
    carried: french ? 'Transporteurs' : 'Carriers',
    field: french ? 'Sur le terrain' : 'In the field',
    slots: french ? 'Places en garnison' : 'Garrison slots',
    teams: french ? 'Équipes de déploiement' : 'Deployment teams',
    stock: french ? 'Véhicules entreposés' : 'Stored vehicles',
    capacity: french ? 'Stockage' : 'Storage',
    service: french ? 'Entretien quotidien' : 'Daily service',
    upkeep: french
      ? `L’hôte paie ${reading(UNIT_UPKEEP_CELLS_PER_DAY)} piles par unité déployée et par jour de jeu.`
      : `${UNIT_UPKEEP_CELLS_PER_DAY} cells per deployed unit per game day, paid by the host.`,
    buying: french
      ? 'Accostez avec un transporteur pour retirer votre achat.'
      : 'Dock a carrier to collect your purchase.',
    emptyUnits: french ? 'Aucune unité ici.' : 'No units here.',
    emptyGround: french
      ? 'Débloquez une carte dans Production ou apportez un véhicule d’un autre monde.'
      : 'Use Production to unlock a card or bring a vehicle from another world.',
    noCarriers: french
      ? 'Accostez ici avec un transporteur disposant de conteneurs libres pour charger ou livrer un véhicule.'
      : 'Dock a carrier with free containers here to load or deliver a vehicle.',
    noFreight: french
      ? 'Aucun véhicule à bord de vos transporteurs à quai.'
      : 'Your docked carriers have no vehicles aboard.',
    deployed: french ? 'En position' : 'Deployed',
    offline: french ? 'Hors ligne' : 'Offline',
    online: french ? 'Alimenté' : 'Powered',
    guest: french ? 'Invité' : 'Guest',
    locked: french ? 'Ordres verrouillés' : 'Orders locked',
    sanctuary: french ? 'Sanctuaire' : 'Sanctuary',
    siege: french ? 'Assiégé' : 'Under siege',
    bind: french ? 'Protection de fondation' : 'Founder binding',
    grace: french ? 'Grâce coloniale' : 'Colony grace',
    siegeHint: french
      ? 'Attendez la fin des tirs pour déplacer les réserves, lancer un engin ou modifier les déploiements.'
      : 'Wait until firing ends before moving reserves, launching or changing deployments.',
    antiSiege: french
      ? 'Une défense alimentée couvre toutes les structures pendant un bombardement.'
      : 'A powered defense screens every structure during a bombardment.',
    noDistrict: french
      ? 'Il faut un district militaire actif pour construire une unité.'
      : 'An active military district is needed to build a unit.',
    noPolitics: french
      ? 'La production militaire exige ici un gouvernement exclusivement militariste.'
      : 'Military production requires exclusively militarist government here.',
    noTech: french
      ? 'La carte de cette unité est absente de la recherche locale.'
      : 'This unit card is absent from the local research tree.',
    noRate: french
      ? 'Augmentez la cadence de production du district.'
      : 'Raise the production rate of the district.',
    needSpace: french
      ? 'Construisez un entrepôt pour les grands véhicules.'
      : 'Build a warehouse for large vehicles.',
    needSlots: french ? 'Libérez d’abord des places en garnison.' : 'Free more garrison slots first.',
    levelBlocked: french
      ? 'Améliorez le district pour produire cette variante.'
      : 'Raise the district level to produce this variant.',
    needStock: french ? 'Ravitaillement insuffisant' : 'Missing supplies',
    needUnlock: french ? 'Requiert' : 'Requires',
    needDistrict: french ? 'Choisir une chaîne de production' : 'Choose a production line',
    noRights: french
      ? 'L’hôte doit autoriser les déploiements alliés.'
      : 'Your host must allow allied deployments.',
    noTeam: french
      ? `Les ${UNIT_INSTALL_CONCURRENCY} équipes sont occupées.`
      : `All ${UNIT_INSTALL_CONCURRENCY} teams are busy.`,
    noSpace: french ? 'Aucune place de stockage adaptée.' : 'No matching storage space.',
    privateFull: french
      ? 'Réserve privée pleine. Déplacez une unité ou rendez un entrepôt privé.'
      : 'Private storage full. Move a unit or make a warehouse private.',
    noContainers: french ? 'Conteneurs libres insuffisants.' : 'Not enough free containers.',
    fullLine: french ? 'En attente d’une place privée' : 'Waiting for private storage',
    queue: french ? 'File de production' : 'Production queue',
    line: french ? 'District militaire' : 'Military district',
    emptyQueue: french ? 'Chaîne au repos' : 'Line idle',
    waiting: french ? 'En attente' : 'Waiting',
    ready: french ? 'Livraison' : 'Delivery',
    staff: french ? 'Personnel' : 'Workers',
    rate: french ? 'Rendement' : 'Output',
    armorSlot: french ? 'Places' : 'Slots',
    containers: french ? 'Conteneurs' : 'Containers',
    costs: french ? 'Coût de l’ordre' : 'Order cost',
    unlock: french ? 'Débloquer la carte' : 'Unlock card',
    build: french ? 'Lancer la production' : 'Queue unit',
    different: french ? 'Autres niveaux' : 'Other levels',
    unitFire: french ? 'Tir depuis le sol' : 'Fire from ground',
    dismissGuest: french ? 'Expulser' : 'Evict',
    deploy: french ? 'Déployer' : 'Deploy',
    withdraw: french ? 'Retirer' : 'Withdraw',
    load: french ? 'Charger' : 'Load',
    unload: french ? 'Décharger' : 'Unload',
    carrier: french ? 'Transporteur' : 'Carrier',
    receiver: french ? 'Visiteur' : 'Visitor',
    deployedTarget: french ? 'Vaisseau de passage' : 'Visiting ship',
    manualTarget: french
      ? 'Choisissez un visiteur visible à portée de cette arme.'
      : 'Choose a visible visitor in this weapon’s firing band.',
    noVisitors: french
      ? 'Aucune cible de passage à portée de cette arme.'
      : 'No visiting target in this weapon’s firing band.',
    forcedHold: french
      ? `Les tirs cessent immédiatement. L’hôte paie encore l’entretien pendant les ${COMBAT.impoundHours} heures de jeu de rétention.`
      : `Fire stops immediately. The host still pays upkeep during the ${COMBAT.impoundHours} game-hour hold.`,
    guestOnly: french
      ? 'Seul le propriétaire de passage contrôle ce véhicule.'
      : 'Only the visiting owner controls this vehicle.',
    impounded: french
      ? 'Ordres suspendus jusqu’au retrait automatique.'
      : 'Orders suspended until automatic removal.',
    usage: french ? 'Occupé' : 'Occupied',
    groundBuffer: french ? 'Réserve au sol' : 'Ground buffer',
    warehouse: french ? 'Entrepôt' : 'Warehouse',
    transition: french ? 'Prêt' : 'Ready',
    damage: french ? 'Rapport de dégâts' : 'Damage report',
    logs: french ? 'Rapports d’action' : 'Action reports',
    newReports: french ? 'Rapports récents' : 'Latest reports',
    older: french ? 'Rapports précédents' : 'Load older',
    absentReports: french ? 'Aucun rapport' : 'No reports yet',
    reportHint: french
      ? 'Les ordres, pertes et déploiements terminés apparaîtront ici.'
      : 'Orders, losses and completed deployments will be recorded here.',
    history: french ? 'Historique des rapports' : 'Report history',
    reportKinds: (french
      ? { contact: 'Contact', round: 'Salve', lost: 'Perte', escape: 'Repli', victory: 'Issue', board: 'Abordage',
          occupy: 'Occupation', ground: 'Sol', world: 'Colonie', cancel: 'Annulation', hazard: 'Danger' }
      : { contact: 'Contact', round: 'Round', lost: 'Lost', escape: 'Escape', victory: 'Victory', board: 'Board',
          occupy: 'Occupy', ground: 'Ground', world: 'Colony', cancel: 'Cancel', hazard: 'Hazard' }) satisfies Record<ReportKind, string>,
    reportDetail: french ? 'Détail de l’événement' : 'Event detail',
    impact: 'Impact',
    firedBy: 'Source',
    firedOn: french ? 'Cible' : 'Target',
    noHits: french ? 'Aucun tir dans ce rapport.' : 'No shots in this report.',
    events: french ? 'Événements' : 'Events',
    previous: french ? 'Manche précédente' : 'Previous round',
    next: french ? 'Manche suivante' : 'Next round',
    reportsNote: french
      ? 'Seuls les souverains concernés peuvent consulter ces rapports.'
      : 'These reports are visible only to the Sovereigns involved.',
    instant: french ? 'Immédiat' : 'Immediate',
    queued: french ? 'Ordre accepté.' : 'Order accepted.',
    updating: french ? 'Actualisation…' : 'Updating…',
    hours: french ? 'h de jeu' : 'game h',
    minutes: french ? 'min de jeu' : 'game min',
    equipment: french ? 'Équipement' : 'Equipment',
    projected: french ? 'Prochaine livraison' : 'Next delivery',
    orderLocked: french ? 'En attente de l’ordre en cours.' : 'Waiting for the current order.',
    step: french ? 'Niveau' : 'Level',
    construction: french ? 'Durée de production' : 'Line time',
    unauthorized: french
      ? 'Seul le propriétaire peut donner ces ordres.'
      : 'Only the owner can issue these orders.',
    combatOnly: french
      ? 'Sélectionnez un vaisseau de combat pour ouvrir le feu.'
      : 'Select a combat ship to open fire.',
    unready: french
      ? 'Rejoignez une orbite ou arrêtez-vous dans l’espace pour tirer.'
      : 'Reach orbit or stop in space to fire.',
    alert: french ? 'Campagne en cours.' : 'Campaign in progress.',
    returnToWorld: french ? 'Choisir un monde' : 'Choose a world',
    withdrawWarning: french
      ? 'Cette unité retournera au dépôt après son retrait.'
      : 'This unit returns to storage when removal finishes.',
    onlyStorage: french
      ? 'Lancez l’unité depuis le dépôt pour donner des ordres.'
      : 'Launch from storage before setting orders.',
    openOrders: french ? 'Modifier les ordres' : 'Edit orders',
    setup: french ? 'Équipement et fret' : 'Fit and cargo',
    noBuildingFocus: french ? 'Objectif automatique' : 'Automatic objective',
    oneVehicle: french ? 'Véhicule' : 'Vehicle',
    health: french ? 'État' : 'Condition',
    timerPaused: french ? 'Pause jusqu’à la fin des tirs' : 'Paused until firing ends',
    rangeIn: french ? 'À portée' : 'In range',
    center: french ? 'Centrer la carte' : 'Center plot',
    scope: french ? 'Radar' : 'Scope',
    outer: french ? 'Couronne extérieure' : 'Outer ring',
    close: french ? 'Courte portée' : 'Close range',
    pulse: french ? 'Direct' : 'Live',
    relative: french ? 'Relèvement relatif' : 'Relative bearing',
    speedLow: french ? 'Faites le plein avant de tirer.' : 'Fill the tanks before opening fire.',
    noPropulsion: french
      ? 'Aucune propulsion disponible pour le repli.'
      : 'No propulsion available for retreat.',
    noTarget: french ? 'Choisir un contact' : 'Select a contact',
    sightLost: french
      ? 'Le contact précédent a quitté la portée des capteurs.'
      : 'The previous contact has left sensor range.',
    shieldScope: french ? 'Sous votre bouclier fondateur' : 'Within your founder shield',
    contactIntel: french ? 'Niveau du capteur' : 'Sensor grade',
    status: french ? 'État' : 'Status',
    fitting: french ? 'Rééquiper' : 'Refit',
    noFit: french ? 'Aucun équipement installé.' : 'No equipment installed.',
    action: 'Action',
    noBoard: french
      ? 'Attendez que la cible s’arrête pour l’aborder.'
      : 'Wait until the target is at rest before boarding.',
    activeFit: french
      ? 'Un niveau égal ou supérieur est déjà installé.'
      : 'This grade or a higher one is already installed.',
    occupied: french
      ? 'Terminez l’opération en cours avant de tirer.'
      : 'Complete the current operation before opening fire.',
    noGov: french ? 'Aucun mandat militariste' : 'No militarist mandate',
    firepower: french ? 'Attaque' : 'Attack',
    defense: french ? 'Défense' : 'Defense',
    class: french ? 'Classe' : 'Class',
    startsWar: french
      ? 'Cet ordre déclare la guerre et met fin à votre bouclier fondateur.'
      : 'This order declares war and ends your founder shield.',
    autoWarning: french
      ? 'Ces ordres peuvent viser un visiteur allié.'
      : 'These orders can target a friendly visitor.',
    selectFleet: french ? 'Sélectionnez un vaisseau dans la flotte.' : 'Select a vessel from the fleet.',
    lockedContact: french ? 'Le contact a disparu.' : 'The contact is no longer available.',
    manifestUnknown: french
      ? 'Un télescope stratégique est nécessaire pour inspecter cette soute.'
      : 'A strategic telescope is needed to inspect this hold.',
    holdAtRisk: french ? 'Opération interrompue.' : 'The operation has been interrupted.',
    rangeKey: french ? 'Zone d’interception' : 'Interception envelope',
    closeGroup: french ? 'Parcourir les contacts' : 'Cycle contacts',
    noLevel: french ? 'Choisir une variante' : 'Choose a variant',
    orbit: french ? 'Orbite' : 'Orbit',
    hullArt: french ? 'Profil du vaisseau' : 'Ship profile',
    losses: french ? 'Pertes' : 'Losses',
    rounds: french ? 'Salves' : 'Salvos',
    enemy: french ? 'Action hostile' : 'Hostile action',
    drop: french ? 'Livraison' : 'Delivery',
    stockLimit: french ? 'Dépôt plein' : 'Storage full',
    day: french ? 'Par jour de jeu' : 'Per game day',
    noPower: french
      ? 'Le stock local doit contenir des piles à combustible. Le service réessaiera automatiquement.'
      : 'Requires fuel cells in local stock. Service retries automatically.',
    noOre: french ? 'Pas de minerai dans les stocks de ce monde.' : 'No ore in the stores of this world.',
    roster: french ? 'Effectif' : 'Roster',
    chooseUnit: french ? 'Choisir une unité' : 'Select a unit',
    abilities: french ? 'Profil de la cible' : 'Target profile',
    assembly: french ? 'Assemblage' : 'Assembly',
    jobs: french ? 'Ordres de travail' : 'Work orders',
    debts: french ? 'Besoins d’entretien' : 'Service demand',
    serviceUnavailable: french ? 'Données d’entretien indisponibles' : 'Service information unavailable',
    avail: french ? 'Disponible' : 'Available',
    cards: french ? 'Cartes d’unité' : 'Unit cards',
    loadDetails: french ? 'Transfert de véhicule' : 'Vehicle transfer',
    noCredit: french ? 'En attente de retrait' : 'Waiting for collection',
    carriedHint: french
      ? 'Sélectionnez un vaisseau à quai pour décharger un véhicule. Pour en charger un, choisissez-le dans Réserves.'
      : 'Select a docked ship to unload a vehicle. To load one, choose it in Reserves.',
    missing: french ? 'Manque' : 'Shortfall',
    selectGround: french
      ? 'Sélectionnez une unité installée pour donner des ordres ou tirer.'
      : 'Select an installed unit to set orders or fire.',
    readyGround: french ? 'Déploiement possible' : 'Available for deployment',
    guestHint: french
      ? 'Vous ne pouvez gérer que vos propres unités de passage.'
      : 'You can manage only your own visiting units.',
    prices: french ? 'Réserves locales' : 'Local supplies',
    clearSearch: french ? 'Effacer la recherche' : 'Clear search',
    command: french ? 'Commande' : 'Command',
    fresh: french ? 'Premier entretien' : 'First service',
    assignments: french ? 'Affectations' : 'Assignments',
    variants: french ? 'Variantes' : 'Variants',
    levelSelect: french ? 'Niveau du modèle' : 'Model level',
    detail: french ? 'Détail du véhicule' : 'Vehicle detail',
    pendingOrder: french ? 'En attente de livraison' : 'Awaiting delivery',
    lineReady: french ? 'Chaîne de production' : 'Production line',
    extra: french ? 'Unités supplémentaires' : 'Additional units',
    serviceClock: french ? 'Prochain entretien' : 'Next service',
    lineBusy: french
      ? 'Le prochain compte à rebours commence à la fin du travail en cours.'
      : 'The current job completes before the next timer starts.',
    noAvailable: french
      ? 'Aucun droit de stockage ici. Retirez votre unité avec un vaisseau à quai.'
      : 'No local storage rights. Collect your unit with a docked ship.',
    parked: french ? 'Réserves au dépôt' : 'Parked reserves',
    owner: french ? 'Commandant' : 'Commander',
    suspended: french ? 'Accès suspendu' : 'Access suspended',
    ledger: french ? 'Logistique au sol' : 'Ground logistics',
    paid: french ? 'Le coût de l’ordre est prélevé immédiatement.' : 'Order costs are paid immediately.',
    remaining: french
      ? 'L’unité terminée attendra. Déplacez une unité ou rendez un entrepôt privé.'
      : 'The finished unit will wait. Move a unit or make a warehouse private.',
    privateFree: french ? 'Places privées libres' : 'Private places free',
    landDenied: french
      ? 'L’hôte doit autoriser le stockage ou le déploiement allié.'
      : 'Your host must allow storage or allied deployment.',
    noEnemies: french ? 'Aucun visiteur admissible à portée.' : 'No eligible visitors in the firing band.',
    safeWorld: french
      ? 'Le sanctuaire interdit les combats au sol.'
      : 'Sanctuary forbids ground hostilities.',
    ordnance: french ? 'Ordres de l’unité' : 'Unit orders',
    selectToFire: french ? 'Choisir un visiteur admissible' : 'Choose an eligible visitor',
    holdings: french ? 'Stockage et entretien' : 'Storage and service',
    buildings: french ? 'Bâtiments endommagés' : 'Damaged buildings',
    watchOrder: french ? 'Ordres permanents' : 'Standing orders',
    defaultHost: french ? 'L’hôte assure l’entretien quotidien.' : 'Host supplies daily service.',
    selectLevel: french ? 'Choisissez un niveau de production.' : 'Choose a production level.',
    lostSelection: french
      ? 'Cette unité s’est déplacée. Choisissez-en une autre.'
      : 'This unit has moved. Choose another.',
    transferWait: french
      ? 'Seul un transporteur à quai peut déplacer ce véhicule.'
      : 'Only a docked carrier can move this vehicle.',
    portPaused: french ? 'Les transferts sont suspendus ici.' : 'Transfers are paused here.',
    fitLock: french
      ? 'Ce transporteur participe à une autre opération.'
      : 'This carrier is committed to another operation.',
    hostileRefit: french ? 'Les tirs empêchent le rééquipement.' : 'Firing blocks this refit.',
    availableToLoad: french ? 'Prêt au transfert' : 'Ready to transfer',
    returned: french ? 'Renvoyer au dépôt' : 'Return to storage',
    award: french ? 'Déployer depuis la réserve' : 'Deploy from reserve',
    noOperations: groundLabels(french?'fr':'en').noOperations,
    encounter: french ? 'Rencontre' : 'Encounter',
    inspector: french ? 'Inspection du modèle' : 'Model inspection',
    camera: french ? 'Caméra de rencontre' : 'Encounter camera',
    cameraTools: french ? 'Commandes de caméra' : 'Camera controls',
    cameraKeys: french
      ? 'Glissez pour vous déplacer, avec Maj pour pivoter et incliner. Les flèches déplacent la vue, Q et E la font pivoter, Page haut et Page bas règlent l’inclinaison. + et − règlent le zoom. Début réinitialise la vue.'
      : 'Drag to pan. Shift-drag to turn and tilt. Arrows pan, Q and E turn, Page Up and Page Down tilt. + and − zoom. Home resets.',
    cameraShort: french
      ? 'Glisser pour déplacer · Maj et glisser pour pivoter et incliner'
      : 'Drag to pan · Shift-drag to turn and tilt',
    staged: french ? 'Vue indicative' : 'Illustrative view',
    reconstructed: french ? 'Rediffusion de la salve' : 'Salvo replay',
    zoomIn: french ? 'Zoom avant' : 'Zoom in',
    zoomOut: french ? 'Zoom arrière' : 'Zoom out',
    reset: french ? 'Réinitialiser la caméra' : 'Reset camera',
    expand: french ? 'Agrandir la rencontre' : 'Expand encounter',
    collapse: french ? 'Réduire la rencontre' : 'Reduce encounter',
    pause: french ? 'Suspendre l’animation' : 'Pause animation',
    play: french ? 'Lancer l’animation' : 'Play animation',
    replay: french ? 'Revoir la salve' : 'Replay salvo',
    lost: french ? 'Perdu' : 'Lost',
    frozen: french ? 'Animation suspendue' : 'Animation paused',
    noCamera: french
      ? 'Image fixe. La caméra interactive nécessite WebGL.'
      : 'Still image. The interactive camera needs WebGL.',
    shot: french ? 'Salve' : 'Salvo',
    project: french ? 'Inspecter la salve' : 'Inspect salvo',
    pair: french ? 'Échange de tirs' : 'Exchange',
    clipping: french
      ? 'Les silhouettes représentent uniquement les détails confirmés.'
      : 'Silhouettes show confirmed details only.',
  };

  const success: Record<CombatOrder['action'] | 'install' | 'remove', string> = {
    tactic: french ? 'Manœuvre reçue pour la prochaine salve.' : 'Maneuver accepted for the next volley.',
    policy: french ? 'Ordres permanents enregistrés.' : 'Standing orders saved.',
    attack: french
      ? 'Ordre d’engagement envoyé. Suivez la bataille dans Combats.'
      : 'Engagement ordered. Follow the action in Battles.',
    raid: french
      ? 'Ordre de bombardement envoyé. Suivez la bataille dans Combats.'
      : 'Surface strike ordered. Follow the action in Battles.',
    retreat: french
      ? 'Repli demandé dès la première manche autorisée.'
      : 'Retreat requested at the first legal round.',
    board: french ? 'Abordage en cours.' : 'Boarding has begun.',
    occupy: french ? 'Atterrissage forcé en cours.' : 'Forced landing has begun.',
    cancel: french ? 'Opération annulée.' : 'Operation withdrawn.',
    unit_unlock: french ? 'Carte d’unité débloquée.' : 'Unit card unlocked.',
    unit_build: french ? 'Unité ajoutée à la chaîne de production.' : 'Unit added to the production line.',
    unit_change: french ? 'Ordre de déploiement enregistré.' : 'Deployment order recorded.',
    unit_policy: french ? 'Ordres de garnison enregistrés.' : 'Garrison orders saved.',
    unit_transfer: french ? 'Véhicule transféré.' : 'Vehicle transferred.',
    unit_fire: french ? 'Ordre de tir au sol envoyé.' : 'Ground fire ordered.',
    install: french ? 'Rééquipement lancé.' : 'Refit started.',
    remove: french ? 'Démontage lancé.' : 'Removal started.',
  };

  const format = {
    damage: (damage: number): string =>
      french ? `−${format.numeric(damage)} PV` : `−${format.numeric(damage)} HP`,
    shot: (index: number, from: string, to: string): string =>
      `${copy.project} ${index + 1} · ${from} → ${to}`,
    level: (level: number) => (french ? `N${level}` : `L${level}`),
    hours: (hours: number) =>
      hours >= 1 ? `${reading(hours, 1)} ${copy.hours}` : `${Math.round(hours * 60)} ${copy.minutes}`,
    distance: (pc: number) => `${reading(pc, 2)} pc`,
    ordinal: (n: number) => String(n).padStart(2, '0'),
    numeric: (n: number) =>
      Number(n.toFixed(2)).toLocaleString(french ? 'fr-FR' : 'en-US', { maximumFractionDigits: 2 }),
    position: (p: { x: number; y: number }) => `${reading(p.x, 1, true)}  /  ${reading(p.y, 1, true)} pc`,
    count: (a: number, b: number) => `${a} / ${b}`,
    /** District workers are inhabitants; `count` stays for cards. */
    staffing: (at: number, optimal: number) => {
      const lang = french ? 'fr' : 'en';
      return `${people(at, lang)} / ${people(optimal, lang)}`;
    },
    fuel: (n: number) => `${reading(n, 1)} u`,
    cells: (n: number) => `${reading(n, 2)} ${copy.cells}`,
    speed: (n: number) => (french ? `${reading(n, 1)} pc/j` : `${reading(n, 1)} pc/d`),
    pct: (n: number) => (french ? `${reading(n * 100, 1)} %` : `${reading(n * 100, 1)}%`),
    integrity: (now: number, max: number) =>
      french ? `${reading(now, 1)} / ${reading(max, 1)} PV` : `${reading(now, 1)} / ${reading(max, 1)} HP`,
    hull: (ship: Pick<HullIdentity, 'category' | 'size' | 'probeLevel'>) =>
      ship.category === 'probe'
        ? ship.probeLevel
          ? french
            ? `Sonde N${ship.probeLevel}`
            : `Probe L${ship.probeLevel}`
          : french
            ? 'Sonde'
            : 'Probe'
        : ship.size
          ? `${term(french ? 'fr' : 'en', ship.category)} · ${ship.size.toUpperCase()}`
          : term(french ? 'fr' : 'en', ship.category),
    amount: (n: number) => `${reading(n, 2)} T`,
    range: (ship: CombatShip) => `${ship.name} · ${reading(ship.stats.rangePc)} pc`,
    degree: (vector: { x: number; y: number }) =>
      `${Math.round(((Math.atan2(vector.y, vector.x) * 180) / Math.PI + 360) % 360)}°`,
    minimumCrew: (ship: CombatShip) => (ship.size ? `${ship.crew} / ${MIN_CREW[ship.size]}` : '—'),
    station: (n: number) => (french ? `Radar ${n}` : `Scope ${n}`),
    date: (ms: number) =>
      formatWatch(french ? 'fr' : 'en', ms, true, false),
    focus: (n: number) => (french ? `Centrer sur le contact ${n}` : `Focus contact ${n}`),
    ordinalHit: (total: number) => `${total} impacts`,
    selected: (n: number) => (french ? `Sélection · ${n}` : `${n} selected`),
    resupply: (n: number) =>
      french ? `Complétez l’équipage de ${n} ${n === 1 ? 'personne' : 'personnes'}.` : `Supply ${n} more crew ${n === 1 ? 'member' : 'members'}.`,
    stationGrade: (n: number) =>
      n > 0 ? (french ? `Télescope N${n}` : `Telescope L${n}`) : french ? 'Balayage local' : 'Local scan',
    lead: (name: string) => (french ? `Tête de groupe · ${name}` : `Lead · ${name}`),
    grouped: (names: string[]) =>
      names.length > 1
        ? french
          ? `Parcourir les contacts · ${names.join(', ')}`
          : `Cycle contacts · ${names.join(', ')}`
        : names[0],
    selectedUnit: (kind: UnitKey, level: number) =>
      french ? `${unitNames[kind]} N${level}` : `${unitNames[kind]} L${level}`,
    ordinalLine: (n: number, level: number) =>
      french ? `${copy.line} ${n} · N${level}` : `${copy.line} ${n} · L${level}`,
    variant: (kind: UnitKey, n: number) =>
      french ? `${unitNames[kind]} · N${n}` : `${unitNames[kind]} · L${n}`,
    additional: (n: number) => `+${n}`,
    lineTime: (ms: number, scale: number): string =>
      remainingPair(ms, scale, french ? 'fr' : 'en'),
    orderTime: (hours: number, scale: number): string =>
      durationPair(hours * 3_600_000, scale, french ? 'fr' : 'en'),
    physical: (hours: number, scale: number): string =>
      french
        ? `Durée réelle de ${span((hours * 3_600_000) / scale, 'fr')}.`
        : `Real time is ${span((hours * 3_600_000) / scale, 'en')}.`,
    pulse: (scale: number): string => {
      const ms = COMBAT.roundSeconds * 1000;
      return french
        ? `Une salve toutes les ${span(ms, 'fr')} en jeu, soit ${span(ms / scale, 'fr')} en temps réel.`
        : `A salvo every ${span(ms, 'en')} in game, or ${span(ms / scale, 'en')} in real time.`;
    },
    titleCase: (value: string) =>
      titleTerm(french ? 'fr' : 'en', value),
    grade: (slot: string, level: number) => (french ? `${slot} N${level}` : `${slot} L${level}`),
    duration: (hours: number, scale: number): string =>
      french
        ? `Fin dans ${format.hours(hours)}. ${format.physical(hours, scale)}`
        : `Completes in ${format.hours(hours)}. ${format.physical(hours, scale)}`,
    ratio: (before: number, after: number): string =>
      `${format.numeric(before)} → ${format.numeric(after)}`,
    focusAction: (action: string, subject: string) => `${action} · ${subject}`,
    size: (size: string) => (french ? `Classe ${size.toUpperCase()}` : `Class ${size.toUpperCase()}`),
    multiplier: (n: number) => `×${n}`,
    localOrder: (name: string, place: string) => `${name} · ${place}`,
    inStore: (n: number) => (french ? `Disponibles · ${n}` : `${n} ready`),
    transport: (name: string, n: number, max: number) =>
      french ? `${name} · ${n} / ${max} conteneurs` : `${name} · ${n} / ${max} containers`,
    nextTech: (prerequisites: string[]) =>
      french
        ? `Requiert ${prerequisites.map((key) => term('fr', key)).join(', ')}.`
        : `Requires ${prerequisites.map((key) => term('en', key)).join(', ')}.`,
    atHost: (name: string) => (french ? `Chez ${name}` : `At ${name}`),
    timeHint: (minutes: number) => (french ? `${minutes} min de jeu` : `${minutes} game min`),
    labeled: (name: string, value: string) => `${name} · ${value}`,
    fixed: (n: number) =>
      Number(n.toFixed(2)).toLocaleString(french ? 'fr-FR' : 'en-US', { maximumFractionDigits: 2 }),
  };

  return { unitNames, targets, deployment, postures, policyHint, priorityNames, copy, success, format };
}

export const english = messages(false);
const fr = messages(true);
export const {
  unitNames,
  targets,
  deployment,
  postures,
  policyHint,
  priorityNames,
  copy,
  success,
  format,
} = english;
export const combatText = (lang: 'en' | 'fr') => (lang === 'fr' ? fr : english);
export function useCombatText() {
  return combatText(useLanguage());
}
