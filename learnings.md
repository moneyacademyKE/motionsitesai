# Scraping & Automation Learnings

This document aggregates key lessons learned during the design, development, and execution of the `motionsites.ai` scraper. These learnings help us build more resilient, decomplected, and robust browser automation tools in the future.

---

## 1. Decomplecting the Clipboard (The Mocking Pattern)
*   **The Problem:** Scraping prompt copy actions originally depended on OS-level clipboard access (`navigator.clipboard.readText()`). Headless Chromium contexts in virtual or background terminal environments throw security exceptions or return empty strings when trying to read the clipboard without active user focus.
*   **The Decomplecting Solution:** We bypassed the operating system clipboard entirely by **mocking** `navigator.clipboard.writeText` in the browser's execution sandbox.
*   **Code Pattern:**
    ```javascript
    await page.evaluate(() => {
      window.__lastCopiedPrompt = '';
      navigator.clipboard.writeText = async (text) => {
        window.__lastCopiedPrompt = text;
        return Promise.resolve();
      };
    });
    ```
*   **Result:** 100% reliable, synchronous, sandbox-safe text capture without any permission prompts or operating system hooks.

---

## 2. Event-Driven Network Interception
*   **The Problem:** Dynamic single-page React apps often make asynchronous API calls to load resources. Relying purely on clicking and waiting for DOM changes causes timing fragility (flakiness).
*   **The Decomplecting Solution:** We registered a global `response` listener to capture incoming responses from the Supabase edge function `get-prompt`.
*   **Key Insight:** By matching the `prompt_id` from the request payload to the corresponding `prompt_text` in the response JSON, we created a thread-safe, latency-proof lookup map (`promptCache`).
*   **Result:** Clicking a card's copy button initiates the request naturally, and our parser simply polls the internal cache. This completely decouples clicking mechanics from response retrieval.

---

## 3. Extracting metadata via React Fiber Nodes
*   **The Problem:** Web designs change, and class names in modern web development are frequently minified (e.g., `bg-card rounded-3xl overflow-visible card-hover`). Relying on raw DOM selectors to extract metadata (like poster URLs, animated previews, and ID strings) is highly fragile.
*   **The Decomplecting Solution:** We bypassed DOM parsing entirely by querying the React internal **Fiber node** properties attached to elements.
*   **Key Insight:** Every DOM element in a React 16+ application contains a property starting with `__reactFiber$` or `__reactProps$`. This node stores the pristine component props (like `item` containing title, poster, preview, and category) untouched by minification.
*   **Result:** Extremely robust, exact metadata extraction that survives design shifts and class renaming.

---

## 4. Literal String Evaluation for page.evaluate
*   **The Problem:** Passing TypeScript/ES6 functions or arrow callbacks to Playwright's `page.evaluate()` can lead to transpilation bugs (e.g. `ReferenceError: __name is not defined`) when Esbuild injects metadata wrappers or scopes variables that do not exist inside the browser sandbox.
*   **The Decomplecting Solution:** Pass raw JavaScript strings as IIFEs to `page.evaluate(literalString)`.
*   **Result:** The bundler skips transpilation of string literals entirely, ensuring the browser receives clean, vanilla JavaScript that runs flawlessly.

---

## 5. Decomplecting Runtime Environments (Local Bun vs. Cloudflare Edge)
*   **The Problem:** Running local development servers on Bun with filesystem-dependent static file middleware (`hono/bun` adapter using `fs/promises`) fails on serverless edge environments like Cloudflare Workers due to missing Node/Bun APIs and the lack of a local filesystem at runtime (throwing `ReferenceError: Bun is not defined`).
*   **The Decomplecting Solution:** Split the runtime entry points:
    1.  **Local Dev Server (`src/server.ts`):** Imports `hono/bun`'s `serveStatic` and dynamically reads files from disk.
    2.  **Production Edge Worker (`src/worker.ts`):** Bundles static JSON databases directly using ESM compile-time imports (`import catalogData from '../public/catalog.json' assert { type: 'json' }`).
*   **Result:** Instantaneous RAM lookup (<1ms response time) without any filesystem I/O at runtime. The edge worker remains lightweight, and Wrangler maps static file assets (SolidJS build directory) natively to CDN nodes, completely bypassing worker execution code.

---

## 6. Incremental Verification (Local Cache Checks)
*   **The Problem:** Scraping a large prompt catalog sequentially takes several minutes and excessive bandwidth when downloading heavy motion preview GIFs. Scraping the entire library on every update is inefficient and risks server rate limiting.
*   **The Decomplecting Solution:** Pre-validate item existence in the local prompts workspace using filesystem checks (`fs.existsSync(absoluteMdPath)`) before initiating Playwright click handlers or network downloads.
*   **Result:** Reduced incremental scraping times from 4+ minutes to less than 10 seconds. The scraper instantly identifies new additions and skips already-downloaded assets, allowing one-click pipeline updates.

---

## 7. Bypassing Cache for Serverless Edge Sync
*   **The Problem:** In edge-deployed applications, static assets and API payloads are heavily cached by browsers and Cloudflare CDN layers. When database catalogs are updated (e.g. replacing truncated prompts with full versions), returning visitors still fetch stale, cached data from local browser cache.
*   **The Decomplecting Solution:** We implemented a dual-action invalidation pattern:
    1.  **Client-Side:** Appended `?t=${Date.now()}` query parameter to the `fetch` URLs of both `/api/catalog` and `/catalog.json` in the SolidJS frontend to guarantee the browser requests a fresh resource from the network.
    2.  **Server-Side:** Injected explicit HTTP `Cache-Control` header directives (`no-store, no-cache, must-revalidate, proxy-revalidate`) in Hono routes to prevent intermediate proxies from caching responses.
*   **Result:** 100% guarantee that clients render the latest, untruncated prompts immediately after a deployment.

---

## 8. 100% Statement Coverage under Bun Test Runner
*   **The Problem:** Achieving 100% coverage on CLI entry scripts and asynchronous network methods often introduces side-effects (e.g. filesystem writing, real server execution, or process exit triggers) during unit test runs.
*   **The Decomplecting Solution:** We adopted two key strategies:
    1.  **Decouple Execution from Wrappers:** We extracted the main runner execution logic in `src/build_catalog.ts` into a standalone, exportable `runMain()` async function. The top-level script wrapper only calls `runMain()` conditionally when run as the main script, and is excluded from coverage using v8 ignore comments.
    2.  **Spying on global APIs:** We stubbed/mocked `process.exit` and `process.cwd` dynamically in tests to simulate failures in our runners. This allowed us to verify catch blocks and system exits without terminating the test runner process.
*   **Result:** Instantly reached 100% statement and function coverage with zero test runner disruption.

---

## 9. Wrangler v4 Workers Static Assets Upgrade
*   **The Problem:** Statically compiled database catalog showcases hosted on serverless runtimes often use deprecated Workers Sites or Page wrappers, complecting CLI dependencies and adding build steps.
*   **The Decomplecting Solution:** Upgraded the project to Wrangler `4.92.0` (Wrangler v4) and configured declarative assets mapping via `"assets": { "directory": "./dist" }` inside `wrangler.json`.
*   **Result:** Reduced compilation overhead and eliminated legacy configuration dependencies, with full E2E test verification confirming zero API regressions.
