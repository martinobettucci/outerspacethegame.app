// @spec docs/BACKLOG.md#O6-86 | docs/BACKLOG.md#O6-87 | docs/BACKLOG.md#O6-85 | docs/BACKLOG.md#O6-98 | docs/DAT.md §14.74, §14.75, §14.87, §14.105 | CLAUDE_PROJECT.md
// Les règles des missions, en français simple, pour l'aide du tableau de bord. Les nombres viennent des outils.
// Une règle sans constante est écrite ici, une seule fois, avec sa source.
// `quote` : la phrase de CLAUDE_PROJECT.md qui fonde la règle. Un essai vérifie qu'elle y est toujours.
import { ADVICE, WINDOW_DAYS } from './media-gen.mjs';
import { CODEX_MODEL, period, PURSE } from './openai-purse.mjs';
import { LIMITS, memoryFits } from './ventilation.mjs';

export const CONSTANTS = { limits: LIMITS, purse: PURSE, model: CODEX_MODEL, media: { usd: ADVICE / 1e6, days: WINDOW_DAYS } };

const PROJECT = 'CLAUDE_PROJECT.md';
/** Règle du contrat : sa source est la phrase citée. */
const local = (text, quote, way) => ({ text, quote, source: PROJECT, way });
const from = (source, text, way) => ({ text, source, way });
const at = (time) => new Date(time).toLocaleString('fr-FR', { timeZone: PURSE.zone, dateStyle: 'long', timeStyle: 'short' });

export function rules({ limits: L, purse: P, model, media } = CONSTANTS) {
  return [
    { title: 'Qui fait quoi', rules: [
      local('Deux coordinateurs, un pour le jeu et un pour l’outillage, confient chacun le travail de leur domaine. Ils suivent, relisent, vérifient et intègrent.',
        'Le coordinateur du jeu et celui de l\'outillage délèguent chacun leur domaine.'),
      local('Tout travail part en mission, même le plus petit.', 'Même le plus petit correctif ou essai part en mission.'),
      local('Seuls les coordinateurs tiennent les documents et les registres, règlent les conflits et publient.', 'Eux seuls tiennent les documents et les registres, règlent les conflits et publient.'),
      local('Une tâche prête part aussitôt par la première voie adaptée et libre.', 'Une tâche prête part aussitôt par la première voie adaptée et libre.'),
      local('OpenCode se lance seulement par le lanceur confiné, scripts/opencode-sandbox, qui fixe la liste des modèles.', 'OpenCode uniquement par `scripts/opencode-sandbox'),
      from('docs/DAT.md §14.105', 'Les images et voix à l’unité sont payées par les coordinateurs, ou par une mission Claude dont l’ordre le dit.'),
      local('Une mission écrit seulement dans son propre dossier, sous .tmp/claude/.', 'Une mission déléguée écrit seulement dans son dossier exclusif sous `.tmp/claude/`'),
      local('Chaque session n’ajoute à Git que ses propres fichiers.', 'n\'indexe que ses propres fichiers'),
    ] },
    { title: 'L’ordre des modèles', rules: [
      local('On choisit le moins cher, puis le plus rapide.', 'Choisir au moindre coût, puis au plus vite.'),
      local('1. DeepSeek, gratuit : travail borné de logique, de défaut ou de lecture.', 'Tâche bornée : DeepSeek (logique, défaut, lecture), puis Gemini Flash Lite', 'deepseek'),
      local('2. Gemini Flash Lite, gratuit : travail ciblé, écran, petite fonction.', 'Gemini Flash Lite (travail ciblé, écran, petite fonction)', 'gemini'),
      local('3. Qwen, gratuit : lots de tâches très simples.', 'Qwen 3.6 prend des lots très simples.', 'qwen'),
      local(`4. Haiku : tâches simples, seulement quand le quota du jour de Gemini est fini ou après ${L.geminiFailures} échecs de Gemini sur la tâche.`,
        'Haiku seulement au quota du jour ou après deux échecs de Gemini sur cette tâche.', 'haiku'),
      local('Une tâche destinée à Haiku passe d’abord par Gemini, sous-agents compris. Gemini occupé : on la garde pour lui.', 'Gemini Flash passe toujours avant lui, sous-agents compris.'),
      local('5. Sonnet : le reste du travail borné, avec la raison écrite pour laquelle les gratuits ne conviennent pas.', 'Pour le reste borné, Sonnet.', 'sonnet'),
      local('6. Opus : le difficile, la conception, l’architecture et la 3D.', 'Confier le difficile, la conception, l\'architecture et la 3D à Opus.', 'opus'),
      local('Codex sur forfait : développement, images, bruitages et musique. Les images et voix prennent ce forfait d’abord.', 'Codex sur forfait peut aussi développer.', 'codex'),
      local(`Codex par OpenCode (${model}) : travail difficile et indépendant, au-delà de ${L.codexApi} % du forfait Codex, payé sur la bourse OpenAI.`,
        `Au-delà de ${L.codexApi} % du forfait Codex, ses agents partent par OpenCode sur le crédit OpenAI`, 'codexApi'),
      local('Forfait Codex fermé : les images et voix se paient à l’unité. Les bruitages et la musique attendent le forfait.', 'Les bruitages et la musique exigent encore le forfait.', 'media'),
    ] },
    { title: 'Quand changer de voie', rules: [
      local(`Sonnet et Haiku passent par le crédit API à partir de ${L.tight5h} % des cinq heures consommés, ou sous ${L.tightWeekLeft} % de semaine libre.`,
        `Au moins ${L.tight5h} % des cinq heures consommés ou moins de ${L.tightWeekLeft} % de semaine libre.`),
      local('Ils y passent aussi quand les places Claude sont prises ou DeepSeek est à sa limite.', 'Quatre places Claude prises ou limite gratuite de DeepSeek atteinte.'),
      local('DeepSeek refuse : sa place est libre tout de suite, le travail va au suivant. Il est en pause jusqu’à une réussite sur un autre travail.', 'Un refus DeepSeek libère immédiatement la place.'),
      local(`Forfait Codex au-delà de ${L.codexApi} % consommés, fermé ou illisible : ses agents passent par OpenCode.`, `Au-delà de ${L.codexApi} % du forfait Codex`),
      local(`Sous ${L.stopWeekLeft} % de semaine restante sur un forfait : aucun départ ni reprise sur lui.`, `aucun départ ni reprise sous ${L.stopWeekLeft} % de semaine restante.`),
      local(`Sous ${L.otherWeekLeft} % : on ne sollicite plus du tout ce forfait.`, `Sous ${L.otherWeekLeft} %, ne plus solliciter l'autre assistant`),
      local(`Claude au-delà de ${L.long5h} % des cinq heures : aucune longue mission Opus.`, `aucune longue mission Opus au-delà de ${L.long5h} % des cinq heures`),
      local(`Claude au-delà de ${L.stop5h} % des cinq heures : aucun départ sur ce forfait.`, `aucun départ sur ce forfait au-delà de ${L.stop5h} %.`),
      local('On n’attend jamais un renouvellement quand une autre voie est ouverte.', 'Ne jamais attendre un renouvellement pour utiliser une voie ouverte.'),
      local('Un relevé illisible ferme seulement sa voie.', 'Un relevé illisible ferme sa seule voie.'),
      local('On compare la semaine consommée au temps passé, et on accélère en cas de retard.', 'Comparer chaque semaine consommée au temps écoulé et accélérer si en retard.'),
    ] },
    { title: 'Les places', rules: [
      local(`Au plus ${L.agents.claude} missions Claude, ${L.agents.codex} Codex et ${L.agents.opencode} OpenCode, toutes sessions réunies.`, 'Quatre Claude, quatre Codex, quatre OpenCode, toutes sessions réunies.'),
      local(`Par modèle gratuit : DeepSeek ${L.deepseek}, Gemini ${L.gemini}, Qwen ${L.qwen}.`, 'une place au plus par modèle gratuit'),
      from('docs/DAT.md §14.75', 'Codex par OpenCode prend une place OpenCode. Plusieurs missions peuvent l’employer ensemble.'),
      local('Une livraison garde sa place jusqu’à son intégration : on la relit, on l’essaie et on la publie d’abord.', 'la relire, la tester et la publier avant de reprendre sa place'),
      local('Toutes les places utilisables doivent être remplies avec un travail utile.', 'Remplir toutes les places utilisables'),
      local('La mémoire libre peut retenir un départ. La charge du processeur, jamais.', 'Vérifier la mémoire nécessaire, jamais la charge du processeur.'),
    ] },
    { title: 'L’argent', rules: [
      local(`Bourse OpenAI, pour les images, les voix et les agents Codex ensemble : ${P.firstLimit} $ du ${at(P.since)} au ${at(period(P.since).to)} (heure de Paris).`,
        `Crédit OpenAI, images, voix et agents Codex ensemble : ${P.firstLimit} $ du`),
      local(`Ensuite ${P.limit} $ du ${P.day} de chaque mois au ${P.day} suivant, à minuit à Paris.`, `puis ${P.limit} $ du ${P.day} de chaque mois au suivant, réservations comprises.`),
      from('docs/DAT.md §14.75', `Aucun agent Codex ne part s’il reste moins de ${P.agentMinimum} $ dans la bourse. Un compte illisible la ferme.`),
      from('docs/DAT.md §14.75', 'Le compte d’un agent Codex n’est connu qu’après sa dépense.'),
      local(`Images et voix : ${media.usd} $ conseillés sur ${media.days} jours glissants, réservations comprises. Au-delà, l’outil le dit et l’appel part : seule la bourse OpenAI arrête.`, `${media.usd} $ par semaine sont un repère conseillé, pas une limite`),
      local(`Claude par l’API (Sonnet et Haiku) : ${L.budgetMonth} $ du ${L.budgetDay} de chaque mois au suivant à minuit à Paris, et ${L.budgetWeek} $ au plus sur sept jours glissants.`, `Sonnet et Haiku par l'API ensemble : ${L.budgetMonth} $ du ${L.budgetDay} de chaque mois au suivant et ${L.budgetWeek} $ sur sept jours glissants.`),
      from('docs/DAT.md §14.75', `Sur le mois, Sonnet ne part plus par l’API dès ${L.budgetHaikuOnly} $ et Haiku dès ${L.budgetStop} $. La limite de sept jours bloque les deux dès qu’elle est atteinte. Par précaution, le relevé couvre huit dates entières.`),
      local('Aucun dépassement. On n’estime jamais un solde qui manque.', 'Ne jamais estimer un solde manquant.'),
    ] },
    { title: 'Avant, pendant, après', rules: [
      from('docs/DAT.md §14.87', 'Prête : la mission est inscrite mais pas encore lancée et ne prend aucune place.'),
      from('docs/DAT.md §14.87', 'Livré, à intégrer : la mission a réussi et garde sa place jusqu’à son intégration.'),
      from('docs/DAT.md §14.87', 'Arrêté : un échec, une limite ou une coupure a libéré la place.'),
      local('Avant : la mission est inscrite au registre et publiée, puis lancée.', 'Le registre d’abord, le lancement ensuite.'),
      local('Au lancement et à l’intégration : on écrit le relevé et la charge dans la conversation.', 'À chaque lancement et intégration, écrire dans la conversation le relevé'),
      local('Le tableau de bord s’ouvre avec chaque agent confié.', 'Il s\'ouvre avec chaque agent délégué'),
      local('Pendant : on n’arrête jamais une mission lancée, ni à la main ni par une durée limite.', 'Ne jamais arrêter une mission lancée, à la main ou par une durée maximale.'),
      local('Après une coupure : on vérifie qu’elle ne tourne plus, puis on reprend dans son dossier, sans doublon.', 'Reprendre son travail dans son dossier, sans doublon.'),
      local('Une mission Claude coupée par la limite du forfait reprend seule.', 'Une mission `claude -p` coupée par la limite du forfait reprend seule'),
      local('Après un plantage : on relit d’abord toute la conversation.', 'Après un plantage, relire d\'abord toute la conversation.'),
      local('Après : on relit et on essaie la livraison avant de la publier.', 'Dès qu\'une livraison arrive, la relire, la tester et la publier'),
      local('La mission intégrée quitte le registre et laisse une ligne au bilan : modèle, voie, durée, coût et issue.', 'Une mission terminée et intégrée en est retirée et laisse une ligne dans son « Bilan »'),
    ] },
    { title: 'Ce qui est interdit', rules: [
      local('Aucune mission ne lit une clé.', 'Aucune mission ne lit une clé.'),
      local('Aucun secret, fichier d’environnement, message du responsable ou référence privée n’est transmis à une mission OpenCode.', 'Aucun secret, fichier d\'environnement, message du responsable ou référence privée transmis.'),
      local('Une mission OpenCode n’a accès à aucune base ni à aucun serveur.', 'Aucun accès à une base ou à un serveur.'),
      local('Les réglages NVIDIA et OpenRouter ne servent pas pour ce projet.', 'Garder les réglages NVIDIA et OpenRouter hors du projet, ne pas les utiliser ici.'),
      from('AGENTS.md', 'On ne lance jamais le jeu avec un profil de préproduction ou de production.'),
      local('Une seule campagne d’essais lourde à la fois.', 'Une seule campagne lourde à la fois.'),
    ] },
  ];
}

/** Chaque voie est-elle ouverte maintenant ? `plans` : le relevé, avec `codexWay`. */
export function openNow({ plans, running, machine, complete }, L = LIMITS) {
  const names = ['deepseek', 'gemini', 'qwen', 'haiku', 'sonnet', 'opus', 'codex', 'codexApi', 'media'];
  const say = (reason) => (reason ? { open: false, text: `Fermée maintenant : ${reason}` } : { open: true, text: 'Ouverte maintenant' });
  if (!plans) return Object.fromEntries(names.map((name) => [name, { open: null, text: 'Relevé en cours' }]));
  const blocked = !complete ? 'registre illisible' : !running ? 'agents en cours illisibles' : !memoryFits(machine) ? 'mémoire saturée' : null;
  if (blocked) return Object.fromEntries(names.map((name) => [name, say(blocked)]));
  const { ways, codex, purse, media, codexWay } = plans;
  const free = (tool) => L.agents[tool] - running[tool] - (running.delivered?.[tool] ?? 0) > 0;
  const full = free('opencode') ? null : 'les places d’OpenCode sont prises';
  const one = (name) => full ?? (running[name] >= L[name] ? 'sa place est prise' : null);
  const plan = free('claude') && ['ouvert', 'serre'].includes(ways.claude);
  const claude = (...states) => plan || (!full && states.includes(ways.api)) ? null
    : `${free('claude') ? 'forfait Claude fermé ou illisible' : 'places Claude prises'} ; ${full ?? plans.apiReason ?? 'crédit API fermé ou illisible'}`;
  const codexReason = !['ouvert', 'renouvele'].includes(ways.codex) ? 'forfait Codex fermé ou non relevé'
    : !free('codex') ? 'les places Codex sont prises' : null;
  const reasons = {
    deepseek: ways.deepseek === 'pause' ? 'en pause, limite atteinte' : one('deepseek'),
    gemini: ways.gemini === 'pause' ? 'quota du jour épuisé' : one('gemini'),
    qwen: one('qwen'),
    haiku: claude('ouvert', 'serre'),
    sonnet: claude('ouvert'),
    opus: plan ? null : 'forfait Claude fermé, non relevé ou sans place',
    codex: codexReason ?? (ways.codex === 'ouvert' && codex.used > L.codexApi ? `au-delà de ${L.codexApi} %, le développement passe par OpenCode` : null),
    codexApi: codexWay?.reason ?? (codexWay ? null : 'non relevée'),
    media: ways.codex !== 'ferme' ? 'le forfait Codex d’abord'
      : !purse || purse.closed || purse.left <= 0 ? 'bourse OpenAI fermée ou épuisée'
      : !media ? 'registre des images et voix non relevé' : null,
  };
  return Object.fromEntries(names.map((name) => [name, say(reasons[name])]));
}

/** Ce que la page reçoit : les règles, avec l'état des voies, sans les citations. */
export function help(reading, constants = CONSTANTS) {
  const open = openNow(reading, constants.limits);
  return rules(constants).map(({ title, rules: list }) => ({
    title, rules: [
      ...list.map(({ text, source, way }) => ({ text, source, ...(way && { state: open[way] }) })),
      ...(title === 'L’argent' && reading.plans?.apiReason ? [{ source: 'docs/DAT.md §14.75', text: `Claude API : ${reading.plans.apiReason}.` }] : []),
    ],
  }));
}
