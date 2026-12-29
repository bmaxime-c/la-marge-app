# Piloter La Marge dans Trello

Trello porte le besoin courant, les échanges et le statut des cartes. GitHub porte le code, la documentation durable, les tests et les PR. Utiliser le connecteur Trello autorisé. Sa disponibilité varie entre conversations. Ne pas recréer une synchronisation par workflow.

## Reprendre le tableau

Le tableau privé [La Marge](https://trello.com/b/vKFibZF1/la-marge) se trouve dans l’espace de travail de Maxime BLANC. Les [tickets GitHub 1 à 38](https://github.com/bmaxime-c/la-marge/issues) de l’ancien dépôt privé constituent la source initiale. La PR 39 ne fait pas partie du lot.

Dans une session connectée, vérifier le tableau privé « La Marge », son espace et les listes avant toute création. Pour reprendre la migration demandée, comparer les liens des tickets et les titres aux cartes existantes. Vérifier la première carte par relecture avant de poursuivre. Conserver les descriptions, questions, critères, références et liens sources. Préserver les ajouts manuels et les statuts existants. Contrôler une carte par ticket et conserver les tickets jusqu’à validation de la migration.

Si Trello est inaccessible, indiquer ce qui reste invérifiable. Pour une analyse, exploiter la documentation et le code disponibles sans annoncer de statut en temps réel. Pour un développement, obtenir le contenu et l’accord nécessaires à partir d’une source accessible.

## Cycle d’une carte

Appliquer les [conditions de passage du cycle SDLC](../sdlc.md#étapes-et-conditions-de-passage) à chaque demande, même en langage courant. Claude Code effectue et vérifie les déplacements pendant la session. Le déclenchement automatique est suivi séparément.

Pour une [recette ou décision sans modification du dépôt](../sdlc.md#sans-modification-du-dépôt), joindre le bilan et la décision finale à la carte. Pour une modification documentaire du dépôt, relier la PR comme pour le code.

## Modèle de description

- Identifiant stable et titre. Convention proposée pour les tickets importés, `LM-005` pour le ticket 5. Conserver un identifiant déjà adopté.
- Besoin de l’enseignant et exemple en situation.
- Dès l’affinage, repérer les étapes touchées dans la [journée témoin](../produit/parcours-utilisateurs.md). Pour chaque scénario ajouté ou modifié, décrire la situation initiale, les actions de l’enseignant et le résultat observable attendu. Signaler les étapes supprimées. Si le parcours reste inchangé, expliquer pourquoi en une phrase.
- Périmètre inclus, exclusions, questions et décisions.
- Critères observables, scénarios de recette et dépendances.
- Lien source, branche, PR, étapes d’essai, limites et décision du responsable.

Utiliser les étiquettes pour les thèmes ou étapes, les listes pour le statut. Relire la carte avant d’en modifier le contenu afin de conserver les précisions ajoutées par une autre personne.
