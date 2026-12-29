# Cahier journal automatique : présentation du projet et spécification

*Version du 25 décembre 2026. Nom de travail : le nom définitif n'est pas choisi.*

## 0. Mode d'emploi pour l'IA qui développe

Tu vas développer le produit final à partir d'une maquette interactive qui fonctionne déjà.

**Documents fournis**

| Fichier | Rôle |
| --- | --- |
| Ce document | Ce que fait le produit, ses règles, ce qui reste à décider |
| `cahier-journal-v2.html` | La maquette : une page web autonome, code JavaScript lisible et commenté en français. **Référence pour les écrans, les textes et les calculs** |
| `prompt-fable-cahier-journal-v2.md` | Le besoin d'origine, avec les leçons tirées d'une première version |

**Règles de lecture**

- En cas de contradiction, ce document l'emporte sur la maquette, et la maquette sur le besoin d'origine.
- La maquette valide l'usage. Son architecture (une seule page, stockage dans le navigateur) n'est **pas** à reprendre telle quelle.
- La section 12 liste les décisions qui ne sont pas prises. **Pose ces questions avant de choisir une architecture.** Ne les tranche pas en silence.
- Commence par ouvrir la maquette et par y dérouler les scénarios de la section 11.

## 1. Le projet en bref

**Pour qui :** les professeurs des écoles, d'abord en CP.

**Le problème :** l'enseignant tient chaque jour un « cahier journal » dans Word : une page par jour, avec les horaires, les séances, les objectifs, les supports, l'organisation de la classe et les élèves qui entrent ou sortent. Tout est ressaisi à la main. Le moindre retard ou report oblige à tout reprendre, et les horaires contiennent souvent des erreurs.

**L'idée centrale : le cahier journal se génère, il ne se remplit pas.** L'enseignant saisit une seule fois :

1. son **emploi du temps type** (quelle matière, quand) ;
2. ses **progressions** (la liste ordonnée des séances de chaque matière).

Chaque créneau prend alors automatiquement la séance suivante de sa matière. Une séance passée est considérée comme faite. L'enseignant ne signale que les **écarts**, et toute la suite se recale seule.

**Le seul critère qui compte : faire gagner du temps**, dans la préparation comme dans l'ajustement au quotidien. Chaque écran se juge au nombre de clics, de saisies et de réflexions qu'il demande.

## 2. Vocabulaire

| Terme | Sens |
| --- | --- |
| Période | Suite de semaines entre deux vacances. Elle porte des dates, des heures de début et de fin de journée, et son propre emploi du temps type |
| Emploi du temps type | Pour chaque jour de la semaine, une liste ordonnée de blocs |
| Bloc | Un cours (durée, une ou plusieurs matières) ou une pause (heure fixe, durée, tâches) |
| Créneau | Une matière, dans un bloc, à une date donnée |
| Progression | Liste ordonnée des séances d'une matière |
| Séance | Titre, objectif, supports, phases, documents, flipchart |
| Phase | Étape minutée d'une séance |
| Modèle | Déroulement écrit une fois avec des variables, qui génère plusieurs séances |
| Ligne de valeurs | Un jeu de valeurs pour les variables. Une ligne crée une séance par jour du modèle |
| Séance fixe | Matière qui affiche toujours la même chose (les rituels, par exemple) |
| Écart | Ce qui s'est passé autrement que prévu : fait en partie, reportée, imprévu |
| Inclusion / Sortie | Élève qui rejoint la classe sur certaines plages / élève qui la quitte (RASED, orthophonie…) |
| Guide pédagogique | Livre du maître de la méthode de lecture : leçon → jour → partie minutée → objectifs |
| Flipchart | Pages projetées au tableau interactif, dans le logiciel ActivInspire |

## 3. Fonctionnalités

Toutes ces fonctionnalités existent dans la maquette, sauf mention contraire.

### 3.1 Démarrage guidé

Trois étapes courtes au premier lancement, chacune pouvant être passée : mon emploi du temps type, mes progressions et modèles, ma première journée. Ensuite, l'écran d'accueil est la journée du jour.

### 3.2 Journée (écran principal)

- **Frise des créneaux** avec horaires calculés, matière, titre de la séance, statut, élèves en inclusion ou en sortie.
- **Statut en un geste** : fait en partie, reporter, imprévu, rétablir. « Fait » est automatique.
- **Détail d'un créneau** : supports, documents, phases avec leurs heures, accès à la partie du guide, note du créneau, note pour la prochaine séance de la matière.
- **Ajuster un créneau** pour ce jour seulement : début ±5 min, durée ±5 min, monter, descendre, dupliquer, supprimer.
- **Bouton « + » entre deux créneaux** : ajouter un créneau (matière ou séance ponctuelle) ou un événement, avec l'effet annoncé avant de valider.
- **Événements** (réunion, sortie, ESS) : ils bloquent les créneaux qu'ils recouvrent. Les séances concernées passent au créneau suivant.
- **Pense-bête du jour** : matériel à sortir et choses à faire, à cocher.
- **Tâches pendant les pauses** : récurrentes (depuis l'emploi du temps type) ou ponctuelles.
- **« À préparer pour demain »** : liste construite automatiquement à partir des supports des séances du prochain jour de classe et de son pense-bête.
- **Bilan du jour** : résumé automatique (faites, en partie, reportées, imprévus) et texte libre.
- **Alertes** : débordement sur une pause, avec une action pour raccourcir ; élèves absents ; décalage entre matières liées à une même leçon.
- **Copier la journée** en texte, et **exporter en Word**.

### 3.3 Semaine

Vue d'ensemble des quatre jours. On déplace une séance par glisser-déposer vers un autre créneau **de la même matière**, ou avec son bouton « Déplacer ». Le panneau de report s'ouvre ensuite pour choisir ce que devient la suite.

### 3.4 Emploi du temps type

Grille modifiable par jour : ajouter, supprimer, dupliquer, réordonner et redimensionner un bloc ; plusieurs matières dans un même bloc ; pauses à heure fixe ; création d'une matière. Un emploi du temps par période, la nouvelle période partant d'une copie de la grille affichée.

### 3.5 Progressions et modèles

- Une liste de séances par matière, avec la date prévue ou faite de chacune.
- Ajouter, dupliquer, supprimer, réordonner. Une séance déjà faite ne peut être ni déplacée ni supprimée depuis la liste.
- Alerte quand des séances n'ont pas de créneau avant la fin de la période.
- **Modèle à variables**, le plus gros gain de temps identifié. Exemple : « Graphème {lettre}, jour 1 » avec les variables `lettre`, `syllabes`, `mots`, `page`. Une ligne « f / fa, fu, fo, fi / figure, fumée, falaise / 42 » crée les deux séances de la leçon et les place dans les prochains créneaux.
- **Séance fixe** : une matière qui affiche toujours la même séance.

### 3.6 Éditeur de séance

- Titre, objectif, supports (séparés par des points-virgules), documents, phases, avec aperçu en direct.
- **Portée toujours explicite.** Pour une séance issue d'un modèle, l'écran demande d'abord : « Cette séance seulement » ou « Toutes les séances jour N de ce modèle (12) ». Une séance personnalisée peut revenir au modèle.
- **Trois types de phase** :
  - toute la classe ;
  - **rotation de groupes** : tour par tour, qui est avec l'enseignant et qui est en autonomie ;
  - **différenciée** : une consigne par groupe.
- Total des phases comparé à la durée du créneau.
- Rattachement d'une phase à une partie du guide, par recherche.

### 3.7 Documents joints

Un ou plusieurs fichiers de l'ordinateur (50 Mo au plus par fichier), par sélection ou glisser-déposer. On les joint à une séance, à un jour de modèle (toutes ses séances en héritent), à une séance fixe ou à un créneau ponctuel. Aperçu des PDF et des images dans la page.

### 3.8 Flipchart, avec assistant IA

- Un bouton dans l'éditeur de séance et dans la journée ouvre l'éditeur de flipchart de la séance.
- **Zone de demande** : l'enseignant décrit ce qu'il veut, l'IA propose les pages. Il peut ensuite demander des modifications ou tout refaire.
- **Suggestion prête à l'emploi en lecture**, construite avec la lettre, les syllabes et les mots de la leçon, différente au jour 1 et au jour 2. Suggestion plus générale dans les autres matières.
- **Cinq mises en page** : en très grand, étiquettes, tri en deux colonnes, phrases, écriture sur lignes. Des lettres peuvent être mises en couleur.
- Modification à la main, page par page, avec aperçu en direct. Quinze pages au plus.
- Création des pages de base **sans IA**, à partir des mots de la leçon.
- Export en `.pptx` et en `.iwb` (section 8).

### 3.9 Groupes et élèves

Groupes de besoin ; plages hebdomadaires d'inclusion et de sortie ; exceptions d'un jour (absence, sortie exceptionnelle, pas d'inclusion). Tout s'affiche seul sur les bons créneaux, et dans le groupe de l'élève quand il est absent.

### 3.10 Guide pédagogique

- Parcours leçon → jour → partie → objectifs (modalité, matériel, consignes, travail en autonomie).
- **État d'intégration** de chaque partie : faite, planifiée ou non intégrée ; signalement si le temps prévu est inférieur à celui du guide ; filtre « non intégrées ».
- **Ajout d'une leçon par copier-coller** : le texte est découpé automatiquement, puis corrigé avant enregistrement.
- Intégration d'une partie dans une séance ou un modèle en un clic.

### 3.11 Transversal

- Enregistrement automatique visible.
- **Annuler** partout (40 niveaux dans la maquette).
- Notes vers l'avenir : « pour la prochaine séance de X », affichées jusqu'à « C'est vu ».

## 4. Règles de calcul

C'est le cœur du produit. Elles sont écrites dans la maquette, section « 4. MOTEUR ». Isole-les dans un module sans interface, couvert par des tests.

### 4.1 Horaires d'une journée (`calculerHoraires`)

1. La journée commence à l'heure de début de la période.
2. Les cours s'enchaînent : chacun commence à la fin du précédent, plus son éventuel retard.
3. Les pauses ont une **heure fixe**. Après une pause, le calcul repart de la fin de cette pause : un retard ne se propage donc jamais au-delà.
4. Si un cours finit après le début de la pause suivante, ou après la fin de la journée, le débordement est signalé en minutes. Il n'est jamais corrigé en silence.
5. Avancer un début de 5 min réduit d'abord le retard du créneau, sinon raccourcit le créneau précédent.

### 4.2 Affectation des séances (`calculerPlan`)

Pour chaque matière, parcourir ses créneaux dans l'ordre chronologique. Pour chaque créneau, appliquer la première règle vraie :

1. un événement le recouvre → **bloqué**, la séance attend le créneau suivant ;
2. écart « reporté » → affiche la séance reportée, sans la consommer ;
3. écart « libre » → laissé vide volontairement ;
4. une séance y a été placée à la main (épingle) → cette séance ;
5. la matière a une séance fixe → cette séance ;
6. sinon → la prochaine séance de la progression, en sautant celles placées à la main ailleurs.

Une séance ajoutée aujourd'hui ne remplit jamais un créneau déjà terminé.

### 4.3 Statuts

Calculés, sauf en cas d'écart : passé = « Fait », en cours = « En cours », futur = « Prévu ».

### 4.4 Reporter (`opReporter`)

Le panneau propose les **trois prochains créneaux de la matière**, puis un calendrier limité aux jours où cette matière a un créneau. Deux options :

- **Décaler toute la suite** (par défaut) : les créneaux situés entre l'origine et la cible restent libres, et la suite reprend après la cible.
- **Insérer seulement à cet endroit** : la séance prend la place de celle prévue à la cible, qui glisse d'un créneau.

L'effet est calculé sur une copie et annoncé **avant** validation : nombre de séances décalées, nouvelle date de la dernière, créneaux libres, séances qui ne tiennent plus dans la période. Si les deux options donnent le même résultat, une seule est montrée.

« Imprévu » suit la même logique, avec en plus « par quoi est-il remplacé ? ».

### 4.5 Fait en partie (`opPartiel`)

La séance compte comme commencée. Sa fin est reprise au créneau choisi, avec la mention « (suite) », et la progression se décale d'autant. On peut aussi ne pas reprendre la fin.

### 4.6 Rétablir (`opRetablir`)

Efface l'écart et tout ce qu'il avait entraîné : séances placées à la main et créneaux laissés libres.

### 4.7 Protéger le passé

- Modifier l'emploi du temps type ne change ni les jours passés ni aujourd'hui : leurs blocs sont figés avant la modification.
- **À renforcer dans le produit final :** la maquette recalcule aussi les séances passées à chaque affichage. Conserve une trace figée de ce qui a été fait, pour qu'une modification de la progression ne puisse pas réécrire l'historique.

### 4.8 Rotation de groupes

Durée d'un tour = durée de la phase divisée par le nombre de groupes, arrondie à la minute inférieure. L'heure de chaque tour est calculée, et les élèves absents à ce moment sont indiqués.

### 4.9 Présence des élèves

L'ordre de priorité est : exception du jour, puis plage hebdomadaire. Un élève en inclusion est absent par défaut, sauf sur ses plages. Les autres sont présents par défaut, sauf sur leurs sorties.

### 4.10 Découpage d'une leçon du guide (`decouperLecon`)

| Repère dans le texte | Signification |
| --- | --- |
| `JOUR n` | Nouveau jour |
| `n. Titre … Environ x minutes` | Nouvelle partie minutée |
| `•` | Nouvel objectif |
| Modalité, espace U+2003, matériel | Ligne qui suit l'objectif |
| `--` | Consigne |
| `S'entraîner en autonomie : …` | Travail en autonomie |

Les numéros de page sont ignorés, les lignes coupées sont recollées et les anomalies signalées.

## 5. Modèle de données

Structure de la maquette, à adapter au stockage retenu.

```text
Période       { id, nom, debut, fin, debutJournee, finJournee, grille: { jour: [Bloc] } }
Bloc          { id, type: cours|pause, duree, matieres[], retard?, titre?, libelle?, debut?, taches[], documents[] }
Jour ajusté   { date: { blocs[] } }                    copie de la grille, créée à la première modification
Matière       { id, nom, couleur }
Séance        { id, titre, objectif, supports, phases[], documents[], flipchart?, des }
Séance générée{ id, modeleId, ligneId, jour, perso?, documents[], flipchart?, des }
Phase         { id, titre, duree, mode: collectif|rotation|differencie,
                consignes, avec, autonomie, parGroupe: { groupeId: texte }, guide?: { leconId?, jour, num } }
Modèle        { id, matiereId, nom, variables: [{ nom, exemple }], jours: [Séance type], lignes: [{ id, valeurs }] }
Séance fixe   { matiereId: { titre, objectif, consignes, documents[] } }
Écart         { créneau: { statut: partiel|reporte|imprevu|libre, seanceId, reste, remplacement, origine } }
Épingle       { créneau: { seanceId, suite, origine } }
Événement     { id, date, debut, fin, titre }
Infos du jour { date: { pense[], bilan, notes: { blocId }, taches, coche } }
Note à venir  { id, matiereId, texte, vu }
Groupe        { id, nom }
Élève         { id, prenom, groupeId, inclusion? }
Plage         { id, eleveId, genre: inclusion|sortie, jours[], debut, fin, motif }
Exception     { id, eleveId, date, genre: absence|sortie|sans-inclusion, debut, fin, motif }
Leçon guide   { id, graphie, pages, jours: [{ parties: [{ num, titre, minutes, objectifs[] }] }] }
Document      { id, fichier, nom, type, taille }       contenu stocké à part
Flipchart     { pages: [{ id, titre, consigne, disposition, contenu, colonnes[2], surligner }] }
```

- Un créneau est identifié par `date|bloc|matière`.
- Les heures sont en minutes depuis minuit, les dates en `AAAA-MM-JJ`.
- Le champ `des` garde le moment de création de la séance (règle 4.2).
- Une séance générée est reliée à la leçon du guide dont la graphie correspond à la valeur de la **première variable** du modèle.

## 6. Principes d'expérience (non négociables)

1. **Une seule chose par écran d'édition**, avec des mots courants, un exemple dans chaque champ et un aperçu en direct.
2. **Toujours dire la portée** d'une modification : cette séance, ou tout le modèle.
3. **Annoncer l'effet avant de valider** pour tout ce qui déplace des séances.
4. **Ajouter, retirer et réordonner partout, au bon endroit** : « + » entre deux éléments, glisser-déposer, et boutons Monter / Descendre en alternative accessible.
5. **Supprimer sans confirmation**, avec un bandeau « Annuler ».
6. **Pas de fenêtre modale** : édition sur place ou panneau latéral.
7. **Tout ce qui s'ouvre se ferme** d'un clic à côté ou avec Échap, sans perdre la saisie.
8. **États vides utiles** : à quoi sert la liste, l'action principale, et « Partir d'un exemple ».
9. **Contenu de départ minimal** : l'enseignant doit vivre l'ajout de ses éléments.
10. **Tout en français**, accents compris, dates à la française.
11. **Accessibilité** : clavier, cibles de 44 px, utilisable à 400 px de large, thèmes clair et sombre.
12. **Look de cahier d'écolier** : lignes bleu pâle, marge rouge, encre bleue, police Lexend, notes en Kalam, une couleur discrète par matière. Les couleurs exactes sont dans les variables CSS de la maquette.

## 7. Export Word

Trois étendues : la journée, la semaine, la période. Un jour commence toujours sur une nouvelle page. Le fichier reste modifiable.

- **Colonnes** : Heure, Domaine – séances – objectifs (sur deux colonnes), Bilan.
- **En-tête** : pense-bête et absents à gauche, date sur un bandeau dégradé à droite.
- **Séances** : matière en majuscules, titre, objectif, supports, documents, phases minutées avec leurs consignes.
- **Rotation** : groupe avec l'enseignant à gauche, autonomie à droite.
- **Pauses** : ligne colorée, avec leurs tâches. Les événements ont leur propre ligne.
- **Colonne Bilan** : écarts et note du créneau.
- **Élèves** : « I - prénom » et « S - prénom, heure, motif ».

La mise en page exacte est dans la maquette, section « 10 ter. EXPORT WORD ».

## 8. Export du flipchart

Le format `.flipchart` d'ActivInspire est fermé : on ne sait pas le produire. Deux exports le remplacent.

**`.pptx`** : pages 16:9, chaque étiquette est un objet modifiable. Le fichier s'ouvre dans PowerPoint. Son import dans ActivInspire n'a pas été vérifié.

**`.iwb`** (Common File Format) : importable dans ActivInspire Professional. Étiquettes déplaçables, reste verrouillé. **Une première version, conforme à la spécification 1.0 du format, s'affichait mal dans ActivInspire.** La version actuelle est calquée sur un vrai fichier exporté par ActivInspire. Son import reste **à confirmer** par l'utilisateur. Points à respecter :

- zip **non compressé** contenant `content.xml` ;
- variante **Becta** : `xmlns:iwb="http://www.becta.org.uk/iwb"`, balises préfixées `iwb:` ;
- `width="1024" height="768"` sur **chaque** `svg:page`, attribut `viewbox` en minuscules ;
- formes en `svg:polygon` et `svg:polyline`, placées par `transform="rotate(0) translate(x,y)"` ;
- `svg:rect` seulement pour le fond de page ;
- texte en `svg:textarea` placé par `transform`, avec pour chaque morceau un `svg:tspan` portant sa ligne de base `x`, `y` et une taille en points (`36pt`) ;
- identifiants numériques ;
- groupes, fonds et verrous déclarés à la fin, en `iwb:group` et `iwb:element`.

Point de vigilance : le fichier de référence note les tailles de deux façons, probablement selon l'ordinateur utilisé (Windows ou Mac). La maquette retient 1 point = 1,333 pixel. Si le texte arrive environ 25 % trop petit, c'est cette valeur qu'il faut revoir.

## 9. Assistant IA

- **Déclenchement seulement sur action de l'enseignant.** Attente visible, bouton « Arrêter », pas de nouvel essai automatique en boucle.
- **Données envoyées** : la demande, la matière, le titre, l'objectif, les supports, les phases, et pour la lecture la lettre, les syllabes et les mots. **Jamais la liste des élèves.** Prévenir l'enseignant de ne pas écrire de prénom dans ses textes.
- **Réponse attendue en JSON strict**, puis contrôlée champ par champ. Tout texte reçu est traité comme du texte, jamais comme du code.

```json
{"pages":[{"titre":"…","consigne":"…","disposition":"geante|cartes|tri|lignes|ecriture","elements":["…"],"colonnes":["…","…"],"surligner":"…"}]}
```

- **Relecture humaine rappelée** : l'IA peut se tromper sur les sons ou proposer un mot non déchiffrable.
- **Le produit reste utilisable sans IA.**
- La consigne complète est dans la maquette (`promptFlip`). Elle utilise Claude, par un mécanisme propre à claude.ai. Le produit final devra appeler une IA **depuis un serveur**, sans exposer de clé dans la page.

## 10. Données personnelles et droits

- L'outil contient des **prénoms d'enfants** et des informations sensibles : le motif d'une sortie (orthophonie, RASED) peut révéler une situation de santé ou de handicap. **Faire valider le cadre RGPD avant toute mise en ligne avec de vraies données** : hébergement, durée de conservation, suppression, information des familles, rôle de l'école.
- Collecter le minimum : un prénom ou un surnom suffit.
- N'utiliser que des **prénoms fictifs** dans les exemples, les tests et les captures.
- Le guide pédagogique appartient à son éditeur : ne pas en diffuser le contenu. L'enseignant colle lui-même ses leçons. Ne jamais le présenter comme un texte officiel de l'Éducation nationale.
- Ne reprendre aucun personnage ni visuel de la méthode de lecture.

## 11. Scénarios de recette

Pour S1 à S7, la matière a les séances A, B, C et les créneaux 1 à 5.

| N° | Situation | Résultat attendu |
| --- | --- | --- |
| S1 | Aucun écart | 1 = A, 2 = B, 3 = C |
| S2 | Reporter A du créneau 1 au 2 | 2 = A, 3 = B, 4 = C |
| S3 | Reporter A du 1 au 3, en décalant la suite | 2 libre, 3 = A, 4 = B, 5 = C |
| S4 | Reporter A du 1 au 3, en insérant | 2 = B, 3 = A, 4 = C |
| S5 | A faite en partie, fin reprise au 2 | 1 = A, 2 = A (suite), 3 = B, 4 = C |
| S6 | Un événement recouvre le créneau 2 | 1 = A, 2 bloqué, 3 = B, 4 = C |
| S7 | Après S3, rétablir le créneau 1 | Retour exact à S1 |
| S8 | Journée de 8h30 : cours de 30 et 60 min, pause à 10h00 (20 min), cours de 10 min | Cours à 8h30, 9h00 et 10h20 |
| S9 | Même journée, premier cours retardé de 5 min | Le deuxième finit à 10h05, débordement de 5 min signalé, le troisième reste à 10h20 |
| S10 | Modèle à 2 jours, ajout d'une ligne « f » | 2 séances créées, placées dans les prochains créneaux libres |
| S11 | Modifier « cette séance seulement » d'un modèle | Les autres séances du modèle ne changent pas |
| S12 | Rotation de 30 min avec 3 groupes | 3 tours de 10 min, avec leurs heures |
| S13 | Modifier l'emploi du temps type | Les jours passés et aujourd'hui ne changent pas |
| S14 | Toute suppression, puis « Annuler » | Retour exact à l'état précédent |
| S15 | Réponse de l'IA invalide ou refusée | Message clair, demande conservée, aucune page perdue |

## 12. Décisions à prendre avant de développer

| Sujet | Question |
| --- | --- |
| Nom | Quel nom définitif ? Vérifier les marques et le nom de domaine |
| Appareils | Ordinateur seulement, ou aussi tablette et téléphone ? Faut-il fonctionner sans internet en classe ? |
| Comptes | Usage personnel sur un seul appareil, ou compte avec synchronisation ? |
| Partage | Un enseignant remplaçant, un binôme ou la direction doivent-ils voir le cahier ? |
| Hébergement | Où sont stockées les données, et avec quelles garanties ? |
| IA | Quel fournisseur, qui paie, quelle limite d'usage par enseignant ? |
| Modèle économique | Gratuit, payant, pour un seul enseignant ou une école ? |
| Niveaux | CP seulement, ou toute l'école primaire ? |
| Calendrier | Semaine de 4 jours seulement, ou aussi 4 jours et demi ? Import des vacances et des jours fériés ? |
| Reprise | Faut-il importer un cahier journal Word existant ? |

## 13. Limites actuelles de la maquette

- Date figée au jeudi 5 novembre 2026, 10h50, pour la démonstration.
- Données et documents gardés dans un seul navigateur : ni compte, ni sauvegarde, ni synchronisation.
- Semaine fixe : lundi, mardi, jeudi, vendredi. Les jours fériés et les vacances ne sont pas gérés, en dehors des dates de période.
- Le flipchart est attaché à une séance, pas à un modèle.
- Les documents joints se consultent, mais ne peuvent pas encore être réenregistrés depuis la page.
- Pas d'image ni d'écriture cursive dans le flipchart.
- Les demandes réelles à l'IA et l'import du `.iwb` dans ActivInspire restent à vérifier en conditions réelles.

## 14. Évolution demandée, à ne pas développer maintenant

**Assistants dédiés par matière pour construire les documents d'une séance.** L'utilisateur donnera les instructions plus tard. Prévoir seulement que l'assistant du flipchart puisse être rejoint par d'autres.

## 15. Ordre de réalisation proposé

*Proposition, à valider avec l'utilisateur.*

1. **Moteur** (section 4), sans interface, avec les scénarios S1 à S13 en tests automatiques.
2. **Premier usage réel** : emploi du temps, progressions, journée, écarts, annulation, enregistrement durable.
3. **Gain de temps** : modèles à variables, phases, semaine, « à préparer pour demain ».
4. **Classe** : groupes, élèves, inclusions, sorties, événements.
5. **Sorties** : export Word, documents joints.
6. **Guide pédagogique**.
7. **Flipchart**, puis assistant IA.

À la fin de chaque étape : tests, vérification à 400 px et au clavier, puis essai par un enseignant avant de continuer.
