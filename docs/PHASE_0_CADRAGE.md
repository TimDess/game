# Phase 0 : cadrage

> Statut : **validé le 28/11/2026** (D2 à D4). Direction artistique en cours de choix sur prototypes. Aucune ligne de code applicatif n'a encore été écrite.
> Nom de travail : **Grand Bazar** (provisoire, il sera centralisé dans `src/config/app.ts` dès la Phase 1). Retour de Tim : il veut un nom plus parlant et fun, dans l'esprit « Un joyeux mélange » ou « Grand Bazar ». Les pistes ci-dessous restent une base de travail.
> Date : 28 novembre 2026.

Sommaire :

1. Compréhension du produit
2. Avantages du concept
3. Risques et difficultés
4. Améliorations proposées
5. Naming : 32 pistes
6. Top 5 des noms
7. Trois directions artistiques
8. Expérience utilisateur
9. Navigation
10. Le mode Mix en détail
11. Jeux prioritaires pour la bêta
12. Architecture technique
13. Architecture du moteur de jeux
14. Modèle de données Supabase initial
15. Stratégie multijoueur
16. Stratégie hors connexion
17. Blind test : options légales et techniques
18. Workflow Claude Code, GitHub, Supabase et Vercel
19. Services à préparer
20. Coûts et limites des offres gratuites
21. Roadmap (renvoie vers `docs/ROADMAP.md`)
22. Décisions à prendre ensemble

---

## 1. Compréhension du produit

**En une phrase :** une boîte de jeux de société sur téléphone qui compose une soirée à la place du groupe, en fonction de qui est là.

Ce que je retiens comme essentiel :

- **L'unité du produit est la tablée, pas le joueur.** On ne lance pas « un quiz ». On décrit qui est autour de la table (combien de personnes, quelles générations, quel support, quelle ambiance) et l'application s'adapte. C'est la promesse « le jeu qui s'adapte aux personnes autour de la table ».
- **Le Mix est le produit.** Les jeux à la carte sont là pour fidéliser et rassurer, mais la différence se joue sur l'enchaînement : la surprise, le rythme et les transitions. Jackbox vend des jeux, nous vendons une soirée.
- **Zéro friction.** Pas de compte, pas d'écran central, pas de matériel. Un téléphone suffit, et chacun peut rejoindre avec le sien.
- **Intergénérationnel par conception.** On distingue trois choses : l'âge minimal du contenu, les références générationnelles et la difficulté. C'est ce qui permet à une grand-mère et à un enfant de 9 ans de passer une bonne soirée ensemble.
- **Bienveillant et gratuit.** Pas d'alcool, pas d'humiliation, pas de pub de notre fait, pas de paywall.
- **Une vraie app.** Elle doit être déployable, sécurisée, multijoueur pour de vrai et utilisable hors connexion quand c'est possible.

## 2. Avantages du concept

| Avantage | Pourquoi c'est fort |
|---|---|
| **Pas d'écran central obligatoire** | C'est la principale limite de Jackbox (télé ou PC indispensable). Chez nous, ça marche au restaurant, dans le train ou chez les grands-parents. |
| **Le Mix comme signature** | Aucun concurrent grand public ne compose automatiquement une soirée multi-formats en tenant compte des générations. Le concept se raconte facilement : « tu dis qui est là, on s'occupe du reste ». |
| **Marché familial mal servi** | Les party games du marché visent les 18-35 ans ou les enfants. L'entre-deux familial (Noël, repas du dimanche) est peu couvert en numérique. |
| **Un usage qui revient chaque année** | Fêtes, vacances, anniversaires, mariages : des pics d'usage naturels, et du bouche-à-oreille à chaque partie. |
| **La viralité est dans le jeu** | Chaque partie multijoueur fait installer ou ouvrir l'app à 3 à 19 personnes (QR code). |
| **Le contenu est une donnée** | Un moteur modulaire et une bibliothèque en base permettent d'ajouter des jeux et des packs sans réécrire l'app. |
| **Packs personnalisés** | « Quiz sur notre groupe d'amis » ou « Anniversaire de Thomas » : un contenu irremplaçable qui crée de l'attachement. |
| **Gratuit et éthique** | C'est un argument de communication en soi (et un bon terrain pour Couche.12). |

## 3. Risques et difficultés

Classés du plus critique au moins critique.

1. **Le périmètre.** 28 jeux × 4 configurations (téléphone partagé, local, distance, écran complémentaire) × 6 modes, c'est des centaines de combinaisons. Sans discipline, on aura 28 jeux moyens au lieu de 8 excellents. *Parade : des moteurs de mécaniques réutilisables (§4.1) et une bêta à 8 jeux.*
2. **Le contenu est le vrai goulot d'étranglement.** Plus de 1 000 cartes originales, drôles, vérifiées et classées par âge et par génération, c'est un travail éditorial énorme, plus long que le code. Une seule question fausse abîme la confiance. *Parade : un pipeline éditorial (brouillon → vérification → publication), des sources obligatoires pour les faits, la possibilité pour moi de proposer des brouillons, mais une validation humaine systématique.*
3. **Les droits musicaux.** Le blind test est très attendu, mais c'est le jeu le plus contraint juridiquement (§17). Il faut éviter de promettre un « vrai blind test avec n'importe quelle chanson » au lancement.
4. **Le temps réel sans serveur permanent.** Vercel n'exécute pas de serveur en continu. Les chronomètres, les fins de manche et les reconnexions doivent fonctionner sans boucle serveur (§15). C'est faisable, mais l'architecture doit être pensée dès le départ.
5. **Les mineurs et les données personnelles.** En France, l'âge de consentement numérique est de 15 ans (RGPD). Comme on accueille des enfants, il faut minimiser les données des invités et ne pas créer de compte pour les mineurs sans réflexion juridique. À faire vérifier avant le lancement public.
6. **Les enfants de 6 à 8 ans lisent mal ou lentement.** Un quiz écrit chronométré les exclut. *Parade : un mode « animateur » où quelqu'un lit à voix haute, des jeux visuels ou oraux, des chronos désactivables.*
7. **L'équilibrage générationnel est subjectif.** Personne ne peut garantir qu'une question est « équitable ». *Parade : répartir équitablement les occasions de briller (§10), pas les connaissances.*
8. **La confidentialité sur un téléphone partagé.** On protège contre les regards accidentels, pas contre la triche volontaire. Il faut le dire honnêtement.
9. **Les limites des PWA sur iOS.** Le stockage peut être purgé, il n'y a pas d'invite d'installation automatique, la lecture audio automatique est bloquée et les notifications sont limitées. Le hors connexion doit rester un bonus robuste, pas une promesse absolue.
10. **Les limites des offres gratuites** (§20). Le projet Supabase gratuit est mis en pause après une semaine d'inactivité, le quota de connexions Realtime est réduit, et l'offre Hobby de Vercel est réservée à un usage non commercial.
11. **La saisie de texte sur téléphone** est lente pour les enfants et les seniors. On privilégie les QCM, les sliders, les votes et les boutons, et on garde la saisie libre pour les jeux créatifs.
12. **Le naming et les marques.** Beaucoup de mots courts sont déposés. Une recherche d'antériorité (INPI, EUIPO, stores, domaines) est indispensable avant de choisir. Je ne peux pas la garantir moi-même.

## 4. Améliorations proposées

### 4.1 Des « mécaniques » plutôt que 28 jeux indépendants *(structurant)*

Les 28 jeux du brief reposent en réalité sur **9 mécaniques**. On code 9 moteurs solides, puis chaque jeu devient une *déclinaison* (contenu, règles, habillage) :

| Mécanique | Jeux couverts |
|---|---|
| `answer` (réponse unique, vérifiable) | Quiz, Info ou intox, L'intrus, Emoji mystère, Blind test (QCM/libre), Reconnais le son, Duel express |
| `estimate` (valeur numérique) | Juste chiffre |
| `order` (ordonner, associer) | Chronologie, Associations, Top 5 (variante liste) |
| `reveal` (indices progressifs) | Qui suis-je ?, Image mystère, Emoji mystère progressif |
| `perform` (un joueur actif fait deviner, validation humaine) | Fais-le deviner, Mots interdits, Mime, Ni oui ni non, Battle de mots |
| `deduce` (rôles secrets et vote) | L'Imposteur |
| `write-vote` (réponses créatives anonymes puis vote) | Je complète, L'excuse parfaite, La légende, Mauvaises réponses, En un mot |
| `poll` (opinion, prédiction) | La majorité, Qui me connaît ?, Conversation, Dilemmes |
| `draw` (dessin synchronisé) | Dessine-moi, Histoire dessinée |

Une nouvelle carte ou un nouveau jeu dans une mécanique existante ne demande alors **aucun nouveau moteur**.

### 4.2 La « tablée » comme objet central

Plutôt qu'un formulaire de configuration, l'écran clé est **« Qui est là ? »** : des avatars et une puce de génération facultative par personne. Une tablée peut être enregistrée (« Noël chez mamie », « Les potes du vendredi ») et rejouée en un geste. C'est la traduction directe du positionnement.

### 4.3 Un Mix « roulant » plutôt que planifié d'avance

Le moteur ne fige pas 10 manches au départ : il **planifie la manche suivante pendant l'entracte**. On peut ainsi modifier les préférences entre deux manches sans incohérence, réagir au rythme (si une manche a duré trop longtemps, la suivante est plus courte) et proposer des retours rapides (« encore ce jeu ! » ou « on passe »), utilisés localement et sans tracking.

### 4.4 Des règles en une phrase et une démo de 3 secondes

Chaque jeu a une **règle d'une phrase**, une **animation de démonstration** en boucle et un bouton « On connaît, go ». Les règles détaillées restent accessibles via un « ? ». On ne lit jamais de pavé de texte.

### 4.5 Le mode Animateur (téléphone partagé)

Une personne tient le téléphone et lit à voix haute, comme un présentateur télé. L'interface affiche alors de gros textes, la réponse cachée derrière un appui long et des boutons de validation clairs. C'est idéal pour les familles avec de jeunes enfants qui ne lisent pas encore et pour les seniors.

### 4.6 Le « Défi de la tablée », coopératif par défaut pour les familles

Dans le mode Générations, je propose que le score collectif soit l'option par défaut (« On a battu notre record : 14 cartes en 3 minutes ! »). Cela supprime la peur de perdre face aux enfants ou aux grands-parents.

### 4.7 Une file d'équité des joueurs

Le moteur tient un compteur de « temps sous les projecteurs » par joueur (tours actifs, duels, questions ciblées) et choisit en priorité ceux qui ont le moins joué. C'est mesurable, testable et juste, sans prétendre égaliser les connaissances.

### 4.8 Le contenu traité comme une donnée

Les cartes officielles sont stockées sous forme de fichiers JSON versionnés dans le dépôt et validés par Zod. Elles sont importées en base et téléchargeables en packs hors connexion. Plus tard, l'interface d'administration permettra d'éditer sans redéployer. Le contenu est relu, sourcé et testé comme du code.

### 4.9 Un blind test « DJ » sans risque juridique (§17)

L'organisateur diffuse les morceaux depuis **sa propre application de streaming** sur son téléphone ou son enceinte. Notre app gère la playlist mystère, les réponses, les scores et la révélation. Cela nous permet de proposer un blind test dès la bêta, sans héberger ni diffuser un seul extrait protégé.

### 4.10 Prêt pour l'international dès le départ

L'interface est en français au lancement, mais tous les textes passent par un système de traduction. Les contenus portent une langue et une portée culturelle (`fr`, `international`). Cela ne coûte presque rien au départ et laisse la porte ouverte à l'international.

### 4.11 Ce que je déconseille ou propose de repousser

- **Écran complémentaire, After Dark, packs publics, IA** : après la bêta (le brief va déjà dans ce sens).
- **20 joueurs sur un téléphone partagé** : au-delà d'environ 10 personnes, passer le téléphone devient pénible. Au-delà de 8 joueurs en téléphone partagé, je propose de basculer automatiquement en équipes.

## 5. Naming : 32 pistes

> Aucune disponibilité juridique ou commerciale n'a été vérifiée. Les notes sont mon appréciation, sur 5.
> Ori = originalité · Gra = potentiel graphique · Mém = mémorisation · Pro = prononciation · Int = potentiel international · Pos = adéquation au positionnement.

### Pistes initiales (notées pour comparer)

| Nom | Ori | Gra | Mém | Pro | Int | Pos | Total | Commentaire |
|---|---|---|---|---|---|---|---|---|
| **Encore** | 3 | 4 | 5 | 5 | 5 | 5 | **27** | « Encore une ! », l'indicateur de réussite devenu nom. Bilingue. Mot très courant, donc difficile à déposer et à trouver en ligne. |
| Méli | 3 | 4 | 4 | 5 | 4 | 4 | 24 | Doux et mélangé, mais un peu fragile seul et proche de prénoms. |
| Pêle-Mêle | 3 | 4 | 4 | 3 | 1 | 4 | 19 | Image juste, mais accents, trait d'union et difficile hors de France. |
| Clac | 3 | 4 | 4 | 5 | 3 | 3 | 22 | Énergique, mais évoque le clap et le claquement, pas le partage. |
| Shuffle | 2 | 3 | 4 | 3 | 5 | 3 | 20 | Très générique (le mode aléatoire de toutes les apps musicales). |
| Bunch | 3 | 3 | 3 | 2 | 4 | 3 | 18 | Prononciation incertaine en français. |
| À vous ! | 3 | 3 | 4 | 5 | 1 | 4 | 20 | Bel appel, mais introuvable en recherche et intraduisible. |
| Tour à Tour | 2 | 3 | 4 | 5 | 1 | 4 | 19 | Clair mais descriptif et long. |

### 24 nouvelles pistes

| Nom | Ori | Gra | Mém | Pro | Int | Pos | Total | Idée |
|---|---|---|---|---|---|---|---|---|
| **Plouf** | 5 | 5 | 5 | 5 | 4 | 5 | **29** | « Plouf plouf, ce sera toi… » : la comptine pour désigner qui commence, connue de toutes les générations. Le hasard bienveillant, c'est le Mix. Une onomatopée universelle et une goutte ou une onde comme symbole graphique évident. |
| **Tutti** | 4 | 4 | 5 | 5 | 5 | 5 | **28** | En musique, *tutti* signifie « tout le monde joue ». Italien compris partout, lien naturel avec le blind test, joyeux. |
| **Smala** | 5 | 4 | 5 | 5 | 3 | 5 | **27** | « Toute la smala » : la grande tribu, famille et amis. Chaleureux et intergénérationnel. Moins évident hors francophonie. |
| **Tadam** | 4 | 5 | 5 | 5 | 4 | 4 | **27** | Le son de la révélation. Il incarne le motion design et les transitions du Mix. Risque de paraître gadget. |
| **Tablée** | 4 | 4 | 4 | 4 | 2 | 5 | 23 | La traduction exacte du positionnement. L'accent et la portée internationale faible le pénalisent. |
| Houpla | 4 | 4 | 4 | 4 | 4 | 4 | 24 | « Houp-là ! » en français, *hoopla* (l'effervescence) en anglais : un mot bilingue. |
| Ola | 3 | 5 | 5 | 5 | 5 | 4 | 27 | La vague du stade : collective et joyeuse. Très courte, donc très prise (marques, salutation espagnole). |
| Pioche | 4 | 4 | 4 | 5 | 2 | 4 | 23 | La pile de cartes. Ludique et français, mais peu exportable. |
| Ronde | 3 | 4 | 4 | 5 | 3 | 4 | 23 | Le cercle des joueurs et la manche. |
| Kaléido | 4 | 5 | 3 | 4 | 4 | 4 | 24 | La diversité des jeux et des gens. Beau potentiel visuel, plus long. |
| La Bande | 2 | 3 | 4 | 5 | 2 | 4 | 20 | « La bande de potes ». Trop jeune et générique. |
| Atout | 3 | 4 | 4 | 4 | 2 | 3 | 20 | La carte maîtresse. Plus stratégique que festif. |
| Veillée | 4 | 3 | 3 | 4 | 1 | 4 | 19 | Les soirées d'autrefois. Poétique, mais un peu nostalgique. |
| Tribu | 2 | 3 | 4 | 5 | 3 | 4 | 21 | Chaleureux mais très utilisé. |
| Volta | 4 | 4 | 4 | 5 | 5 | 3 | 25 | « Tour » en italien. Élégant, mais nombreuses homonymies (énergie, voitures). |
| Totem | 3 | 5 | 4 | 5 | 5 | 3 | 25 | L'emblème d'équipe. Très pris. |
| Kermesse | 4 | 4 | 3 | 4 | 1 | 4 | 20 | La fête populaire de toutes les générations, mais un peu scolaire. |
| À Table ! | 3 | 3 | 5 | 5 | 1 | 5 | 22 | L'appel du repas. Parfait en France, introuvable en ligne. |
| Hop ! | 2 | 4 | 5 | 5 | 4 | 3 | 23 | Dynamique, mais trop générique. |
| Mêlée | 3 | 4 | 4 | 4 | 2 | 3 | 20 | Le mélange, avec une connotation de confrontation. |
| Youpi | 3 | 3 | 5 | 5 | 2 | 3 | 21 | Joyeux, mais enfantin. |
| Palabre | 4 | 3 | 3 | 4 | 2 | 3 | 19 | Idéal pour le mode Conversation, trop étroit pour l'app entière. |
| Oyez | 4 | 4 | 3 | 3 | 2 | 3 | 19 | L'annonce du crieur. Prononciation hésitante. |
| Bazar | 3 | 4 | 5 | 5 | 4 | 3 | 24 | Joyeux désordre, mais connotation de « fouillis ». |

### Écartées volontairement

- **Cocktail, Fiesta** : connotation alcool, contraire au positionnement.
- **Tombola, Roulette, Jackpot** : connotation jeux d'argent ou casino.
- **Mikado, Tic Tac, Buzz, Mixmo, Domino** : très proches de marques existantes connues (confiserie, jeu vidéo, jeu de société). Risque élevé.

## 6. Top 5 des noms

> Le top 5 ne suit pas strictement le total : il intègre le risque d'homonymie. Ola (27) est écarté parce que le mot est extrêmement utilisé.

1. **Plouf** : le meilleur équilibre selon moi. C'est un rituel que tout le monde connaît, de 6 à 90 ans (« plouf plouf »). Il raconte le hasard du Mix et le « c'est à toi ». Il est onomatopéique, donc prononçable presque partout, et offre un symbole graphique immédiat (goutte, onde, éclaboussure) qui s'anime bien. *Limite : « faire un plouf » signifie aussi « faire un flop ». En communication, on peut le retourner avec humour.*
2. **Tutti** : l'option la plus internationale. « Tout le monde joue » est littéralement notre promesse, et le lien avec la musique sert le blind test. *Limite : association à « tutti frutti », et plusieurs marques l'utilisent déjà.*
3. **Encore** : l'option la plus stratégique. Le nom *est* le KPI (l'envie de rejouer). Il est bilingue et élégant. *Limite : mot très courant, donc protection et référencement difficiles. Une déclinaison (« Encore ! », « Encore.club ») serait probablement nécessaire.*
4. **Smala** : l'option la plus chaleureuse et la plus « famille + amis ». *Limite : surtout francophone, et elle sonne moins juste pour une soirée entre collègues.*
5. **Tadam** : l'option la plus « motion ». Le nom est le moment de révélation, ce qui ouvre des possibilités de branding sonore (un jingle « ta-dam »). *Limite : peut paraître gadget si l'identité visuelle n'est pas très maîtrisée.*

**Prochaine étape naming** (de ton côté, ou avec mon aide pour la méthode) : recherche INPI, EUIPO et WIPO dans les classes 9, 28 et 41, recherche sur l'App Store et le Play Store, disponibilité des domaines `.app` et `.fr` et des comptes sociaux. En attendant, le code utilise un nom provisoire modifiable en un seul fichier.

## 7. Trois directions artistiques

Je reprends tes trois pistes en les poussant pour qu'elles diffèrent vraiment en **composition, forme, typo et motion**, et pas seulement en couleurs.

### Direction A : « Affiche » (Editorial Play, poussée)

- **Concept :** chaque jeu est une affiche. L'app ressemble à un magazine de jeux ou à une boîte de jeu de société d'éditeur indépendant.
- **Composition :** asymétrique, typographie énorme qui déborde du cadre, grille éditoriale, numérotation des manches façon sommaire (« Manche 03 / 10 »).
- **Formes :** papier découpé, aplats géométriques (cercle, demi-lune, losange), légère texture risographie, gommettes.
- **Typo :** *Bricolage Grotesque* (titres expressifs, chasse et graisse variables) avec *Inter* ou *DM Sans* (texte). Chronos en chiffres tabulaires.
- **Couleurs :** crème `#F6F3EC`, encre `#181818`, bleu électrique `#3355FF` et corail `#FF754A`. Chaque jeu reçoit une couleur d'aplat.
- **Motion :** cartes posées sur la table d'un geste, tampons qui s'impriment, papier qui glisse, révélation par découpe.
- **Mode sombre :** une « édition de nuit » avec un papier noir chaud, une encre crème et des aplats légèrement désaturés.
- **Forces :** l'identité la plus distinctive et la plus « marque ». Lisible pour tous, adulte sans être austère.
- **Points de vigilance :** le corail `#FF754A` sur crème a un contraste d'environ 2,4:1, à réserver aux formes et jamais au texte. Le bleu `#3355FF` sur crème atteint environ 4,8:1, ce qui est valide pour du texte.

### Direction B : « Plateau » (Modern Party, poussée)

- **Concept :** un plateau d'émission télé contemporaine. Le téléphone devient une scène, avec des projecteurs et un tableau des scores.
- **Composition :** centrée et immersive, écrans plein cadre pendant les manches, le joueur au centre de la lumière.
- **Formes :** surfaces sombres en couches, halos lumineux, faisceaux, bordures fines lumineuses, chiffres de scoreboard.
- **Typo :** *Unbounded* ou *Sora* (titres larges, très « show ») avec *Inter*. Chiffres façon tableau d'affichage.
- **Couleurs :** `#111216`, `#1C1E25`, `#F5F5F2`, lilas `#B8A7FF` et citron `#F4FF85`. Chaque jeu possède sa « couleur de projecteur ».
- **Motion :** balayages de lumière, compte à rebours façon générique, chiffres qui défilent, podium qui monte.
- **Mode clair :** un « plateau de jour » avec des surfaces gris perle et des accents plus profonds. C'est la direction la plus difficile à décliner en clair.
- **Forces :** l'énergie et l'effet « wahou » en soirée. La plus immersive.
- **Points de vigilance :** sombre par nature, donc moins confortable en plein jour et pour les seniors. Risque de glisser vers l'esthétique gaming ou casino si on abuse des halos.

### Direction C : « Pièces » (Playful Minimal, poussée)

- **Concept :** des pièces de jeu de société premium. Pions, jetons, dés et tuiles deviennent le langage graphique.
- **Composition :** aérée, modulaire, avec une « table » neutre sur laquelle les éléments sont posés. Beaucoup de blanc.
- **Formes :** volumes arrondis maîtrisés, ombres portées douces façon objet posé, avatars en forme de pions abstraits.
- **Typo :** *Plus Jakarta Sans* ou *Manrope* (rondeur et lisibilité), avec un accent éditorial en *Fraunces* pour les titres de jeux.
- **Couleurs :** `#F9F8F5`, `#202124`, violet `#7067E8`, abricot `#F2A65A` et sauge `#A5D6B0`, avec un accent propre à chaque jeu.
- **Motion :** physique « à ressort ». Les jetons tombent et rebondissent, les tuiles se retournent, les pions s'empilent pour le podium.
- **Forces :** la plus universelle et la plus rassurante pour toutes les générations. Très lisible.
- **Points de vigilance :** risque de banalité (« une app de plus »). Le violet `#7067E8` sur fond clair atteint environ 4:1, ce qui est insuffisant pour du petit texte. Il faut l'assombrir (vers `#5B52D6`).

### Mon avis à ce stade

**A** a le plus fort potentiel de marque et colle à ta sensibilité de direction artistique. **C** est la plus sûre pour l'intergénérationnel. **B** est la plus spectaculaire, mais la plus risquée en plein jour. Je pense que la bonne réponse pourrait être **A**, avec la physique de motion de **C**. Mais on ne tranche qu'après avoir vu les prototypes.

## 8. Expérience utilisateur

### Principes

1. **Trois écrans pour jouer** : Ambiance → Support → Qui est là ? → C'est parti. Moins de 30 secondes.
2. **Les réglages avancés sont un tiroir**, jamais une étape obligatoire.
3. **Une seule action principale par écran** (gros bouton en bas, accessible au pouce).
4. **On ne quitte jamais une partie par erreur** : la sortie demande toujours une confirmation.
5. **Gros pendant le jeu** : questions de 24 px minimum, chrono lisible à un mètre, zones tactiles de 48 px minimum.
6. **Le ton** est complice dans les moments de jeu et sobre dans les erreurs.

### Parcours « Un seul téléphone » (cible : < 30 s)

```
Accueil ─[Jouer]→ Ambiance (Mix ✓ | Générations | Conversation | À la carte)
        → Support (Un téléphone ✓ | Chacun le sien | À distance)
        → Qui est là ? (ajout rapide de prénoms + avatar auto + génération facultative)
        → [C'est parti]  (durée par défaut : standard ~20 min, modifiable en 1 tap)
        → Tirage du 1er jeu → Intro (règle 1 phrase) → Manche → Résultat → Entracte → …
        → Finale (facultative) → Podium → [Revanche] / [Autre ambiance]
```

**Écran « Passe le téléphone »** (jeux à information secrète) : plein écran avec la couleur et l'avatar du joueur suivant, « Passe le téléphone à **Léa** », puis l'appui long « C'est moi, Léa » révèle la carte, et un bouton « J'ai vu, je cache » ramène à l'écran neutre.

### Parcours « Chacun son téléphone »

```
Organisateur : Jouer → Ambiance → Chacun le sien → [Créer le salon]
             → Lobby : QR géant + code « K7M-P2Q » + lien partage
Invités      : scan QR / plouf.app/r/K7MP2Q → pseudo + avatar (+ génération) → Lobby
Lobby        : avatars qui apparaissent, statut prêt, équipes, [Lancer]
Partie       : chaque téléphone affiche SA vue (question, rôle secret, vote…)
```

### Parcours « À distance »

C'est le même que le précédent, avec une étape supplémentaire avant le lancement : un récapitulatif « Jeux compatibles à distance » et un badge « 🎙 appel conseillé » sur les jeux oraux. Le moteur exclut automatiquement les mimes, sauf si le groupe déclare avoir un appel vidéo.

## 9. Navigation

### Barre principale (mobile)

```
  Accueil    Jeux    ( JOUER )    Packs    Moi
```

- **Jouer** est un bouton central proéminent. C'est l'action principale.
- **Moi** regroupe le profil, les tablées enregistrées, les groupes (avant qu'ils ne méritent un onglet en Phase 8), l'historique, les préférences, l'accessibilité et les packs hors connexion.
- **Rejoindre** est accessible depuis l'accueil (grosse carte « J'ai un code ») et par lien ou QR direct.
- **En partie**, la barre disparaît. Il reste une barre supérieure minimale : progression de la manche, chrono, score (facultatif) et menu (pause, règles, réglages, quitter).

### Arborescence des routes (proposition)

```
/                        Accueil
/jouer                   Parcours de création (ambiance → support → tablée)
/rejoindre               Saisie de code
/r/[code]                Lien d'invitation direct
/partie/[id]             Partie locale (téléphone partagé)
/salon/[id]              Lobby + partie multijoueur
/ecran/[id]              Écran complémentaire (Phase 10)
/jeux, /jeux/[slug]      Bibliothèque et fiche d'un jeu
/packs, /packs/[id], /packs/[id]/editer
/moi, /moi/historique, /moi/groupes, /moi/reglages, /moi/accessibilite, /moi/hors-ligne
/groupes/[id]
/connexion, /inscription, /mot-de-passe
/confidentialite, /conditions
/admin/...               Administration (rôle admin uniquement)
```

## 10. Le mode Mix en détail

### 10.1 Entrées

Le **profil de tablée** : joueurs (pseudo, avatar, génération facultative), équipes ou individuel ou coopératif, support (`shared` | `local` | `remote`), langue, appel vocal disponible ou non, son disponible ou non, connexion en ligne ou non.

Les **préférences** : durée (rapide, standard, grande soirée, libre), catégories, difficulté, jeux autorisés ou exclus, stratégie générationnelle, mécaniques facultatives (jokers, finale, surprises, roue).

Le **catalogue** : les définitions de jeux (capacités, contraintes) et les contenus disponibles (téléchargés si hors connexion).

### 10.2 Algorithme de composition (manche par manche)

```
1. FILTRER (contraintes dures, jamais violées)
   - jeu compatible : nb joueurs, mode (solo/équipes/coop), support, hors-ligne, besoins (audio/voix/geste)
   - contenu compatible : âge minimal ≤ plus jeune joueur, classification ≤ autorisée,
     langue, média disponible, pas déjà vu dans la session (ni récemment sur cet appareil)
   - After Dark : exclu sauf groupe intégralement majeur ET consentement de chacun

2. SCORER chaque jeu candidat (contraintes souples, pondérées)
   + variété : pénalité si même mécanique que la manche N-1 (forte) ou N-2 (moyenne)
   + équilibre de « familles » : savoir / expression / créatif / social / rapidité
   + courbe de rythme : échauffement facile → montée → temps fort → respiration → finale
   + préférences du groupe (catégories, jeux favoris, retours « encore ! »)
   + budget temps restant (durée estimée du jeu vs temps restant)
   - jeux où l'âge donne un gros avantage, si la tablée est très mixte

3. TIRER avec une graine aléatoire (rng déterministe, reproductible et testable)
   parmi les meilleurs candidats (tirage pondéré, pas un argmax : on garde la surprise)

4. DISTRIBUER les rôles : file d'équité (temps sous les projecteurs le plus faible en premier),
   rotation des équipes, duels entre joueurs qui ont peu joué

5. CHOISIR le contenu de la manche selon la stratégie générationnelle :
   - universel : décennies larges, difficulté ≤ 2, portée « international/fr »
   - équilibre : quotas de décennies proportionnels aux générations présentes
   - croisé : questions sur les références de la génération A posées à la génération B
     (avec des indices, pour faire découvrir sans piéger)
   - individuel : la question s'adapte au joueur actif
   - difficulté mixte : alternance 1-2-3

6. FIGER la manche suivante (persistée avec son identifiant et sa version) → animation de tirage
```

**Pourquoi manche par manche :** les réglages modifiés à l'entracte s'appliquent proprement sans toucher la manche en cours. Les durées réelles servent à recalibrer le budget de temps. En multijoueur, c'est le serveur qui tire, et tous les clients reçoivent le même résultat : la roue n'est qu'une animation qui « atterrit » sur un résultat déjà décidé.

### 10.3 Structures de partie

| Format | Manches | Particularités |
|---|---|---|
| Rapide (5-10 min) | 4-5 | jeux courts uniquement, pas de finale |
| Standard (15-30 min) | 7-10 | finale facultative, 1 surprise max |
| Grande soirée (45-90 min) | 3 actes de 5-7 manches | entractes avec classement, acte final |
| Libre | ∞ | une manche à la fois, « Encore une ? » |

### 10.4 Séquence d'introduction d'une manche (objectif : < 6 s, passable)

1. Contraction de la manche précédente et aperçu du score (1 s).
2. Tirage : la carte du jeu se retourne, avec sa couleur et son motif (1,5 s).
3. Titre et règle en une phrase, avec la démo animée en boucle.
4. Ton rôle (« C'est toi qui fais deviner ! »).
5. Bouton « Prêt » ou démarrage automatique, puis le chrono démarre.

Bouton « On connaît » et option globale « Intros courtes ». Avec `prefers-reduced-motion`, les animations sont remplacées par des fondus.

### 10.5 Normalisation des scores

Chaque jeu calcule ses **points bruts**, puis une fonction `normalize` les ramène à **0-100 par joueur et par manche** selon le maximum réellement atteignable dans cette manche :

- Un jeu à beaucoup d'actions individuelles ne pèse pas plus qu'un jeu à une seule réponse.
- Les jeux de vote (créatifs) sont normalisés sur la part de votes reçue, pour qu'une table de 3 et une table de 12 restent comparables.
- En équipes, c'est la moyenne des membres (et non la somme), pour ne pas favoriser les grandes équipes.
- La finale applique un multiplicateur plafonné (×1,5 par défaut) : elle peut renverser un écart serré, pas annuler toute la soirée.
- Les égalités sont départagées par le nombre de manches gagnées, puis par la meilleure finale, puis restent des ex æquo assumés (« Victoire partagée »).

## 11. Jeux prioritaires pour la bêta

Le critère : maximiser la **diversité d'expérience** avec le **minimum de mécaniques**, en couvrant le téléphone partagé **et** le multijoueur.

| # | Jeu | Mécanique | Partagé | Multi | Distance | Hors-ligne | Pourquoi |
|---|---|---|---|---|---|---|---|
| 1 | **Quiz** | answer | ✓ | ✓ | ✓ | ✓ | Le socle (Phase 1) |
| 2 | **Info ou intox** | answer | ✓ | ✓ | ✓ | ✓ | Rapide, génère de la discussion, contenu peu coûteux |
| 3 | **Juste chiffre** | estimate | ✓ | ✓ | ✓ | ✓ | L'âge y donne peu d'avantage : parfait pour les familles |
| 4 | **Fais-le deviner** (3 variantes : description, mots interdits, mime) | perform | ✓ | ✓ | ~ (appel) | ✓ | Le cœur « soirée », une seule mécanique pour trois jeux |
| 5 | **Qui suis-je ?** | reveal | ✓ | ✓ | ✓ | ✓ | Suspense, scores dégressifs, fonctionne avec toutes les générations |
| 6 | **L'Imposteur** | deduce | ✓ | ✓ | ✓ | ✓ | Le jeu social signature, et la vitrine de la confidentialité |
| 7 | **Chronologie** | order | ✓ | ✓ | ✓ | ✓ | Visuel, intergénérationnel, interaction tactile soignée |
| 8 | **Je complète / L'excuse parfaite** | write-vote | oral | ✓ | ✓ | ✓ | Le rire. En téléphone partagé : réponses à l'oral et vote à main levée |
| 9 | **La majorité** | poll | ✓ | ✓ | ✓ | ✓ | Léger, sans perdant, et la passerelle vers le mode Conversation |
| 10 | **Blind test « DJ »** puis previews si autorisées | answer + MediaProvider | ✓ | ✓ | ~ | ✗ | Très attendu. Voir §17 |

**Hors bêta :** Dessine-moi et Histoire dessinée (synchronisation du dessin, coût élevé, après la stabilisation du multijoueur), Top 5, Mauvaises réponses, Battle de mots, Image mystère (droits des images), After Dark.

## 12. Architecture technique

### Stack (versions stables relevées sur npm le 28/11/2026, à revérifier à l'installation)

| Brique | Choix | Version | Justification |
|---|---|---|---|
| Framework | **Next.js** (App Router) | 16.4.x | SSR et Server Actions/Route Handlers pour la logique serveur, déploiement natif sur Vercel |
| UI | **React** | 19.x | |
| Langage | **TypeScript** strict | 5.x | |
| Styles | **Tailwind CSS** | 4.x | design tokens en variables CSS, gestion des thèmes |
| Animation | **Motion** | 14.x | ressorts, layout animations, `useReducedMotion` |
| Validation | **Zod** | 4.x | schémas partagés client, serveur et contenus |
| Backend | **Supabase** (Postgres, Auth, Realtime, Storage) | supabase-js 2.x, @supabase/ssr | |
| Local | **IndexedDB** via `idb` | 8.x | wrapper minimaliste |
| PWA | **Serwist** | 9.x | successeur maintenu de next-pwa |
| Tests | **Vitest** + **Playwright** | | unitaires, intégration, E2E et visuel |
| QR code | `qrcode` (génération SVG) | | léger |
| i18n | messages typés maison ou `next-intl` | | décision en Phase 1 selon le poids |

### Principes structurants

1. **Logique de jeu pure, sans React ni réseau.** Les fonctions sont déterministes, avec le temps et le hasard injectés. Ce code tourne à l'identique dans le navigateur (mode local), sur le serveur (multijoueur) et dans les tests.
2. **Le serveur fait autorité en multijoueur.** Les actions passent par des Route Handlers Next.js qui valident (Zod, permissions, version), appliquent le reducer, persistent dans Postgres puis diffusent.
3. **Postgres est la source de vérité.** Realtime ne sert qu'à prévenir les clients. Un client qui se reconnecte relit un instantané.
4. **Les projections séparent public, privé et secret** (§15). Un client ne reçoit jamais plus que sa vue.

### Structure du dépôt (proposition)

```
src/
  app/                    routes (App Router), layouts, route handlers /api
  components/
    ui/                   design system (Button, Card, Timer, Avatar…)
    game/  lobby/  results/  players/  media/  packs/  layout/
  engine/                 ⚑ moteur pur, zéro dépendance UI/réseau
    core/                 types, machine à états de session, rng, horloge
    mix/                  composition, équité, normalisation
    mechanics/            answer/ estimate/ order/ reveal/ perform/ deduce/ write-vote/ poll/ draw/
    registry.ts           registre des jeux
  games/                  déclinaisons : quiz/, info-intox/, juste-chiffre/… (définition + UI lazy)
  features/               auth/ rooms/ multiplayer/ offline/ groups/ packs/ admin/
  lib/                    supabase/ validation/ storage/ media/ permissions/ utils/
  content/                schémas Zod des contenus
  config/app.ts           nom provisoire, URLs, flags
  styles/  hooks/  i18n/
content/                  cartes officielles en JSON versionné (seed)
supabase/  migrations/  seed/  tests/ (pgTAP / RLS)
tests/  unit/  integration/  e2e/
docs/
```

## 13. Architecture du moteur de jeux

### 13.1 Les contrats

```ts
// Esquisse, sujette à affinage en Phase 1
type PlayerId = string;
type Support = 'shared' | 'local' | 'remote';

interface GameCapabilities {
  players: { min: number; max: number; recommendedMax?: number };
  participation: Array<'solo' | 'teams' | 'coop'>;
  supports: Record<Support, boolean>;
  offline: boolean;
  needs: { audio?: boolean; video?: boolean; voice?: boolean; gestures?: boolean; typing?: 'none' | 'short' | 'free' };
  minReadingAge?: number;          // pour l'adaptation aux 6-8 ans
}

interface GameDefinition<Cfg, Content, State, Action> {
  id: GameId;                       // 'quiz', 'info-intox'…
  mechanic: MechanicId;             // 'answer', 'perform'…
  meta: { name: string; tagline: string; oneLineRule: string; icon: IconId; color: GameColorToken; family: Family };
  capabilities: GameCapabilities;
  configSchema: z.ZodType<Cfg>;     // paramètres (durée chrono, nb cartes, variante…)
  contentSchema: z.ZodType<Content>;
  estimateDuration(cfg: Cfg, players: number): number;

  setup(ctx: SetupCtx<Cfg, Content>): State;                         // pur
  reduce(state: State, action: Action, ctx: ActionCtx): Result<State>; // pur, déterministe
  // ActionCtx = { actor: PlayerId | 'host' | 'system', now: number, rng: Rng }

  views: {
    public(state: State): PublicView;              // visible par tous, et par l'écran complémentaire
    player(state: State, id: PlayerId): PlayerView; // ce que CE joueur a le droit de voir
  };
  score(state: State): RawScores;
  normalize(raw: RawScores, ctx: NormalizeCtx): NormalizedScores; // 0-100
  ui: () => Promise<GameUI>;        // composants chargés à la demande (bundle léger)
}
```

### 13.2 Deux niveaux de machines à états

- **Session** (commune à tous les jeux) : `lobby → preparing → round_intro → round_active → round_reveal → round_results → intermission → … → final → completed`, avec `paused` et `cancelled` transverses.
- **Manche** (propre à la mécanique) : par exemple `write-vote` passe par `writing → revealing → voting → vote_results`, et `deduce` par `roles → clues → discussion → voting → reveal`.

Chaque transition est une action typée. Le reducer refuse les transitions invalides (par exemple voter pendant `writing`).

### 13.3 Deux « runtimes » pour un seul moteur

| | LocalRuntime (téléphone partagé, hors ligne) | RemoteRuntime (multijoueur) |
|---|---|---|
| Exécution du reducer | sur l'appareil | sur le serveur (Route Handler) |
| Persistance | mémoire + point de reprise IndexedDB | Postgres |
| Vues | toutes calculées localement, affichées selon l'écran de passage | projetées par joueur côté serveur |
| Intégrité | divertissement (déclaré comme tel) | validée côté serveur |

L'UI d'un jeu ne sait pas dans quel runtime elle tourne : elle reçoit une `view` et un `dispatch(action)`.

## 14. Modèle de données Supabase initial

> Ce schéma est construit **progressivement**. Les Phases 1 à 3 n'utilisent aucune base (contenus en JSON local). Les tables sont créées en Phases 4 et 5 via des migrations versionnées.

### Bibliothèque (Phase 3-4)

```
game_types        (id text pk, mechanic text, name, enabled bool, capabilities jsonb)
categories        (id text pk, parent_id fk null, name, icon, color, sort)
content_items     (id uuid pk, game_type fk, kind text, language text,
                   status enum(draft|review|published|archived),
                   difficulty smallint check 1..3, min_age smallint check 0..18,
                   rating enum(family|teen|adult), cultural_scope text,
                   decades int4range[] | text[], estimated_seconds int,
                   payload jsonb  -- validé par Zod (contentSchema du type) + CHECK jsonb_typeof
                   explanation text, source_url text, verified_at date,
                   version int, created_by uuid, created_at, updated_at)
content_categories (content_id fk, category_id fk, pk(content_id, category_id))
content_aliases   (content_id fk, alias text, normalized text)  -- réponses acceptées
media_assets      (id, kind, storage_path | provider + external_id, license, attribution, duration)
```

**Données variables :** les colonnes relationnelles portent ce qui est commun et filtrable (âge, difficulté, décennies, statut, langue). Le `payload` JSONB porte ce qui est propre au format (options d'un QCM, éléments d'une chronologie, mots interdits). Il est validé côté application par le `contentSchema` du jeu et contrôlé en base (contrainte sur `kind`). Les alias ont leur propre table parce qu'on les cherche en normalisé.

### Identité (Phase 4)

```
profiles          (id = auth.users.id, display_name, avatar jsonb, age_band text null, created_at)
user_preferences  (user_id pk, theme, comfort_mode, reduced_motion, sound, haptics, locale)
saved_tables      (id, owner_id, name, players jsonb, settings jsonb)   -- « tablées » favorites
```

Les mots de passe et emails restent dans `auth.users`, gérés par Supabase. Ils ne sont jamais copiés.

### Salons et parties (Phase 5)

```
rooms             (id uuid, code char(6) unique where active, host_player_id, status, locked bool,
                   max_players, support, settings jsonb, state_version int, expires_at, created_at)
room_players      (id uuid, room_id, user_id (auth, anonyme ou permanent), display_name, avatar,
                   age_band, team_id null, role enum(host|cohost|player), connected_at, left_at,
                   unique(room_id, user_id))
room_teams        (id, room_id, name, color, emblem)
game_sessions     (id, room_id null, plan_seed, status, started_at, ended_at, settings jsonb)
game_rounds       (id, session_id, index, game_type, content_ids uuid[], phase, phase_deadline_at,
                   state_version int, public_state jsonb, unique(session_id, index))
round_private_states (round_id, player_id, payload jsonb, pk(round_id, player_id))  -- RLS : soi-même uniquement
round_secrets     (round_id pk, payload jsonb)        -- AUCUNE policy RLS : service serveur uniquement
player_answers    (id, round_id, player_id, step, payload jsonb, submitted_at,
                   unique(round_id, player_id, step))  -- idempotence : 1 réponse par étape
round_votes       (round_id, voter_id, target_id, step, unique(round_id, voter_id, step),
                   check(voter_id <> target_id))
round_scores      (round_id, player_id, raw numeric, normalized numeric, pk(round_id, player_id))
```

### Plus tard (Phases 8 et 10)

`groups`, `group_members`, `group_invitations`, `packs`, `pack_items`, `pack_permissions`, `pack_versions`, `reports`, `moderation_actions`, `audit_logs`, `game_history`.

### Principes RLS

- Toutes les tables exposées ont la RLS activée et des politiques explicites par rôle.
- `room_players` : je ne lis que les salons dont je suis membre.
- `round_private_states` : `player_id` doit correspondre au joueur de `auth.uid()` dans ce salon.
- `round_secrets`, `player_answers` avant révélation et les scores ne sont **pas modifiables par les clients**. Seul le serveur (clé secrète, côté Vercel) écrit.
- Les tests de politiques sont écrits avec pgTAP et plusieurs identités de test.

## 15. Stratégie multijoueur

### 15.1 Identité des invités

Les invités passent par la **connexion anonyme Supabase** (`signInAnonymously`). Chaque invité reçoit un vrai `auth.uid()` sans email : c'est une identité technique et non un compte permanent. Cela permet la RLS, la reconnexion (session stockée dans le navigateur) et une conversion facultative plus tard (lier un email au même utilisateur). Supabase recommande d'associer une protection anti-abus aux connexions anonymes (CAPTCHA invisible, par exemple Cloudflare Turnstile) : elle sera prévue avant l'ouverture publique. Les comptes anonymes inactifs seront nettoyés périodiquement. *Points à revérifier dans la documentation Supabase au moment de la Phase 4 : limites de débit, nettoyage.*

### 15.2 Flux d'une action

```
Client ──POST /api/rooms/:id/actions {type, payload, expectedVersion}──▶ Route Handler (Vercel)
   1. authentifie (JWT Supabase) → retrouve room_player
   2. valide (Zod + permissions du rôle + phase autorisée)
   3. transaction Postgres : SELECT … FOR UPDATE ; vérifie state_version ; reduce() ; écrit ;
      state_version++ ; (idempotence via contraintes uniques)
   4. diffuse sur Realtime Broadcast :
        canal privé room:{id}            → { version, publicView }
        canal privé room:{id}:p:{pid}    → { version, playerView }   (si changement privé)
   5. répond au client
Clients : reçoivent le broadcast ; si version reçue ≠ version locale + 1 → refetch snapshot
```

- Les **canaux privés Realtime** sont autorisés par des politiques RLS sur `realtime.messages`. Un joueur ne peut s'abonner qu'à son propre canal privé.
- La **Presence** affiche qui est connecté (pastille dans le lobby, joueur « en pause »).
- Je privilégie **Broadcast plutôt que Postgres Changes** : c'est plus scalable, et cela permet d'envoyer des projections filtrées plutôt que des lignes brutes.

### 15.3 Chronomètres sans serveur permanent

- Le serveur écrit `phase_deadline_at` (horodatage absolu). Les clients estiment leur décalage d'horloge (aller-retour sur `/api/time`) et affichent le compte à rebours localement. Il n'y a aucune écriture en base à chaque seconde.
- **Transitions paresseuses :** quand l'échéance est passée, n'importe quel client (en pratique le premier) envoie `advance` avec `expectedVersion`. Le serveur vérifie que `now() ≥ deadline`, applique la transition une seule fois (verrou et version) et ignore les doublons. Le passage se fait aussi automatiquement dès que tout le monde a répondu.
- **Réponses tardives :** elles sont acceptées jusqu'à `deadline + tolérance` (environ 500 ms, pour absorber la latence), puis refusées avec un message clair (« Trop tard, la manche est close »).
- **Pause :** on stocke le temps restant, puis on recalcule l'échéance à la reprise.

### 15.4 Déconnexions

- Le rechargement de page ou le réseau coupé déclenchent une reconnexion automatique, une relecture de l'instantané (`GET /api/rooms/:id/snapshot` qui renvoie la vue publique et la vue de ce joueur) et un réabonnement.
- Le joueur absent est marqué « absent » après environ 30 s sans présence. Il ne bloque pas la manche : l'organisateur peut le passer, et la fin du chrono suffit.
- Si l'organisateur part, le rôle passe au co-organisateur, sinon au joueur arrivé le plus tôt, après un délai de grâce. Le transfert est documenté et visible par tous.
- Les salons inactifs expirent (par exemple 12 h après la dernière activité) et sont nettoyés par une tâche planifiée (pg_cron).

### 15.5 Codes de salon

Ils font 6 caractères dans un alphabet sans ambiguïté (sans 0/O ni 1/I/L), sont affichés « K7M-P2Q », uniques parmi les salons actifs et soumis à une limite de tentatives par IP et par identité. **Le code permet seulement d'entrer.** Une fois dans le salon, chaque action est vérifiée par l'identité et le rôle.

### 15.6 Audio en multijoueur

Dans la même pièce, un seul appareil diffuseur (choisi dans le lobby) joue l'audio. À distance, chaque appareil lit le son si le fournisseur le permet, et le bonus de rapidité est neutralisable.

## 16. Stratégie hors connexion

- **PWA** via Serwist : manifeste, icônes, mode standalone. Le service worker met en cache l'app shell et les ressources publiques. La mise à jour est contrôlée (« Nouvelle version disponible, recharger »).
- **Packs hors ligne** : bundles JSON versionnés (par exemple `famille@3`, 120 cartes, 85 Ko), téléchargés dans IndexedDB et affichés avec leur version, leur taille, leur date et les jeux inclus.
- **Le moteur local** (même reducer) joue entièrement sur l'appareil. Une partie en cours est enregistrée à chaque manche, ce qui permet de la reprendre si l'app est fermée.
- **Honnêteté :** un jeu n'est affiché comme disponible hors ligne que si **tous** ses médias sont en local et autorisés à l'être. Pas de mise en cache d'extraits musicaux externes.
- **Synchronisation (Phase 9)** : les résultats locaux d'un utilisateur inscrit sont mis en file d'attente avec un identifiant client unique (pour la déduplication) et envoyés au retour du réseau. Les joueurs locaux ne sont jamais fusionnés silencieusement avec des comptes.
- **iOS** : le stockage d'une PWA non installée peut être purgé par le système. On demande `navigator.storage.persist()` et on prévoit de pouvoir retélécharger un pack en un geste.
- Aucune donnée privée (réponses Conversation, jetons) n'est mise en cache par le service worker.

## 17. Blind test : options légales et techniques

> Je ne suis pas juriste. Ce qui suit est une analyse produit à faire valider. Les politiques citées ont été consultées le 28/11/2026.

| Option | Faisabilité | Révèle la réponse ? | Hors ligne | Verdict |
|---|---|---|---|---|
| **A. Mode « DJ »** : l'organisateur joue le morceau depuis *son* app de streaming (Spotify, Deezer, CD…). Notre app fournit la playlist mystère sur l'écran de l'organisateur, et gère réponses, scores et révélation | ✅ immédiate | Seul l'organisateur voit le titre (il ne joue pas, ou joue en équipe d'animation) | ✅ | **Recommandé pour la bêta.** Nous ne diffusons rien : c'est l'usage privé de l'abonnement de l'utilisateur. |
| **B. Lecteur YouTube intégré officiel** | ✅ technique | **Oui** : le lecteur doit rester visible et non modifié (règles YouTube API : ne pas bloquer ou modifier la lecture standard, viewport ≥ 200×200, pas d'autoplay avant que le lecteur soit visible) | ✗ | **Pas pour deviner.** En revanche, il est **excellent pour la révélation** : après la réponse, on lance le clip officiel en récompense. C'est conforme et fun. |
| **C. Extraits de 30 s via l'API Deezer** | ⚠️ à vérifier | Non, si on n'affiche les métadonnées qu'à la révélation (à confirmer avec leurs règles d'attribution) | ✗ | **Piste sérieuse, à valider** : lire les guidelines et conditions développeurs Deezer (usage « jeu », attribution, lien de retour, caractère non commercial). Phase 6. |
| **D. Spotify Web API** | ❌ | – | – | Les extraits 30 s (`preview_url`) ne sont plus fournis aux nouvelles applications depuis fin 2024, et la politique développeur est restrictive. À écarter sauf évolution. |
| **E. Extraits iTunes/Apple Music** | ⚠️ | – | ✗ | Conçus pour la promotion des ventes. L'usage en jeu est incertain : à vérifier, ce n'est pas une priorité. |
| **F. Musiques originales ou libres de droits** (compositions commandées, CC0) | ✅ | Non | ✅ | Parfait pour **« Reconnais le son »** (bruitages, instruments, ambiances) et pour des génériques originaux, mais impossible de reconnaître des tubes. |
| **G. Licence catalogue (SACEM, labels)** | 💰 | Non | selon contrat | Hors de portée d'une app gratuite au lancement. |

**Recommandation :** en bêta, A (DJ) + F (Reconnais le son) + B uniquement pour la révélation. En Phase 6, on étudie C sérieusement. Tout passe par une abstraction `MediaProvider` (`canPlay`, `load`, `play`, `revealsMetadata`, `offlineCapable`, `license`) : le moteur sait alors, avant de sélectionner une manche, si un média est jouable sans révéler la réponse.

## 18. Workflow Claude Code, GitHub, Supabase et Vercel

```
Toi (idée, validation design) ─▶ Claude Code (session cloud)
   ─▶ branche de travail  claude/…  ─▶ commits conventionnels (feat:, fix:, docs:)
   ─▶ push GitHub (timdess/game) ─▶ Pull Request ─▶ CI GitHub Actions (lint, typecheck, tests)
   ─▶ Vercel Preview (URL unique par PR, branchée sur Supabase **dev**)
   ─▶ ta validation visuelle sur téléphone ─▶ merge dans main
   ─▶ Vercel Production (branchée sur Supabase **prod**)
```

- **Supabase** : les migrations SQL sont versionnées dans `supabase/migrations`, appliquées d'abord sur le projet **dev**, puis sur **prod** après validation, sans aucune modification manuelle de prod. Le développement local via `supabase start` nécessite Docker, qui n'est pas garanti dans ma session cloud. Je travaillerai donc probablement directement contre le projet dev.
- **Secrets** : jamais dans Git ni dans la conversation. Les clés vont dans les réglages Vercel (Environment Variables) et dans l'environnement de ma session via le formulaire sécurisé prévu (je ne vois jamais la valeur).
- **Réseau de ma session** : pour parler à Supabase et Vercel depuis ici, l'environnement cloud devra autoriser leurs domaines. Je te le proposerai le moment venu, avec une demande d'approbation.
- **Mémoire** : `CLAUDE.md` et `docs/ROADMAP.md` sont mis à jour à chaque étape, pour reprendre proprement d'une session à l'autre.

## 19. Services à préparer

| Quand | Service | Action de ta part |
|---|---|---|
| Maintenant | **GitHub** | Déjà en place (`timdess/game`). Rien à faire. |
| Phase 1 (fin) | **Vercel** | Créer un compte (connexion avec GitHub), importer le dépôt `timdess/game`. Je te guiderai clic par clic. |
| Phase 4 | **Supabase** | Créer une organisation et **deux projets** : `plouf-dev` et `plouf-prod`, région **UE (Paris `eu-west-3` ou Francfort)** pour le RGPD. Récupérer l'URL et les clés (publishable et secret) et les saisir via le formulaire sécurisé. |
| Phase 4 | **SMTP transactionnel** (par ex. Resend, Brevo) | Le SMTP par défaut de Supabase est très limité (quelques emails par heure, réservé aux tests). Un fournisseur dédié est nécessaire pour les confirmations d'email en bêta. |
| Phase 5 | **Cloudflare Turnstile** (gratuit) | Anti-abus pour les connexions anonymes. |
| Phase 6 | **Compte développeur Deezer** | Seulement si l'option C est validée après lecture des conditions. |
| Avant la bêta publique | **Nom de domaine** | Après la validation du nom et la recherche d'antériorité. |
| Phase 10 (facultatif) | **Clé API IA** (Anthropic ou autre) | Facturée à l'usage, indépendante de ton abonnement Claude. |

## 20. Coûts potentiels et limites des offres gratuites

> Les chiffres proviennent des pages officielles et de synthèses tierces consultées le 28/11/2026. **Ils sont à reconfirmer sur les pages de tarifs avant tout engagement.**

| Service | Offre gratuite | Limites qui comptent pour nous | Payant |
|---|---|---|---|
| **Supabase Free** | 2 projets actifs | **Mise en pause après 1 semaine d'inactivité** (gênant pour une app de soirées occasionnelles), base d'environ 500 Mo, stockage 1 Go, egress 5 Go, Realtime environ 2 M messages/mois et un nombre réduit de connexions simultanées (ordre de grandeur de 200, **à confirmer**), support communautaire | Pro **25 $/mois** par organisation (plus de pause, quotas étendus) |
| **Vercel Hobby** | Gratuit | **Réservé à un usage personnel et non commercial.** Une app gratuite sans pub en bêta privée semble compatible, mais le statut d'une app grand public portée par une association doit être confirmé auprès de Vercel. Quotas de fonctions et de bande passante | Pro **20 $/mois** par membre |
| **GitHub** | Gratuit (dépôts privés et Actions avec quota de minutes) | Largement suffisant | – |
| **Domaine** | – | – | environ 10-20 €/an (`.fr`, `.app`) |
| **SMTP** (Resend, Brevo) | Offres gratuites de quelques milliers d'emails/mois | Suffisant pour la bêta | dès 10-20 $/mois |
| **Turnstile** | Gratuit | – | – |
| **IA (facultatif)** | – | Facturation au token. À plafonner par utilisateur et par jour | variable, maîtrisable |

**Lecture :** la **bêta privée peut coûter 0 €** (hors domaine). Pour un lancement public sérieux, il faut prévoir environ **25 à 45 $/mois** (Supabase Pro, plus Vercel Pro si l'usage est jugé commercial). Astuce pendant la bêta : une tâche planifiée légère peut éviter la pause du projet dev, mais pour la prod, le plan Pro est la vraie solution.

## 21. Roadmap

La roadmap détaillée et son suivi vivant sont dans **[`docs/ROADMAP.md`](./ROADMAP.md)**.

En résumé : Phase 1 (fondations et quiz local) → 2 (moteur et Mix local, 6 jeux) → 3 (contenus et générations) → 4 (Supabase et comptes) → 5 (multijoueur) → 6 (médias et blind test) → 7 (nouveaux jeux) → 8 (groupes et packs) → 9 (PWA hors ligne) → 10 (enrichissement) → 11 (mise en production). Un **spike technique Realtime** est prévu dès la Phase 2 pour réduire le risque du multijoueur.

## 22. Décisions à prendre ensemble

| # | Décision | Ma recommandation | Urgence |
|---|---|---|---|
| D1 | **Direction artistique** | Prototyper A, B et C sur les mêmes 6 écrans, puis choisir | Avant la Phase 1 (bloquant pour le design system) |
| D2 | **Nom provisoire** | ✅ « Grand Bazar » (provisoire), registre parlant et fun demandé par Tim | Avant la Phase 1 |
| D3 | **Le principe des 9 mécaniques** (§4.1) | ✅ Validé | Avant la Phase 1 (structurant) |
| D4 | **Ordre téléphone partagé puis multijoueur** | ✅ Validé (local d'abord, moteur pensé serveur, spike Realtime en Phase 2). Services : Vercel + Supabase confirmés | Avant la Phase 1 |
| D5 | **Les 10 jeux de la bêta** (§11) | La liste proposée | Avant la Phase 2 |
| D6 | **Stratégie blind test** (§17) | DJ + Reconnais le son + révélation YouTube, puis étude de Deezer | Avant la Phase 6 |
| D7 | **Région et hébergement des données** | UE (Paris) | Avant la Phase 4 |
| D8 | **Comptes des mineurs** | Bêta : comptes réservés aux 15 ans et plus, les plus jeunes jouent en invité. Validation juridique avant le lancement public | Avant la Phase 4 |
| D9 | **Langue** | Français au lancement, architecture i18n dès la Phase 1 | Avant la Phase 1 |
| D10 | **Score par défaut en mode Générations** | Coopératif par défaut, compétitif en option | Avant la Phase 3 |
| D11 | **Plans payants** | Rester gratuit jusqu'à la bêta publique, puis réévaluer Supabase Pro | Avant la Phase 11 |
| D12 | **Pack « Sport automobile »** au lancement | Oui (ta passion = un contenu de qualité), sans logos ni marques déposées | Phase 3 |

---

### Étape suivante proposée

**Des prototypes visuels comparatifs** des trois directions (A « Affiche », B « Plateau », C « Pièces »), sur les mêmes six écrans : accueil, sélection d'un jeu, création de partie, lobby, question en cours et résultat. Ils seront fonctionnels sur mobile (navigation cliquable, animations principales, thèmes clair et sombre) et accompagnés d'une vue de comparaison desktop. Ce sont des prototypes jetables, isolés du code de production, pour que tu puisses trancher en les ayant vus sur ton téléphone.
