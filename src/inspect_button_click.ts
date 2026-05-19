import { chromium } from 'playwright';

async function main() {
  console.log("Launching browser to inspect button onClick event handler...");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  await page.goto('https://motionsites.ai/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('div.bg-card', { timeout: 10000 });
  await page.waitForTimeout(2000);

  // Extract the onClick handler text
  const result = await page.evaluate(`
    (() => {
      // Find the first copy button
      const buttons = Array.from(document.querySelectorAll('button'));
      const copyBtn = buttons.find(b => b.textContent.includes('Copy'));
      if (!copyBtn) return "No Copy button found";

      const keys = Object.keys(copyBtn);
      const fiberKey = keys.find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactProps$'));
      if (!fiberKey) return "No fiber key found on button";

      const fiber = copyBtn[fiberKey];
      
      // Let's print out memoizedProps and any handlers
      const onClickStr = fiber.memoizedProps && fiber.memoizedProps.onClick 
        ? fiber.memoizedProps.onClick.toString() 
        : "No onClick on memoizedProps";
        
      // Also print out other props on button
      const propsSummary = fiber.memoizedProps ? Object.keys(fiber.memoizedProps) : [];

      return {
        fiberKey,
        propsSummary,
        onClickStr
      };
    })()
  `);

  console.log("Button onClick inspection results:");
  console.log(JSON.stringify(result, null, 2));

  await browser.close();
}

main().catch(console.error);
