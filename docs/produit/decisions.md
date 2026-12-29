# Décisions et questions ouvertes

Ce registre reprend le cadrage avec le responsable et précise la section 12 du [document initial](cahier-des-charges.md). Les identifiants restent stables pour pouvoir les citer dans une carte.

## Décisions du responsable

| Repère | Choix | Conséquence |
| --- | --- | --- |
| D01 | Préparation sur ordinateur personnel, utilisation en classe sur ordinateur partagé | Retrouver la même journée et ses supports depuis deux machines. Le téléphone peut aider à autoriser une session. |
| D02 | Connexion Internet requise | Aucun mode déconnecté à développer. Rendre visible tout échec d’enregistrement. |
| D03 | Accès rapide à l’école sans enregistrer ses identifiants | Prévoir une session temporaire. Permettre consultation, projection, ajout de notes et signalement d’un imprévu de la journée. Retrouver les changements à domicile. |
| D04 | Prévoir l’ouverture à plusieurs enseignants | Isoler les espaces. Un abonnement reste une possibilité commerciale. Aucun paiement décidé. |
| D05 | Repenser l’expérience à partir des usages | Étudier les scénarios de la maquette sans reproduire son apparence ou ses limites. |
| D06 | Travail dans le cloud et validation par étapes | Aucun outil à installer sur le poste du responsable. Chaque fonctionnalité est affinée avant lancement, puis relue avant fusion. |
| D07 | Trello pour le suivi fonctionnel et GitHub pour le code | Remplacée par D14. |
| D08 | [LM-039](https://trello.com/c/n48QJsXb) · 26 décembre 2026 · Contrôles de chaque développement | Après validation du périmètre par Maxime, l’agent évalue les impacts sur l’UX, l’accessibilité, la sécurité, le RGPD et la pérennité des données. Il réalise les [contrôles applicables](../organisation/validation.md#avant-le-développement) et joint les preuves à la PR. Tout contrôle obligatoire manquant ou en échec bloque la fusion. Maxime décide en dernier ressort. |
| D09 | [LM-044](https://trello.com/c/v5Q3xrdB) · 26 décembre 2026 · Budget nul et revue sur PR | [Choisir les contrôles](../technique/controles-pr.md) à chaque PR et changement de son code. Conserver les preuves du dernier commit et les essais humains. Valider chaque mise en œuvre séparément. |
| D10 | 29 décembre 2026 · Dépôt public sous licence « Tous droits réservés » | Obtenir gratuitement la protection de `main`, CodeQL et la détection de secrets, en conservant le budget nul de D09. Le code est consultable mais non réutilisable, voir la [licence](../../LICENSE). L’ancien dépôt reste privé avec l’historique et les tickets initiaux. Vercel est conservé pour ses aperçus par PR. |
| D11 | 29 décembre 2026 · CodeQL remplace Snyk Code | Éviter un doublon et couvrir aussi les workflows. Snyk Open Source reste requis pour les dépendances. Précise LM-042 et ajoute à D09 une analyse de `main` hors PR. |
| D12 | 29 décembre 2026 · Claude Code remplace Codex | La [revue de chaque PR](../organisation/validation.md#fonctionnement-attendu) passe par un workflow GitHub qui utilise l’abonnement Claude existant. Les skills sont dans `.claude/skills`. Remplace les mentions de Codex dans D08 et les documents antérieurs. |
| D13 | 29 décembre 2026 · Approbation native et compte séparé pour l’agent | L’agent ouvre les PR avec un [compte machine](../organisation/validation.md#compte-de-lagent) sans droit d’administration. Maxime les approuve dans GitHub. Remplace le commentaire « Accord de fusion ». |
| D14 | 29 décembre 2026 · Suivi dans GitHub | Les cartes sont des [tickets publics du dépôt](../organisation/suivi.md), affichés dans un tableau par statut. Remplace Trello (D07). Les cartes existantes sont reprises après tri avec Maxime. |
| D15 | [Ticket 68](https://github.com/bmaxime-c/la-marge-app/issues/68) · 29 décembre 2026 · Dossier choisi à la connexion et mémorisé par compte | Demander le dossier juste après la connexion et bloquer l’application sans accès à lui, y compris s’il disparaît pendant le travail. Le changer dans Mon compte. Conserver l’accès dans le navigateur uniquement si l’enseignant coche la case, décochée par défaut. |
| D16 | [LM-004](https://github.com/bmaxime-c/la-marge-app/issues/70) · 29 décembre 2026 · Année créée en trois étapes puis figée | Une année se crée en trois étapes : Année, Jours d’école, Classes. Tout s’enregistre en une fois à la fin. L’année et son calendrier ne se modifient plus ensuite, pour ne pas avoir à traiter ce qui serait déjà planifié. Les classes restent gérables. Le calendrier vaut pour toutes les classes de l’année et définit seulement les jours d’école : quatre jours par défaut, mercredi matin facultatif, vacances du ministère modifiables pendant la création, fériés nationaux exclus, dates fermées ou ouvertes par exception. L’emploi du temps se construit ailleurs. Un double niveau se saisit de préférence en deux classes, car leurs créneaux peuvent différer. Remplace le réglage par classe approuvé le 28 décembre. |
| D17 | [LM-004](https://github.com/bmaxime-c/la-marge-app/issues/70) · 29 décembre 2026 · Style commun et composants partagés | Les écrans suivent le style de cartes, d’icônes et de gestes directs du [référentiel UX](../design/principes-ux.md#cartes-icônes-et-couleurs--lm-004). Les composants réutilisables se construisent au fur et à mesure dans `src/ui` au lieu d’être refaits. Chaque PR le vérifie avec la règle UX-10 et la revue commune, pour qu’un changement s’applique à toute l’application. |
| D18 | [LM-064](https://github.com/bmaxime-c/la-marge-app/issues/71) · 28 et 29 décembre 2026 · Horaires habituels de la classe | Régler les horaires depuis la carte de chaque classe, après la création de l’année. Ils sont propres à la classe, car les créneaux d’un double niveau saisi en deux classes peuvent différer. Nombre libre de récréations et une pause méridienne facultative par jour. Copie entre journées complètes, avec confirmation avant tout remplacement. Mercredi matin saisi à part s’il est travaillé dans l’année. Total provisoire tant qu’un jour manque. Une modification ne concerne que les futurs brouillons de période, repris dans LM-067. Une classe qui n’a que des horaires se supprime après confirmation, pour pouvoir recréer une année erronée. Une classe avec une grille reste archivée. |

## À trancher avant les travaux concernés

- **Premier usage** — Le CP fournit les premiers exemples. Confirmer les niveaux. Définir la clôture d’une journée.
- **Accès école** — Comparer code à usage unique et QR code confirmé sur téléphone. Décider de la durée, de la révocation, du report manuel et des autres droits d’édition. Le signalement d’un imprévu ne vaut pas autorisation de remanier toute la progression.
- **Comptes et stockage** — Choisir serveur, base, fichiers, sauvegardes, gestion des conflits, hébergement et garanties de confidentialité. Préciser le partage avec un binôme, la direction ou un remplaçant.
- **Diffusion** — La Marge est le nom de travail. Vérifier marque et domaine avant lancement. Décider de l’offre, de la tarification et de l’import de documents Word existants.
- **Projection et IA** — Valider les logiciels cibles, le fournisseur éventuel, les coûts, les quotas et les données autorisées. Les assistants spécialisés par matière sont différés.

## Consigner un arbitrage

Ajouter un repère, la date réelle de validation, le contexte, le choix, ses conséquences et un lien vers la carte ou la PR si disponible. Si une décision change, indiquer laquelle est remplacée et pourquoi. Conserver les hypothèses parmi les questions ouvertes jusqu’à l’accord du responsable.
