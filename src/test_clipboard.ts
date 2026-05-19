import { chromium } from 'playwright';

async function main() {
  console.log("Launching browser for mocked clipboard extraction...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  console.log("Navigating to motionsites.ai...");
  try {
    await page.goto('https://motionsites.ai/', { 
      waitUntil: 'domcontentloaded', 
      timeout: 20000 
    });
    
    console.log("Waiting for cards to render...");
    await page.waitForSelector('div.bg-card', { timeout: 10000 });
    
    // Inject the mock clipboard writer
    await page.evaluate(() => {
      window.__lastCopiedPrompt = '';
      navigator.clipboard.writeText = async (text) => {
        window.__lastCopiedPrompt = text;
        return Promise.resolve();
      };
    });
    
    console.log("Mock injected. Finding cards...");
    const cards = page.locator('div.bg-card');
    const count = await cards.count();
    console.log(`Found ${count} cards on page.`);

    for (let i = 0; i < count; i++) {
      const card = cards.nth(i);
      const title = await card.locator('h3').textContent();
      const btn = card.locator('button:has-text("Copy")');
      const isFree = await btn.count() > 0;
      
      if (isFree) {
        console.log(`Card #${i} [${title}] is FREE. Clicking button to trigger mock copy...`);
        
        // Reset last copied prompt
        await page.evaluate(() => { window.__lastCopiedPrompt = ''; });
        
        await btn.click();
        await page.waitForTimeout(200); // Short delay for execution
        
        const copiedText = await page.evaluate(() => window.__lastCopiedPrompt);
        console.log(`Successfully intercepted prompt (length: ${copiedText.length} chars):`);
        console.log("-----------------------------------------");
        console.log(copiedText.substring(0, 300) + "...");
        console.log("-----------------------------------------");
        break; // Just test the first one
      } else {
        console.log(`Card #${i} [${title}] is PREMIUM.`);
      }
    }
  } catch (error) {
    console.error("An error occurred during mocked clipboard test:", error);
  } finally {
    await browser.close();
  }
}

// Add typescript window declaration
declare global {
  interface Window {
    __lastCopiedPrompt: string;
  }
}

main().catch(console.error);
