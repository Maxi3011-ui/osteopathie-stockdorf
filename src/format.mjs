// Wie Texte aus inhalt/texte.json in HTML werden. Gemeinsam für build.mjs und die Bearbeiten-Seite
// (wird als /bearbeiten/format.js mit ausgeliefert), damit beide genau gleich aussehen.
// Erlaubt im Text: **fett**, *kursiv* und [Linktext](https://…).

export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export function zeile(text) {
  return esc(String(text).trim())
    .replace(/>/g, "&gt;")
    .replace(/\{/g, "&#123;")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\n]+?)\*(?![*\w])/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:|tel:|\/)[^\s)]+)\)/g, (_, t, u) => `<a href="${u}"${u.startsWith("http") ? ' rel="noopener"' : ""}>${t}</a>`)
    .replace(/\n/g, "<br>");
}

export const absaetze = (text) =>
  String(text)
    .split(/\n\s*\n/)
    .map((a) => a.trim())
    .filter(Boolean)
    .map((a) => `<p>${zeile(a)}</p>`)
    .join("\n    ");

export const telefon = (text) => "+49" + String(text).replace(/\D/g, "").replace(/^0/, "");
