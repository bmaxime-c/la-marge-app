# Choisir les contrôles d’une PR

[LM-044](https://trello.com/c/v5Q3xrdB) précise [D08 et D09](../produit/decisions.md). Avant de modifier les fichiers, lire les consignes, le [point d’entrée](../README.md), les décisions et les références du domaine. Identifier les documents à actualiser et soumettre les contradictions à Maxime.

## Décisions et état livré

À l’ouverture, à la réouverture et à chaque changement du code d’une PR, évaluer toutes les lignes ci-dessous sur le dernier commit. Aucun lancement lié à un push sans PR. Le bilan hebdomadaire LM-045 relève d’un calendrier distinct.

Le [workflow actuel](../../.github/workflows/check.yml) exécute déjà `npm ci` et `npm run check` sur le dernier commit de chaque PR à son ouverture, sa réouverture et chaque nouvel envoi. Le [rejeu TDD](strategie-tests.md) précède la suite complète dans le même contrôle obligatoire `check`. Vitest, TypeScript et Vite sont présents. Les [consignes communes](../../AGENTS.md#review-guidelines) et le [contrôle avant fusion](../organisation/validation.md#contrôle-avant-fusion-sur-main) sont en place. L’[intégration native Snyk](securite.md#intégration-native-snyk) fournit les deux résultats de sécurité requis. Le tableau décrit la couverture cible. Une commande verte ne prouve que les essais réellement exécutés.

## Contrôles proposés

Codex prépare les scénarios, vérifie les résultats des outils et joint les preuves. Maxime réalise ou fait réaliser les essais humains indiqués et décide de la fusion. Chaque ligne applicable est obligatoire. Une anomalie avérée, un résultat absent ou périmé bloque la fusion. Appliquer à chaque ligne la procédure de contestation ci-dessous.

| Quand | Contrôle reproductible et outil | Preuve attendue sur la PR | Vérification humaine |
| --- | --- | --- | --- |
| Toute PR | Installation propre et `npm run check` | Lien Actions, résultats Vitest, typage et compilation | Examiner les tests ignorés et la portée de la suite |
| Comportement modifié | Vitest (LM-060), test ciblé sur ancien puis nouveau code, suite complète | Échec attendu, réussite puis bilan de non-régression | Vérifier la pertinence des assertions. Le rejeu seul ne prouve pas l’ordre d’écriture |
| UX, parcours modifié | Playwright (LM-057), succès, erreur et reprise à 400 px et sur ordinateur | Étapes et états observés face au référentiel LM-040 | Vérifier compréhension des libellés, confirmations et reprise en classe |
| Accessibilité, interface modifiée | ESLint avec jsx-a11y (LM-056), clavier et focus avec Playwright, axe-core (LM-058) sur chaque état et thème | Règles WCAG 2.2 A et AA activées, résultats par écran, ordre du focus | Tester lecteur d’écran, contrastes et alternative au glisser-déposer selon LM-041 |
| Sécurité, toute PR | Gitleaks CLI sur les commits de la PR, sorties expurgées | Plage analysée, règle et emplacement sans valeur sensible | Examiner les alertes et révoquer tout secret exposé |
| Sécurité, toute PR | Snyk Open Source sur le verrou npm et Snyk Code sur les sources prises en charge (LM-042), sous conditions ci-dessous | Couverture, avis, version touchée, gravité et chemin de dépendance ou ligne | Vérifier exposition réelle et correctif |
| Accès, sessions ou fichiers | Vitest et Playwright avec deux comptes fictifs, accès direct, mauvais propriétaire et révocation | Refus sans lecture ni écriture, accès légitime conservé | Contrôler le poste partagé et les fichiers hors application |
| RGPD, flux ou affichage modifié | Vitest et Playwright, tracer un marqueur fictif dans requêtes, journaux et projections, vérifier son effacement | Destinations contrôlées, absence de fuite et résultat après suppression | Examiner nécessité, droits, durée et destinataires avec LM-043 |
| Pérennité, toute manipulation de données | Vitest sur chaque ancien format valide et le format actuel, export complet, restauration après panne, interruption et archive invalide | Comparaison avant/après des valeurs, historiques, documents et liens. Cahier intact en cas d’échec | Ouvrir la copie locale hors application après déchiffrement |
| Toute PR | Vérifier les liens et commandes concernés, comparer le diff aux décisions | Références lues, fichiers actualisés ou justification | Vérifier la conformité réelle. Une décision structurante non documentée bloque |
| Toute PR | Revue Codex native unique du dernier commit et contrôle LM-053 en lecture seule | SHA, lien de revue, discussions et contrôles résolus | Maxime examine les preuves et donne son accord sur ce SHA |

## Budget nul sur dépôt privé

- Les outils exécutés localement dans l’environnement de travail sont sans quota de licence par PR. Vitest, Vite, ESLint, eslint-plugin-jsx-a11y et [Gitleaks CLI](https://github.com/gitleaks/gitleaks) sont sous MIT, TypeScript et Playwright sous Apache-2.0, axe-core et son adaptateur Playwright sous MPL-2.0. Vérifier les licences des versions retenues avant installation. Utiliser le binaire Gitleaks directement, sans dépendre de l’offre de son Action.
- [GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions) facture selon le forfait et le runner. GitHub Free indique 500 Mo de stockage d’artefacts. Vérifier le solde de calcul partagé, le stockage et le blocage des dépassements avant activation. Choisir Linux standard et joindre des synthèses expurgées dans la PR sans artefact supplémentaire. Si le solde manque, rejouer les commandes dans un environnement isolé déjà inclus pour diagnostiquer et attendre le renouvellement pour tout statut Actions exigé.
- [Snyk Free](https://snyk.io/plans/) annonce 100 tests Code et 200 Open Source par mois. Confirmer dans le compte les limites effectives, le nombre de projets privés et les transferts de code autorisés avant connexion. Sans garantie de gratuité ou de confidentialité, suspendre l’intégration. Repli proposé pour les dépendances publiques avec `npm audit` après vérification des métadonnées envoyées au registre. Pour le code, compléter par ESLint et la revue commune. Ces solutions ont une couverture différente. Sans équivalence approuvée par Maxime en amont, attendre le renouvellement du contrôle requis.
- Codex reste limité aux revues incluses. Seule la dérogation nominative pour quota épuisé de LM-053 est admise. Aucun essai temporaire, achat de crédits ou dépassement payant. Les soldes réels des comptes restent à vérifier.

## Décider et corriger

Dans le [bilan unique](../../.github/pull_request_template.md), dater les résultats du SHA examiné. Pour chaque anomalie, reprendre le [diagnostic commun](../../AGENTS.md#bilan-commun), préciser le caractère bloquant et utiliser uniquement des données fictives. Codex corrige sur la branche dans le périmètre validé avant relecture, conserve le diagnostic et joint la correction et le nouvel essai. Relancer les contrôles sur le nouveau SHA. En cas de doute ou de changement de périmètre, demander l’arbitrage de Maxime.

Pour tout faux positif présumé, reproduire le cas, citer la règle, fournir une contre-preuve et faire trancher Maxime avant de lever le blocage. Conserver la décision motivée sur la PR. Aucune désactivation globale ni assimilation d’un test absent à une réussite.

Les [protections GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) du dépôt privé exigent un forfait compatible. Une [approbation formelle](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/about-pull-request-reviews) par l’auteur de sa propre PR est impossible. Même si Maxime est auteur, conserver son commentaire explicite et le contrôle manuel de LM-053. Si GitHub impose une autre approbation, obtenir aussi celle d’un tiers habilité.

Après accord de Maxime, réutiliser les cartes techniques existantes et prévoir une carte distincte par outil manquant, avec installation, configuration, essais et critères de validation. LM-057 précède LM-058. Aucun nouveau déclencheur Codex ni synchronisation avec Trello.
