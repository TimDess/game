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
- **review** : relecture humaine en cours. *Le pack de démarrage actuel (35 questions) est à ce statut : rédigé et sourcé, mais pas encore relu ligne à ligne par un humain.*
- **published** : relu et vérifié (`verifiedAt` renseigné).

## Format (quiz)

Voir `src/content/schema.ts`. Champs clés : `id`, `category`, `difficulty` (1 à 3), `minAge`, `rating`, `decades`, `scope`, `prompt`, `options` (2 à 4), `answerIndex`, `explanation`, `sources`, `review`.

Les packs vivent dans `src/content/packs/*.json` et sont validés au build et par les tests.
