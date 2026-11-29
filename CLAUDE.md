# CLAUDE.md : mémoire de travail

## État actuel

- **Phase 0 validée par Tim (28/11/2026)** : 9 mécaniques, ordre local → multijoueur, Vercel (hébergement) + Supabase (comptes et backend).
- **Direction artistique retenue : C « Pièces »** (jeu de société premium, pions et jetons, animations physiques à ressort), enrichie de la simplicité d'usage de B (création en assistant 3 étapes, gros boutons) et de son halo en dégradé d'arrière-plan.
  - Typo v2 : **Gabarito** (titres, logo, chiffres) + **Figtree** (texte). Fraunces et Plus Jakarta abandonnées (avis de Tim).
  - Chrono : anneau de progression + secondes en chiffres (les points n'étaient pas lisibles comme un chrono).
  - Prototypes : canevas privé claude.ai, jetable, hors dépôt.
- **Phase 1 livrée (28/11/2026)** : projet Next.js 16 en place. Quiz local « chacun son tour » sur un seul téléphone, accueil, ludothèque, réglages (thème clair/sombre/auto sans flash, animations réduites, grande taille de texte). 34 tests unitaires + 8 tests end-to-end au vert. Voir `docs/ARCHITECTURE.md` et `docs/GAME_ENGINE.md`.
- **Phase 2 livrée** : moteur de partie, mode **Mix** roulant, formats (3/6/10/libre), entracte, scores normalisés sur 100, niveau 1-5 réglable (aussi entre les manches), modes **individuel / équipes (équilibrées par génération) / coopératif**, et 6 jeux : Quiz, Info ou intox (animateur), Juste chiffre (estimations secrètes), Qui suis-je ? (lecteur tournant), Fais-le deviner (3 variantes), L'Imposteur. Spike Realtime reporté au début de la Phase 4.
- **Phase 3 livrée (28/11/2026, PR ouverte)** : thèmes (catégories en cartes, préférence forte avec complément si trop peu), références générationnelles Universel / Équilibré / Croisé (`src/engine/core/generations.ts`), ambiance « Générations » (Mix + croisé + tous ensemble), tablées favorites (`savedTables.ts`), page `/bibliotheque` (relecture, signalements locaux, vérification d'import JSON), 2 nouveaux jeux : **Chronologie** (mécanique `order`, toucher dans l'ordre) et **La majorité** (mécanique `poll`, vote aux doigts, majorité unique ≥ 2 voix). **i18n faite** : tous les textes d'interface dans `src/i18n/fr.ts` (`t.*`), un test refuse le texte en dur dans les composants. Reste hors code : test réel à 3 générations et relecture des contenus par Tim. Import avec écriture en base : Phase 4.
- **Phase 4 livrée (29/11/2026, PR à ouvrir avec l'accord de Tim)** : décisions de Tim : région **Paris**, comptes **15 ans et plus** (vérifié aussi par la base à l'inscription), **email + mot de passe**, **un seul projet Supabase** (décision du 29/11/2026 : limite de 2 projets gratuits atteinte, Tim garde son autre projet ; aperçus et production partagent la même base jusqu'à la bêta, migrations testées en local puis annoncées avant application, comptes de test supprimés après usage ; à réévaluer avant la bêta publique). Fait : migrations `supabase/migrations` (profils, préférences, tablées, historique, bibliothèque de contenus) avec RLS, testées par `npm run db:test` (Postgres local + pgTAP, imitation de Supabase dans `supabase/tests/local`). Comptes : `src/features/account` (store, sync appareil d'abord, écrans `/compte`), routes `/auth/confirm`, `/api/compte/suppression` (clé secrète), `/api/contenus/import` (admin). Pas de `proxy.ts` (pages statiques, la session est rafraîchie par le navigateur). Sans variables Supabase, comptes « bientôt ». Projet Supabase `grand-bazar` (ref `kktowjdrulyyfizuhoju`, Postgres 17) : migrations appliquées le 29/11/2026 via l'API de gestion (jeton limité au projet, 24 h, droits Database + Auth Config ; la modification de la config Auth exige `project_admin_write`, donc réglages Auth faits par Tim dans le tableau de bord), historique dans `supabase_migrations.schema_migrations`. Environnement cloud « game » : accès réseau à `kktowjdrulyyfizuhoju.supabase.co`. Vercel : projet `grandbazar` (équipe tim1-ada1), aperçus `grandbazar-git-<branche>-tim1-ada1.vercel.app`. Fait le 29/11/2026 : variables Vercel (Production et Preview), URL de redirection, test réel par Tim sur l'aperçu (inscription, confirmation, thème, tablée, partie retrouvés après reconnexion), Tim nommé admin. Spike Realtime validé (`/labo/temps-reel`, migration `labo_members` + politiques `realtime.messages`, jetable, à retirer en Phase 5) : présence, ~100 ms, étanchéité (Unauthorized), reconnexion après mode avion testée par Tim. Invités de test supprimés. `.env.development.local` (ignoré par git) contient l'URL et la clé publishable pour `npm run dev` ; le build de prod local reste sans comptes pour l'e2e.
- **Phase 5 livrée (01/12/2026, PR 2/2 ouverte)** : quiz simultané multijoueur codé et testé en local : `src/engine/mechanics/answer/simultaneous.ts`, `src/multiplayer` (code, room, service, memoryStore, supabaseStore, server), routes `/api/salons/...`, écran `/salon` (QR code via `qrcode`). Migration `20261130100000_rooms.sql` appliquée le 30/11/2026. **Test réel validé par Tim** (ordinateur + téléphone : QR code, partie complète, chrono, mode avion, revanche). Correctifs trouvés en test : vérification d'origine derrière Vercel (hôte transféré), session d'invité supprimée remplacée automatiquement (`ensureIdentity` vérifie avec `getUser`). Page labo retirée du code ; migration `20261130120000_remove_realtime_spike.sql` (DROP de `labo_members`, vide) appliquée le 30/11/2026 avec l'accord explicite de Tim. E2E multi-téléphones avec `MULTIPLAYER_STORE=memory`. Phase 5 (2/2) : moteur générique `engine/mechanics/simultaneous.ts` + règles `games/multi/rules.ts` (quiz, info-intox, juste-chiffre, la-majorite, chronologie), salon multi-manches (Mix 3/6/10, jeu seul, entracte, équipes, tous ensemble), écrans `features/multiplayer/Room.tsx` + `RoundBodies.tsx`. Migration de nettoyage `20261201100000_cleanup_jobs.sql` (pg_cron : salons expirés chaque heure, invités anonymes inactifs 7 j sans salon chaque nuit ; jamais les comptes) appliquée le 01/12/2026 avec l'accord de Tim (tâches cron actives : salons à :17 chaque heure, invités à 03:41 UTC).
- **Phase 6 codée (29/11/2026, à tester par Tim puis PR avec son accord)** : choix de Tim : DJ + Reconnais le son, sons libres crédités, lien « Voir le clip », étude Deezer. `src/media` (`MediaProvider` local / dj / youtube-search, `useSound`), mécanique `host` (`engine/mechanics/host`, l'animateur ne marque pas), jeux `blind-test` (3+ joueurs, `inMix: false`, DJ tournant en local ; en multijoueur l'organisateur est DJ, exclu des joueurs, morceau dans sa seule vue privée `me.dj`, 4 titres proposés) et `reconnais-le-son` (2+ joueurs, dans le Mix). Packs : `starter-blind-test.json` (64 morceaux, métadonnées seulement), `starter-sons.json` (23 sons de Wikimedia Commons, licences PD / CC0 / CC BY uniquement, crédit affiché « extrait coupé et normalisé »), fichiers `public/sons/<sha1 6>.mp3` (noms opaques). Sons générés avec des scripts jetables (scratchpad, hors dépôt). Deezer : conditions officielles non lues (`developers.deezer.com` bloqué par le réseau de l'environnement), rien d'intégré. Appareil diffuseur reporté.
  - Vraie cause du retour de Tim (« Jouer à Blind test DJ » lançait Reconnais le son) : sur `/jeux`, tous les boutons « Jouer à … » menaient à `/jouer` sans le jeu, donc la partie reprenait les derniers réglages (un Mix). Corrigé et **validé par Tim sur l'aperçu** (Reconnais le son et Blind test DJ fonctionnent) : `/jouer?jeu=<id>` présélectionne le jeu (joueurs gardés, partie en cours abandonnée, paramètre retiré de l'adresse), et le lancement est bloqué avec une explication si le jeu demande plus de joueurs. Autres correctifs trouvés en cherchant : bouton « Changer de jeu ou de réglages » en fin de partie (action `to_lobby`, retour au salon d'attente ; avant, seule la revanche existait et relançait le même jeu). Trouvé en lisant le code : la contrainte `rooms_status_check` refusait le statut `intermission` (entracte du Mix multijoueur) → migration `20261202100000_room_intermission_status.sql` (élargit la contrainte, aucune donnée touchée), testée en local, **à appliquer en production avec l'accord de Tim** (nécessite un jeton d'API de gestion).
- Retour de Tim : les questions étaient trop simples. Réponse : échelle 1-5 + réglage « Niveau » + contenus niveaux 3 à 5 ajoutés. Continuer à enrichir les niveaux 4-5.
- Packs de démarrage : 614 contenus hors médias (quiz 132, Info ou intox 54, Juste chiffre 54, Qui suis-je 67, Fais-le deviner 110, Imposteur 94, Chronologie 47, La majorité 56), statut `review` (relecture humaine à faire, via la page /bibliotheque). Générés/édités avec des scripts jetables ; packs en JSON indenté d'un espace.
- Logo retenu : piste 2 « le joyeux mélange » (lettres de « bazar » en vrac), composant `src/components/ui/Logo.tsx`. Icônes d'application (`src/app/icon.png`, `apple-icon.png`) générées par `node scripts/generate-icons.mjs` (monogramme « gb » sur violet) ; manifeste dans `src/app/manifest.ts`.
- Podium des résultats : colonnes façon B (pas de jauges).
- Document de référence : `docs/PHASE_0_CADRAGE.md`. Suivi : `docs/ROADMAP.md`.
- Nom de travail **provisoire** : « Grand Bazar ». Tim veut un nom parlant et fun dans l'esprit « Un joyeux mélange » ou « Grand Bazar » (Plouf a été écarté). Le nom devra vivre uniquement dans `src/config/app.ts` (jamais en dur ailleurs).

## Vision (résumé)

Une boîte de jeux de société sur téléphone qui compose une soirée selon les personnes autour de la table. Elle est intergénérationnelle (de 6 à plus de 71 ans), gratuite, sans pub ni alcool, et jouable sans compte. Le mode **Mix** (enchaînement automatique de jeux variés) est le cœur du produit. Supports : un téléphone partagé, chacun son téléphone, à distance, et plus tard un écran complémentaire.

## Stack

Installée : Next.js 16.4 (App Router, `cacheComponents`), React 19.3, TypeScript strict, Tailwind 4.3, Motion 14, Zod 4, Fontsource (Figtree, Gabarito), Vitest 5, Playwright 1.63 (aligné sur le Chromium préinstallé, `/opt/pw-browsers`).
Prévue : Supabase (Phase 4), idb + Serwist (Phase 9), Vercel.

**Attention Next 16** : lire `node_modules/next/dist/docs/` avant d'utiliser une API (voir AGENTS.md). Pas de `Date.now()` dans le rendu d'un composant client pré-rendu (erreur de build) : lire l'heure dans un effet.

## Commandes

`npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck` · `npm test` · `npm run e2e` (serveur de prod sur le port 3100 ; tuer tout `next-server` resté actif avant de relancer, sinon Playwright réutilise un serveur périmé).

## Décisions structurantes (validées le 28/11/2026)

1. **9 mécaniques** (`answer`, `estimate`, `order`, `reveal`, `perform`, `deduce`, `write-vote`, `poll`, `draw`). Les jeux sont des déclinaisons de ces mécaniques.
2. **Moteur pur** dans `src/engine` : reducers déterministes (temps et rng injectés), sans React ni réseau. Le même code sert au LocalRuntime (appareil) et au RemoteRuntime (serveur).
3. **Le serveur fait autorité en multijoueur** : Route Handlers Next.js, transaction Postgres avec `state_version`, puis Realtime Broadcast vers des canaux privés (vue publique et vue par joueur). Postgres est la source de vérité.
4. **Chronos** : `phase_deadline_at` côté serveur, transitions « paresseuses » idempotentes déclenchées par les clients, aucune écriture par seconde.
5. **Projections public / privé / secret** : un client ne reçoit jamais plus que sa vue. `round_secrets` est accessible au serveur uniquement.
6. **Invités** : authentification anonyme Supabase (identité technique, sans email).
7. **Blind test** : mode DJ (l'organisateur joue depuis son propre service), Reconnais le son (sons originaux ou CC0), YouTube seulement pendant la révélation. Aucun contournement des lecteurs tiers.

## Règles non négociables

- Pas de secrets dans Git, dans les logs ou dans le navigateur. Pas de clé serveur côté client.
- Les mots de passe sont gérés uniquement par Supabase Auth.
- RLS sur toutes les tables exposées, et les actions sensibles sont validées côté serveur.
- Ne jamais présenter une fonctionnalité comme faite si elle n'a pas été vérifiée. Pas de faux boutons, pas de fausses stats. Les données de démo sont identifiées comme telles.
- After Dark est désactivé par défaut et bloqué dès qu'un mineur ou un âge inconnu est présent.
- Contenus originaux uniquement. Les faits doivent avoir une source et une date de vérification.
- Accessibilité : contraste AA, focus visible, alternatives au glisser-déposer, `prefers-reduced-motion`, chronos désactivables.

## Workflow Git

- Branche de travail : `claude/digital-board-games-app-szmzij`. Commits conventionnels (`feat:`, `fix:`, `docs:`…).
- Pas de PR, de merge, de déploiement en production ni d'opération destructive sans l'accord de Tim.

## Collaboration

Tim (communication, DA, UX) n'est pas développeur expert. Il faut lui expliquer les choix techniques importants (options, recommandation, conséquences) et lui demander son accord sur le design, le nom, l'architecture, les coûts, la prod et les services externes. Après chaque étape : ce qui a été fait, ce qui a été testé, comment tester, les limites restantes, la mise à jour de la documentation et la suite proposée.
