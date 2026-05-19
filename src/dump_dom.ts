import { chromium } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';

async function main() {
  console.log("Launching browser...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
  });
  const page = await context.newPage();

  console.log("Navigating to https://motionsites.ai/ ...");
  await page.goto('https://motionsites.ai/', { waitUntil: 'networkidle' });

  // Let it settle for a bit
  await page.waitForTimeout(3000);

  // Dump the HTML
  const html = await page.content();
  const filePath = path.join(process.cwd(), 'motionsites_dom.html');
  fs.writeFileSync(filePath, html, 'utf-8');
  console.log(`DOM dumped successfully to ${filePath}`);

  // Let's also print some summary stats
  const buttons = await page.$$eval('button', el => el.map(b => b.textContent?.trim()));
  console.log("Buttons found:", buttons.slice(0, 10));

  const headings = await page.$$eval('h1, h2, h3, h4', el => el.map(h => `${h.tagName}: ${h.textContent?.trim()}`));
  console.log("Headings found:", headings.slice(0, 20));

  const videos = await page.$$eval('video', el => el.map(v => v.src || v.querySelector('source')?.src));
  console.log(`Videos found: ${videos.length}`, videos.slice(0, 5));

  const imgs = await page.$$eval('img', el => el.map(i => i.src));
  console.log(`Images found: ${imgs.length}`, imgs.slice(0, 5));

  await browser.close();
}

main().catch(console.error);
