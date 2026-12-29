# Lire les sources initiales

Le [cahier des charges](../produit/cahier-des-charges.md) conserve le texte du fichier fourni, y compris les consignes de sa section 0. Elles documentent le contexte de rédaction. Pour travailler aujourd’hui, suivre [AGENTS.md](../../AGENTS.md) et les [arbitrages ultérieurs](../produit/decisions.md). Le document évoque un ancien prompt qui ne faisait pas partie des deux fichiers reçus.

La [maquette V2 en texte](maquette-v2.html.txt) provient de « Cahier journal automatique v2.html ». Les douze prénoms ont été remplacés par des identifiants fictifs. La leçon préchargée, le texte de collage du guide et un motif de sortie ont été retirés ou neutralisés. Conserver cette copie hors de l’application et de son déploiement. Elle contient des références à des services externes et au stockage du navigateur.

| Parcours à comprendre | Repères à rechercher dans le texte |
| --- | --- |
| Modifier une journée sans changer la semaine type | `blocsModifiables`, `figerLePasse` |
| Prévisualiser les effets d’un décalage | `calculerHoraires`, `calculerPlan`, `simuler` |
| Reprendre ou rétablir une séance | `opPartiel`, `opReporter`, `opRetablir` |
| Consulter une rotation | `absence`, `chevauche` |
| Analyser une leçon ou proposer des pages | `decouperLecon`, `promptFlip` |

La démo fige l’horloge, utilise une semaine de quatre jours et recalcule des séances passées. Ces limites ne définissent pas le produit. Le stockage dans un navigateur ne répond pas à l’usage entre domicile et école. Les scénarios S1 à S15 priment sur les résultats accidentels de la démo, sous réserve des décisions ultérieures.
