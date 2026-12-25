// Baut die statische Website nach dist/.
// Jede Seite in src/seiten/*.html beginnt mit einem JSON-Kommentar (Titel, Beschreibung, Pfad …),
// src/layout.html liefert Kopf und Fuß. Platzhalter: {{name}}.
// Bilder im Seitentext: <bild name="team" alt="…" sizes="…" eager klasse="…"> → <picture> mit AVIF + JPG.
import { readFile, writeFile, mkdir, cp, rm, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { esc, zeile, absaetze, telefon } from "./src/format.mjs";
import { designCss } from "./src/design.mjs";

const DOMAIN = "https://www.osteopathie-stockdorf.de";

// Echtes Änderungsdatum für die Sitemap (letzter Commit, der eine der Dateien berührt hat).
// Google nutzt lastmod nur, wenn es verlässlich ist – also nicht einfach das Baudatum.
function zuletztGeaendert(...dateien) {
  try {
    const d = execFileSync("git", ["log", "-1", "--format=%cI", "--", ...dateien], { encoding: "utf8" }).trim();
    if (d) return d.slice(0, 10);
  } catch {}
  return new Date().toISOString().slice(0, 10);
}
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
    addressLocality: "Gauting-Stockdorf",
    addressRegion: "Bayern",
    addressCountry: "DE",
  },
  geo: { "@type": "GeoCoordinates", latitude: 48.08296, longitude: 11.39664 },
  // Google-Unternehmensprofil (Maps-Eintrag „ANJA WIEHL PETRA BRUCH“): verknüpft Website und Eintrag.
  hasMap: "https://www.google.com/maps?cid=6303249047923904197",
  sameAs: ["https://www.google.com/maps?cid=6303249047923904197"],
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
  founder: [{ "@id": `${DOMAIN}/#petra-bruch` }, { "@id": `${DOMAIN}/#anja-wiehl` }],
  employee: [{ "@id": `${DOMAIN}/#petra-bruch` }, { "@id": `${DOMAIN}/#anja-wiehl` }],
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
      if (art === "tel" || imTag(s, pos)) return html;
      const farbe = (texte.farben ?? {})[voll(pfad, k)];
      const klasse = farbe ? ` class="tf-${farbe}"` : "";
      if (!markiert) return farbe ? (art === "t" ? `<span${klasse}>${html}</span>` : `<div${klasse}>${html}</div>`) : html;
      return art === "t" ? `<span data-feld="${voll(pfad, k)}"${klasse}>${html}</span>` : `<div data-feld="${voll(pfad, k)}" data-art="p"${klasse}>${html}</div>`;
    });
}
const layoutQuelle = await readFile("src/layout.html", "utf8");
const layout = fuellen(layoutQuelle);
const layoutMarkiert = fuellen(layoutQuelle, {}, true);

// Ausgetauschte Bilder (Bearbeiten-Seite): inhalt/texte.json → bilder.name = { datei, aus, alt }.
const BILD_WAHL = texte.bilder ?? {};
function bild(attrs, markiert = false) {
  const a = Object.fromEntries([...attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((m) => [m[1], m[2] ?? true]));
  const wahl = BILD_WAHL[a.name] ?? {};
  const b = ersatzBilder[a.name] ?? bilder[a.name];
  if (!b) throw new Error(`Unbekanntes Bild: ${a.name}`);
  const markierung = markiert ? ` data-bild="${a.name}"` : "";
  if (wahl.aus) return markiert ? `<button type="button" class="bearb-bild-aus"${markierung}>Bild ausgeblendet – antippen zum Einblenden</button>` : "";
  const datei = b.basis ?? a.name;
  const groesste = b.breiten.at(-1);
  const hoehe = Math.round(groesste * b.verh);
  const set = (typ) => b.breiten.map((w) => `/assets/img/${datei}-${w}.${typ} ${w}w`).join(", ");
  const sizes = a.sizes ?? "100vw";
  const laden = a.eager ? `fetchpriority="high"` : `loading="lazy" decoding="async"`;
  const klasse = a.klasse ? ` class="${a.klasse}"` : "";
  const alt = wahl.alt?.trim() ? wahl.alt.trim() : a.alt ?? "";
  return `<picture${klasse}${markierung}><source type="image/avif" srcset="${set("avif")}" sizes="${sizes}"><img src="/assets/img/${datei}-${b.breiten[Math.min(1, b.breiten.length - 1)]}.jpg" srcset="${set("jpg")}" sizes="${sizes}" width="${groesste}" height="${hoehe}" alt="${esc(alt)}" ${laden}></picture>`;
}

// Die beiden Therapeutinnen als eigene Einträge im Datensatz (Namenssuchen, Fachkenntnis).
// Beruf und Verband kommen aus inhalt/texte.json, damit sie zu den Texten auf der Seite passen.
const ohneFormat = (s) => String(s).replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\*+/g, "").trim();
function person(schluessel, name, bildName) {
  const t = texte.team[schluessel];
  const verband = t.mitglied?.trim() ? ohneFormat(t.mitglied).replace(/^Mitglied (im|in der|beim) /, "") : "";
  const verbandUrl = t.mitglied?.match(/\]\((https?:\/\/[^)\s]+)\)/)?.[1];
  const b = ersatzBilder[bildName] ?? bilder[bildName];
  const bildUrl = BILD_WAHL[bildName]?.aus ? undefined : `${DOMAIN}/assets/img/${b.basis ?? bildName}-${b.breiten.at(-1)}.jpg`;
  return {
    "@type": "Person",
    "@id": `${DOMAIN}/#${bildName}`,
    name,
    jobTitle: ohneFormat(t.beruf),
    url: `${DOMAIN}/team-1/`,
    ...(bildUrl && { image: bildUrl }),
    worksFor: { "@id": `${DOMAIN}/#praxis` },
    workLocation: { "@id": `${DOMAIN}/#praxis` },
    knowsAbout: ["Osteopathie", "Kinderosteopathie", ...(schluessel === "anja" ? ["Physiotherapie", ...(t.fortbildungen ?? []).map(ohneFormat)] : [])],
    alumniOf: { "@type": "EducationalOrganization", name: "Osteopathieakademie München" },
    ...(verband && { memberOf: { "@type": "Organization", name: verband, ...(verbandUrl && { url: verbandUrl }) } }),
  };
}

function seite(quelltext, datei, markiert = false) {
  const m = quelltext.match(/^<!--(\{[\s\S]*?\})-->\s*/);
  if (!m) throw new Error(`${datei}: JSON-Kopf fehlt`);
  const kopf = JSON.parse(m[1]);
  let inhalt = fuellen(quelltext.slice(m[0].length), {}, markiert)
    // Ausgeblendetes Bild, das allein in einer <figure> steht: die ganze <figure> weglassen.
    .replace(/<figure([^>]*)>\s*<bild\s+([^>]*?)\s*\/?>\s*<\/figure>/g, (ganz, f, attrs) => {
      const name = attrs.match(/name="([^"]+)"/)?.[1];
      return !markiert && BILD_WAHL[name]?.aus ? "" : ganz;
    })
    .replace(/<bild\s+([^>]*?)\s*\/?>/g, (_, attrs) => bild(attrs, markiert));

  const url = DOMAIN + kopf.pfad;
  const krumen = [{ name: "Start", pfad: "/" }, ...(kopf.pfad === "/" ? [] : [{ name: kopf.krumen ?? kopf.h1, pfad: kopf.pfad }])];
  const graph = [
    { "@type": "WebSite", "@id": `${DOMAIN}/#website`, url: `${DOMAIN}/`, name: "Osteopathie & Physiotherapie Stockdorf", alternateName: ["Osteopathie Stockdorf", "Praxis Bruch & Wiehl", "Osteopathie und Physiotherapie im Würmtal"], inLanguage: "de-DE", publisher: { "@id": `${DOMAIN}/#praxis` } },
    PRAXIS,
    person("petra", "Petra Bruch", "petra-bruch"),
    person("anja", "Anja Wiehl", "anja-wiehl"),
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

// Hochgeladene Ersatzbilder (inhalt/bilder/*.jpg) wie die übrigen in mehrere Größen umrechnen.
const ersatzBilder = {};
for (const [name, wahl] of Object.entries(BILD_WAHL)) {
  if (!wahl.datei || wahl.aus) continue;
  const { default: sharp } = await import("sharp");
  const quelle = `inhalt/bilder/${wahl.datei}`;
  const meta = await sharp(quelle).rotate().metadata();
  const breiteRoh = meta.orientation >= 5 ? meta.height : meta.width;
  const hoeheRoh = meta.orientation >= 5 ? meta.width : meta.height;
  const basis = wahl.datei.replace(/\.jpg$/, "");
  const ws = (bilder[name]?.breiten ?? [480, 800, 1200, 1800]).filter((w) => w <= breiteRoh);
  if (!ws.length) ws.push(breiteRoh);
  for (const w of ws) {
    const b = sharp(quelle).rotate().resize({ width: w, withoutEnlargement: true });
    await b.clone().avif({ quality: 52, effort: 4 }).toFile(`${DIST}/assets/img/${basis}-${w}.avif`);
    await b.clone().jpeg({ quality: 78, mozjpeg: true, progressive: true }).toFile(`${DIST}/assets/img/${basis}-${w}.jpg`);
  }
  ersatzBilder[name] = { breiten: ws, verh: Math.round((hoeheRoh / breiteRoh) * 10000) / 10000, basis };
}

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
    if (!markiert && kopf.sitemap !== false) sitemap.push({ pfad: kopf.pfad, lastmod: zuletztGeaendert(`src/seiten/${datei}`, "src/layout.html", "inhalt/texte.json", "build.mjs") });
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
await writeFile(
  `${DIST}/sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap
    .map((s) => `  <url><loc>${DOMAIN}${s.pfad}</loc><lastmod>${s.lastmod}</lastmod></url>`)
    .join("\n")}\n</urlset>\n`,
);
console.log(`gebaut: ${sitemap.length} Seiten in der Sitemap → ${DIST}/`);
