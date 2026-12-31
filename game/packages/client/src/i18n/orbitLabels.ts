/** @spec docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.101 | docs/MANUAL_PLAN.md §10.84 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
const en = {
  title: (carrier: string) => `Leaving with ${carrier}`,
  count: (go: number, stay: number) => `${go} ${go === 1 ? 'follows' : 'follow'} · ${stay} ${stay === 1 ? 'stays' : 'stay'}`,
  follows: 'Follows',
  stays: 'Stays',
  place: { berth: 'aboard', escort: 'in escort', near: 'in orbit here' },
  fuel: 'Fuel',
  noTank: 'No fuel tank',
  settlers: 'settlers',
  keep: 'Keep behind',
  keepName: (name: string) => `Keep behind: ${name}`,
  kept: 'Kept behind by your order.',
  none: 'No other hull is here.',
  reading: 'Reading the orbit…',
  unread: 'The orbit could not be read. Every eligible hull will leave with the carrier.',
  note: 'Followers draw on the carrier’s stores and stay in escort after arrival. Hulls that stay rely on their own fuel and stores.',
};
export const orbitLabels: Record<'en' | 'fr', typeof en> = {
  en,
  fr: {
    title: (carrier) => `Partent avec ${carrier}`,
    count: (go, stay) => `${go} ${go === 1 ? 'suit' : 'suivent'} · ${stay} ${stay === 1 ? 'reste' : 'restent'}`,
    follows: 'Suit',
    stays: 'Reste',
    place: { berth: 'à bord', escort: 'en escorte', near: 'en orbite ici' },
    fuel: 'Carburant',
    noTank: 'Sans réservoir',
    settlers: 'colons',
    keep: 'Laisser ici',
    keepName: (name) => `Laisser ici : ${name}`,
    kept: 'Reste ici sur votre ordre.',
    none: 'Aucune autre coque n’est ici.',
    reading: 'Lecture de l’orbite…',
    unread: 'L’orbite n’a pas pu être lue. Toute coque admissible partira avec le porte-vaisseaux.',
    note: 'Les coques qui suivent puisent dans les réserves du porte-vaisseaux et restent en escorte à l’arrivée. Celles qui restent comptent sur leur carburant et leurs vivres.',
  },
};
