// Menü am Handy und Google-Karte erst nach Klick.
const knopf = document.querySelector(".kopf__menue");
const nav = document.getElementById("hauptmenue");
if (knopf && nav) {
  const setze = (auf) => {
    knopf.setAttribute("aria-expanded", String(auf));
    nav.classList.toggle("offen", auf);
  };
  knopf.addEventListener("click", () => setze(knopf.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && knopf.getAttribute("aria-expanded") === "true") {
      setze(false);
      knopf.focus();
    }
  });
  document.addEventListener("click", (e) => {
    if (knopf.getAttribute("aria-expanded") === "true" && !nav.contains(e.target) && !knopf.contains(e.target)) setze(false);
  });
  matchMedia("(min-width: 960px)").addEventListener("change", () => setze(false));
}

const karte = document.querySelector("[data-karte]");
karte?.querySelector("[data-karte-laden]")?.addEventListener("click", () => {
  const rahmen = document.createElement("iframe");
  rahmen.src = karte.dataset.karte;
  rahmen.title = "Karte: Praxis Grubmühl 22, 82131 Stockdorf";
  rahmen.loading = "lazy";
  rahmen.referrerPolicy = "no-referrer-when-downgrade";
  karte.replaceChildren(rahmen);
  karte.classList.add("geladen");
  rahmen.focus();
});
