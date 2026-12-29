## Carte et périmètre approuvé

`Closes #numéro` de la carte ou demande documentaire, périmètre et exclusions.

Commit de départ et dépendances éventuelles.

## Comment reproduire et vérifier

Indiquer les étapes, le résultat attendu et les limites connues.

## Journée témoin

Lier les étapes actualisées dans `docs/produit/parcours-utilisateurs.md` et les essais correspondants. Vérifier que les résultats observés concordent avec les scénarios de la carte. Si le parcours reste inchangé, expliquer pourquoi.

## Tests et non-régression

Relier chaque critère à son test. Donner l’état initial, les commandes, l’assertion en échec sur la référence puis sa réussite, et le bilan de la suite complète. Expliquer toute absence de rejeu, joindre la preuve alternative et sa validation si nécessaire.

## Vérification UX

Remplacer le SHA et compléter chaque ligne selon le [référentiel](https://github.com/bmaxime-c/la-marge-app/blob/main/docs/design/principes-ux.md). Employer « réussi », « échec », « non testé » ou « sans objet ». Donner la preuve ou le motif pour chaque règle.

UX-SHA <commit complet>

Règle | Verdict | Preuve ou motif
--- | --- | ---
UX-01 | |
UX-02 | |
UX-03 | |
UX-04 | |
UX-05 | |
UX-06 | |
UX-07 | |
UX-08 | |
UX-09 | |
UX-10 | |

## Bilan de la revue commune

Date, commit examiné et références consultées. Pour chaque domaine, citer les contrôles exécutés et lier leurs preuves.

Suivre la [grille de revue](https://github.com/bmaxime-c/la-marge-app/blob/main/AGENTS.md#review-guidelines). Indiquer « réussi », « échec », « non testé » ou « sans objet » avec justification. Préciser les essais manuels manquants.

| Domaine | Verdict | Impact du changement | Preuve ou justification | Reste à vérifier |
| --- | --- | --- | --- | --- |
| UX | | | | |
| Accessibilité | | | | |
| Sécurité | | | | |
| RGPD | | | | |
| Pérennité des données | | | | |
| Qualité du code et tests | | | | |
| Documentation | | | | |

Inclure le résultat de `npm run check` et des tests adaptés. Pour une interface, préciser les essais au clavier et à 400 px avec des données fictives.

## Avant fusion

Suspendre la fusion si un composant existant est refait sans justification (UX-10) ou si un contrôle obligatoire manque ou échoue. Attendre l’approbation GitHub de Maxime sur le dernier commit.

Appliquer le [contrôle du dernier commit](https://github.com/bmaxime-c/la-marge-app/blob/main/docs/organisation/validation.md#contrôle-avant-fusion-sur-main). Joindre le SHA et les liens vers la revue et les vérifications. Si Maxime accorde une dérogation pour quota épuisé, distinguer sa décision de son approbation.
