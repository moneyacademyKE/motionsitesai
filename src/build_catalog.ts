import * as fs from 'fs';
import * as path from 'path';

const promptsDir = path.join(process.cwd(), 'prompts');
const publicDir = path.join(process.cwd(), 'public');

if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

interface PromptItem {
  id: string;
  title: string;
  category: string;
  poster: string;
  preview: string;
  prompt: string;
}

function parseMarkdown(fileName: string, content: string): PromptItem | null {
  const id = fileName.replace('.md', '');
  
  // Extract Title
  const titleMatch = content.match(/^#\s+(.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : id;

  // Extract Category
  const categoryMatch = content.match(/\*\*Category:\*\*\s*(.+)$/m);
  const category = categoryMatch ? categoryMatch[1].trim() : 'Uncategorized';

  // Extract Poster path
  // Format: ![alt](../assets/filename) or ![alt](assets/filename)
  const posterRegex = /!\[.*?Poster.*?\]\((.*?)\)/i;
  const posterMatch = content.match(posterRegex);
  let poster = posterMatch ? posterMatch[1].trim() : '';

  // Extract Preview path
  const previewRegex = /!\[.*?Preview.*?\]\((.*?)\)/i;
  const previewMatch = content.match(previewRegex);
  let preview = previewMatch ? previewMatch[1].trim() : '';

  // Clean relative path (replace leading ../ or ./ with root path for our server)
  // e.g. ../assets/some_preview.gif -> /assets/some_preview.gif
  if (poster.startsWith('../')) poster = poster.substring(2);
  if (!poster.startsWith('/')) poster = '/' + poster;
  
  if (preview.startsWith('../')) preview = preview.substring(2);
  if (!preview.startsWith('/')) preview = '/' + preview;

  // Extract prompt block
  // Find code block after ## AI Generation Prompt
  const promptHeaderIndex = content.indexOf('## AI Generation Prompt');
  let prompt = '';
  if (promptHeaderIndex !== -1) {
    const codeBlockStart = content.indexOf('```', promptHeaderIndex);
    if (codeBlockStart !== -1) {
      // Find starting line of code block content
      const firstNewline = content.indexOf('\n', codeBlockStart);
      const codeBlockEnd = content.indexOf('```', firstNewline);
      if (codeBlockEnd !== -1 && firstNewline !== -1) {
        prompt = content.substring(firstNewline + 1, codeBlockEnd).trim();
      }
    }
  }

  // Fallback if prompt is empty: find any text code block
  if (!prompt) {
    const codeBlockMatch = content.match(/```text\n([\s\S]*?)\n```/);
    if (codeBlockMatch) {
      prompt = codeBlockMatch[1].trim();
    }
  }

  return {
    id,
    title,
    category,
    poster,
    preview,
    prompt
  };
}

async function main() {
  console.log("Reading prompts directory...");
  if (!fs.existsSync(promptsDir)) {
    console.error("Prompts directory does not exist!");
    process.exit(1);
  }

  const files = fs.readdirSync(promptsDir).filter(f => f.endsWith('.md'));
  console.log(`Found ${files.length} markdown files. Parsing...`);

  const items: PromptItem[] = [];

  for (const file of files) {
    const filePath = path.join(promptsDir, file);
    const content = fs.readFileSync(filePath, 'utf-8');
    const parsed = parseMarkdown(file, content);
    if (parsed) {
      items.push(parsed);
    }
  }

  const catalogPath = path.join(publicDir, 'catalog.json');
  fs.writeFileSync(catalogPath, JSON.stringify(items, null, 2), 'utf-8');
  console.log(`Successfully generated ${items.length} items catalog inside ${catalogPath}`);
}

main().catch(console.error);
