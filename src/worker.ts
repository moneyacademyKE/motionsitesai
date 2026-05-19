import { Hono } from 'hono';
import catalogData from '../public/catalog.json' assert { type: 'json' };

const app = new Hono();

// Serve the compiled catalog statically from edge RAM
app.get('/api/catalog', (c) => {
  return c.json(catalogData);
});

export default app;
