/** @spec docs/BACKLOG.md#O1-120 | docs/DESIGN_SYSTEM_APP.md §14.215 | docs/MANUAL_PLAN.md §10.193 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O1-68 | docs/MANUAL_PLAN.md §10.101 | docs/GAME_BOOK.md §12 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @spec docs/BACKLOG.md#O5-22 | docs/DESIGN_GUIDE.md §4.1 | docs/MANUAL_PLAN.md §10.100 */
/** Words of the governance chapter. Every number arrives from the shared rules. */
import { meetingGuide } from '../i18n/meetingGuide';
export const governanceCopy = {
  en: {
    title: 'Governance',
    lead: 'Open one of your planets and find Governance. It shows the governors appointed against the seats required, and G, the factor on what the world produces.',
    seats: (medium: number, large: number) =>
      `Small worlds have no seat and need no governor, yet your landed ship still brings your voice there. A medium world needs ${medium}, a large one ${large}.`,
    short: (medium: string, large: string) =>
      `With a required seat empty, a medium world runs at ${medium} and a large one at ${large}.`,
    grade: (step: string) =>
      `With every seat covered, the lowest grade among the appointed governors adds ${step} per grade, common counting as the first. Your ship gives no grade.`,
    appoint:
      'Choose a free Rare, Epic or Legendary character. Preview mask shows the voices of the governors, the new G and the technologies that would close. Your landed ship counts in it. Then tick the box and press Install forever.',
    forever:
      'An appointment is for good. No order removes a governor or moves them. They stay with the world when it is sold or taken. If the world loses its people or its star destroys it, they die.',
    founding:
      'At the founding of a colony, Rare or better crew aboard the transport take its free seats at once, best grades first. That is for good too.',
    voicesTitle: 'What a voice changes',
    mask: 'Each governor brings a political voice. Only what every voice allows can be unlocked and built. With no voice, only the common technologies are open. Buildings already standing stay. Several voices of the same kind improve specific benefits.',
    branches:
      'Construction discounts affect time. Continuous output still depends on workforce and storage. Civic government waives landing wear and reduces settler risk at each end of a flight. Gyro stabilizers aboard also reduce landing wear.',
    science:
      'Unlock prices multiply the remaining costs after the strongest centre, the best scientist at work and extra Scientific voices. Discounts stop at the cap. Charges round up to the stock ledger’s precision. Construction is paid separately.',
    ship: (seats: number) =>
      `The personal ship carries you, with the politics you chose when you arrived. Land it on one of your own worlds: it adds your voice and covers ${seats} required seat while it stays. Orbit is not enough.`,
    brings:
      'Your voice counts like a governor’s for every benefit and every service that asks for it. It can also close technologies when it differs from the governors in place. It never stands in for the appointed governor that sanctuary requires, explained under Defense & conquest.',
    travel: meetingGuide.en.ordinary,
    absence: (medium: string, large: string) =>
      `When it leaves, your voice and its seat leave with it. A world then short of governors runs at ${medium} if medium and ${large} if large. New unlocks and construction follow the voices that remain, and services that needed yours stop. Buildings already standing stay.`,
    absenceHint: 'To see what a voice like yours would open, land there before you appoint anyone for good.',
    elsewhere:
      'For recipe changes under Industrialist rule, see the Buildings chapter. For a Merchant and the trading place, see Galactic Exchange.',
    byVoices: 'Read each row in order of increasing voices',
    exact: {
      seats: 'Required seats on S / M / L',
      short: 'Output with a seat empty on M / L',
      grades: 'Bonus by lowest appointed grade: Rare / Epic / Legendary',
      industrial: 'Construction time',
      civicRisk: 'Settler risk per endpoint',
      civicDecay: 'Illness decay',
      mercantile: 'Market limit',
      military: 'Production interval for field units',
      diplomatic: 'Extra hails',
      slots: 'Extra standing slots',
      research: 'Extra scientific reduction',
      centre: 'Research centre per level',
      scientist: 'Best scientist at work, at most',
      cap: 'Maximum unlock discount',
      retool: 'Instant industrial retool interval',
      hours: 'game h',
    },
  },
  fr: {
    title: 'Gouvernance',
    lead: 'Ouvrez une de vos planètes et repérez Gouvernance. Le panneau montre les gouverneurs nommés face aux sièges requis, et G, le facteur appliqué à ce que produit le monde.',
    seats: (medium: number, large: number) =>
      `Les petits mondes n’ont aucun siège et se passent de gouverneur ; votre vaisseau posé y apporte pourtant votre voix. Un monde moyen en exige ${medium}, un grand ${large}.`,
    short: (medium: string, large: string) =>
      `Tant qu’un siège requis reste vide, un monde moyen tourne à ${medium} et un grand à ${large}.`,
    grade: (step: string) =>
      `Quand tous les sièges sont couverts, le moins gradé des gouverneurs nommés ajoute ${step} par rang de rareté, commun comptant pour le premier. Votre vaisseau n’apporte aucun rang.`,
    appoint:
      'Choisissez un personnage libre Rare, Épique ou Légendaire. Aperçu des autorisations montre les voix des gouverneurs, le nouveau G et les technologies qui se fermeraient. Votre vaisseau posé y compte. Cochez ensuite la case et appuyez sur Nommer à vie.',
    forever:
      'Une nomination est définitive. Aucun ordre ne retire ni ne déplace la personne nommée. Elle reste avec le monde vendu ou conquis. Si le monde perd ses habitants ou si son étoile le détruit, elle meurt.',
    founding:
      'À la fondation d’une colonie, les membres d’équipage Rares ou mieux du transport prennent aussitôt les sièges libres, les plus gradés d’abord. Là aussi à vie.',
    voicesTitle: 'Ce que change une voix',
    mask: 'Chaque gouverneur apporte une voix politique. Seul ce que toutes les voix autorisent peut être débloqué et construit. Sans aucune voix, seules les technologies communes sont ouvertes. Les bâtiments déjà en place restent. Plusieurs voix identiques renforcent certains avantages.',
    branches:
      'Les réductions de construction portent sur la durée. La production continue dépend toujours du personnel et du stockage. Un gouvernement civique annule l’usure à l’atterrissage et réduit le risque des colons à chaque extrémité du vol. Des stabilisateurs gyroscopiques à bord réduisent aussi l’usure à l’atterrissage.',
    science:
      'Pour un déblocage, le meilleur centre, le meilleur scientifique en poste et les voix scientifiques supplémentaires réduisent successivement le coût restant, dans la limite du plafond. Le montant est arrondi au supérieur selon la précision du registre de stock. La construction se paie séparément.',
    ship: (seats: number) =>
      `Le vaisseau personnel vous transporte, avec la politique choisie à votre arrivée. Posez-le sur un de vos mondes : il y ajoute votre voix et couvre ${seats} siège requis tant qu’il reste. L’orbite ne suffit pas.`,
    brings:
      'Votre voix compte comme celle d’un gouverneur pour chaque avantage et chaque service qui la demande. Elle peut aussi fermer des technologies quand elle diffère des gouverneurs en place. Elle ne remplace jamais le gouverneur nommé qu’exige le sanctuaire, expliqué au chapitre Poste de défense.',
    travel: meetingGuide.fr.ordinary,
    absence: (medium: string, large: string) =>
      `Quand il part, votre voix et son siège partent avec lui. Un monde qui manque alors de gouverneurs tourne à ${medium} s’il est moyen, à ${large} s’il est grand. Les nouveaux déblocages et chantiers suivent les voix restantes, et les services qui demandaient la vôtre s’arrêtent. Les bâtiments en place restent.`,
    absenceHint: 'Pour voir ce qu’ouvrirait une voix comme la vôtre, posez-vous avant de nommer quiconque à vie.',
    elsewhere:
      'Pour la reconversion sous gouvernement industrialiste, voyez le chapitre Chantier de construction. Pour le Marchand et la place d’échange, voyez Bourse galactique.',
    byVoices: 'Chaque ligne se lit par nombre croissant de voix',
    exact: {
      seats: 'Sièges requis sur S / M / L',
      short: 'Production avec un siège vide sur M / L',
      grades: 'Bonus selon le moins gradé : Rare / Épique / Légendaire',
      industrial: 'Durée de construction',
      civicRisk: 'Risque des colons à chaque extrémité',
      civicDecay: 'Recul de la maladie',
      mercantile: 'Plafond du marché',
      military: 'Cadence de production des unités terrestres',
      diplomatic: 'Appels supplémentaires',
      slots: 'Autorisations permanentes supplémentaires',
      research: 'Réduction scientifique supplémentaire',
      centre: 'Centre de recherche par niveau',
      scientist: 'Meilleur scientifique en poste, au plus',
      cap: 'Réduction maximale du déblocage',
      retool: 'Délai de reconversion industrielle instantanée',
      hours: 'h de jeu',
    },
  },
} as const;
