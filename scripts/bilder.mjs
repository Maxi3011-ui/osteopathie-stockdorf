// Fotos der alten Jimdo-Seite (alt/bilder) → handyfreundliche AVIF/WebP/JPG in mehreren Breiten.
// Schreibt assets/img/* und src/bilder.json (Maße je Bild für width/height und srcset).
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";

const QUELLE = "alt/bilder";
const ZIEL = "assets/img";

// name: [Quelldatei, Breiten, Ausschnitt (optional, Seitenverhältnis B/H)]
const BILDER = {
  wuerm: ["hintergrund.jpg", [640, 1024, 1600, 2400]],
  team: ["i7fa910bb8da169b9.jpg", [480, 800, 1200, 1800]],
  "praxis-raum": ["i366485beb4bf5066.jpg", [480, 800, 1200, 1800]],
  "praxis-sofa": ["i1b1350f8b6163fde.jpg", [480, 800, 1200, 1800]],
  "petra-bruch": ["id7334922130add15.jpg", [360, 560, 760]],
  "anja-wiehl": ["i3294f2bda6da30dd.jpg", [360, 560, 800]],
  gespraech: ["ibc53b48149062177.jpg", [480, 800, 1200, 1800]],
  baer: ["i462ff18de76c3f3a.jpg", [360, 560, 800]],
  skulptur: ["i984dc01e046bcfa0.jpg", [360, 560, 800]],
  "bvo-siegel": ["if2b19c0958a59fc4.jpg", [160, 320]],
};

await mkdir(ZIEL, { recursive: true });
const manifest = {};

for (const [name, [datei, breiten]] of Object.entries(BILDER)) {
  const quelle = sharp(`${QUELLE}/${datei}`).rotate();
  const meta = await quelle.metadata();
  const verh = meta.height / meta.width;
  const ws = breiten.filter((w) => w <= meta.width);
  if (!ws.length) ws.push(meta.width);
  for (const w of ws) {
    const basis = sharp(`${QUELLE}/${datei}`).rotate().resize({ width: w, withoutEnlargement: true });
    await basis.clone().avif({ quality: 52, effort: 6 }).toFile(`${ZIEL}/${name}-${w}.avif`);
    await basis.clone().jpeg({ quality: 78, mozjpeg: true, progressive: true }).toFile(`${ZIEL}/${name}-${w}.jpg`);
  }
  manifest[name] = { breiten: ws, verh: Math.round(verh * 10000) / 10000 };
  console.log(name, ws.join(","));
}

// Vorschaubild für Messenger/Google (1200×630, Teamfoto)
await sharp(`${QUELLE}/i7fa910bb8da169b9.jpg`).resize(1200, 630, { fit: "cover", position: "north" }).jpeg({ quality: 82, mozjpeg: true }).toFile(`${ZIEL}/vorschau-1200x630.jpg`);

await writeFile("src/bilder.json", JSON.stringify(manifest, null, 2) + "\n");
