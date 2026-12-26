# Instructions Codex

Ce dépôt applique la méthode « software factory » P2Enjoy. Codex la suit au même
titre que Claude Code : elle s'impose à toute session, même courte.

## Avant toute modification

L'agent principal lit intégralement, dans cet ordre :

1. `CLAUDE.md`, le contrat général d'ingénierie, écrit pour tout agent ;
2. `CLAUDE_PROJECT.md`, les règles de ce dépôt : branche, documents de
   conception, commandes, exigences du responsable ;
3. `README.md`, qui fait foi pour lancer, tester et construire ;
4. `docs/DESIGN_STATE.md`, la décision en vigueur par sujet, puis
   `docs/OWNER_DIRECTIVES.md` et `docs/MISSIONS.md` ;
5. `docs/AUTOMATION.md` pour les hooks et les sous-agents ;
6. l'unité de `docs/BACKLOG.md` ou `docs/MASTER_PLAN.md` concernée et les
   chapitres qu'elle cite.

Une modification d'interface exige aussi la lecture intégrale de
`docs/DESIGN_SYSTEM.md` et de `docs/DESIGN_SYSTEM_APP.md`. Une session déclenchée
par `docs/.routine` lit en plus intégralement `docs/CloudWorker.md`.

## Règles qui se vérifient à chaque session

- Activer les gardes une fois par clone : `scripts/git-hooks/install`. Ne jamais
  les contourner avec `--no-verify`.
- Travailler sur `claude/game-build-progress-i77mxo`, jamais sur `main`, sans
  créer de branche ni de worktree.
- Écrire et committer la spécification et l'unité avant le code.
- Porter `@spec` dans le code et `@verifies` dans les tests, vers une unité.
- Committer en français, au nom du responsable, sans signature d'assistant,
  puis pousser.
- Tout changement visible par le joueur met à jour le Player Codex, le manuel
  embarqué dans le jeu, dans le même commit.
- Ne jamais lancer l'application avec un profil de préproduction ou de
  production.
- Annoncer seulement les preuves réellement exécutées.

Un sous-agent ne recharge pas automatiquement tous ces documents. Il lit son
fichier d'agent et uniquement les contrats ou sources que l'agent principal
nomme dans sa mission. L'agent principal lui transmet les contraintes utiles.

## Orchestration

L'agent principal reste l'unique responsable de l'unité en cours. Lui seul
modifie les fichiers suivis et l'état Git de sa session. Plusieurs sessions
principales peuvent travailler sur la branche : chacune n'indexe que ses propres
fichiers. Plusieurs missions peuvent écrire en parallèle, chacune dans son
dossier exclusif sous `.tmp/claude/`, selon `CLAUDE_PROJECT.md`, « Deux agents,
deux forfaits ».

Utilise les agents spécialisés de `.codex/agents/` seulement pour une mission
indépendante et bornée :

- `factory_explorer` lorsque le périmètre, les dépendances ou le flux réel sont
  incertains ;
- `factory_reviewer` lorsqu'un changement cohérent et non trivial peut être
  relu contre ses contrats ;
- `factory_verifier` lorsque l'arbre est stabilisé et qu'une preuve ciblée ou
  ses résultats doivent être analysés ;
- `factory_resolver` lorsqu'une entrée du registre d'incohérences doit être
  instruite pour la boucle de résolution de `CLAUDE.md` §5 : précédents,
  contrats et issue proposée, que tu vérifies avant de décider, d'appliquer et
  de retirer l'entrée toi-même.

Ne délègue pas une tâche triviale. Chaque délégation précise l'objectif, le
périmètre, les sources à lire et le livrable attendu. N'utilise pas de
sous-agents imbriqués.

Les sous-agents ne prennent aucune décision produit ou architecturale, ne
modifient aucun fichier suivi et n'effectuent aucune opération Git modificatrice.
Les consultations Git en lecture seule sont permises. Attends les
résultats utiles, vérifie leurs constats dans le dépôt, puis synthétise-les avant
de décider ou de modifier quoi que ce soit.

`factory_verifier` peut produire uniquement les artefacts temporaires générés
par les commandes de preuve autorisées. Lance-le sans écriture concurrente,
compare l'état Git avant et après son travail et traite tout écart comme une
anomalie.
