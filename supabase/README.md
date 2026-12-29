# Projet de test partagé des previews Vercel

Les previews utilisent le projet Supabase existant `la-marge-preview`
(`zuwywpxknczstjzmzakg`). Aucune branche Supabase payante n’est nécessaire.
Les comptes de test sont communs aux previews. Limiter les essais à des comptes
fictifs et réserver un dossier local vide aux fichiers de recette.

La cible Preview et la clé publiable se trouvent dans `vite.config.ts`.
En cas de rotation, mettre à jour uniquement la clé publique du projet de test
et redéployer. Ne jamais intégrer de clé serveur. La production conserve ses
variables VITE séparées. Vérifier le domaine des requêtes Auth et les
[redirections e-mail](../docs/technique/supabase-auth.md) avant recette.
