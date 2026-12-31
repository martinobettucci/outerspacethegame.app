/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.189 | docs/MANUAL_PLAN.md §10.167 */
const english = {
  key: 'Attack the other fleet', strip: 'Ends the meeting and opens a battle here.',
  title: 'Attack the other fleet', confirm: 'Attack now', record: 'Attack',
  lines: [
    'The meeting and its table end. Nothing changes hands.',
    'Both fleets fight here. Both sides can fire.',
    'Both commanders go home at once and cannot be hit.',
    'Only the other captain is told who struck.',
    'A destroyed ship is lost with its cargo and passengers. A ship without fuel or crew can be boarded and taken with its cargo.',
  ],
  ships: 'My ships here', fires: 'Can fire', unarmed: 'Unarmed, will try to escape', beyond: 'Beyond the berths',
  opposite: (n: number) => n === 1 ? '1 ship docked opposite, besides the commander' : `${n} ships docked opposite, besides the commander`,
  voids: 'This attack ends the initial protection of your account, on all your worlds and ships.',
  ally: 'You belong to the same faction. This attack ends the help between you.',
  by: (name: string) => `${name} attacked your fleet at the meeting.`,
  struck: 'You attacked the other fleet at the meeting.',
  status: 'Attack at the meeting',
  safe: 'Your commander is safe and on the way home.', landed: 'Your commander is safe at home.', landing: 'Landing',
  battle: 'Open the battle', reports: 'Read the reports',
  shield: 'Docked at a meeting, your ships lose the initial protection of your account until they leave the point. Your worlds and other ships keep it.',
};

const french: typeof english = {
  key: 'Attaquer l’autre flotte', strip: 'Met fin au rendez-vous et ouvre une bataille ici.',
  title: 'Attaquer l’autre flotte', confirm: 'Attaquer maintenant', record: 'Attaque',
  lines: [
    'Le rendez-vous et sa table prennent fin. Rien ne change de main.',
    'Les deux flottes se battent ici. Les deux camps peuvent tirer.',
    'Les deux commandants rentrent aussitôt et ne peuvent pas être touchés.',
    'Seul l’autre capitaine apprend qui a frappé.',
    'Un vaisseau détruit est perdu avec sa cargaison et ses passagers. Un vaisseau sans carburant ou sans équipage peut être abordé et pris avec sa cargaison.',
  ],
  ships: 'Mes vaisseaux sur place', fires: 'Peut tirer', unarmed: 'Sans arme, tentera de fuir', beyond: 'Au-delà des places',
  opposite: n => n < 2 ? `${n} vaisseau à quai en face, sans compter le commandant` : `${n} vaisseaux à quai en face, sans compter le commandant`,
  voids: 'Cette attaque met fin à la protection initiale de votre compte, pour tous vos mondes et vaisseaux.',
  ally: 'Vous êtes de la même faction. Cette attaque met fin à l’aide entre vous.',
  by: name => `${name} a attaqué votre flotte au rendez-vous.`,
  struck: 'Vous avez attaqué l’autre flotte au rendez-vous.',
  status: 'Attaque au rendez-vous',
  safe: 'Votre commandant est à l’abri et sur le chemin du retour.', landed: 'Votre commandant est à l’abri, rentré à bon port.', landing: 'Arrivée',
  battle: 'Ouvrir la bataille', reports: 'Lire les rapports',
  shield: 'À quai pendant un rendez-vous, vos vaisseaux perdent la protection initiale de votre compte jusqu’à ce qu’ils quittent le point. Vos mondes et vos autres vaisseaux la gardent.',
};

export const attackWords = { en: english, fr: french };
