/** @spec docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §§14.92, 14.241 | docs/MANUAL_PLAN.md §§10.74, 10.217 */
const en = {
  craftHere: 'Your craft here',
  places: {
    ground: 'On the ground', dock: 'At the dock', warehouse: 'In the warehouse', aboard: 'Aboard',
    orbit: 'In orbit', flight: 'In flight',
  },
  mark: (world: string, n: number) => `${n} of your craft landed on ${world}`,
  command: (name: string, place: string) => `Command ${name} · ${place}`,
  portSign: (site: string, taken: number, berths: number, over: number) =>
    `Spaceport ${site}: ${taken} of ${berths} berths taken` + (over ? `, ${over} without a berth` : ''),
  storeSign: (n: number) => `Warehouse: ${n} of your craft in storage`,
  port: 'Spaceport',
  store: 'Warehouse',
  berths: 'Berths taken',
  closed: 'This port is not in service. The hulls already here stay in place.',
  noneOfYours: 'None of your craft is here.',
  visitors: (n: number) => (n === 1 ? '1 visiting hull' : `${n} visiting hulls`),
  over: (n: number) =>
    n === 1 ? '1 hull has no berth. It stays on this world.' : `${n} hulls have no berth. They stay on this world.`,
  close: 'Close the list',
};
const fr: typeof en = {
  craftHere: 'Vos appareils ici',
  places: {
    ground: 'Au sol', dock: 'À quai', warehouse: 'En entrepôt', aboard: 'À bord',
    orbit: 'En orbite', flight: 'En vol',
  },
  mark: (world, n) => (n < 2 ? `${n} de vos appareils posé sur ${world}` : `${n} de vos appareils posés sur ${world}`),
  command: (name, place) => `Commander ${name} · ${place}`,
  portSign: (site, taken, berths, over) =>
    `Spatioport ${site} : ${taken} ${taken > 1 ? 'quais occupés' : 'quai occupé'} sur ${berths}` + (over ? `, ${over} sans quai` : ''),
  storeSign: (n) => (n < 2 ? `Entrepôt : ${n} de vos appareils rangé` : `Entrepôt : ${n} de vos appareils rangés`),
  port: 'Spatioport',
  store: 'Entrepôt',
  berths: 'Quais occupés',
  closed: 'Ce port n’est pas en service. Les coques déjà présentes restent en place.',
  noneOfYours: 'Aucun de vos appareils n’est ici.',
  visitors: (n) => (n < 2 ? `${n} coque en visite` : `${n} coques en visite`),
  over: (n) =>
    n < 2 ? `${n} coque n’a pas de quai. Elle reste sur ce monde.` : `${n} coques n’ont pas de quai. Elles restent sur ce monde.`,
  close: 'Fermer la liste',
};
export const whereLabels = { en, fr };
