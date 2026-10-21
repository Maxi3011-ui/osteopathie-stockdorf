// Prüft den gebauten Stand (npm run vorschau muss laufen):
// Überbreite und Tippflächen in 8 Breiten, interne Links, keine Anfragen an fremde Server beim Laden,
// je Seite genau eine H1, Titel/Beschreibung vorhanden, alt-Texte gesetzt.
const PW = process.env.PLAYWRIGHT ?? "/Users/maximilianklockner/insolvenz-extraktor/webapp/frontend/node_modules/playwright/index.mjs";
const CHROME = process.env.CHROME ?? "/Users/maximilianklockner/Library/Caches/ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const URL = process.env.URL ?? "http://localhost:4420";
const { chromium } = await import(PW);

const seiten = ["/", "/team-1/", "/osteopathie/", "/physiotherapie/", "/kontakt-anfahrt/", "/impressum/", "/datenschutz/", "/gibt-es-nicht/"];
const breiten = [195, 320, 360, 390, 430, 768, 1024, 1440]; // 195 = 390 bei 200 % Zoom
const fehler = [];
const browser = await chromium.launch({ executablePath: CHROME });
const links = new Set();

for (const w of breiten) {
  const mobil = w < 768;
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, isMobile: mobil, hasTouch: mobil, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const fremd = [];
  page.on("request", (r) => { if (!r.url().startsWith(URL) && !r.url().startsWith("data:")) fremd.push(r.url()); });
  for (const pfad of seiten) {
    fremd.length = 0;
    await page.goto(URL + pfad, { waitUntil: "networkidle" });
    const r = await page.evaluate(() => {
      const klein = [];
      for (const el of document.querySelectorAll("a[href], button")) {
        if (el.matches(".sprung")) continue;
        const b = el.getBoundingClientRect();
        if (!b.width) continue;
        // Links im Fließtext sind ausgenommen (WCAG 2.5.8, Inline-Ausnahme)
        if (getComputedStyle(el).display === "inline" && el.closest("p, li, dd") && el.parentElement.textContent.trim() !== el.textContent.trim()) continue;
        if (b.height < 44 || b.width < 44) klein.push(`${el.textContent.trim().slice(0, 30)} ${Math.round(b.width)}×${Math.round(b.height)}`);
      }
      return {
        ueber: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        klein,
        h1: document.querySelectorAll("h1").length,
        titel: document.title,
        beschreibung: document.querySelector('meta[name="description"]')?.content ?? "",
        ohneAlt: [...document.querySelectorAll("img:not([alt])")].length,
        links: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
      };
    });
    if (r.ueber > 0) fehler.push(`${w}px ${pfad}: ${r.ueber}px Überbreite`);
    if (w >= 320) for (const k of r.klein) fehler.push(`${w}px ${pfad}: Tippfläche zu klein: ${k}`);
    if (w === 390) {
      if (r.h1 !== 1) fehler.push(`${pfad}: ${r.h1} H1`);
      if (r.titel.length < 20 || r.titel.length > 70) fehler.push(`${pfad}: Titel ${r.titel.length} Zeichen`);
      if (r.beschreibung.length < 80 || r.beschreibung.length > 170) fehler.push(`${pfad}: Beschreibung ${r.beschreibung.length} Zeichen`);
      if (r.ohneAlt) fehler.push(`${pfad}: ${r.ohneAlt} Bilder ohne alt`);
      if (fremd.length) fehler.push(`${pfad}: Anfragen an fremde Server: ${fremd.join(", ")}`);
      r.links.filter((h) => h.startsWith("/")).forEach((h) => links.add(h.split("#")[0]));
    }
  }
  await ctx.close();
}
await browser.close();

for (const l of links) {
  const res = await fetch(URL + l);
  if (!res.ok) fehler.push(`Link kaputt: ${l} (${res.status})`);
}

if (fehler.length) { console.error(fehler.join("\n")); process.exit(1); }
console.log(`prüfen ok: ${breiten.length} Breiten × ${seiten.length} Seiten, ${links.size} interne Links, keine fremden Anfragen`);
