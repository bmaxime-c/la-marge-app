# Projet de test partagé des previews Vercel

Les previews utilisent le projet Supabase existant `la-marge-preview`
(`zuwywpxknczstjzmzakg`). Aucune branche Supabase payante n’est nécessaire.
Les comptes et les données de test sont communs aux previews. Limiter les essais à des comptes
et des données fictifs.

La cible Preview et la clé publiable se trouvent dans `vite.config.ts`.
En cas de rotation, mettre à jour uniquement la clé publique du projet de test
et redéployer. Ne jamais intégrer de clé serveur. La production conserve ses
variables VITE séparées. Vérifier le domaine des requêtes Auth et les
[redirections e-mail](../docs/technique/supabase-auth.md) avant recette.

## Migrations

Le [contrôle `base-preview`](../.github/workflows/base-preview.yml) installe les migrations d’une PR
dans le projet de test. La production les reçoit après fusion par le
[workflow de déploiement](../.github/workflows/supabase-production.yml).
Voir [la base de test des aperçus](../docs/technique/supabase-auth.md#base-de-test-des-aperçus)
et la [règle d’une seule migration à la fois](../docs/organisation/developpement.md#une-seule-migration-à-la-fois).

Sur une base locale, `supabase/tests/school_years.sql` et `subject_settings.sql` vérifient les droits avec deux comptes fictifs :

```sh
npx supabase@2.122.1 db start
docker exec -i supabase_db_la-marge psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/school_years.sql
docker exec -i supabase_db_la-marge psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/subject_settings.sql
```
