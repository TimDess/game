# Moteur de jeux

> État réel : une mécanique (`answer`) et un jeu (`quiz`) en mode « chacun son tour » sur un seul téléphone.

## Concepts

- **Mécanique** (`src/engine/mechanics/*`) : les règles réutilisables. 9 sont prévues (`answer`, `estimate`, `order`, `reveal`, `perform`, `deduce`, `write-vote`, `poll`, `draw`). Seule `answer` existe.
- **Jeu** (`src/games/*`) : une déclinaison d'une mécanique (nom, règle en une phrase, couleur, capacités, préparation des contenus). Le registre `src/games/registry.ts` ne liste que les jeux jouables.
- **Reducer pur** : `reduce(state, action, { now })` renvoie `{ ok: true, state }` ou `{ ok: false, error }`. Il ne lit jamais l'heure ni `Math.random`, ce qui le rend testable et réutilisable côté serveur (Phase 5).

## Mécanique `answer` (quiz)

Phases : `intro → handoff → question → reveal → (handoff …) → finished`.

| Action | Condition | Effet |
|---|---|---|
| `start` | `intro` | passe au premier joueur |
| `begin_turn` | `handoff` | démarre la question, fixe l'échéance si chrono |
| `answer` | `question`, pas en pause, option valide | 100 points si juste. Au-delà de l'échéance + 500 ms : compté comme « temps écoulé » |
| `timeout` | `question`, échéance dépassée | 0 point |
| `pause` / `resume` | `question` avec chrono | fige puis restitue le temps restant (la pause ne compte pas dans le temps de réponse) |
| `next` | `reveal` | joueur suivant ou fin |

Chaque transition acceptée incrémente `version` (base de la protection contre les doubles transitions en multijoueur).

**Préparation** : les options sont mélangées avec la graine, sauf les vrai/faux (ordre fixe) et les réponses chiffrées (triées par ordre croissant).

## Composition de la pioche (`src/content/select.ts`)

- Contraintes dures : classification compatible avec toute la tablée ; âge minimal compatible avec **le joueur qui répond** (adaptation individuelle).
- Préférences (score) : éviter les questions vues récemment sur l'appareil, alterner les difficultés (motif 1-2-1-2-3), ne pas enchaîner deux fois la même catégorie.
- Si la bibliothèque ne suffit pas, la manche est raccourcie (jamais de répétition) et un message l'indique.

## Âge (`src/engine/core/age.ts`)

- L'âge est facultatif. Un âge inconnu est traité comme 8 ans (prudence) et limite aux contenus familiaux.
- Le contenu adulte n'est jamais autorisé automatiquement (After Dark demandera une activation et un consentement explicites).

## Scores et distinctions

- Classement « compétition » : ex æquo au même rang (1, 1, 3), message « Victoire partagée ».
- Distinctions fondées uniquement sur des faits : « Sans faute » (toutes ses questions justes, au moins 2) et « L'éclair » (bonne réponse la plus rapide, seulement avec chrono).

## Tests

`tests/unit/answer-mechanic.test.ts`, `content.test.ts`, `engine-core.test.ts` (34 tests au total).
