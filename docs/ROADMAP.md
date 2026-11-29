# Roadmap

> Document vivant, mis à jour à chaque étape.
> Légende : ⬜ à faire · 🟨 en cours · ✅ fait et vérifié · ⏸ reporté

Principe : chaque phase livre une **tranche verticale utilisable** (interface, logique, données, erreurs, tests et documentation). On ne passe à la phase suivante qu'après la validation du critère de sortie.

| Phase | Contenu | Critère de sortie | Statut |
|---|---|---|---|
| **0. Cadrage** | Vision, risques, naming, DA, UX, architecture, modèle de données, stratégies | Décisions D1 à D4 validées (voir `PHASE_0_CADRAGE.md` §22) | ✅ |
| **0 bis. Prototypes DA** | 3 directions × 6 écrans, mobile, clair et sombre, jetables | Direction artistique choisie | ✅ C « Pièces » + simplicité et halo de B ; logo 2 « joyeux mélange » |
| **1. Fondations et quiz local** | Next.js, TS strict, Tailwind, tokens, thèmes clair/sombre/auto sans flash, navigation, accueil, `config/app.ts`, i18n, registre des jeux, moteur `core` + mécanique `answer`, parcours « Un téléphone », gestion des joueurs, **Quiz complet**, résultats, tests unitaires, CI, premier déploiement Vercel Preview | 2 à 4 joueurs terminent une vraie partie de quiz sur un téléphone et voient un classement | ✅ vérifié par tests e2e, déployé sur Vercel |
| **2. Moteur local et Mix** | Machine à états de session, chronos, tours, équipes, coop, normalisation, file d'équité, compositeur Mix (rapide/standard), transitions animées, jeux : Info ou intox, Juste chiffre, Fais-le deviner (3 variantes), Qui suis-je ?, Imposteur (écran de passage). **Spike Realtime** (preuve de concept jetable) | Une partie Mix locale enchaîne 6 formats sans accroc, et le spike valide le flux action → broadcast → reconnexion | ✅ 6 jeux (Quiz, Info ou intox, Juste chiffre, Qui suis-je ?, Fais-le deviner en 3 variantes, Imposteur), Mix, formats, entracte, normalisation, niveau 1-5, équipes et coopératif. Spike Realtime reporté en Phase 4 |
| **3. Contenus et générations** | Schémas Zod des contenus, pipeline JSON → validation, catégories visuelles, tranches d'âge, classification, stratégies générationnelles, tablées favorites (locales), bibliothèque initiale (premier lot vérifié), Chronologie, La majorité | Une partie composée pour 3 générations respecte les âges et diversifie les décennies (test automatisé + test réel) | ✅ Thèmes, références générationnelles (Universel, Équilibré, Croisé), ambiance Générations, tablées favorites, bibliothèque de relecture et vérification d'import, **Chronologie** (`order`) et **La majorité** (`poll`), 614 contenus couvrant 1960 à 2020, textes de l'interface extraits (i18n). Vérifié par tests automatisés ; test réel en famille à faire par Tim. Import avec écriture en base et administration : Phase 4 |
| **4. Supabase et comptes** | Projets dev/prod, migrations, Auth (email, confirmation, reset, suppression), profils, préférences, RLS + tests pgTAP, invités anonymes, historique élémentaire, import des contenus en base, administration minimale | Un compte retrouve ses données après reconnexion, et les invités jouent sans compte | ✅ Décisions validées (Paris, comptes 15 ans et plus, email + mot de passe, un seul projet Supabase pour l'instant). Migrations et RLS testées (42 tests pgTAP en local), comptes, synchronisation, historique, import et administration minimale codés. Projet branché, migrations appliquées, critère vérifié en vrai par Tim le 29/11/2026 (compte retrouvé après reconnexion). **Spike Realtime validé** (`/labo/temps-reel`) : salons privés étanches, présence, aller-retour 80 à 115 ms, reconnexion après mode avion vérifiée sur vrai téléphone |
| **5. Multijoueur** | Salons, codes, QR, liens, lobby animé, équipes, Realtime (broadcast privé, presence), RemoteRuntime, chronos serveur, réponses simultanées, reconnexion, absences, transfert d'organisateur, permissions. D'abord Quiz, puis les autres jeux | Plusieurs appareils terminent une même partie avec des résultats cohérents, y compris après une coupure réseau | ⬜ |
| **6. Médias et blind test** | `MediaProvider`, blind test « DJ », Reconnais le son (sons originaux/CC0), révélation YouTube, étude Deezer, appareil diffuseur | Un groupe joue un blind test conforme dans des conditions prévisibles | ⬜ |
| **7. Nouveaux jeux** | Je complète / L'excuse parfaite (write-vote), Dessine-moi, Top 5, Mauvaises réponses, Emoji mystère, Battle de mots, mode Conversation, After Dark (avec ses garde-fous) | Chaque jeu ajouté a ses tests de règles et un test réel en groupe | ⬜ |
| **8. Groupes et packs** | Groupes privés, invitations, historique, statistiques privées, éditeur de packs, prévisualisation, partage (privé/groupe/lien), signalement | Un groupe retrouve ses parties et joue avec un pack perso | ⬜ |
| **9. PWA et hors ligne** | Serwist, manifeste, packs téléchargeables (IndexedDB), reprise de partie, synchronisation facultative | Une partie locale complète se joue en mode avion | ⬜ |
| **10. Enrichissement** | Écran complémentaire, surprises, finale avancée, roue, IA pour les packs, import CSV, cartes de résultats partageables | Selon la fonctionnalité | ⬜ |
| **11. Production** | Audits (a11y, perfs, RLS, contenus, droits médias, âge), domaine, bêta privée | Bêta privée avec de vrais groupes | ⬜ |

**En continu :** production éditoriale (objectifs §115 du brief), tests visuels sur mobile compact, standard, tablette et desktop, en clair et en sombre.

## Reste à faire hors code

- Relecture humaine des 614 contenus (page /bibliotheque : signaler puis copier la liste).
- Test réel de la Phase 3 : une partie « Générations » avec au moins 3 générations autour de la table.
- Fait en Phase 3 : les textes de l'interface sont extraits dans `src/i18n/fr.ts` (une seule langue pour l'instant ; le choix de la langue viendra avec la deuxième).
- Spike Realtime fait en Phase 4. À reprendre en Phase 5 : réessai propre après l'erreur passagère « MissingPartition » (première connexion du jour), remplacement de `labo_members` par `room_players`, suppression de la page labo.
- Avant la bêta publique : protection anti-abus des connexions invité (CAPTCHA invisible, par exemple Turnstile), nettoyage périodique des invités inactifs, service SMTP dédié, second projet Supabase ou offre payante.
