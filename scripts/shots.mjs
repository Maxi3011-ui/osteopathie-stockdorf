// Bildschirmfotos aller Seiten (iPhone 390 px und Desktop 1440 px), ganze Seite.
// Aufruf: npm run vorschau (läuft) && node scripts/shots.mjs [ordner] [hell|dunkel]
const PW = process.env.PLAYWRIGHT ?? "/Users/maximilianklockner/insolvenz-extraktor/webapp/frontend/node_modules/playwright/index.mjs";
const { chromium } = await import(PW);
const URL = process.env.URL ?? "http://localhost:4420";
const ordner = process.argv[2] ?? "shots";
const schema = process.argv[3] === "dunkel" ? "dark" : "light";
const seiten = ["/", "/team-1/", "/osteopathie/", "/physiotherapie/", "/kontakt-anfahrt/", "/impressum/", "/datenschutz/"];
const { mkdir } = await import("node:fs/promises");
await mkdir(ordner, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/Users/maximilianklockner/Library/Caches/ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-mac-arm64/chrome-headless-shell" });
for (const [name, opts] of [
  ["handy", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ["desktop", { viewport: { width: 1440, height: 900 } }],
]) {
  const ctx = await browser.newContext({ ...opts, colorScheme: schema, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  for (const pfad of seiten) {
    await page.goto(URL + pfad, { waitUntil: "networkidle" });
    const datei = `${ordner}/${name}-${pfad.replace(/\//g, "") || "start"}.png`;
    await page.screenshot({ path: datei, fullPage: true });
  }
  await ctx.close();
}
await browser.close();
console.log("fertig", ordner);
