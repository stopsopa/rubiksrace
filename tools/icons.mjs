/**
 * Makes the png icons of the game installed as an app (see "Installable app" in README.md) from src/img/icon.svg.
 * The png files are committed, run it only after changing the svg:
 *
 *   node tools/icons.mjs
 *
 *   src/img/icon-192.png           the manifest (src/manifest.webmanifest), the tab of the browser
 *   src/img/icon-512.png           the manifest: splash screen, bigger places
 *   src/img/apple-touch-icon.png   180 x 180, home screen of iPhone / iPad (they don't read the manifest for it)
 *
 * Needs Google Chrome: path from env var CHROME_PATH, or the standard place of the system.
 */
import puppeteer from "puppeteer-core";

import fs from "node:fs";

import path from "node:path";

const dir = path.resolve(import.meta.dirname, "..", "src", "img");

const chrome = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium-browser",
  "/usr/bin/chromium",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
].find((file) => file && fs.existsSync(file));

if (!chrome) {
  console.log("tools/icons.mjs error: Google Chrome not found, set env var CHROME_PATH to its executable");

  process.exit(1);
}

const svg = fs.readFileSync(path.join(dir, "icon.svg"), "utf8");

const files = {
  "icon-192.png": 192,
  "icon-512.png": 512,
  "apple-touch-icon.png": 180,
};

const browser = await puppeteer.launch({ executablePath: chrome, headless: true });

try {
  for (const [file, size] of Object.entries(files)) {
    const page = await browser.newPage();

    await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });

    await page.setContent(
      `<style>html, body { margin: 0; background: #000; } svg { display: block; width: ${size}px; height: ${size}px; }</style>${svg}`,
    );

    await page.screenshot({ path: path.join(dir, file), clip: { x: 0, y: 0, width: size, height: size } });

    await page.close();

    console.log(`src/img/${file}  ${size} x ${size}`);
  }
} finally {
  await browser.close();
}
