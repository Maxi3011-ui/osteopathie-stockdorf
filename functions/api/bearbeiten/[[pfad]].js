// Schnittstelle der Bearbeiten-Seite (/bearbeiten/).
//   POST /api/bearbeiten/anmelden   {passwort}      → Sitzungs-Cookie (30 Tage)
//   POST /api/bearbeiten/abmelden
//   GET  /api/bearbeiten/texte                      → {texte, sha} aus GitHub
//   POST /api/bearbeiten/speichern  {texte, sha}    → Commit von inhalt/texte.json, die GitHub Action rollt aus
// Geheimnisse im Pages-Projekt: BEARBEITEN_PASSWORT, GITHUB_TOKEN (fein, nur Contents dieses Repos).
// Optional BEARBEITEN_ZWEIG (Standard main), z. B. für Tests.

import { gueltig, TEXTFARBEN } from "../../../src/design.mjs";

const REPO = "Maxi3011-ui/osteopathie-stockdorf";
const DATEI = "inhalt/texte.json";
const TAGE = 30;
const COOKIE = "bearbeiten";
// Form neuer Listeneinträge, falls eine Liste gerade leer ist.
const LISTEN_MUSTER = { werdegang: { zeit: "", text: "" }, leistungen: { titel: "", text: "" }, fortbildungen: "" };

const enc = new TextEncoder();

function antwort(daten, status = 200, kopf = {}) {
  return new Response(JSON.stringify(daten), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", ...kopf },
  });
}

const b64url = (puffer) => btoa(String.fromCharCode(...new Uint8Array(puffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function signatur(env, text) {
  const schluessel = await crypto.subtle.importKey("raw", enc.encode(`${env.BEARBEITEN_PASSWORT}|sitzung`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", schluessel, enc.encode(text)));
}

async function gleich(a, b) {
  const [x, y] = await Promise.all([a, b].map((v) => crypto.subtle.digest("SHA-256", enc.encode(String(v)))));
  return crypto.subtle.timingSafeEqual(x, y);
}

async function angemeldet(request, env) {
  const wert = (request.headers.get("Cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))?.[1];
  if (!wert) return false;
  const [ablauf, sig] = wert.split(".");
  if (!ablauf || !sig || Number(ablauf) < Date.now()) return false;
  return gleich(sig, await signatur(env, ablauf));
}

function github(env, pfad, init = {}) {
  return fetch(`https://api.github.com/repos/${REPO}/${pfad}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "osteopathie-stockdorf-bearbeiten",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
  });
}

async function texteHolen(env) {
  const zweig = env.BEARBEITEN_ZWEIG || "main";
  const r = await github(env, `contents/${DATEI}?ref=${encodeURIComponent(zweig)}`);
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  const d = await r.json();
  const bytes = Uint8Array.from(atob(d.content.replace(/\n/g, "")), (c) => c.charCodeAt(0));
  return { texte: JSON.parse(new TextDecoder().decode(bytes)), sha: d.sha };
}

// Neue Texte müssen genau die Form der bisherigen haben: gleiche Felder, nur Text, Listen mit gleichen Einträgen.
function pruefen(neu, alt, name = "", pfad = "") {
  const fehler = (was) => { throw new Error(`${was} (${pfad || "Texte"})`); };
  if (typeof alt === "string") {
    if (typeof neu !== "string") fehler("Kein Text");
    if (neu.length > 5000) fehler("Text zu lang");
    return;
  }
  if (Array.isArray(alt)) {
    if (!Array.isArray(neu)) fehler("Keine Liste");
    if (neu.length > 50) fehler("Liste zu lang");
    const muster = alt.length ? alt[0] : LISTEN_MUSTER[name];
    if (muster === undefined && neu.length) fehler("Unbekannte Liste");
    neu.forEach((e, i) => pruefen(e, muster, name, `${pfad}.${i}`));
    return;
  }
  if (alt && typeof alt === "object") {
    if (!neu || typeof neu !== "object" || Array.isArray(neu)) fehler("Falsche Form");
    const a = Object.keys(alt).sort().join();
    const n = Object.keys(neu).sort().join();
    if (a !== n) fehler("Andere Felder");
    for (const k of Object.keys(alt)) pruefen(neu[k], alt[k], k, pfad ? `${pfad}.${k}` : k);
    return;
  }
  fehler("Falsche Form");
}

const utf8b64 = (text) => {
  const bytes = enc.encode(text);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

export async function onRequest({ request, env, params }) {
  const weg = (params.pfad ?? []).join("/");
  if (!env.BEARBEITEN_PASSWORT || !env.GITHUB_TOKEN) return antwort({ fehler: "Die Bearbeiten-Seite ist noch nicht eingerichtet." }, 503);

  if (request.method === "POST") {
    // Nur Anfragen von dieser Website selbst.
    if (request.headers.get("Origin") !== new URL(request.url).origin) return antwort({ fehler: "Nicht erlaubt" }, 403);
    const grenze = weg === "bild" ? 8_000_000 : 200_000;
    if (Number(request.headers.get("Content-Length") ?? 0) > grenze) return antwort({ fehler: "Das Bild ist zu groß." }, 413);
  }

  if (weg === "anmelden" && request.method === "POST") {
    const { passwort } = await request.json().catch(() => ({}));
    if (typeof passwort !== "string" || !(await gleich(passwort.trim(), String(env.BEARBEITEN_PASSWORT).trim()))) {
      await new Promise((r) => setTimeout(r, 1200)); // bremst Raten
      return antwort({ fehler: "Passwort falsch" }, 401);
    }
    const ablauf = String(Date.now() + TAGE * 86_400_000);
    const cookie = `${COOKIE}=${ablauf}.${await signatur(env, ablauf)}; Path=/api/bearbeiten; Max-Age=${TAGE * 86400}; HttpOnly; Secure; SameSite=Strict`;
    return antwort({ ok: true }, 200, { "Set-Cookie": cookie });
  }

  if (weg === "abmelden" && request.method === "POST") {
    return antwort({ ok: true }, 200, { "Set-Cookie": `${COOKIE}=; Path=/api/bearbeiten; Max-Age=0; HttpOnly; Secure; SameSite=Strict` });
  }

  if (!(await angemeldet(request, env))) return antwort({ fehler: "Nicht angemeldet" }, 401);

  if (weg === "texte" && request.method === "GET") {
    try {
      return antwort(await texteHolen(env));
    } catch (e) {
      return antwort({ fehler: "Die Texte lassen sich gerade nicht laden." }, 502);
    }
  }

  if (weg === "speichern" && request.method === "POST") {
    const daten = await request.json().catch(() => null);
    if (!daten?.texte || typeof daten.sha !== "string") return antwort({ fehler: "Unvollständige Anfrage" }, 400);
    let aktuell;
    try {
      aktuell = await texteHolen(env);
    } catch {
      return antwort({ fehler: "Die Texte lassen sich gerade nicht laden. Bitte gleich noch einmal versuchen." }, 502);
    }
    if (aktuell.sha !== daten.sha) return antwort({ fehler: "Inzwischen geändert" }, 409);
    try {
      // Farben einzelner Texte getrennt prüfen: nur vorhandene Texte, nur erlaubte Farben.
      const { farben = {}, bilder = {}, ...rest } = daten.texte;
      const { farben: _alt, bilder: _altB, ...restAlt } = aktuell.texte;
      if (!bilder || typeof bilder !== "object" || Array.isArray(bilder) || Object.keys(bilder).length > 50) throw new Error("Bilder");
      for (const [name, b] of Object.entries(bilder)) {
        const erlaubt = new Set(["datei", "aus", "alt"]);
        if (!/^[a-z0-9-]{1,40}$/.test(name) || !b || typeof b !== "object" || Object.keys(b).some((k) => !erlaubt.has(k))) throw new Error("Bilder");
        if (b.datei !== undefined && !/^[a-z0-9-]{1,80}\.jpg$/.test(b.datei)) throw new Error("Bilder");
        if (b.aus !== undefined && typeof b.aus !== "boolean") throw new Error("Bilder");
        if (b.alt !== undefined && (typeof b.alt !== "string" || b.alt.length > 300)) throw new Error("Bilder");
      }
      pruefen(rest, restAlt);
      if (!farben || typeof farben !== "object" || Array.isArray(farben) || Object.keys(farben).length > 300) throw new Error("Farben");
      for (const [pfad, farbe] of Object.entries(farben)) {
        const ziel = pfad.split(".").reduce((w, t) => w?.[t], rest);
        if (typeof ziel !== "string" || !(farbe in TEXTFARBEN)) throw new Error("Farben");
      }
      if (daten.texte.design !== undefined && !gueltig(daten.texte.design)) throw new Error("Design");
      if (String(daten.texte.praxis.telefon).replace(/\D/g, "").length < 6) throw new Error("Bitte eine gültige Telefonnummer eintragen.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(daten.texte.praxis.email.trim())) throw new Error("Bitte eine gültige E-Mail-Adresse eintragen.");
    } catch (e) {
      return antwort({ fehler: e.message.startsWith("Bitte") ? e.message : "Die Änderung passt nicht zur Website und wurde nicht gespeichert." }, 422);
    }
    const r = await github(env, `contents/${DATEI}`, {
      method: "PUT",
      body: JSON.stringify({
        message: "Texte geändert (Bearbeiten-Seite)",
        content: utf8b64(`${JSON.stringify(daten.texte, null, 2)}\n`),
        sha: daten.sha,
        branch: env.BEARBEITEN_ZWEIG || "main",
      }),
    });
    if (r.status === 409 || r.status === 422) return antwort({ fehler: "Inzwischen geändert" }, 409);
    if (!r.ok) return antwort({ fehler: "Speichern hat nicht geklappt. Bitte noch einmal versuchen." }, 502);
    const d = await r.json();
    return antwort({ ok: true, sha: d.content.sha });
  }

  // Neues Foto: liegt danach in inhalt/bilder/, sichtbar erst, wenn die Texte (bilder.name.datei) gespeichert werden.
  if (weg === "bild" && request.method === "POST") {
    const { name, daten } = await request.json().catch(() => ({}));
    if (typeof name !== "string" || !/^[a-z0-9-]{1,40}$/.test(name) || typeof daten !== "string") return antwort({ fehler: "Unvollständige Anfrage" }, 400);
    const kopf = atob(daten.slice(0, 8));
    if (kopf.charCodeAt(0) !== 0xff || kopf.charCodeAt(1) !== 0xd8) return antwort({ fehler: "Bitte ein Foto (JPG) hochladen." }, 422);
    const datei = `${name}-${Date.now()}.jpg`;
    const r = await github(env, `contents/inhalt/bilder/${datei}`, {
      method: "PUT",
      body: JSON.stringify({ message: `Bild hochgeladen: ${name} (Bearbeiten-Seite)`, content: daten, branch: env.BEARBEITEN_ZWEIG || "main" }),
    });
    if (!r.ok) return antwort({ fehler: "Das Hochladen hat nicht geklappt. Bitte noch einmal versuchen." }, 502);
    return antwort({ ok: true, datei });
  }

  return antwort({ fehler: "Unbekannt" }, 404);
}
