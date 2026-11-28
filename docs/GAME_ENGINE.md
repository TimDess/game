# Moteur de jeux

> État réel (Phase 2, premier incrément) : deux mécaniques (`answer`, `estimate`), trois jeux (Quiz, Info ou intox, Juste chiffre) et le mode **Mix**, sur un seul téléphone.

## Concepts

- **Mécanique** (`src/engine/mechanics/*`) : les règles réutilisables. 9 sont prévues (`answer`, `estimate`, `order`, `reveal`, `perform`, `deduce`, `write-vote`, `poll`, `draw`). Existent : `answer` (deux variantes : « chacun son tour » et « à la table ») et `estimate`.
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
- Distinctions propres au quiz (`computeQuizAwards` : « Sans faute », « L'éclair ») : toujours dans le moteur et testées, mais l'écran de fin affiche désormais les distinctions de partie (voir plus bas).

## Tests

Voir la section « Tests » en fin de document.

## Info ou intox · `answer`, variante « à la table » (`mechanics/answer/table.ts`)

Le téléphone reste au centre. Une personne lit l'affirmation, tout le monde vote en même temps d'un geste (pouce en haut ou en bas), puis l'animateur révèle et coche qui avait vu juste (100 points chacun). Phases : `statement → reveal → (statement …) → finished`.

## Juste chiffre · `estimate` (`mechanics/estimate/reducer.ts`)

Chacun saisit son estimation en secret, à son tour (écran de passage entre chaque joueur), puis révélation commune. Classement par distance : 100 points au plus proche, 50 au deuxième, ex æquo au même rang. Saisie bornée (min et max du contenu) et arrondie au nombre de décimales prévu. L'ordre de passage tourne d'une manche à l'autre.

## Partie et mode Mix (`src/games/party.ts`, `src/engine/mix/compose.ts`)

- **Partie** = suite de manches. Phases : `round_intro → playing → intermission → … → finished`.
- **Formats** : Rapide 3 manches, Standard 6, Soirée 10, Libre (sans limite, on arrête quand on veut).
- **Mix roulant** : la manche suivante est choisie à l'entracte. Jamais deux fois le même jeu de suite, priorité aux jeux les moins joués, tirage au hasard parmi les meilleurs. Seuls les jeux compatibles (nombre de joueurs, support) sont proposés. Si un jeu n'a plus de contenu, le compositeur en essaie un autre.
- **À la carte** : même moteur, un seul jeu, manches plus longues.
- **Normalisation** : chaque manche rapporte au plus 100 points par joueur (points obtenus ÷ maximum possible pour ce joueur), pour que tous les jeux pèsent autant.
- **Réglages entre les manches** : le niveau peut changer à l'entracte, jamais pendant une manche (`update_settings` refusé en `playing`).
- **Fin propre** : `end_party` à tout moment. Les scores des manches terminées sont conservés, la manche en cours est abandonnée.
- **Pas de répétition** : les contenus utilisés dans la partie et ceux vus récemment sur l'appareil sont évités.
- **Distinctions de partie** : meilleur joueur unique par jeu (« Tête bien pleine », « Détecteur d'intox », « Le compas dans l'œil ») et « Sans faute » (100 % à chaque manche, au moins 2 manches).

## Niveau de difficulté (`src/content/select.ts`)

Échelle de 1 à 5 sur chaque contenu (très facile, facile, moyen, difficile, expert). Le groupe choisit un niveau. La sélection vise ce niveau, avec de légères variations (+1, −1) pour le rythme. Les joueurs de 10 ans et moins reçoivent automatiquement un niveau en dessous. Quand toute la table répond au même contenu (Info ou intox, Juste chiffre), on se cale sur le plus jeune joueur pour l'âge minimal.

## Tests

50 tests unitaires (mécaniques, partie Mix complète simulée, compositeur, normalisation, difficulté, contenus) et 12 tests de bout en bout.
