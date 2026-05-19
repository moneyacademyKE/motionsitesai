import { describe, it, expect } from 'bun:test';
import * as fs from 'fs';
import * as path from 'path';
import { app } from './server.js';

describe('Hono Dev Server', () => {
  it('should return catalog JSON data on GET /api/catalog', async () => {
    // Ensure catalog.json exists
    const publicDir = path.join(process.cwd(), 'public');
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true });
    }
    const catalogPath = path.join(publicDir, 'catalog.json');
    const originalContent = fs.existsSync(catalogPath) ? fs.readFileSync(catalogPath, 'utf-8') : null;
    
    fs.writeFileSync(catalogPath, JSON.stringify([{ id: 'test', title: 'Test Card' }]));

    const res = await app.request('/api/catalog');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store, no-cache, must-revalidate, proxy-revalidate');
    
    const body = await res.json() as any;
    expect(body).toBeArray();
    expect(body[0].title).toBe('Test Card');

    // Restore original content
    if (originalContent) {
      fs.writeFileSync(catalogPath, originalContent);
    } else {
      fs.unlinkSync(catalogPath);
    }
  });

  it('should return 404 error if catalog.json is missing', async () => {
    const publicDir = path.join(process.cwd(), 'public');
    const catalogPath = path.join(publicDir, 'catalog.json');
    const originalContent = fs.existsSync(catalogPath) ? fs.readFileSync(catalogPath, 'utf-8') : null;

    if (fs.existsSync(catalogPath)) {
      fs.unlinkSync(catalogPath);
    }

    const res = await app.request('/api/catalog');
    expect(res.status).toBe(404);
    const body = await res.json() as any;
    expect(body.error).toBe('Catalog database not found');

    // Restore original content
    if (originalContent) {
      fs.writeFileSync(catalogPath, originalContent);
    }
  });

  it('should fallback to dist/index.html for SPA routing', async () => {
    const distDir = path.join(process.cwd(), 'dist');
    if (!fs.existsSync(distDir)) {
      fs.mkdirSync(distDir, { recursive: true });
    }
    const indexPath = path.join(distDir, 'index.html');
    const originalHtml = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf-8') : null;

    fs.writeFileSync(indexPath, '<html>My SPA</html>');

    const res = await app.request('/some-spa-route');
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain('My SPA');

    // Restore original content
    if (originalHtml) {
      fs.writeFileSync(indexPath, originalHtml);
    } else {
      fs.unlinkSync(indexPath);
      fs.rmdirSync(distDir);
    }
  });

  it('should return 404 text if index.html is missing on fallback', async () => {
    const distDir = path.join(process.cwd(), 'dist');
    const indexPath = path.join(distDir, 'index.html');
    const originalHtml = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf-8') : null;

    if (fs.existsSync(indexPath)) {
      fs.unlinkSync(indexPath);
    }

    const res = await app.request('/another-missing-route');
    expect(res.status).toBe(404);
    const text = await res.text();
    expect(text).toContain('SolidJS compilation not found');

    // Restore original content
    if (originalHtml) {
      fs.writeFileSync(indexPath, originalHtml);
    }
  });
});
