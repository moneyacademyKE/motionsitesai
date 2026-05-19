import * as fs from 'fs';
import * as path from 'path';

async function main() {
  const promptsDir = path.join(process.cwd(), 'prompts');
  const assetsDir = path.join(process.cwd(), 'assets');
  
  const files = fs.readdirSync(promptsDir).filter(f => f.endsWith('.md'));
  console.log(`Auditing ${files.length} markdown files...`);

  const emptyLinks: Array<{ file: string, type: string }> = [];
  const missingAssets: Array<{ file: string, assetPath: string }> = [];

  for (const file of files) {
    const filePath = path.join(promptsDir, file);
    const content = fs.readFileSync(filePath, 'utf-8');

    // Regex to match markdown images: ![alt](path)
    const imgRegex = /!\[([^\]]*)\]\(([^)]*)\)/g;
    let match;
    
    while ((match = imgRegex.exec(content)) !== null) {
      const altText = match[1];
      const linkPath = match[2].trim();

      if (!linkPath) {
        emptyLinks.push({ file, type: altText });
      } else {
        // Resolve path relative to prompts/
        const absoluteAssetPath = path.resolve(promptsDir, linkPath);
        if (!fs.existsSync(absoluteAssetPath)) {
          missingAssets.push({ file, assetPath: linkPath });
        }
      }
    }
  }

  console.log("\n================ AUDIT REPORT ================");
  console.log(`Empty Markdown Image Links: ${emptyLinks.length}`);
  if (emptyLinks.length > 0) {
    console.log(JSON.stringify(emptyLinks, null, 2));
  }

  console.log(`\nReferenced Assets Missing from Filesystem: ${missingAssets.length}`);
  if (missingAssets.length > 0) {
    console.log(JSON.stringify(missingAssets, null, 2));
  }
  console.log("==============================================");
}

main().catch(console.error);
