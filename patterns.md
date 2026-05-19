# Scraper Design Patterns

This document defines reusable software patterns for building resilient, high-fidelity browser automation and data extraction tools.

---

## Pattern 1: The Decomplected Scraper Architecture
Always segregate scraping logic into three distinct, single-responsibility modules:

```mermaid
graph TD
    A[Scraper Engine / Playwright] -->|Navigates & Triggers| B(React Fiber / DOM Parser)
    A -->|Intercepts Network| C(Network API Interceptor)
    B -->|Extracts metadata| D[ScraperDataExtractor]
    C -->|Extracts prompts| D
    D -->|Pristine Data| E[AssetDownloader]
    D -->|Pristine Data| F[MarkdownFormatter]
    E -->|Saves Media| G[(Local Filesystem)]
    F -->|Saves Docs| G
```

1.  **DOM / React Fiber Parser (`ScraperDataExtractor`):** Responsible solely for extracting pristine structured metadata (titles, categories, media URLs, ids) from the page state, avoiding class-selector fragility.
2.  **Asset Downloader (`AssetDownloader`):** Responsible solely for executing HTTP requests to download files (images/videos) and writing them cleanly to the filesystem under normalized names.
3.  **Document Formatter (`MarkdownFormatter`):** Responsible solely for formatting structured data into standard visual representations (like Markdown).

---

## Pattern 2: Headless-Safe Clipboard Simulation
When automated browser scripts require clipboard extraction, do not request system-level clipboard permissions. Instead, override the browser's clipboard API inside the browser context to capture copied values globally.

### Code Template
```typescript
// Inject during page loading
await page.evaluate(() => {
  window.__clipboardStore = new Map();
  
  navigator.clipboard.writeText = async (text) => {
    // Save locally to window for extraction
    window.__lastCopied = text;
    return Promise.resolve();
  };
});
```

---

## Pattern 3: TDD Browser Verification Contracts
When testing scrapers, isolate the formatting, sanitization, and filesystem elements from the active browser connection. This allows 90% of the codebase to be tested without running browser instances, keeping test execution ultra-fast and stable.

### Code Template
```typescript
describe('Data Sanitizer', () => {
  it('should format title safely', () => {
    const title = "  Sample Title!  ";
    expect(sanitize(title)).toBe("sample_title");
  });
});
```
Only use integration tests for active Playwright navigation.

---

## Pattern 4: Static CDN Offloading & Edge RAM Bundling
When deploying database-backed applications on serverless edge runtimes, avoid read operations from KV or virtual filesystems if the dataset changes infrequently. Instead, compile the database directly into the edge worker bundle via ESM imports.

### Directory Configuration
```
motionsitesai/
├── dist/                # Static assets offloaded to edge CDN (SolidJS build + media files)
├── public/
│   └── catalog.json     # Compiled catalog database
└── src/
    ├── server.ts        # Runtime dev entry (Bun filesystem static serving)
    └── worker.ts        # Production Worker (bundles catalog.json in-memory)
```

This ensures zero filesystem/KV storage read costs at edge nodes and delivers instantaneous sub-millisecond JSON query response times.

---

## Pattern 5: Incremental Pipeline Automation
Ensure that scraping and static compilation cycles are idempotent. Provide command pipelines that checks for existing local results and skips redundant downloads, exposing a `--force` flag for complete rebuilds.

### Pipeline Script Example
```json
{
  "scripts": {
    "scrape": "tsx src/index.ts",
    "build": "bun run build:catalog && vite build && cp -R assets dist/",
    "deploy": "wrangler deploy",
    "update": "bun run scrape && bun run build && bun run deploy"
  }
}
```

This reduces bandwidth usage, minimizes rate-limiting risks, and speeds up the release frequency for new content.

---

## Pattern 6: Absolute Edge Cache Invalidation
When deploying statically compiled databases that change synchronously with scraper runs, prevent browser caching at all layers. Use a combination of client-side cache busting (timestamp parameters) and server-side cache-control headers.

### Client-Side Implementation (SolidJS / React)
```typescript
const fetchFreshCatalog = async () => {
  const timestamp = Date.now();
  const res = await fetch(`/api/catalog?t=${timestamp}`);
  return res.json();
};
```

### Server-Side Implementation (Hono / Edge Worker)
```typescript
app.get('/api/catalog', (c) => {
  c.header('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  c.header('Pragma', 'no-cache');
  c.header('Expires', '0');
  return c.json(catalogData);
});
```
This forces all Intermediate CDNs, Edge Workers, and browser disk caches to revalidate or download fresh payloads on every application refresh.

---

## Pattern 7: Programmatic Server Lifecycle in E2E Testing
When running E2E integration tests against custom HTTP web servers, avoid requiring the developer to pre-launch the server in a separate terminal. Spawn the server programmatically inside a `beforeAll` test hook and clean it up in `afterAll`.

### Implementation Example (Bun + Playwright)
```typescript
import { beforeAll, afterAll } from 'bun:test';

let serverProcess: any;

beforeAll(async () => {
  // Spawn local server in background
  serverProcess = Bun.spawn(['bun', 'run', 'src/server.ts']);

  // Poll until ready
  let healthy = false;
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch('http://localhost:3000/api/catalog');
      if (res.status === 200) {
        healthy = true;
        break;
      }
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  if (!healthy) throw new Error('Server startup timeout.');
});

afterAll(async () => {
  // Gracefully terminate server
  if (serverProcess) serverProcess.kill();
});
```
This ensures tests are self-contained, reproducible, and ready for CI/CD environments out of the box.

---

## Pattern 8: The Unified Asset Boundary (Wrangler v4 Workers Static Assets)
**Problem**: Traditional edge/serverless frameworks separate static file hosting (e.g. Pages or Workers Sites) from dynamic edge compute (Workers functions). This separation complects deployment targets, introduces configuration drift, and slows down builds with complex asset synchronization rules.

**Solution**:
1. **Unified Configuration**: Adopt a single `wrangler.toml` or `wrangler.json` setup mapping both compute (`main` entry point) and assets (`assets = { directory = "dist" }`) into one unified deployment.
2. **Deterministic Route Mapping**: Let Wrangler automatically resolve static file routing (serving them directly from Cloudflare's edge CDN) and only route unhandled API or SSR endpoints to the Worker's `fetch` handler.
3. **Decoupled Asset Uploads**: Eliminate legacy wrapper commands (`--legacy-assets`). Upgrading to Wrangler v4 makes the build pipeline idempotent, only uploading changed file hashes directly.

**Benefits**:
- **Performance**: Static pages and assets are distributed natively across Cloudflare's edge CDN, while dynamic routes benefit from smart compute placement near databases (D1).
- **Simplicity**: Eliminates middle-tier wrapper routing configurations and routing tables; compute and static content are handled inside a single unit.
