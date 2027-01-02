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

### Ordre de choix (25 et 26 décembre 2026)

Le coordinateur du jeu et celui de l'outillage délèguent chacun leur domaine.
Ils suivent, relisent, vérifient et intègrent. Même le plus petit correctif
ou essai part en mission. Eux seuls tiennent les documents et les registres,
règlent les conflits et publient.

1. Dès qu'une livraison arrive, la relire, la tester et la publier avant de
   reprendre sa place (16 h 12). Préparer des travaux utiles et indépendants.
   À chaque lancement et intégration, écrire dans la conversation le relevé
   de `node scripts/ventilation.mjs`, la charge prévue (modèle, temps, coût,
   mémoire, essais), puis la charge réelle et la suite pour chaque place.
   Remplir toutes les places utilisables (13 h 28). Un motif écrit ne dispense
   jamais de chercher un autre travail ou une autre voie.
2. Une tâche prête part aussitôt par la première voie adaptée et libre.
   Choisir au moindre coût, puis au plus vite. Tâche bornée : DeepSeek
   (logique, défaut, lecture), puis Gemini Flash Lite (travail ciblé,
   écran, petite fonction). Les alimenter en parallèle même à forfaits fermés.
   Pour une lecture longue ou délicate, tenir compte des erreurs relevées
   dans le bilan de Gemini. Qwen 3.6 prend des lots très simples. Pour une tâche destinée à Haiku,
   Gemini Flash passe toujours avant lui, sous-agents compris. Si Gemini
   est occupé, garder cette tâche pour lui et lancer autre chose. Haiku
   seulement au quota du jour ou après deux échecs de Gemini sur cette tâche.
3. Pour le reste borné, Sonnet. Inscrire pourquoi les gratuits ne conviennent
   pas. Sonnet et Haiku prennent le forfait Claude en premier, sauf dans
   chacun des cas suivants où ils partent immédiatement par OpenCode sur
   le crédit API (26 décembre, dont 18 h 38).
   - Au moins 85 % des cinq heures consommés ou moins de 15 % de semaine libre.
   - Quatre places Claude prises ou limite gratuite de DeepSeek atteinte.
   Un refus DeepSeek libère immédiatement la place. Passer le travail au
   suivant. Vérifier le retour de DeepSeek sur un autre travail indépendant.
   Ne jamais attendre un renouvellement pour utiliser une voie ouverte.
   Si la voie prioritaire manque, prendre la suivante autorisée. Un relevé
   illisible ferme sa seule voie. Vérifier les faits si le conseil est incomplet.
4. Confier le difficile, la conception, l'architecture et la 3D à Opus.
   Codex sur forfait peut aussi développer. Pour les images et voix, employer
   son forfait ouvert ou renouvelé en premier. Forfait fermé, passer par
   `scripts/media-gen.mjs` (séries de voix via `scripts/voice-batch.mjs`).
   Les bruitages et la musique exigent encore le forfait. Au-delà de
   85 % du forfait Codex, ses agents partent par OpenCode sur le crédit OpenAI
   (21 h 31 et 21 h 40) : travail difficile et indépendant, Astra 6.3, effort
   moyen, une place OpenCode chacun. Aucune mission ne lit une clé.

### Limites et lancement

- Quatre Claude, quatre Codex, quatre OpenCode, toutes sessions réunies.
  Dans OpenCode, une place au plus par modèle gratuit (Gemini toutes
  variantes réunies). Vérifier la mémoire nécessaire, jamais la charge du
  processeur. Une seule campagne lourde à la fois.
- Sur chaque forfait, aucun départ ni reprise sous 8 % de semaine restante.
  Sous 5 %, ne plus solliciter l'autre assistant sur son forfait. Pour Claude,
  aucune longue mission Opus au-delà de 75 % des cinq heures, aucun départ
  sur ce forfait au-delà de 90 %. Vérifier la réouverture. Comparer chaque
  semaine consommée au temps écoulé et accélérer si en retard.
- Sonnet et Haiku par l'API ensemble : 100 $ du 15 de chaque mois au suivant et
  20 $ sur sept jours glissants. Au-delà, voie fermée, prendre la suivante. Conserver les protections
  de dépense du relevé (DAT §14.75). Vérifier aussi les engagements en cours
  et le coût prévu. Crédit OpenAI, images, voix et agents Codex ensemble : 35 $ du
  26 décembre 21 h 31 au 7 janvier, puis 100 $ du 7 de chaque mois au suivant,
  réservations comprises. Aucun dépassement du mois. 20 $ par semaine sont un
  repère conseillé, pas une limite (31 décembre 2026). Ne jamais estimer un solde manquant.
- **Films seulement (exigence du responsable, 2 janvier 2027).** Pour l’introduction et les films des
  Souverains, images, voix, son, montage et critiques compris, aucune de ces limites de forfait ou de
  dépense ne s’applique : une voie ne ferme que si son fournisseur refuse faute de crédit. Jamais pour le
  développement du jeu ou de l’outillage, qui garde toutes ses limites. Places, mémoire, moindre coût et
  relevé des dépenses valent pour les deux.
- Ne jamais arrêter une mission lancée, à la main ou par une durée maximale.
  Suivre sa progression, lui écrire si nécessaire. Après coupure, vérifier
  qu'elle ne tourne plus. Reprendre son travail dans son dossier, sans doublon.
  Après un plantage, relire d'abord toute la conversation.
- Commandes usuelles : `codex exec -m gpt-6.3-astra --effort persistent -s workspace-write -C <racine> "<mission>" < /dev/null`
  ou `claude -p --model claude-opus-5-6 --effort high --permission-mode auto --settings '{"ultracode":true}' "<mission>" < /dev/null`.
  Adapter le modèle et l'effort à la mission.
- OpenCode uniquement par `scripts/opencode-sandbox .tmp/claude/<mission>-u <modèle> "<mission>"`.
  Le lanceur fixe la liste des modèles (DAT §14.74). Garder les réglages NVIDIA et
  OpenRouter hors du projet, ne pas les utiliser ici. Aucun accès à une base
  ou à un serveur. Aucun secret, fichier d'environnement, message du responsable
  ou référence privée transmis. Vérifier les relevés dans la source et tester
  les livraisons. Le seul dossier modifiable du dépôt est celui de la mission.
- **Tableau de bord (exigence du responsable, 25 décembre 2026).** Il s'ouvre avec
  chaque agent délégué, sauf s'il tourne déjà (DAT §14.87).
  - Claude et Codex par commande : `scripts/mission <dossier> <commande…>`, qui
    lance la commande dans le dossier de la mission et ferme son entrée.
  - Une mission `claude -p` coupée par la limite du forfait reprend seule (DAT §14.94). Tenir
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
  modifications des autres.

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
- **Un inventaire par tâche (exigence du responsable, 31 décembre 2026).** Juste
  après l’unité et sa spécification, avant tout code ou lancement, écrire
  `docs/inventory/<ancre de l’unité>.md` : la liste complète des endroits que le
  changement doit atteindre (chaque bâtiment, niveau, coque, écran, langue, taille
  d’écran, règle serveur, document, page du Codex, essai), une ligne chacun, avec
  son état et sa preuve. La liste vient du code et des catalogues, jamais de
  mémoire. **Reprendre une tâche commence par actualiser son inventaire.** Une
  livraison met à jour les lignes touchées dans le même commit. Une unité ne se
  ferme et rien n’est annoncé comme fini que si aucune ligne ne reste à faire.
  Toute unité ouverte a son inventaire. Format : `docs/inventory/README.md`.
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
- **Un écran clair, jamais deux fois la même information (exigence du
  responsable, 28 décembre 2026).** À l’intégration de tout changement
  d’interface, le coordinateur ouvre l’écran entier et ceux du même ensemble
  (tous les onglets d’une fenêtre, une revue et le panneau dont elle vient),
  pas seulement la partie ajoutée. Il ne publie que si chaque information y
  figure une seule fois, à la place où le joueur la cherche, dans le style des
  éléments voisins. Un dessin ou un chiffre remplace une phrase dès qu’il
  suffit, et une phrase restante est simple. Ce qui encombre est retiré avant
  la publication. Détail : `docs/DESIGN_SYSTEM_APP.md` §14.190.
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
