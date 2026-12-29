/** @spec docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 | docs/MANUAL_PLAN.md §10.187 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O5-25 | docs/GAME_BOOK.md §18 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** @spec docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §§9, 18 | docs/DESIGN_GUIDE.md §5 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.94 | docs/MANUAL_PLAN.md §§5, 10.76 */
import { localeFor, technologySubject, titleTerm, type TechNodeKey } from '@atg/shared';
import { type Language, resourceName } from '../i18n/terms';
import { landLabels } from '../i18n/landLabels';
import type { Bar, MaterialLine, Site, UnlockBrief, Wait } from './unlockBrief';

/** A price is never rounded down, and a stock is never rounded up. */
export function tonnes(value: number, lang: Language, side: 'price' | 'stock' = 'price') {
  const shown = side === 'price' ? value : Math.floor(value * 100 + 1e-6) / 100;
  return shown.toLocaleString(localeFor(lang), { maximumFractionDigits: side === 'price' ? 6 : 2 }) + '\u00a0T';
}

export const nodeName = (lang: Language, node: TechNodeKey) => titleTerm(lang, technologySubject(node));

export const bill = (price: readonly MaterialLine[], lang: Language, format = tonnes) =>
  price.map((line) => format(line.need, lang, 'price') + ' ' + resourceName(lang, line.key)).join(', ');

const en = {
  eyebrow: 'Unlock review',
  dialog: (name: string) => 'Unlock ' + name,
  close: 'Close unlock review',
  cancel: 'Cancel',
  reading: 'Reading the stock of this world…',
  paid: 'Paid now',
  paidNote: 'This payment does not come back.',
  plan: 'One printed plan',
  planNote: 'The plan is used up. It does not come back.',
  planLeft: (n: number) => (n ? n + ' left here after this' : 'none left here after this'),
  inStore: 'in store',
  afterwards: 'left after the unlock',
  delivered: 'left after this delivery',
  short: (amount: string) => amount + ' short',
  grants: 'What you get',
  grantsLater: 'What the full payment gives',
  grant: {
    building: (name: string, world: string) =>
      `Only ${world} learns to build ${name}, for good. Nothing is built yet.`,
    unit: (name: string, world: string) =>
      `Only ${world} learns to build ${name}, for good. No unit is delivered.`,
    programme: (_name: string, world: string) =>
      `The right to receive one free colonizer on ${world}, then to build more. A spaceport delivers them.`,
    accessory: (name: string, world: string) =>
      `Only ${world} learns to make ${name}, for good. No copy is delivered.`,
  },
  build: {
    building: 'Still to pay for one building',
    unit: 'Still to pay for one unit',
    programme: 'To pay for each further colonizer',
    accessory: 'Still to pay for one copy',
  },
  alongTheWay: 'Taken while it is built. If something is missing, the works wait for it.',
  instalments: 'The store supplies this as work advances. A shortage stops the work until supplies arrive.',
  site: {
    building: 'Where it goes', unit: 'Where it is built', programme: 'Where it arrives', accessory: 'Where it is made',
  },
  plots: (free: number, total: number) =>
    free ? `${free} of ${total} plots free. One is needed.` : `No free plot among ${total}.`,
  noPlot: 'No plot needed.',
  district: (open: boolean): string =>
    open ? 'A military district is active here.' : 'No active military district here.',
  port: (open: boolean): string => (open ? 'A spaceport is active here.' : 'No active spaceport here.'),
  /** The name of a building never follows an article. */
  host: (name: string, level: number, open: boolean): string =>
    `${name}, level ${level} or higher. ${open ? 'Active here.' : 'None active here.'}`,
  waitTitle: 'You can unlock it now, but not build it yet.',
  waitLater: 'Building will have to wait, even after the unlock.',
  makeTitle: 'You can unlock it now, but not make it yet.',
  makeLater: 'Making it will have to wait, even after the unlock.',
  waits: {
    materials: 'The store will not cover the construction.',
    copy: 'The store will not cover one copy.',
    host: 'The site that makes it must be active, at the level it asks for.',
    plot: 'A plot must be cleared first.',
    district: 'It needs an active military district.',
    port: 'It needs an active spaceport.',
    deposit: 'This world has no free crystal deposit for it.',
    surface: 'It cannot stand on the surface of this world.',
    max: 'One per planet: this world already has it.',
    ...landLabels.en.waits,
  } satisfies Record<Wait, string>,
  known: 'Already unlocked on this world. There is nothing to pay.',
  poor: 'This world cannot pay for the unlock yet.',
  noPlan: 'There is no printed plan left on this world.',
  bar: {
    dna: 'The DNA of this world lacks this technology.',
    governance: 'The government of this world does not allow it.',
    prerequisite: (names: string) => 'First unlock: ' + names + '.',
  },
  moved: 'The price changed while this window was open. Read it again before you pay.',
  action: (name: string, price: string) => `Unlock ${name} · ${price}`,
  onePlan: 'one plan',
  busy: 'Unlocking…',
};

const fr: typeof en = {
  eyebrow: 'Avant de débloquer',
  dialog: (name) => 'Débloquer\u00a0: ' + name,
  close: 'Fermer la vérification',
  cancel: 'Annuler',
  reading: 'Lecture du stock de ce monde…',
  paid: 'Payé maintenant',
  paidNote: 'Ce paiement n’est pas rendu.',
  plan: 'Un plan imprimé',
  planNote: 'Le plan est consommé. Il n’est pas rendu.',
  planLeft: (n) => (n ? `il en restera ${n} ici` : 'il n’en restera aucun ici'),
  inStore: 'en stock',
  afterwards: 'restants après le déblocage',
  delivered: 'restants après cette livraison',
  short: (amount) => 'il manque ' + amount,
  grants: 'Ce que vous obtenez',
  grantsLater: 'Ce que donne le paiement complet',
  grant: {
    building: (name, world) =>
      `Seule la planète ${world} apprend à construire, pour toujours\u00a0: ${name}. Rien n’est encore bâti.`,
    unit: (name, world) =>
      `Seule la planète ${world} apprend à construire, pour toujours\u00a0: ${name}. Aucune unité n’est livrée.`,
    programme: (_name, world) =>
      `Le droit de recevoir un colonisateur gratuit sur ${world}, puis d’en construire d’autres. Un spatioport les livre.`,
    accessory: (name, world) =>
      `Seule la planète ${world} apprend à fabriquer, pour toujours\u00a0: ${name}. Aucun exemplaire n’est livré.`,
  },
  build: {
    building: 'Restera à payer pour un bâtiment',
    unit: 'Restera à payer pour une unité',
    programme: 'À payer pour chaque colonisateur suivant',
    accessory: 'Restera à payer pour un exemplaire',
  },
  alongTheWay: 'Pris pendant les travaux. S’il manque quelque chose, les travaux l’attendent.',
  instalments:
    'Le stock alimente les travaux à mesure qu’ils avancent. En cas de manque, ils attendent le ravitaillement.',
  site: { building: 'Où le placer', unit: 'Où la construire', programme: 'Où il arrive', accessory: 'Où le fabriquer' },
  plots: (free, total) =>
    free
      ? `${free} ${free > 1 ? 'emplacements libres' : 'emplacement libre'} sur ${total}. Il en faut un.`
      : `Aucun emplacement libre sur ${total}.`,
  noPlot: 'Aucun emplacement nécessaire.',
  district: (open) => (open ? 'Un district militaire est actif ici.' : 'Aucun district militaire actif ici.'),
  port: (open) => (open ? 'Un spatioport est actif ici.' : 'Aucun spatioport actif ici.'),
  host: (name, level, open) =>
    `${name}, niveau ${level} ou plus. ${open ? 'Actif ici.' : 'Aucun n’est actif ici.'}`,
  waitTitle: 'Vous pouvez débloquer maintenant, mais pas encore construire.',
  waitLater: 'La construction devra attendre, même après le déblocage.',
  makeTitle: 'Vous pouvez débloquer maintenant, mais pas encore fabriquer.',
  makeLater: 'La fabrication devra attendre, même après le déblocage.',
  waits: {
    materials: 'Le stock ne couvrira pas la construction.',
    copy: 'Le stock ne couvrira pas un exemplaire.',
    host: 'Le bâtiment qui le fabrique doit être actif, au niveau demandé.',
    plot: 'Il faudra d’abord libérer un emplacement.',
    district: 'Il faut un district militaire actif.',
    port: 'Il faut un spatioport actif.',
    deposit: 'Ce monde n’a pas de gisement de cristaux libre.',
    surface: 'La surface de ce monde ne peut pas le recevoir.',
    max: 'Un seul par planète : ce monde l’a déjà.',
    ...landLabels.fr.waits,
  },
  known: 'Déjà débloqué sur ce monde. Il n’y a rien à payer.',
  poor: 'Ce monde ne peut pas encore payer le déblocage.',
  noPlan: 'Il n’y a plus de plan imprimé sur ce monde.',
  bar: {
    dna: 'L’ADN de ce monde n’a pas cette technologie.',
    governance: 'Le gouvernement de ce monde ne l’autorise pas.',
    prerequisite: (names) => 'À débloquer d’abord\u00a0: ' + names + '.',
  },
  moved: 'Le prix a changé pendant que cette fenêtre était ouverte. Relisez-le avant de payer.',
  action: (name, price) => `Débloquer ${name} · ${price}`,
  onePlan: 'un plan',
  busy: 'Déblocage…',
};

export const unlockCopy = { en, fr } as const;

/** Where the thing goes or is made, in one sentence. */
export function siteText(site: Site, lang: Language): string {
  const copy = unlockCopy[lang];
  if (site.kind === 'plot') return copy.plots(site.free, site.total);
  if (site.kind === 'shore') return landLabels[lang].schema.shore + ' ' + landLabels[lang].schema.free(site.free, site.total);
  if (site.kind === 'never') return landLabels[lang].schema.never;
  if (site.kind === 'none') return copy.noPlot;
  if (site.kind === 'host') return copy.host(titleTerm(lang, site.key), site.level, site.open);
  return copy[site.kind](site.open);
}

const barText = (bar: Bar, lang: Language) => {
  const words = unlockCopy[lang].bar;
  return bar.why === 'prerequisite'
    ? words.prerequisite(bar.needs.map((key) => nodeName(lang, key)).join(', '))
    : words[bar.why];
};

/** Why the confirm button cannot pay. The first reason is the one to act on. */
export function refusalReason(brief: UnlockBrief, lang: Language): string | null {
  const copy = unlockCopy[lang];
  if (brief.known) return copy.known;
  if (brief.bar) return barText(brief.bar, lang);
  if (brief.payable) return null;
  return brief.plans === null ? copy.poor : copy.noPlan;
}
