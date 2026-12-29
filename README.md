# La Marge

La Marge est un projet de cahier journal pour les enseignants du primaire. L’objectif est de préparer les séances une fois, puis d’adapter le planning aux imprévus de la classe sans perdre la trace de ce qui a été fait.

Par exemple, une séance de lecture commencée lundi peut se terminer mardi. Avant de confirmer, l’enseignant doit pouvoir voir quelles séances seront décalées. La journée de lundi conserve le détail du travail effectué.

**État du projet** — Le dépôt contient le socle technique et une page de démarrage. Le suivi fonctionnel est prévu dans Trello. Les [tickets initiaux](https://github.com/bmaxime-c/la-marge/issues) de l’ancien dépôt privé restent disponibles pour la migration.

## Reprendre le projet dans Claude Code

Lire les [consignes communes](AGENTS.md), puis la [mémoire du projet](docs/README.md). Pour une première visite, commencer par les [décisions](docs/produit/decisions.md) et la [journée témoin](docs/produit/parcours-utilisateurs.md).

## Choix techniques

- **TypeScript strict** pour exprimer les règles du calendrier, les statuts et les reports. Le futur moteur sera indépendant de l’interface et testable avec une date contrôlée.
- **React et Vite** pour construire progressivement des écrans interactifs et tester rapidement les parcours sur différentes largeurs.
- **Vitest** pour vérifier les règles à partir de scénarios reproductibles. Le premier test vérifie uniquement le rendu de la page de démarrage.

L’application cible les ordinateurs connectés à Internet. L’enseignant prépare ses supports et son emploi du temps sur son ordinateur personnel. Sur le poste partagé de l’école, il doit pouvoir ouvrir sa journée et projeter ses documents sans enregistrer ses identifiants. Un code à usage unique ou une validation par téléphone via QR code restent à étudier.

Le service pourra accueillir plusieurs enseignants. Un abonnement est envisagé. Le stockage et le serveur restent à choisir.

Aucun compte, service externe ou secret n’est nécessaire pour démarrer.

## Démarrer dans une session cloud

Dans le terminal cloud, depuis la racine du dépôt avec Node.js 24 et npm, exécuter les commandes suivantes. Le responsable peut travailler depuis son navigateur sans installation sur son ordinateur.

```sh
npm ci
npm run dev
```

Utiliser la prévisualisation cloud pour consulter le rendu. Le point d’entrée est `src/main.tsx` et le composant racine se trouve dans `src/App.tsx`.

| Commande | Résultat |
| --- | --- |
| `npm test` | Exécute les tests une fois |
| `npm run build` | Vérifie les types et produit le site dans `dist/` |
| `npm run check` | Lance les tests puis la compilation |

## Proposer une modification

1. Affiner une carte avec le responsable et attendre son accord sur les critères de réussite.
2. Partir de `main` sur une branche dédiée, par exemple `feat/LM-005-horaires`. Limiter la modification à la carte retenue.
3. Exécuter `npm run check`, ouvrir une pull request liée à la carte et décrire la vérification manuelle.
4. Attendre la relecture du code et l’accord explicite du responsable avant fusion. En fin d’étape, faire essayer le parcours par un enseignant avant de poursuivre.

Pour les écrans, vérifier le clavier, les thèmes clair et sombre, les cibles de 44 px et la lisibilité à 400 px. Annoncer la portée des modifications et permettre d’annuler une suppression.

## Confidentialité

Utiliser exclusivement des données fictives dans les essais, tickets et captures. Faire valider le cadre RGPD avant toute utilisation avec des données réelles. Ne publier aucun guide d’éditeur, document de classe ou secret. Une éventuelle IA restera facultative, sans liste d’élèves ni clé dans le navigateur.

## Licence

Tous droits réservés. Ce dépôt est public pour consultation uniquement et n’est pas open source. Toute utilisation, copie ou modification nécessite un accord écrit préalable. Voir la [licence](LICENSE).
