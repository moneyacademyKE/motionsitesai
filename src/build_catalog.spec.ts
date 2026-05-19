import { describe, it, expect, afterEach, beforeEach } from 'bun:test';
import * as fs from 'fs';
import * as path from 'path';
import { parseMarkdown, buildCatalog, runMain } from './build_catalog.js';

describe('Catalog Builder Parser', () => {
  it('should parse perfect markdown file structure', () => {
    const markdown = `# Visual Hero
**Category:** Hero
![Visual Hero Poster](../assets/visual_hero_poster.webp)
![Visual Hero Preview](../assets/visual_hero_preview.gif)

## AI Generation Prompt
\`\`\`text
Create a premium hero section
\`\`\`
`;
    const parsed = parseMarkdown('visual_hero.md', markdown);
    expect(parsed).not.toBeNull();
    expect(parsed!.id).toBe('visual_hero');
    expect(parsed!.title).toBe('Visual Hero');
    expect(parsed!.category).toBe('Hero');
    expect(parsed!.poster).toBe('/assets/visual_hero_poster.webp');
    expect(parsed!.preview).toBe('/assets/visual_hero_preview.gif');
    expect(parsed!.prompt).toBe('Create a premium hero section');
  });

  it('should fall back if headers or category are missing', () => {
    const markdown = `Some text here
![Poster](assets/poster.png)
![Preview](assets/preview.gif)

\`\`\`text
Fallback prompt block
\`\`\`
`;
    const parsed = parseMarkdown('fallback_card.md', markdown);
    expect(parsed).not.toBeNull();
    expect(parsed!.title).toBe('fallback_card');
    expect(parsed!.category).toBe('Uncategorized');
    expect(parsed!.poster).toBe('/assets/poster.png');
    expect(parsed!.preview).toBe('/assets/preview.gif');
    expect(parsed!.prompt).toBe('Fallback prompt block');
  });

  it('should handle empty or missing prompt blocks', () => {
    const markdown = `# Empty Prompt
**Category:** General
`;
    const parsed = parseMarkdown('empty.md', markdown);
    expect(parsed).not.toBeNull();
    expect(parsed!.prompt).toBe('');
  });
});

describe('Catalog Builder Execution', () => {
  const tmpPromptsDir = path.join(process.cwd(), 'tmp_test_prompts');
  const tmpPublicDir = path.join(process.cwd(), 'tmp_test_public');

  beforeEach(() => {
    if (fs.existsSync(tmpPromptsDir)) fs.rmSync(tmpPromptsDir, { recursive: true, force: true });
    if (fs.existsSync(tmpPublicDir)) fs.rmSync(tmpPublicDir, { recursive: true, force: true });
  });

  afterEach(() => {
    if (fs.existsSync(tmpPromptsDir)) fs.rmSync(tmpPromptsDir, { recursive: true, force: true });
    if (fs.existsSync(tmpPublicDir)) fs.rmSync(tmpPublicDir, { recursive: true, force: true });
  });

  it('should compile files from prompts directory and save catalog.json', async () => {
    fs.mkdirSync(tmpPromptsDir, { recursive: true });
    fs.mkdirSync(tmpPublicDir, { recursive: true });

    const mdContent = `# Card Title
**Category:** Layout
![Poster](../assets/c1_poster.png)
![Preview](../assets/c1_preview.gif)
## AI Generation Prompt
\`\`\`text
Prompt text
\`\`\`
`;
    fs.writeFileSync(path.join(tmpPromptsDir, 'card_one.md'), mdContent);

    const items = await buildCatalog(tmpPromptsDir, tmpPublicDir);
    expect(items.length).toBe(1);
    expect(items[0].id).toBe('card_one');
    expect(items[0].title).toBe('Card Title');

    const catalogFile = path.join(tmpPublicDir, 'catalog.json');
    expect(fs.existsSync(catalogFile)).toBe(true);
    const savedData = JSON.parse(fs.readFileSync(catalogFile, 'utf-8'));
    expect(savedData.length).toBe(1);
    expect(savedData[0].title).toBe('Card Title');
  });

  it('should throw error if prompts directory does not exist', async () => {
    expect(buildCatalog('/nonexistent/prompts/dir', tmpPublicDir)).rejects.toThrow();
  });

  it('should execute runMain successfully', async () => {
    // Just verify runMain executes against the workspace successfully
    await runMain();
  });

  it('should handle failure in runMain', async () => {
    const originalExit = process.exit;
    const originalCwd = process.cwd;
    
    let exitCode: number | undefined;
    process.exit = ((code?: number) => {
      exitCode = code;
    }) as any;
    
    process.cwd = () => '/nonexistent-directory-for-run-main';
    
    await runMain();
    
    process.exit = originalExit;
    process.cwd = originalCwd;
    
    expect(exitCode).toBe(1);
  });
});
