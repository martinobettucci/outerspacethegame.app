/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import {
  BOURSE_TERM_DAYS,
  bourseQuoteMt,
  type BourseDepot,
  type BourseDesk,
  type BourseOptionInput,
  type BourseOptionReceipt,
  type BourseOptionRow,
  type BoursePlaceRow,
} from '@atg/shared';
import { tradable, available, unpledged, type Language } from './market';
import type { PledgeTerms } from './PledgeEditor';
import type { OfferStep } from './OfferSlip';

export const optionCopy = (lang: Language) =>
  lang === 'fr'
    ? {
        listings: 'Offres',
        book: 'Options sur cette paire',
        write: 'Émettre',
        owned: 'Mes droits et garanties',
        world: 'Place de cotation',
        base: 'Ressource de base',
        quote: 'Contrepartie',
        empty: 'Aucune offre sur cette paire. Vous pouvez émettre un droit couvert.',
        noRights: 'Vous ne détenez aucun droit et aucune garantie n’est engagée.',
        issuer: 'Émetteur',
        holder: 'Titulaire',
        cover: 'Garantie',
        deposit: 'Dépôt',
        bond: 'Caution',
        ref: 'Contrat',
        fee: 'Prime',
        seal: 'Signer le contrat',
        review: 'Vérification du contrat',
        done: 'Contrat enregistré',
        cost: 'La prime est due dès l’achat. La levée exige le paiement intégral avant l’échéance.',
        reserve:
          'Toute la contrepartie promise est immobilisée à la signature. Sans levée, elle est libérée à l’échéance.',
        pledged: 'Une garantie en titres doit être disponible sur cette place au comptant.',
        queue: 'Levée signée. Le règlement est en cours.',
        days: 'jours de jeu',
        market: 'Place suspendue. La levée d’un droit déjà acquis reste possible.',
      }
    : {
        listings: 'Offers',
        book: 'Options on this pair',
        write: 'Write',
        owned: 'My rights and cover',
        world: 'Listing place',
        base: 'Base resource',
        quote: 'Counterpart',
        empty: 'No offer on this pair. You can write a covered option.',
        noRights: 'No option held and no cover pledged.',
        issuer: 'Writer',
        holder: 'Holder',
        cover: 'Cover',
        deposit: 'Depot',
        bond: 'Bond',
        ref: 'Contract',
        fee: 'Premium',
        seal: 'Sign contract',
        review: 'Contract review',
        done: 'Contract recorded',
        cost: 'Pay the premium on purchase. Exercise requires full payment before expiry.',
        reserve:
          'Signing locks the entire promised payment. It is returned at expiry if the holder never exercises.',
        pledged: 'Cover from titles must be available on site at spot.',
        queue: 'Exercise signed. Settlement is pending.',
        days: 'game days',
        market: 'The place is suspended. You can still exercise an existing right.',
      };

export interface OptionDraft {
  input: BourseOptionInput;
  place: string;
  terms: Pick<
    BourseOptionRow,
    'kind' | 'base' | 'quote' | 'mT' | 'quoteMt' | 'premium' | 'resale' | 'strike'
  >;
}
export function payment(depot: string): BourseDepot {
  return depot === 'title' ? { kind: 'title' } : { kind: 'world', bodyId: depot };
}
export function writing(
  place: BoursePlaceRow,
  base: string,
  quote: string,
  values: PledgeTerms,
): OptionDraft | null {
  const days = BOURSE_TERM_DAYS.find((d) => d === values.days);
  if (!days || !values.depot || !tradable(place)) return null;
  const { strike, premium, mT, kind } = values;
  return {
    place: place.name,
    input: {
      action: 'write',
      kind,
      bodyId: place.bodyId,
      base,
      quote,
      mT,
      strike,
      premium,
      days,
      depot: payment(values.depot),
    },
    terms: { kind, base, quote, mT, strike, quoteMt: bourseQuoteMt(mT, strike), premium, resale: false },
  };
}
export function acting(entry: BourseOptionRow, name: string, request: OfferStep): OptionDraft {
  const { id: optionId, bodyId, revision } = entry;
  const ref = { optionId, bodyId, revision };
  const input: BourseOptionInput =
    'depot' in request
      ? { ...ref, action: request.action, depot: payment(request.depot) }
      : { ...ref, ...request };
  const terms = {
    ...entry,
    premium: request.action === 'resell' ? { ...entry.premium, mT: request.premiumMt } : entry.premium,
  };
  return { place: name, terms, input };
}
export function usableTitles(desk: BourseDesk, body: string, writing: boolean) {
  return desk.positions.filter(
    (p) => p.bodyId === body && !p.maturityAt && (writing ? available(p) : unpledged(p)) > 0,
  );
}
export function currentContract(
  draft: OptionDraft,
  desk: BourseDesk,
  now: number,
  receipt: BourseOptionReceipt,
) {
  const { input, terms } = draft;
  if (!receipt.ok || receipt.refusal || !receipt.expiresAt || !(Date.parse(receipt.expiresAt) > now))
    return false;
  const place = desk.places.find((p) => p.bodyId === input.bodyId);
  if (input.action !== 'exercise' && input.action !== 'cancel' && (!place || !tradable(place)))
    return false;
  if (place && place.name !== draft.place) return false;
  if (
    input.action !== 'write' &&
    input.action !== 'buy' &&
    !desk.options.some(
      (r) =>
        r.id === input.optionId &&
        r.bodyId === input.bodyId &&
        r.revision === input.revision &&
        !r.pending,
    )
  )
    return false;
  if (
    input.action !== 'write' &&
    (receipt.optionId !== input.optionId || receipt.revision !== input.revision)
  )
    return false;
  if (input.action === 'cancel') {
    if (terms.resale) return receipt.lock === null;
    const cover = desk.options.find((entry) => entry.id === input.optionId && entry.writer)?.cover;
    const released = receipt.lock;
    return (
      !!cover &&
      !!released &&
      released.resource === cover.resource &&
      released.principalMt === cover.lockedMt &&
      released.bondMt === cover.bondMt
    );
  }
  if (input.action === 'resell')
    return (
      receipt.receive?.resource === terms.premium.resource && receipt.receive.grossMt === input.premiumMt
    );
  const depot = input.depot,
    lock = receipt.lock;
  if (!lock) return false;
  const expect =
    input.action === 'buy'
      ? terms.premium
      : (terms.kind === 'call') === (input.action === 'write')
        ? { resource: terms.base, mT: terms.mT }
        : { resource: terms.quote, mT: terms.quoteMt };
  if (lock.resource !== expect.resource || lock.principalMt !== expect.mT) return false;
  if (input.action === 'exercise') {
    const receive =
      terms.kind === 'call'
        ? { resource: terms.base, mT: terms.mT }
        : { resource: terms.quote, mT: terms.quoteMt };
    if (receipt.receive?.resource !== receive.resource || receipt.receive.grossMt !== receive.mT)
      return false;
  }
  if (depot.kind === 'world') return desk.depots.some((d) => d.bodyId === depot.bodyId);
  return usableTitles(desk, input.bodyId, input.action === 'write').some(
    (p) => p.resource === lock.resource,
  );
}
