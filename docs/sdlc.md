# Cycle de développement de La Marge

Dans une session Claude Code, l’agent effectue les transitions sur le [tableau La Marge](https://trello.com/b/vKFibZF1/la-marge) avec le connecteur Trello. Le déclenchement sans intervention humaine relève de la [carte 63](https://trello.com/c/Bi3NRnr6). Son déploiement ne conditionne pas le suivi manuel.

## Étapes et conditions de passage

| Étape visée | Quand et comment y passer |
|---|---|
| Backlog | La carte attend le début de l’affinage. |
| En cours d’affinage | Sur demande d’affinage, suivre [`/affiner-carte`](../.claude/skills/affiner-carte/SKILL.md). Depuis « Backlog », déplacer la carte sans demander de confirmation. Si elle est déjà « En cours d’affinage », reprendre directement. Demander confirmation avant de rouvrir une carte déjà avancée. |
| Prête | Consigner le périmètre, les exclusions, les critères observables et l’impact sur la journée témoin. Résoudre toutes les questions et contradictions. Obtenir et consigner l’approbation explicite de Maxime sur cette version. |
| En cours | Sur demande de réalisation, suivre [`/developper-carte`](../.claude/skills/developper-carte/SKILL.md) et vérifier les preuves de « Prête » et les dépendances. Déplacer la carte et vérifier la destination avant toute exécution. Pour un changement du dépôt, travailler sur une branche dédiée et la lier à la carte. |
| En relecture | Relier la carte et la PR, vérifier les contrôles de livraison sur le dernier commit et joindre résultats, limites et recette. En cas de correction demandée, revenir en « En cours », corriger, rejouer les contrôles puis soumettre à nouveau. |
| Validée | Appliquer les [contrôles avant fusion](organisation/validation.md#contrôle-avant-fusion-sur-main). Vérifier l’accord explicite de Maxime pour le dernier commit et la fusion effective sur GitHub avant de déplacer la carte. |

### Sans modification du dépôt

Pour une décision ou une recette entièrement consignée dans Trello, conserver les mêmes étapes jusqu’à « En cours » inclus. Avant « En relecture », inscrire un bilan daté par critère avec attendu, constat, preuve et limites. Une correction suit le même retour en « En cours ». Passer en « Validée » seulement après vérification des critères et accord final explicite de Maxime sur le bilan. L’accord sur le périmètre reste distinct.

Expliquer sur la carte pourquoi les cases relatives à la branche, à la PR et à la fusion restent décochées. Toute modification du dépôt, documentation comprise, suit le parcours avec PR.

### Vérifier chaque transition

1. Relire le tableau, la liste, la description, les commentaires et la checklist. Comparer les preuves à la version courante. Une modification de fond, même un retrait de périmètre, exige un nouvel accord. Conserver l’historique et retirer les coches devenues injustifiées.
2. Si la carte est déjà à l’étape attendue, vérifier ses prérequis et reprendre sans dupliquer les preuves. Si l’état est inattendu, qu’une question reste ouverte ou qu’une preuve manque, suspendre la transition et signaler le motif. Ne pas sauter d’étape ni rouvrir automatiquement une carte.
3. Déplacer la carte avec le connecteur puis la relire. En cas d’erreur, vérifier l’état avant toute nouvelle tentative. Si Trello est inaccessible ou la destination invérifiable, signaler la dernière liste confirmée et suspendre le travail dépendant de cette transition.

**Cartes déjà engagées** — À la prochaine reprise, comparer la liste réelle aux preuves disponibles. Si une transition a été oubliée, consigner l’écart et régulariser les étapes justifiées dans l’ordre, sans antidater les actions ni rejouer les essais déjà prouvés. Ne pas déplacer les autres cartes du tableau.

## Suivi sur la carte

En entretien manuel, seul le déplacement initial vers « En cours d’affinage » peut précéder les questions dans Claude Code. Si Maxime demande de poursuivre dans Trello, y reporter les questions ouvertes et appliquer « Réponse attendue » si disponible. Retirer cette étiquette après résolution. Dans le flux automatique, signaler directement le blocage sur la carte avec cette étiquette.

La carte contient une checklist « SDLC » avec les preuves suivantes.

- [ ] Règles du dépôt et comportement existant vérifiés
- [ ] Questions closes et réponses reportées dans la carte
- [ ] Périmètre, exclusions et critères approuvés
- [ ] Branche dédiée liée
- [ ] PR liée et contrôles vérifiés
- [ ] PR approuvée par Maxime dans GitHub
- [ ] Fusion confirmée

Réutiliser la checklist existante et cocher seulement les éléments prouvés. Conserver la date, la version, la preuve et l’auteur de chaque décision. Le futur service vérifiera ces éléments et tiendra le journal des transitions.

## Répondre depuis Trello ou le chat

Dans le flux automatique cible, chaque question apparaît sur la carte avec un identifiant stable comme `Q-03`. Avec la commande manuelle `/affiner-carte`, le lot de questions est posé d’abord dans le chat Claude Code. Les décisions confirmées sont reportées sur la carte. Les questions ouvertes sont publiées en commentaire si l’utilisateur demande de poursuivre dans Trello. Une réponse peut arriver sous forme de commentaire Trello ou de message dans une conversation reliée à cette carte. Le pont chat doit transmettre au service l’identité du répondant, la carte, la question et la réponse. Si plusieurs questions correspondent au message, demander laquelle est visée.

Les deux canaux utilisent la même opération d’enregistrement. La décision et sa source sont visibles sur la carte, avec un lien lorsque le canal le permet. L’agent reprend l’entretien à partir de cet état et intègre la réponse dans le ticket. Une réponse partielle laisse la question ouverte et précise ce qui manque. Deux réponses incompatibles rouvrent la question pour arbitrage. L’approbation du périmètre, sur la carte, et celle de la PR, dans GitHub, restent deux décisions explicites.

## Automatisation prévue

Un service reçoit les événements Trello, notamment l’entrée dans une liste et l’ajout d’un commentaire. Il lit le dépôt au commit identifié, exécute le skill pour l’affinage et persiste l’état par identifiant de carte. Il reçoit aussi les réponses du pont chat et les preuves GitHub nécessaires aux étapes de développement.

Avant toute transition, le service vérifie que l’étape précédente est terminée, que ses preuves correspondent à la version pertinente et qu’aucune question n’est ouverte. Une modification de fond du ticket invalide l’approbation du périmètre et impose une nouvelle validation. Une mise à jour de la PR après approbation impose une nouvelle approbation dans GitHub.

Un membre Trello autorisé peut déplacer une carte manuellement. Le service doit refuser tout démarrage sur la seule foi de la liste et rétablir la dernière liste valide si un déplacement contourne les conditions. Pour éviter qu’un déplacement déclenche du travail avant sa correction, les automatisations qui lancent le développement doivent passer par le service. Côté GitHub, la [protection de `main` et le statut `revue`](organisation/validation.md#contrôle-avant-fusion-sur-main) contrôlent déjà les preuves de la PR. Ils ne vérifient ni la liste Trello ni l’accord sur le périmètre, qui reposent encore sur la discipline de l’agent.

Le service déduplique les événements, traite les mises à jour d’une carte dans l’ordre et relit son état avant chaque action. Une panne ou une preuve indisponible suspend la transition. La reprise réconcilie la carte, l’état du service et les preuves GitHub.

## Faire évoluer le processus

Versionner ce document, les règles de transition et la version du skill dans le dépôt. Référencer le document depuis le tableau lorsque le pilote est activé. Toute modification des conditions de passage fait l’objet d’une PR et précise son effet sur les cartes déjà engagées.

Pour valider le pilote automatique sur une carte de test isolée, vérifier le déclenchement sans prompt, la publication d’une question, une réponse dans chaque canal, la reprise après réponse, le refus d’un saut d’étape et l’invalidation d’une approbation après modification. Vérifier aussi qu’un même événement reçu deux fois ne crée ni question ni décision en double.
