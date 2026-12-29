# Vérifier l’accessibilité des composants

Après `npm ci`, lancer `npm run lint`. Le premier contrôle de `npm run check` inspecte les fichiers TSX et JSX du dépôt avec le parseur TypeScript et les [règles recommandées de jsx-a11y](https://github.com/jsx-eslint/eslint-plugin-jsx-a11y#supported-rules). ESLint 9 correspond à la dernière version majeure acceptée par le plugin installé. Cette branche d’ESLint est en fin de support. Réexaminer la compatibilité lors des mises à jour.

Vérifier notamment les alternatives textuelles, les libellés, les rôles ARIA et l’usage au clavier. Préférer un bouton natif à un conteneur cliquable. Les avertissements échouent aussi et les désactivations dans le code sont interdites. Aucune exception initiale. En cas de faux positif, suivre la [procédure commune](controles-pr.md), consigner règle, justification, périmètre et preuve avant toute exception approuvée.

Pour un composant personnalisé qui transmet les attributs à une balise fixe, ajouter la correspondance dans `settings['jsx-a11y'].components` du fichier `eslint.config.js`. Le nom fictif ImageSupport illustre une image dans le test. La correspondance vaut pour tout le dépôt. Vérifier séparément le rendu réel, notamment si la balise dépend des propriétés.

Rejouer `npm test -- scripts/accessibilite.test.mjs`. Dans le fichier virtuel src/Exemple.tsx, le test exige alt-text aux lignes 2 et 4 et click-events-have-key-events à la ligne 3, puis zéro message sur le code corrigé. Les exemples restent en mémoire.

Dans la revue commune, joindre le lien Actions du dernier commit, le fichier, la ligne, la règle et le résultat après correction. Un contrôle absent ou en échec suspend la fusion. Compléter par les [essais sur écran et au clavier](../design/accessibilite.md).
