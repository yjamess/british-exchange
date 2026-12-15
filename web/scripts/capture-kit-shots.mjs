/**
 * Capture the explorer *stage body* only for the Design Lab kit gallery.
 * Run: node scripts/capture-kit-shots.mjs
 * Needs a local Next server on :3000.
 */

import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "../public/design-lab/kit");

const SHOTS = [
  { id: "supply-machine", url: "/housing?domain=supply&view=machine" },
  { id: "mortgage-machine", url: "/housing?domain=ownership&view=mortgages" },
  { id: "planning-decision", url: "/housing?domain=land&view=decisions" },
  { id: "letting-squares", url: "/housing?domain=renting&view=tenancies" },
  { id: "affordability", url: "/housing?domain=affordability&view=experiment" },
  { id: "area-map", url: "/housing?domain=prices&view=map" },
  { id: "compare-flow", url: "/energy?domain=generation&view=compare" },
  { id: "changing-current", url: "/energy?domain=generation&view=current" },
  { id: "split-flow", url: "/energy?domain=consumption&view=useful" },
  { id: "renewables-guide", url: "/energy?domain=low-carbon&view=guide" },
  { id: "bill-receipt", url: "/energy?domain=prices&view=bill" },
  { id: "station-map", url: "/energy?domain=generation&view=atlas" },
  { id: "tax-machine", url: "/economy?domain=tax&view=machine" },
  { id: "revenue-rows", url: "/economy?domain=tax&view=raises" },
  { id: "burden-rows", url: "/economy?domain=tax&view=burden" },
  { id: "public-estate", url: "/economy?domain=spending&view=function" },
  { id: "receipt-rolls", url: "/economy?domain=household&view=ledger" },
  { id: "household-shelf", url: "/economy?domain=household&view=cost" },
  { id: "gilt-wall", url: "/economy?domain=debt&view=ownership" },
  { id: "pay-curve", url: "/economy?domain=wages&view=ladder" },
  { id: "real-pay-calendar", url: "/economy?domain=wages&view=value" },
  { id: "basket-wall", url: "/economy?domain=inflation&view=basket" },
  { id: "pound-buys", url: "/economy?domain=inflation&view=index" },
  { id: "people-hundred", url: "/economy?domain=employment&view=workforce" },
  { id: "hours-week", url: "/economy?domain=employment&view=hours" },
  { id: "signed-columns", url: "/economy?domain=investment&view=trade" },
  { id: "who-buys-what", url: "/economy?domain=investment&view=products" },
  { id: "trade-bloc", url: "/economy?domain=investment&view=world" },
];

const BASE = process.env.KIT_BASE ?? "http://127.0.0.1:3000";

/** Clip the instrument, not the sector chrome. */
async function stageHandle(page) {
  // CSS-module class contains "stageBody"; fall back to the framed stage figure.
  const body = page.locator('[class*="stageBody"]').first();
  if ((await body.count()) > 0) return body;
  const stage = page.locator('figure[class*="stage"]').first();
  if ((await stage.count()) > 0) return stage;
  return null;
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const shell =
    process.env.CHROME_PATH ||
    `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
  const browser = await chromium.launch({ headless: true, executablePath: shell });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
  });
  page.setDefaultTimeout(90_000);

  const manifest = [];
  for (const shot of SHOTS) {
    process.stdout.write(`→ ${shot.id} … `);
    try {
      await page.goto(`${BASE}${shot.url}`, { waitUntil: "domcontentloaded", timeout: 90_000 });
      // Let charts / maps paint.
      await page.waitForTimeout(3200);
      const target = await stageHandle(page);
      const dest = path.join(outDir, `${shot.id}.png`);
      if (target) {
        await target.scrollIntoViewIfNeeded();
        await page.waitForTimeout(400);
        await target.screenshot({ path: dest, type: "png" });
      } else {
        // Last resort: clip the right-hand explorer column, not the whole viewport.
        const box = await page.locator("main").boundingBox();
        await page.screenshot({
          path: dest,
          type: "png",
          clip: box
            ? { x: Math.min(box.x + 220, box.x + box.width * 0.2), y: box.y + 120, width: Math.min(900, box.width - 240), height: Math.min(640, box.height - 140) }
            : undefined,
        });
      }
      manifest.push({ ...shot, file: `${shot.id}.png`, ok: true });
      console.log("ok");
    } catch (err) {
      console.log(`fail (${err.message?.slice(0, 100) ?? err})`);
      manifest.push({ ...shot, ok: false, error: String(err) });
    }
  }

  await writeFile(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
  await browser.close();
  console.log(`\nDone: ${manifest.filter((m) => m.ok).length}/${manifest.length} → ${outDir}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
