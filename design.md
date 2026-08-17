# BugHunter AI — Design System

## Vibe
Terminal/hacker aesthetic — professionnel, pas caricatural. Un outil de sécurité sérieux : sombre, dense, précis. Pense Linear × Burp Suite × terminal moderne.

## Couleurs (CSS vars)
- `--bg`: #0a0e14 (fond principal, quasi-noir bleuté)
- `--bg-elev`: #0f141d (cards, panels)
- `--bg-inset`: #07090e (terminal, code, zones enfoncées)
- `--border`: #1c2530 (bordures fines)
- `--text`: #e6edf3
- `--text-dim`: #8b98a5
- `--accent`: #00ff88 (vert terminal — CTA, succès, highlights)
- `--accent-dim`: rgba(0,255,136,.12) (backgrounds accentués)
- Severity: critical #ff4757, high #ff7b00, medium #ffc107, low #3ba7ff, info #8b98a5
- Violet secondaire (rare, pour l'IA/streaming): #a371f7

## Typo
- Display/UI: "Space Grotesk" (Google Fonts) — titres, nav
- Body: "Space Grotesk"
- Code/terminal/data: "JetBrains Mono" — tout ce qui est URL, payload, log, finding detail
- Héros landing: très grand (clamp 3-5rem), tight tracking

## Layout
- App (connecté): sidebar gauche sombre (220px, bg-elev, icônes lucide + labels), contenu principal dense
- Pages data: tables denses, rows 44px, hover bg-elev, badges severity pill
- Landing: hero asymétrique avec faux terminal animé à droite, grille de features en bento irrégulier
- Terminal component: bg-inset, border, header dots (rouge/jaune/vert), texte vert mono, prompt `λ`

## Composants
- Boutons primaires: bg accent, texte noir, radius 6px, mono uppercase 12px letter-spacing
- Boutons ghost: border 1px, texte dim → hover accent
- Cards: bg-elev, border 1px, radius 8px, pas d'ombre (ou ombre très subtile)
- Badges severity: pill mono uppercase 10px, fond coloré à 12% + texte couleur pleine
- Tool call cards (chat): bg-inset, border-left 2px accent, header mono avec nom d'outil + statut spinner
- Scanline/grid subtil en background hero: lignes CSS à 3% opacity

## Motion
- Reveal au scroll discret (fade+translate 12px)
- Curseur terminal qui clignote
- Streaming text dans le chat rendu token par token (natif)
- Pas d'animations tape-à-l'œil
