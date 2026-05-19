import { chromium } from 'playwright';

async function main() {
  console.log("Launching browser to inspect Supabase API call...");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // Listen to all network responses
  page.on('response', async response => {
    const url = response.url();
    // Supabase functions typically have 'supabase.co' and 'get-prompt' in their URL
    if (url.includes('get-prompt') || url.includes('supabase') || url.includes('functions')) {
      console.log(`[API Response] URL: ${url}`);
      console.log(`[API Response] Status: ${response.status()}`);
      try {
        const text = await response.text();
        console.log(`[API Response] Body: ${text}`);
      } catch (err) {
        console.log(`[API Response] Error reading body: ${err}`);
      }
    }
  });

  page.on('request', request => {
    const url = request.url();
    if (url.includes('get-prompt') || url.includes('supabase') || url.includes('functions')) {
      console.log(`[API Request] Method: ${request.method()} ${url}`);
      console.log(`[API Request] PostData: ${request.postData()}`);
      console.log(`[API Request] Headers:`, JSON.stringify(request.headers(), null, 2));
    }
  });

  console.log("Navigating to motionsites.ai...");
  await page.goto('https://motionsites.ai/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('div.bg-card', { timeout: 10000 });
  await page.waitForTimeout(2000);

  // Find the first free card and click its Copy button
  const cards = page.locator('div.bg-card');
  const count = await cards.count();
  console.log(`Found ${count} cards on page.`);

  for (let i = 0; i < count; i++) {
    const card = cards.nth(i);
    const title = await card.locator('h3').textContent();
    const btn = card.locator('button:has-text("Copy")');
    const isFree = await btn.count() > 0;
    
    if (isFree) {
      console.log(`Card #${i} [${title}] is FREE. Clicking Copy button...`);
      await btn.click();
      console.log("Clicked button. Waiting for API response...");
      await page.waitForTimeout(5000); // Wait 5 seconds for network call
      break;
    }
  }

  await browser.close();
}

main().catch(console.error);
