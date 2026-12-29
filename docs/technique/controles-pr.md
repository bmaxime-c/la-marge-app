# Choisir les contrôles d’une PR

[LM-044](https://trello.com/c/v5Q3xrdB) précise [D08 et D09](../produit/decisions.md). Avant de modifier les fichiers, lire les consignes, le [point d’entrée](../README.md), les décisions et les références du domaine. Identifier les documents à actualiser et soumettre les contradictions à Maxime.

## Décisions et état livré

À l’ouverture, à la réouverture et à chaque changement du code d’une PR, évaluer toutes les lignes ci-dessous sur le dernier commit. Aucun lancement lié à un push sans PR, sauf CodeQL sur `main` après chaque fusion et chaque semaine, pour servir de référence aux PR, et les déploiements de Supabase. Le bilan hebdomadaire LM-045 relève d’un calendrier distinct.

Le [workflow actuel](../../.github/workflows/check.yml) exécute déjà `npm ci` et `npm run check` sur le dernier commit de chaque PR à son ouverture, sa réouverture et chaque nouvel envoi. Le [rejeu TDD](strategie-tests.md) précède la suite complète dans le même contrôle obligatoire `check`. Vitest, TypeScript et Vite sont présents. Les [consignes communes](../../AGENTS.md#review-guidelines) et le [contrôle avant fusion](../organisation/validation.md#contrôle-avant-fusion-sur-main) sont en place. [CodeQL](securite.md#analyse-codeql) analyse le code et les workflows, l’[intégration native Snyk](securite.md#intégration-native-snyk) les dépendances. Le [contrôle de fusion](../organisation/validation.md#contrôle-avant-fusion-sur-main) réunit les résultats dans le statut `revue`. Le tableau décrit la couverture cible. Une commande verte ne prouve que les essais réellement exécutés.

## Contrôles proposés

Claude Code prépare les scénarios, vérifie les résultats des outils et joint les preuves. Maxime réalise ou fait réaliser les essais humains indiqués et décide de la fusion. Chaque ligne applicable est obligatoire. Une anomalie avérée, un résultat absent ou périmé bloque la fusion. Appliquer à chaque ligne la procédure de contestation ci-dessous.

| Quand | Contrôle reproductible et outil | Preuve attendue sur la PR | Vérification humaine |
| --- | --- | --- | --- |
| Toute PR | Installation propre et `npm run check` | Lien Actions, résultats Vitest, typage et compilation | Examiner les tests ignorés et la portée de la suite |
| Comportement modifié | Vitest (LM-060), test ciblé sur ancien puis nouveau code, suite complète | Échec attendu, réussite puis bilan de non-régression | Vérifier la pertinence des assertions. Le rejeu seul ne prouve pas l’ordre d’écriture |
| UX, parcours modifié | Playwright (LM-057), succès, erreur et reprise à 400 px et sur ordinateur | Étapes et états observés face au référentiel LM-040 | Vérifier compréhension des libellés, confirmations et reprise en classe |
| Maintenabilité, interface modifiée | Comparer le diff à `src/ui`, au thème et aux écrans existants selon [UX-10](../design/principes-ux.md#ux-10--réutiliser-les-composants-partagés) | Verdict UX-10 citant les composants réutilisés, créés ou étendus. Absence de copie ou exception justifiée | Vérifier que l’exception est légitime |
| Accessibilité, interface modifiée | ESLint avec jsx-a11y (LM-056), clavier et focus avec Playwright, axe-core (LM-058) sur chaque état et thème | Règles WCAG 2.2 A et AA activées, résultats par écran, ordre du focus | Tester lecteur d’écran, contrastes et alternative au glisser-déposer selon LM-041 |
| Sécurité, toute PR | Détection de secrets de GitHub sur le dépôt et blocage à l’envoi (push protection) | Absence d’alerte dans l’onglet Security | Examiner les alertes et révoquer tout secret exposé |
| Sécurité, toute PR | CodeQL sur le code JavaScript et TypeScript et sur les workflows GitHub Actions | Contrôle CodeQL du dernier commit, règle, gravité et ligne | Vérifier exposition réelle et correctif |
| Sécurité, toute PR | Snyk Open Source sur le verrou npm (LM-042), sous conditions ci-dessous | Couverture, avis, version touchée, gravité et chemin de dépendance | Vérifier exposition réelle et correctif |
| Accès, sessions ou fichiers | Vitest et Playwright avec deux comptes fictifs, accès direct, mauvais propriétaire et révocation | Refus sans lecture ni écriture, accès légitime conservé | Contrôler le poste partagé et les fichiers hors application |
| RGPD, flux ou affichage modifié | Vitest et Playwright, tracer un marqueur fictif dans requêtes, journaux et projections, vérifier son effacement | Destinations contrôlées, absence de fuite et résultat après suppression | Examiner nécessité, droits, durée et destinataires avec LM-043 |
| Pérennité, toute manipulation de données | Vitest sur chaque ancien format valide, aperçus compris, et le format actuel, export complet, restauration après panne, interruption et archive invalide | Comparaison avant/après des valeurs, historiques, documents et liens. Cahier intact en cas d’échec | Ouvrir la copie locale hors application après déchiffrement |
| Toute PR | Vérifier les liens et commandes concernés, comparer le diff aux décisions | Références lues, fichiers actualisés ou justification | Vérifier la conformité réelle. Une décision structurante non documentée bloque |
| Toute PR | Revue Claude du dernier commit et statut `revue` (LM-053) | SHA, lien de revue, discussions et contrôles résolus | Maxime examine les preuves et approuve ce SHA dans GitHub |

## Budget nul sur dépôt public

- Les outils exécutés localement dans l’environnement de travail sont sans quota de licence par PR. Vitest, Vite, ESLint et eslint-plugin-jsx-a11y sont sous MIT, TypeScript et Playwright sous Apache-2.0, axe-core et son adaptateur Playwright sous MPL-2.0. Vérifier les licences des versions retenues avant installation.
- [GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions) est gratuit sur un dépôt public avec les runners standards. Choisir Linux standard et joindre des synthèses expurgées dans la PR. Les journaux et artefacts sont consultables par des tiers, n’y placer aucune donnée réelle.
- [Snyk Free](https://snyk.io/plans/) sert uniquement aux dépendances. Vérifier dans le compte les limites effectives. Repli proposé avec `npm audit`. Ce repli a une couverture différente. Sans équivalence approuvée par Maxime en amont, attendre le renouvellement du contrôle requis.
- CodeQL et la détection de secrets de GitHub sont gratuits sur un dépôt public. Un retour du dépôt en privé les désactiverait, ainsi que la protection de `main` sur le forfait gratuit.
- La revue Claude utilise le quota de l’abonnement existant. Seule la dérogation nominative pour quota épuisé de LM-053 est admise. Aucun essai temporaire, achat de crédits ou dépassement payant.

## Décider et corriger

Dans le [bilan unique](../../.github/pull_request_template.md), dater les résultats du SHA examiné. Pour chaque anomalie, reprendre le [diagnostic commun](../../AGENTS.md#bilan-commun), préciser le caractère bloquant et utiliser uniquement des données fictives. Claude Code corrige sur la branche dans le périmètre validé avant relecture, conserve le diagnostic et joint la correction et le nouvel essai. Relancer les contrôles sur le nouveau SHA. En cas de doute ou de changement de périmètre, demander l’arbitrage de Maxime.

Pour tout faux positif présumé, reproduire le cas, citer la règle, fournir une contre-preuve et faire trancher Maxime avant de lever le blocage. Conserver la décision motivée sur la PR. Aucune désactivation globale ni assimilation d’un test absent à une réussite.

L’accord de Maxime est une approbation GitHub. Un [compte distinct pour l’agent](../organisation/validation.md#compte-de-lagent) la rend possible, car l’[auteur d’une PR ne peut pas approuver la sienne](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/about-pull-request-reviews).

Après accord de Maxime, réutiliser les cartes techniques existantes et prévoir une carte distincte par outil manquant, avec installation, configuration, essais et critères de validation. LM-057 précède LM-058.
