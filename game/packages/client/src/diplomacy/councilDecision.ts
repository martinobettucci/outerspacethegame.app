/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 | docs/MANUAL_PLAN.md §10.32 */
import { BANNER_GRACE_HOURS, CHARTER_CELLS, RESOURCES, type ResourceId, type ShareKind } from '@atg/shared';
import { localeFor } from '../i18n/catalogue';
import { formatWatch } from '../i18n/displayUnits';
import { resourceName, type Language } from '../i18n/terms';

/** What the captain reads before an order that needs a confirmation. */
export interface Wording {
  title: string;
  detail: string;
  accept: string;
}
interface Payment {
  tons: number;
  resource: ResourceId;
}

const amount = (lang: Language, tons: number) =>
  tons.toLocaleString(localeFor(lang), { maximumFractionDigits: 6 });
const day = (lang: Language, iso: string) =>
  formatWatch(lang, Date.parse(iso), false, false);
/** The asked good, then the most that may be taken in fuel. */
const paidEn = (parts: readonly Payment[]) => parts.map(priceEn).join(' and up to ');
const paidFr = (parts: readonly Payment[]) => parts.map(priceFr).join(' et au plus ');
const priceEn = (p: Payment) => `${amount('en', p.tons)} T ${RESOURCES[p.resource].name}`;
const priceFr = (p: Payment) => `${amount('fr', p.tons)} T (${resourceName('fr', p.resource)})`;

const en = {
  blacklist: (guest: string, world: string) => ({
    title: `Blacklist ${guest}?`,
    detail: `This clears individual permits on ${world}. New landings, trade, shared sight and guest services stop here. Field units will be impounded.`,
    accept: 'Blacklist visitor',
  }),
  revokeRights: (guest: string, world: string) => ({
    title: `Revoke allied rights for ${guest}?`,
    detail: `Any allied field units on ${world} will be impounded. Guest warehouse access ends. Existing chart grants are separate.`,
    accept: 'Revoke rights',
  }),
  offerPeace: (rival: string) => ({
    title: `Offer peace to ${rival}?`,
    detail: 'The other Sovereign can accept or refuse. New attacks cancel the proposal.',
    accept: 'Offer peace',
  }),
  makePeace: (rival: string) => ({
    title: `Make peace with ${rival}?`,
    detail: 'Grants and faction rights resume except on worlds with a local blacklist. Recall active attacks to avoid a new war.',
    accept: 'Accept peace',
  }),
  declareWar: (rival: string) => ({
    title: `Declare war on ${rival}?`,
    detail: 'Every world on both sides suspends visitor rights, trade and sharing. Allied field units will be impounded. No attack will launch automatically.',
    accept: 'Declare war',
  }),
  suspendGarrison: () => ({
    title: 'Suspend allied deployments?',
    detail: 'Existing allied field units will be impounded and stop taking orders. Reserve space is still required.',
    accept: 'Suspend deployments',
  }),
  closeRoute: (contacts: number) => ({
    title: 'Make this route private?',
    detail: `Access will be limited to both endpoint owners and ${contacts} named contacts. Existing tolls still apply.`,
    accept: 'Save route',
  }),
  openRoute: () => ({
    title: 'Open the route?',
    detail: 'Private passes will be released. Eligible travellers may cross if they can pay the toll.',
    accept: 'Save route',
  }),
  ratify: (seat: string | null, founders: number, paid: readonly Payment[] = [{ tons: CHARTER_CELLS, resource: 'fuel_cells' }]) => ({
    title: 'Ratify this charter?',
    detail: `Spend ${paidEn(paid)} at ${seat} and unite ${founders} founders. Your banner becomes permanent. You remain its owner and cannot resign.`,
    accept: 'Ratify charter',
  }),
  cancelDraft: () => ({
    title: 'Cancel the founding draft?',
    detail: 'All signatures and invitations for this draft will be erased.',
    accept: 'Cancel draft',
  }),
  joinFaction: (tag: string) => ({
    title: 'Join this faction?',
    detail: `Your worlds will display the ${tag} insignia once you are a member. Faction peers count as allies unless blocked or at war.`,
    accept: 'Join faction',
  }),
  signCharter: (tag: string) => ({
    title: 'Sign the charter?',
    detail: `Your worlds will display the ${tag} insignia once you are a member. Faction peers count as allies unless blocked or at war.`,
    accept: 'Sign charter',
  }),
  leaveFaction: () => ({
    title: 'Leave the faction?',
    detail: `You will lose access to the channel and faction privileges immediately. The retired banner remains for ${BANNER_GRACE_HOURS} hours. Allied garrisons can be impounded.`,
    accept: 'Leave faction',
  }),
  withdrawSignature: () => ({
    title: 'Withdraw your signature?',
    detail: 'Your consent will no longer count toward the quorum. Rejoining needs a new invitation.',
    accept: 'Withdraw signature',
  }),
  removeFounder: (person: string) => ({
    title: 'Remove a founding signature?',
    detail: `${person} will no longer count toward the founding quorum.`,
    accept: 'Remove founder',
  }),
  promote: (person: string) => ({
    title: `Make ${person} a moderator?`,
    detail: 'Moderators can invite contacts, withdraw invitations and manage member bans.',
    accept: 'Appoint moderator',
  }),
  demote: (person: string) => ({
    title: 'End moderator duties?',
    detail: `${person} remains a member and loses permission to manage the roster.`,
    accept: 'Demote',
  }),
  ban: (person: string) => ({
    title: 'Exclude this member?',
    detail: `${person} loses faction rights immediately. A retired banner remains visible for ${BANNER_GRACE_HOURS} hours. Allied garrisons can be impounded.`,
    accept: 'Ban member',
  }),
  dismissHail: (caller: string) => ({
    title: 'Leave the hail unanswered?',
    detail: `${caller} can send another hail later. No channel opens today.`,
    accept: 'Dismiss hail',
  }),
  revokeGrant: (world: string) => ({
    title: 'Revoke grant?',
    detail: `This live view at ${world} will end. Direct discoveries and delivered reports remain available.`,
    accept: 'Revoke grant',
  }),
  endGrant: (world: string) => ({
    title: 'End grant?',
    detail: `This live view at ${world} will end. Direct discoveries and delivered reports remain available.`,
    accept: 'End grant',
  }),
  offerReport: (contact: string, world: string, price: Payment, port: string) => ({
    title: 'Offer a copy?',
    detail: `${contact} can buy a dated scan of ${world} for ${priceEn(price)} at ${port}. Payment ends starter protection for both parties.`,
    accept: 'Offer report',
  }),
  deliverReport: (contact: string, world: string) => ({
    title: 'Deliver a permanent copy?',
    detail: `${contact} will retain the complete deep scan of ${world}. Sending the copy cannot be undone.`,
    accept: 'Deliver copy',
  }),
  share: (kind: ShareKind, contact: string, world: string) => ({
    title: `Share the ${kind}?`,
    detail: `${contact} will receive ${kind === 'planet' ? 'strategic intel on' : 'sight through the telescope at'} ${world}. This uses one standing grant slot until ended.`,
    accept: 'Issue grant',
  }),
  withdrawOffer: (contact: string) => ({
    title: 'Withdraw offer?',
    detail: `${contact} will lose the option to buy this copy.`,
    accept: 'Withdraw offer',
  }),
  buyReport: (paid: readonly Payment[], ship: string, port: string | null, scannedAt: string) => ({
    title: 'Buy this report?',
    detail: `Move ${paidEn(paid)} from ${ship} into ${port} stock. Both players lose starter protection. Your copy records the scan taken ${day('en', scannedAt)}.`,
    accept: 'Pay and open',
  }),
  declineReport: () => ({
    title: 'Decline this report?',
    detail: 'The offer will close. No resources will change hands.',
    accept: 'Decline offer',
  }),
  uninvite: (person: string) => ({
    title: 'Withdraw invitation?',
    detail: `${person} will need a fresh invitation to enter this table.`,
    accept: 'Withdraw',
  }),
  removeGuest: (person: string) => ({
    title: 'Remove this guest?',
    detail: `${person} will need a fresh invitation to enter this table.`,
    accept: 'Remove guest',
  }),
  closeTable: () => ({
    title: 'Close this table?',
    detail: 'All participants will lose access to the transcript. Closing is permanent.',
    accept: 'Close table',
  }),
  leaveTable: () => ({
    title: 'Leave this table?',
    detail: 'You will lose access to the conversation. Return with an invitation or dock at the host world.',
    accept: 'Leave table',
  }),
};

const fr: typeof en = {
  blacklist: (guest, world) => ({
    title: `Exclure ${guest} ?`,
    detail: `Les autorisations individuelles sur ${world} seront effacées. Atterrissages, commerce, vues partagées et services aux visiteurs s’arrêtent ici. Les unités de terrain seront saisies.`,
    accept: 'Exclure ce visiteur',
  }),
  revokeRights: (guest, world) => ({
    title: `Révoquer les droits d’allié de ${guest} ?`,
    detail: `Les unités de terrain alliées sur ${world} seront saisies. L’accès aux entrepôts prend fin. Les autorisations sur les cartes restent à part.`,
    accept: 'Révoquer les droits',
  }),
  offerPeace: (rival) => ({
    title: `Proposer la paix à ${rival} ?`,
    detail: 'L’autre Souverain peut accepter ou refuser. Toute nouvelle attaque annule la proposition.',
    accept: 'Proposer la paix',
  }),
  makePeace: (rival) => ({
    title: `Conclure la paix avec ${rival} ?`,
    detail: 'Les autorisations et les droits de faction reprennent, sauf sur les mondes qui ont prononcé une exclusion locale. Rappelez les attaques en cours pour éviter une nouvelle guerre.',
    accept: 'Accepter la paix',
  }),
  declareWar: (rival) => ({
    title: `Déclarer la guerre à ${rival} ?`,
    detail: 'Tous les mondes des deux camps suspendent les droits des visiteurs, le commerce et les partages. Les unités de terrain alliées seront saisies. Aucune attaque ne partira automatiquement.',
    accept: 'Déclarer la guerre',
  }),
  suspendGarrison: () => ({
    title: 'Suspendre les déploiements alliés ?',
    detail: 'Les unités de terrain alliées déjà présentes seront saisies et n’obéiront plus aux ordres. Leur place en réserve reste nécessaire.',
    accept: 'Suspendre les déploiements',
  }),
  closeRoute: (contacts) => ({
    title: 'Rendre cette route privée ?',
    detail: `L’accès sera limité aux propriétaires des deux extrémités et aux contacts nommés (${contacts}). Les péages restent dus.`,
    accept: 'Enregistrer la route',
  }),
  openRoute: () => ({
    title: 'Ouvrir la route ?',
    detail: 'Les laissez-passer privés seront libérés. Les voyageurs admis pourront passer s’ils peuvent payer le péage.',
    accept: 'Enregistrer la route',
  }),
  ratify: (seat, founders, paid = [{ tons: CHARTER_CELLS, resource: 'fuel_cells' }]) => ({
    title: 'Ratifier cette charte ?',
    detail: `Dépensez ${paidFr(paid)} à ${seat} et réunissez ${founders} fondateurs. Votre bannière devient définitive. Vous en restez propriétaire et ne pourrez pas démissionner.`,
    accept: 'Ratifier la charte',
  }),
  cancelDraft: () => ({
    title: 'Annuler le projet de charte ?',
    detail: 'Toutes les signatures et les invitations de ce projet seront effacées.',
    accept: 'Annuler le projet',
  }),
  joinFaction: (tag) => ({
    title: 'Rejoindre cette faction ?',
    detail: `Vos mondes porteront l’insigne ${tag} dès que vous serez membre. Les membres d’une même faction sont alliés, sauf exclusion ou guerre.`,
    accept: 'Rejoindre la faction',
  }),
  signCharter: (tag) => ({
    title: 'Signer la charte ?',
    detail: `Vos mondes porteront l’insigne ${tag} dès que vous serez membre. Les membres d’une même faction sont alliés, sauf exclusion ou guerre.`,
    accept: 'Signer la charte',
  }),
  leaveFaction: () => ({
    title: 'Quitter la faction ?',
    detail: `Vous perdrez aussitôt l’accès au canal et les privilèges de la faction. La bannière retirée reste visible ${BANNER_GRACE_HOURS} heures. Les garnisons alliées pourront être saisies.`,
    accept: 'Quitter la faction',
  }),
  withdrawSignature: () => ({
    title: 'Retirer votre signature ?',
    detail: 'Votre accord ne comptera plus pour le quorum. Il faudra une nouvelle invitation pour revenir.',
    accept: 'Retirer ma signature',
  }),
  removeFounder: (person) => ({
    title: 'Retirer une signature fondatrice ?',
    detail: `${person} ne comptera plus pour le quorum de fondation.`,
    accept: 'Retirer ce fondateur',
  }),
  promote: (person) => ({
    title: `Nommer ${person} à la modération ?`,
    detail: 'La modération peut inviter des contacts, retirer des invitations et gérer les exclusions.',
    accept: 'Nommer à la modération',
  }),
  demote: (person) => ({
    title: 'Mettre fin à la modération ?',
    detail: `${person} reste membre et ne peut plus gérer la liste des membres.`,
    accept: 'Rétrograder',
  }),
  ban: (person) => ({
    title: 'Exclure ce membre ?',
    detail: `${person} perd aussitôt ses droits de faction. Une bannière retirée reste visible ${BANNER_GRACE_HOURS} heures. Les garnisons alliées pourront être saisies.`,
    accept: 'Exclure ce membre',
  }),
  dismissHail: (caller) => ({
    title: 'Laisser l’appel sans réponse ?',
    detail: `${caller} pourra envoyer un autre appel plus tard. Aucun canal ne s’ouvre aujourd’hui.`,
    accept: 'Laisser sans réponse',
  }),
  revokeGrant: (world) => ({
    title: 'Révoquer l’autorisation ?',
    detail: `Cette vue en direct à ${world} prendra fin. Les découvertes directes et les rapports livrés restent disponibles.`,
    accept: 'Révoquer l’autorisation',
  }),
  endGrant: (world) => ({
    title: 'Mettre fin à l’autorisation ?',
    detail: `Cette vue en direct à ${world} prendra fin. Les découvertes directes et les rapports livrés restent disponibles.`,
    accept: 'Mettre fin à l’autorisation',
  }),
  offerReport: (contact, world, price, port) => ({
    title: 'Proposer une copie ?',
    detail: `${contact} pourra acheter un relevé daté de ${world} pour ${priceFr(price)}, à régler à ${port}. Le paiement lève la protection initiale des deux parties.`,
    accept: 'Proposer le rapport',
  }),
  deliverReport: (contact, world) => ({
    title: 'Remettre une copie définitive ?',
    detail: `${contact} conservera le relevé approfondi complet de ${world}. L’envoi est irréversible.`,
    accept: 'Remettre la copie',
  }),
  share: (kind, contact, world) => ({
    title: kind === 'planet' ? 'Partager la planète ?' : 'Partager le télescope ?',
    detail: `${contact} recevra ${kind === 'planet' ? 'les renseignements stratégiques sur' : 'la vue du télescope de'} ${world}. Ce partage occupe une autorisation permanente jusqu’à son terme.`,
    accept: 'Accorder l’autorisation',
  }),
  withdrawOffer: (contact) => ({
    title: 'Retirer l’offre ?',
    detail: `${contact} ne pourra plus acheter cette copie.`,
    accept: 'Retirer l’offre',
  }),
  buyReport: (paid, ship, port, scannedAt) => ({
    title: 'Acheter ce rapport ?',
    detail: `Transférez ${paidFr(paid)} de ${ship} vers les stocks de ${port}. Les deux joueurs perdent leur protection initiale. Votre copie porte la date du relevé : ${day('fr', scannedAt)}.`,
    accept: 'Payer et ouvrir',
  }),
  declineReport: () => ({
    title: 'Refuser ce rapport ?',
    detail: 'L’offre sera close. Aucune ressource ne changera de mains.',
    accept: 'Refuser l’offre',
  }),
  uninvite: (person) => ({
    title: 'Retirer l’invitation ?',
    detail: `${person} devra recevoir une nouvelle invitation pour entrer à cette table.`,
    accept: 'Retirer',
  }),
  removeGuest: (person) => ({
    title: 'Exclure cet invité ?',
    detail: `${person} devra recevoir une nouvelle invitation pour entrer à cette table.`,
    accept: 'Exclure cet invité',
  }),
  closeTable: () => ({
    title: 'Fermer cette table ?',
    detail: 'Tous les participants perdront l’accès aux échanges. La fermeture est définitive.',
    accept: 'Fermer la table',
  }),
  leaveTable: () => ({
    title: 'Quitter cette table ?',
    detail: 'Vous perdrez l’accès à la conversation. Revenez avec une invitation ou accostez sur le monde hôte.',
    accept: 'Quitter la table',
  }),
};

type Questions = typeof en;
/** A pending question in memory: its key and raw arguments, never the finished sentences. */
export type CouncilQuestion = { [K in keyof Questions]: { key: K; args: Parameters<Questions[K]> } }[keyof Questions];

export const askCouncil = <K extends keyof Questions>(key: K, ...args: Parameters<Questions[K]>) =>
  ({ key, args }) as CouncilQuestion;

export function wordCouncil(lang: Language, question: CouncilQuestion): Wording {
  const build = (lang === 'fr' ? fr : en)[question.key] as (...args: unknown[]) => Wording;
  return build(...question.args);
}
export const councilQuestions = { en, fr };
