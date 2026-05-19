import { Hono } from 'hono';
import { serveStatic } from 'hono/bun';
import { readFile } from 'fs/promises';
import { join } from 'path';

export const app = new Hono();

// API catalog endpoint
app.get('/api/catalog', async (c) => {
  try {
    const catalogPath = join(process.cwd(), 'public', 'catalog.json');
    const data = await readFile(catalogPath, 'utf-8');
    c.header('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    c.header('Pragma', 'no-cache');
    c.header('Expires', '0');
    return c.json(JSON.parse(data));
  } catch (err) {
    console.error("Error reading catalog file:", err);
    return c.json({ error: 'Catalog database not found' }, 404);
  }
});

// Serve assets statically from the ./assets/ folder
app.use('/assets/*', serveStatic({ root: '.' }));

// Serve catalog.json statically from the ./public/ folder
app.use('/catalog.json', serveStatic({ path: './public/catalog.json' }));

// Serve compiled SolidJS frontend files from the ./dist/ folder
app.use('/*', serveStatic({ root: './dist' }));

// Fallback to serving index.html for client-side routing
app.get('*', async (c) => {
  try {
    const indexPath = join(process.cwd(), 'dist', 'index.html');
    const html = await readFile(indexPath, 'utf-8');
    return c.html(html);
  } catch (err) {
    return c.text('SolidJS compilation not found. Run "bun run build" first.', 404);
  }
});

console.log("Hono Server starting on http://localhost:3000 ...");

export default {
  port: 3000,
  fetch: app.fetch,
};
