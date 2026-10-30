// Nimmt Anjas bzw. Petras Auswahl entgegen: speichert sie im KV (AUSWAHL) und schickt sie per Telegram an Maxi.
// Gilt nur, wo die Vorschau-Umgebung TG_TOKEN, TG_CHAT und AUSWAHL hat.
import { BEREICHE } from "../../statisch/auswahl/optionen.js";

const antwort = (daten, status = 200) =>
  new Response(JSON.stringify(daten), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const kurz = (s, n) => String(s ?? "").trim().slice(0, n);

export async function onRequestPost({ request, env }) {
  let d;
  try { d = await request.json(); } catch { return antwort({ ok: false, fehler: "Die Daten kamen nicht lesbar an." }, 400); }

  const von = kurz(d.von, 40) || "ohne Namen";
  const gesamt = kurz(d.gesamt, 3000);
  const bereiche = BEREICHE.map((b) => {
    const wahl = b.optionen.find((o) => o.id === d.wahl?.[b.id]);
    return { id: b.id, titel: b.titel, wahl: wahl ? `${wahl.id.toUpperCase()} · ${wahl.name}` : null, anmerkung: kurz(d.anmerkung?.[b.id], 2000) };
  });
  const zeit = new Date().toISOString();
  const eintrag = { zeit, von, bereiche, gesamt, geraet: kurz(request.headers.get("user-agent"), 200) };

  let gespeichert = false, gemeldet = false;
  try {
    await env.AUSWAHL.put(`antwort:${zeit}:${crypto.randomUUID().slice(0, 8)}`, JSON.stringify(eintrag));
    gespeichert = true;
  } catch {}

  const zeilen = [`🌿 Osteopathie-Website: Auswahl von ${von}`, ""];
  for (const b of bereiche) {
    zeilen.push(`${b.titel}: ${b.wahl ?? "nichts gewählt"}`);
    if (b.anmerkung) zeilen.push(`   ✏️ ${b.anmerkung}`);
  }
  if (gesamt) zeilen.push("", `💬 ${gesamt}`);
  const vorschau = new URL("/", request.url);
  for (const b of BEREICHE) vorschau.searchParams.set(b.id, d.wahl?.[b.id] && b.optionen.some((o) => o.id === d.wahl[b.id]) ? d.wahl[b.id] : "a");
  vorschau.searchParams.set("vorschau", "1");
  zeilen.push("", `👀 So sieht es aus: ${vorschau}`);
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: env.TG_CHAT, text: zeilen.join("\n").slice(0, 4000), disable_web_page_preview: true }),
    });
    gemeldet = r.ok;
  } catch {}

  if (!gespeichert && !gemeldet) return antwort({ ok: false, fehler: "Die Auswahl konnte gerade nicht gesendet werden." }, 502);
  return antwort({ ok: true, gespeichert, gemeldet });
}
