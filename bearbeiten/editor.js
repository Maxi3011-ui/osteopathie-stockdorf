// Bearbeiten-Seite: zeigt die echte Website (markierte Fassung aus /bearbeiten/seiten/…) im Rahmen,
// macht jeden Text mit data-feld direkt bearbeitbar und speichert inhalt/texte.json über
// /api/bearbeiten/speichern (Pages Function → GitHub → GitHub Action rollt aus).
import { zeile, absaetze } from "/bearbeiten/format.js";
import { AKZENTE, HAUPTFARBEN, UEBERSCHRIFTEN, STANDARD, TEXTFARBEN } from "/bearbeiten/design.js";

const SEITEN = [
  ["/", "Start"],
  ["/team-1/", "Team"],
  ["/osteopathie/", "Osteopathie"],
  ["/physiotherapie/", "Physiotherapie"],
  ["/kontakt-anfahrt/", "Kontakt"],
];
const WEITERE = [
  ["/impressum/", "Impressum"],
  ["/datenschutz/", "Datenschutz"],
];
const NEU_TEXT = { werdegang: "Station hinzufügen", fortbildungen: "Fortbildung hinzufügen", leistungen: "Leistung hinzufügen" };

const $ = (id) => document.getElementById(id);
const rahmen = $("rahmen");
let texte = null;
let sha = null;
let gespeichert = "";
let speichertGerade = false;
let aktuelleSeite = "/";
let letzteMeldung = "";

// ---------- Daten ----------
const holen = (pfad, o = texte) => (pfad ? pfad.split(".").reduce((w, t) => w?.[t], o) : o);
function setzen(pfad, wert) {
  const teile = pfad.split(".");
  const letzt = teile.pop();
  holen(teile.join("."))[letzt] = wert;
}
const offen = () => texte !== null && JSON.stringify(texte) !== gespeichert;

async function api(pfad, daten) {
  const r = await fetch(`/api/bearbeiten/${pfad}`, daten === undefined
    ? { cache: "no-store" }
    : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(daten) });
  let inhalt = {};
  try { inhalt = await r.json(); } catch {}
  return { ...inhalt, status: r.status };
}

// ---------- Anmelden ----------
function zeigeAnmelden(fehler = "") {
  $("laden").hidden = true;
  $("editor").hidden = true;
  $("anmelden").hidden = false;
  $("anmelde-fehler").textContent = fehler;
  $("passwort").focus();
}

$("anmelde-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const knopf = e.submitter ?? e.target.querySelector("button");
  knopf.disabled = true;
  $("anmelde-fehler").textContent = "";
  const r = await api("anmelden", { passwort: $("passwort").value }).catch(() => ({ status: 0 }));
  knopf.disabled = false;
  if (r.status !== 200) {
    $("anmelde-fehler").textContent = r.status === 401 ? "Das Passwort stimmt nicht." : "Die Verbindung klappt gerade nicht. Bitte noch einmal versuchen.";
    $("passwort").select();
    return;
  }
  $("passwort").value = "";
  const t = await api("texte").catch(() => ({ status: 0 }));
  if (t.status === 200) oeffnen(t);
  else zeigeAnmelden("Die Texte lassen sich gerade nicht laden. Bitte noch einmal versuchen.");
});

// ---------- Editor öffnen ----------
function oeffnen({ texte: t, sha: s }) {
  sha = s;
  // Nach einem erneuten Anmelden ungespeicherte Änderungen behalten.
  if (!offen()) {
    texte = t;
    texte.design = { ...STANDARD, ...(t.design ?? {}) };
    texte.farben ??= {};
    texte.bilder ??= {};
    gespeichert = JSON.stringify(texte);
  }
  designAufbauen();
  $("laden").hidden = true;
  $("anmelden").hidden = true;
  $("editor").hidden = false;

  const reiter = $("reiter");
  const wahl = $("seitenwahl");
  reiter.replaceChildren();
  wahl.replaceChildren();
  for (const [pfad, name] of SEITEN) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = name;
    b.dataset.pfad = pfad;
    b.addEventListener("click", () => seiteLaden(pfad));
    reiter.append(b);
  }
  for (const [pfad, name] of [...SEITEN, ...WEITERE]) wahl.append(new Option(name, pfad));
  wahl.onchange = () => seiteLaden(wahl.value);

  try { if (localStorage.getItem("bearbeiten-tipp-zu")) $("tipp").hidden = true; } catch {}
  const ausHash = decodeURIComponent(location.hash.slice(1));
  seiteLaden([...SEITEN, ...WEITERE].some(([p]) => p === ausHash) ? ausHash : aktuelleSeite);
  standAktualisieren();
}

function seiteLaden(pfad) {
  aktuelleSeite = pfad;
  rahmen.src = `/bearbeiten/seiten${pfad}`;
  for (const b of $("reiter").children) {
    if (b.dataset.pfad === pfad) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  $("seitenwahl").value = pfad;
  history.replaceState(null, "", `#${pfad}`);
}

$("tipp-zu").addEventListener("click", () => {
  $("tipp").hidden = true;
  try { localStorage.setItem("bearbeiten-tipp-zu", "1"); } catch {}
});

// ---------- Stand und Speichern ----------
function melden(text, art = "") {
  letzteMeldung = text;
  const s = $("stand");
  s.textContent = text;
  s.className = `stand${art ? ` ist-${art}` : ""}`;
}

function standAktualisieren() {
  const o = offen();
  $("speichern").disabled = !o || speichertGerade;
  $("verwerfen").hidden = !o || speichertGerade;
  if (speichertGerade) return;
  if (o) melden("Nicht gespeichert", "offen");
  else if (letzteMeldung === "Nicht gespeichert") melden("Keine Änderungen");
}

async function speichern() {
  if (!offen() || speichertGerade) return;
  const stand = JSON.stringify(texte);
  speichertGerade = true;
  standAktualisieren();
  melden("Wird gespeichert …");
  const r = await api("speichern", { texte: JSON.parse(stand), sha }).catch(() => ({ status: 0 }));
  speichertGerade = false;
  if (r.status === 200) {
    sha = r.sha;
    gespeichert = stand;
    melden("Gespeichert. In etwa einer Minute ist es online.", "gut");
  } else if (r.status === 401) {
    zeigeAnmelden("Du warst zu lange angemeldet. Bitte noch einmal anmelden, deine Änderungen bleiben erhalten.");
    return;
  } else if (r.status === 409) {
    melden("Inzwischen hat jemand anderes gespeichert. Bitte die Seite neu laden.", "fehler");
  } else {
    melden(r.fehler ?? "Speichern hat nicht geklappt. Bitte noch einmal versuchen.", "fehler");
  }
  standAktualisieren();
}

$("speichern").addEventListener("click", speichern);
$("verwerfen").addEventListener("click", () => {
  texte = JSON.parse(gespeichert);
  designAufbauen();
  seiteLaden(aktuelleSeite);
  standAktualisieren();
});
$("abmelden").addEventListener("click", async () => {
  if (offen()) {
    melden("Erst speichern oder verwerfen, dann abmelden.", "fehler");
    return;
  }
  await api("abmelden", {}).catch(() => {});
  location.reload();
});
addEventListener("beforeunload", (e) => {
  if (offen()) e.preventDefault();
});
function tastenkuerzel(e) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    speichern();
  }
}
addEventListener("keydown", tastenkuerzel);

// ---------- Felder im Rahmen ----------
function zeigen(el) {
  const v = String(holen(el.dataset.feld) ?? "");
  el.innerHTML = el.dataset.art === "p" ? absaetze(v) : zeile(v);
  el.classList.toggle("ist-leer", !v.trim());
  for (const k of [...el.classList]) if (k.startsWith("tf-")) el.classList.remove(k);
  const farbe = texte.farben?.[el.dataset.feld];
  if (farbe) el.classList.add(`tf-${farbe}`);
}

function feldEinrichten(el) {
  if (!el.dataset.bereit) {
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", `${feldName(el.dataset.feld)} bearbeiten`);
    el.dataset.bereit = "1";
  }
  zeigen(el);
}

const NAMEN = { anruf: "Knopf", anfahrt: "Knopf", karte: "Knopf", titel: "Überschrift", text: "Text", zeit: "Zeitraum", beruf: "Beruf", unter: "Unterzeile", telefon: "Telefonnummer", email: "E-Mail-Adresse", mitglied: "Mitgliedschaft", namen: "Namen", gruss: "Gruß", hinweis: "Hinweis" };
function feldName(pfad) {
  const letzt = pfad.split(".").at(-1);
  if (/^(\d+|__)$/.test(letzt)) return "Eintrag";
  if (letzt.endsWith("_titel")) return "Überschrift";
  if (letzt.endsWith("_text")) return "Text";
  return NAMEN[letzt] ?? "Text";
}

// ---------- Textfenster (wie in Word: Text, Fett, Kursiv, Link) ----------
const fenster = $("fenster");
const fensterText = $("fenster-text");
let fensterFeld = null;
let fensterVorher = "";

function fensterOeffnen(el) {
  if (fenster.open) return;
  fensterFeld = el;
  const pfad = el.dataset.feld;
  const istP = el.dataset.art === "p";
  fensterVorher = String(holen(pfad) ?? "");
  $("fenster-titel").textContent = `${feldName(pfad)} bearbeiten`;
  fensterText.value = istP ? fensterVorher.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).join("\n\n") : fensterVorher;
  fensterText.rows = istP ? 9 : 3;
  $("fenster-hinweis").textContent = istP ? "Eine leere Zeile beginnt einen neuen Absatz." : "Mit Enter bist du fertig.";
  $("fenster-link").hidden = true;
  const eintrag = el.closest("[data-liste]");
  $("fenster-liste").hidden = !eintrag;
  if (eintrag) {
    const i = Number(eintrag.dataset.index);
    const anzahl = eintraegeVon(el.ownerDocument, eintrag.dataset.liste).length;
    $("fenster-liste").querySelector('[data-aktion="hoch"]').disabled = i === 0;
    $("fenster-liste").querySelector('[data-aktion="runter"]').disabled = i === anzahl - 1;
  }
  farbwahlAufbauen(pfad);
  el.classList.add("wird-bearbeitet");
  el.scrollIntoView({ block: matchMedia("(min-width: 900px)").matches ? "center" : "start", behavior: "smooth" });
  fenster.showModal();
  fensterText.focus();
  fensterText.setSelectionRange(fensterText.value.length, fensterText.value.length);
}

function farbwahlAufbauen(pfad) {
  const ort = $("fenster-farben");
  ort.replaceChildren();
  const aktiv = texte.farben[pfad] ?? "";
  const vorher = aktiv;
  fensterFarbeVorher = vorher;
  for (const [schluessel, v] of [["", { name: "Standard" }], ...Object.entries(TEXTFARBEN)]) {
    const b = document.createElement("button");
    b.type = "button";
    b.title = v.name;
    b.setAttribute("aria-label", `Farbe ${v.name}`);
    b.setAttribute("aria-pressed", String(schluessel === aktiv));
    if (!schluessel) {
      b.className = "ohne";
      b.textContent = "Standard";
    } else {
      b.style.background = schluessel === "akzent" ? AKZENTE[texte.design.akzent].rosa : v.farbe;
    }
    b.addEventListener("click", () => {
      farbeSetzen(pfad, schluessel);
      for (const x of ort.children) x.setAttribute("aria-pressed", String(x === b));
    });
    ort.append(b);
  }
}

function farbeSetzen(pfad, schluessel) {
  if (schluessel) texte.farben[pfad] = schluessel;
  else delete texte.farben[pfad];
  const doc = rahmen.contentDocument;
  for (const el of doc.querySelectorAll(`[data-feld="${CSS.escape(pfad)}"]`)) zeigen(el);
  standAktualisieren();
}

let fensterFarbeVorher = "";

function uebernehmen(wert) {
  if (!fensterFeld) return;
  const pfad = fensterFeld.dataset.feld;
  setzen(pfad, fensterFeld.dataset.art === "p" ? wert : wert.replace(/\s*\n\s*/g, " "));
  for (const el of fensterFeld.ownerDocument.querySelectorAll(`[data-feld="${CSS.escape(pfad)}"]`)) zeigen(el);
  standAktualisieren();
}

function umschliessen(zeichen, platzhalter) {
  const [a, b] = [fensterText.selectionStart, fensterText.selectionEnd];
  const auswahl = fensterText.value.slice(a, b) || platzhalter;
  fensterText.setRangeText(`${zeichen}${auswahl}${zeichen}`, a, b, "end");
  fensterText.setSelectionRange(a + zeichen.length, a + zeichen.length + auswahl.length);
  fensterText.focus();
  uebernehmen(fensterText.value);
}

fensterText.addEventListener("input", () => uebernehmen(fensterText.value));
fensterText.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && fensterFeld?.dataset.art !== "p") {
    e.preventDefault();
    fenster.close();
  }
});
for (const b of fenster.querySelectorAll("[data-format]")) {
  b.addEventListener("click", () => {
    if (b.dataset.format === "fett") umschliessen("**", "fetter Text");
    else if (b.dataset.format === "kursiv") umschliessen("*", "kursiver Text");
    else {
      $("fenster-link").hidden = false;
      $("link-adresse").focus();
    }
  });
}
$("link-einfuegen").addEventListener("click", () => {
  let adresse = $("link-adresse").value.trim();
  if (!adresse) return;
  if (!/^(https?:\/\/|mailto:|tel:|\/)/.test(adresse)) adresse = adresse.includes("@") ? `mailto:${adresse}` : `https://${adresse}`;
  const [a, b] = [fensterText.selectionStart, fensterText.selectionEnd];
  const text = fensterText.value.slice(a, b) || "Linktext";
  fensterText.setRangeText(`[${text}](${adresse})`, a, b, "end");
  $("link-adresse").value = "";
  $("fenster-link").hidden = true;
  fensterText.focus();
  uebernehmen(fensterText.value);
});
$("fenster-abbrechen").addEventListener("click", () => {
  if (fensterFeld) farbeSetzen(fensterFeld.dataset.feld, fensterFarbeVorher);
  uebernehmen(fensterVorher);
  fenster.close();
});
fenster.addEventListener("cancel", () => {
  if (fensterFeld) farbeSetzen(fensterFeld.dataset.feld, fensterFarbeVorher);
  uebernehmen(fensterVorher);
});
fenster.addEventListener("close", () => {
  fensterFeld?.classList.remove("wird-bearbeitet");
  fensterFeld = null;
});
for (const b of $("fenster-liste").querySelectorAll("[data-aktion]")) {
  b.addEventListener("click", () => {
    const eintrag = fensterFeld?.closest("[data-liste]");
    fenster.close();
    if (eintrag) werkzeugAktion(b.dataset.aktion, eintrag);
  });
}

// ---------- Listen (Werdegang, Fortbildungen, Leistungen) ----------
const eintraegeVon = (doc, pfad) => [...doc.querySelectorAll(`[data-liste="${CSS.escape(pfad)}"]`)];
const regexText = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function abgleichen(doc, pfad) {
  const vorlage = doc.querySelector(`template[data-vorlage="${CSS.escape(pfad)}"]`);
  if (!vorlage) return;
  const daten = holen(pfad) ?? [];
  const el = eintraegeVon(doc, pfad);
  while (el.length > daten.length) el.pop().remove();
  while (el.length < daten.length) {
    const neu = vorlage.content.firstElementChild.cloneNode(true);
    if (el.length) el.at(-1).after(neu);
    else vorlage.before(neu);
    el.push(neu);
  }
  const muster = new RegExp(`^${regexText(pfad)}\\.(\\d+|__)`);
  el.forEach((eintrag, i) => {
    eintrag.dataset.index = String(i);
    for (const f of [eintrag, ...eintrag.querySelectorAll("[data-feld]")]) {
      if (!f.dataset.feld) continue;
      f.dataset.feld = f.dataset.feld.replace(muster, `${pfad}.${i}`);
      feldEinrichten(f);
    }
  });
  const behaelter = vorlage.parentElement;
  if (!doc.querySelector(`.bearb-neu[data-fuer="${CSS.escape(pfad)}"]`)) {
    const k = doc.createElement("button");
    k.type = "button";
    k.className = "bearb-neu";
    k.dataset.fuer = pfad;
    k.textContent = `+ ${NEU_TEXT[pfad.split(".").pop()] ?? "Eintrag hinzufügen"}`;
    behaelter.after(k);
  }
}

function eintragNeu(doc, pfad) {
  const vorlage = doc.querySelector(`template[data-vorlage="${CSS.escape(pfad)}"]`);
  const felder = [...vorlage.content.querySelectorAll("[data-feld]")].map((f) => f.dataset.feld.slice(`${pfad}.__`.length));
  const leer = felder.length === 1 && felder[0] === "" ? "" : Object.fromEntries(felder.map((f) => [f.slice(1), ""]));
  holen(pfad).push(leer);
  abgleichen(doc, pfad);
  standAktualisieren();
  const erstes = eintraegeVon(doc, pfad).at(-1)?.querySelector("[data-feld]");
  if (erstes) fensterOeffnen(erstes);
}

let werkzeug = null;
let werkzeugFuer = null;

function werkzeugBauen(doc) {
  werkzeug = doc.createElement("div");
  werkzeug.className = "bearb-werkzeug";
  werkzeug.hidden = true;
  for (const [art, zeichen, name] of [["hoch", "↑", "Nach oben"], ["runter", "↓", "Nach unten"], ["weg", "Löschen", "Eintrag löschen"]]) {
    const b = doc.createElement("button");
    b.type = "button";
    b.dataset.aktion = art;
    b.textContent = zeichen;
    b.setAttribute("aria-label", name);
    b.title = name;
    if (art === "weg") b.className = "bearb-loeschen";
    werkzeug.append(b);
  }
  doc.body.append(werkzeug);
}

function werkzeugZeigen(eintrag) {
  if (!werkzeug) return;
  werkzeugFuer?.classList.remove("ist-markiert");
  werkzeugFuer = eintrag;
  if (!eintrag) {
    werkzeug.hidden = true;
    return;
  }
  eintrag.classList.add("ist-markiert");
  const doc = eintrag.ownerDocument;
  const win = doc.defaultView;
  const i = Number(eintrag.dataset.index);
  const anzahl = eintraegeVon(doc, eintrag.dataset.liste).length;
  werkzeug.querySelector('[data-aktion="hoch"]').disabled = i === 0;
  werkzeug.querySelector('[data-aktion="runter"]').disabled = i === anzahl - 1;
  werkzeug.hidden = false;
  const r = eintrag.getBoundingClientRect();
  const breite = werkzeug.offsetWidth;
  werkzeug.style.top = `${Math.max(0, r.top + win.scrollY - werkzeug.offsetHeight - 6)}px`;
  werkzeug.style.left = `${Math.max(8, Math.min(r.right + win.scrollX - breite, doc.documentElement.clientWidth - breite - 8))}px`;
}

function werkzeugAktion(art, eintrag = werkzeugFuer) {
  if (!eintrag) return;
  const doc = eintrag.ownerDocument;
  const pfad = eintrag.dataset.liste;
  const liste = holen(pfad);
  const i = Number(eintrag.dataset.index);
  if (art === "hoch" && i > 0) [liste[i - 1], liste[i]] = [liste[i], liste[i - 1]];
  else if (art === "runter" && i < liste.length - 1) [liste[i + 1], liste[i]] = [liste[i], liste[i + 1]];
  else if (art === "weg") liste.splice(i, 1);
  abgleichen(doc, pfad);
  standAktualisieren();
  const ziel = art === "hoch" ? i - 1 : art === "runter" ? i + 1 : null;
  werkzeugZeigen(ziel === null ? null : eintraegeVon(doc, pfad)[ziel] ?? null);
}

// ---------- Klicks im Rahmen ----------
function klick(e) {
  const doc = e.currentTarget;
  const neu = e.target.closest(".bearb-neu");
  if (neu) {
    e.preventDefault();
    eintragNeu(doc, neu.dataset.fuer);
    return;
  }
  const aktion = e.target.closest(".bearb-werkzeug button");
  if (aktion) {
    e.preventDefault();
    if (!aktion.disabled) werkzeugAktion(aktion.dataset.aktion);
    return;
  }
  if (!e.target.closest("[data-liste], .bearb-werkzeug")) werkzeugZeigen(null);
  const bildEl = e.target.closest("[data-bild]");
  if (bildEl) {
    e.preventDefault();
    e.stopPropagation();
    bildOeffnen(bildEl);
    return;
  }
  const feld = e.target.closest("[data-feld]");
  if (feld) {
    e.preventDefault();
    e.stopPropagation(); // z. B. „Karte laden“ soll nicht die Karte laden, sondern das Fenster öffnen
    fensterOeffnen(feld);
    return;
  }
  const link = e.target.closest("a[href]");
  if (!link) return;
  e.preventDefault();
  if (e.target.closest("[data-feld]")) return; // Text in einem Link: bearbeiten statt öffnen
  const url = new URL(link.href, doc.baseURI);
  if (url.origin !== location.origin) return;
  const pfad = url.pathname.replace(/^\/bearbeiten\/seiten/, "") || "/";
  if ([...SEITEN, ...WEITERE].some(([p]) => p === pfad)) seiteLaden(pfad);
}

rahmen.addEventListener("load", () => {
  const doc = rahmen.contentDocument;
  if (!doc?.body) return;
  const css = doc.createElement("link");
  css.rel = "stylesheet";
  css.href = "/bearbeiten/feld.css";
  doc.head.append(css);
  werkzeugBauen(doc);
  designAnwenden(doc);
  bilderAnwenden(doc);
  for (const v of doc.querySelectorAll("template[data-vorlage]")) abgleichen(doc, v.dataset.vorlage);
  for (const el of doc.querySelectorAll("[data-feld]")) feldEinrichten(el);
  doc.addEventListener("click", klick, true);
  doc.addEventListener("keydown", (e) => {
    tastenkuerzel(e);
    const feld = e.target.closest?.("[data-feld]");
    if (feld && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      fensterOeffnen(feld);
    }
  });
  doc.addEventListener("focusin", (e) => {
    const eintrag = e.target.closest?.("[data-liste]");
    if (eintrag) werkzeugZeigen(eintrag);
  });
  doc.addEventListener("mouseover", (e) => {
    const eintrag = e.target.closest("[data-liste]");
    if (eintrag && eintrag !== werkzeugFuer) werkzeugZeigen(eintrag);
  });
  doc.defaultView.addEventListener("resize", () => werkzeugFuer && werkzeugZeigen(werkzeugFuer));
});

// ---------- Bilder ----------
const bildfenster = $("bildfenster");
const vorschauUrls = {}; // hochgeladene Datei → Vorschau im Browser, bis sie online ist
let bildName = null;
let bildVorher = null;
let bildAltOriginal = "";

function bilderAnwenden(doc) {
  if (!doc?.body) return;
  for (const el of doc.querySelectorAll("[data-bild]")) {
    const w = texte.bilder?.[el.dataset.bild] ?? {};
    el.classList.toggle("bearb-ausgeblendet", !!w.aus && el.tagName === "PICTURE");
    if (el.tagName !== "PICTURE") continue;
    if (el.dataset.original === undefined) el.dataset.original = el.innerHTML;
    const url = w.datei && vorschauUrls[w.datei];
    if (url) el.innerHTML = `<img src="${url}" alt="">`;
    else if (el.innerHTML !== el.dataset.original) el.innerHTML = el.dataset.original;
  }
}

function bildKnoepfe() {
  const w = texte.bilder[bildName] ?? {};
  $("bild-aus").textContent = w.aus ? "Wieder einblenden" : "Bild ausblenden";
  $("bild-original").hidden = !w.datei;
}

function bildAufraeumen() {
  const w = texte.bilder[bildName];
  if (w && !w.datei && !w.aus && !w.alt) delete texte.bilder[bildName];
}

function bildOeffnen(el) {
  if (bildfenster.open) return;
  texte.bilder ??= {};
  bildName = el.dataset.bild;
  bildVorher = JSON.stringify(texte.bilder[bildName] ?? null);
  const img = el.querySelector?.("img");
  bildAltOriginal = el.dataset.alt ?? img?.getAttribute("alt") ?? "";
  if (el.dataset.alt === undefined) el.dataset.alt = bildAltOriginal;
  $("bild-vorschau").src = img?.currentSrc || img?.src || "";
  $("bild-vorschau").hidden = !img;
  $("bild-alt").value = texte.bilder[bildName]?.alt ?? bildAltOriginal;
  $("bild-stand").textContent = "";
  bildKnoepfe();
  bildfenster.showModal();
}

const blobZuBase64 = (blob) => new Promise((ok, fehler) => {
  const leser = new FileReader();
  leser.onload = () => ok(String(leser.result).split(",")[1]);
  leser.onerror = fehler;
  leser.readAsDataURL(blob);
});

$("bild-datei").addEventListener("change", async (e) => {
  const datei = e.target.files?.[0];
  e.target.value = "";
  if (!datei || !bildName) return;
  const stand = $("bild-stand");
  stand.textContent = "Bild wird vorbereitet …";
  let blob;
  try {
    const bmp = await createImageBitmap(datei, { imageOrientation: "from-image" });
    const faktor = Math.min(1, 2400 / bmp.width);
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * faktor);
    c.height = Math.round(bmp.height * faktor);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.86));
  } catch {
    stand.textContent = "Dieses Bild lässt sich nicht lesen. Bitte ein Foto als JPG oder PNG nehmen.";
    return;
  }
  stand.textContent = "Wird hochgeladen …";
  const r = await api("bild", { name: bildName, daten: await blobZuBase64(blob) }).catch(() => ({ status: 0 }));
  if (r.status !== 200) {
    stand.textContent = r.fehler ?? "Das Hochladen hat nicht geklappt. Bitte noch einmal versuchen.";
    return;
  }
  const w = (texte.bilder[bildName] ??= {});
  w.datei = r.datei;
  delete w.aus;
  vorschauUrls[r.datei] = URL.createObjectURL(blob);
  $("bild-vorschau").src = vorschauUrls[r.datei];
  $("bild-vorschau").hidden = false;
  bilderAnwenden(rahmen.contentDocument);
  bildKnoepfe();
  standAktualisieren();
  stand.textContent = "Hochgeladen. Mit „Speichern“ kommt es auf die Website.";
});

$("bild-aus").addEventListener("click", () => {
  const w = (texte.bilder[bildName] ??= {});
  if (w.aus) delete w.aus;
  else w.aus = true;
  bildAufraeumen();
  bilderAnwenden(rahmen.contentDocument);
  bildKnoepfe();
  standAktualisieren();
});
$("bild-original").addEventListener("click", () => {
  const w = texte.bilder[bildName];
  if (w) delete w.datei;
  bildAufraeumen();
  bilderAnwenden(rahmen.contentDocument);
  $("bild-vorschau").hidden = true;
  bildKnoepfe();
  standAktualisieren();
  $("bild-stand").textContent = "Das ursprüngliche Bild ist wieder eingestellt.";
});
$("bild-alt").addEventListener("input", () => {
  const wert = $("bild-alt").value;
  const w = (texte.bilder[bildName] ??= {});
  if (wert.trim() && wert.trim() !== bildAltOriginal.trim()) w.alt = wert;
  else delete w.alt;
  bildAufraeumen();
  standAktualisieren();
});
function bildZurueck() {
  const vorher = JSON.parse(bildVorher);
  if (vorher) texte.bilder[bildName] = vorher;
  else delete texte.bilder[bildName];
  bilderAnwenden(rahmen.contentDocument);
  standAktualisieren();
}
$("bild-abbrechen").addEventListener("click", () => {
  bildZurueck();
  bildfenster.close();
});
bildfenster.addEventListener("cancel", bildZurueck);

// ---------- Farben & Schrift ----------
const DESIGN_WAHL = [
  ["akzent", "wahl-akzent", AKZENTE, (v) => v.rosa],
  ["hauptfarbe", "wahl-hauptfarbe", HAUPTFARBEN, (v) => v.band],
  ["ueberschriften", "wahl-ueberschriften", Object.fromEntries(Object.entries(UEBERSCHRIFTEN).map(([k, name]) => [k, { name }])), null],
];

function designAufbauen() {
  for (const [feld, id, liste, farbe] of DESIGN_WAHL) {
    const ort = $(id);
    ort.replaceChildren();
    for (const [schluessel, v] of Object.entries(liste)) {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-pressed", String(texte.design[feld] === schluessel));
      if (farbe) {
        const punkt = document.createElement("span");
        punkt.className = "farbe";
        punkt.style.background = farbe(v);
        b.append(punkt);
      } else b.className = "ohne-farbe";
      b.append(v.name);
      b.addEventListener("click", () => {
        texte.design[feld] = schluessel;
        for (const anderer of ort.children) anderer.setAttribute("aria-pressed", String(anderer === b));
        designAnwenden(rahmen.contentDocument);
        standAktualisieren();
      });
      ort.append(b);
    }
  }
}

function designAnwenden(doc) {
  if (!doc?.documentElement) return;
  const a = AKZENTE[texte.design.akzent];
  const h = HAUPTFARBEN[texte.design.hauptfarbe];
  const st = doc.documentElement.style;
  st.setProperty("--rosa", a.rosa);
  st.setProperty("--rosa-tief", a.tief);
  st.setProperty("--rosa-hauch", a.hauch);
  st.setProperty("--band", h.band);
  doc.documentElement.classList.toggle("bearb-normal", texte.design.ueberschriften === "normal");
  doc.documentElement.classList.toggle("bearb-gross", texte.design.ueberschriften === "gross");
}

function designFenster(auf) {
  $("design").hidden = !auf;
  $("design-knopf").setAttribute("aria-expanded", String(auf));
}
$("design-knopf").addEventListener("click", () => designFenster($("design").hidden));
$("design-zu").addEventListener("click", () => designFenster(false));

// ---------- Start ----------
const start = await api("texte").catch(() => ({ status: 0 }));
if (start.status === 200) oeffnen(start);
else zeigeAnmelden(start.status === 401 ? "" : "Die Verbindung klappt gerade nicht. Bitte die Seite neu laden.");
