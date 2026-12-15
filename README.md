# DevTools Pro

A powerful, zero-dependency, browser-based developer toolkit featuring 66 specialized tools for JSON manipulation, schema validation and migration, JSONPath/JMESPath querying, RFC 6902/7396 patching, JSON analysis and visualization, HAR analysis and redaction, web-security header/CSP/CORS auditing, hashing and checksums, password and ID generation, text/Unicode/encoding conversion, text and Unicode forensics, format conversion, string generation, currency conversion, SEO/sitemap generation, token inspection/creation, code/dependency checks, time-zone math, binary/number inspection, DNS and email authentication, X.509/TLS certificate inspection, HTTP/2, HTTP/3 and WebSocket frame decoding, and redirect-chain tracing. The tools run entirely client-side with no npm dependencies or build step; an optional zero-dependency Node server (`server.js`) adds server-side site crawling, sitemap fetching, TLS handshake capture and redirect tracing when you host it.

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
| 17 | **Unicode Invisible Character Detector** | Finds zero-width, format, bidi, variation-selector, tag and BOM code points with names, code points and context |
| 18 | **Zero-Width Character Remover** | Strips zero-width characters, bidi controls, BOMs and soft hyphens with per-category toggles |
| 19 | **Unicode Confusable Character Detector** | Flags Cyrillic/Greek lookalikes, NFKC compatibility characters and mixed-script words, with a normalized skeleton |
| 20 | **Bidirectional Text Attack Detector** | Detects Trojan Source style bidi overrides, embeddings, isolates and unbalanced controls |
| 21 | **Mojibake Text Repair** | Reverses UTF-8 read as Windows-1252 corruption (`Ã©` → `é`, `â€™` → `’`) in up to three passes |
| 22 | **Text Encoding Forensics** | Inspects hex bytes, detects BOMs and suggests ASCII / UTF-8 / UTF-16 / Windows-1252 with a decoded preview |
| 23 | **Newline Format Detector** | Counts CRLF/LF/CR and Unicode line separators, warns on mixed endings, and converts to LF or CRLF |
| 24 | **Git Merge Conflict Visualizer** | Splits conflict markers into ours/base/theirs and collapses the file to one side |
| 25 | **Semantic Version Compatibility Checker** | Evaluates npm-style ranges (`^`, `~`, comparators, `x`/`*`, hyphens, `||`) with prerelease ordering |
| 26 | **Dependency License Compatibility Analyzer** | Compares dependency licenses against your project license and flags review/incompatible terms |
| 27 | **Timezone DST Transition Inspector** | Lists every daylight-saving transition in a zone/year with local times and offset changes |
| 28 | **Leap Second Reference Tool** | Validates UTC instants against the 27 leap seconds (1972–2016) and reports TAI-UTC offsets |
| 29 | **Floating-Point Precision Inspector** | Shows IEEE 754 double behavior: ULP, EPSILON, safe integers, string round-trip and `0.1 + 0.2` |
| 30 | **IEEE 754 Binary Visualizer** | Breaks 32/64-bit floats into sign, exponent and mantissa from numbers, hex or binary |
| 31 | **Endianness Converter and Inspector** | Converts 8/16/32/64-bit values between big- and little-endian with unsigned/signed views |
| 32 | **Structural Diff** | Compares the shape of two documents — types, keys and array lengths only — and lists every structural difference |
| 33 | **Semantic Diff** | Compares two documents ignoring key order and number formatting (`1` vs `1.0`) |
| 34 | **Circular Reference Scanner** | Walks `$ref` links to find cyclic chains and unresolvable pointers in JSON Schema/OpenAPI documents |
| 35 | **Duplicate Key Detector** | Uses a duplicate-preserving parser to show keys `JSON.parse` silently collapses to the last value |
| 36 | **JSON Depth Analyzer** | Reports max depth, per-level node counts and the nodes sitting at the deepest level |
| 37 | **JSON Complexity Analyzer** | Scores a document from nodes, objects, arrays, depth and keys, with fan-out statistics |
| 38 | **JSONPath Debugger** | Evaluates JSONPath with child access, wildcards, recursive descent and `[?(@.field op value)]` filters |
| 39 | **JMESPath Playground** | Runs JMESPath with projections, filters, pipes, multi-selects and built-in functions |
| 40 | **JSON Pointer Explorer** | Resolves RFC 6901 pointers, shows the resolved value and jumps into child pointers |
| 41 | **JSON Patch Generator** | Produces an RFC 6902 patch (add/remove/replace) between a source and a target document |
| 42 | **JSON Merge Patch** | Applies an RFC 7396 merge patch or computes the patch that turns one document into another |
| 43 | **JSON Schema Compatibility** | Flags breaking changes between two schemas (required added, type narrowed, bounds tightened) and unknown keywords per draft |
| 44 | **JSON Schema Migration** | Converts schemas between draft-04, draft-07 and 2020-12 (`id`→`$id`, `definitions`→`$defs`, tuple `items`→`prefixItems`) with a change log |
| 45 | **JSON Reference Resolver** | Resolves `$ref` links against a local URI registry and inlines them, marking cycles and unresolved targets |
| 46 | **JSON Tree View** | Renders any document as a collapsible tree with type badges and node counts |
| 47 | **JSON Grid View** | Renders an array of records as a table, or flattens any document to path/type/value rows |
| 48 | **JSON Graph View** | Draws a deterministic SVG tidy-tree graph of a document with a node cap for large inputs |
| 49 | **HAR Analyzer & Waterfall** | Summarizes a HAR capture (requests, size, errors, slowest) with a request-timing waterfall and optional two-HAR comparison |
| 50 | **HAR Secret Redactor** | Redacts cookies, authorization/API-key headers and sensitive query params from a HAR before sharing |
| 51 | **Cookie Analyzer** | Parses Set-Cookie/Cookie lines, audits Secure/HttpOnly/SameSite flags and explains SameSite behavior |
| 52 | **Security Headers Checker** | Grades CSP, HSTS, frame options, referrer, permissions and cross-origin headers, with optional live fetch |
| 53 | **CSP Builder & Analyzer** | Builds a recommended Content-Security-Policy, flags unsafe/wildcard sources, and summarizes violation reports |
| 54 | **CORS Toolkit** | Checks Access-Control-* headers and simulates whether a cross-origin preflight would succeed |
| 55 | **Hash & Checksum** | Computes MD5, SHA-1, SHA-256/384/512, SHA-3, Bcrypt (hash/verify), HMAC and CRC32 for text or files entirely in-browser |
| 56 | **Password Toolkit** | Generates strong passwords with configurable character sets and estimates entropy, crack time and weaknesses |
| 57 | **UUID / ULID Generator** | Generates random UUID v4 and time-sortable ULIDs, and validates existing identifiers |
| 58 | **Encoder / Decoder** | Converts between text and Base64, Base32, URL, HTML entities, Unicode, ASCII, Hex, Binary, Decimal and UTF-16 |
| 59 | **DNS Lookup & Propagation** | Queries A, AAAA, MX, TXT, NS, CNAME, SOA, CAA and HTTPS records over DNS-over-HTTPS and compares Google vs Cloudflare answers |
| 60 | **DNS Record Diff** | Compares two DNS record sets, fetched over DoH or pasted as zone lines or DoH JSON, and highlights added/removed/changed records |
| 61 | **Email Authentication** | Parses SPF, DKIM and DMARC records, checks alignment and policy, and decodes DKIM key size |
| 62 | **Certificate Inspector** | Parses PEM/DER X.509 certificates and shows subject, issuer, validity, SANs, key usage, fingerprints and issues |
| 63 | **Certificate Chain Validator** | Orders a leaf-first chain and verifies each signature with Web Crypto, reporting trust gaps and expiry |
| 64 | **TLS Handshake Inspector** | Captures a live handshake through the optional Node server (or pasted JSON) and inspects the served certificate chain |
| 65 | **Protocol Frame Inspector** | Decodes hex/base64 HTTP/2, HTTP/3 and WebSocket frame captures with flags, settings, error codes and payload previews |
| 66 | **Redirect Chain Visualizer** | Follows a URL through every redirect via the server, or pastes a capture, flagging loops, downgrades and cross-origin hops |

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

### Production bundle (optional)

```bash
node build.js    # or: npm run build
# writes dist/ with bundle.<hash>.js + style.<hash>.css
```

The build is zero-dependency (Node built-ins only), syntax-checks every script, and fails loudly on errors. Vercel runs it automatically on every deploy; other hosts can serve `dist/` directly.

---

## 🌐 Hosting

### Static hosting (GitHub Pages, Netlify, S3…)
All tools work client-side. GitHub Pages serves the repository as-is (77 individual scripts); run `node build.js` and host `dist/` on any static host to get the single-bundle version instead. In the Sitemap Generator, **Auto-discover**, **Crawl** and **Import** are limited by CORS on static hosts. Click **Built-in** to use this project's own hosted API as the proxy (no third-party), paste your own **CORS proxy template** (for example `https://api.allorigins.win/raw?url={url}`), or use **Paste sitemap XML** / **Upload .xml**, which always work.

### With the bundled server (enables crawling any site)
Requires Node.js 18+ (uses the built-in `fetch`). No dependencies.

```bash
node server.js          # or: npm start
# open http://localhost:8080
```

The server serves the site and exposes:

- `GET /api/crawl?url=https://example.com&max=100` → `{ start, urls, crawled, failed, timedOut }` (max 1000 pages / 10000 links)
- `GET /api/fetch?url=https://example.com/sitemap.xml` → raw XML/text
- `GET /api/tls-cert?host=example.com&port=443` → `{ host, port, protocol, cipher, authorized, certificates: [pem…] }`
- `GET /api/redirect-chain?url=https://example.com` → `{ chain: [{ url, status, location, elapsedMs }], finalUrl, redirects }`

The frontend detects these endpoints automatically, so **Crawl** and **Import** work for any site. Deploy it to Render, Railway, Fly.io, a VPS, or any Node host; set `PORT` if needed.

### Vercel (static site + serverless API)
Import the repository at <https://vercel.com/new> (or run `npx vercel`). Vercel runs the zero-dependency build (`buildCommand: node build.js`, see `vercel.json`), which concatenates all 77 tool scripts into one content-hashed `bundle.<hash>.js` and `style.css` into `style.<hash>.css` inside `dist/`, then serves `dist/` as static files and turns `api/*.js` into serverless functions, so the same endpoints work:

- `/api/crawl`, `/api/fetch`, `/api/tls-cert`, `/api/redirect-chain`

The build syntax-checks every script with `vm.Script` before writing, so a broken tool fails the deploy instead of shipping, and the single bundle removes the 77-request loading race that could leave tools uninitialized on slow connections. Hashed assets are served with `Cache-Control: public, max-age=31536000, immutable` (only the HTML revalidates). The functions run on the Node.js runtime with `maxDuration: 60` (see `vercel.json`); crawls stop at a 45s budget and return partial results with `timedOut: true`. Outbound TLS and HTTP are allowed, so the TLS and Redirect tools work on the Vercel URL. Set `ALLOW_PRIVATE=1` only if you intentionally want to allow private/internal hosts (not recommended on a public deployment).

---

### Auto-deploy from this repo to a different Vercel account

If Vercel is connected to a different GitHub account than this repository (for example, you forked it), the included workflow **`.github/workflows/deploy-vercel.yml`** deploys every push to `main` to your Vercel project — no fork syncing required.

1. Create a token: Vercel → **Account Settings → Tokens → Create**, scoped to the team that owns the project.
2. Collect the IDs: project **Settings → General → Project ID**, and **Team Settings → General → Team ID** (or run `vercel link` and read `.vercel/project.json`).
3. In GitHub: **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `VERCEL_TOKEN`
   - `VERCEL_ORG_ID`
   - `VERCEL_PROJECT_ID`
4. Push to `main` (or run the workflow manually under **Actions**). The deployment URL is printed in the run summary.

The token lives only in repository secrets. Vercel Hobby is free for personal/non-commercial projects; commercial use requires Vercel Pro.

---

### Docker

```bash
docker build -t devtools-pro .
docker run -p 8080:8080 devtools-pro
```

### Server security
- Only `http(s)` URLs; blocks loopback, private, link-local, and cloud-metadata addresses (SSRF guard)
- Revalidates every redirect, 12s timeout, 2 MB response cap, 4-way crawl concurrency
- **API rate limiting**: 120 requests/minute per IP (`API_RATE_LIMIT` / `API_RATE_WINDOW_MS` env overrides), answered with `429` + `Retry-After`; preflight `OPTIONS` and `405` are never counted. The counter is in-memory, so on serverless hosting it is per warm instance — fully effective on the bundled `node server.js`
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
├── invisibleCharDetector.js # Tool 17: invisible/format character scanner
├── zeroWidthRemover.js # Tool 18: zero-width, bidi, BOM and soft-hyphen remover
├── confusableDetector.js # Tool 19: lookalike and mixed-script detector
├── bidiDetector.js     # Tool 20: bidi control / Trojan Source detector
├── mojibakeRepair.js   # Tool 21: UTF-8 ↔ Windows-1252 mojibake repair
├── encodingForensics.js # Tool 22: hex byte encoding inspector
├── newlineDetector.js  # Tool 23: CRLF/LF/CR detector and converter
├── gitConflictVisualizer.js # Tool 24: merge conflict parser and resolver
├── semverChecker.js    # Tool 25: npm-style semver range checker
├── licenseCompat.js    # Tool 26: dependency license compatibility matrix
├── dstInspector.js     # Tool 27: time-zone DST transition inspector
├── leapSecond.js       # Tool 28: leap second and TAI-UTC reference
├── floatInspector.js   # Tool 29: IEEE 754 double precision inspector
├── ieee754Visualizer.js # Tool 30: 32/64-bit float bit visualizer
├── endiannessConverter.js # Tool 31: big/little-endian converter
├── jsonCore.js         # Shared engine: pointers, duplicate keys, diffs, RFC 6902/7396 patches
├── jsonPathEngine.js   # Dependency-free JSONPath parser/evaluator (filters, wildcards, descent)
├── jmespathEngine.js   # Dependency-free JMESPath parser/evaluator (projections, pipes, functions)
├── jsonStructuralDiff.js # Tool 32: shape-only document diff
├── jsonSemanticDiff.js # Tool 33: value diff ignoring key order/formatting
├── jsonCircularRef.js  # Tool 34: $ref cycle and broken-pointer scanner
├── jsonDuplicateKeys.js # Tool 35: duplicate object key detector
├── jsonDepthAnalyzer.js # Tool 36: nesting depth profiler
├── jsonComplexityAnalyzer.js # Tool 37: structural complexity scorer
├── jsonPathDebugger.js # Tool 38: JSONPath evaluator
├── jmespathPlayground.js # Tool 39: JMESPath evaluator
├── jsonPointerExplorer.js # Tool 40: RFC 6901 pointer explorer
├── jsonPatchGenerator.js # Tool 41: RFC 6902 patch generator
├── jsonMergePatch.js   # Tool 42: RFC 7396 merge patch apply/compute
├── jsonSchemaCompat.js # Tool 43: schema compatibility checker
├── jsonSchemaMigration.js # Tool 44: draft-04/07/2020-12 migrator
├── jsonReferenceResolver.js # Tool 45: $ref resolver and inliner
├── jsonTree.js         # Tool 46: collapsible tree renderer
├── jsonGrid.js         # Tool 47: records/paths table renderer
├── jsonGraph.js        # Tool 48: SVG node graph renderer
├── cryptoHash.js       # Shared pure-JS MD5/SHA/SHA-3/HMAC/CRC32 engine
├── codecEngine.js      # Shared Base/URL/HTML/Unicode/Hex/Binary/UTF codec engine
├── harAnalyzer.js      # Tool 49: HAR summary, waterfall and compare
├── harRedactor.js      # Tool 50: HAR secret redaction
├── cookieAnalyzer.js   # Tool 51: cookie attribute and SameSite audit
├── securityHeaders.js  # Tool 52: response security-header grader
├── cspToolkit.js       # Tool 53: CSP builder, analyzer and violation parser
├── corsToolkit.js      # Tool 54: CORS header checker / preflight simulator
├── hashToolkit.js      # Tool 55: hash, HMAC and checksum calculator
├── passwordToolkit.js  # Tool 56: password generator and strength meter
├── idGenerator.js      # Tool 57: UUID v4 / ULID generator and validator
├── codecToolkit.js     # Tool 58: unified encoder/decoder
├── dnsEngine.js        # Shared DoH client, SPF/DKIM/DMARC parsers, record diffing
├── dnsLookup.js        # Tool 59: DNS lookup and propagation comparison
├── dnsDiff.js          # Tool 60: DNS record set diff
├── emailAuth.js        # Tool 61: SPF / DKIM / DMARC analyzer
├── x509Engine.js       # Shared DER/PEM X.509 parser and chain verifier (Web Crypto)
├── certView.js         # Shared certificate card renderer
├── certInspector.js    # Tool 62: certificate inspector
├── certChain.js        # Tool 63: certificate chain validator
├── tlsHandshake.js     # Tool 64: live TLS handshake inspector
├── protocolEngine.js   # Shared HTTP/2, HTTP/3 and WebSocket frame decoders
├── protocolInspector.js # Tool 65: protocol frame inspector
├── redirectChain.js    # Tool 66: redirect chain visualizer
├── build.js            # Zero-dep production build: bundles all scripts into dist/bundle.<hash>.js
├── server.js           # Optional crawl/fetch/TLS/redirect API + static file server (Node 18+)
├── lib/api.js          # Shared CORS/OPTIONS wrapper for serverless functions
├── api/                # Vercel serverless endpoints (crawl, fetch, tls-cert, redirect-chain)
├── vercel.json         # Vercel function configuration (maxDuration)
├── diagnostics.html    # Deployment self-check page
├── .github/workflows/deploy-vercel.yml # Optional cross-account Vercel deploy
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

### Mobile UX

- **Pull to refresh**: on touch devices, pull down at the top of any tool page to reload the app (a "Release to refresh" pill appears).
- **Collapsed sidebar by default**: every tool category starts closed; click a category to expand it. Your expanded/collapsed choices persist per category in `localStorage`.
- **All `<details>` sections start closed** and remember their state for the session.
- **Non-blocking heavy work**: Bcrypt, hashing, and JSON format/minify/repair run in a Web Worker when the browser allows it (with an automatic main-thread fallback), so big inputs and high Bcrypt costs don't freeze the UI.

### Offline support

- A **service worker** (`sw.js`) caches the app shell after your first visit: navigations are network-first with a cache fallback, static assets are cache-first with background refresh, and `/api/*` and cross-origin requests are never cached — the API stays fresh and dynamic.
- The **Sitemap Generator workspace** (URL list, generated XML, source, proxy, max pages) is persisted in **IndexedDB** and restored on your next visit; **Clear** removes it. Writes are debounced and silently no-op where IndexedDB is unavailable (jsdom, private mode).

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
- **Auto-discover sitemaps**: enter any site URL and click **Auto-discover** — it reads `robots.txt` for `Sitemap:` entries, follows `<link rel="sitemap">` hints in the site's HTML, then tries the common paths (`/sitemap.xml`, `/sitemap_index.xml`, `/wp-sitemap.xml`, …). Sitemap indexes are fetched in parallel (4 at a time), gzipped `.xml.gz` sitemaps are decompressed automatically, and transient 429/5xx responses are retried once. When the site blocks CORS it reports that instead of silently failing.
- **Imports existing sitemaps**: fetch a `sitemap.xml` URL, upload a downloaded `.xml` file, or paste the XML directly — it pulls out every page URL, including child sitemaps from a `sitemapindex` (up to 5 levels)
- **Crawl a site**: give a site URL and click **Crawl**; it follows same-origin `<a href>` links breadth-first (up to **Max pages**, default 50, hard cap 1000), skipping external links, fragments, and common asset files. Live progress shows pages and links found, and **Cancel** stops a running crawl at any time.
- **Optional CORS proxy**: click **Built-in** to point at this project's own hosted API (`https://devtools-gamma.vercel.app/api/fetch?url={url}`) — it first probes for an API on the current host and skips the proxy when one already exists — or paste your own template (for example `https://api.allorigins.win/raw?url={url}`, or a base like `https://corsproxy.io/?url=`). `{url}` is replaced with the percent-encoded target and `{rawurl}` with the raw target. Auto-discover, Import and Crawl all route through it, so cross-site crawling works on any static host with no server. The proxy sees every requested URL, so use one you trust or your own.
- Browsers block cross-origin fetches without CORS, so on a static host **Import** and **Crawl** only work same-origin or when the site sends CORS headers — unless a CORS proxy is set. When Import is blocked the tool opens the **Paste sitemap XML** box automatically; **Upload .xml** and paste always work. Host with the bundled `server.js` to make Import/Crawl work for any site.
- Accepts full URLs or bare domains (auto-prefixed with `https://`); rejects non-HTTP(S) schemes and malformed lines
- Deduplicates URLs, strips fragments, ignores `#` comment lines, and reports how many lines were skipped
- Per-sitemap options: `changefreq`, `priority` (clamped to 0–1), and optional `lastmod` date
- XML-escapes `&`, `<`, `>`, quotes, and apostrophes in URLs; copy the result or download it as `sitemap.xml`
- Supports Ctrl/Cmd+Enter to generate

### JSON Formatter
- Indentation options: 2 spaces, 4 spaces, tabs
- Parsing and pretty-printing run through a Web Worker (main-thread fallback) so multi-MB payloads don't freeze the tab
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
- Rates are cached per base currency, persisted to IndexedDB for 24 hours (shown as **Cached rates** on the next visit), and the rate note shows the unit rate and last update date
- **Offline fallback**: if the network is unavailable and nothing is cached, ~95 built-in currencies with approximate rates keep the tool usable, clearly labelled "Offline estimate"

### Hash & Checksum (with Bcrypt)
- MD5, SHA-1, SHA-256/384/512, SHA-3-256/384/512, HMAC and CRC32 for text or files, all in-browser
- **Bcrypt** mode hashes passwords with a configurable cost (4–15) or a supplied 22-character salt, and can verify an existing `$2a$`/`$2b$`/`$2y$` hash
- Hashing and Bcrypt run in a Web Worker (main-thread fallback), keeping the UI responsive on large inputs and high costs
- Optional salt/hash input accepts a raw 22-character bcrypt salt or a full `$2b$10$…` salt prefix; verification reports Match/No match with the cost
- Passwords longer than 72 UTF-8 bytes are flagged because Bcrypt truncates them
- Engine: vendored `bcrypt.js` UMD build (BSD-3-Clause, license header retained), no CDN or network calls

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

### Unicode & Text Forensics
- **Invisible Character Detector** scans zero-width spaces/joiners, bidi marks, BOMs, variation selectors, tag characters and other format controls, listing code point, name and context.
- **Zero-Width Remover** has independent toggles for zero-width characters, bidi controls, BOM and soft hyphen, reports how many code points were removed, and copies the cleaned text.
- **Confusable Detector** maps common Cyrillic/Greek lookalikes, NFKC compatibility characters (e.g. `①` → `1`) and mixed Latin/Cyrillic or Latin/Greek words, and shows a normalized skeleton.
- **Bidi Attack Detector** recognises `LRE/RLE/LRO/RLO`, isolates and marks, checks embedding/isolate balance, escapes every control, and marks overrides or unbalanced controls as high risk.
- **Mojibake Repair** converts each character back to its Windows-1252 byte, decodes as strict UTF-8, and repeats up to three passes; unchanged text is reported as clean.
- **Encoding Forensics** parses hex with spaces, `0x`, `\x` or no separators, detects UTF-8/UTF-16/UTF-32 BOMs, uses null-byte and strict-UTF-8 heuristics, and previews the decoded text.
- **Newline Detector** counts CRLF, LF, CR, U+2028, U+2029 and NEL, warns on mixed endings, and converts to LF or CRLF. Use **Load file** for exact CRLF detection, because browser textareas normalize pasted text to LF.

### Code & Dependencies
- **Git Conflict Visualizer** parses `<<<<<<<`, `|||||||`, `=======` and `>>>>>>>` blocks, displays ours/base/theirs side by side, flags malformed blocks, and **Keep Ours** / **Keep Theirs** collapse the file and copy the result.
- **SemVer Checker** supports exact versions, `^`, `~`, `>=`, `<=`, `>`, `<`, `x`/`*`, hyphen ranges and `||` alternatives, with correct prerelease ordering (`1.0.0-alpha < 1.0.0`).
- **License Compatibility** takes your project license plus one `LICENSE [name]` per line and returns `ok`, `warn` or `error` with a short explanation (permissive, weak copyleft, strong copyleft, GPL-2.0/GPL-3.0 conflict).

### Time & Date
- **DST Transition Inspector** uses the browser's `Intl` time-zone data, scans the year in 6-hour steps and binary-searches each change to the second, then lists local time and offset changes.
- **Leap Second Reference** includes all 27 leap seconds from 1972-06-30 to 2016-12-31, validates `23:59:60` UTC, reports TAI-UTC after each insertion, and notes that POSIX time ignores leap seconds.

### Binary & Numbers
- **Float Precision Inspector** reports ULP, `Number.EPSILON`, safe-integer status, string round-trip, JSON form and the `0.1 + 0.2` drift.
- **IEEE 754 Visualizer** accepts a number, `0x…` or `0b…`, detects 32- vs 64-bit input, and shows sign/exponent/mantissa with colored bits and a class (normal, subnormal, zero, infinity, NaN).
- **Endianness Converter** accepts auto/hex/decimal/binary input at 8/16/32/64-bit width and shows BE/LE bytes, hex, unsigned, two's-complement signed and binary forms.

### JSON Analysis
- **Structural Diff** compares types, keys and array lengths while ignoring scalar values, so it answers "is the same shape there?" rather than "are the values equal?".
- **Semantic Diff** walks both documents in parallel and reports added, removed, type and value changes; `1` and `1.0`, and re-ordered object keys, are treated as equal.
- **Circular Reference Scanner** collects every `$ref`, resolves local pointers, and follows `$ref → $ref` chains to report cycles (`#/a → #/b → #/a`) plus unresolvable or external targets. Plain JSON cannot be circular, so cycles are expressed through `$ref`.
- **Duplicate Key Detector** parses with a duplicate-preserving parser (the standard `JSON.parse` keeps only the last value) and shows the dropped and kept values side by side.
- **Depth Analyzer** reports max depth, a node count per level and the paths that sit at the deepest level.
- **Complexity Analyzer** scores `nodes + 3×objects + 2×arrays + 2×depth + keys` and lists fan-out statistics.

### JSON Query & Patch
- **JSONPath Debugger** supports `$`, `.name`, `['name']`, `[n]`, `[*]`, `..name` and `[?(@.price < 10)]` filters, returning matches with their type and value.
- **JMESPath Playground** supports paths, `[*]` projections, `[?…]` filters, the `|` pipe, multi-select list/hash, comparison and logical operators, plus `length`, `keys`, `values`, `sort`, `reverse`, `sum`, `min`, `max`, `flatten`, `contains`, `starts_with`, `ends_with`, `type` and `not_null`.
- **JSON Pointer Explorer** resolves an RFC 6901 pointer, shows the resolved value and its type, and lists child pointers you can click to drill down.
- **JSON Patch Generator** emits RFC 6902 `add` / `remove` / `replace` operations between a source and a target, with a copy button.
- **JSON Merge Patch** applies an RFC 7396 patch (deleting keys set to `null`) or computes the minimal merge patch between two documents.

### JSON Schema & Refs
- **Schema Compatibility** diffs two schemas and classifies each finding as breaking (required added, type narrowed, enum values dropped, bounds tightened, pattern added), warning (e.g. `additionalProperties` now `false`) or info (relaxing changes). It also lists keywords unknown to the selected draft.
- **Schema Migration** converts between draft-04, draft-07 and 2020-12 in both directions: `id` ↔ `$id`, boolean ↔ numeric `exclusiveMinimum`/`Maximum`, `definitions` ↔ `$defs`, `dependencies` ↔ `dependentRequired`/`dependentSchemas`, and tuple `items` ↔ `prefixItems` + `items`.
- **Reference Resolver** classifies each `$ref` as local, registry or external, resolves it against an optional URI registry, and can inline all references while marking cycles and unresolved targets.

### JSON Views
- **Tree View** renders the document as nested `<details>` elements with type badges, entry counts and a total node count.
- **Grid View** auto-detects an array of records and renders a table of their keys, or flattens any document into path/type/value rows (first 2000 rows shown).
- **Graph View** lays the document out as a tidy tree in a deterministic SVG (leaf-driven y positions, cubic edge curves) and caps large documents at 250 nodes with a truncation notice.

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
| Hash & Checksum | Algorithm Bcrypt, `abc`, cost 6 | A 60-character `$2b$06$…` hash; Verify reports "Match" |
| JSON Schema | Schema with `required`/`type` + data | "Valid" or a list of errors with paths |
| Sitemap Generator | `https://example.com/` + `example.com/about` | `sitemap.xml` with two `<loc>` entries and status "2 URLs" |
| Sitemap Import | A `sitemap.xml` URL, uploaded file, or pasted XML | Page URLs loaded into the list and status "N URLs imported" |
| Sitemap Auto-discover | `https://example.com/` (site with robots.txt or /sitemap.xml) | Page URLs loaded and status "N URLs from sitemap" |
| Sitemap Crawl | A site URL (or a sitemap URL, which maps to the site root) + Max pages | Same-origin links discovered and status "N links · X pages crawled" |
| Invisible Detector | `Hello\u200Bworld` | Status "1 found" with ZWSP name |
| Zero-Width Remover | Text containing ZWSP/BOM/RLO | Cleaned output and "Removed N" |
| Confusable Detector | `pаypal` (Cyrillic `а`) | Mixed-script warning and skeleton `paypal` |
| Bidi Detector | Text containing `\u202E` | Status "High risk" and escaped view |
| Mojibake Repair | `CafÃ©` | Repaired to `Café` |
| Encoding Forensics | `ff fe 48 00 69 00` | UTF-16LE, preview "Hi" |
| Newline Detector | Upload a CRLF file | "CRLF (Windows)", CRLF count |
| Git Conflict | Ours/base/theirs markers | One block, then "Keep Ours" resolution |
| SemVer Checker | `1.4.2` + `^1.2.0` | "Satisfied" |
| License Compatibility | MIT project + `GPL-3.0 dep` | Review verdict |
| DST Inspector | America/New_York, 2026 | "2 transitions" |
| Leap Second | `2016-12-31T23:59:60Z` | Insertion instant, TAI-UTC 37 |
| Float Inspector | `0.1` | ULP and `0.30000000000000004` |
| IEEE 754 | `0x3f800000` | 32-bit normal, value 1 |
| Endianness | `0x12345678`, 32-bit | BE `12 34 56 78`, LE `78 56 34 12` |
| Structural Diff | `{"a":{"b":1}}` vs `{"a":{"b":"x"}}` | Type difference at `/a/b` |
| Semantic Diff | `{"a":1,"b":2}` vs `{"b":2,"a":1}` | Status "Semantically equal" |
| Circular Reference | `{"a":{"$ref":"#/b"},"b":{"$ref":"#/a"}}` | Cycle chain `#/b → #/a → #/b` |
| Duplicate Keys | `{"a":1,"a":2}` | One duplicate row, last value kept |
| Depth Analyzer | `{"a":{"b":{"c":1}}}` | Max depth 3 |
| Complexity Analyzer | `{"a":1,"b":[1,2,3],"c":{"d":"x"}}` | Score status and metric table |
| JSONPath Debugger | `$.users[?(@.age > 30)].name` | "1 match" with the name |
| JMESPath Playground | `users[?age > 30].name` | Array with the matching name |
| Pointer Explorer | `/a/b/1` | "Resolved number" plus clickable children |
| Patch Generator | `{"a":1,"b":2}` → `{"a":1,"c":3}` | Two ops: `remove /b`, `add /c` |
| Merge Patch | base `{"a":1,"b":2}` + `{"b":null,"c":3}` | `{"a":1,"c":3}` |
| Schema Compatibility | Required key added, type narrowed | Breaking findings with paths |
| Schema Migration | draft-04 schema → 2020-12 | `$defs`, `dependentRequired`, `prefixItems` |
| Reference Resolver | Local + registry `$ref` | "2 resolved · 0 unresolved" |
| JSON Tree | `{"a":1,"b":{"c":[1,2]}}` | 6 nodes, 3 expandable branches |
| JSON Grid | `[{"id":1,"name":"a"},{"id":2,"name":"b"}]` | Two rows, `id`/`name` columns |
| JSON Graph | `{"a":1,"b":{"c":2}}` | SVG with 4 nodes |
| Crawl Server | `node server.js`, then crawl a local site | `/api/crawl` returns JSON URLs; static files served |
| DNS Lookup | `example.com`, TXT, Both | SPF records from Google and Cloudflare |
| DNS Diff | `v=spf1 include:a.test ~all` vs `v=spf1 include:b.test -all` | Changed SPF, mechanism diff |
| Email Auth | `v=DMARC1; p=reject; rua=…` | Policy reject, alignment checks |
| Certificate Inspector | Paste a PEM certificate | Subject, SANs, key size, fingerprints |
| Certificate Chain | Leaf + intermediate + root PEM | Each link verified, "Complete chain" |
| TLS Handshake | Host `example.com`, server running | TLS 1.3, cipher, certificate chain |
| Protocol Inspector | HTTP/2 SETTINGS/PING hex capture | Frame list with settings and flags |
| Redirect Chain | `curl -I -L` capture, or live via server | Hop list, final URL, warnings |

---

## 🩺 Deployment Diagnostics

Open **`diagnostics.html`** next to the app (for example `https://sonimesh.github.io/jsontools/diagnostics.html` or `http://localhost:8000/diagnostics.html`). It checks the served tool count, every Phase 2 script, Web Crypto, DNS-over-HTTPS reachability and the `/api` backend, then offers a copyable report.

- **TLS Handshake** works on any host: it tries your Server URL, falls back to the hosted API (`devtools-gamma.vercel.app`), and finally shows the last cached handshake when no backend exists — genuine connection errors are always surfaced. **Redirect-follow** also works anywhere (Server URL first, then the hosted API fallback). The remaining `/api/*` features such as crawling need the bundled server (`node server.js`); they cannot run on GitHub Pages.
- **DNS Lookup**, **Email Auth**, **Certificate Inspector**, **Certificate Chain** and **Protocol Inspector** work fully client-side (DNS needs network access to a public DoH resolver). DNS Lookup retries the other resolver automatically when the selected one fails and caches responses for 60 seconds.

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

`bcryptEngine.js` is the vendored UMD build of [bcrypt.js](https://github.com/dcodeIO/bcrypt.js) and remains under its BSD-3-Clause license; the copyright and license text are retained in the file header.
