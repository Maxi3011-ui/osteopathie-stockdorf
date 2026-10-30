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

async function bereich(id, sel) {
  if (id === "aufbau" || id === "schrift") return { x: 0, y: 0, width: 390, height: 620 };
  const r = await page.locator(sel).first().boundingBox();
  const oben = id === "knopf" ? 20 : id === "fuss" ? 140 : 0, unten = id === "knopf" ? 20 : 0;
  return { x: 0, y: Math.max(0, r.y - oben), width: 390, height: r.height + oben + unten };
}
const ZIEL = { knopf: ".held__knoepfe", farbe: ".kontaktband", fuss: ".fuss" };

for (const b of BEREICHE) {
  for (const o of b.optionen) {
    const p = new URLSearchParams({ [b.id]: o.id, vorschau: "1" });
    await page.goto(`${URL}/?${p}`, { waitUntil: "networkidle" });
    await page.addStyleTag({ content: ".zur-auswahl{display:none!important}" + (ZIEL[b.id] ? " .kopf{visibility:hidden!important}" : "") });
    await page.evaluate(() => document.fonts.ready);
    const clip = await bereich(b.id, ZIEL[b.id]);
    await page.screenshot({ path: `statisch/auswahl/bilder/${b.id}-${o.id}.jpg`, type: "jpeg", quality: 78, clip, fullPage: true });
  }
}
await browser.close();
console.log("Bilder fertig");
