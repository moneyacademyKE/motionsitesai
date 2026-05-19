import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';

export interface CardData {
  title: string;
  category: string;
  posterPath: string;
  gifPath: string;
  prompt: string;
}

export class MarkdownFormatter {
  static format(data: CardData): string {
    return `# ${data.title}

**Category:** ${data.category}

## Design Previews

### Static Poster
![${data.title} Poster](${data.posterPath})

### Animated Motion Preview
![${data.title} Preview](${data.gifPath})

---

## AI Generation Prompt

\`\`\`text
${data.prompt}
\`\`\`
`;
  }
}

export class AssetDownloader {
  static getFilenameFromUrl(url: string, title: string, type: 'poster' | 'preview'): string {
    const cleanTitle = title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    
    // Determine extension
    let ext = 'png';
    if (type === 'preview') {
      ext = 'gif';
    } else {
      const parsedUrl = new URL(url);
      const pathname = parsedUrl.pathname;
      const parsedExt = path.extname(pathname).substring(1);
      if (parsedExt && ['png', 'jpg', 'jpeg', 'webp'].includes(parsedExt)) {
        ext = parsedExt;
      }
    }
    
    return `${cleanTitle}_${type}.${ext}`;
  }

  static async download(url: string, destPath: string): Promise<void> {
    const dir = path.dirname(destPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (fs.existsSync(destPath) && fs.statSync(destPath).size > 0) {
      // Reuse local file
      return;
    }

    const response = await axios({
      method: 'GET',
      url: url,
      responseType: 'arraybuffer',
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
      }
    });

    fs.writeFileSync(destPath, Buffer.from(response.data));
  }
}

export class ScraperDataExtractor {
  static cleanTitle(title: string): string {
    return title.replace(/\s+/g, ' ').trim();
  }

  static getMarkdownFilename(title: string): string {
    const clean = title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return `${clean}.md`;
  }
}
