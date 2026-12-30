# Règles à préserver pendant le développement

Lire les sections 2 et 4 du [cahier des charges](cahier-des-charges.md) pour les définitions et les cas détaillés. Dans la première version, un créneau porte une seule matière et peut contenir plusieurs activités ordonnées sans durée ([D18](decisions.md)). Les blocs à plusieurs matières du cahier des charges sont reportés.

## Comparer aux horaires nationaux

Le temps d’enseignement planifié additionne les créneaux qui portent une matière, hors pauses et temps libre. Un créneau commun à plusieurs niveaux compte une fois pour chacun, quel que soit le nombre d’activités. La part nationale d’une matière divise son volume annuel par le total annuel du niveau, matières non planifiées comprises. Une matière absente de la référence du niveau compte dans le temps planifié sans cible nationale.

## Horaires et affectation

Les cours s’enchaînent depuis le début de la journée. Le début et la fin d’une pause sont fixes. Signaler le débordement en minutes, y compris en fin de journée. Un retard de cinq minutes avant la récréation ne décale pas la reprise.

Chaque cours appartient à une plage, entre deux bornes fixes. Il suit la fin du précédent, même pendant la pause : les dépassements s’additionnent. Le dépassement d’un cours va de la fin de sa plage à sa propre fin, celui de la plage est celui de son dernier cours. Aucun cours n’est reporté ni coupé.

Par matière, parcourir les créneaux dans l’ordre et retenir la première situation applicable.

1. Un événement bloque le créneau. La séance attend.
2. Un report reste visible à l’origine sans consommer la séance.
3. Un créneau volontairement libre reste vide.
4. Une affectation manuelle place la séance choisie.
5. Une séance fixe se répète.
6. La progression fournit sa prochaine séance disponible en ignorant celles réservées ailleurs.

Ne jamais affecter une séance nouvellement créée à un créneau terminé. En l’absence d’écart, distinguer « Prévu », « En cours » et « Fait » selon l’heure.

## Trois façons de modifier une suite

Pour une progression A, B, C et cinq créneaux disponibles, comparer les résultats suivants.

| Opération | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Initial | A | B | C | — | — |
| Reporter A au 3 en décalant la suite | A reportée | Libre | A | B | C |
| Insérer A au 3 | A reportée | B | A | C | — |
| Reprendre A au 2 | A partielle | A (suite) | B | C | — |

Une séance partielle peut aussi rester sans reprise. Rétablir retire les placements et créneaux libres causés par l’écart. Annuler une action restitue l’état antérieur, liens et ordre compris.

## Historique et classe

- Changer la grille type préserve les blocs passés et ceux du jour. Une correction ponctuelle reste locale. Conserver une trace des séances réalisées même si la progression ou le modèle change.
- Expliquer la portée d’une personnalisation de modèle et le nombre de séances touchées. Permettre le retour au modèle.
- Pour chaque tour de rotation, diviser la durée par le nombre de groupes et arrondir à la minute inférieure. Le traitement du reliquat reste à préciser.
- Les exceptions du jour priment sur les plages hebdomadaires. Un élève en inclusion est absent hors de ses plages. Les autres sont présents sauf sortie ou exception.
