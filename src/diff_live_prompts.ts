import * as fs from 'fs';
import * as path from 'path';
import { parseMarkdown } from './build_catalog.js';

async function diffLivePrompts() {
  console.log("Fetching live catalog from Cloudflare...");
  const timestamp = Date.now();
  const liveUrl = `https://motionsitesai-prompts.moneyacad.workers.dev/api/catalog?t=${timestamp}`;
  
  let liveItems: any[] = [];
  try {
    const res = await fetch(liveUrl);
    if (res.status !== 200) {
      throw new Error(`Failed to fetch live catalog: HTTP ${res.status}`);
    }
    liveItems = await res.json() as any[];
    console.log(`Successfully fetched ${liveItems.length} items from live catalog.`);
  } catch (err: any) {
    console.error("Error fetching live catalog:", err.message);
    process.exit(1);
  }

  const promptsDir = path.join(process.cwd(), 'prompts');
  if (!fs.existsSync(promptsDir)) {
    console.error(`Prompts directory not found at ${promptsDir}`);
    process.exit(1);
  }

  const files = fs.readdirSync(promptsDir).filter(f => f.endsWith('.md'));
  console.log(`Found ${files.length} local markdown files in ${promptsDir}.`);

  const liveMap = new Map<string, any>();
  for (const item of liveItems) {
    liveMap.set(item.id, item);
  }

  let mismatches = 0;
  let truncatedCount = 0;

  for (const file of files) {
    const filePath = path.join(promptsDir, file);
    const content = fs.readFileSync(filePath, 'utf-8');
    const localItem = parseMarkdown(file, content);
    
    if (!localItem) {
      console.log(`[!] Failed to parse local file: ${file}`);
      continue;
    }

    const liveItem = liveMap.get(localItem.id);
    if (!liveItem) {
      console.log(`[-] Missing on live site: ${localItem.title} (${localItem.id})`);
      mismatches++;
      continue;
    }

    // Clean prompts for accurate comparison (trim whitespace/newlines)
    const localPrompt = localItem.prompt.trim();
    const livePrompt = liveItem.prompt.trim();

    if (localPrompt !== livePrompt) {
      console.log(`\n[Mismatch] Title: "${localItem.title}" (ID: ${localItem.id})`);
      console.log(`  Local Length: ${localPrompt.length} chars`);
      console.log(`  Live Length:  ${livePrompt.length} chars`);
      
      if (livePrompt.endsWith('...') && !localPrompt.endsWith('...')) {
        console.log(`  [TRUNCATED] Live prompt ends with '...' but local does not.`);
        truncatedCount++;
      } else {
        console.log(`  Diff:`);
        console.log(`    Local: "${localPrompt.substring(0, 100)}..."`);
        console.log(`    Live:  "${livePrompt.substring(0, 100)}..."`);
      }
      mismatches++;
    }
  }

  console.log(`\n=== Verification Results ===`);
  console.log(`Total local files verified: ${files.length}`);
  console.log(`Total mismatched items:    ${mismatches}`);
  console.log(`Total truncated items:     ${truncatedCount}`);

  if (mismatches > 0) {
    console.log(`\n[!] Verification failed. Live site has stale or truncated prompt contents.`);
    process.exit(1);
  } else {
    console.log(`\n[✓] Verification successful! 100% of live catalog prompts match local markdowns exactly.`);
    process.exit(0);
  }
}

diffLivePrompts().catch(err => {
  console.error(err);
  process.exit(1);
});
