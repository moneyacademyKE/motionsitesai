import { Hono } from 'hono';
import catalogData from '../public/catalog.json' assert { type: 'json' };

const app = new Hono();

// Serve the compiled catalog statically from edge RAM
app.get('/api/catalog', (c) => {
  c.header('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  c.header('Pragma', 'no-cache');
  c.header('Expires', '0');
  return c.json(catalogData);
});

export default app;
