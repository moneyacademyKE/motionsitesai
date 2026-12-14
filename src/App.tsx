import { createSignal, createMemo, onMount, For, Show } from 'solid-js';

interface PromptItem {
  id: string;
  title: string;
  category: string;
  poster: string;
  preview: string;
  prompt: string;
}

const catalogFields = ['id', 'title', 'category', 'poster', 'preview', 'prompt'] as const;

const freeDesignLinks = [
  { title: 'Honey Lab', href: 'https://motionsites.ai/design/honey-lab' },
  { title: 'Casebook', href: 'https://motionsites.ai/design/casebook' },
];

function isPromptItem(value: unknown): value is PromptItem {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return catalogFields.every(field => typeof item[field] === 'string');
}

export default function App() {
  const [prompts, setPrompts] = createSignal<PromptItem[]>([]);
  const [catalogStatus, setCatalogStatus] = createSignal<'loading' | 'ready' | 'error'>('loading');
  const [searchQuery, setSearchQuery] = createSignal('');
  const [selectedCategory, setSelectedCategory] = createSignal('All');
  const [activePrompt, setActivePrompt] = createSignal<PromptItem | null>(null);
  const [copiedId, setCopiedId] = createSignal<string | null>(null);

  async function loadCatalog() {
    setCatalogStatus('loading');
    for (const path of ['/api/catalog', '/catalog.json']) {
      try {
        const response = await fetch(`${path}?t=${Date.now()}`, { signal: AbortSignal.timeout(5000) });
        if (!response.ok) continue;
        const data: unknown = await response.json();
        if (!Array.isArray(data) || !data.every(isPromptItem)) continue;
        setPrompts(data);
        setCatalogStatus('ready');
        return;
      } catch {
        // A failed request or invalid JSON should not prevent the fallback.
      }
    }
    setCatalogStatus('error');
  }

  onMount(loadCatalog);

  // Extract unique categories for filter pills
  const categories = createMemo(() => {
    const list = prompts().map(item => item.category);
    const unique = Array.from(new Set(list));
    return ['All', ...unique.sort()];
  });

  // Filtered prompts list
  const filteredPrompts = createMemo(() => {
    return prompts().filter(item => {
      const matchesSearch = item.title.toLowerCase().includes(searchQuery().toLowerCase()) ||
                            item.prompt.toLowerCase().includes(searchQuery().toLowerCase());
      const matchesCategory = selectedCategory() === 'All' || item.category === selectedCategory();
      return matchesSearch && matchesCategory;
    });
  });

  // Copy prompt text to clipboard
  const handleCopy = (item: PromptItem, e: MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(item.prompt).then(() => {
      setCopiedId(item.id);
      setTimeout(() => {
        if (copiedId() === item.id) {
          setCopiedId(null);
        }
      }, 2000);
    });
  };

  return (
    <div class="app-container">
      {/* Header Area */}
      <header class="app-header">
        <span class="kicker">// Curated Library</span>
        <h1 class="main-title">MotionSites AI<br />Prompt Showcase</h1>
        <p class="main-desc">
          Browse and copy the prompts stored in this gallery. Hover over a card to preview its animation.
        </p>
      </header>

      <aside class="source-guide" aria-labelledby="source-guide-title">
        <h2 id="source-guide-title">Free prompts on MotionSites</h2>
        <p>Open a free design and use Copy Prompt on MotionSites.</p>
        <ul class="source-links">
          <For each={freeDesignLinks}>
            {(design) => <li><a href={design.href}>{design.title}</a></li>}
          </For>
          <li><a href="https://motionsites.ai/">Browse all designs</a></li>
        </ul>
      </aside>

      {/* Control Bar: Search & Pill Filters */}
      <section class="controls-wrapper">
        <div class="search-container">
          <input
            type="text"
            placeholder="Search prompts by name or keyword..."
            class="search-input"
            value={searchQuery()}
            onInput={(e) => setSearchQuery(e.currentTarget.value)}
          />
        </div>

        <div class="category-pills">
          <For each={categories()}>
            {(cat) => (
              <button
                class="pill-btn"
                classList={{ active: selectedCategory() === cat }}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            )}
          </For>
        </div>

        <div class="catalog-stats">
          Showing {filteredPrompts().length} of {prompts().length} prompts
        </div>
      </section>

      {/* Prompt Grid Section */}
      <main class="gallery-grid">
        <For each={filteredPrompts()}>
          {(item) => (
            <article 
              class="prompt-card"
              onClick={() => setActivePrompt(item)}
            >
              {/* Media Frame (Aspect 4:3) with Play-on-Hover image swapping */}
              <div class="card-media-wrapper">
                <img 
                  src={item.poster || item.preview} 
                  alt={item.title} 
                  class="card-media-img poster"
                  loading="lazy"
                />
                <img 
                  src={item.preview} 
                  alt={`${item.title} Motion Preview`} 
                  class="card-media-img preview"
                  loading="lazy"
                />
              </div>

              {/* Card Meta Content */}
              <div class="card-info">
                <span class="card-category">{item.category}</span>
                <h3 class="card-title">{item.title}</h3>
                
                <div class="card-actions">
                  <button 
                    class="btn btn-primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActivePrompt(item);
                    }}
                  >
                    View Prompt
                  </button>
                  <button 
                    class="btn btn-secondary"
                    classList={{ 'btn-copied': copiedId() === item.id }}
                    onClick={(e) => handleCopy(item, e)}
                  >
                    <Show when={copiedId() === item.id} fallback={
                      <>
                        <svg class="icon-svg" viewBox="0 0 24 24">
                          <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/>
                        </svg>
                        Copy
                      </>
                    }>
                      <>
                        <svg class="icon-svg" viewBox="0 0 24 24">
                          <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                        </svg>
                        Copied!
                      </>
                    </Show>
                  </button>
                </div>
              </div>
            </article>
          )}
        </For>

        <Show when={catalogStatus() === 'loading'}>
          <p class="empty-state" role="status">Loading prompts…</p>
        </Show>
        <Show when={catalogStatus() === 'error'}>
          <div class="empty-state">
            <h3 class="empty-title" role="alert">Couldn’t load the catalog</h3>
            <p class="empty-text">Check your connection and try again.</p>
            <button type="button" class="pill-btn" onClick={loadCatalog}>Retry</button>
          </div>
        </Show>
        <Show when={catalogStatus() === 'ready' && filteredPrompts().length === 0}>
          <div class="empty-state">
            <h3 class="empty-title">No prompts found</h3>
            <p class="empty-text">Try adjusting your search keywords or choosing a different category filter.</p>
          </div>
        </Show>
      </main>

      {/* Side Drawer Panel (Editorial Detail Viewer) */}
      <div 
        class="drawer-backdrop" 
        classList={{ open: !!activePrompt() }}
        onClick={() => setActivePrompt(null)}
      />
      
      <aside 
        class="drawer-panel"
        classList={{ open: !!activePrompt() }}
      >
        <Show when={activePrompt()}>
          {(item) => (
            <>
              {/* Drawer Header */}
              <div class="drawer-header">
                <div class="drawer-header-info">
                  <span class="drawer-category">{item().category}</span>
                  <h2 class="drawer-title">{item().title}</h2>
                </div>
                <button 
                  class="close-btn" 
                  onClick={() => setActivePrompt(null)}
                  aria-label="Close panel"
                >
                  &times;
                </button>
              </div>

              {/* Drawer Content Body */}
              <div class="drawer-body">
                {/* Visual Preview */}
                <div class="drawer-media-section">
                  <img 
                    src={item().preview} 
                    alt={item().title} 
                    class="drawer-video-gif"
                  />
                </div>

                {/* Prompt Details */}
                <div class="drawer-prompt-section">
                  <div class="prompt-section-header">
                    <span class="prompt-section-title">Generation Prompt</span>
                    <button 
                      class="btn btn-secondary"
                      classList={{ 'btn-copied': copiedId() === item().id }}
                      onClick={(e) => handleCopy(item(), e)}
                    >
                      <Show when={copiedId() === item().id} fallback={
                        <>
                          <svg class="icon-svg" viewBox="0 0 24 24">
                            <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/>
                          </svg>
                          Copy Prompt
                        </>
                      }>
                        <>
                          <svg class="icon-svg" viewBox="0 0 24 24">
                            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                          </svg>
                          Copied!
                        </>
                      </Show>
                    </button>
                  </div>

                  <div class="codeblock-wrapper">
                    <pre class="codeblock-content">
                      <code>{item().prompt}</code>
                    </pre>
                  </div>
                </div>
              </div>
            </>
          )}
        </Show>
      </aside>
    </div>
  );
}
