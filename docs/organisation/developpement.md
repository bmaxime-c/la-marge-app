# Travailler en parallèle dans Claude Code

Le responsable utilise le navigateur. Les commandes ci-dessous s’exécutent dans le dépôt de la tâche cloud. Chaque conversation possède son propre contexte. Une branche publiée rend une modification consultable avant fusion, mais seule la version intégrée à la base de travail sera commune aux nouvelles tâches.

## Avant de lancer plusieurs tâches

1. Vérifier les cartes prêtes, les critères approuvés et les PR ouvertes. Pour chaque tâche, préciser la carte, le résultat, les fichiers ou modules concernés et les dépendances.
2. Faire valider les interfaces partagées avant les tâches qui en dépendent. Par exemple, développer les calculs horaires et tester des composants indépendants en parallèle. Séquencer deux changements de la même règle de report.
3. Partir d’un `main` actualisé pour chaque tâche isolée. Vérifier `git status -sb`, récupérer `origin/main` et noter le commit de départ dans la PR. Préserver les changements locaux. Utiliser une branche distincte telle que `feat/LM-005-horaires` ou `docs/memoire-projet`.

## Une seule migration à la fois

Les aperçus partagent la base de test `la-marge-preview`. Une seule PR à la fois peut y installer de nouvelles migrations. Avant de lancer des tâches en parallèle, vérifier qu’au plus une d’elles change la structure de la base, et qu’aucune PR ouverte ne le fait déjà.

- Le contrôle `base-preview` l’impose. La **gagnante** est la première PR dont la migration est installée. Elle le reste jusqu’à sa fusion ou son abandon, brouillon ou non.
- Une autre PR avec migration est bloquée, et son aperçu refuse de démarrer. Après la fusion de la gagnante, la mettre à jour avec `main` relance le contrôle.
- Une PR sans migration n’est jamais bloquée.
- Après un abandon, ou pour modifier un script déjà installé, [remettre la base à zéro](../technique/supabase-auth.md#base-de-test-des-aperçus).

**Supprimer ou renommer** une table ou une colonne peut casser l’ancienne version encore ouverte, et l’aperçu d’une autre PR. Avant la mise en production, une seule PR suffit : elle signale la coupure et les aperçus touchés, et Maxime l’accepte en l’approuvant. À partir de l’usage réel, procéder en deux PR : la première ajoute le nouvel élément et cesse d’utiliser l’ancien, la seconde le retire.

## Pendant et après

- Dans la copie cloud, utiliser Node.js 24 et `npm ci` si les dépendances sont absentes ou obsolètes. Lancer `npm run dev` pour l’interface et `npm run check` pour les tests, le typage et la compilation.
- Respecter les conventions des fichiers voisins. Pour le moteur, préférer des fonctions testables avec une horloge injectée. Limiter les modifications à la demande.
- Si une autre PR change une interface commune, relire la décision, comparer au dernier `main`, intégrer les changements nécessaires sur sa branche et rejouer les contrôles. Signaler les conflits de sens au responsable.
- Transmettre via la PR les hypothèses, vérifications et blocages. Mettre à jour uniquement les références durables touchées. Suivre la [validation](validation.md).

## Exemples de demandes pour une nouvelle conversation

- **Pilotage** — « Lis la mémoire et les cartes. Indique les sources consultées et propose deux tâches indépendantes. »
- **Cadrage** — « Affine cette carte avec moi, identifie les choix ouverts et propose des critères sans coder. »
- **Développement** — « Réalise uniquement cette carte approuvée. Prépare une PR et la recette. »
- **Revue** — « Relis cette PR à partir de la carte et des règles métier. Rapporte les écarts avec les fichiers et lignes concernés, sans modifier le code. »
