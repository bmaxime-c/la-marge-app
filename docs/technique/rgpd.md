# Examiner l’impact RGPD de chaque évolution

À chaque PR et après chaque correction, Claude Code répond dans la rubrique RGPD de la [revue commune](../../AGENTS.md#bilan-commun) à cette question de [LM-043](https://trello.com/c/3ZpHNiZe) — une donnée d’élève ou d’enseignant devient-elle accessible à une nouvelle personne ou pour une nouvelle finalité ? Examiner aussi les changements indirects, comme un message d’erreur transmis à un prestataire.

## Décisions pour la première version

Le prénom facultatif est la seule information d’identité saisissable pour un élève. Exclure nom de famille, date de naissance et autre renseignement d’identité. Dans une classe, un prénom peut identifier une personne. Même sans prénom, une note associée à une présence peut permettre de reconnaître un élève.

Les données d’élèves restent locales. Exclure toute transmission par l’application, y compris vers Supabase, un service de diagnostic ou un assistant IA. Le traitement des comptes enseignants doit être examiné séparément. La distinction des homonymes reste à arbitrer sans collecter de nom de famille.

## Paramétrage enregistré dans Supabase · ticket 131

| Élément | Constat |
| --- | --- |
| Données | Académie, dates et calendrier, noms de classe, horaires, liés au compte de l’enseignant. Aucune donnée d’élève |
| Finalité et nécessité | Retrouver le paramétrage depuis tout ordinateur. L’alternative locale est écartée par D21 |
| Destinataire | Supabase, sous-traitant. La requête au ministère reste inchangée |
| Effacement | Supprimer une année l’efface de la base. Supprimer le compte efface ses années. Les sauvegardes du prestataire suivent sa propre durée |
| Minimisation | L’écran demande de ne mettre aucun nom de personne dans un nom de classe |
| Région | `la-marge-preview` : `eu-west-1` (Irlande), d’après son adresse de connexion, le 30 décembre 2026. Production : à relever |
| Reste à valider (LM-003) | Base légale, durée, région de production et traitement dans l’Espace économique européen |

Données fictives uniquement jusqu’à la validation de LM-003.

## Matières de l’enseignant · LM-066

Nom, abréviation et couleur des matières sont enregistrés dans Supabase et liés au compte, pour les retrouver depuis tout ordinateur. Ces champs sont libres : l’écran demande de n’y mettre aucun nom de personne. Aucune donnée d’élève n’est attendue, aucun nouveau destinataire ni journal. Supprimer le compte efface la ligne. Une matière supprimée quitte la ligne ; les sauvegardes du prestataire suivent sa propre durée. Les points ouverts du paramétrage (LM-003) valent aussi ici.

## Analyse avant modification

Comparer les flux avant et après, de la saisie à l’effacement. Pour chaque changement de collecte, d’affichage, de stockage, de journalisation, d’export ou de prestataire, consigner dans la documentation concernée les éléments suivants.

- Données et personnes concernées, finalité, nécessité, alternative moins intrusive et base légale à valider.
- Responsable du traitement, destinataires, sous-traitants, lieux de traitement et transferts éventuels.
- Durée justifiée, effacement des copies, information des enseignants et familles, exercice des droits et interlocuteur.

Reprendre les arbitrages disponibles de [LM-003](https://trello.com/c/eCdqQ7xK). Signaler à Maxime les points non tranchés, notamment l’hébergement et les durées. Solliciter le délégué à la protection des données si nécessaire. Si un risque élevé est probable, alerter le responsable du traitement pour réaliser une analyse d’impact relative à la protection des données (AIPD) avant traitement. **Aucun usage réel avant validation du cadre RGPD.** Une revue IA ne certifie pas la conformité juridique.

## Recette sur données fictives

Appliquer les [contrôles de PR](controles-pr.md) aux parcours concernés dès leur mise en œuvre. Ces scénarios décrivent les essais attendus. Ils ne supposent aucun outil ou écran déjà livré.

| Contrôle | Essai reproductible | Résultat et preuve attendus |
| --- | --- | --- |
| Collecte minimale | Comparer les champs et valeurs enregistrés au périmètre justifié. Enregistrer et rouvrir une classe sans aucun prénom, puis avec un seul prénom fictif « Test-A » et les autres vides. | Les deux classes se rouvrent sans erreur ni valeur imposée. Joindre le résultat des deux essais et la liste des champs modifiés. |
| Sorties réseau | Associer « Test-A » à une note « Note-B » et à une [présence](https://trello.com/c/jBchWrzl). Intercepter les requêtes avant envoi en simulant les services, y compris Supabase et l’[assistant](https://trello.com/c/8nWhhfBn). Rejouer sauvegarde, erreur et reprise. Examiner URL, en-têtes et contenus, y compris les identifiants indirects. | Aucune donnée d’élève ne sort. Indiquer destinations et types de champs examinés. La seule absence du texte exact ne suffit pas. |
| Confidentialité | Provoquer une erreur, consulter les journaux, projeter la séance et ouvrir le support à diffuser. Ajouter un motif fictif d’absence révélant une information de santé. | Ni marqueur privé ni motif sensible dans les traces, la projection ou le support diffusé. Comparer les champs visibles à ceux autorisés. Distinguer la [sauvegarde locale complète](../organisation/validation.md#avant-le-développement) réservée à son propriétaire. |
| Protection et suppression | Avec deux comptes fictifs, tenter d’ouvrir et de modifier le cahier de l’autre. Supprimer la donnée test selon le périmètre approuvé, rouvrir puis vérifier vues, stockage actif, caches et nouvel export. | Accès indu refusé sans modification. Donnée effacée du périmètre prévu, autres données intactes. Joindre les assertions et signaler séparément les sauvegardes ou exports antérieurs hors contrôle de l’application. |

## Décision de fusion

Sur le dernier SHA, dater et motiver le verdict, lier les preuves expurgées et préciser les limites et vérifications humaines restantes. Justifier chaque contrôle sans objet, y compris sur une PR documentaire. Un essai applicable impossible à exécuter reste **non testé**. Ne joindre ni capture réseau brute, ni secret, ni donnée réelle.

Toute anomalie RGPD, preuve obligatoire manquante ou question de protection non résolue bloque la fusion. Par exemple, si le motif d’absence apparaît dans un support projeté, documenter la fuite, corriger la sélection des champs et rejouer les contrôles sur le nouveau commit. Soumettre le bilan à Maxime selon la [procédure commune](../organisation/validation.md#contrôle-avant-fusion-sur-main), sans déclencher de revue supplémentaire.
