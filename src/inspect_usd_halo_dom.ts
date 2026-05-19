import { chromium } from 'playwright';

async function main() {
  console.log("Launching browser to inspect USD Halo card DOM...");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  console.log("Navigating to motionsites.ai...");
  await page.goto('https://motionsites.ai/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('div.bg-card', { timeout: 10000 });
  await page.waitForTimeout(2000);

  const cardHtml = await page.evaluate(`
    (() => {
      const cards = Array.from(document.querySelectorAll('div.bg-card'));
      for (const card of cards) {
        if (card.textContent.includes('USD Halo')) {
          return card.outerHTML;
        }
      }
      return null;
    })()
  `);

  console.log("USD Halo Card HTML:\n", cardHtml);

  await browser.close();
}

main().catch(console.error);
