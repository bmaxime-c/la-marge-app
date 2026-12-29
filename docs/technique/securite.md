# Confidentialité et sécurité

Utiliser des données fictives dans les exemples, tests, cartes, captures et démonstrations. Une sortie peut révéler une information de santé. Minimiser les données collectées et faire valider le cadre RGPD avant toute utilisation réelle. Déterminer les responsabilités de l’école, les destinataires, l’hébergement, la conservation, la suppression et l’information des familles.

## Revue de sécurité de chaque PR

[LM-042](https://trello.com/c/iw3RgnFL) complète la [revue unique](../../AGENTS.md#review-guidelines). À chaque changement, Codex identifie les personnes, les ressources et les droits modifiés, y compris les effets indirects. Il sélectionne les essais applicables et justifie chaque exclusion. Cette grille décrit les résultats attendus. Les outils et parcours encore absents restent à mettre en œuvre séparément.

Les références renvoient à une sélection de l’[OWASP ASVS 5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0/5.0/en). Aucun niveau de conformité global n’est revendiqué. La Marge ne déconnecte ni ne verrouille sur inactivité, même pendant une projection dans ActivInspire. Ce choix s’écarte de 7.3.1. La durée maximale de la session temporaire reste à définir séparément.

| Risque et référence | Ce que Snyk peut signaler | Vérificateur et résultat attendu | Preuve expurgée |
| --- | --- | --- | --- |
| [Comptes et accès](https://trello.com/c/Nf5Z9Tpg) · 8.2.2, 8.3.1 | Code peut relever certains contrôles manquants | Codex teste deux comptes fictifs. A ouvre son document. B ne peut consulter ni modifier le document ou la séance de A par lien direct ou sélection du dossier local dans La Marge. Maxime examine les autorisations côté serveur pour chaque ressource distante. | Tableau compte/action, résultats autorisés et refusés, contenu inchangé après refus |
| [Poste partagé](https://trello.com/c/j5pfF7Ba) · 7.3.2, 7.4.1, 7.4.4 | Code peut signaler un usage risqué de jetons | Codex vérifie le refus d’un code consommé ou expiré si ce mode existe. Rejouer séparément déconnexion manuelle, révocation et expiration absolue. Vérifier que la session Supabase et les accès locaux dans La Marge ne permettent plus de retrouver le cahier via Retour, cache, lien direct ou autre onglet sans nouvelle authentification. Maxime vérifie la visibilité de la déconnexion. | Chronologie par scénario, refus des accès protégés et état des deux onglets |
| [Fichiers entrants](https://trello.com/c/EXTaykPd) · 5.1.1 | Code peut repérer des chemins non maîtrisés | Codex vérifie les types, extensions et tailles autorisés, y compris après décompression. Accepter un fichier conforme, refuser les fichiers incohérents ou hors limite sans écraser un document ni sortir du dossier autorisé. | Cas fictifs, limites appliquées, état avant et après |
| Projection et copies locales · 14.1.1 | Aucune garantie sur l’affichage ou les copies | Maxime examine l’écran réellement projeté, les supports choisis et les téléchargements. Exclure notes privées et informations d’élèves. Identifier les copies restant accessibles hors application et les protéger ou les retirer du poste partagé. La déconnexion ne supprime pas les fichiers téléchargés. | Liste des vues et supports vérifiés, sort des copies |
| Journaux et services tiers · 14.2.3, 16.2.5 | Code peut détecter certains flux sensibles | Codex suit un marqueur fictif dans les succès et les erreurs. Aucune donnée d’élève dans les journaux, les requêtes vers Supabase ou les services externes. | Destinations, catégories de champs et résultat de la recherche |
| Secrets · 13.3.2 | Les deux analyses prévues ne couvrent pas systématiquement les secrets | Codex vérifie séparément les commits avec Gitleaks CLI et examine les permissions, les sorties et les fichiers distribués. Aucun secret exposé. Révoquer immédiatement tout secret divulgué. | Plage de commits, règle et emplacement sans valeur, confirmation de révocation si nécessaire |
| Dépendances · 15.2.4 | Open Source relève les vulnérabilités connues des dépendances analysées | Codex examine aussi l’origine des composants directs et transitifs, le verrou npm et l’effet du correctif. Aucun risque critique irrésolu. | Avis, version, chemin de dépendance, provenance et résultat après correction |

## Intégration native Snyk

Utiliser les contrôles de PR de l’[intégration GitHub de Snyk](https://app.snyk.io/org/bmaxime-c/manage/integrations/github) pour le dépôt privé. Aucune tâche Actions supplémentaire ni secret Snyk dans GitHub. Vérifier les [quotas gratuits](controles-pr.md#budget-nul-sur-dépôt-privé) et les conditions de traitement des sources par Snyk. Ne jamais déposer de secrets ni de données réelles dans le code ou les exemples.

- **Open Source** contrôle les changements de dépendances du projet npm importé. Une absence de changement de manifeste peut produire un succès sans nouvelle analyse complète.
- **Code Analysis** contrôle les nouvelles vulnérabilités des sources prises en charge dès la gravité Low. Après activation, réimporter le dépôt si le projet Code Analysis manque.

À chaque ouverture ou mise à jour de PR, vérifier les deux résultats natifs sur le dernier commit. Le script de revue exige les statuts GitHub `security/snyk (bmaxime-c)` et `code/snyk (bmaxime-c)` avec leurs liens de rapport respectifs. Ces liens ne prouvent pas à eux seuls l’origine du résultat. Ouvrir les rapports Snyk pour confirmer le dépôt, la révision, le périmètre et les éventuelles exclusions. Si le projet Code Analysis change d’identifiant, vérifier le nouveau projet avant de mettre à jour le script et ses tests. Un succès sur main ne valide pas la PR. Consigner les liens et les limites dans le bilan commun. En cas de statut absent ou en attente, vérifier l’import des deux projets, les réglages de PR et le quota. Suspendre la fusion tant que les preuves requises manquent.

### Vérifier le dispositif

Lancer `npm test -- scripts/snyk.test.mjs` pour simuler les statuts GitHub. Vérifier aussi les deux analyses réelles dans GitHub.

1. Sur une PR fictive sans donnée réelle, utiliser un cas de test documenté pour chaque analyse. Vérifier le rattachement au bon commit, la détection de chaque alerte attendue et le blocage.
2. Corriger les deux cas, vérifier la nouvelle analyse du dernier commit et conserver les résultats avant et après correction.
3. Simuler une indisponibilité ou un quota épuisé. Le contrôle requis reste « non testé » et bloque la fusion. Une ancienne réussite ou la dérogation au quota Codex ne le remplace pas.

Tout accès indu, secret exposé, risque critique non résolu ou contrôle obligatoire manquant ou en échec suspend la fusion. Documenter l’impact, corriger, rejouer les essais et lier les nouvelles preuves. Suivre la [procédure de contestation](controles-pr.md#décider-et-corriger) en cas de faux positif et le [contrôle final](../organisation/validation.md#contrôle-avant-fusion-sur-main) avant décision de Maxime.

## Précautions complémentaires

- Ne pas distribuer de guide ni de visuels d’éditeur. Pour les essais d’import, inventer une leçon.
- Garder l’IA facultative et déclenchée par l’enseignant. Appel côté serveur, aucune liste d’élèves, avertissement sur les textes libres, validation stricte de la réponse, relecture humaine et conservation du travail sur erreur.
- Utiliser les paramètres sécurisés pour les secrets. Aucun jeton dans le code, la documentation, les cartes, les journaux ou les variables exposées au navigateur. Les vérifications de PR ne nécessitent aucun accès à Trello.
