# Supabase Auth

La carte [LM-052](https://trello.com/c/eJ8NMrCg) prépare l’identité en ligne. Les cahiers, supports et sauvegardes restent sur le poste. Le projet de production est `xeosgdmtmhgmsbjacfjh`. Les essais utilisent un environnement séparé avec des comptes fictifs.

## Configuration du client

Le point d’entrée `src/auth/supabase.ts` initialise le client Auth officiel avec PKCE. Renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` dans l’environnement de build approuvé. Les variables Vite sont publiques. Conserver les identifiants OAuth, SMTP et de déploiement dans les paramètres du service ou dans des secrets protégés. Sans configuration, le client reste indisponible et les aperçus autonomes peuvent être générés.

## Vérifications avant activation

- Sur le projet de test, configurer les URL de retour exactes, la confirmation par e-mail et la récupération.
- Google, Microsoft et la liaison des identités sont reportés à [LM-061](https://trello.com/c/W3MrMxGd).
- Confirmer la région, les conditions de l’offre gratuite, les limites d’envoi et le SMTP. Vérifier la déconnexion sur un poste partagé.
- Vérifier la journée témoin avec des données fictives une fois les parcours de connexion raccordés. Ce socle ne change aucun écran de la journée témoin.


## Migrations avec GitHub Actions

Versionner les migrations dans `supabase/migrations/`. Sur les PR, le workflow
les rejoue sur une base Supabase locale et jetable, sans données ni secrets de
production. Vérifier la concordance de la version majeure PostgreSQL avant
d’introduire la première migration.

Après fusion sur `main`, le workflow sérialise les déploiements et applique
les migrations en attente. Il lit les trois secrets Actions
`SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` et `SUPABASE_PROJECT_REF`.
Sans fichier SQL, l’exécution s’arrête sans se connecter au projet.
Les réglages Auth et SMTP ne sont pas modifiés par ce workflow.

En cas d’échec, lire le journal, comparer l’historique des migrations local et
distant et corriger la cause avant de relancer. Vérifier l’état du schéma
avant toute reprise si une opération a pu être appliquée partiellement.

## Écrans d’identité LM-002

La Marge traite les liens PKCE au retour dans le navigateur qui a initié la demande.
Dans Supabase Auth, régler **Site URL** sur le domaine de production et autoriser
les deux URL exactes utilisées par La Marge.

- `https://la-marge-seven.vercel.app/?auth=confirmation`
- `https://la-marge-seven.vercel.app/?auth=recovery`

L’aperçu HTML sans configuration affiche les formulaires avec envoi désactivé.
GitHub Actions vérifie les e-mails dans une boîte jetable. Pour valider la livraison
réelle, suivre le [premier accès par e-mail](../produit/parcours-utilisateurs.md#premier-accès-par-e-mail)
avec une adresse autorisée par le service SMTP. Aucune donnée pédagogique
n’est demandée dans les formulaires.

## Recette Vercel de LM-062

Suivre la [configuration partagée](../../supabase/README.md). La preview de LM-062
utilise le projet existant la-marge-preview et ignore les variables héritées.
Réserver les identifiants de production à Production et protéger les previews.

Dans Authentication → URL Configuration du projet la-marge-preview,
activer le fournisseur e-mail et la confirmation. Utiliser comme Site URL
`https://la-marge-git-feat-lm-062-annees-bmaxime-c.vercel.app`.
Autoriser ces deux retours exacts dans Redirect URLs.

- `https://la-marge-git-feat-lm-062-annees-bmaxime-c.vercel.app/?auth=confirmation`
- `https://la-marge-git-feat-lm-062-annees-bmaxime-c.vercel.app/?auth=recovery`

Ouvrir cette adresse de branche dans Chrome ou Edge sur ordinateur.
Vérifier le bandeau de test. Utiliser une adresse de recette autorisée par le SMTP
ou créer un utilisateur fictif confirmé dans Authentication → Users → Add user.
Tester la connexion, la création de deux années, la réouverture et la déconnexion.
Vérifier que les appels Auth ciblent exclusivement zuwywpxknczstjzmzakg.supabase.co.
Ouvrir les liens reçus dans le même profil de navigateur. Pour une autre branche,
autoriser ses retours exacts avant les essais par e-mail.

Aucune migration SQL pour LM-062. Choisir un dossier vide réservé aux essais.
Le fichier en clair est `la-marge-annees-preview.json`. Le fichier habituel
`la-marge-annees.json` reste distinct. Ne jamais copier de données réelles.

## Preview Vercel de LM-078

Le fichier HTML autonome reste sans connexion. Les builds Vercel Preview utilisent
le projet partagé `la-marge-preview` (`zuwywpxknczstjzmzakg`) et sa clé publique.
Aucune branche Supabase par PR. Les variables héritées de production ou d’une
branche sont ignorées. En cas de rotation, mettre à jour uniquement la clé
publiable de ce projet dans vite.config.ts et redéployer. Ne jamais intégrer
de clé serveur. Utiliser uniquement des comptes fictifs dédiés aux essais.

Pour la PR 64 de l’ancien dépôt privé, autoriser dans Authentication → URL Configuration du projet
de test les retours suivants sans modifier les redirections de production.

- `https://la-marge-git-codex-lm-078-navigation-bmaxime-c.vercel.app/?auth=confirmation`
- `https://la-marge-git-codex-lm-078-navigation-bmaxime-c.vercel.app/?auth=recovery`

Vérifier la mention Version de test, la connexion avec un compte confirmé
de ce projet, Mon compte puis la déconnexion. Les appels Auth doivent cibler
uniquement `https://zuwywpxknczstjzmzakg.supabase.co`.
