import { chromium } from 'playwright';

async function main() {
  console.log("Launching browser to inspect Celestia and Luminex API call...");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  page.on('response', async response => {
    const url = response.url();
    if (url.includes('get-prompt')) {
      console.log(`\n[API Response] URL: ${url}`);
      console.log(`[API Response] Status: ${response.status()}`);
      try {
        const text = await response.text();
        console.log(`[API Response] Body: ${text}`);
      } catch (err) {
        console.log(`[API Response] Error reading body: ${err}`);
      }
    }
  });

  console.log("Navigating to motionsites.ai...");
  await page.goto('https://motionsites.ai/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('div.bg-card', { timeout: 10000 });
  await page.waitForTimeout(2000);

  const cards = page.locator('div.bg-card');
  const count = await cards.count();
  console.log(`Found ${count} cards on page.`);

  for (let i = 0; i < count; i++) {
    const card = cards.nth(i);
    const title = await card.locator('h3').textContent();
    if (title && (title.includes('Celestia') || title.includes('Luminex'))) {
      console.log(`\nClicking copy for: ${title}`);
      const btn = card.locator('button:has-text("Copy")');
      if (await btn.count() > 0) {
        await btn.click();
        await page.waitForTimeout(4000); // wait for API response
      } else {
        console.log("Copy button not found.");
      }
    }
  }

  await browser.close();
}

main().catch(console.error);
