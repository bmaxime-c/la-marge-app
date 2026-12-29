# Stratégie de vérification

Le test de rendu initial vérifie seulement la page de démarrage. Les [scénarios de recette du § 11](../produit/cahier-des-charges.md#11-scénarios-de-recette) décrivent des tests à écrire lors des développements correspondants.

| Scénarios | Couverture attendue |
| --- | --- |
| S1 à S7 | Affectation, deux reports, reprise, événement et rétablissement exact, sur A, B, C et cinq créneaux |
| S8 et S9 | Horloge contrôlée, débordement de cinq minutes, reprise à 10 h 20 |
| S10 et S11 | Génération sur deux jours et personnalisation isolée |
| S12 | Trois tours de dix minutes sur trente minutes |
| S13 | Modification de grille sans réécrire aujourd’hui ni le passé |
| S14 | Annulation fidèle d’une suppression |
| S15 | Réponse IA invalide ou refusée sans perte des pages ni de la demande |

Ajouter des cas limites sur les changements de période, les progressions épuisées, les séances ajoutées en cours de journée et les exceptions de présence. Tester la stabilité du réalisé après modification d’un modèle.

Pour les écrans, dérouler la [journée témoin](../produit/parcours-utilisateurs.md) avec deux sessions distinctes et des données fictives. Pour chaque export, ouvrir le fichier dans le logiciel cible. Distinguer une validation de structure IWB d’un essai réel dans ActivInspire. Indiquer clairement les vérifications impossibles dans le cloud.

## Cycle de développement

Appliquer le [cycle TDD](../../AGENTS.md#tdd-obligatoire-avant-toute-implémentation) dès le premier critère. Partir de `npm ci` et `npm test`. Décrire les cas limites et erreurs, isoler les dépendances, fixer l’horloge si nécessaire et utiliser des données fictives. Pour chaque évolution, inclure les tests dans la même PR. Pour une correction, reproduire d’abord le défaut. Par exemple, un report doit déplacer les séances prévues et laisser la journée passée intacte.

Nommer les fichiers Vitest `*.test.ts`, `*.test.tsx` ou `*.test.mjs` près du code. Pour cibler un test, utiliser par exemple `npm test -- scripts/revue.test.mjs`. Terminer par `npm run check` sans filtre sur la dernière révision. Une suite vide, un test exclusif ou en échec font échouer le contrôle.

## Rejeu et décision

Dans une copie propre avec les changements commités, lancer `node scripts/tdd.mjs origin/main` après actualisation de la base. GitHub Actions utilise le SHA de base de la PR. Si le code JavaScript ou TypeScript de `src` ou `scripts` change, le rejeu extrait l’ancêtre commun dans un répertoire temporaire, y superpose les fichiers de tests modifiés et utilise les dépendances verrouillées de la PR. Il attend au moins un échec d’assertion, puis retrouve les mêmes tests réussis sur la révision proposée. Un import en erreur ou une suite vide ne démontre rien. La suite complète reste obligatoire, même après un échec de rejeu.

Dans le journal, comparer les assertions en échec aux critères, une par une. La revue Claude commune vérifie leur pertinence, la couverture de chaque règle et les modifications hors des chemins détectés. Un rouge sur un critère ne valide pas les autres. Le rejeu ne prouve ni l’ordre réel d’écriture ni la cause métier. Les PR limitées à la documentation ou aux tests conservent la suite complète sans rouge exigé.

Si le rejeu est impossible, par exemple pour une nouvelle API absente de la référence ou une refactorisation sans changement fonctionnel, joindre le diagnostic et une preuve alternative dans la PR. Inscrire deux lignes distinctes dans le message du dernier commit, par exemple :

```text
TDD-Motif: extraction à comportement constant
TDD-Preuve: tests de caractérisation identiques avant et après, résultats joints à la PR
```

Le contrôle signale alors le remplacement du rejeu. La suite complète reste exigée. Après examen, Maxime doit commenter `Preuve TDD validée <SHA complet>` sur la PR. Le [contrôle avant fusion](../organisation/validation.md#contrôle-avant-fusion-sur-main) vérifie cette décision, distincte de l’approbation de la PR dans GitHub. Renouveler la preuve sur tout nouveau commit concerné.

Les tests d’intégration de l’outil lui-même (`npm test -- scripts/tdd.integration.mjs`) créent des dépôts Git temporaires et exercent le CLI avec deux commits fictifs. Ils font partie de la suite complète. Ils contrôlent directement le rejeu sans être injectés comme tests unitaires dans la référence.
