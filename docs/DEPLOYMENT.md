# Déploiement

> État réel au 28/11/2026.

## Vercel

- Projet Vercel `game` (équipe « TIM », offre **Hobby**, usage non commercial), relié au dépôt GitHub `TimDess/game`.
- Preset : **Next.js**. Aucune commande personnalisée.
- **Production** = branche `main`. Le premier déploiement de `main` a échoué, ce qui était attendu : `main` ne contenait que le commit initial, sans application.
- **Preview** : chaque push sur une autre branche (par exemple `claude/…`) crée un déploiement de prévisualisation avec sa propre URL.
- Par défaut, les previews sont protégées par l'authentification Vercel : il faut être connecté à son compte Vercel pour les ouvrir. Ce réglage se trouve dans *Settings → Deployment Protection*.

## Règles

- Pas de déploiement en production sans l'accord de Tim. La production n'avance que par fusion dans `main`, via une pull request.
- Jamais de secret dans Git. Les variables se règlent dans *Settings → Environment Variables* sur Vercel.
- Les variables publiques sont préfixées `NEXT_PUBLIC_`. Les clés serveur (par exemple `SUPABASE_SECRET_KEY`, à partir de la Phase 4) ne doivent jamais l'être.

## Supabase (Phase 4)

Production : `https://game-smoky-pi-98.vercel.app` (projet Vercel `grandbazar`). Aperçus : `https://grandbazar-git-<branche>-tim1-ada1.vercel.app`. Variables Supabase saisies pour Production et Preview le 29/11/2026.

Un seul projet `grand-bazar` (référence `kktowjdrulyyfizuhoju`), région UE (Paris), partagé par les aperçus et la production (décision du 29/11/2026 : l'offre gratuite limite à 2 projets actifs par personne et Tim en utilise déjà un pour un autre projet). Précautions : migrations testées en local (`npm run db:test`) puis annoncées à Tim avant application, comptes de test nommés clairement et supprimés après usage. À réévaluer avant la bêta publique (second projet ou offre payante).

| Variable (Vercel → Settings → Environment Variables) | Environnement Vercel | Valeur | Publique ? |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Preview et Production | URL du projet | oui |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Preview et Production | clé publishable | oui |
| `SUPABASE_SECRET_KEY` | Preview et Production | clé secrète | **non, jamais** |

- Sans ces variables, l'application reste entièrement jouable : les comptes affichent « bientôt ».
- Les variables `NEXT_PUBLIC_` sont intégrées au moment du build : après une modification, il faut **redéployer**.
- Migrations : `supabase/migrations/*.sql`, testées en local puis appliquées sur le projet après accord de Tim. Jamais de modification manuelle de la structure.
- Tests des règles RLS en local, sans Docker : `npm run db:test` (Postgres 16 + pgTAP et une imitation minimale de l'environnement Supabase).
- Dans Supabase → Authentication → URL Configuration : **Site URL** = l'adresse de production, **Redirect URLs** = la production, l'adresse des aperçus Vercel avec un joker (par exemple `https://game-*.vercel.app/**`, à adapter au vrai domaine des aperçus) et `http://localhost:3000/**`. Les liens reçus par email arrivent sur `/auth/confirm`.
- Emails : le service d'envoi par défaut de Supabase n'écrit qu'aux membres de l'organisation, avec quelques emails par heure. Un service SMTP dédié (Brevo, Resend…) sera nécessaire avant la bêta.
- Administrateur : après inscription, un rôle `admin` se donne dans l'éditeur SQL du projet : `update public.profiles set role = 'admin' where id = '<uuid>';`
- Nom de domaine après la validation du nom définitif.
