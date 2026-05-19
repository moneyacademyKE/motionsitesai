import { chromium } from 'playwright';
import * as path from 'path';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  const fileUrl = `file://${path.join(process.cwd(), 'motionsites_dom.html')}`;
  await page.goto(fileUrl);
  
  // Find element containing "Aetheris Voyage"
  const element = await page.locator('*:has-text("Aetheris Voyage")').first();
  if (await element.count() > 0) {
    console.log("Found Aetheris Voyage!");
    
    // Find its closest card container (typically a div with classes)
    // Let's print the card's outer HTML or parent elements
    const cardHtml = await page.evaluate(() => {
      // Find the h3 containing Aetheris Voyage
      const h3 = Array.from(document.querySelectorAll('h3')).find(el => el.textContent?.includes('Aetheris Voyage'));
      if (!h3) return "H3 not found";
      
      // Let's go up the parent tree until we find the container
      let parent: HTMLElement | null = h3;
      let depth = 0;
      const pathInfo: string[] = [];
      while (parent && depth < 5) {
        pathInfo.push(`${parent.tagName}.${parent.className.split(' ').join('.')}`);
        if (parent.className.includes('border') || parent.className.includes('rounded') || parent.className.includes('bg-')) {
          return {
            path: pathInfo.reverse().join(' -> '),
            outerHTML: parent.outerHTML
          };
        }
        parent = parent.parentElement;
        depth++;
      }
      return {
        path: pathInfo.reverse().join(' -> '),
        outerHTML: h3.parentElement?.outerHTML
      };
    });
    
    console.log("Card Info:", JSON.stringify(cardHtml, null, 2));
  } else {
    console.log("Aetheris Voyage not found in the HTML.");
  }
  
  await browser.close();
}

main().catch(console.error);
