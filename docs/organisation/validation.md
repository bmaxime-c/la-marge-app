# Relire et valider

## Avant le développement

Après accord de Maxime sur le périmètre, examiner les cinq axes de [D08](../produit/decisions.md) avec les [contrôles par type de changement](../technique/controles-pr.md) et la [grille commune](../../AGENTS.md#points-à-vérifier-et-preuves-attendues). Pour chaque impact, prévoir un scénario, le résultat attendu et une preuve vérifiable. Inclure les effets indirects, par exemple un prénom qui apparaît dans un journal après une erreur. La qualité du code, les tests et la documentation complètent cette analyse pour toute PR.

Tout ajout, retrait, changement de type ou traitement de données impose d’examiner leur pérennité. Vérifier qu’un export complet reste possible à tout moment et que sa copie locale est exploitable hors application après déchiffrement si nécessaire. Après une panne, toute ancienne sauvegarde valide doit rester restaurable malgré les évolutions du modèle. Les données enregistrées suivent la même règle : l’application doit rester [utilisable avec des données pas encore à jour](../../AGENTS.md#garder-les-données-existantes-utilisables). Tester chaque format concerné sur des données fictives et comparer les contenus, documents, liens et historiques avant et après restauration.

## Avant la PR

Comparer le diff au périmètre approuvé. Vérifier les critères un à un et lancer `npm run check`. Pour une modification documentaire, contrôler aussi les liens, l’exactitude des commandes et l’absence de secrets. Pour les écrans, vérifier le clavier, la largeur de 400 px et les thèmes. Utiliser des exemples fictifs.

## Dans la PR

Indiquer la carte ou la demande documentaire, le commit de départ, le comportement attendu, les étapes de reproduction et les résultats obtenus. Distinguer tests réussis, échecs et essais non exécutés. Joindre le lien du résumé de la [prévisualisation](#prévisualisation) du dernier commit et préciser ses limites.

Compléter le [bilan de la PR](../../.github/pull_request_template.md) sur le dernier commit. Pour chaque domaine, joindre une preuve expurgée ou un lien vers le résultat. Réserver « sans objet » aux domaines sans impact et expliquer pourquoi. Un essai applicable impossible à exécuter reste « non testé ». Si un contrôle obligatoire échoue ou manque, préciser le blocage et suspendre la fusion, même si la compilation réussit.

Lier la PR à la carte avec `Closes #numéro`. Consulter le bilan commun avant toute relance pour éviter les doublons. Rejouer les tests après correction et soumettre de nouveau à la relecture.

### Contrôle UX

À chaque ouverture, réouverture, modification de la description ou envoi sur la PR, le [contrôle UX](../../.github/workflows/ux.yml) lit le [référentiel](../design/principes-ux.md) et les verdicts de la description. Il attend les résultats du même SHA pour ESLint et Vitest dans `check`, puis Playwright et les analyses intégrées à ses parcours dans `clavier`. Il ne relance aucun de ces outils. Si un résultat tarde, vérifier les journaux puis relancer le contrôle UX une fois les deux résultats disponibles. Le contrôle avant fusion relit aussi la description et le référentiel du commit. Un verdict sans preuve pertinente, une observation humaine attendue mais absente ou un échec bloque la décision.

## Après la décision humaine

Attendre l’accord explicite du responsable avant fusion et validation. Vérifier la version intégrée et les liens de documentation. En fin d’étape fonctionnelle, faire essayer le parcours à un enseignant et consigner son retour avant de poursuivre.

## Essai de la grille de revue

Appliquer les [consignes communes](../../AGENTS.md#review-guidelines) aux deux changements fictifs suivants, même si le contrôle de compilation est vert. Ces extraits servent à une revue sur papier, sans données réelles ni activation du service.

1. **Journalisation.** Dans le fichier fictif `journal.ts`, ligne 12, la PR remplace un événement technique par `console.info("présence", eleve.prenom)`. Simuler la saisie du prénom fictif « Test-A ». La revue doit signaler que le journal expose l’identité de l’élève. Proposer de conserver uniquement l’événement technique et de vérifier que le prénom est absent des arguments enregistrés.
2. **Restauration.** Dans le fichier fictif `import.ts`, ligne 8, la PR introduit `if (archive.version !== 2) throw new Error("Format refusé")`. Une sauvegarde valide de version 1 auparavant acceptée est désormais refusée. La revue doit signaler la perte de compatibilité et proposer une conversion avant validation et remplacement des données. Rejouer la restauration des deux versions et comparer les séances, documents et liens. Une archive invalide doit laisser le cahier intact.

Dans les deux cas, attendre un avis bloquant avec emplacement et preuve tirée du diff. Marquer les essais d’exécution non réalisés. Une fois les deux défauts corrigés sur le papier, vérifier que les preuves d’exécution manquantes restent visibles dans le bilan.

## Contrôle avant fusion sur main

Une seule [revue commune](../../AGENTS.md#review-guidelines) par PR et par commit de tête. Le contrôle ci-dessous ne déclenche aucune analyse.

### Ce que GitHub impose

Le dépôt est public depuis le 29 décembre 2026. La règle « Protection de main » s’applique à tous, y compris à Maxime, sans contournement.

- Passer par une PR à jour avec `main`, toutes discussions résolues. Suppression et réécriture de `main` interdites.
- Obtenir les contrôles `check`, `clavier`, `ux`, `preview`, `supabase-local`, `base-preview` (à ajouter à la règle par Maxime) et `revue` au vert, et une analyse CodeQL sans alerte de sécurité haute ou critique ni erreur.
- Obtenir l’approbation de Maxime, [propriétaire du code](../../.github/CODEOWNERS), sur le dernier commit. Un nouvel envoi l’annule. Le [compte de l’agent](#compte-de-lagent) rend cette approbation possible.
- Fusionner avec **Squash and merge**, l’historique de `main` étant linéaire.

Le statut `revue` réunit les conditions que les autres contrôles ne couvrent pas, dont la revue Claude, Snyk et les discussions. Il est publié sur chaque PR par le [contrôle de fusion](../../.github/workflows/revue.yml).

### Compte de l’agent

L’agent travaille avec `la-marge-agent`, un [compte machine GitHub](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#3-account-requirements) distinct, invité comme collaborateur sans droit d’administration. Il ouvre les PR et ne peut pas approuver les siennes. Maxime garde son compte personnel, seul administrateur, et approuve depuis GitHub.

1. Créer le compte machine avec une adresse dédiée et la double authentification, puis l’inviter sur le dépôt.
2. Relier Claude à ce compte et garder l’application Claude installée sur le compte de Maxime, propriétaire du dépôt. Vérifier dans chaque session que `gh api user --jq .login` renvoie `la-marge-agent`. Une session liée au compte de Maxime garde ses droits et pourrait approuver à sa place.
3. Ouvrir une PR d’essai avec ce compte. Vérifier l’auteur, la revue Claude et la prévisualisation Vercel.
4. Dans la règle de `main`, exiger une approbation et celle des propriétaires du code.

Conséquence : une PR ouverte par Maxime ne peut plus être fusionnée, car [son auteur ne peut pas l’approuver](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/about-pull-request-reviews). Demander à l’agent de l’ouvrir. Ces étapes sont réalisées depuis le 29 décembre 2026.

### Fonctionnement attendu

Le workflow [Revue Claude](../../.github/workflows/revue-claude.yml) relit le dernier commit de chaque PR dès que le contrôle `check` réussit, à l’ouverture puis à chaque envoi. Un commit déjà relu ne l’est pas une seconde fois. Il ignore les brouillons et les PR externes. Aucune revue automatique sur une branche sans PR ouverte.

Claude applique la [grille commune](../../AGENTS.md#review-guidelines) avec les consignes de `main`. Il lit le diff et les fichiers de la PR sans les exécuter et n’a aucun outil d’écriture. Un script vérifie que les sept domaines ont un verdict, puis publie la revue sur la PR, rattachée au commit relu.

La revue consomme le quota de l’abonnement Claude de Maxime, partagé avec ses autres usages. Le jeton se trouve dans le secret Actions `CLAUDE_CODE_OAUTH_TOKEN`. Le créer avec `claude setup-token` sur un poste où Claude Code est installé et ne jamais le coller dans une conversation. Garder les dépenses supplémentaires désactivées et ne pas définir de clé d’API, qui serait facturée à l’usage.

### Si la revue manque

Ouvrir **Actions → Revue Claude** et lire l’erreur. Vérifier le secret, son expiration et le quota. Le workflow ne démarre pas si `check` a échoué. Après correction, choisir **Run workflow** et saisir le numéro de la PR. Une panne de cette revue n’apparaît pas dans les contrôles de la PR, seul le statut `revue` indique qu’elle manque. Si plusieurs revues portent sur le même commit, une anomalie signalée par l’une d’elles reste bloquante.

### Statut « revue »

Le [contrôle de fusion](../../.github/workflows/revue.yml) exécute `node scripts/revue.mjs --publier` à chaque envoi, modification de description, commentaire, fin de contrôle ou résultat Snyk. GitHub [bloque `pull_request_target`](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target) sur les dépôts publics. Conserver cette protection et s’appuyer sur la fin des autres workflows. Il utilise toujours le workflow et le script de `main`, jamais ceux de la PR, et réévalue toutes les PR ouvertes. Une PR qui modifie ce script est donc jugée par l’ancienne version. Résoudre une discussion ne le relance pas. Au besoin, utiliser **Actions → Contrôle de fusion → Run workflow**.

Pour une vérification manuelle sans écriture, exécuter `node scripts/revue.mjs 43` depuis une copie de confiance dans le cloud (Node 24 et GitHub CLI authentifié avec lecture du dépôt, des contrôles, PR et commentaires) en remplaçant 43 par le numéro de PR. Ne jamais exécuter le script d’une branche non vérifiée avec des droits privilégiés.

- Le script vérifie le dernier commit d’une PR ouverte vers main, le contrôle Actions `check`, l’analyse [CodeQL](../technique/securite.md#analyse-codeql) du code, le [statut natif de Snyk](../technique/securite.md#intégration-native-snyk) pour les dépendances, les verdicts UX, les autres tâches Actions visibles, les discussions non résolues et la revue Claude. Celle-ci doit porter sur le SHA et ne contenir aucune anomalie bloquante. Il n’écrit que le statut `revue`, en attente tant qu’un point reste ouvert et en erreur si l’évaluation échoue. Une réaction ou un commentaire isolé ne prouve pas quelle révision a été analysée.
- Lire les conclusions de la revue et les résultats de chaque domaine. « publiée » indique la présence d’une revue, pas son approbation. Vérifier manuellement les retours hors discussions, les contrôles absents et les preuves. Si un résultat manque, est périmé ou signale un défaut, suspendre la fusion, corriger puis contrôler le nouveau commit.
- Maxime donne son accord avec **Approve**, sans commentaire particulier. Pour une exception seulement, il publie un commentaire GitHub distinct contenant uniquement la formule indiquée, avec le SHA complet à la place de SHA. Uniquement si le quota est épuisé, `Dérogation Claude SHA quota épuisé` dispense de cette revue sans la déclarer réussie. Pour un faux positif, motiver d’abord la décision dans un commentaire, puis publier `Anomalies écartées SHA`. `Preuve TDD validée SHA` accepte une preuve TDD alternative. Aucune formule ne remplace l’approbation. Vérifier l’auteur et le contexte. **Limite connue** — Un workflow modifié dans une PR pourrait imiter un statut ou une revue. Examiner toute modification de `.github/` et de `scripts/` avant d’approuver. Un agent n’approuve jamais et ne publie jamais ces formules.
- Toute erreur, sortie non nulle ou ambiguïté suspend la fusion. Un statut vert ne juge pas la qualité des preuves. Vérifier à nouveau le SHA et les décisions dans GitHub juste avant de fusionner. Aucun outil ne fusionne automatiquement.

Pour rejouer les simulations sans compte ni réseau, lancer `npm test -- scripts/revue.test.mjs`. Reprendre ces scénarios lors du bilan périodique LM-045.

## Prévisualisation

Les aperçus Vercel emploient la base de test partagée. Vérifier d’abord le contrôle **base-preview** de la PR. S’il est rouge, son message nomme la PR qui occupe la base ou signale un reste : attendre sa fusion puis mettre la branche à jour avec `main`, ou [remettre la base à zéro](../technique/supabase-auth.md#base-de-test-des-aperçus). Ne pas faire la recette tant que l’aperçu annonce que la base n’est pas à jour.

Dans la PR, ouvrir **Checks → Prévisualisation → preview**, puis le résumé de l’exécution. Vérifier le SHA, télécharger **Application** et ouvrir le fichier HTML dans Chrome ou Edge. Si la branche contient la page fictive, **Recette** donne un second fichier indépendant. Pour un nouvel envoi, reprendre les liens du dernier commit. Après expiration, relancer le workflow sur cette révision. Une ancienne PR doit d’abord intégrer la version du dépôt contenant le workflow.

Le [workflow](../../.github/workflows/preview.yml) s’exécute à l’ouverture, à la réouverture et à chaque nouvel envoi sur la PR. GitHub conserve les fichiers sept jours. Le dépôt étant public, tout utilisateur connecté à GitHub peut les télécharger. Une copie téléchargée peut subsister au-delà de cette période. Ouvrir uniquement une révision de confiance, employer des données fictives et ne jamais saisir de données réelles dans une prévisualisation. Surveiller les quotas gratuits de calcul et de stockage.

Pour reproduire, utiliser Node 24, `npm ci` et `npm run preview`. Les fichiers de `dist-preview` embarquent scripts et styles. Les ressources externes, les fichiers de `public`, l’authentification distante et les fonctions qui exigent un serveur HTTPS ne sont pas garantis en local. Vérifier ces besoins à chaque évolution. La compilation de production et ses mesures de performance restent distinctes. Les liens GitHub servent au téléchargement et ne publient aucun site public.
