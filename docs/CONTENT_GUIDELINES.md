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
- **review** : relecture humaine en cours. *Les packs de démarrage (73 quiz, 35 Info ou intox, 25 Juste chiffre, 26 Qui suis-je ?, 60 cartes Fais-le deviner, 42 paires Imposteur, soit 261 contenus) sont à ce statut : rédigés et sourcés, mais pas encore relus ligne à ligne par un humain.*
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

Les cartes de Fais-le deviner et les paires de l'Imposteur ne sont pas factuelles : elles n'exigent pas de source. Une carte n'est marquée `mimable` que si elle peut être mimée sans difficulté ni contact physique.
