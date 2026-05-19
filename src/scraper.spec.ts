import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

// Import our soon-to-be-implemented modules
import { MarkdownFormatter, AssetDownloader, ScraperDataExtractor } from './scraper.js';

describe('MarkdownFormatter', () => {
  it('should format card data into a beautiful, structured markdown file', () => {
    const data = {
      title: 'Aetheris Voyage',
      category: 'Hero Section',
      posterPath: 'assets/hero-aetheris-voyage-poster.png',
      gifPath: 'assets/hero-aetheris-voyage-preview.gif',
      prompt: 'A premium, animated dark-mode landing page designed with liquid glassmorphism...'
    };

    const markdown = MarkdownFormatter.format(data);

    expect(markdown).toContain('# Aetheris Voyage');
    expect(markdown).toContain('**Category:** Hero Section');
    expect(markdown).toContain('![Aetheris Voyage Poster](assets/hero-aetheris-voyage-poster.png)');
    expect(markdown).toContain('![Aetheris Voyage Preview](assets/hero-aetheris-voyage-preview.gif)');
    expect(markdown).toContain('## AI Generation Prompt');
    expect(markdown).toContain('A premium, animated dark-mode landing page');
  });
});

describe('AssetDownloader', () => {
  const mockDestDir = path.join(process.cwd(), 'test-assets');

  beforeEach(() => {
    if (fs.existsSync(mockDestDir)) {
      fs.rmSync(mockDestDir, { recursive: true, force: true });
    }
  });

  it('should determine local filenames and download assets cleanly', async () => {
    // Mocking fs and axios calls would go here, or we test a utility method
    const url = 'https://motionsites.ai/assets/hero-aetheris-voyage-poster-BOeMMDSw.png';
    const filename = AssetDownloader.getFilenameFromUrl(url, 'Aetheris Voyage', 'poster');
    
    expect(filename).toBe('aetheris_voyage_poster.png');

    const gifUrl = 'https://motionsites.ai/assets/hero-aetheris-voyage-preview-BGJn1z4t.gif';
    const gifFilename = AssetDownloader.getFilenameFromUrl(gifUrl, 'Aetheris Voyage', 'preview');
    
    expect(gifFilename).toBe('aetheris_voyage_preview.gif');
  });
});

describe('ScraperDataExtractor', () => {
  it('should clean and normalize card titles', () => {
    const rawTitle = '  VaultShield  \n';
    const clean = ScraperDataExtractor.cleanTitle(rawTitle);
    expect(clean).toBe('VaultShield');
  });

  it('should generate safe filenames for markdown documents', () => {
    const title = 'Cybersecurity Hero v2';
    const filename = ScraperDataExtractor.getMarkdownFilename(title);
    expect(filename).toBe('cybersecurity_hero_v2.md');
  });
});
