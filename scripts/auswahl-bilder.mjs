// Macht für jede Version auf /auswahl/ ein Handy-Bild des Bereichs (npm run vorschau muss laufen).
const PW = process.env.PLAYWRIGHT ?? "/Users/maximilianklockner/insolvenz-extraktor/webapp/frontend/node_modules/playwright/index.mjs";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const URL = process.env.URL ?? "http://localhost:4420";
const { chromium } = await import(PW);
const { readFile } = await import("node:fs/promises");
const { BEREICHE } = await import("data:text/javascript," + encodeURIComponent(await readFile("statisch/auswahl/optionen.js", "utf8")));

const browser = await chromium.launch({ executablePath: CHROME });
const ctx = await browser.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
const page = await ctx.newPage();

// Bereich je Auswahl: Zahl = Höhe ab Seitenanfang, sonst Selektoren (Rand oben/unten in px).
const ZIEL = {
  band: 620, ueberschrift: 620, aufbau: 620, schrift: 620, kopf: 280,
  farbe: [".kontaktband"], groesse: [".willkommen__text"], ecken: [".held__portraet", ".held__knoepfe", 20, 20],
  knopf: [".held__knoepfe", 20, 20], angebot: [".angebot"], fuss: [".fuss", 140, 0],
};
async function bereich(id) {
  const z = ZIEL[id];
  if (typeof z === "number") return { x: 0, y: 0, width: 390, height: z };
  const sel = z.filter((x) => typeof x === "string"), [oben = 0, unten = 0] = z.filter((x) => typeof x === "number");
  const boxen = await Promise.all(sel.map((s) => page.locator(s).first().boundingBox()));
  const y1 = Math.min(...boxen.map((b) => b.y)), y2 = Math.max(...boxen.map((b) => b.y + b.height));
  return { x: 0, y: Math.max(0, y1 - oben), width: 390, height: y2 - y1 + oben + unten };
}

for (const b of BEREICHE) {
  for (const o of b.optionen) {
    const p = new URLSearchParams({ [b.id]: o.id, vorschau: "1" });
    await page.goto(`${URL}/?${p}`, { waitUntil: "networkidle" });
    await page.addStyleTag({ content: ".zur-auswahl{display:none!important}" + (typeof ZIEL[b.id] === "number" ? "" : " .kopf{visibility:hidden!important}") });
    await page.evaluate(async () => {
      document.querySelectorAll("img[loading=lazy]").forEach((i) => (i.loading = "eager"));
      await Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })));
      await document.fonts.ready;
    });
    const clip = await bereich(b.id);
    await page.screenshot({ path: `statisch/auswahl/bilder/${b.id}-${o.id}.jpg`, type: "jpeg", quality: 78, clip, fullPage: true });
  }
}
await browser.close();
console.log("Bilder fertig");
