/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/DESIGN_SYSTEM_APP.md §14.120 | docs/MANUAL_PLAN.md §10.101 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 | docs/MANUAL_PLAN.md §10.32 */
import { noticeBook, type Told } from '../i18n/notices';
import { problemText } from '../i18n/problems';
import { routeValue } from '../i18n/issuedNames';
import { characterTitle } from '@atg/shared';
import { genderOf } from '../i18n/characterWords';
import { term } from '../i18n/catalogue';

/** Answers of the roster, and the reasons that keep a relief from starting. */
const book = noticeBook(
  {
    offline: 'No roster signal. Reconnect to check who is available.',
    refused: (error: unknown) => problemText(error, 'en', true),
    aboard: (role: string, _gender: string | undefined, tag: string, ship: string) => `${term('en', role)} #${tag} is aboard ${ship}.`,
    fuelLine: 'Disconnect the fuel line first.',
    refit: 'Wait for the refit to finish.',
    carrierMoving: 'Wait for the carrier to stop and resume service.',
    carrierBusy: 'Carrier busy. Finish the current operation before assigning crew.',
    inFlight: 'Wait for arrival to send relief.',
    settling: 'The settlement team is already at work.',
    working: 'End the current operation before sending relief.',
    tooFar: (radiusPc: number) =>
      `Dock or bring a crewed ship within ${routeValue(radiusPc, 'en')} pc. Both must be stationary and independent.`,
  },
  {
    offline: 'Aucun signal du registre. Reconnectez-vous pour voir qui est disponible.',
    refused: (error) => problemText(error, 'fr', true),
    aboard: (role, gender, tag, ship) => `${characterTitle('fr', genderOf(gender), role)} nº ${tag} à bord de ${ship}.`,
    fuelLine: 'Débranchez d’abord la conduite de carburant.',
    refit: 'Attendez la fin des travaux à bord.',
    carrierMoving: 'Attendez que le porteur s’arrête et reprenne le service.',
    carrierBusy: 'Porteur occupé. Terminez l’opération en cours avant d’affecter un équipier.',
    inFlight: 'Attendez l’arrivée pour envoyer la relève.',
    settling: 'L’équipe de colonisation est déjà au travail.',
    working: 'Terminez l’opération en cours avant d’envoyer la relève.',
    tooFar: (radiusPc) =>
      `Accostez ou amenez un vaisseau avec équipage à moins de ${routeValue(radiusPc, 'fr')} pc. Les deux doivent être immobiles et indépendants.`,
  },
);
export type CrewNotice = Told<typeof book.en>;
export const tellCrew = book.tell;
export const readCrew = book.read;
