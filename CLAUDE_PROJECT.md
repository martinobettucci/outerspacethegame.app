# CLAUDE_PROJECT.md

Compagnon local de `CLAUDE.md`. `CLAUDE.md` est la copie du socle P2Enjoy et ne
reçoit rien de propre au jeu ; tout ce qui est propre à ce dépôt est ici. Ce
fichier s'applique à tout agent, Claude Code comme Codex. En cas de conflit,
l'ordre de `CLAUDE.md` §26 s'applique : une règle locale documentée précise ou
restreint la méthode, sans jamais réduire la sécurité ni les preuves.

## Le projet

- **Nature du dépôt.** ATG / Across The Galaxies ("Outerspace, The gamE") :
  les documents de conception du jeu et l'application dans `game/` (monorepo
  pnpm : `shared`, `server`, `client`, `e2e`). Licence propriétaire, tous droits
  réservés : fichier `LICENSE`.
- **État à lire d'abord.** `docs/DESIGN_STATE.md`, la décision en vigueur par
  sujet ; `docs/OWNER_DIRECTIVES.md`, les demandes du responsable par date ;
  `docs/MISSIONS.md`, les missions en cours.
- **Documents de conception (dans `docs/`, ordre de préséance) :** entre deux
  décisions datées, la plus récente l'emporte. Seuls `CLAUDE.md`,
  `CLAUDE_PROJECT.md`, `AGENTS.md`, `README.md`, `CHANGELOG.md` et `LICENSE`
  restent à la racine.
  1. `docs/GAME_BOOK.md` — canon des règles (toute contradiction se résout ici d'abord) ;
  2. `docs/GAME_BIBLE.md` — lore et univers ;
  3. `docs/DESIGN_GUIDE.md` — spécification mécanique chiffrée (valeurs `[TUNE]`) ;
  4. `docs/BALANCE_LOG.md` — journal de la boucle d'équilibrage par simulation.
- **Langues.** Documents de conception et docs techniques : anglais (continuité
  de l'existant). Messages de commit : français (§13). `CLAUDE.md`,
  `CLAUDE_PROJECT.md` et les documents de méthode : français.
- **Thème.** Exception documentée au §4 « thème clair » : thème sombre et space
  opera en 3D réaliste. Les textures ont couleur, normales et relief sur une
  vraie géométrie, la caméra est semi-isométrique et l'image de tube cathodique
  des années 90 est une option. Référence : `docs/DESIGN_SYSTEM_APP.md`. La
  charte P2Enjoy reste la base chromatique, assombrie.
- **Monétisation.** Fiat uniquement (Stripe), jamais de clé dans le dépôt ;
  variable d'environnement documentée dans le DAT au moment de l'intégration.
- **Prototypage visuel.** Les prototypes d'interface sont générés via l'API
  OpenAI Images (`OPEN_AI_KEY`, variable d'environnement du cloud worker,
  jamais commitée) et archivés dans `docs/design/prototypes/`.

## Méthode : adaptations locales

- **Origine.** Méthode importée de `P2Enjoy/software-factory-base`, commit
  `886ba5a`. Copies exactes : `CLAUDE.md`, `docs/DESIGN_SYSTEM.md`. Copies
  adaptées : `AGENTS.md`, `docs/AUTOMATION.md`, `docs/CloudWorker.md`,
  `docs/.routine`, les hooks et leurs tests. Lors d'une mise à jour depuis le
  socle, reporter ces adaptations.
- **Branche de travail.** Exception au §13, sur instruction du responsable : le
  travail se fait sur la branche de session `claude/game-build-progress-i77mxo`,
  jamais sur `main`. Ne pas créer d'autres branches. Changer de branche de
  session impose de remplacer ce nom partout où il figure :
  `git grep -l claude/game-build-progress-i77mxo -- CLAUDE_PROJECT.md AGENTS.md docs/AUTOMATION.md docs/CloudWorker.md docs/.routine scripts`.
- **Traçabilité (précise le §5).** `docs/BACKLOG.md` et `docs/MASTER_PLAN.md`,
  index d'exécution, portent tous deux des unités. L'en-tête cite l'unité sous
  la forme `docs/BACKLOG.md#ancre` ou `docs/BACKLOG.md §Unité` (idem
  `docs/MASTER_PLAN.md`), puis les chapitres pertinents : `docs/GAME_BOOK.md`,
  `docs/GAME_BIBLE.md`, `docs/DESIGN_GUIDE.md`, `docs/DAT.md`, `docs/SCHEMA.md`,
  `docs/DESIGN_SYSTEM_APP.md`, `docs/MANUAL_PLAN.md`. Un fichier de test porte
  `@verifies` ; `@spec` y est facultatif. Une fonctionnalité visible cite aussi
  le chapitre concerné du Codex du jeu (`docs/MANUAL_PLAN.md`).
- **Design system.** `docs/DESIGN_SYSTEM_APP.md` décrit l'interface du jeu et
  prime sur `docs/DESIGN_SYSTEM.md` pour ses écrans.
- **Sous-agents.** Délégation bornée selon `CLAUDE.md` §1 et
  `docs/AUTOMATION.md` §6. Les campagnes simulées d'équilibrage
  (`docs/BALANCE_LOG.md`) peuvent aussi leur être confiées.
- **Registre d'incohérences.** Une entrée est ouverte tant que son `Status`
  n'est pas `resolved` ; il n'y a pas de section « Ouverts ».
- **« Codex » a deux sens.** Codex, l'agent d'OpenAI, lit `AGENTS.md`. Le
  « Player Codex » est le manuel du joueur embarqué dans le jeu.

## Deux agents, deux forfaits (exigence du responsable)

S'applique à l'agent principal, que ce soit Claude Code ou Codex.

- **Lancement de Codex CLI** : Astra 6.3, mode persistance.
  `codex exec -m gpt-6.3-astra --effort persistent -s workspace-write -C <racine> "<mission>" < /dev/null`.
  La persistance est un niveau d'effort de Codex, au-dessus de `high`. Si elle
  est refusée, lancer avec `--effort high`, jamais en dessous.
- **Codex par l'API, audiovisuel seulement (exigence du responsable, 26 décembre
  2026).** Tant que le forfait Codex est fermé, les images et les voix partent
  par le crédit API d'OpenAI, avec `scripts/media-gen.mjs` : 20 $ au plus sur sept
  jours glissants (BACKLOG O6.75, O6.77). Bruitages et musique n'y existent pas et attendent le forfait.
  Ni code, ni relecture par cette voie. La clé reste hors du dépôt et aucune
  mission ne la lit.
- **Lancement de Claude** : Opus 5.6, effort `high`, mode ultracode.
  `claude -p --model claude-opus-5-6 --effort high --permission-mode auto --settings '{"ultracode":true}' "<mission>" < /dev/null`.
  En session de fond, remplacer `-p` par `--bg` et ajouter
  `"worktree":{"bgIsolation":"none"}` aux réglages.
- **Forfait d'abord, crédit API ensuite (exigence du responsable, 25 décembre
  2026).** Une mission va d'abord à un sous-agent du forfait Claude : Opus pour
  la conception, la 3D, l'architecture et le difficile, Sonnet
  (`--model claude-sonnet-5-6`) pour les tâches bornées que les modèles gratuits
  ne peuvent pas prendre, Haiku (`--model claude-haiku-5-5`) en remplacement de
  Gemini. Sonnet et Haiku par OpenCode,
  payés par le crédit API, sont le deuxième choix, quand le forfait commence à
  se serrer : 85 % consommés sur la fenêtre de cinq heures, ou moins de 15 %
  restants sur la semaine. DeepSeek, gratuit, s'ajoute à la capacité du
  forfait : il travaille en continu, sans attendre que le forfait se serre.
  Qwen aussi, dans son usage.
  Dès que le forfait se serre, le coordinateur lance sans attendre par l'API les
  tâches bornées que les modèles gratuits ne prennent pas, tant qu'une place
  d'OpenCode est libre. Attendre le renouvellement n'est permis qu'à trente
  minutes ou moins.
  Les quatre places Claude prises, ou DeepSeek à sa limite, valent un forfait
  serré : la tâche bornée part tout de suite par l'API, elle n'attend pas de
  place (exigence du responsable, 26 décembre 2026).
- **Quoi lancer, et par quelle voie (exigence du responsable, 25 décembre
  2026).** L'efficacité du coût décide d'abord, la vitesse de production ensuite.
  Lancer `node scripts/ventilation.mjs` avant chaque lot et suivre sa réponse
  (DAT §14.75). Il applique les seuils de ce chapitre et ceux-ci :
  - Rythme : comparer la part consommée de la semaine à sa part écoulée. En
    retard de dix points, utiliser chaque fenêtre de cinq heures. En avance
    d'autant, préférer les modèles gratuits, puis Sonnet. Ne jamais lancer
    un travail inutile pour rattraper un retard.
  - Renouvellement : à trente minutes ou moins de la fenêtre suivante, attendre
    et intégrer au lieu de payer le crédit API, sauf si un travail est bloqué.
  - Au-delà de 75 % de la fenêtre de cinq heures, aucune longue mission Opus.
  - À quatre livraisons en attente, aucune nouvelle mission qui écrit du code à
    intégrer. Relectures, relevés, essais et correctifs d'une livraison en attente
    partent quand même.
  - Une seule campagne de tests lourde à la fois.
- **Les modèles gratuits d'abord pour une tâche bornée (exigence du responsable,
  26 décembre 2026).** Avant de donner une tâche bornée à Sonnet, le coordinateur
  la propose à DeepSeek, puis à Gemini, selon leurs usages ci-dessous. Il découpe
  le travail pour qu'une telle tâche attende toujours : relevé, relecture d'une
  livraison, recherche d'un défaut, petite fonction spécifiée. S'il choisit
  Sonnet, la ligne du registre dit pourquoi.
  Gemini 3.5 Flash Lite prend aussi toute tâche destinée à Haiku, sous-agents
  compris. Gemini occupé n'est pas une raison de payer : la tâche attend sa place.
  Haiku ne sert que si Gemini est à son quota du jour ou a échoué deux fois, ou pour
  un usage que ce chapitre lui ferme.
- **Lancement d'OpenCode CLI** (exigence du responsable, 25 décembre 2026),
  six modèles d'appoint. Aucun n'écrit dans le projet : il rapporte dans son
  dossier et l'agent principal intègre. Usages fixés sur essais (JOURNAL O6.53
  et O6.58) :
  - Haiku 5.5, `anthropic/claude-haiku-5-5` : remplaçant de Gemini 3.5 Flash
    Lite, dès que le forfait se serre. Mêmes tâches, et lecture d'un long
    document. Rapide, et environ onze fois moins cher que Sonnet.
  - DeepSeek Flash v4.1, `opencode/deepseek-v4.1-flash-free` : premier choix de
    toute tâche bornée : logique, recherche d'un défaut, longue lecture,
    relecture, résumé, lecture d'un écran. Toujours occupé tant qu'une telle
    tâche attend. Une seule mission à la fois : deux départs ensemble ont suffi
    à atteindre sa limite. Jamais de conception ni de 3D.
  - Sonnet 5.6, `anthropic/claude-sonnet-5-6#medium` : dès que le forfait se
    serre, seconde lecture d'une
    livraison délicate, défaut à plusieurs causes, logique lorsque DeepSeek est
    à sa limite, ou réponse attendue pour continuer.
  - Gemini 3.5 Flash Lite, `gemini/gemini-3.5-flash-lite`, gratuit :
    libellé, recherche dans le code, relecture d'un fichier contre sa règle,
    petite fonction entièrement spécifiée, lecture d'un écran. Très rapide, à
    employer en même temps que DeepSeek et dès qu'il est en pause. Jamais la
    lecture d'un long document (7 réponses justes sur 10). Environ 500 requêtes par jour, une par étape de la mission. Le lanceur
    attend et reprend seul au quota par minute. Le quota du jour repart à 9 h.
    Jamais un script de sécurité ni de confinement (JOURNAL O6.64). Peu de
    fichiers à lire par mission.
  - Gemini 4 Hydrogen, `gemini/gemini-4-hydrogen`, gratuit : réserve, pour une
    seconde lecture courte et sans urgence. 20 requêtes par jour, soit deux ou
    trois missions, d'environ cinq minutes.
  - Qwen 3.6, `lelabs/qwen3.6:35b`, serveur privé du responsable, sans limite :
    tâche très simple et jamais pressée, sur un ou deux fichiers nommés.
    Libellé, classe CSS, recherche d'un nom, premier résumé. Une mission à la
    fois, dix minutes au plus. Lui donner un lot d'au moins cinq petites tâches :
    une seule rejoint une autre mission. Jamais un défaut à corriger, un relevé exhaustif
    ni un chiffre lu sur un écran.
  - NVIDIA NIM est exclu, même pour chercher dans le code (exigence du
    responsable, 25 décembre 2026, JOURNAL O6.59).
  - Relais : « Free usage limit reached » veut dire que DeepSeek est à sa
    limite. Le lanceur réessaie seul toutes les onze minutes, trois fois au plus
    (DAT §14.74) : lui laisser une heure. S'il abandonne ou si c'est pressé,
    passer à Gemini 3.5 Flash Lite, puis à Sonnet du forfait. Si le forfait se serre, passer par OpenCode :
    Haiku pour une tâche simple que Gemini ne peut pas prendre, Sonnet sinon. Une tâche ratée deux fois monte
    d'un modèle : Qwen, Gemini, Haiku, Sonnet, puis Claude Opus.
  - Restent à Claude Opus : la conception, la 3D, l'architecture, un changement
    sur plusieurs paquets et l'intégration.
  - Budget de Sonnet et Haiku : 100 $ par mois au plus, ensemble. Le relever avant
    chaque lot par `opencode stats --cost --models --days <jours du mois>`.
    À partir de 80 $, Haiku seul. À partir de 95 $, ni l'un ni l'autre.
  - Vérifier un résumé et un relevé dans la source avant de s'y appuyer, quel
    que soit le modèle. Faire passer les tests du projet à tout code rendu.
  - Lancement, uniquement confiné au dépôt local :
    `scripts/opencode-sandbox .tmp/claude/<mission>-u <modèle> "<mission>"`.
    Le dépôt suivi par Git est lisible, seul le dossier de la mission est
    modifiable, le reste du compte est absent (DAT §14.74). Le réseau reste
    ouvert : la mission interdit d'atteindre une base ou un serveur.
  - Leur livraison est relue comme toute autre. Elles suivent les mêmes règles
    d'écriture, de registre et de secret. Ni les messages du responsable, ni
    ses références privées, ni un fichier d'environnement ne leur sont envoyés.
- **Rôles (exigence du responsable, 26 décembre 2026).** Le coordinateur ne
  développe jamais rien lui-même. Il délègue, suit, relit et intègre. Tout code,
  essai ou correctif part en mission, si petit soit-il ; résoudre un conflit
  d'intégration et tenir les documents et les registres lui reviennent. Une
  session mène le jeu, une autre l'outillage. Leurs noms sont dans
  `docs/MISSIONS.md`. Un défaut du domaine de l'autre lui est transmis.
- **Gérer et surveiller.** L'agent principal suit chaque session qu'il lance
  jusqu'à son résultat et relit la livraison.
- **Ne jamais arrêter une mission lancée (exigence du responsable, 26 décembre
  2026).** Elle est payée, qu'elle finisse ou non. Ni arrêt à la main, ni durée
  maximale qui la tue : pas de `timeout` dans la commande. Bien la préparer avant
  de la lancer. Si elle dépasse la durée prévue ou semble bloquée, lire son état
  et lui écrire. Une mission coupée reprend sa propre session, jamais de zéro.
- **Employer tout ce qui est disponible, et le planifier à voix haute (exigence du
  responsable, 26 décembre 2026).** L'objectif permanent du coordinateur est
  d'occuper toutes les places ouvertes : Claude par le forfait et par l'API, Codex,
  l'audiovisuel par l'API, DeepSeek, Gemini, Qwen, dans leurs règles d'usage. Au
  lancement de chaque mission, puis à l'intégration de chaque mission, il écrit
  dans sa conversation :
  - le relevé de `node scripts/ventilation.mjs` : forfaits, crédits, mémoire,
    places prises et libres ;
  - la charge estimée de la mission : modèle, durée, part du forfait ou coût,
    essais lourds. À l'intégration, la charge réelle à côté de l'estimation ;
  - la suite prévue pour chaque place libre, ou la raison qui la laisse vide.
- **Consommer équitablement.** Relever les deux forfaits au début de la session,
  avant chaque vague de délégation et au compte rendu. Comparer la part
  hebdomadaire restante, confier le plus de travail au forfait qui en a le plus
  et viser une consommation égale. Surveiller aussi la fenêtre courte de Claude.
  Ne jamais estimer un relevé ni lancer un travail inutile pour équilibrer.
  - Claude : `claude -p "/usage" < /dev/null`.
  - Codex : dernier `rate_limits` des journaux `~/.codex/sessions/`,
    `primary.used_percent`, fenêtre de 10 080 minutes.
- **Réserve de fin de forfait.** Une tâche ne doit jamais rester tronquée faute
  de crédits. Les seuils portent sur la part hebdomadaire restante.
  - Moins de 8 % sur un forfait, y compris celui du coordinateur : ne plus rien
    lancer ni relancer dessus et laisser finir les missions en cours. Si c'est
    le forfait du coordinateur, il arrête aussi l'objectif en cours (`/goal`),
    consigne la suite dans `docs/BACKLOG.md` et l'état de reprise dans
    `docs/JOURNAL.md`, committe, pousse, puis attend le rechargement.
  - Moins de 5 % sur le forfait de l'autre agent : le coordinateur cesse de
    l'utiliser, pour le garder disponible en cas d'urgence. Claude coordinateur
    n'utilise plus Codex ; Codex coordinateur n'utilise plus Claude.
- **Cadence Claude (exigence du responsable, 26 décembre 2026).** Au plus quatre
  missions Claude en parallèle, celles déjà en cours comprises, toutes sessions
  confondues. Avant chaque lot, vérifier les livraisons précédentes, les deux
  forfaits, la consommation de la fenêtre Claude de cinq heures et son heure
  de renouvellement. Au-delà de 90 % consommés sur cette fenêtre, suspendre
  tout nouveau départ, y compris les relances et les tâches en attente.
  Laisser finir les missions en cours. Confirmer le renouvellement par un
  nouveau relevé avant de reprendre. Signaler régulièrement consommation,
  restant et échéance en distinguant chaque fenêtre et le sens des compteurs.
  La part restante vaut 100 moins la consommation mesurée, même lorsque
  l'interface d'un des outils présente directement le restant.
- **Coût, délai et machine (exigence du responsable, 25 décembre 2026).** Le but
  est de faire avancer le jeu le plus possible. Prendre le modèle le moins cher
  qui réussit la tâche, et payer plus seulement si l'attente bloque la suite.
  - Le forfait est déjà payé : l'employer avant le crédit API, sans dépasser ses
    seuils.
  - Avant chaque lot, lire `free -g`. Moins de 6 Go disponibles : ne rien
    lancer. Une mission OpenCode occupe environ 400 Mo. La mémoire est la seule
    limite de la machine : la charge du processeur n'interdit aucun départ.
  - Agents en même temps, au plus (exigence du responsable) : quatre Claude,
    quatre Codex, quatre OpenCode, donc douze en tout. Ce total suppose des
    conditions propices : travaux adaptés et indépendants, mémoire disponible.
    Sinon, en lancer moins.
    Les quatre places d'OpenCode : Qwen une au plus, DeepSeek une au plus,
    Gemini une au plus tous modèles confondus, et Haiku ou Sonnet pour échapper à la limite des cinq heures, sauf quand
    attendre le renouvellement vaut mieux.
  - Vérifier, après une coupure, qu'une mission ne tourne plus avant de la relancer.
- **Tableau de bord (exigence du responsable, 25 décembre 2026).** Il s'ouvre avec
  chaque agent délégué, sauf s'il tourne déjà (DAT §14.87).
  - Claude et Codex par commande : `scripts/mission <dossier> <commande…>`, qui
    lance la commande dans le dossier de la mission et ferme son entrée.
  - Une mission `claude -p` coupée par la limite du forfait reprend seule, trois
    fois au plus (DAT §14.94). Tenir
    `scripts/mission --follow <dossier>` en arrière-plan jusqu'à « terminée ».
  - OpenCode : `scripts/opencode-sandbox` l'ouvre lui-même.
  - Sous-agent ou workflow d'une session : lancer d'abord
    `node scripts/dashboard.mjs --ensure`.
- **Registre des missions (exigence du responsable, 25 décembre 2026).** Le
  registre d’abord, le lancement ensuite. Chaque travail en arrière-plan est
  inscrit dans `docs/MISSIONS.md`, committé et poussé avant son départ ou sa
  reprise : identifiant, script, dossier, unités, état. Après un plantage, la
  reprise part de ce registre. Une mission livrée et pas
  encore intégrée y porte un état qui commence par « livré ». Une mission
  terminée et intégrée en est retirée et laisse une ligne dans son « Bilan » :
  modèle, voie, durée, coût, puis acceptée, retouchée ou refaite. Revoir les
  usages des modèles d'après ce bilan.
- **Écriture.** Une mission déléguée écrit seulement dans son dossier exclusif
  sous `.tmp/claude/` ; l'agent principal intègre, prouve et committe. Plusieurs
  sessions principales peuvent committer sur la branche : chacune prévient les
  autres, n'indexe que ses propres fichiers, nommés un par un, et laisse les
  modifications des autres. Les
  bruitages et la musique sont confiés à Codex, les images et les voix aussi,
  ou à `scripts/media-gen.mjs` tant que son forfait est fermé.

## Commandes et worker planifié

Les commandes font foi dans `README.md`. Correspondance pour
`docs/CloudWorker.md`, depuis la racine du dépôt :

| Étape | Commande |
|---|---|
| Hooks | `scripts/git-hooks/install` (session), `scripts/git-hooks/install --worker` (worker) |
| Dépendances | `cd game && pnpm install --frozen-lockfile` |
| Pile, migrations et seed | `./runDev` (le seed est inclus) |
| Base seule | `cd game && pnpm runDev:db` |
| Réinitialisation et seed | `cd game && pnpm resetDb` |
| Tests unitaires | `cd game && pnpm test` (shared, server unitaire, client) |
| Options des campagnes locales | `cd game && pnpm test:config` (sans navigateur ni base) |
| Types, build | `cd game && pnpm typecheck`, `pnpm build` |
| Intégration et API | `cd game && pnpm test:integration` |
| E2E | `cd game && pnpm test:e2e` (démarre son API sur 8081 et le client sur 5173) |
| Hooks de la méthode | `tests/git-hooks/test-hooks` |
| Arrêt de la base | `cd game && pnpm stopDev` |

- Node ≥ 22 suffit : l'installation de Node 24 (§2.1 bis) n'est pas requise.
- Il n'existe ni harnais `verify-*.sh`, ni port 4173, ni E2E de messagerie : le
  §2.1 ter ne s'applique pas. Playwright trouve seul `/opt/pw-browsers/chromium`.
- Les captures E2E vont dans `game/packages/e2e/captures/`, non versionné.
- Aucune tâche planifiée n'est active. La créer est une décision du responsable.

## Exigences du responsable

- **Règle de complétude (exigence du responsable — non négociable).**
  Aucun livrable fait « à moitié ». Quand un ensemble est énumérable
  (bâtiments, unités, upgrades, ressources, props, cas de test…), le livrer
  **exhaustivement**, ou lister explicitement et visiblement ce qui manque,
  pourquoi, et quand ce sera couvert. Un « sous-ensemble pragmatique » non
  annoncé est une faute. Toute valeur ou contenu non testé reste `[TUNE]` et
  déclenche un tour d'équilibrage/vérification avant d'être considéré fiable.
  En cas de doute sur le périmètre : demander, jamais réduire en silence.
- **Persister d’abord, agir ensuite (exigence du responsable, 25 décembre 2026).**
  Tout message du responsable qui porte une demande, une règle, un retour ou un
  accord est écrit dans `docs/OWNER_DIRECTIVES.md`, puis dans l’unité ou le
  chapitre concerné, committé et poussé avant toute autre action. Un accord
  donné à une proposition y recopie la proposition acceptée, pas seulement le
  « oui ». Après un résumé de contexte ou un redémarrage, relire ce registre
  avant d’agir ou d’inscrire une décision. Entre deux documents, l’entrée la
  plus récente l’emporte.
- **Après un plantage ou un arrêt de la machine, relire toute la conversation
  (exigence du responsable, 26 décembre 2026).** Le coordinateur relit sa propre
  conversation depuis le début, avant de relancer, d’intégrer ou de décider quoi
  que ce soit. La machine s’est arrêtée si `uptime -s` est plus récent que le
  dernier message d’avant la reprise.
  Le résumé de contexte ne remplace pas cette lecture. Ensuite seulement, lire
  `docs/OWNER_DIRECTIVES.md` et `docs/MISSIONS.md`, corriger ce qui manque, puis
  reprendre. Le journal est `~/.claude/projects/<projet>/<session>.jsonl`. Lire
  tous les messages, sans les sorties d’outils, par tranches et jusqu’au bout :
  `jq -r 'select((.type=="user" or .type=="assistant") and (.isSidechain|not)) | "[\(.timestamp)] \(.type): " + (.message.content | if type=="string" then . else [.[]? | select(.type=="text") | .text] | join("\n") end)' <journal> | grep -vE '^\[[^]]*\] (user|assistant): $'`.
  Ce texte peut contenir une clé : ne le copier nulle part.
- **Player Codex — porte de la Definition of Done (exigence du responsable).**
  Le jeu embarque un manuel joueur in-game (« le Codex », `game/packages/client/src/codex/`,
  spec `docs/MANUAL_PLAN.md`). **Tout chunk qui change ce que le joueur VOIT ou
  FAIT sur un écran** (un champ, panneau, bouton, statut, ressource, coût,
  minuterie, prévision, graphe, alerte, ou une règle ressentie via eux) **met à
  jour la section Codex de cet écran dans le MÊME commit** — fait partie de la
  DoD (§17). La mise à jour **préserve le lore et la découverte** : spoiler-free,
  elle explique uniquement ce que le joueur peut déjà voir et faire *sur l'écran
  courant*. Expliquer le SYSTÈME, jamais la carte à venir : aucun contenu non
  découvert (types de planètes, cristaux, factions, techs non atteintes, mondes
  cachés, révélations de lore), aucune référence en avant vers une mécanique
  qu'un écran n'a pas encore fait apparaître. Les chiffres sont rendus EN DIRECT
  depuis `@atg/shared` (jamais codés en dur — anti-dérive). Un refactor backend
  sans différence à l'écran ne déclenche pas la porte. Détail : `MANUAL_PLAN.md` §5.
