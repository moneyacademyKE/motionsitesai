import { chromium } from 'playwright';

async function main() {
  console.log("Launching browser to inspect network requests...");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  page.on('request', request => {
    const url = request.url();
    if (url.includes('.json') || url.includes('/api/') || url.includes('github') || url.includes('.js')) {
      console.log(`[Request]: ${request.method()} ${url}`);
    }
  });

  page.on('response', async response => {
    const url = response.url();
    if (url.includes('.json') || url.includes('/api/')) {
      console.log(`[Response JSON/API]: ${url}`);
      try {
        const json = await response.json();
        console.log("Response JSON content preview:", JSON.stringify(json).substring(0, 500) + "...");
      } catch (e) {
        console.log("Could not parse response as JSON.");
      }
    }
  });

  console.log("Navigating to motionsites.ai...");
  await page.goto('https://motionsites.ai/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);

  await browser.close();
}

main().catch(console.error);
