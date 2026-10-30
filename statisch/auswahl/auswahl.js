import { BEREICHE } from "./optionen.js";

const SPEICHER = "auswahl-entwurf-2";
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
  $("#stand").textContent = `${n}/${BEREICHE.length}`;
  $("#ansehen").href = vorschauLink();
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
        el("span", { class: "a-karte__wahl" }, stand.wahl[b.id] === o.id ? "✓ Gewählt" : "Wählen")));
    karte.addEventListener("click", () => {
      stand.wahl[b.id] = stand.wahl[b.id] === o.id ? undefined : o.id;
      merken();
      karten.forEach((k, x) => {
        const an = stand.wahl[b.id] === b.optionen[x].id;
        k.setAttribute("aria-pressed", String(an));
        $(".a-karte__wahl", k).textContent = an ? "✓ Gewählt" : "Wählen";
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

  const feld = el("textarea", { id: `anmerkung-${b.id}`, rows: "2", maxlength: "2000", placeholder: "Anmerkung", "aria-label": `Anmerkung ${b.titel}` });
  feld.value = stand.anmerkung[b.id] || "";
  feld.addEventListener("input", () => { stand.anmerkung[b.id] = feld.value; merken(); aktualisieren(); });

  main.append(el("section", { class: "a-bereich", "aria-labelledby": `titel-${b.id}` },
    el("div", { class: "a-innen" },
      el("div", { class: "a-bereich__kopf" }, el("h2", { id: `titel-${b.id}` }, b.titel), el("span", { class: "a-bereich__nr" }, `${i + 1}/${BEREICHE.length}`))),
    reihe,
    punkte,
    el("div", { class: "a-innen a-notiz" }, feld)));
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
  knopf.disabled = true; knopf.textContent = "Sendet …";
  meldung.hidden = true;
  try {
    const r = await fetch("/api/auswahl", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ wahl: stand.wahl, anmerkung: stand.anmerkung, von: stand.von, gesamt: stand.gesamt }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.ok) throw new Error();
    meldung.className = "a-meldung ist-ok";
    meldung.textContent = "✓ Gesendet";
    knopf.textContent = "Erneut senden";
  } catch {
    meldung.className = "a-meldung ist-fehler";
    meldung.textContent = "Nicht gesendet. Bitte nochmal versuchen.";
    knopf.textContent = "Absenden";
  }
  meldung.hidden = false;
  knopf.disabled = false;
  meldung.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

aktualisieren();
