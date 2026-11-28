// Génère les icônes d'application (PNG) à partir du monogramme du logo « gb » en vrac.
// Usage : node scripts/generate-icons.mjs  (nécessite Playwright et la police Gabarito installée)
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const font = readFileSync("node_modules/@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2").toString("base64");

// iOS arrondit lui-même les coins : l'icône doit être un carré plein, sans transparence.
const html = (size) => `<!doctype html><html><head><style>
@font-face { font-family: G; src: url(data:font/woff2;base64,${font}) format("woff2"); font-weight: 100 900; }
html, body { margin: 0; }
.icon { width: ${size}px; height: ${size}px; background: #5B52D6; display: flex; align-items: center; justify-content: center;
  font-family: G; font-weight: 900; font-size: ${Math.round(size * 0.56)}px; letter-spacing: -0.04em; line-height: 1; }
.g { color: #FFFFFF; display: inline-block; transform: rotate(-8deg) translateY(${Math.round(size * 0.02)}px); }
.b { color: #F2A65A; display: inline-block; transform: rotate(7deg) translateY(-${Math.round(size * 0.035)}px); }
.mark { transform: translateY(-${Math.round(size * 0.04)}px); }
</style></head><body><div class="icon"><div class="mark"><span class="g">g</span><span class="b">b</span></div></div></body></html>`;

const targets = [
  { file: "src/app/apple-icon.png", size: 180 },
  { file: "src/app/icon.png", size: 512 },
];

const browser = await chromium.launch();
for (const { file, size } of targets) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(html(size));
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".icon").screenshot({ path: file, omitBackground: false });
  await page.close();
  console.log(`✓ ${file} (${size}×${size})`);
}
await browser.close();
