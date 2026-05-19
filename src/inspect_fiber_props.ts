import { chromium } from 'playwright';

async function main() {
  console.log("Launching browser to inspect React Fiber props (raw string execution)...");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  await page.goto('https://motionsites.ai/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('div.bg-card', { timeout: 10000 });
  await page.waitForTimeout(2000);

  // Evaluate raw string to avoid bundler transpilation of browser code
  const result = await page.evaluate(`
    (() => {
      const card = document.querySelector('div.bg-card');
      if (!card) return "No card found";

      const keys = Object.keys(card);
      const fiberKey = keys.find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactProps$'));
      if (!fiberKey) return "No fiber key found on element";

      const cardFiber = card[fiberKey];
      
      const dumpProps = (fiber) => {
        if (!fiber) return null;
        const info = {};
        if (fiber.memoizedProps) {
          info.self = Object.keys(fiber.memoizedProps).map(k => {
            const val = fiber.memoizedProps[k];
            let valStr = typeof val;
            if (val && typeof val === 'object') {
              valStr = 'Object { ' + Object.keys(val).join(', ') + ' }';
            }
            return { key: k, type: typeof val, summary: valStr };
          });
        }
        if (fiber.return && fiber.return.memoizedProps) {
          info.parent = Object.keys(fiber.return.memoizedProps).map(k => {
            const val = fiber.return.memoizedProps[k];
            let valStr = typeof val;
            if (val && typeof val === 'object') {
              valStr = 'Object { ' + Object.keys(val).join(', ') + ' }';
            }
            return { key: k, type: typeof val, summary: valStr };
          });
        }
        return info;
      };

      const propsInfo = dumpProps(cardFiber);
      
      let foundDataProp = null;
      let curr = cardFiber;
      for (let i = 0; i < 8 && curr; i++) {
        if (curr.memoizedProps) {
          for (const k of Object.keys(curr.memoizedProps)) {
            const val = curr.memoizedProps[k];
            if (val && typeof val === 'object') {
              const objKeys = Object.keys(val);
              if (objKeys.includes('title') || objKeys.includes('prompt') || objKeys.includes('name')) {
                foundDataProp = {
                  propName: k,
                  keys: objKeys,
                  value: {
                    title: val.title || val.name,
                    category: val.category || val.type,
                    prompt: val.prompt ? val.prompt.substring(0, 100) + '...' : null,
                    hasPrompt: !!val.prompt,
                    poster: val.poster || val.image || val.bgImage || val.imageUrl || val.previewUrl,
                    gif: val.gif || val.animatedPoster || val.videoUrl
                  }
                };
                break;
              }
            }
          }
        }
        if (foundDataProp) break;
        curr = curr.return;
      }

      return {
        fiberKey,
        propsInfo,
        foundDataProp
      };
    })()
  `);

  console.log("React Fiber Props Analysis (Literal String):");
  console.log(JSON.stringify(result, null, 2));

  await browser.close();
}

main().catch(console.error);
