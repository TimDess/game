# Moteur de jeux

> État réel (fin de Phase 3) : sept mécaniques (`answer`, `estimate`, `order`, `reveal`, `perform`, `deduce`, `poll`), huit jeux et le mode **Mix**, en individuel, en équipes ou en coopératif, sur un seul téléphone.

## Concepts

- **Mécanique** (`src/engine/mechanics/*`) : les règles réutilisables. 9 sont prévues (`answer`, `estimate`, `order`, `reveal`, `perform`, `deduce`, `write-vote`, `poll`, `draw`). Existent : `answer` (variantes « chacun son tour » et « à la table »), `estimate`, `order`, `reveal`, `perform`, `deduce` et `poll`. Restent `write-vote` et `draw` (Phase 7).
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

## Qui suis-je ? · `reveal` (`mechanics/reveal/reducer.ts`)

À chaque personnage, un lecteur différent (rotation) tient le téléphone : il voit la réponse en secret et lit les indices un à un, du plus difficile au plus facile. Il désigne le premier qui a trouvé. Points selon le nombre d'indices lus (4 indices : 100, 75, 50, 25). Le lecteur ne marque pas sur sa propre carte : son maximum possible est ajusté en conséquence.

## Fais-le deviner · `perform` (`mechanics/perform/reducer.ts`)

Chaque joueur, à son tour, fait deviner un maximum de cartes avant la fin du chrono (45 s, ou 60 s si l'option « sans chrono » est choisie). Validation humaine : « Trouvé » ou « Passer ». Trois variantes qui tournent d'une manche à l'autre : description libre, mots interdits (4 mots par carte), mime (cartes mimables uniquement). Un appui après la fin du chrono (au-delà de 500 ms) ne compte pas. Normalisation : le meilleur de la manche obtient 100.

## L'Imposteur · `deduce` (`mechanics/deduce/reducer.ts`)

Distribution secrète des rôles de main en main (confirmation d'identité, puis « J'ai vu, je cache »). Variante « sans mot » (l'imposteur le sait) et variante « mot proche » (il l'ignore), en alternance. Tour d'indices oral, discussion, vote au doigt (l'animateur saisit le joueur désigné), révélation. Non démasqué : 100 pour l'imposteur. Démasqué : 100 pour chacun des autres, et 50 pour l'imposteur s'il devine le mot ; le mot reste caché tant qu'il n'a pas répondu. `roleOf()` est la seule source de ce qu'un joueur a le droit de voir. Minimum 4 joueurs.

## Équipes et coopératif (`src/games/party.ts`)

- **Équipes** (4 joueurs minimum) : 2 équipes (3 à partir de 9 joueurs), équilibrées par génération (tri par âge puis distribution en serpent). Score d'équipe par manche = moyenne de ses membres.
- **Coopératif** : pas de gagnant ; score de la tablée = moyenne de tous les joueurs, manche par manche, sur un maximum de 100 par manche.
- Les jeux restent joués individuellement : les équipes et le coopératif changent la façon de compter, pas encore les règles internes (par exemple, faire deviner seulement à son équipe).

## Tests

96 tests unitaires (8 jeux, partie Mix simulée à 3 et 4 joueurs, compositeur, normalisation, difficulté, équipes, coopératif, générations, contenus et volumes, textes de l'interface) et 32 tests de bout en bout (16 scénarios × 2 tailles d'écran).

## Thèmes et références générationnelles (Phase 3)

- **Thèmes** : les catégories choisies sont une préférence forte (pénalité de 50 pour un contenu hors thème), pas un filtre exclusif : si les thèmes choisis ne suffisent pas, on complète avec les autres plutôt que de raccourcir la manche ou de répéter.
- **Décennies de jeunesse** (`src/engine/core/generations.ts`) : à partir de la tranche d'âge, on estime les décennies où un joueur avait environ 8 à 20 ans (année de référence 2026). Âge inconnu : aucune décennie supposée.
- **Stratégies** : *Universel* (préférer les contenus sans époque marquée), *Équilibré* (servir à tour de rôle les décennies des générations présentes), *Croisé* (pour un joueur, préférer les décennies des autres générations de la table). Pour les contenus partagés par toute la table, la référence est le plus jeune joueur : en Croisé, les plus jeunes découvrent donc les références des aînés.
- **Ambiance « Générations »** : Mix + références croisées + comptage « tous ensemble ».

## Chronologie · `order` (`mechanics/order/reducer.ts`)

Chacun son tour, un joueur reçoit une série d'événements (3 à 5) présentée dans le désordre, jamais déjà rangée. Il les touche du plus ancien au plus récent ; retoucher un événement le retire, et le dernier restant se place tout seul (aucun glisser-déposer). Phases : `handoff → ordering → reveal → (handoff …) → finished`. Score : une part égale des 100 points par événement à la bonne place (4 événements : 0, 25, 50 ou 100). L'action `submit` refuse un ordre incomplet ou en double. Une série par joueur en Mix, deux à la carte, choisie selon l'âge de chaque joueur.

## La majorité · `poll`, variante « à la table » (`mechanics/poll/reducer.ts`)

Le téléphone reste au centre. Une question de préférence, sans bonne réponse : chacun pense à ce que la majorité de la table va choisir, puis tout le monde montre son choix avec les doigts au signal. L'animateur note le choix de chacun (`record` exige un choix valide pour chaque joueur, et seulement eux). La majorité est l'option la plus choisie, seule en tête, avec au moins 2 voix : ceux qui l'ont choisie marquent 100 points. Égalité en tête : personne ne marque. Phases : `question → reveal → (question …) → finished`. 3 questions en Mix, 5 à la carte, 3 joueurs minimum. La même mécanique servira au vote simultané en multijoueur (Phase 5).

## Multijoueur · quiz simultané (`mechanics/answer/simultaneous.ts`, `src/multiplayer`)

- **Mécanique** : tout le monde voit la même question sur son téléphone. Révélation dès que tous les joueurs présents ont répondu, ou à l'échéance (clôture demandée par n'importe quel téléphone, vérifiée avec l'heure du serveur, une seule fois). Réponse refusée au-delà de l'échéance + 500 ms. 100 points par bonne réponse. Questions choisies pour le plus jeune joueur.
- **Projections** : la vue publique ne contient ni la bonne réponse ni les choix des autres avant la révélation ; la vue privée donne seulement « mon choix ». Jamais d'âge dans une vue.
- **Salon** (`room.ts`) : lobby, noms uniques, réglages et lancement par l'organisateur, transfert d'organisateur (automatique au joueur arrivé le plus tôt s'il part), départ et retour, revanche sans répéter les questions, ou retour au salon d'attente (« Changer de jeu ou de réglages », action `to_lobby`, organisateur seulement) pour lancer un autre jeu avec la même tablée. L'acteur d'une action est toujours l'identité authentifiée.
- **Serveur** (`service.ts`) : charge, applique le reducer, écrit en « comparer puis écrire » sur la version (réessai en cas de conflit), diffuse la vue publique sur `room:<CODE>` et la vue privée sur `room:<CODE>:<joueur>`. Stockage Supabase (`supabaseStore.ts`, fonctions SQL `create_room` / `commit_room`) ou en mémoire pour les tests (`MULTIPLAYER_STORE=memory`).
- **Client** (`src/features/multiplayer`) : instantané via `/api/salons/<code>/etat` (avec l'heure du serveur pour le décalage d'horloge), puis temps réel ; relecture de l'instantané après une coupure ou un message manqué.

## Médias (Phase 6, `src/media`)

- **`MediaProvider`** : d'où vient le son. `local` (fichier libre hébergé dans `public/sons`), `dj` (l'organisateur joue depuis son propre service de musique : l'appli ne diffuse rien et ne stocke que des métadonnées), `youtube-search` (lien « Voir le clip » vers une recherche YouTube, seulement à la révélation, ouvert dans un nouvel onglet). Aucun lecteur tiers n'est intégré ni contourné.
- **`useSound(src)`** : lecture d'un fichier local au toucher (jamais en lecture automatique), avec état `playing` / `failed` (échec affiché clairement, la manche reste jouable).
- Les fichiers de sons ont un nom opaque (`sha1("gb-sons-" + id)`, 6 caractères) : le nom du fichier ne trahit pas la réponse.

## Mécanique « animateur » · `host` (`mechanics/host/reducer.ts`)

Un animateur fait deviner, les autres répondent à voix haute, puis l'animateur révèle et coche qui a trouvé (100 points chacun). L'animateur ne marque pas (`host_cannot_score`, score maximum 0 pour la normalisation). Phases : `prompt → reveal → (prompt …) → finished`.

- **Blind test DJ** (3 joueurs minimum, hors Mix) : sur un seul téléphone, le DJ tourne à chaque manche ; il voit le morceau à lancer dans son appli de musique (titre, artiste, année), puis révèle. 5 morceaux en Mix (jamais, en pratique), 8 à la carte.
- **Reconnais le son** (2 joueurs minimum, dans le Mix) : le téléphone joue un son libre (bouton), 2 à 4 propositions, révélation avec le crédit de l'auteur et de la licence. 4 sons en Mix, 8 à la carte.

En multijoueur (`games/multi/rules.ts`) :

- **Reconnais le son** : chacun touche une proposition sur son téléphone, le son se joue sur chaque téléphone. La vue publique contient le fichier et les propositions, jamais la bonne réponse avant la révélation.
- **Blind test DJ** (`djHost`) : l'organisateur est le DJ, il ne fait pas partie des joueurs de la manche et reçoit le morceau dans sa seule vue privée (`me.dj`). Les autres choisissent le titre parmi 4 propositions (leurres de la même décennie). Jamais dans le Mix, ni en local ni en multijoueur (`inMix: false`).
