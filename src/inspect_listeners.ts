import { chromium } from 'playwright';

async function main() {
  console.log("Launching browser to inspect React props...");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  await page.goto('https://motionsites.ai/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('div.bg-card', { timeout: 10000 });
  await page.waitForTimeout(2000);

  // Inspect first card and its copy button
  const result = await page.evaluate(() => {
    const card = document.querySelector('div.bg-card');
    if (!card) return "No card found";

    const btn = card.querySelector('button');
    if (!btn) return "No button found";

    // Standard JavaScript function with zero transpiler side-effects
    const keys = Object.keys(card);
    const reactPropsKey = keys.find(k => k.startsWith('__reactProps$') || k.startsWith('__reactFiber$'));
    
    let btnPropsKeys: string[] = [];
    let btnClickStr = 'none';
    
    if (reactPropsKey) {
      const cardProps = (card as any)[reactPropsKey];
      const btnProps = (btn as any)[reactPropsKey];
      if (btnProps) {
        btnPropsKeys = Object.keys(btnProps);
        if (btnProps.onClick) {
          btnClickStr = btnProps.onClick.toString();
        }
      }
    }

    const hiddenInputs = Array.from(document.querySelectorAll('input, textarea')).map((el: any) => ({
      tagName: el.tagName,
      className: el.className,
      value: el.value,
      type: el.type
    }));

    return {
      reactPropsKey,
      btnPropsKeys,
      btnClickStr,
      hiddenInputs
    };
  });

  console.log("React Props Inspection Result:");
  console.log(JSON.stringify(result, null, 2));

  await browser.close();
}

main().catch(console.error);
