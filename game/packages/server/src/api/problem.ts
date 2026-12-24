/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import type { FastifyReply } from 'fastify';
import type { CommandError } from '../services/planets.js';
import { pair, type Description } from '../messages/facts.js';

export const validation = {
  identity: pair('Log in to continue.', 'Connectez-vous pour continuer.'),
  registry: pair('Check the local docket.', 'Vérifiez le dossier local.'),
  exchange: pair(
    'Check the selected port and exchange terms.',
    'Vérifiez le port choisi et les conditions de l’échange.',
  ),
  course: pair(
    'Review the route, quantities and conditions.',
    'Vérifiez le trajet, les quantités et les conditions.',
  ),
  programme: pair('Check the current order.', 'Vérifiez l’ordre en cours.'),
  combat: pair(
    'Choose a current asset and a valid order.',
    'Sélectionnez un moyen disponible et un ordre valide.',
  ),
  diplomacy: pair(
    'Check the recipient, amount and character limits.',
    'Vérifiez le destinataire, la quantité et les limites de caractères.',
  ),
  bourse: pair('Check the exchange terms.', 'Vérifiez les conditions de la Bourse.'),
};

// This is deliberately about a public command code, never about an arbitrary exception.
const fallback: Record<CommandError['code'], string> = {
  not_found: 'Cet élément est introuvable. Actualisez la vue.',
  forbidden: 'Vous n’avez pas les droits nécessaires pour cet ordre.',
  not_available: 'Cette opération est indisponible. Vérifiez la situation actuelle.',
  not_unlocked: 'Débloquez d’abord la carte nécessaire sur ce monde.',
  already_unlocked: 'Cette carte est déjà débloquée.',
  prereq_missing: 'Vérifiez les prérequis dans l’arbre technologique.',
  mask_denied: 'La politique du gouvernement actuel ne permet pas cet ordre.',
  tile_invalid: 'Choisissez une case constructible.',
  tile_taken: 'Cette case est déjà occupée.',
  max_instances: 'Limite de constructions de ce type atteinte.',
  insufficient_resources: 'Ressources insuffisantes. Vérifiez les réserves disponibles.',
  unbuildable: 'Impossible de bâtir à cet emplacement.',
  recipe_invalid: 'Sélectionnez une recette valide.',
  deposit_taken: 'Ce gisement est déjà exploité.',
  workforce_invalid: 'Vérifiez l’effectif disponible.',
  max_level: 'Le niveau maximal est déjà atteint.',
};

/** Send just the selected text. Do not retain a viewer preference on the server. */
export function localizedMessage(reply: FastifyReply, text: Description) {
  const language = reply.request.headers['x-atg-language'] === 'fr' ? 'fr' : 'en';
  const vary = reply.getHeader('vary');
  const current =
    vary === undefined
      ? []
      : String(vary)
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean);
  if (!current.some((name) => name === '*' || name.toLowerCase() === 'x-atg-language')) {
    reply.header('Vary', [...current, 'X-ATG-Language'].join(', '));
  }
  reply.header('Content-Language', language);
  return text[language];
}

export function commandProblem(reply: FastifyReply, error: CommandError) {
  return {
    error: error.code,
    message: localizedMessage(reply, { en: error.message, fr: error.french ?? fallback[error.code] }),
  };
}
