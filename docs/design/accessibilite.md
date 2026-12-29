# Vérifier l’accessibilité des parcours

Viser la conformité aux [WCAG 2.2 niveau AA](https://www.w3.org/TR/WCAG22/) dès le premier écran. À chaque PR et après correction, recenser les parcours affectés, y compris par un changement de composant partagé. Pour chaque critère A et AA du [référentiel W3C](https://www.w3.org/WAI/WCAG22/quickref/), indiquer la couverture automatique, les vérifications humaines nécessaires ou la raison de son inapplicabilité. Les priorités suivantes ne couvrent pas seules tout le référentiel.

Avant diffusion, faire déterminer séparément l’applicabilité du [RGAA](https://accessibilite.numerique.gouv.fr/obligations/) selon l’organisme responsable et le service proposé. Consigner le périmètre, la version applicable et les obligations éventuelles. Cette question reste ouverte.

## Critères et preuves par état

Tester les deux thèmes, du chargement à la confirmation, y compris liste vide, dialogue, erreur et reprise lorsqu’ils existent. Prévoir dans GitHub Actions, sans surcoût, une analyse des composants React avec ESLint et jsx-a11y ainsi que des tests d’interaction avec Playwright. Suivre le [contrôle axe-core dans Playwright](../technique/playwright.md#analyser-chaque-état-avec-axe-core) après chaque étape pertinente. Inclure les règles A et AA applicables de WCAG 2.0, 2.1 et 2.2, y compris celles à activer explicitement.

| Critères prioritaires | Preuve reproductible attendue | Essai humain complémentaire |
| --- | --- | --- |
| Structure, noms et états (1.3.1, 2.5.3, 4.1.2) | Vérifier titres, associations champ-libellé, noms, rôles et états. Conserver les résultats du rendu et du contrôle statique. | Identifier le jour, l’heure, le statut et les actions au lecteur d’écran sans déduire leur sens de la position. |
| Clavier et focus (2.1.1, 2.1.2, 2.4.3, 2.4.7, 2.4.11) | Relever l’élément actif à chaque étape. Un dialogue modal reçoit et contient le focus. Échap ferme le dialogue et rend le focus au déclencheur ou à son successeur logique. | Parcourir sans souris dans les deux sens, sans piège ni perte de saisie. Vérifier l’ordre et la visibilité du focus, y compris sous les en-têtes fixes. |
| [Contenu au survol ou au focus (1.4.13)](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html) | Pour toute nouvelle aide, [tester les deux ordres de retrait](../technique/playwright.md#croiser-le-survol-et-le-focus), le passage du pointeur sur l’aide et Échap. | Avec agrandissement, déplacer le pointeur sur le texte pour le lire. Fermer l’aide sans déplacer le pointeur ni perdre le focus. |
| Déplacement (2.1.1, 2.5.7) | Comparer l’effet du glisser-déposer et celui de la commande de déplacement, y compris après annulation. | Réussir au clavier puis avec des clics simples sans glisser. Vérifier aussi les cibles de 44 px du projet. |
| Couleur et contraste (1.4.1, 1.4.3, 1.4.11) | Relever les rapports mesurés. Viser au minimum 4,5:1 pour le texte courant, 3:1 pour le grand texte et les indices visuels requis des contrôles actifs. | Examiner les fonds complexes, le focus et les états de survol. Comprendre erreurs et statuts sans la couleur. |
| Agrandissement et réagencement (1.4.4, 1.4.10) | Vérifier séparément la largeur projet de 400 px et le réagencement à 320 px CSS. Relever les débordements. | À 200 % de zoom, conserver contenus et actions. À 320 px CSS, éviter le défilement dans deux directions sauf contenu nécessitant réellement deux dimensions. Justifier chaque exception. |
| Erreurs et confirmations (3.3.1, 3.3.2, 3.3.3, 4.1.3) | Contrôler le lien de l’erreur au champ, les consignes et la mise à jour des messages de statut. | Relever les annonces entendues. L’utilisateur comprend quoi corriger, conserve ses valeurs et distingue attente, succès et échec. |

## Deux parcours prioritaires

Sur Windows, retenir **Chrome avec NVDA** et **Edge avec le Narrateur**, en versions stables. Pour chaque combinaison, noter les versions exactes, la suite de touches et les annonces entendues. Maxime réalise ou fait réaliser les essais humains. Une simulation du navigateur ne prouve pas le résultat vocal.

1. **Journée.** Avec la [séance fictive A](../produit/parcours-utilisateurs.md), faire varier l’horloge avant, pendant et après le cours. Vérifier les libellés de statut, consulter les détails, changer de jour au clavier puis revenir sans perdre ses repères.
2. **Déplacement.** Depuis un espace autorisé, ouvrir « Déplacer » au clavier. Essayer une destination incompatible, vérifier l’explication annoncée et l’absence de mutation. Choisir un créneau de lecture compatible, lire l’aperçu puis confirmer. Entendre le nom de la séance, le nouveau jour et l’heure. Annuler et vérifier l’annonce, le focus et le rétablissement de l’ordre, des horaires et des liens initiaux.

## Vérifier le dispositif et décider

Lors de l’intégration des outils, introduire séparément sur un exemple fictif un champ texte sans nom accessible, puis une fermeture de dialogue qui laisse le focus sur le corps de page. Attendre une violation axe-core pour le champ et un échec de l’assertion Playwright sur le focus. Vérifier que chacun suspend la fusion. Associer un libellé visible au champ, restaurer le focus, rejouer les deux essais et conserver les résultats avant et après correction.

Claude Code joint au [bilan commun](../../AGENTS.md#bilan-commun) le SHA, la date et, par état, le thème, l’environnement, le critère, le verdict et un lien vers la preuve expurgée. Pour un obstacle, préciser écran, élément, reproduction, attendu, constat, impact et correction. Examiner manuellement tout résultat incertain. Un parcours inaccessible, une vérification obligatoire absente ou un échec suspend la fusion selon les [règles communes](../technique/controles-pr.md). Rejouer après correction sur le dernier commit. Aucun score automatique ne certifie la conformité.
