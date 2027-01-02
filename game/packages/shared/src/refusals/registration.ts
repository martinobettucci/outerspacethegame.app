/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-26 | docs/DESIGN_GUIDE.md §2.2 */
import { pair } from './facts.js';

/** Refusals of a new account. None of them says anything about another player. */
export const registration = {
  localCareer: pair('Invalid local career.', 'Carrière locale non valide.'),
  emailInvalid: pair('Enter a valid e-mail address.', 'Saisissez une adresse e-mail valide.'),
  passwordShort: (minimum: number) =>
    pair(
      `Use at least ${minimum} characters for your password.`,
      `Votre mot de passe doit compter au moins ${minimum} caractères.`,
    ),
  nameShort: (minimum: number) =>
    pair(
      `Use at least ${minimum} characters for your Sovereign name.`,
      `Votre nom de Souverain doit compter au moins ${minimum} caractères.`,
    ),
  emailTaken: pair(
    'This e-mail already has a Sovereign. Log in or use another address.',
    'Cette adresse a déjà un Souverain. Connectez-vous ou utilisez une autre adresse.',
  ),
  saturated: pair(
    'No free region can hold a founding world right now. Nothing was created. Try again later.',
    'Aucune région libre ne peut accueillir un monde fondateur pour le moment. Rien n’a été créé. Réessayez plus tard.',
  ),
};
