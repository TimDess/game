# Design system · direction « Pièces »

> Direction validée par Tim le 28/11/2026 : C « Pièces » + la simplicité d'usage et le halo en dégradé de B. Logo : piste 2 « le joyeux mélange ».

## Tokens (définis dans `src/app/globals.css`)

| Token | Clair | Sombre | Usage |
|---|---|---|---|
| `bg` | #F9F8F5 | #1B1C1F | fond |
| `surface` | #FFFFFF | #26272B | cartes, boutons secondaires |
| `table` | #EFEBE3 | #2F3035 | la « table », pastilles inactives |
| `ink` | #202124 | #F2F1EC | texte |
| `muted` | #5F6368 | #ABADB3 | texte secondaire (contraste AA vérifié) |
| `violet` | #5B52D6 | #A9A3FF | action principale, accent |
| `on-violet` | #FFFFFF | #1B1C1F | texte sur violet |
| `apricot`, `sage`, `rose`, `sky`, `butter`, `lilac`, `peach`, `mint` | | | pions et avatars, **jamais pour du texte** |

Le texte posé sur un pion coloré est toujours `piece-ink` (#202124), quel que soit le thème.

## Typographie

- **Gabarito** (titres, logo, chiffres) : graisses 800 à 900, interlettrage serré (−0,035 em).
- **Figtree** (texte) : très lisible, adaptée aux seniors.
- Polices auto-hébergées via Fontsource.

## Formes

- Pions : `round` (50 %), `square` (28 %), `arch` (50 % 50 % 28 % 28 %), `tile` (18 %), avec une ombre interne en bas (effet « pièce posée »).
- Boutons : pilules, hauteur minimale de 48 px (56 px pour l'action principale).
- Cartes : rayon de 22 à 32 px, ombre douce.

## Logo

Lettres de « bazar » posées en vrac (rotations et couleurs fixes), « grand » à l'encre. Composant `src/components/ui/Logo.tsx`. Le texte vient de `src/config/app.ts`.

## Mouvement

- Ressort : `--ease-spring` (appuis, apparitions), `--ease-soft` (chute des pions).
- Transitions d'écran : glissement de 28 px et fondu en 250 ms.
- Podium : colonnes qui montent (ressort), puis les pions apparaissent.
- Chrono : anneau + secondes. Abricot et léger tremblement sous 5 s.
- `prefers-reduced-motion` et le réglage « Animations réduites » coupent les animations.

## Accessibilité appliquée

Contraste AA, focus visible (anneau violet 3 px), libellés sur les boutons à icône, `aria-pressed` et `role="radio"` sur les sélecteurs, chrono désactivable, réglage « Grande » taille de texte, zones tactiles d'au moins 44 px.
