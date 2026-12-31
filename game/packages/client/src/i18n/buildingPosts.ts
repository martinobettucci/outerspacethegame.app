/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/DESIGN_SYSTEM_APP.md §14.159 | docs/MANUAL_PLAN.md §10.136 */
import {
  BUILDING_POSTS, GENERIC_MINE, SeededStream, localeFor, percentSign, specialityHails, term,
  type BuildingEffect, type BuildingKey, type Language, type PostAddress,
} from '@atg/shared';

const effects = {
  en: {
    batches: 'Batches per day', care: 'Illness removed', storage: 'Space added by this depot',
    retrieval: 'Speed of bringing ships and units out', articles: 'Equipment production speed',
    repairs: 'Hull repair speed', hulls: 'Shipbuilding speed', arms: 'Weapons production speed',
    units: 'Unit production speed', sight: 'Extra range from the telescope', support: 'Support radius',
    probes: 'Materials per probe', studies: 'Cost of studies', limits: 'Daily trade limits',
    fee: 'House fee earned', births: 'Human and Vess birth rate', hails: 'Extra hails per day',
    gates: 'Gate construction speed', habitats: 'World assembly speed', cycles: 'Climate work speed',
  },
  fr: {
    batches: 'Lots par jour', care: 'Maladie soignée', storage: 'Place ajoutée par ce dépôt',
    retrieval: 'Vitesse de sortie des vaisseaux et des unités', articles: 'Vitesse de fabrication des équipements',
    repairs: 'Vitesse de réparation des coques', hulls: 'Vitesse de construction des vaisseaux',
    arms: 'Vitesse de fabrication des armes', units: 'Vitesse de fabrication des unités',
    sight: 'Portée ajoutée par le télescope', support: 'Rayon de soutien',
    probes: 'Matières par sonde', studies: 'Coût des études', limits: 'Plafonds quotidiens des échanges',
    fee: 'Commission de la maison', births: 'Natalité des Humains et des Vess', hails: 'Appels supplémentaires par jour',
    gates: 'Vitesse de construction des portes', habitats: 'Vitesse d’assemblage du monde', cycles: 'Vitesse de transformation du climat',
  },
} satisfies Record<Language, Record<BuildingEffect, string>>;

export const postWords = {
  en: {
    room: 'Total storage', reach: 'Total range', next: 'Next order', hours: ' game hours', days: ' game days',
    unnamed: 'Unnamed world', bill: 'Share of the full bill', title: 'Who runs this building', empty: 'Open post', held: 'In charge', choose: 'Compare candidates',
    none: 'No one in your hand fits this post. Leaving it open costs nothing.',
    noPost: 'No post here. The headquarters lets you found a faction. It has no rate to improve.',
    inactive: 'The building must be in working order.', waiting: 'The post resumes when work starts again.',
    asleep: 'Waiting for water and fuel cells.', hungry: 'Waiting for water, food or breathable air.',
    trace: 'Trace mining keeps its fixed yield.', dry: 'The deposit has run dry.',
    quiet: 'The line is stopped. The gain applies when it runs.', noDraw: 'No benefit from this draw.',
    best: 'Only the strongest effect counts.', unchanged: 'This will not improve the current figure.',
    rival: 'A stronger effect already applies.', now: 'At the current setting', review: 'Review',
    work: 'Effect at this post', duty: 'Permanent assignment', confirm: 'Assign for good',
    appoint: (name: string, site: string) => 'Put ' + name + ' in charge of ' + site,
    fate: (name: string) => name + ' will never return to your hand. If the building is destroyed or demolished, or the colony ends, you lose ' + name + '. On conquest, sale or gift, the new owner takes over the post.',
    lose: (name: string) => 'You will lose ' + name + ' for good as soon as demolition starts.',
    serves: 'Serves at', plot: (n: number) => 'Plot ' + n, unavailable: 'Refresh your hand', loading: 'Reading your hand…',
    changed: 'The post has changed. Close this review and check the building.',
  },
  fr: {
    room: 'Capacité totale', reach: 'Portée totale', next: 'Prochain ordre', hours: ' heures de jeu', days: ' jours de jeu',
    unnamed: 'Monde sans nom', bill: 'Part du prix à payer', title: 'Direction du bâtiment', empty: 'Poste libre', held: 'En poste', choose: 'Comparer les candidatures',
    none: 'Personne dans votre main ne peut occuper ce poste. Le laisser libre ne coûte rien.',
    noPost: 'Aucun poste ici. Le siège permet de fonder une faction. Il n’a pas de rendement à améliorer.',
    inactive: 'Le bâtiment doit être en état de marche.', waiting: 'Le poste reprend à la remise en service.',
    asleep: 'En attente d’eau et de piles à combustible.', hungry: 'Il manque de l’eau, de la nourriture ou de l’air respirable.',
    trace: 'L’extraction de traces garde son débit fixe.', dry: 'Le gisement est épuisé.',
    quiet: 'La ligne est à l’arrêt. Le gain s’applique à la reprise.', noDraw: 'Ce tirage ne donne aucun gain.',
    best: 'Seul le meilleur effet compte.', unchanged: 'Le résultat actuel ne changera pas.',
    rival: 'Un effet plus fort s’applique déjà.', now: 'Au réglage actuel', review: 'Vérifier',
    work: 'Effet à ce poste', duty: 'Affectation définitive', confirm: 'Affecter définitivement',
    appoint: (name: string, site: string) => 'Confier le bâtiment « ' + site + ' » à ' + name,
    fate: (name: string) => name + ' ne reviendra jamais dans votre main. Si le bâtiment est détruit ou démoli, ou si la colonie disparaît, vous perdez ' + name + '. En cas de conquête, de vente ou de don, le poste suit le monde.',
    lose: (name: string) => 'Dès le début de la démolition, vous perdez définitivement ' + name + '.',
    serves: 'En poste', plot: (n: number) => 'Case ' + n, unavailable: 'Actualiser la main', loading: 'Lecture de la main…',
    changed: 'Le poste a changé. Fermez cette fenêtre et vérifiez le bâtiment.',
  },
};

/** A short proper name for every identity, including people drawn before
 * appointments existed. The same spelling follows them across languages. */
const given = [
  'Ari', 'Neri', 'Remi', 'Lio', 'Paz', 'Sen', 'Rin', 'Lou', 'Tao', 'Sami', 'Jun', 'Kim', 'Sol', 'Noa', 'Alix', 'Yan',
  'Kei', 'Sao', 'Nil', 'Ira', 'Joss', 'Eden', 'Mael', 'Loan', 'Mika', 'Rio', 'Zia', 'Ayo', 'Yuki', 'Eli', 'Sasha', 'Andrea',
];
const root = [
  'Ak', 'Bal', 'Cor', 'Dar', 'Ell', 'Fal', 'Gal', 'Har', 'Il', 'Jun', 'Kar', 'Lin', 'Mer', 'Nol', 'Or', 'Val',
  'Per', 'Ren', 'Sen', 'Tal', 'Vel', 'Zan', 'Sar', 'Kam', 'Nor', 'Tem', 'Lan', 'Fen', 'Dem', 'Ron', 'Ev', 'Os',
];
const middle = ['', 'av', 'ok', 'er', 'ir', 'al', 'im', 'ol', 'an', 'is', 'es', 'am', 'el', 'et', 'um', 'or'];
const end = ['an', 'en', 'in', 'on', 'us', 'ir', 'or', 'el', 'is', 'al', 'os', 'as', 'ai', 'io', 'et', 'um'];
export function characterName(id: string): string {
  const stream = new SeededStream(id, 'character-name');
  const pick = (list: string[]) => list[stream.int(0, list.length - 1)]!;
  return pick(given) + ' ' + pick(root) + pick(middle) + pick(end);
}

export const addressOf = (lang: Language, post: PostAddress) =>
  [term(lang, post.genericMine ? GENERIC_MINE.recipe : post.key), post.name || postWords[lang].unnamed, post.tileIndex === null ? null : postWords[lang].plot(post.tileIndex + 1)]
    .filter(Boolean).join(' · ');

export const postRoles = (lang: Language, key: BuildingKey) =>
  BUILDING_POSTS[key]?.roles.map((role) => term(lang, role)).join(lang === 'fr' ? ' ou ' : ' or ') ?? '';

export function postPercent(lang: Language, share: number) {
  return (share * 100).toLocaleString(localeFor(lang), { maximumFractionDigits: 2 }) + percentSign(lang);
}

/** The unnumbered form also serves the building guide. */
export function postEffect(lang: Language, effect: BuildingEffect, share?: number) {
  const name = effects[lang][effect];
  if (share === undefined) return name;
  if (!share) return postWords[lang].noDraw;
  const figure = effect === 'hails' ? '+' + specialityHails(share)
    : (effect === 'studies' || effect === 'probes' ? '−' : '+') + postPercent(lang, share);
  return name + ' ' + figure;
}
