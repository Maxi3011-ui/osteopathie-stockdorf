# osteopathie-stockdorf.de

Neubau der Praxis-Website (vorher Jimdo). Reines HTML/CSS, gebaut mit `build.mjs`, gehostet auf Cloudflare Pages.

- `src/seiten/*.html` – Inhalte, oben ein JSON-Kopf (Titel, Beschreibung, Pfad). Die Pfade entsprechen den alten Jimdo-Adressen.
- `src/layout.html` – Kopf und Fuß für alle Seiten
- `assets/` – CSS, JS, Schriften (selbst gehostet), Bilder (`npm run bilder` erzeugt sie aus `alt/bilder`)
- `statisch/` – `_headers`, `_redirects`, robots, Symbole
- `alt/` – Sicherung der Jimdo-Seite (wird nicht veröffentlicht)

```
npm run build       # → dist/
npm run vorschau    # baut und startet http://localhost:4420
npm run pruefen     # Breiten, Tippflächen, Links, keine fremden Anfragen (Vorschau muss laufen)
npx wrangler pages deploy dist --project-name osteopathie-stockdorf --branch main
```
