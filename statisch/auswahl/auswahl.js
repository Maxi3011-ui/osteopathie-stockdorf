import { BEREICHE } from "./optionen.js";

const SPEICHER = "auswahl-entwurf";
let stand = { wahl: {}, anmerkung: {}, von: "", gesamt: "" };
try { stand = { ...stand, ...JSON.parse(localStorage.getItem(SPEICHER) || "{}") }; } catch {}
const merken = () => { try { localStorage.setItem(SPEICHER, JSON.stringify(stand)); } catch {} };

const $ = (s, el = document) => el.querySelector(s);
const el = (tag, attrs = {}, ...kinder) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const k of kinder) if (k != null) e.append(k);
  return e;
};

function vorschauLink() {
  const p = new URLSearchParams();
  for (const b of BEREICHE) p.set(b.id, stand.wahl[b.id] || "a");
  p.set("vorschau", "1");
  return "/?" + p.toString();
}

function aktualisieren() {
  const n = BEREICHE.filter((b) => stand.wahl[b.id]).length;
  $("#stand").textContent = `${n} von ${BEREICHE.length}`;
  $("#ansehen").href = vorschauLink();
  const offen = BEREICHE.filter((b) => !stand.wahl[b.id] && !stand.anmerkung[b.id]?.trim());
  const hinweis = $("#offen");
  hinweis.hidden = offen.length === 0;
  hinweis.textContent = offen.length ? `Noch nichts gewählt bei: ${offen.map((b) => b.titel).join(", ")}. Ihr könnt trotzdem abschicken.` : "";
}

const main = $("#bereiche");
BEREICHE.forEach((b, i) => {
  const reihe = el("ul", { class: "a-reihe", "aria-label": `Versionen für ${b.titel}` });
  const punkte = el("div", { class: "a-punkte" });
  const karten = b.optionen.map((o, j) => {
    const karte = el("button", { type: "button", class: "a-karte", "aria-pressed": String(stand.wahl[b.id] === o.id), id: `karte-${b.id}-${o.id}` },
      el("span", { class: "a-karte__bild" }, el("img", { src: `/auswahl/bilder/${b.id}-${o.id}.jpg`, alt: `Vorschau: ${o.name}`, loading: i < 2 ? "eager" : "lazy", decoding: "async" })),
      el("span", { class: "a-karte__text" },
        el("span", { class: "a-karte__name" }, el("b", {}, o.id.toUpperCase()), o.name),
        el("span", { class: "a-karte__info" }, o.text),
        el("span", { class: "a-karte__wahl" }, stand.wahl[b.id] === o.id ? "✓ Gewählt" : "Diese nehmen")));
    karte.addEventListener("click", () => {
      stand.wahl[b.id] = stand.wahl[b.id] === o.id ? undefined : o.id;
      merken();
      karten.forEach((k, x) => {
        const an = stand.wahl[b.id] === b.optionen[x].id;
        k.setAttribute("aria-pressed", String(an));
        $(".a-karte__wahl", k).textContent = an ? "✓ Gewählt" : "Diese nehmen";
        punkte.children[x].classList.toggle("ist-gewaehlt", an);
      });
      aktualisieren();
    });
    reihe.append(el("li", {}, karte));
    punkte.append(el("button", {
      type: "button", "aria-label": `Version ${o.id.toUpperCase()} zeigen`, class: stand.wahl[b.id] === o.id ? "ist-gewaehlt" : "",
      onclick: () => reihe.scrollTo({ left: karte.parentElement.offsetLeft - reihe.firstElementChild.offsetLeft, behavior: "smooth" }),
    }));
    return karte;
  });

  // Punkt unter der Karte, die gerade zu sehen ist
  const markieren = () => {
    const mitte = reihe.scrollLeft + reihe.clientWidth / 3;
    let aktiv = 0;
    karten.forEach((k, x) => { if (k.parentElement.offsetLeft - reihe.firstElementChild.offsetLeft <= mitte) aktiv = x; });
    [...punkte.children].forEach((p, x) => p.setAttribute("aria-current", String(x === aktiv)));
  };
  reihe.addEventListener("scroll", () => requestAnimationFrame(markieren), { passive: true });

  const feld = el("textarea", { id: `anmerkung-${b.id}`, rows: "2", maxlength: "2000", placeholder: "z. B. „B, aber heller“ oder eine ganz andere Idee" });
  feld.value = stand.anmerkung[b.id] || "";
  feld.addEventListener("input", () => { stand.anmerkung[b.id] = feld.value; merken(); aktualisieren(); });

  main.append(el("section", { class: "a-bereich", "aria-labelledby": `titel-${b.id}` },
    el("div", { class: "a-innen" },
      el("div", { class: "a-bereich__kopf" }, el("h2", { id: `titel-${b.id}` }, b.titel), el("span", { class: "a-bereich__nr" }, `${i + 1} von ${BEREICHE.length}`)),
      el("p", { class: "a-bereich__frage" }, b.frage)),
    reihe,
    punkte,
    el("div", { class: "a-innen" }, el("label", { class: "a-feld", for: feld.id }, "Anmerkung oder eigene Idee ", el("span", {}, "(freiwillig)")), feld)));
  requestAnimationFrame(markieren);
});

// Abschluss
const form = $("#formular");
const gesamt = $("#gesamt");
gesamt.value = stand.gesamt || "";
gesamt.addEventListener("input", () => { stand.gesamt = gesamt.value; merken(); });
for (const r of form.querySelectorAll('input[name="von"]')) {
  r.checked = r.value === stand.von;
  r.addEventListener("change", () => { stand.von = r.value; merken(); });
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const knopf = $("#senden"), meldung = $("#meldung");
  knopf.disabled = true; knopf.textContent = "Wird gesendet …";
  meldung.hidden = true;
  try {
    const r = await fetch("/api/auswahl", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ wahl: stand.wahl, anmerkung: stand.anmerkung, von: stand.von, gesamt: stand.gesamt }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.ok) throw new Error(d.fehler || "Die Auswahl konnte gerade nicht gesendet werden.");
    meldung.className = "a-meldung ist-ok";
    meldung.textContent = "Danke! Eure Auswahl ist angekommen. Ihr könnt jederzeit etwas ändern und noch einmal abschicken.";
    knopf.textContent = "Noch einmal abschicken";
  } catch (err) {
    meldung.className = "a-meldung ist-fehler";
    meldung.textContent = `${err.message} Bitte prüft die Internetverbindung und tippt noch einmal auf „Auswahl abschicken“. Eure Auswahl bleibt gespeichert.`;
    knopf.textContent = "Auswahl abschicken";
  }
  meldung.hidden = false;
  knopf.disabled = false;
  meldung.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

aktualisieren();
