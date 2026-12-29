# Vérifier le clavier avec Playwright

À chaque ouverture, réouverture et mise à jour de PR, [clavier](../../.github/workflows/clavier.yml) utilise Chrome et Edge fournis par Ubuntu 24.04 sur GitHub Actions. Respecter les [quotas et règles de fusion](controles-pr.md). Aucun service de test externe ni artefact supplémentaire. Un navigateur manquant, un échec ou un contrôle absent suspend la fusion selon [la procédure commune](../organisation/validation.md#contrôle-avant-fusion-sur-main). Le script de revue reste indicatif.

## Reproduire dans un environnement isolé

Avec Node 24, Chrome stable et Edge stable installés, depuis la racine du dépôt, exécuter les commandes suivantes.

```sh
npm ci
npm ci --prefix e2e
node_modules/.bin/tsc -p e2e
npm test --prefix e2e
```

Playwright lance deux serveurs locaux. Le port 4173 sert le produit compilé et le port 4174 sert uniquement la page de recette Mantine compilée par `npm run build:recette` dans `e2e/recette/dist`. Garder ces deux ports libres. La page fictive ne fait partie ni du livrable de production ni du parcours métier.

À 400 px en clair et sombre, ouvrir « Reporter la séance » avec Entrée. Tester Tab et Maj+Tab, vérifier le message de destination vide, fermer avec Échap et retrouver le déclencheur. Rouvrir et saisir « Vendredi ». Fermer puis rouvrir, vérifier la conservation du champ et afficher la simulation. À 320 px, vérifier que le dialogue tient en largeur et que sa fermeture reste accessible. Pour reproduire une perte de focus dans une copie jetable, ajouter `returnFocus={false}` au composant Modal et vérifier que le test échoue avant de rétablir le comportement par défaut.

## Exploiter les résultats

Lire dans le résumé Actions la révision, le navigateur, le scénario, la préférence, le résultat et l’étape en défaut. Utiliser uniquement les libellés fixes et les diagnostics expurgés. Rejouer localement avec des données fictives pour obtenir le détail. Ne pas publier de trace brute, capture, requête ou valeur saisie. Joindre au [bilan commun](../../AGENTS.md#bilan-commun) le lien du résultat, l’élément, le critère, la reproduction, l’attendu, le constat, la correction et le nouvel essai. Traiter un défaut de retour du focus comme bloquant.

Dès livraison des écrans, ajouter des tests `*.pw.ts` sur les [parcours prioritaires](../design/accessibilite.md#deux-parcours-prioritaires) avec la journée fictive, le déplacement sans souris, les erreurs, la confirmation et l’annulation. Vérifier manuellement au lecteur d’écran le nom du dialogue, la destination du focus, le sens et l’ordre des annonces d’erreur et de confirmation. Ces essais restent à faire.

## Analyser chaque état avec axe-core

Le job clavier utilise le SHA de tête de la PR. Le [contrôle axe](../../e2e/axe.ts) attend les polices après chaque état vérifié par Playwright. Il sélectionne les règles WCAG 2.0, 2.1 et 2.2 A et AA et active explicitement `target-size` (2.5.8). Chrome et Edge analysent chacun l’accueil réel, le dialogue fictif ouvert avec destination vide, son erreur, sa fermeture et la simulation après reprise, sous les deux préférences. Le rapporteur CI bloque si une combinaison attendue manque, même si d’autres analyses sont répétées. Les futurs états vides et erreurs métier devront appeler `analyser` après une assertion sur leur rendu effectif.

Pour reproduire une violation, retirer dans la copie de test le libellé de `#destination` et relancer Playwright. Attendre « Violation · label · wcag412 · #destination » dans le dialogue ouvert. Rétablir le libellé associé au champ et vérifier le retour au vert. Le résumé ne conserve que des sélecteurs fixes autorisés ou le rang du nœud dans la règle. Pour retrouver un autre sélecteur, rejouer sur une copie fictive et examiner localement la cible du nœud correspondant, sans partager le DOM.

Une violation, une analyse absente ou un résultat « À vérifier » suspend la fusion. Pour ce dernier, reproduire l’état et contrôler manuellement le critère signalé, par exemple mesurer les contrastes. Consigner le verdict et les preuves, traiter les [faux positifs](controles-pr.md#décider-et-corriger) avec Maxime et rejouer le contrôle sans désactivation globale. Une analyse verte ne démontre pas la conformité complète.

## Croiser le survol et le focus

Pour chaque aide qui apparaît au survol ou au focus, écrire un test de
transition avant livraison. Le [cas LM-078](https://github.com/bmaxime-c/la-marge/pull/64#discussion_r5076249277)
illustre la limite des contrôles isolés. Les analyses axe examinaient le
compte au repos. Les essais séparés fermaient l’aide avec Échap avant de
changer de mode. Aucun ne vérifiait sa persistance pendant ce changement.

Reprendre les scénarios « Infobulle » de [auth.pw.ts](../../e2e/auth.pw.ts)
dans les thèmes clair et sombre. Lancer depuis la racine du dépôt
`npm test --prefix e2e -- --grep Infobulle` avec les navigateurs de la recette.

1. Atteindre le bouton par Tab, le survoler, puis survoler l’aide elle-même.
   Déplacer le pointeur hors des deux. Vérifier le focus du bouton et la
   visibilité effective de son aide. Quitter ensuite le bouton au clavier
   pour vérifier la disparition.
2. Survoler le bouton et lui donner le focus. Passer par Maj+Tab à une
   commande sans infobulle, sans déplacer la souris. Vérifier le nouveau
   focus et la persistance de la première aide. Quitter la zone et vérifier
   sa disparition.
3. Activer les deux modes puis presser Échap. L’aide disparaît sans changer
   le focus ni fermer le menu. Éloigner le pointeur et vérifier qu’elle ne
   revient pas spontanément.

Cibler l’aide visible du bouton concerné. Le texte de description destiné
au lecteur d’écran peut rester présent dans le DOM même après sa fermeture.
Conserver les tests de description accessible et les analyses axe en complément.
