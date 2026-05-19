import { chromium } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';
import { MarkdownFormatter, AssetDownloader, ScraperDataExtractor } from './scraper.js';

// Setup directories
const promptsDir = path.join(process.cwd(), 'prompts');
const assetsDir = path.join(process.cwd(), 'assets');

if (!fs.existsSync(promptsDir)) fs.mkdirSync(promptsDir, { recursive: true });
if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir, { recursive: true });

async function main() {
  console.log("====================================================");
  console.log("       MOTIONSITES.AI FREE PROMPTS SCRAPER          ");
  console.log("====================================================");

  console.log("Launching Chromium browser in headless mode...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
  });
  const page = await context.newPage();

  // Map to cache intercepted prompts: prompt_id -> prompt_text
  const promptCache = new Map<string, string>();

  // Global response listener to intercept prompt text from the Supabase edge function
  page.on('response', async (response) => {
    const url = response.url();
    if (url.includes('get-prompt')) {
      try {
        const json = await response.json();
        const promptText = json.prompt_text || json.prompt;
        
        if (promptText) {
          const request = response.request();
          const postData = JSON.parse(request.postData() || '{}');
          // Extract prompt_id from the Supabase edge function invocation body (root or nested)
          const promptId = postData.prompt_id || postData.body?.prompt_id;
          
          if (promptId) {
            promptCache.set(promptId, promptText);
          }
        }
      } catch (err) {
        // Silently skip parsing errors for other request types
      }
    }
  });

  console.log("Navigating to https://motionsites.ai/ ...");
  await page.goto('https://motionsites.ai/', { waitUntil: 'domcontentloaded', timeout: 30000 });

  console.log("Waiting for prompt cards to render...");
  await page.waitForSelector('div.bg-card', { timeout: 15000 });
  
  // Extra brief delay to ensure dynamic components are fully loaded
  await page.waitForTimeout(3000);

  // Retrieve card count
  const cardsCount = await page.locator('div.bg-card').count();
  console.log(`Discovered ${cardsCount} total cards on the page.`);

  // We will loop through the DOM elements and extract React Fiber information first
  console.log("Analyzing card structures and extracting metadata...");
  
  const cardsMetadata = await page.evaluate(`
    (() => {
      const cardElements = Array.from(document.querySelectorAll('div.bg-card'));
      return cardElements.map((card, index) => {
        const keys = Object.keys(card);
        const fiberKey = keys.find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactProps$'));
        if (!fiberKey) return { index, error: "No React Fiber key found" };
        
        const fiber = card[fiberKey];
        
        // Search fiber tree up for the 'item' prop
        let item = null;
        let curr = fiber;
        for (let i = 0; i < 8 && curr; i++) {
          if (curr.memoizedProps && curr.memoizedProps.item) {
            item = curr.memoizedProps.item;
            break;
          }
          curr = curr.return;
        }
        
        if (!item) return { index, error: "No item prop found in fiber tree" };

        return {
          index,
          id: item.id,
          title: item.title || item.name,
          category: item.category || item.type || "Hero Section",
          image: item.image, // gif preview
          poster: item.poster, // static poster image
          free: !!item.free
        };
      });
    })()
  `) as any[];

  // Filter for valid free cards
  const freeCards = cardsMetadata.filter(c => c && !c.error && c.free);
  console.log(`Found ${freeCards.length} FREE cards to process.`);

  let successCount = 0;

  for (let i = 0; i < freeCards.length; i++) {
    const cardMeta = freeCards[i];
    const cardNumber = i + 1;
    const title = ScraperDataExtractor.cleanTitle(cardMeta.title);
    const mdFilename = ScraperDataExtractor.getMarkdownFilename(title);
    const absoluteMdPath = path.join(promptsDir, mdFilename);

    // Skip scraping if the prompt file already exists, unless --force is provided
    const force = process.argv.includes('--force') || process.argv.includes('-f');
    if (fs.existsSync(absoluteMdPath) && !force) {
      console.log(`  --> [SKIP] prompts/${mdFilename} already exists. Skipping.`);
      successCount++;
      continue;
    }
    
    console.log(`\n[${cardNumber}/${freeCards.length}] Processing: "${title}" (ID: ${cardMeta.id})`);

    try {
      // Find the specific card element in the DOM using Playwright
      const cardLocator = page.locator('div.bg-card').nth(cardMeta.index);
      await cardLocator.scrollIntoViewIfNeeded();

      // Find the Copy button on this card
      const copyBtn = cardLocator.locator('button:has-text("Copy")');
      if (await copyBtn.count() === 0) {
        console.warn(`  --> Warning: "Copy" button not found in DOM for card "${title}". Skipping.`);
        continue;
      }

      console.log(`  --> Triggering prompt copy action...`);
      await copyBtn.click();

      // Wait for prompt to arrive in our intercepted cache
      console.log(`  --> Waiting for prompt API response...`);
      let promptText = '';
      let attempts = 0;
      while (attempts < 20) {
        if (promptCache.has(cardMeta.id)) {
          promptText = promptCache.get(cardMeta.id) || '';
          break;
        }
        await page.waitForTimeout(400);
        attempts++;
      }

      if (!promptText) {
        console.error(`  --> Error: Failed to fetch prompt text for "${title}" within timeout. Skipping.`);
        continue;
      }

      console.log(`  --> Prompt fetched successfully! (length: ${promptText.length} chars)`);

      // Download images / previews
      let localPosterPath = '';
      let localGifPath = '';

      if (cardMeta.poster) {
        const posterUrl = cardMeta.poster.startsWith('http') 
          ? cardMeta.poster 
          : `https://motionsites.ai${cardMeta.poster}`;
        
        const posterFilename = AssetDownloader.getFilenameFromUrl(posterUrl, title, 'poster');
        localPosterPath = path.join('assets', posterFilename);
        const absolutePosterPath = path.join(assetsDir, posterFilename);

        console.log(`  --> Downloading poster: ${posterUrl}`);
        try {
          await AssetDownloader.download(posterUrl, absolutePosterPath);
          console.log(`  --> Poster saved: ${localPosterPath}`);
        } catch (err: any) {
          console.error(`  --> Error downloading poster: ${err.message}`);
        }
      }

      if (cardMeta.image) {
        const gifUrl = cardMeta.image.startsWith('http') 
          ? cardMeta.image 
          : `https://motionsites.ai${cardMeta.image}`;
        
        const gifFilename = AssetDownloader.getFilenameFromUrl(gifUrl, title, 'preview');
        localGifPath = path.join('assets', gifFilename);
        const absoluteGifPath = path.join(assetsDir, gifFilename);

        console.log(`  --> Downloading motion preview: ${gifUrl}`);
        try {
          await AssetDownloader.download(gifUrl, absoluteGifPath);
          console.log(`  --> Motion preview saved: ${localGifPath}`);
        } catch (err: any) {
          console.error(`  --> Error downloading preview: ${err.message}`);
        }
      }

      // Format and write Markdown file
      const mdContent = MarkdownFormatter.format({
        title,
        category: cardMeta.category,
        posterPath: localPosterPath ? `../${localPosterPath}` : '', // Relative back from prompts/
        gifPath: localGifPath ? `../${localGifPath}` : '',
        prompt: promptText
      });

      fs.writeFileSync(absoluteMdPath, mdContent, 'utf-8');
      console.log(`  --> Structured Markdown saved: prompts/${mdFilename}`);
      
      successCount++;
      
      // Small throttle delay between cards to be respectful to the server
      await page.waitForTimeout(1000);

    } catch (cardError: any) {
      console.error(`  --> Error processing card "${title}":`, cardError.message);
    }
  }

  console.log("\n====================================================");
  console.log(`Scraping run completed successfully!`);
  console.log(`Total free cards found: ${freeCards.length}`);
  console.log(`Successfully scraped:   ${successCount}`);
  console.log("====================================================");

  await browser.close();
}

main().catch(console.error);
