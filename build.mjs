// Baut die statische Website nach dist/.
// Jede Seite in src/seiten/*.html beginnt mit einem JSON-Kommentar (Titel, Beschreibung, Pfad …),
// src/layout.html liefert Kopf und Fuß. Platzhalter: {{name}}.
// Bilder im Seitentext: <bild name="team" alt="…" sizes="…" eager klasse="…"> → <picture> mit AVIF + JPG.
import { readFile, writeFile, mkdir, cp, rm, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";

const DOMAIN = "https://www.osteopathie-stockdorf.de";
const DIST = "dist";
const bilder = JSON.parse(await readFile("src/bilder.json", "utf8"));
const texte = JSON.parse(await readFile("inhalt/texte.json", "utf8"));

const NAV = [
  ["/", "Start"],
  ["/team-1/", "Team"],
  ["/osteopathie/", "Osteopathie"],
  ["/physiotherapie/", "Physiotherapie"],
  ["/kontakt-anfahrt/", "Kontakt & Anfahrt"],
];

const PRAXIS = {
  "@type": ["MedicalBusiness", "Physiotherapy"],
  "@id": `${DOMAIN}/#praxis`,
  name: "Praxis für Osteopathie und Physiotherapie – Petra Bruch & Anja Wiehl",
  alternateName: "Osteopathie und Physiotherapie im Würmtal",
  url: `${DOMAIN}/`,
  telephone: telefon(texte.praxis.telefon).replace(/^\+49(\d{2})/, "+49 $1 "),
  email: texte.praxis.email.trim(),
  image: `${DOMAIN}/assets/img/vorschau-1200x630.jpg`,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Grubmühl 22",
    postalCode: "82131",
    addressLocality: "Stockdorf",
    addressRegion: "Bayern",
    addressCountry: "DE",
  },
  geo: { "@type": "GeoCoordinates", latitude: 48.08296, longitude: 11.39664 },
  areaServed: ["Stockdorf", "Gauting", "Krailling", "Planegg", "Starnberg", "Wolfratshausen", "Würmtal"].map((name) => ({ "@type": "Place", name })),
  medicalSpecialty: ["Osteopathic", "PhysicalTherapy", "Pediatric"],
  availableService: [
    { "@type": "MedicalTherapy", name: "Osteopathie" },
    { "@type": "MedicalTherapy", name: "Kinderosteopathie" },
    { "@type": "MedicalTherapy", name: "Physiotherapie / Krankengymnastik" },
    { "@type": "MedicalTherapy", name: "Manuelle Therapie" },
    { "@type": "MedicalTherapy", name: "Manuelle Lymphdrainage" },
    { "@type": "MedicalTherapy", name: "Kinesiologisches Taping" },
  ],
  founder: [
    { "@type": "Person", name: "Petra Bruch", jobTitle: "Heilpraktikerin, Osteopathin" },
    { "@type": "Person", name: "Anja Wiehl", jobTitle: "Physiotherapeutin" },
  ],
};

const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// Texte aus inhalt/texte.json (bearbeitbar über Pages CMS, siehe .pages.yml). Platzhalter in Seiten und Layout:
// {{t:pfad}} Text in einer Zeile, {{p:pfad}} Absätze, {{tel:pfad}} Nummer für tel:-Links,
// {{#pfad}}…{{/pfad}} wiederholt für jeden Listeneintrag (darin {{t:.feld}} bzw. {{t:.}}),
// {{?pfad}}…{{/?pfad}} nur, wenn die Liste nicht leer ist.
// Erlaubt im Text: **fett** und [Linktext](https://…).
function wert(pfad, eintrag) {
  const teile = pfad === "." ? [] : pfad.replace(/^\./, "").split(".");
  let w = pfad.startsWith(".") ? eintrag : texte;
  for (const t of teile) w = w?.[t];
  if (w === undefined || w === null) throw new Error(`Text fehlt in inhalt/texte.json: ${pfad}`);
  return w;
}
function zeile(text) {
  return esc(String(text).trim())
    .replace(/>/g, "&gt;")
    .replace(/\{/g, "&#123;")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:|tel:|\/)[^\s)]+)\)/g, (_, t, u) => `<a href="${u}"${u.startsWith("http") ? ' rel="noopener"' : ""}>${t}</a>`)
    .replace(/\n/g, "<br>");
}
const absaetze = (text) => String(text).split(/\n\s*\n/).map((a) => a.trim()).filter(Boolean).map((a) => `<p>${zeile(a)}</p>`).join("\n    ");
function telefon(text) { return "+49" + String(text).replace(/\D/g, "").replace(/^0/, ""); }
function fuellen(vorlage, eintrag) {
  return vorlage
    .replace(/\{\{\?([\w.]+)\}\}([\s\S]*?)\{\{\/\?\1\}\}/g, (_, pfad, innen) => (wert(pfad, eintrag).length ? fuellen(innen, eintrag) : ""))
    .replace(/\{\{#([\w.]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, pfad, innen) => wert(pfad, eintrag).map((e) => fuellen(innen, e)).join(""))
    .replace(/\{\{(t|p|tel):([\w.]+|\.)\}\}/g, (_, art, pfad) => {
      const w = wert(pfad, eintrag);
      return art === "t" ? zeile(w) : art === "p" ? absaetze(w) : telefon(w);
    });
}
const layout = fuellen(await readFile("src/layout.html", "utf8"));

function bild(attrs) {
  const a = Object.fromEntries([...attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((m) => [m[1], m[2] ?? true]));
  const b = bilder[a.name];
  if (!b) throw new Error(`Unbekanntes Bild: ${a.name}`);
  const groesste = b.breiten.at(-1);
  const hoehe = Math.round(groesste * b.verh);
  const set = (typ) => b.breiten.map((w) => `/assets/img/${a.name}-${w}.${typ} ${w}w`).join(", ");
  const sizes = a.sizes ?? "100vw";
  const laden = a.eager ? `fetchpriority="high"` : `loading="lazy" decoding="async"`;
  const klasse = a.klasse ? ` class="${a.klasse}"` : "";
  return `<picture${klasse}><source type="image/avif" srcset="${set("avif")}" sizes="${sizes}"><img src="/assets/img/${a.name}-${b.breiten[Math.min(1, b.breiten.length - 1)]}.jpg" srcset="${set("jpg")}" sizes="${sizes}" width="${groesste}" height="${hoehe}" alt="${esc(a.alt ?? "")}" ${laden}></picture>`;
}

function seite(quelltext, datei) {
  const m = quelltext.match(/^<!--(\{[\s\S]*?\})-->\s*/);
  if (!m) throw new Error(`${datei}: JSON-Kopf fehlt`);
  const kopf = JSON.parse(m[1]);
  let inhalt = fuellen(quelltext.slice(m[0].length)).replace(/<bild\s+([^>]*?)\s*\/?>/g, (_, attrs) => bild(attrs));

  const url = DOMAIN + kopf.pfad;
  const krumen = [{ name: "Start", pfad: "/" }, ...(kopf.pfad === "/" ? [] : [{ name: kopf.krumen ?? kopf.h1, pfad: kopf.pfad }])];
  const graph = [
    { "@type": "WebSite", "@id": `${DOMAIN}/#website`, url: `${DOMAIN}/`, name: "Osteopathie und Physiotherapie im Würmtal", inLanguage: "de-DE", publisher: { "@id": `${DOMAIN}/#praxis` } },
    PRAXIS,
    {
      "@type": "WebPage",
      "@id": `${url}#seite`,
      url,
      name: kopf.titel,
      description: kopf.beschreibung,
      inLanguage: "de-DE",
      isPartOf: { "@id": `${DOMAIN}/#website` },
      about: { "@id": `${DOMAIN}/#praxis` },
      breadcrumb: {
        "@type": "BreadcrumbList",
        itemListElement: krumen.map((k, i) => ({ "@type": "ListItem", position: i + 1, name: k.name, item: DOMAIN + k.pfad })),
      },
    },
  ];
  const jsonld = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");

  const nav = NAV.map(([pfad, name]) => `<li><a href="${pfad}"${pfad === kopf.pfad ? ' aria-current="page"' : ""}>${name}</a></li>`).join("");

  const werte = {
    titel: esc(kopf.titel),
    beschreibung: esc(kopf.beschreibung),
    canonical: url,
    robots: kopf.robots ?? "index, follow",
    jsonld,
    nav,
    inhalt,
    koerperklasse: kopf.klasse ?? "",
    jahr: String(new Date().getFullYear()),
    vorladen: kopf.vorladen
      ? `<link rel="preload" as="image" type="image/avif" imagesrcset="${bilder[kopf.vorladen].breiten.map((w) => `/assets/img/${kopf.vorladen}-${w}.avif ${w}w`).join(", ")}" imagesizes="${kopf.vorladen_sizes ?? "100vw"}" fetchpriority="high">\n`
      : "",
  };
  return { kopf, html: layout.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in werte ? werte[k] : `{{${k}}}`)) };
}

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });
await cp("assets", `${DIST}/assets`, { recursive: true });
await cp("statisch", DIST, { recursive: true });

// CSS und JS mit Inhalts-Prüfsumme im Namen, damit /assets/* dauerhaft gecacht werden darf.
const versioniert = {};
for (const datei of ["site.css", "site.js"]) {
  const inhalt = await readFile(`assets/${datei}`);
  const name = datei.replace(".", `.${createHash("sha256").update(inhalt).digest("hex").slice(0, 10)}.`);
  await writeFile(`${DIST}/assets/${name}`, inhalt);
  await rm(`${DIST}/assets/${datei}`);
  versioniert[`/assets/${datei}`] = `/assets/${name}`;
}

const sitemap = [];
for (const datei of (await readdir("src/seiten")).filter((d) => d.endsWith(".html"))) {
  const { kopf, html: roh } = seite(await readFile(`src/seiten/${datei}`, "utf8"), datei);
  const html = Object.entries(versioniert).reduce((h, [alt, neu]) => h.replaceAll(`"${alt}"`, `"${neu}"`), roh);
  if (html.includes("{{")) throw new Error(`${datei}: offener Platzhalter ${html.match(/\{\{\w+\}\}/)[0]}`);
  const ziel = kopf.datei ?? (kopf.pfad === "/" ? "index.html" : `${kopf.pfad.replace(/^\/|\/$/g, "")}/index.html`);
  await mkdir(`${DIST}/${ziel}`.replace(/\/[^/]+$/, ""), { recursive: true });
  await writeFile(`${DIST}/${ziel}`, html);
  if (kopf.sitemap !== false) sitemap.push({ pfad: kopf.pfad, prio: kopf.pfad === "/" ? "1.0" : "0.8" });
}

sitemap.sort((a, b) => a.pfad.length - b.pfad.length);
const heute = new Date().toISOString().slice(0, 10);
await writeFile(
  `${DIST}/sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap
    .map((s) => `  <url><loc>${DOMAIN}${s.pfad}</loc><lastmod>${heute}</lastmod><priority>${s.prio}</priority></url>`)
    .join("\n")}\n</urlset>\n`,
);
console.log(`gebaut: ${sitemap.length} Seiten in der Sitemap → ${DIST}/`);
