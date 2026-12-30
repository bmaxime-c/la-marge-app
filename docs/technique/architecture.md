# Architecture et données

## Socle vérifiable

Le dépôt contient une page React montée par `src/main.tsx`, le composant `src/App.tsx` et un test de rendu. Node.js 24 et npm sont utilisés dans le cloud. [package.json](../../package.json) décrit les commandes, [tsconfig.json](../../tsconfig.json) active le typage strict et [le workflow de vérification](../../.github/workflows/check.yml) exécute les contrôles sur les PR. [Le thème Mantine](../../src/Theme.tsx) centralise les réglages partagés. Voir les [principes UX](../design/principes-ux.md).

Le dossier [src/ui](../../src/ui) réunit les composants partagés sans règle métier. Les écrans les assemblent, sans les recopier, selon [UX-10](../design/principes-ux.md#ux-10--réutiliser-les-composants-partagés).

Supabase porte les comptes et le paramétrage. Les exports, le stockage des documents et le moteur de planification restent à construire. Aucun fournisseur d’IA n’est choisi.

## Direction proposée pour le moteur

Isoler les calculs TypeScript des composants React. Donner au moteur une date, une heure, une grille, les progressions et les écarts explicites. Dériver les créneaux, affectations et alertes. Utiliser les mêmes calculs pour simuler et appliquer un report. Tester sans navigateur. Séparer lecture de la projection et enregistrement du réalisé.

## Modèle conceptuel à discuter

- Une période porte les jours de classe et leur grille. Une modification locale porte une date. Une matière dispose d’une progression ou d’une séance fixe.
- Une ligne de modèle génère une séance par jour de modèle. Conserver le lien vers la source et les personnalisations. Une phase peut renvoyer à une partie du guide.
- Un écart garde son origine et ses effets pour permettre le rétablissement. Les notes du créneau et les rappels pour la prochaine séance ont des durées de vie différentes.
- Le stockage devra distinguer l’espace de chaque enseignant, les autorisations temporaires, les fichiers et l’historique réalisé.

La section 5 de la [spécification](../produit/cahier-des-charges.md) décrit le prototype. Avant d’arrêter le schéma, valider l’identité des créneaux après déplacement, le traitement des dates et fuseaux, les conflits entre postes et la conservation des données. Consigner les choix dans le [registre](../produit/decisions.md).

## Paramétrage enregistré dans Supabase (ticket 131)

La table `school_years` porte une ligne par année et par compte : une clé choisie par l’application, le numéro affiché, une version, un format et l’année en JSON (`data`), avec ses jours non travaillés, ses classes, la classe active et les horaires. Les règles d’accès de la base limitent chaque compte à ses propres lignes et n’accordent rien à un visiteur. Supprimer un compte dans Supabase efface ses années. La [migration](../../supabase/migrations/20261230000000_school_years.sql) fait foi.

**Enregistrer.** [store.ts](../../src/years/store.ts) écrit une année à la fois. La base fait monter la version à chaque modification. Une écriture fondée sur une version périmée est refusée. La saisie reste affichée jusqu’à ce que l’enseignant confirme le rechargement, et aucun bouton n’impose sa version. Après une réponse perdue, réessayer reconnaît l’écriture déjà faite grâce à la clé ou à la version, sans doublon. Deux onglets qui créent une année reçoivent deux numéros différents.

**Relire.** Une ligne de format inconnu ou de contenu invalide bloque l’affichage des années, sans rien modifier. Un chargement échoué n’est jamais présenté comme un compte vide.

**Démarrer.** À la compilation, l’application retient la dernière migration du dépôt. La fonction `schema_ready` répond seulement si la base la possède. Sinon, ni la connexion ni l’espace de travail ne s’affichent ([Startup.tsx](../../src/Startup.tsx)). Des migrations supplémentaires ne gênent pas.

**Dossier local.** Il ne sert plus au cahier et servira aux documents (LM-049, LM-027). Les anciens fichiers `la-marge-annees.json` ne sont ni lus, ni modifiés, ni supprimés. L’accès gardé par le navigateur est effacé à l’ouverture.

### Classes d’une année (LM-063)

Chaque année contient ses `classes` et le numéro facultatif `activeClass` de la dernière classe choisie. Une classe a un numéro local à l’année, un nom, un état d’archive et une liste `grid` réservée à la future grille. Une classe dont `grid` est vide peut être supprimée. Dès qu’une donnée y figure, le retrait l’archive sans rien effacer. L’année active reste déterminée par la date du jour à la réouverture, puis `activeClass` s’applique.

Sans `activeClass`, l’écran demande un choix. Un numéro en double, un nom vide ou une classe active absente ou archivée rendent l’année illisible, sans la modifier.

Les noms sont comparés sans tenir compte des majuscules ni des espaces extérieurs. Le nom d’une classe archivée redevient libre. Un nom de classe n’est envoyé qu’à Supabase, avec son année. Il ne doit contenir aucun nom de personne.

**Compatibilité.** Tout format écrit dans la base reste lisible, selon la [règle commune](../../AGENTS.md#garder-les-données-existantes-utilisables). Le test « rouvrir tous les formats déjà écrits » de [store.test.ts](../../src/years/store.test.ts) en tient la liste.

### Calendrier scolaire (LM-004)

Le calendrier appartient à l’année et il est commun à toutes ses classes. [YearSetup.tsx](../../src/years/YearSetup.tsx) garde l’année en mémoire pendant les trois étapes de création et l’écrit une seule fois à la fin. L’interface ne modifie plus ensuite ni l’année ni son calendrier. Seules les classes, l’archivage et la suppression d’une année vide restent possibles. Il définit les jours non travaillés, pas l’emploi du temps. L’année peut contenir `holidays`, une liste de vacances avec un nom et deux dates incluses, et `publicHolidays`, une liste de jours fériés avec une date et un nom. Sans cette liste, les fériés nationaux s’appliquent. `custom` est vrai si les vacances ou les fériés différaient des dates officielles à la création. Ces champs sont facultatifs. Pour corriger un calendrier, supprimer l’année vide et la créer à nouveau. Une date invalide ou un jour férié en double rend l’année illisible, sans la modifier.

[calendar.ts](../../src/years/calendar.ts) déduit l’état d’un jour sans rien enregistrer. La première règle applicable l’emporte.

1. Hors des bornes de l’année, aucun cours.
2. Un jour férié de l’année n’est pas travaillé.
3. Un jour de vacances n’est pas travaillé.
4. Un dimanche n’est pas travaillé.
5. Tout autre jour est travaillé. Chaque classe choisit ensuite les siens.

Les fériés nationaux sont calculés, fêtes mobiles comprises. Les particularités locales, par exemple en Alsace-Moselle, s’ajoutent comme jours fériés. Le ministère publie le jour de reprise, l’application enregistre la veille comme dernier jour sans classe. Un pont d’un seul jour, publié avec deux dates identiques, est conservé. La même requête, envoyée au choix de l’académie ou de l’année, fournit les bornes de l’année et les vacances. Une réponse devenue obsolète est ignorée. Elle ne contient ni classe ni jour férié. Aucun de ces réglages ne modifie les classes ni leur `grid`.

### Horaires habituels de la classe (LM-064)

Chaque classe peut contenir `hours`. `days` liste les jours travaillés, de `monday` à `saturday`, `week` porte les horaires communs et `custom` ceux des jours personnalisés. Un horaire porte `start`, `end`, la liste `recesses` et une pause `lunch` facultative, en heures locales `HH:MM`. Sans `hours`, les jours cochés sont lundi, mardi, jeudi et vendredi. Le champ est facultatif. Une heure invalide, un jour inconnu, une liste de jours vide ou des pauses incohérentes rendent l’année illisible, sans la modifier.

[hours.ts](../../src/years/hours.ts) contrôle la saisie et la lecture avec les mêmes règles. Un jour décoché garde ses horaires personnalisés dans `custom`, sans être compté. Deux pauses peuvent se suivre sans se chevaucher. `volume` croise le calendrier de l’année et les horaires de la classe pour compter jours et minutes entre deux dates, l’année entière par défaut. LM-067 l’emploiera pour une période. Rien de calculé n’est enregistré. [duration.ts](../../src/ui/duration.ts) écrit les durées pour toute l’application.

Modifier `hours` ne change pas `grid`. Les périodes de la classe suivent ces horaires. Une classe sans grille ni période se supprime avec ses horaires, après confirmation.

### Périodes d’une classe (LM-067)

Chaque classe peut contenir `periods`, une liste de `{ id, name, start, end }`. Une période ne porte aucun horaire : [periods.ts](../../src/years/periods.ts) calcule ses jours et son volume avec les horaires actuels de la classe, puis propose les dates, refuse les chevauchements et liste les jours de classe non couverts. Rien de calculé n’est enregistré. Un numéro en double, un nom vide ou des dates incohérentes rendent l’année illisible, sans la modifier. Une classe sans `periods` n’a aucune période. La liste `periods` de l’année, jamais remplie par un écran, est conservée telle quelle. Le format de ligne reste 1, sans migration de la base.

Le gel des périodes commencées, les horaires propres et le verrouillage des horaires de la classe relèvent de LM-069. D’ici là, un changement des horaires recalcule aussi les périodes commencées.

### Référentiel national des matières (LM-065)

`src/subjects/reference.ts` contient les matières officielles du CP au CM2 pour 2026-2027 et 2027-2028, avec volumes annuels en heures et moyennes hebdomadaires en minutes. Le référentiel est livré avec l’application, sans requête réseau ni écriture.

| Version | S’applique à |
| --- | --- |
| `cycle-2-2015` | CE1 et CE2 en 2026-2027 |
| `cycle-2-2026` | CP dès 2026-2027, CE1 et CE2 en 2027-2028 |
| `cycle-3-2015` | CM1 et CM2, les deux années |

Une mise à jour ajoute une version à la fin de la liste, sans modifier ni retirer les précédentes. `reference` donne la dernière version applicable à un niveau et une année. La validation d’une période (LM-075) devra enregistrer l’identifiant de version par niveau, que `version` retrouvera ensuite. `compare` calcule durées et parts d’un niveau. La grille (LM-071 à LM-074) lui fournira les créneaux. Une matière officielle absente du niveau, comme « Questionner le monde » pour les CM1 d’un créneau CE2-CM1, compte sans cible nationale. LM-074 doit encore arbitrer cet affichage.
