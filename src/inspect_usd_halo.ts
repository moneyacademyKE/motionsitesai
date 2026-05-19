import { chromium } from 'playwright';

async function main() {
  console.log("Launching browser to inspect USD Halo props...");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  console.log("Navigating to motionsites.ai...");
  await page.goto('https://motionsites.ai/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('div.bg-card', { timeout: 10000 });
  await page.waitForTimeout(2000);

  const itemProps = await page.evaluate(`
    (() => {
      const cards = Array.from(document.querySelectorAll('div.bg-card'));
      for (const card of cards) {
        const keys = Object.keys(card);
        const fiberKey = keys.find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactProps$'));
        if (!fiberKey) continue;
        
        const fiber = card[fiberKey];
        let curr = fiber;
        let item = null;
        for (let i = 0; i < 8 && curr; i++) {
          if (curr.memoizedProps && curr.memoizedProps.item) {
            item = curr.memoizedProps.item;
            break;
          }
          curr = curr.return;
        }
        
        if (item && (item.title === 'USD Halo' || item.id === '404' || item.id === 'usd-halo' || item.id === 'usd_halo')) {
          return item;
        }
      }
      return null;
    })()
  `);

  console.log("USD Halo Item properties from React Fiber:", JSON.stringify(itemProps, null, 2));

  await browser.close();
}

main().catch(console.error);
