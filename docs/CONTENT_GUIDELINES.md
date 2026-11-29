# Règles éditoriales des contenus

## Principes

- Contenus **originaux** : aucune carte ni question copiée d'un jeu commercial.
- Faits **sourcés** : chaque question factuelle cite au moins une source (le schéma refuse une question sans source).
- Pas d'ambiguïté : une seule bonne réponse défendable. En cas de doute, on reformule ou on retire la question.
- Statistiques datées, unités claires.
- Ton léger, jamais scolaire, jamais humiliant.
- L'âge minimal (`minAge`) est une indication de compréhension et de pertinence, pas une mesure de connaissances.

## Cycle de vie

`draft` → `review` → `published` → `archived`

- **draft** : brouillon (y compris ceux proposés par Claude).
- **review** : relecture humaine en cours. *Les packs de démarrage sont à ce statut : rédigés et sourcés, mais pas encore relus ligne à ligne par un humain. Volumes (fin de Phase 3) : 132 quiz, 54 Info ou intox, 54 Juste chiffre, 67 Qui suis-je ?, 110 cartes Fais-le deviner, 94 paires Imposteur, 47 séries Chronologie, 56 questions La majorité, soit 614 contenus.*
- **published** : relu et vérifié (`verifiedAt` renseigné).

## Format (quiz)

Voir `src/content/schema.ts`. Champs clés : `id`, `category`, `difficulty` (1 à 5), `minAge`, `rating`, `decades`, `scope`, `prompt`, `options` (2 à 4), `answerIndex`, `explanation`, `sources`, `review`.

Les packs vivent dans `src/content/packs/*.json` et sont validés au build et par les tests.

## Échelle de difficulté

| Niveau | Libellé | Repère |
|---|---|---|
| 1 | Très facile | un enfant de 7-8 ans peut trouver |
| 2 | Facile | culture générale de base, connue de presque tous |
| 3 | Moyen | demande un peu de réflexion ou de culture |
| 4 | Difficile | pour les curieux et les habitués des quiz |
| 5 | Expert | précis, souvent contre-intuitif |

Les autres jeux (Info ou intox, Juste chiffre) ont leur propre format (`statementItemSchema`, `estimateItemSchema`). Une valeur qui évolue (population, nombre de pays…) doit indiquer sa date de référence (`referenceDate`).

Les cartes de Fais-le deviner, les paires de l'Imposteur et les questions de La majorité ne sont pas factuelles : elles n'exigent pas de source.

**Chronologie** (`chronoSetSchema`) : une série de 3 à 5 événements, rangés du plus ancien au plus récent, avec des années strictement croissantes (le schéma refuse deux années égales : une seule bonne réponse). Les années avant notre ère sont négatives (−2560 = 2560 av. J.-C.). Une série facile espace largement les dates ; une série experte les rapproche.

**La majorité** (`pollItemSchema`) : une question de préférence sans bonne réponse, 2 à 4 choix courts (36 caractères maximum), jamais clivante ni gênante pour un enfant. Une carte n'est marquée `mimable` que si elle peut être mimée sans difficulté ni contact physique.

**Reconnais le son** (`soundItemSchema`) : un fichier `/sons/<6 caractères>.mp3` (nom opaque), 2 à 4 propositions, et un **crédit obligatoire** : auteur, licence, page source. Seules les licences libres sont acceptées par le schéma : domaine public, CC0 ou CC BY (toutes versions). Les licences « NC », « ND » et « SA » sont refusées (usage commercial futur, modification du fichier). Les sons viennent de Wikimedia Commons ; chaque fichier est coupé (8 s environ), normalisé en volume et converti en mp3 mono (modification autorisée par ces licences, indiquée dans le crédit). Le crédit est affiché à la révélation et dans la bibliothèque.

**Blind test** (`songItemSchema`) : **uniquement des métadonnées** (titre, artiste, année, source). Aucun extrait audio n'est stocké ni diffusé par l'appli : le DJ joue le morceau depuis son propre service de musique. Le lien « Voir le clip » est une recherche YouTube, jamais une vidéo intégrée.

## Décennies et relecture

- Le champ `decades` indique l'époque d'une référence (par exemple `["1980s"]`). Il sert aux références générationnelles : un contenu sans époque marquée est considéré comme universel.
- La page **/bibliotheque** affiche tous les contenus avec leurs réponses et leurs sources. Chaque contenu peut être signalé (stockage local), puis la liste copiée pour correction.
- La même page vérifie un pack JSON avant import (format, réponses, sources, doublons). Rien n'est enregistré : l'import réel en base viendra avec Supabase (Phase 4).
