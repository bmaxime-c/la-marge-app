# Architecture et données

## Socle vérifiable

Le dépôt contient une page React montée par `src/main.tsx`, le composant `src/App.tsx` et un test de rendu. Node.js 24 et npm sont utilisés dans le cloud. [package.json](../../package.json) décrit les commandes, [tsconfig.json](../../tsconfig.json) active le typage strict et [le workflow de vérification](../../.github/workflows/check.yml) exécute les contrôles sur les PR. [Le thème Mantine](../../src/Theme.tsx) centralise les réglages partagés. Voir les [principes UX](../design/principes-ux.md).

Le dossier [src/ui](../../src/ui) réunit les composants partagés sans règle métier. Les écrans les assemblent, sans les recopier, selon [UX-10](../design/principes-ux.md#ux-10--réutiliser-les-composants-partagés).

Le serveur métier, les comptes, la persistance, les exports et le moteur de planification restent à construire. Aucun fournisseur de base de données, d’hébergement ou d’IA n’est choisi.

## Direction proposée pour le moteur

Isoler les calculs TypeScript des composants React. Donner au moteur une date, une heure, une grille, les progressions et les écarts explicites. Dériver les créneaux, affectations et alertes. Utiliser les mêmes calculs pour simuler et appliquer un report. Tester sans navigateur. Séparer lecture de la projection et enregistrement du réalisé.

## Modèle conceptuel à discuter

- Une période porte les jours de classe et leur grille. Une modification locale porte une date. Une matière dispose d’une progression ou d’une séance fixe.
- Une ligne de modèle génère une séance par jour de modèle. Conserver le lien vers la source et les personnalisations. Une phase peut renvoyer à une partie du guide.
- Un écart garde son origine et ses effets pour permettre le rétablissement. Les notes du créneau et les rappels pour la prochaine séance ont des durées de vie différentes.
- Le stockage devra distinguer l’espace de chaque enseignant, les autorisations temporaires, les fichiers et l’historique réalisé.

La section 5 de la [spécification](../produit/cahier-des-charges.md) décrit le prototype. Avant d’arrêter le schéma, valider l’identité des créneaux après déplacement, le traitement des dates et fuseaux, les conflits entre postes et la conservation des données. Consigner les choix dans le [registre](../produit/decisions.md).

## Brouillon local des années scolaires (LM-062)

Après connexion, le dossier privé choisi sur ordinateur contient `la-marge-annees.json` en clair. Le format 1 contient `version`, `owner` (identifiant du compte) et `years`. Chaque année a un numéro local, une académie, un intitulé, deux dates civiles incluses, un état d’archive et des listes de classes et périodes. La liste des périodes sert aux essais de protection en attendant LM-067. Ne pas y placer de données élèves réelles. Le contrôle de compte à la lecture ne protège pas le fichier contre un autre utilisateur du système.

La fermeture réussie du flux valide la sauvegarde. Relire le contenu avant chaque écriture réduit les risques de remplacement d’une version différente. Utiliser un seul onglet à la fois. La copie du JSON reste lisible hors application. Pour la restaurer, ouvrir sa copie dans un dossier privé avec le même compte. La requête au ministère se limite au lieu, aux années scolaires et aux paramètres techniques.

Après un refus de première écriture, un fichier de zéro octet se rouvre comme un dossier neuf. Un contenu non vide invalide reste refusé. Si la liste sur disque diffère de celle ouverte, l’application suspend la sauvegarde. L’enseignant peut enregistrer sa version dans un autre dossier privé vide et y poursuivre son travail, ou confirmer l’abandon des changements locaux pour relire le disque. La copie inclut l’ensemble des années du brouillon. Aucune fusion automatique des deux versions.

### Classes d’une année (LM-063)

Chaque année contient ses `classes` et le numéro facultatif `activeClass` de la dernière classe choisie. Une classe a un numéro local à l’année, un nom, un état d’archive et une liste `grid` réservée à la future grille. Une classe dont `grid` est vide peut être supprimée. Dès qu’une donnée y figure, le retrait l’archive sans rien effacer. L’année active reste déterminée par la date du jour à la réouverture, puis `activeClass` s’applique.

Le format reste en version 1. Un fichier antérieur sans `activeClass` se rouvre et demande un choix. Une ancienne classe réduite à son nom est convertie à la lecture, puis réécrite à la prochaine sauvegarde. Un numéro en double, un nom vide ou une classe active absente ou archivée font refuser le fichier, qui reste intact.

Les noms sont comparés sans tenir compte des majuscules ni des espaces extérieurs. Le nom d’une classe archivée redevient libre. Un nom de classe reste dans le fichier local et ne part dans aucune requête.

**Compatibilité.** Tout format déjà écrit par l’application doit se rouvrir, y compris celui d’un aperçu jamais fusionné. Une PR qui change le format convertit l’ancien à la lecture et ajoute son exemple au test « rouvrir tous les formats déjà écrits » de [hours.test.ts](../../src/years/hours.test.ts). Le refus est réservé à un fichier illisible, incohérent ou d’un autre compte.

### Calendrier scolaire (LM-004)

Le calendrier appartient à l’année et il est commun à toutes ses classes. [YearSetup.tsx](../../src/years/YearSetup.tsx) garde l’année en mémoire pendant les trois étapes de création et l’écrit une seule fois à la fin. L’interface ne modifie plus ensuite ni l’année ni son calendrier. Seules les classes, l’archivage et la suppression d’une année vide restent possibles. Il définit les jours non travaillés, pas l’emploi du temps. L’année peut contenir `holidays`, une liste de vacances avec un nom et deux dates incluses, et `publicHolidays`, une liste de jours fériés avec une date et un nom. Sans cette liste, les fériés nationaux s’appliquent. `custom` est vrai si les vacances ou les fériés différaient des dates officielles à la création. Ces champs sont facultatifs et le format reste en version 1. Pour corriger un calendrier, supprimer l’année vide et la créer à nouveau. Une date invalide ou un jour férié en double fait refuser le fichier, qui reste intact.

Les champs `wednesday` et `exceptions` d’un fichier antérieur sont convertis à la lecture. Un jour fermé devient un férié nommé « Jour fermé », qui s’ajoute aux fériés nationaux. Le mercredi matin et les dates ouvertes n’ont plus d’effet. Le fichier n’est réécrit qu’à l’enregistrement suivant.

[calendar.ts](../../src/years/calendar.ts) déduit l’état d’un jour sans rien enregistrer. La première règle applicable l’emporte.

1. Hors des bornes de l’année, aucun cours.
2. Un jour férié de l’année n’est pas travaillé.
3. Un jour de vacances n’est pas travaillé.
4. Un dimanche n’est pas travaillé.
5. Tout autre jour est travaillé. Chaque classe choisit ensuite les siens.

Les fériés nationaux sont calculés, fêtes mobiles comprises. Les particularités locales, par exemple en Alsace-Moselle, s’ajoutent comme jours fériés. Le ministère publie le jour de reprise, l’application enregistre la veille comme dernier jour sans classe. Un pont d’un seul jour, publié avec deux dates identiques, est conservé. La même requête, envoyée au choix de l’académie ou de l’année, fournit les bornes de l’année et les vacances. Une réponse devenue obsolète est ignorée. Elle ne contient ni classe ni jour férié. Aucun de ces réglages ne modifie les classes ni leur `grid`.

### Horaires habituels de la classe (LM-064)

Chaque classe peut contenir `hours`. `days` liste les jours travaillés, de `monday` à `saturday`, `week` porte les horaires communs et `custom` ceux des jours personnalisés. Un horaire porte `start`, `end`, la liste `recesses` et une pause `lunch` facultative, en heures locales `HH:MM`. Sans `hours`, les jours cochés sont lundi, mardi, jeudi et vendredi. Le champ est facultatif et le format reste en version 1. Une heure invalide, un jour inconnu, une liste de jours vide ou des pauses incohérentes font refuser le fichier, qui reste intact.

Une version précédente de l’aperçu enregistrait des horaires complets pour chaque jour. Ils sont convertis à la lecture. Les plus fréquents deviennent ceux de la semaine et les autres restent propres à leur jour. Un jour sans horaires n’est pas coché, ce qui garde le même total. Des horaires du mercredi non travaillé sont conservés sans être comptés.

[hours.ts](../../src/years/hours.ts) contrôle la saisie et la lecture du fichier avec les mêmes règles. Un jour décoché garde ses horaires personnalisés dans `custom`, sans être compté. Deux pauses peuvent se suivre sans se chevaucher. `volume` croise le calendrier de l’année et les horaires de la classe pour compter jours et minutes entre deux dates, l’année entière par défaut. LM-067 l’emploiera pour une période. Rien de calculé n’est enregistré. [duration.ts](../../src/ui/duration.ts) écrit les durées pour toute l’application.

Modifier `hours` ne change ni `grid` ni les `periods` de l’année. LM-067 copiera ces horaires dans chaque nouveau brouillon de période, sans lien permanent avec eux. Une classe sans grille se supprime avec ses horaires, après confirmation.

### Référentiel national des matières (LM-065)

`src/subjects/reference.ts` contient les matières officielles du CP au CM2 pour 2026-2027 et 2027-2028, avec volumes annuels en heures et moyennes hebdomadaires en minutes. Le référentiel est livré avec l’application, sans requête réseau ni écriture dans le cahier.

| Version | S’applique à |
| --- | --- |
| `cycle-2-2015` | CE1 et CE2 en 2026-2027 |
| `cycle-2-2026` | CP dès 2026-2027, CE1 et CE2 en 2027-2028 |
| `cycle-3-2015` | CM1 et CM2, les deux années |

Une mise à jour ajoute une version à la fin de la liste, sans modifier ni retirer les précédentes. `reference` donne la dernière version applicable à un niveau et une année. La validation d’une période (LM-075) devra enregistrer l’identifiant de version par niveau, que `version` retrouvera ensuite. `compare` calcule durées et parts d’un niveau. La grille (LM-071 à LM-074) lui fournira les créneaux. Une matière officielle absente du niveau, comme « Questionner le monde » pour les CM1 d’un créneau CE2-CM1, compte sans cible nationale. LM-074 doit encore arbitrer cet affichage.

### Accès au dossier du cahier (ticket 68)

`Notebook` se place entre la connexion et l’espace de travail. Sans dossier ouvert, seuls le choix du dossier et la déconnexion sont proposés. Un navigateur sans accès aux dossiers locaux, dont les téléphones, ne permet donc pas d’utiliser l’application. Un rechargement compte comme une nouvelle ouverture.

**Mémoire.** Si l’enseignant coche « Se souvenir de ce dossier sur cet ordinateur », IndexedDB conserve l’accès dans la base `la-marge`, avec l’identifiant technique du compte comme clé. `localStorage` n’accepte que du texte et ne peut pas porter cet accès. Le navigateur sépare déjà ces données par domaine. Aucun contenu du cahier n’y est copié et rien n’est envoyé au serveur. Le nom du dossier reste lisible par une personne ayant accès au profil du navigateur. La case est décochée par défaut pour le poste partagé. La déconnexion conserve la mémoire du compte. Décocher la case dans Mon compte l’efface sans modifier les fichiers.

**Réouverture.** Un dossier encore autorisé s’ouvre sans question. Sinon, le navigateur n’accepte de demander l’accord qu’après une action récente. La demande suit donc la connexion, ou un clic sur « Rouvrir » après un rechargement. L’application vérifie que le dossier existe, puis contrôle le compte et le format avant tout affichage. Un dossier absent n’est jamais recréé.

**Perte.** L’accès est contrôlé après un échec d’écriture, au retour sur la fenêtre et toutes les cinq secondes quand l’onglet est visible. L’espace de travail est alors masqué sans être démonté, ce qui conserve la saisie. Le dossier choisi ensuite est comparé au cahier ouvert :

- contenu identique : le travail reprend, par exemple après un changement de lettre de lecteur
- aucune année : le cahier ouvert y est enregistré après confirmation, puis le travail reprend
- autre cahier du même compte : il s’ouvre, après confirmation si une saisie serait perdue

Une écriture refusée dans un dossier encore lisible garde son propre message. La preuve de propriété et la recherche d’un dossier déplacé relèvent de LM-051.
