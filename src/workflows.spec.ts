import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, resolveConfig, type ViteDevServer } from 'vite';
import { scripts } from '../package.json';

describe('repository workflows', () => {
  it('rebuilds from local inputs without scraping or deploying', () => {
    const overrides = /(?:^|\s)(?:CLOUDFLARE_(?:API_(?:KEY|TOKEN)|EMAIL)|CF_(?:API_(?:KEY|TOKEN)|EMAIL))=/;
    expect(Object.values(scripts).some(command => overrides.test(command))).toBe(false);
    expect(scripts.deploy).toBe('bun run build && wrangler deploy');
    expect(scripts.update).toBe('bun run build');
    expect('scrape' in scripts).toBe(false);
  });
});

describe('Vite static asset guard', () => {
  const configFile = fileURLToPath(new URL('../vite.config.ts', import.meta.url));

  it('does not load the root dotenv into the client environment', async () => {
    const root = mkdtempSync(join(tmpdir(), 'motionsites-dotenv-'));
    try {
      writeFileSync(join(root, '.env'), 'VITE_MOTIONSITES_DOTENV_PROBE=fixture-only\n');
      const config = await resolveConfig({ root, configFile }, 'build');
      expect(config.env.VITE_MOTIONSITES_DOTENV_PROBE).toBeUndefined();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it.each([
    ['public', '.env.production'],
    ['assets', '.dev.vars.local'],
    ['public', 'renamed-secret.txt'],
    ['assets', 'renamed-secret.txt'],
  ])('rejects %s/nested/%s', async (directory, file) => {
    const root = mkdtempSync(join(tmpdir(), 'motionsites-assets-'));
    try {
      const dotenv = join(root, '.env');
      writeFileSync(dotenv, 'CLOUDFLARE_API_TOKEN=not-a-real-token\n');
      const nested = join(root, directory, 'nested');
      mkdirSync(nested, { recursive: true });
      const fixture = join(nested, file);
      if (file.endsWith('.txt')) symlinkSync(dotenv, fixture);
      else writeFileSync(fixture, 'CLOUDFLARE_API_TOKEN=not-a-real-token\n');
      await expect(resolveConfig({ root, configFile }, 'build')).rejects.toThrow(/(?:credential file|symlink)/i);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('Vite catalog route', () => {
  let server: ViteDevServer | undefined;
  let origin: string;

  beforeAll(async () => {
    server = await createServer({
      server: { host: '127.0.0.1', port: 0, strictPort: true, ws: false },
    });
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === 'string') throw new Error('Vite did not bind to a TCP port');
    origin = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await server?.close();
  });

  it('serves the generated catalog on both URLs without a backend process', async () => {
    const request = (path: string) => fetch(`${origin}${path}`, { signal: AbortSignal.timeout(2000) });
    const staticCatalog = await request('/catalog.json');
    expect(staticCatalog.headers.get('content-type')).toContain('application/json');
    const expected = await staticCatalog.json() as unknown[];
    expect(expected.length).toBeGreaterThan(0);

    const apiCatalog = await request('/api/catalog?t=1');
    expect(apiCatalog.status).toBe(200);
    expect(apiCatalog.headers.get('cache-control')).toBe('no-store');
    expect(apiCatalog.headers.get('content-type')).toContain('application/json');
    expect(await apiCatalog.json()).toEqual(expected);
  });
});
