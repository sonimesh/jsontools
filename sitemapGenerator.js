/* Sitemap Generator — builds an XML sitemap from a list of URLs, fully client-side */
document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('sitemap-input');
    const output = document.getElementById('sitemap-output');
    const statusEl = document.getElementById('sitemap-status');
    const freqEl = document.getElementById('sitemap-changefreq');
    const priorityEl = document.getElementById('sitemap-priority');
    const lastmodEl = document.getElementById('sitemap-lastmod');
    const generateBtn = document.getElementById('btn-sitemap-generate');
    const clearBtn = document.getElementById('btn-sitemap-clear');
    const copyBtn = document.getElementById('btn-sitemap-copy');
    const downloadBtn = document.getElementById('btn-sitemap-download');

    if (!input || !output || !statusEl || !generateBtn) return;

    const FREQS = ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'];
    const EMPTY = '—';

    function setStatus(message, type) {
        statusEl.textContent = message;
        statusEl.className = 'status-badge';
        if (type === 'valid') statusEl.classList.add('status-valid');
        else if (type === 'invalid') statusEl.classList.add('status-invalid');
        else if (type === 'repaired') statusEl.classList.add('status-repaired');
    }

    function escapeXml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    function normalizeUrl(raw) {
        let value = raw.trim();
        if (!value) return null;

        const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);
        if (!hasScheme) {
            if (!/^[^\s/]+\.[^\s/]+/.test(value)) return null;
            value = 'https://' + value;
        }

        let parsed;
        try {
            parsed = new URL(value);
        } catch (err) {
            return null;
        }

        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
        if (!parsed.hostname) return null;

        parsed.hash = '';
        return parsed.href;
    }

    function buildSitemap(urls, freq, priority, lastmod) {
        const priorityText = priority.toFixed(1);
        const parts = [];
        parts.push('<?xml version="1.0" encoding="UTF-8"?>');
        parts.push('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
        urls.forEach((url) => {
            parts.push('  <url>');
            parts.push('    <loc>' + escapeXml(url) + '</loc>');
            if (lastmod) parts.push('    <lastmod>' + escapeXml(lastmod) + '</lastmod>');
            parts.push('    <changefreq>' + freq + '</changefreq>');
            parts.push('    <priority>' + priorityText + '</priority>');
            parts.push('  </url>');
        });
        parts.push('</urlset>');
        return parts.join('\n');
    }

    function generate() {
        const lines = input.value.split(/\r?\n/);
        const urls = [];
        const seen = new Set();
        let skipped = 0;

        lines.forEach((line) => {
            const raw = line.trim();
            if (!raw || raw.charAt(0) === '#') return;
            const normalized = normalizeUrl(raw);
            if (!normalized) {
                skipped++;
                return;
            }
            if (seen.has(normalized)) return;
            seen.add(normalized);
            urls.push(normalized);
        });

        if (urls.length === 0) {
            output.textContent = EMPTY;
            setStatus(skipped > 0 ? 'No valid URLs' : 'Awaiting Input', 'invalid');
            return;
        }

        const freq = FREQS.indexOf(freqEl.value) !== -1 ? freqEl.value : 'weekly';
        let priority = parseFloat(priorityEl.value);
        if (!isFinite(priority)) priority = 0.5;
        priority = Math.max(0, Math.min(1, priority));
        const lastmod = lastmodEl && lastmodEl.value ? lastmodEl.value : '';

        output.textContent = buildSitemap(urls, freq, priority, lastmod);

        const noun = urls.length === 1 ? 'URL' : 'URLs';
        if (skipped > 0) {
            setStatus(urls.length + ' ' + noun + ' · ' + skipped + ' skipped', 'repaired');
        } else {
            setStatus(urls.length + ' ' + noun, 'valid');
        }
    }

    function clearAll() {
        input.value = '';
        output.textContent = EMPTY;
        setStatus('Awaiting Input', '');
        input.focus();
    }

    function copyOutput() {
        const text = output.textContent;
        if (!text || text === EMPTY) return;
        if (typeof UIUtils !== 'undefined' && UIUtils.copyToClipboard) {
            UIUtils.copyToClipboard(text, copyBtn);
        }
    }

    function downloadSitemap() {
        const text = output.textContent;
        if (!text || text === EMPTY) return;
        if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return;

        const blob = new Blob([text], { type: 'application/xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'sitemap.xml';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => {
            try { URL.revokeObjectURL(url); } catch (err) { /* ignore */ }
        }, 1000);
    }

    generateBtn.addEventListener('click', generate);
    if (clearBtn) clearBtn.addEventListener('click', clearAll);
    if (copyBtn) copyBtn.addEventListener('click', copyOutput);
    if (downloadBtn) downloadBtn.addEventListener('click', downloadSitemap);

    input.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            generate();
        }
    });
});
