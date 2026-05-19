import { describe, it, expect, beforeEach, afterEach, mock } from 'bun:test';
import * as fs from 'fs';
import * as path from 'path';

// Mock axios module before importing scraper
mock.module('axios', () => {
  return {
    default: async (config: any) => {
      return { data: Buffer.from('mocked download data') };
    }
  };
});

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
  const tmpDestDir = path.join(process.cwd(), 'tmp_scraper_test_assets');

  beforeEach(() => {
    if (fs.existsSync(tmpDestDir)) {
      fs.rmSync(tmpDestDir, { recursive: true, force: true });
    }
  });

  afterEach(() => {
    if (fs.existsSync(tmpDestDir)) {
      fs.rmSync(tmpDestDir, { recursive: true, force: true });
    }
  });

  it('should determine local filenames and download assets cleanly', () => {
    const url = 'https://motionsites.ai/assets/hero-aetheris-voyage-poster-BOeMMDSw.png';
    const filename = AssetDownloader.getFilenameFromUrl(url, 'Aetheris Voyage', 'poster');
    expect(filename).toBe('aetheris_voyage_poster.png');

    const gifUrl = 'https://motionsites.ai/assets/hero-aetheris-voyage-preview-BGJn1z4t.gif';
    const gifFilename = AssetDownloader.getFilenameFromUrl(gifUrl, 'Aetheris Voyage', 'preview');
    expect(gifFilename).toBe('aetheris_voyage_preview.gif');

    // Test with webp url extension
    const webpUrl = 'https://motionsites.ai/assets/hero-poster.webp';
    const webpFilename = AssetDownloader.getFilenameFromUrl(webpUrl, 'Voyage', 'poster');
    expect(webpFilename).toBe('voyage_poster.webp');

    // Test with missing/strange url extension fallback to png
    const noExtUrl = 'https://motionsites.ai/assets/hero-poster-without-extension';
    const noExtFilename = AssetDownloader.getFilenameFromUrl(noExtUrl, 'Voyage', 'poster');
    expect(noExtFilename).toBe('voyage_poster.png');
  });

  it('should create directories, write downloaded data, and reuse existing files', async () => {
    const destSubPath = path.join(tmpDestDir, 'subfolder', 'test_poster.png');
    const url = 'https://motionsites.ai/assets/test_poster.png';

    // Verify dir does not exist
    expect(fs.existsSync(path.dirname(destSubPath))).toBe(false);

    // Run first download (creates directory, calls mock axios, writes file)
    await AssetDownloader.download(url, destSubPath);
    expect(fs.existsSync(destSubPath)).toBe(true);
    expect(fs.readFileSync(destSubPath, 'utf-8')).toBe('mocked download data');

    // Run second download on existing file (should reuse file and not write new data)
    fs.writeFileSync(destSubPath, 'manually written data');
    await AssetDownloader.download(url, destSubPath);
    expect(fs.readFileSync(destSubPath, 'utf-8')).toBe('manually written data');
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
