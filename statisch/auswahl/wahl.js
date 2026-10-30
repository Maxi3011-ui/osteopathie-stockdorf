// Übernimmt die Auswahl aus der Adresse (?aufbau=b&…) bzw. aus der Sitzung und setzt sie als data-Attribute.
(function () {
  var K = ["band", "farbe", "ueberschrift", "groesse", "ecken", "kopf", "aufbau", "schrift", "knopf", "angebot", "fuss"], h = document.documentElement, w = {};
  var q = new URLSearchParams(location.search);
  try { w = JSON.parse(sessionStorage.getItem("wahl") || "{}"); } catch (e) {}
  if (q.get("vorschau") === "1") {
    w = { vorschau: 1 };
    K.forEach(function (k) { var v = q.get(k); if (v && /^[a-d]$/.test(v)) w[k] = v; });
    try { sessionStorage.setItem("wahl", JSON.stringify(w)); } catch (e) {}
  }
  K.forEach(function (k) { if (w[k]) h.setAttribute("data-" + k, w[k]); });
  if (w.vorschau) {
    document.addEventListener("DOMContentLoaded", function () {
      var a = document.createElement("a");
      a.className = "zur-auswahl"; a.href = "/auswahl/"; a.textContent = "‹ Auswahl";
      document.body.appendChild(a);
    });
  }
})();
