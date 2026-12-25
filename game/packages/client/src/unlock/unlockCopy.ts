/** @spec docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §§9, 18 | docs/DESIGN_GUIDE.md §5 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.94 | docs/MANUAL_PLAN.md §§5, 10.76 */
import { localeFor, titleTerm, type TechNodeKey } from '@atg/shared';
import { type Language, resourceName } from '../i18n/terms';
import type { Bar, MaterialLine, UnlockBrief, Wait } from './unlockBrief';

/** A price is never rounded down, and a stock is never rounded up. */
export function tonnes(value: number, lang: Language, side: 'price' | 'stock' = 'price') {
  const shown = side === 'price' ? value : Math.floor(value * 100 + 1e-6) / 100;
  return shown.toLocaleString(localeFor(lang), { maximumFractionDigits: side === 'price' ? 6 : 2 }) + '\u00a0T';
}

export const nodeName = (lang: Language, node: TechNodeKey) => titleTerm(lang, node.replace(/^unit_/, ''));

export const bill = (price: readonly MaterialLine[], lang: Language) =>
  price.map((line) => tonnes(line.need, lang) + ' ' + resourceName(lang, line.key)).join(', ');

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
      `The right to build ${name} on ${world}, for good. Nothing is built yet.`,
    unit: (name: string, world: string) =>
      `The right to build ${name} on ${world}, for good. No unit is delivered.`,
    programme: (_name: string, world: string) =>
      `The right to receive one free colonizer on ${world}, then to build more. A spaceport delivers them.`,
  },
  build: {
    building: 'Still to pay for one building',
    unit: 'Still to pay for one unit',
    programme: 'To pay for each further colonizer',
  },
  instalments: 'Your machining line takes this in instalments while it builds. Nothing is due at the start.',
  site: { building: 'Where it goes', unit: 'Where it is built', programme: 'Where it arrives' },
  plots: (free: number, total: number) =>
    free ? `${free} of ${total} plots free. One is needed.` : `No free plot among ${total}.`,
  noPlot: 'No plot needed.',
  district: (open: boolean): string =>
    open ? 'A military district is active here.' : 'No active military district here.',
  port: (open: boolean): string => (open ? 'A spaceport is active here.' : 'No active spaceport here.'),
  waitTitle: 'You can unlock it now, but not build it yet.',
  waitLater: 'Building will have to wait, even after the unlock.',
  waits: {
    materials: 'The store will not cover the construction.',
    plot: 'A plot must be cleared first.',
    district: 'It needs an active military district.',
    port: 'It needs an active spaceport.',
    deposit: 'This world has no free crystal deposit for it.',
    surface: 'It cannot stand on the surface of this world.',
    max: 'This world already has all it can hold.',
  } satisfies Record<Wait, string>,
  known: 'Already unlocked on this world. There is nothing to pay.',
  poor: 'This world cannot pay for the unlock yet.',
  noPlan: 'There is no printed plan left on this world.',
  bar: {
    dna: 'This world cannot learn this technology.',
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
      `Le droit de construire sur ${world}, pour toujours\u00a0: ${name}. Rien n’est encore bâti.`,
    unit: (name, world) =>
      `Le droit de construire sur ${world}, pour toujours\u00a0: ${name}. Aucune unité n’est livrée.`,
    programme: (_name, world) =>
      `Le droit de recevoir un colonisateur gratuit sur ${world}, puis d’en construire d’autres. Un port spatial les livre.`,
  },
  build: {
    building: 'Restera à payer pour un bâtiment',
    unit: 'Restera à payer pour une unité',
    programme: 'À payer pour chaque colonisateur suivant',
  },
  instalments:
    'Votre ligne d’usinage prélève ce montant par étapes pendant la construction. Rien n’est dû au départ.',
  site: { building: 'Où le placer', unit: 'Où la construire', programme: 'Où il arrive' },
  plots: (free, total) =>
    free
      ? `${free} ${free > 1 ? 'emplacements libres' : 'emplacement libre'} sur ${total}. Il en faut un.`
      : `Aucun emplacement libre sur ${total}.`,
  noPlot: 'Aucun emplacement nécessaire.',
  district: (open) => (open ? 'Un district militaire est actif ici.' : 'Aucun district militaire actif ici.'),
  port: (open) => (open ? 'Un port spatial est actif ici.' : 'Aucun port spatial actif ici.'),
  waitTitle: 'Vous pouvez débloquer maintenant, mais pas encore construire.',
  waitLater: 'La construction devra attendre, même après le déblocage.',
  waits: {
    materials: 'Le stock ne couvrira pas la construction.',
    plot: 'Il faudra d’abord libérer un emplacement.',
    district: 'Il faut un district militaire actif.',
    port: 'Il faut un port spatial actif.',
    deposit: 'Ce monde n’a pas de gisement de cristaux libre.',
    surface: 'La surface de ce monde ne peut pas le recevoir.',
    max: 'Ce monde en a déjà le maximum.',
  },
  known: 'Déjà débloqué sur ce monde. Il n’y a rien à payer.',
  poor: 'Ce monde ne peut pas encore payer le déblocage.',
  noPlan: 'Il n’y a plus de plan imprimé sur ce monde.',
  bar: {
    dna: 'Ce monde ne peut pas apprendre cette technologie.',
    governance: 'Le gouvernement de ce monde ne l’autorise pas.',
    prerequisite: (names) => 'À débloquer d’abord\u00a0: ' + names + '.',
  },
  moved: 'Le prix a changé pendant que cette fenêtre était ouverte. Relisez-le avant de payer.',
  action: (name, price) => `Débloquer ${name} · ${price}`,
  onePlan: 'un plan',
  busy: 'Déblocage…',
};

export const unlockCopy = { en, fr } as const;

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
