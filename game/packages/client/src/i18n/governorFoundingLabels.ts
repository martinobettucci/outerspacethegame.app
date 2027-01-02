/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §11 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
const en = {
  title: 'Governors for good',
  lead: (ship: string, world: string, one: boolean) => one
    ? `If ${ship} founds ${world}, this crew member becomes its governor for good.`
    : `If ${ship} founds ${world}, these crew members become its governors for good.`,
  change: 'To leave someone out, unload that officer in port before the ship leaves.',
  reading: 'Reading the crew…',
  unread: 'The crew could not be read. Officers of Rare grade or better take the seats of a new world for good.',
};

const fr: typeof en = {
  title: 'Gouverneurs définitifs',
  lead: (ship, world, one) => one
    ? `Si ${ship} fonde ${world}, ce membre d’équipage devient son gouverneur pour de bon.`
    : `Si ${ship} fonde ${world}, ces membres d’équipage deviennent ses gouverneurs pour de bon.`,
  change: 'Pour écarter quelqu’un, débarquez-le au port avant le départ du vaisseau.',
  reading: 'Lecture de l’équipage…',
  unread: 'L’équipage n’a pas pu être lu. Les officiers de grade rare ou plus prennent pour de bon les sièges d’un nouveau monde.',
};

export const governorFoundingLabels = { en, fr } as const;
