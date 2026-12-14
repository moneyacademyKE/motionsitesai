import { lstatSync, readdirSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { defineConfig, type Connect, type Plugin } from 'vite';
import solidPlugin from 'vite-plugin-solid';

// Let Vite serve the same generated JSON in development and in build previews.
const serveCatalog: Connect.NextHandleFunction = (req, res, next) => {
  if (req.url && /^\/api\/catalog(?=\?|$)/.test(req.url)) {
    req.url = req.url.replace(/^\/api\/catalog/, '/catalog.json');
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
};

const catalogRoute: Plugin = {
  name: 'catalog-route',
  configureServer(server) {
    server.middlewares.use(serveCatalog);
  },
  configurePreviewServer(server) {
    server.middlewares.use(serveCatalog);
  },
};

// Both roots are copied verbatim into dist. Never follow links into private files.
function checkStaticAssets(path: string): void {
  const entry = lstatSync(path, { throwIfNoEntry: false });
  if (!entry) return;
  if (entry.isSymbolicLink()) throw new Error(`Refusing to publish an asset symlink: ${path}`);
  if (/^\.(?:env|dev\.vars)(?:\.|$)/i.test(basename(path))) {
    throw new Error(`Refusing to publish a credential file: ${path}`);
  }
  if (entry.isDirectory()) {
    for (const name of readdirSync(path)) checkStaticAssets(resolve(path, name));
  }
}

const staticAssetGuard: Plugin = {
  name: 'static-asset-guard',
  configResolved(config) {
    if (config.publicDir) checkStaticAssets(config.publicDir);
    checkStaticAssets(resolve(config.root, 'assets'));
  },
};

export default defineConfig({
  plugins: [solidPlugin(), catalogRoute, staticAssetGuard],
  envDir: false,
  server: {
    port: 3000,
    fs: {
      deny: ['.env', '.env.*', '.dev.vars', '.dev.vars.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**'],
    },
  },
  build: {
    target: 'esnext',
    outDir: 'dist',
    emptyOutDir: true,
  },
});
