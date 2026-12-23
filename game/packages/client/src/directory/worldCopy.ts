/** @spec docs/BACKLOG.md#O1-31 | docs/GAME_BOOK.md §3/17 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
export const worldCopy = {
  en: {
    open: 'World index',
    title: 'World index',
    heading: 'Navigation',
    count: 'Owned worlds',
    close: 'Close world index',
    primary: 'Home key',
    colony: 'Colony',
    awaiting: 'Awaiting settlers',
    orbit: 'Orbital site',
    none: 'No match',
    hint: 'Type to filter. Esc returns to the current view.',
    prompt: 'Pick a destination',
    home: 'First planet',
  },
  fr: {
    open: 'Mondes',
    title: 'Index des mondes',
    heading: 'Navigation',
    count: 'Mondes sous contrôle',
    close: 'Fermer l’index',
    primary: 'Raccourci',
    colony: 'Colonie',
    awaiting: 'À peupler',
    orbit: 'Site orbital',
    none: 'Aucun résultat',
    hint: 'Filtrez par nom ou par état. Échap revient à la vue en cours.',
    prompt: 'Choisissez une destination',
    home: 'Première planète',
  },
} as const;
export type IndexLanguage = keyof typeof worldCopy;
export type Destination = { id: string; name: string; orbital?: boolean; awaitingFounders?: boolean };
export function circuitOf(site?: Destination): 'none' | 'colony' | 'orbit' | 'awaiting' {
  if (!site) return 'none';
  if (site.orbital) return 'orbit';
  return site.awaitingFounders ? 'awaiting' : 'colony';
}
