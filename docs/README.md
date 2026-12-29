# Mémoire de La Marge

Pour reprendre le projet dans une nouvelle tâche, commencer par les [décisions](produit/decisions.md) et la [journée témoin](produit/parcours-utilisateurs.md). Vérifier ensuite la carte et le code concernés. Une conversation ne reçoit pas automatiquement les échanges ni les modifications des autres.

## Où chercher ?

| Question | Référence |
| --- | --- |
| Que veut-on simplifier pour l’enseignant ? | [Vision](produit/vision.md) et [vocabulaire initial, § 2](produit/cahier-des-charges.md#2-vocabulaire) |
| Quels calculs doivent rester stables ? | [Règles métier](produit/regles-metier.md) et [recette initiale, § 11](produit/cahier-des-charges.md#11-scénarios-de-recette) |
| Comment concevoir un écran ? | [Principes UX](design/principes-ux.md) et [lecture de la maquette](references/README.md) |
| Comment configurer l’identité en ligne ? | [Supabase Auth](technique/supabase-auth.md) |
| Qu’existe-t-il dans le dépôt ? | [Architecture et données](technique/architecture.md), [sécurité](technique/securite.md) et [tests](technique/strategie-tests.md) |
| Comment passer d’une idée à une version relue ? | [Suivi](organisation/suivi.md), [développement](organisation/developpement.md) et [validation](organisation/validation.md) |
| Quelles instructions partager entre tâches ? | [AGENTS.md](../AGENTS.md) |

## Garder une mémoire fiable

- **Besoin actuel** — Les arbitrages explicites du responsable précisent le [cahier des charges initial](produit/cahier-des-charges.md). Les règles de portée générale vont dans les décisions. Les détails d’une fonctionnalité vont sur sa carte. En cas de conflit, demander un arbitrage sur le seul point concerné.
- **État livré** — Vérifier les fichiers, tests et PR fusionnées sur GitHub. Une spécification décrit une cible. Une PR ouverte décrit un changement en attente.
- **Avancement** — Consulter les [tickets GitHub](https://github.com/bmaxime-c/la-marge-app/issues). Ne pas recopier le tableau dans le dépôt. Préciser les sources inaccessibles lors d’un bilan.
- **Transmission** — Mettre à jour la bonne page pendant la tâche. Dans la PR, expliquer ce qui change et ce qui reste ouvert. Après fusion, les prochaines tâches doivent partir du nouveau `main`. Les tâches déjà ouvertes doivent relire les changements pertinents.
