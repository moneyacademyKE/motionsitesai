import { describe, it, expect } from 'bun:test';
import app from './worker.js';
import catalogData from '../public/catalog.json' assert { type: 'json' };

describe('Cloudflare Hono Edge Worker', () => {
  it('should return catalog JSON data directly from memory on GET /api/catalog', async () => {
    const res = await app.request('/api/catalog');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store, no-cache, must-revalidate, proxy-revalidate');
    
    const body = await res.json() as any;
    expect(body).toBeArray();
    expect(body.length).toBe(catalogData.length);
    expect(body[0].title).toBe(catalogData[0].title);
  });
});
