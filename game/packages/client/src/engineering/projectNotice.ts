/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2/§3 | docs/DESIGN_SYSTEM_APP.md §14.122 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 | docs/MANUAL_PLAN.md §10.32 */
import { refusals } from '@atg/shared';
import { noticeBook, type Told } from '../i18n/notices';
import { problemText } from '../i18n/problems';
import { localeFor } from '../i18n/catalogue';
import { routeValue } from '../i18n/issuedNames';

const tonnes = (lang: 'en' | 'fr', tons: number) => tons.toLocaleString(localeFor(lang), { maximumFractionDigits: 6 });

/** Why a civic project, a habitat or a delivery cannot start, and the refusal of an order. */
const book = noticeBook(
  {
    refused: (error: unknown) => problemText(error, 'en', true),
    gradeChanged: 'The grade changed. Review the planet again.',
    permanent: 'Permanent improvement recorded',
    artificial: 'Artificial habitat',
    highest: 'Highest natural grade reached',
    cycling: 'Cycle in progress',
    unknown: 'Research this technology first',
    civic: 'A Civic government is required',
    idle: 'Waiting for an active terraformer',
    moved: 'This world has moved. Reopen navigation from its new position.',
    position: (min: number, max: number) => `Select a position ${min}–${max} pc away, inside the galaxy.`,
    place: (min: number) => `Choose a place inside the galaxy, at least ${min} pc from this world.`,
    unseen: refusals.notices.surveyPlaceFirst.en,
    crowded: (pc: number) => `Another known body is too close. Leave ${routeValue(pc, 'en')} pc of clearance.`,
    yard: 'The original hull or its yard is unavailable.',
    council: 'An Industrialist council must authorize departure.',
    passengers: 'The population has changed. Review the passenger list again.',
    unnamed: 'Name the new world to continue.',
    fuel: (tons: number) => `Short by ${tonnes('en', tons)} T of fuel cells. Deliver them before leaving.`,
    billChanged: 'The bill changed. Close and reopen for a fresh quote.',
    noImprovement: 'No environmental improvement is possible on this world.',
    unauthorized: 'The current government cannot authorize this project.',
    wholeUnits: 'Use whole units within your stores and the remaining bill.',
    noYard: 'Waiting for an active yard.',
    noCouncil: 'An Industrialist council must authorize the yard.',
    colonizers: 'Only colonizers stored here count. Make more at the spaceport.',
    berthed: 'The hull will stay here until you commission it.',
    empty: 'A contribution needs at least one tonne or a stored colonizer.',
  },
  {
    refused: (error) => problemText(error, 'fr', true),
    gradeChanged: 'La classe a changé. Vérifiez à nouveau la planète.',
    permanent: 'Amélioration permanente enregistrée',
    artificial: 'Habitat artificiel',
    highest: 'Classe naturelle maximale atteinte',
    cycling: 'Cycle en cours',
    unknown: 'Recherchez d’abord cette technologie',
    civic: 'Un gouvernement Civique est requis',
    idle: 'En attente d’un terraformeur actif',
    moved: 'Ce monde s’est déplacé. Rouvrez la navigation depuis sa nouvelle position.',
    position: (min, max) =>
      `Choisissez une position entre ${String(min).replace('.', ',')} et ${String(max).replace('.', ',')} pc, dans la galaxie.`,
    place: (min) => `Choisissez un endroit dans la galaxie, à ${String(min).replace('.', ',')} pc au moins de ce monde.`,
    unseen: refusals.notices.surveyPlaceFirst.fr,
    crowded: (pc) => `Un autre corps connu est trop proche. Laissez ${routeValue(pc, 'fr')} pc de marge.`,
    yard: 'La coque d’origine ou son chantier est indisponible.',
    council: 'Un conseil Industrialiste doit autoriser le départ.',
    passengers: 'La population a changé. Vérifiez à nouveau la liste des passagers.',
    unnamed: 'Nommez le nouveau monde pour continuer.',
    fuel: (tons) => `Il manque ${tonnes('fr', tons)} T de piles à combustible. Livrez-les avant de partir.`,
    billChanged: 'La facture a changé. Fermez puis rouvrez pour obtenir un nouveau devis.',
    noImprovement: 'Aucune amélioration environnementale n’est possible sur ce monde.',
    unauthorized: 'Le gouvernement actuel ne peut pas autoriser ce projet.',
    wholeUnits: 'Indiquez des unités entières, dans la limite de vos stocks et du reste à payer.',
    noYard: 'En attente d’un chantier actif.',
    noCouncil: 'Un conseil Industrialiste doit autoriser le chantier.',
    colonizers: 'Seuls les colonisateurs stockés ici comptent. Produisez-en d’autres au spatioport.',
    berthed: 'La coque restera ici jusqu’à sa mise en service.',
    empty: 'Une contribution demande au moins une tonne ou un colonisateur en stock.',
  },
);
export type ProjectNotice = Told<typeof book.en>;
export const tellProject = book.tell;
export const readProject = book.read;
