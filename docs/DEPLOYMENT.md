# Déploiement

> État réel au 28/11/2026.

## Vercel

- Projet Vercel `game` (équipe « TIM », offre **Hobby**, usage non commercial), relié au dépôt GitHub `TimDess/game`.
- Preset : **Next.js**. Aucune commande personnalisée, aucune variable d'environnement (la Phase 1 n'a pas de backend).
- **Production** = branche `main`. Le premier déploiement de `main` a échoué, ce qui était attendu : `main` ne contenait que le commit initial, sans application.
- **Preview** : chaque push sur une autre branche (par exemple `claude/…`) crée un déploiement de prévisualisation avec sa propre URL.
- Par défaut, les previews sont protégées par l'authentification Vercel : il faut être connecté à son compte Vercel pour les ouvrir. Ce réglage se trouve dans *Settings → Deployment Protection*.

## Règles

- Pas de déploiement en production sans l'accord de Tim. La production n'avance que par fusion dans `main`, via une pull request.
- Jamais de secret dans Git. Les variables se règlent dans *Settings → Environment Variables* sur Vercel.
- Les variables publiques sont préfixées `NEXT_PUBLIC_`. Les clés serveur (par exemple `SUPABASE_SECRET_KEY`, à partir de la Phase 4) ne doivent jamais l'être.

## À venir

- Phase 4 : connexion de Supabase (deux projets, dev et prod), via l'intégration Supabase de Vercel ou des variables saisies à la main.
- Nom de domaine après la validation du nom définitif.
