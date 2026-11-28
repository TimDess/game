# Architecture

> État réel au 28/11/2026 (Phase 1). Ce document décrit ce qui existe, pas ce qui est prévu.

## Stack installée

| Brique | Version | Rôle |
|---|---|---|
| Next.js (App Router) | 16.4.6 | Routes, rendu, build. `cacheComponents` et `partialPrefetching` activés (défaut du projet généré). |
| React | 19.3 | Interface |
| TypeScript | 5, mode strict | |
| Tailwind CSS | 4.3 | Styles, tokens via `@theme` dans `src/app/globals.css` |
| Motion | 14.14 | Transitions entre écrans, podium |
| Zod | 4.6 | Validation des contenus |
| Fontsource | Figtree + Gabarito (variables) | Polices auto-hébergées (fonctionnent sans Google Fonts, utile pour le hors-ligne) |
| Vitest | 5.1 | Tests unitaires |
| Playwright | 1.63 | Tests end-to-end (aligné sur le navigateur préinstallé de l'environnement) |

Pas encore de Supabase, de PWA ni de multijoueur (phases 4, 5 et 9).

## Arborescence

```
src/
  app/
    layout.tsx            racine : polices, script de préférences (thème sans flash)
    globals.css           design tokens clair/sombre, halo, animations
    (main)/               pages avec barre de navigation : accueil, jeux, réglages
    jouer/                partie locale (plein écran, sans navigation)
    icon.png, apple-icon.png, manifest.ts, not-found.tsx
  components/
    ui/                   Button, IconButton, Pill, Segmented, Token, Logo, TimerRing, Icon
    layout/               BottomNav, ThemeToggle
  config/app.ts           nom provisoire et limites (seul endroit où le nom apparaît)
  content/                schémas Zod, catégories, sélection, packs JSON
  engine/                 moteur pur (voir GAME_ENGINE.md)
  i18n/                   textes de l'interface (dictionnaire typé, français)
  features/
    local-party/          parcours « un seul téléphone »
    library/              bibliothèque de relecture et vérification d'import
    theme/                préférences d'affichage
  games/                  registre des jeux et définitions
tests/unit, tests/e2e
```

## Principes appliqués

- **Moteur pur** : `src/engine` n'importe ni React ni API navigateur. Temps (`now`) et hasard (graine) sont injectés.
- **UI sans logique de règles** : les écrans reçoivent l'état et envoient des actions (`dispatch`).
- **Thème sans flash** : un script inline dans `<head>` lit le stockage local et pose `data-theme` avant le premier rendu (méthode recommandée par la doc Next.js 16 « Preventing flash before hydration »).
- **Stockage local** : uniquement pour des usages légitimes (préférences d'affichage, reprise de la partie en cours en `sessionStorage`, questions vues récemment). Aucune donnée n'est envoyée sur Internet.
- **Textes de l'interface (i18n)** : aucun texte en dur dans les composants. Tout passe par `t` (`src/i18n`), un dictionnaire typé dont les textes variables sont des fonctions (pluriels et accords gérés au même endroit). Ajouter une langue = un fichier qui respecte le type `Messages` : le compilateur signale chaque texte manquant. Un test unitaire refuse tout texte JSX ou attribut d'accessibilité écrit en dur. Restent hors dictionnaire, car ce sont des données traduites avec les contenus : les packs, les métadonnées des jeux (nom, règle), les catégories et les noms d'équipes.
- **Activity (Next 16)** : avec `cacheComponents`, une page quittée reste montée en arrière-plan. Le chrono s'appuie sur une échéance et non sur un compteur, il reste donc juste au retour sur la page.

## Commandes

```bash
npm run dev        # développement
npm run build      # build de production
npm run lint
npm run typecheck
npm test           # tests unitaires
npm run e2e        # tests end-to-end (lance le serveur de production sur le port 3100)
```
