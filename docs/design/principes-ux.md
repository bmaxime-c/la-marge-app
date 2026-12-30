# Concevoir pour l’usage en classe

Ce fichier versionné fait autorité pour l’UX de La Marge. Toute évolution passe par une PR. Lire les dix règles avant de concevoir, puis vérifier leur application sur chaque état livré. Ces exemples décrivent des comportements attendus à mesure que les écrans deviennent disponibles.

Après la prise en main, donner accès directement à la journée. L’enseignant peut passer une étape du démarrage guidé et revenir compléter la grille ou les progressions. Sur un poste partagé, distinguer la vue de travail de ce que voit la classe.

## UX-01 — Donner la priorité à la tâche en cours

Dans un écran d’édition, mettre en avant une seule action principale. Pour un créneau, « Ajouter le cours » domine « Annuler ». Placer « Supprimer » à l’écart des gestes fréquents. Un dialogue ouvert a sa propre priorité et rend l’arrière-plan inactif. Une consultation seule peut se passer d’action principale.

**Essai.** Demander à l’enseignant d’ajouter un cours sans aide. Observer son premier choix et vérifier qu’il peut revenir à la grille sans suppression accidentelle.

## UX-02 — Donner le bon rôle à chaque élément

Un bouton déclenche une action, un lien ouvre une destination et un texte décrit un état. Employer les éléments HTML natifs. « Préparer ma journée » déclenche la génération, « Consulter la semaine » mène à la semaine et « Enregistré » reste une information. Un lien peut avoir l’apparence de l’action principale s’il reste identifiable comme lien. Conserver les mêmes termes et positions pour un même geste.

**Essai.** Comparer le rôle annoncé au résultat obtenu. Activer les liens avec Entrée et les boutons avec Entrée et Espace. Vérifier qu’un statut seul ne reçoit pas le focus.

## UX-03 — Annoncer le résultat de l’action

Commencer par un verbe précis, par exemple « Reporter la séance ». Conserver le texte visible pour toute action importante, rare ou ambiguë. Une icône seule convient à un geste familier et répété, comme passer au jour suivant. Lui donner un nom accessible et une aide visible au focus comme au survol. Le crayon modifie l’élément de sa carte, les flèches changent de mois. Supprimer, archiver et retirer gardent leur mot à côté de l’icône.

Quand un élément n’a qu’une action possible et réversible, l’exécuter dès le premier clic, sans sélection puis bouton. Dans les horaires, une case ajoute ou retire un jour travaillé. Si une information manque, ouvrir directement le formulaire prérempli : dans le calendrier, un clic sur un jour prépare un jour férié à cette date. Nommer l’élément par cet effet et annoncer le résultat. Ne pas rendre cliquable un élément sans action possible.

**Essai.** Avant activation, faire prédire le résultat. Vérifier le nom annoncé, puis parcourir les icônes sans souris. Une infobulle seule ne remplace pas un libellé nécessaire.

## UX-04 — Expliquer pourquoi une action est indisponible

Masquer les commandes sans objet, comme la suppression d’un cours encore inexistant. Si une étape suffit à rendre l’action possible, laisser la commande visible et expliquer la condition à proximité. Par exemple, « Choisissez un document pour le projeter ». Associer l’explication au champ et la rendre lisible même si le bouton désactivé ne reçoit pas le focus. Vérifier les droits indépendamment de l’affichage.

**Essai.** Sans document, retrouver la condition au clavier. Sélectionner un support, puis le retirer. Contrôler à chaque transition le message et la disponibilité effective de la commande.

Pour une infobulle, suivre séparément le survol et le focus. L’aide reste
visible quand le pointeur passe du déclencheur à son contenu ou quand un seul
des deux modes de consultation cesse. Échap ferme l’aide sans déplacer le
focus. La fin de l’autre interaction ne doit pas la faire réapparaître.
Vérifier la [recette croisée](../technique/playwright.md#croiser-le-survol-et-le-focus)
avant de conclure sur UX-04 et UX-08.

## UX-05 — Guider au moment utile

Employer les mots des enseignants, des phrases courtes et des dates françaises. Garder les libellés visibles après saisie. Sous « Durée du cours », préciser « En minutes, par exemple 45 ». Réserver l’aide dépliable aux détails facultatifs. Une date technique stockée ou exportée peut suivre son format d’échange.

**Essai.** Une fois les champs remplis, vérifier que l’enseignant retrouve le sens, l’unité et la date sans effacer sa saisie ni ouvrir l’aide.

## UX-06 — Montrer ce qui est conservé

Une grille vide propose une première action et un exemple. Préserver la saisie après erreur. Distinguer « Enregistrement en cours », « Enregistré » après confirmation de l’écriture et « Échec de l’enregistrement ». En cas de perte d’accès, dire ce qui subsiste et comment reprendre, par exemple « Ta saisie est conservée dans cet onglet. Vérifie ta connexion Internet, puis réessaie. » Ne promettre cette conservation que si elle est garantie. Empêcher les doubles envois. Une consultation seule n’affiche pas d’état de sauvegarde.

**Essai.** Tester le premier ajout, une durée invalide, une double activation puis la perte et le retour de la connexion. Faire décrire le dernier état enregistré et la prochaine action. Vérifier la réouverture et l’absence de doublon.

## UX-07 — Rendre les conséquences prévisibles

Avant un report, montrer les séances touchées. Pour une modification en série, indiquer la portée, les dates et le nombre d’éléments. Permettre l’ajout au bon endroit, l’annulation d’une opération réversible et la récupération après suppression. Réserver la confirmation explicite aux choix qui l’exigent, notamment les pertes irréversibles, en nommant ce qui disparaît. Ne jamais réécrire le passé.

**Essai enseignant.** Sur les [cinq créneaux fictifs](../produit/regles-metier.md), demander sans aide de reporter A au troisième en décalant la suite. Avant confirmation, faire prédire la place de B et C. Comparer à l’aperçu puis au résultat, B au quatrième et C au cinquième. Annuler et comparer horaires, liens et historique à l’état initial.

## UX-08 — Permettre plusieurs modes d’interaction

Suivre les [critères d’accessibilité](accessibilite.md). Prévoir des cibles de 44 px, un focus visible, un ordre logique et une alternative au glissement utilisable au clavier et par clics simples. Échap ferme le dialogue sans perte de saisie et restitue le focus. Doubler la couleur par du texte ou un symbole explicite.

**Essai.** Réordonner un cours sans souris dans les deux thèmes. Tester Tab, Maj+Tab, Échap, le retour du focus, la largeur de 400 px, le zoom à 200 % et le réagencement à 320 px CSS. Justifier toute zone nécessitant réellement deux dimensions et maintenir ses commandes accessibles.

## UX-09 — Séparer travail privé et projection

Identifier clairement le mode de projection et montrer à l’enseignant le contenu destiné à la classe. Garder les notes privées et données personnelles hors de cette surface, y compris les alertes et les erreurs. Une vue privée reste consultable sur le poste de travail uniquement si elle ne peut pas apparaître sur le projecteur.

**Essai.** Utiliser une note fictive reconnaissable. Observer la sortie projetée pendant l’ouverture, un changement de document, une erreur et la fermeture. Vérifier qu’aucune étape ne révèle la note.

## UX-10 — Réutiliser les composants partagés

Un même geste ou un même type d’information garde partout la même apparence et le même comportement. Avant de créer un élément d’interface, chercher dans [src/ui](../../src/ui), puis dans Mantine. Un élément sans lien avec un métier, comme une carte ou un conseil, va dans `src/ui` dès sa création. Un élément métier, comme le calendrier du mois, reste avec son domaine et passe dans un fichier partagé dès le deuxième écran qui l’emploie. Étendre un composant existant par une option plutôt que le copier. Régler l’apparence commune des composants Mantine dans [Theme.tsx](../../src/Theme.tsx), jamais écran par écran.

**Essai.** Dans le diff, chercher tout balisage, style ou tracé d’icône qui refait un composant existant. Vérifier qu’une modification du composant partagé atteint tous ses écrans. Justifier dans la PR chaque nouveau composant et chaque exception.

## Décider avec des preuves

Pour chaque nouveau parcours critique, organiser un essai enseignant sur données fictives à partir de la [journée témoin](../produit/parcours-utilisateurs.md). Consigner la tâche, le résultat attendu, l’observation, la difficulté et la décision. Pour un obstacle, préciser l’état, la reproduction, l’impact, la correction et le nouvel essai. Une perte silencieuse, une conséquence irréversible mal annoncée ou un doute non levé suspend la fusion.

Dans la description de la PR, remplacer la valeur après `UX-SHA` par les 40 caractères du dernier commit. Compléter chaque ligne du modèle avec « réussi » et une preuve observable, ou « sans objet » et un motif précis. Indiquer « échec » ou « non testé » si nécessaire. Actualiser les preuves à chaque envoi. Le contrôle `ux` vérifie la présence des verdicts et relit les résultats de `check` et `clavier`. La revue commune juge la pertinence des preuves. Seul l’essai humain permet d’évaluer la compréhension. Conserver les titres de règle au format `## UX-01 — Titre` et mettre le modèle à jour avec toute nouvelle règle.

## Composer les écrans avec Mantine

Utiliser [le thème partagé](../../src/Theme.tsx) de Mantine Core et suivre la préférence claire ou sombre du système. Le thème applique la variante A retenue pour LM-078. Partir des contrôles existants, conserver les noms accessibles et composer les éléments spécifiques. Le [dialogue de recette](../../e2e/recette/main.tsx) assemble Button, TextInput et Modal. Le focus entre dans le champ, Échap conserve la saisie et la fermeture ramène au déclencheur. Le bouton et le champ mesurent au moins 44 px de haut.

Importer les seules feuilles de style nécessaires, y compris celles des composants sous-jacents. Réserver les modules secondaires coûteux à un chargement à la demande. Comparer les tailles gzip et le délai à cache vide lors de leur ajout. Vérifier les deux thèmes et le parcours au clavier selon la [recette Playwright](../technique/playwright.md).

## Identité visuelle · LM-078

Le cahier à marge rouge identifie La Marge. Le titre en sérif accompagne les
libellés sans sérif. La barre latérale sépare Cahier journal et Paramétrage.
Les pictogrammes au trait héritent de la couleur du texte. Les destinations
futures restent visibles et annoncent « À venir » au clavier, au survol et au toucher.

Pour changer la palette, modifier les rôles clair et sombre en tête de
[theme.css](../../src/theme.css). Changer notamment `--action` et `--selection`
ensemble, conserver le contraste du texte sur les deux fonds et vérifier le
focus. Les choix Mantine communs et la détection automatique sont dans
[Theme.tsx](../../src/Theme.tsx). La préférence Automatique, Clair ou Sombre est
locale au navigateur via Mantine. Elle ne contient aucune donnée de classe.
Vérifier après changement la connexion, la sélection active, le bouton de
déconnexion, les libellés, les alertes et les infobulles dans les deux modes.

### Cartes, icônes et couleurs · LM-004

Style adopté par Maxime le 29 décembre 2026 pour tous les écrans à venir. Assembler ces composants au lieu de refaire leur balisage.

| Besoin | Composant | Règle |
| --- | --- | --- |
| Élément d’une liste, comme des vacances ou une classe | [Card](../../src/ui/Card.tsx) | Vignette, titre, détails, puis actions à droite. L’élément actif a un contour, un fond et une mention écrite. |
| Repère illustré | [Tile](../../src/ui/Card.tsx) | Décoratif. Le texte voisin porte le sens. |
| Conseil ou résultat près d’une action | [Note](../../src/ui/Note.tsx) | Une ou deux phrases. `role="status"` si le texte change. Une erreur reste une alerte. |
| Choix dans une liste | [Select](../../src/ui/Select.tsx) | Liste native sous son libellé visible, cible de 44 px. |
| Durée | [duration](../../src/ui/duration.ts) | « 45 min », « 1 h 10 ». Espaces insécables. |
| Actions d’une ligne de tableau | [ActionsHeader et ActionsCell](../../src/ui/Table.tsx) | Colonne dédiée en fin de ligne, nommée « Actions » pour les lecteurs d’écran. Jamais dans la cellule du nom ni d’une valeur, pour ne pas passer à la ligne. Une ligne sans action, comme un total, garde une cellule vide. |
| Geste familier | [IconButton](../../src/ui/Icon.tsx) | Nom complet, aide courte, cible de 44 px. |
| Pictogramme | [Icon](../../src/ui/Icon.tsx) | Trait de 2 sur une grille de 24, couleur du texte. Ajouter tout nouveau tracé à cette liste. |

Accompagner les actions principales et les étapes d’une icône et d’un texte. Employer le vert `--action` pour l’action et la sélection, l’ambre `--holiday` pour les vacances et le rouge `--error` pour une erreur. Doubler chaque jour non travaillé du calendrier d’un symbole expliqué en légende. Arrondir les cartes et les conseils à 12 px, réserver un seul bouton plein par écran et garder un fond uni sous le texte.

Sources de conception — [Boutons GOV.UK](https://design-system.service.gov.uk/components/button/), [messages d’erreur GOV.UK](https://design-system.service.gov.uk/components/error-message/), [WCAG 2.2](https://www.w3.org/WAI/WCAG22/quickref/) et [heuristiques de Nielsen](https://www.nngroup.com/articles/ten-usability-heuristics/).
