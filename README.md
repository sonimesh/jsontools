# DevTools Pro

A powerful, zero-dependency, browser-based developer toolkit featuring 16 specialized tools for JSON manipulation, schema validation, text analysis, format conversion, string generation, currency conversion, SEO/sitemap generation, and token inspection/creation. The tools run entirely client-side with no npm dependencies or build step; an optional zero-dependency Node server (`server.js`) adds server-side site crawling and sitemap fetching when you host it.

---

## ✨ Features

| # | Tool | Description |
|---|------|-------------|
| 1 | **JSON Validator & Repair** | Validates JSON and auto-fixes common syntax errors (trailing commas, unquoted keys, single quotes) |
| 2 | **JSON Formatter** | Pretty-prints or minifies JSON with configurable indentation (2 spaces, 4 spaces, tabs) and syntax highlighting |
| 3 | **Text Analyzer** | Real-time character, word, sentence, and paragraph counting with live stat cards |
| 4 | **JSON Compare** | Side-by-side visual diff of two JSON documents with color-coded additions/deletions and deep merge |
| 5 | **String Generator** | Creates constrained random strings by exact character, word, and sentence counts with configurable character pools |
| 6 | **JSON Builder** | Interactive visual form-based JSON builder with nested objects/arrays, live preview, and one-click Schema.org templates (Breadcrumbs, FAQ, Event, Article, Product, Recipe, and more) |
| 7 | **JSON Flatten & Unflatten** | Converts deep nested JSON to flat dot-notation maps and vice-versa |
| 8 | **JSON to Table** | Renders JSON arrays as clean, sortable HTML tables |
| 9 | **JSON ⇄ YAML** | Bi-directional JSON/YAML converter with syntax highlighting |
| 10 | **JSON ⇄ TOON** | Converts JSON to token-efficient TOON format with key folding, custom delimiters, and configurable flatten depth |
| 11 | **JSON ⇄ XML** | Bi-directional JSON/XML converter with attribute support (`@` prefix), configurable root element, and auto-array detection |
| 12 | **Currency Converter** | Converts between 150+ currencies using live rates from the free fawazahmed0 currency-api, with a built-in offline fallback |
| 13 | **JWT Decoder** | Decodes JWT header/payload, inspects expiry claims, and optionally verifies HS256/384/512 signatures |
| 14 | **JWT Creator** | Builds and signs JWTs locally (HS256/384/512 or unsigned) using the Web Crypto API |
| 15 | **JSON Schema Validator** | Validates JSON data against a JSON Schema (draft-04/06/07/2020-12 subset) with precise error paths |
| 16 | **Sitemap Generator** | Builds a valid XML sitemap from URLs, imported sitemaps, or by crawling a site (changefreq, priority, lastmod) |

---

## 🚀 Quick Start

### Prerequisites

- Any modern web browser (Chrome, Firefox, Edge, Safari)
- No Node.js, npm, or build tools required

### Running the App

1. **Clone the repository:**
   ```bash
   git clone <your-repo-url>
   cd jsontools
   ```

2. **Open in browser:**
   ```bash
   # Option A: Simply double-click index.html in your file manager

   # Option B: Use a local server (recommended for clipboard API)
   npx serve .
   # Then open http://localhost:3000

   # Option C: Use Python's built-in server
   python3 -m http.server 8000
   # Then open http://localhost:8000

   # Option D: Use VS Code's Live Server extension

   # Option E: Use the bundled Node server (adds cross-site crawling)
   node server.js
   # Then open http://localhost:8080
   ```

That's it! No `npm install`, no build step.

---

## 🌐 Hosting

### Static hosting (GitHub Pages, Netlify, S3…)
All tools work client-side. In the Sitemap Generator, **Crawl** and **Import** are limited by CORS on static hosts, so use **Paste sitemap XML** or **Upload .xml** for other sites.

### With the bundled server (enables crawling any site)
Requires Node.js 18+ (uses the built-in `fetch`). No dependencies.

```bash
node server.js          # or: npm start
# open http://localhost:8080
```

The server serves the site and exposes:

- `GET /api/crawl?url=https://example.com&max=100` → `{ start, urls, crawled, failed }`
- `GET /api/fetch?url=https://example.com/sitemap.xml` → raw XML/text

The frontend detects these endpoints automatically, so **Crawl** and **Import** work for any site. Deploy it to Render, Railway, Fly.io, a VPS, or any Node host; set `PORT` if needed.

### Docker

```bash
docker build -t devtools-pro .
docker run -p 8080:8080 devtools-pro
```

### Server security
- Only `http(s)` URLs; blocks loopback, private, link-local, and cloud-metadata addresses (SSRF guard)
- Revalidates every redirect, 12s timeout, 2 MB response cap, 4-way crawl concurrency
- `ALLOW_PRIVATE=1` disables the private-IP guard for local testing only

---

## 📁 Project Structure

```
jsontools/
├── index.html          # Main HTML — all tool layouts and sidebar navigation
├── style.css           # Complete CSS design system with dark/light themes
├── app.js              # Tab navigation, theme engine, and shared utilities (UIUtils)
├── jsonRepair.js       # Tool 1: JSON Validator & auto-repair heuristics
├── jsonFormatter.js    # Tool 2: JSON pretty-print and minify with syntax highlighting
├── textAnalyzer.js     # Tool 3: Real-time text statistics
├── jsonDiff.js         # Tool 4: Deep JSON comparison with visual diff rendering
├── stringGenerator.js  # Tool 5: Constrained random string generation
├── jsonBuilder.js      # Tool 6: Visual JSON form builder with Schema.org templates
├── jsonFlatten.js      # Tool 7: Flatten/unflatten JSON with dot-notation
├── jsonToTable.js      # Tool 8: JSON array to HTML table renderer
├── yamlConverter.js    # Tool 9: Native JSON ↔ YAML transpiler (no dependencies)
├── toonConverter.js    # Tool 10: JSON ↔ TOON converter with advanced options
├── xmlConverter.js     # Tool 11: JSON ↔ XML converter with attribute support
├── currencyConverter.js # Tool 12: Live currency conversion with offline fallback
├── jwtDecoder.js       # Tool 13: JWT decoder, claims inspector, and HMAC verifier
├── jwtCreator.js       # Tool 14: JWT builder and HMAC signer (fully local)
├── jsonSchema.js       # Tool 15: Dependency-free JSON Schema validator
├── sitemapGenerator.js # Tool 16: XML sitemap generator (SEO)
├── server.js           # Optional crawl/fetch API + static file server (Node 18+)
├── package.json        # npm start script, no dependencies
├── Dockerfile          # Optional container image for hosting
└── README.md           # This file
```

---

## 🏗️ Architecture

### Design Principles

- **Zero Dependencies**: Every tool is implemented using vanilla HTML, CSS, and JavaScript. No external libraries (jQuery, React, lodash, etc.) are used.
- **Modular Scripts**: Each tool is a self-contained JavaScript module that initializes via `DOMContentLoaded`. Adding or removing a tool requires only editing `index.html` (sidebar + section + script tag).
- **Shared Utilities**: Common operations (status updates, error display, clipboard copy, syntax highlighting) are centralized in `UIUtils` inside `app.js`.
- **Client-Side Only**: All processing happens in the browser. No data is ever sent to a server.

### App Lifecycle

1. **`app.js`** loads first and sets up:
   - Tab navigation (sidebar button → corresponding `<section>` toggle)
   - Theme engine with `localStorage` persistence (dark/light)
   - `UIUtils` global object with shared helpers

2. **Each tool script** (e.g., `jsonRepair.js`) registers its own event listeners inside a `DOMContentLoaded` callback. It queries its own DOM elements by ID and binds button clicks, input events, etc.

3. **CSS** uses CSS custom properties (variables) for theming. The `.light-theme` class on `<html>` swaps all color variables.

### Adding a New Tool

1. **`index.html`** — Add a sidebar `<button class="nav-btn" data-tab="my-tool">` and a `<section id="my-tool" class="tab-pane fade-in">` in main content area.
2. **Create `myTool.js`** — Write your logic inside a `DOMContentLoaded` listener. Use `UIUtils.updateStatus()`, `UIUtils.copyToClipboard()`, `UIUtils.syntaxHighlight()` for consistent UI behavior.
3. **`index.html`** — Add `<script src="myTool.js"></script>` before `</body>`.
4. No other files need to change.

---

## 🎨 Theming

The app supports **Dark Mode** (default) and **Light Mode**, toggled via the moon/sun icons at the bottom of the sidebar. The selected theme persists across sessions via `localStorage`.

### CSS Variables

All colors are defined as CSS custom properties in `:root` (dark) and `:root.light-theme` (light):

| Variable | Purpose |
|----------|---------|
| `--bg-main` | Page background |
| `--bg-sidebar` | Sidebar background |
| `--bg-panel` | Card/panel background |
| `--bg-btn-primary` | Primary button color |
| `--text-main` | Primary text color |
| `--text-muted` | Secondary text color |
| `--text-accent` | Accent/link color |
| `--border-color` | Border color |
| `--accent-success` | Green indicators |
| `--accent-error` | Red indicators |
| `--accent-warning` | Yellow indicators |

---

## 🔧 Tool Details

### JSON Validator & Repair
- Attempts `JSON.parse()` first
- On failure, applies heuristic fixes: single→double quotes, unquoted key detection, trailing comma removal
- 50KB payload limit for auto-repair to prevent regex hangs

### JSON Schema Validator
- Validates data against a JSON Schema with **no dependencies** and **no network calls**
- Supported keywords: `type`, `enum`, `const`, `$ref` (local pointers), `allOf`/`anyOf`/`oneOf`/`not`, `if`/`then`/`else`
- Objects: `properties`, `required`, `additionalProperties`, `patternProperties`, `propertyNames`, `minProperties`, `maxProperties`
- Arrays: `items` (schema or tuple), `additionalItems`, `minItems`, `maxItems`, `uniqueItems`, `contains`
- Strings: `minLength`, `maxLength`, `pattern`, `format` (email, uri, uuid, date, date-time, time, ipv4, ipv6, hostname)
- Numbers: `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`, `multipleOf`
- Reports every failure with a precise path like `$.users[0].email`, and supports Ctrl/Cmd+Enter to validate

### Sitemap Generator
- Builds a standards-compliant `sitemap.xml` (`urlset` 0.9 namespace) from one URL per line; all generation is local
- **Imports existing sitemaps**: fetch a `sitemap.xml` URL, upload a downloaded `.xml` file, or paste the XML directly — it pulls out every page URL, including child sitemaps from a `sitemapindex` (up to 5 levels)
- **Crawl a site**: give a site URL and click **Crawl**; it follows same-origin `<a href>` links breadth-first (up to **Max pages**, default 50), skipping external links, fragments, and common asset files
- Browsers block cross-origin fetches without CORS, so on a static host **Import** and **Crawl** only work same-origin or when the site sends CORS headers. When Import is blocked the tool opens the **Paste sitemap XML** box automatically; **Upload .xml** and paste always work. Host with the bundled `server.js` to make Import/Crawl work for any site.
- Accepts full URLs or bare domains (auto-prefixed with `https://`); rejects non-HTTP(S) schemes and malformed lines
- Deduplicates URLs, strips fragments, ignores `#` comment lines, and reports how many lines were skipped
- Per-sitemap options: `changefreq`, `priority` (clamped to 0–1), and optional `lastmod` date
- XML-escapes `&`, `<`, `>`, quotes, and apostrophes in URLs; copy the result or download it as `sitemap.xml`
- Supports Ctrl/Cmd+Enter to generate

### JSON Formatter
- Indentation options: 2 spaces, 4 spaces, tabs
- Syntax highlighting with color-coded keys, strings, numbers, booleans, nulls
- Large payload bypass (>100KB) skips highlighting for performance

### JSON Compare
- Deep recursive diff algorithm with color-coded additions (green) and deletions (red)
- Synchronized scrolling between left and right panels
- Deep merge function to combine two JSON documents
- 400ms debounce on input for performance

### JSON ⇄ TOON Converter
- **Indent Spaces**: Controls output indentation (0–8)
- **Key Folding**: When enabled, flattens nested keys using the delimiter (e.g., `user.name` instead of nested structure)
- **Delimiter**: Character(s) used to join folded keys (default: `.`)
- **Flatten Depth**: How many nesting levels to fold (-1 = unlimited)

### JSON ⇄ XML Converter
- **Root Tag**: Configurable root element name for JSON→XML (default: `root`)
- **Attribute Support**: Keys prefixed with `@` become XML attributes (`"@id": 1` → `<user id="1">`)
- **Text Content**: `#text` key represents mixed-content text nodes
- **Auto-Array Detection**: Repeated XML elements with the same name are automatically grouped into JSON arrays
- Uses the browser's built-in `DOMParser` for reliable XML parsing

### Currency Converter
- Two **searchable dropdowns**: type a currency code (`JPY`) or country/currency name (`Yen`, `British`) to filter the list instantly
- Options listed in `CODE — Name` format (e.g. `USD — United States Dollar`), with keyboard navigation (↑/↓, Enter, Esc)
- Live rates fetched from the free [fawazahmed0 currency-api](https://github.com/fawazahmed0/exchange-api) (jsDelivr, with a Pages.dev mirror)
- Swap button exchanges the from/to currencies and recalculates instantly
- Rates are cached per base currency; the rate note shows the unit rate and last update date
- **Offline fallback**: if the network is unavailable, ~95 built-in currencies with approximate rates keep the tool usable, clearly labelled "Offline estimate"

### JWT Decoder
- Decodes the base64url **header** and **payload** of any JSON Web Token into pretty-printed JSON
- Inspects time-based claims (`iat`, `nbf`, `exp`) and shows a clear status: **Valid**, **Expired**, **Not Yet Valid**, or **No expiry**, plus the time remaining/elapsed
- Displays the raw signature segment (or `(none)` for unsigned `alg: none` tokens)
- Optional **HMAC signature verification** (`HS256`, `HS384`, `HS512`) using the Web Crypto API — enter the shared secret to confirm the token was signed correctly
- One-click copy for the header, payload, and signature
- Reminder in the UI: JWTs are **signed, not encrypted**, so anyone can read the payload — never put secrets in a token
- Runs entirely in the browser using the native Web Crypto API — **no CDN, API, or third-party service**

### JWT Creator
- Edit the **header** and **payload** as JSON, then sign with **HS256**, **HS384**, or **HS512** (HMAC via the Web Crypto API)
- Supports **unsigned** tokens (`alg: none`) for testing — emitted with an empty signature segment
- Choosing an algorithm keeps the header editor's `alg` field in sync and disables the secret field for `none`
- Validates that the header and payload are JSON objects and reports clear errors
- One-click **Copy** for the generated token, plus a **Clear** action
- Everything happens locally: the payload and secret never leave the page (no CDN, API, or third-party service)

---

## 🧪 Testing

Since this is a pure client-side app, testing is done manually in the browser:

1. Open `index.html` in your browser
2. Navigate to each tool via the sidebar
3. Verify each tool with sample inputs:

| Tool | Sample Input | Expected Result |
|------|-------------|-----------------|
| JSON Validator | `{name: "test",}` | Repaired JSON with status "JSON Repaired" |
| JSON Formatter | `{"a":1,"b":[2,3]}` | Pretty-printed with syntax colors |
| Text Analyzer | `Hello world. Test.` | Characters: 18, Words: 3, Sentences: 2 |
| JSON Compare | `{"a":1}` vs `{"a":2}` | Red/green highlighting on different values |
| String Generator | defaults (200 chars, 20 words, 2 sentences) | 200-character string output |
| JSON Builder | Pick a template from "Load template…" | Populated nested fields and live JSON-LD preview |
| JSON Flatten | `{"a":{"b":1}}` | `{"a.b": 1}` |
| JSON to Table | `[{"name":"A"},{"name":"B"}]` | Rendered HTML table |
| JSON ⇄ YAML | `{"key":"value"}` | `key: "value"` |
| JSON ⇄ TOON | `{"user":{"name":"Alice"}}` | `user.name: Alice` |
| JSON ⇄ XML | `{"name":"Alice","age":30}` | `<root><name>Alice</name><age>30</age></root>` |
| JWT Decoder | A JWT with `exp` in the future | Decoded header/payload, claim status "Valid" |
| JWT Creator | Header/payload JSON + a secret | A signed JWT that verifies in the decoder |
| JSON Schema | Schema with `required`/`type` + data | "Valid" or a list of errors with paths |
| Sitemap Generator | `https://example.com/` + `example.com/about` | `sitemap.xml` with two `<loc>` entries and status "2 URLs" |
| Sitemap Import | A `sitemap.xml` URL, uploaded file, or pasted XML | Page URLs loaded into the list and status "N URLs imported" |
| Sitemap Crawl | A site URL + Max pages | Same-origin links discovered and status "N links · X pages crawled" |
| Crawl Server | `node server.js`, then crawl a local site | `/api/crawl` returns JSON URLs; static files served |

---

## 📋 Browser Compatibility

| Browser | Status |
|---------|--------|
| Chrome 80+ | ✅ Fully supported |
| Firefox 78+ | ✅ Fully supported |
| Edge 80+ | ✅ Fully supported |
| Safari 14+ | ✅ Fully supported |
| IE 11 | ❌ Not supported |

> **Note**: The Clipboard API (`navigator.clipboard`) requires either HTTPS or `localhost`. If copying doesn't work with `file://` URLs, use a local server.

---

## 📄 License

MIT License — free for personal and commercial use.
