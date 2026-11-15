// Baut die statische Website nach dist/.
// Jede Seite in src/seiten/*.html beginnt mit einem JSON-Kommentar (Titel, Beschreibung, Pfad …),
// src/layout.html liefert Kopf und Fuß. Platzhalter: {{name}}.
// Bilder im Seitentext: <bild name="team" alt="…" sizes="…" eager klasse="…"> → <picture> mit AVIF + JPG.
import { readFile, writeFile, mkdir, cp, rm, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { esc, zeile, absaetze, telefon } from "./src/format.mjs";
import { designCss } from "./src/design.mjs";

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
  logo: `${DOMAIN}/assets/icon-512.png`,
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

// Texte aus inhalt/texte.json (bearbeitbar über /bearbeiten/). Platzhalter in Seiten und Layout:
// {{t:pfad}} Text in einer Zeile, {{p:pfad}} Absätze, {{tel:pfad}} Nummer für tel:-Links,
// {{#pfad}}…{{/pfad}} wiederholt für jeden Listeneintrag (darin {{t:.feld}} bzw. {{t:.}}),
// {{?pfad}}…{{/?pfad}} nur, wenn die Liste nicht leer ist.
// Markiert (für die Bearbeiten-Seite): jeder Text bekommt data-feld="pfad", jeder Listeneintrag
// data-liste/data-index, dazu je Liste ein <template data-vorlage> für neue Einträge.
function wert(pfad, k = {}) {
  const teile = pfad === "." ? [] : pfad.replace(/^\./, "").split(".");
  let w = pfad.startsWith(".") ? k.eintrag : texte;
  for (const t of teile) w = w?.[t];
  if (w === undefined || w === null) {
    if (k.vorlage) return "";
    throw new Error(`Text fehlt in inhalt/texte.json: ${pfad}`);
  }
  return w;
}
const voll = (pfad, k) => (pfad === "." ? k.basis : pfad.startsWith(".") ? `${k.basis}${pfad}` : pfad);
// Steht die Stelle innerhalb eines Tags (z. B. in href="…")? Dort darf kein <span> hin.
const imTag = (s, pos) => s.lastIndexOf("<", pos) > s.lastIndexOf(">", pos);
function fuellen(vorlage, k = {}, markiert = false) {
  return vorlage
    .replace(/\{\{\?([\w.]+)\}\}([\s\S]*?)\{\{\/\?\1\}\}/g, (_, pfad, innen) => (markiert || wert(pfad, k).length ? fuellen(innen, k, markiert) : ""))
    .replace(/\{\{#([\w.]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, pfad, innen) => {
      const basis = voll(pfad, k);
      const eintraege = wert(pfad, k).map((e, i) => {
        const html = fuellen(innen, { eintrag: e, basis: `${basis}.${i}` }, markiert);
        return markiert ? html.replace(/<(\w+)/, `<$1 data-liste="${basis}" data-index="${i}"`) : html;
      });
      if (!markiert) return eintraege.join("");
      const leer = innen.includes("{{t:.}}") ? "" : {};
      const muster = fuellen(innen, { eintrag: leer, basis: `${basis}.__`, vorlage: true }, true).replace(/<(\w+)/, `<$1 data-liste="${basis}" data-index="__"`);
      return eintraege.join("") + `<template data-vorlage="${basis}">${muster.trim()}</template>`;
    })
    .replace(/\{\{(t|p|tel):([\w.]+|\.)\}\}/g, (_, art, pfad, pos, s) => {
      const w = wert(pfad, k);
      const html = art === "t" ? zeile(w) : art === "p" ? absaetze(w) : telefon(w);
      if (!markiert || art === "tel" || imTag(s, pos)) return html;
      return art === "t" ? `<span data-feld="${voll(pfad, k)}">${html}</span>` : `<div data-feld="${voll(pfad, k)}" data-art="p">${html}</div>`;
    });
}
const layoutQuelle = await readFile("src/layout.html", "utf8");
const layout = fuellen(layoutQuelle);
const layoutMarkiert = fuellen(layoutQuelle, {}, true);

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

function seite(quelltext, datei, markiert = false) {
  const m = quelltext.match(/^<!--(\{[\s\S]*?\})-->\s*/);
  if (!m) throw new Error(`${datei}: JSON-Kopf fehlt`);
  const kopf = JSON.parse(m[1]);
  let inhalt = fuellen(quelltext.slice(m[0].length), {}, markiert).replace(/<bild\s+([^>]*?)\s*\/?>/g, (_, attrs) => bild(attrs));

  const url = DOMAIN + kopf.pfad;
  const krumen = [{ name: "Start", pfad: "/" }, ...(kopf.pfad === "/" ? [] : [{ name: kopf.krumen ?? kopf.h1, pfad: kopf.pfad }])];
  const graph = [
    { "@type": "WebSite", "@id": `${DOMAIN}/#website`, url: `${DOMAIN}/`, name: "Osteopathie & Physiotherapie Stockdorf", alternateName: ["Osteopathie Stockdorf", "Praxis Bruch & Wiehl", "Osteopathie und Physiotherapie im Würmtal"], inLanguage: "de-DE", publisher: { "@id": `${DOMAIN}/#praxis` } },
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
    robots: markiert ? "noindex, nofollow" : kopf.robots ?? "index, follow",
    jsonld,
    nav,
    inhalt,
    koerperklasse: kopf.klasse ?? "",
    jahr: String(new Date().getFullYear()),
    vorladen: kopf.vorladen
      ? `<link rel="preload" as="image" type="image/avif" imagesrcset="${bilder[kopf.vorladen].breiten.map((w) => `/assets/img/${kopf.vorladen}-${w}.avif ${w}w`).join(", ")}" imagesizes="${kopf.vorladen_sizes ?? "100vw"}" fetchpriority="high">\n`
      : "",
  };
  return { kopf, html: (markiert ? layoutMarkiert : layout).replace(/\{\{(\w+)\}\}/g, (_, k) => (k in werte ? werte[k] : `{{${k}}}`)) };
}

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });
await cp("assets", `${DIST}/assets`, { recursive: true });
await cp("statisch", DIST, { recursive: true });

// CSS und JS mit Inhalts-Prüfsumme im Namen, damit /assets/* dauerhaft gecacht werden darf.
const versioniert = {};
for (const datei of ["site.css", "site.js", "design.css"]) {
  // design.css entsteht aus der Auswahl auf der Bearbeiten-Seite (inhalt/texte.json → design).
  const inhalt = datei === "design.css" ? designCss(texte.design) : await readFile(`assets/${datei}`);
  const name = datei.replace(".", `.${createHash("sha256").update(inhalt).digest("hex").slice(0, 10)}.`);
  await writeFile(`${DIST}/assets/${name}`, inhalt);
  await rm(`${DIST}/assets/${datei}`, { force: true });
  versioniert[`/assets/${datei}`] = `/assets/${name}`;
}

// Jede Seite zweimal: öffentlich und markiert für die Bearbeiten-Seite (/bearbeiten/seiten/…).
const sitemap = [];
for (const datei of (await readdir("src/seiten")).filter((d) => d.endsWith(".html"))) {
  const quelle = await readFile(`src/seiten/${datei}`, "utf8");
  for (const markiert of [false, true]) {
    const { kopf, html: roh } = seite(quelle, datei, markiert);
    const html = Object.entries(versioniert).reduce((h, [alt, neu]) => h.replaceAll(`"${alt}"`, `"${neu}"`), roh);
    if (html.includes("{{")) throw new Error(`${datei}: offener Platzhalter ${html.match(/\{\{\w+\}\}/)[0]}`);
    const ziel = (markiert ? "bearbeiten/seiten/" : "") + (kopf.datei ?? (kopf.pfad === "/" ? "index.html" : `${kopf.pfad.replace(/^\/|\/$/g, "")}/index.html`));
    await mkdir(`${DIST}/${ziel}`.replace(/\/[^/]+$/, ""), { recursive: true });
    await writeFile(`${DIST}/${ziel}`, html);
    if (!markiert && kopf.sitemap !== false) sitemap.push({ pfad: kopf.pfad, prio: kopf.pfad === "/" ? "1.0" : "0.8" });
  }
}
await cp("bearbeiten", `${DIST}/bearbeiten`, { recursive: true });
await cp("src/format.mjs", `${DIST}/bearbeiten/format.js`);
await cp("src/design.mjs", `${DIST}/bearbeiten/design.js`);
// Cloudflare lässt Browser Skripte stundenlang zwischenspeichern: Bearbeiten-Dateien mit ?v=Prüfsumme verlinken.
{
  const dateien = ["editor.js", "editor.css", "feld.css", "format.js", "design.js"];
  const summe = createHash("sha256");
  for (const d of dateien) summe.update(await readFile(`${DIST}/bearbeiten/${d}`));
  const v = summe.digest("hex").slice(0, 10);
  for (const d of ["index.html", "editor.js"]) {
    let text = await readFile(`${DIST}/bearbeiten/${d}`, "utf8");
    for (const z of dateien) text = text.replaceAll(`/bearbeiten/${z}"`, `/bearbeiten/${z}?v=${v}"`);
    await writeFile(`${DIST}/bearbeiten/${d}`, text);
  }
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
