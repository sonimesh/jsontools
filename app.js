// Tab Navigation Logic
let appInitialized = false;

function storageGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
}

function storageSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* storage blocked */ }
}

// Visible error reporter — shows JS errors on screen so mobile users
// can see what went wrong instead of a blank page.
let errorEl = null;
function showError(message) {
    if (!errorEl) {
        errorEl = document.createElement('div');
        errorEl.id = '__dbg-error';
        errorEl.style.cssText = 'position:fixed;inset:10px;z-index:99999;background:#ef4444;color:#fff;padding:12px;font-family:monospace;font-size:13px;line-height:1.5;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,0.35);max-height:50vh;overflow:auto;white-space:pre-wrap';
        document.body.appendChild(errorEl);
    }
    errorEl.textContent = message;
    errorEl.style.display = 'block';
}

window.onerror = function (message, source, lineno, colno, error) {
    var stack = error && error.stack ? error.stack.split('\n').slice(0, 4).join('\n') : '';
    showError('JS Error: ' + message + '\n' + (source || '') + ':' + (lineno || '') + ':' + (colno || '') + '\n' + stack);
    return false;
};
window.addEventListener('unhandledrejection', function (e) {
    showError('Unhandled rejection: ' + (e.reason && (e.reason.stack || e.reason.message) || String(e.reason)));
    return false;
});

function initApp() {
    if (appInitialized) return;
    appInitialized = true;
    const navButtons = document.querySelectorAll('.nav-btn[data-tab]');
    const tabPanes = document.querySelectorAll('.tab-pane');

    document.querySelectorAll('details').forEach((details) => {
        details.open = false;
    });

    function showTool(tabId) {
        let match = null;
        navButtons.forEach((b) => {
            if (b.getAttribute('data-tab') === tabId) match = b;
        });
        if (!match) return false;

        navButtons.forEach(b => {
            b.classList.remove('active');
            b.removeAttribute('aria-current');
        });
        tabPanes.forEach(t => t.classList.remove('active'));

        match.classList.add('active');
        match.setAttribute('aria-current', 'page');
        const targetPane = document.getElementById(tabId);
        if (targetPane) targetPane.classList.add('active');

        // Remember the active tool in the URL so a reload (pull-to-refresh,
        // browser gesture) returns to the same tool instead of the first one.
        try {
            if (window.history && window.history.replaceState) {
                window.history.replaceState(null, '', '#' + tabId);
            }
        } catch (e) { /* restricted context */ }

        // Reset shared scroll containers so a shorter tool never opens at a
        // stale scroll offset (which looks like a blank page on mobile).
        const main = document.querySelector('.main-content');
        if (main) main.scrollTop = 0;
        [document.scrollingElement, document.documentElement, document.body].forEach((el) => {
            if (el) el.scrollTop = 0;
        });
        return true;
    }

    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            showTool(btn.getAttribute('data-tab'));
        });
    });

    // Deep links: ?tool=<id> or #<id>
    const params = new URLSearchParams(window.location.search);
    const deepLink = params.get('tool') || (window.location.hash ? window.location.hash.slice(1) : '');
    if (deepLink) showTool(deepLink);

    // ===== Category submenus (expand/collapse, persisted) =====
    document.querySelectorAll('.nav-cat-btn').forEach(catBtn => {
        const submenu = document.getElementById(catBtn.getAttribute('aria-controls'));
        if (!submenu) return;
        const storageKey = 'cat-' + catBtn.getAttribute('data-category');
        if (storageGet(storageKey) === 'expanded') {
            submenu.classList.remove('is-collapsed');
            catBtn.setAttribute('aria-expanded', 'true');
        } else {
            submenu.classList.add('is-collapsed');
            catBtn.setAttribute('aria-expanded', 'false');
        }
        catBtn.addEventListener('click', () => {
            const collapsed = submenu.classList.toggle('is-collapsed');
            catBtn.setAttribute('aria-expanded', String(!collapsed));
            storageSet(storageKey, collapsed ? 'collapsed' : 'expanded');
        });
    });

    // Deep links reveal their category; normal loads keep every category closed.
    const activeBtn = document.querySelector('.nav-btn[data-tab].active');
    if (deepLink && activeBtn) {
        const parentSub = activeBtn.closest('.nav-submenu');
        if (parentSub && parentSub.classList.contains('is-collapsed')) {
            parentSub.classList.remove('is-collapsed');
            const catBtn = parentSub.parentElement.querySelector('.nav-cat-btn');
            if (catBtn) catBtn.setAttribute('aria-expanded', 'true');
        }
    }

    // ===== Global Theme Engine (LocalStorage Persistence) =====
    const themeBtnDark = document.getElementById('btn-theme-dark');
    const themeBtnLight = document.getElementById('btn-theme-light');
    if (themeBtnDark && themeBtnLight) {
        const rootBase = document.documentElement;
        let isLight = storageGet('theme') === 'light';

        if (isLight) rootBase.classList.add('light-theme');

        themeBtnDark.addEventListener('click', () => {
            rootBase.classList.remove('light-theme');
            storageSet('theme', 'dark');
        });
        themeBtnLight.addEventListener('click', () => {
            rootBase.classList.add('light-theme');
            storageSet('theme', 'light');
        });
    }

    // ===== Expandable / Collapsible Sidebar Menu =====
    const btnToggleMenu = document.getElementById('btn-toggle-menu');
    const btnCloseMenu = document.getElementById('btn-close-menu');
    const btnCollapseRail = document.getElementById('btn-collapse-rail');
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');

    // --- Mobile: off-canvas drawer ---
    function openMenu() {
        if (!sidebar) return;
        sidebar.classList.add('open');
        if (backdrop) backdrop.hidden = false;
        document.body.classList.add('menu-open');
        if (btnToggleMenu) btnToggleMenu.setAttribute('aria-expanded', 'true');
    }
    function closeMenu() {
        if (!sidebar) return;
        sidebar.classList.remove('open');
        if (backdrop) backdrop.hidden = true;
        document.body.classList.remove('menu-open');
        if (btnToggleMenu) btnToggleMenu.setAttribute('aria-expanded', 'false');
    }
    function toggleMenu() {
        if (!sidebar) return;
        sidebar.classList.contains('open') ? closeMenu() : openMenu();
    }

    if (btnToggleMenu) btnToggleMenu.addEventListener('click', toggleMenu);
    if (btnCloseMenu) btnCloseMenu.addEventListener('click', closeMenu);
    if (backdrop) backdrop.addEventListener('click', closeMenu);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeMenu();
    });

    // Close drawer when a nav item is selected (mobile only)
    document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
            if (window.innerWidth <= 768) closeMenu();
        });
    });

    // --- Desktop: collapse to icon rail (persisted) ---
    if (sidebar && storageGet('sidebar-collapsed') === 'true') {
        sidebar.classList.add('sidebar-collapsed');
    }
    if (btnCollapseRail && sidebar) {
        btnCollapseRail.addEventListener('click', () => {
            sidebar.classList.toggle('sidebar-collapsed');
            const collapsed = sidebar.classList.contains('sidebar-collapsed');
            storageSet('sidebar-collapsed', collapsed);
            btnCollapseRail.title = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
            btnCollapseRail.setAttribute('aria-label', btnCollapseRail.title);
        });
        // Sync icon title on load
        if (sidebar.classList.contains('sidebar-collapsed')) {
            btnCollapseRail.title = 'Expand sidebar';
            btnCollapseRail.setAttribute('aria-label', 'Expand sidebar');
        }
    }

    // ===== Pull-to-refresh (touch devices) =====
    if ('ontouchstart' in window && window.fetch) {
        const main = document.querySelector('.main-content');
        const indicator = document.createElement('div');
        indicator.className = 'pull-refresh';
        indicator.textContent = 'Pull to refresh';
        document.body.appendChild(indicator);

        const REFRESH_AT = 55;
        let startY = null;
        let distance = 0;

        function atTop() {
            return (window.scrollY || 0) <= 0 && (!main || main.scrollTop <= 0);
        }

        document.addEventListener('touchstart', (event) => {
            if (!atTop() || event.touches.length !== 1) {
                startY = null;
                return;
            }
            const target = event.target;
            if (target && target.closest && target.closest('input,textarea,select,button,summary')) {
                startY = null;
                return;
            }
            startY = event.touches[0].clientY;
            distance = 0;
            indicator.classList.remove('visible');
        }, { passive: true });

        document.addEventListener('touchmove', (event) => {
            if (startY === null) return;
            const dy = event.touches[0].clientY - startY;
            if (dy <= 0 || !atTop()) {
                distance = 0;
                indicator.classList.remove('visible');
                if (dy < 0) startY = null;
                return;
            }
            distance = Math.min(90, dy * 0.5);
            indicator.textContent = distance >= REFRESH_AT ? 'Release to refresh' : 'Pull to refresh';
            indicator.style.transform = 'translate(-50%, ' + (distance - 56) + 'px)';
            indicator.classList.toggle('visible', distance > 8);
            if (distance > 8) event.preventDefault();
        }, { passive: false });

        function finishPull() {
            if (startY === null) return;
            const shouldRefresh = distance >= REFRESH_AT;
            startY = null;
            distance = 0;
            indicator.classList.remove('visible');
            indicator.style.transform = '';
            if (shouldRefresh) {
                indicator.textContent = 'Refreshing…';
                indicator.style.transform = 'translate(-50%, 8px)';
                indicator.classList.add('visible');
                window.location.reload();
            }
        }

        document.addEventListener('touchend', finishPull, { passive: true });
        document.addEventListener('touchcancel', finishPull, { passive: true });
    }

    // ===== Service worker (offline app shell) =====
    if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
        navigator.serviceWorker.register('sw.js').catch(function () { /* restricted context */ });
    }

    // ===== Never leave the main area empty =====
    if (!document.querySelector('.tab-pane.active')) {
        const first = document.querySelector('.nav-btn[data-tab]');
        if (first) showTool(first.getAttribute('data-tab'));
    }
}

if (document.readyState === 'loading' && !document.getElementById('sidebar')) {
    document.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
    initApp();
}

// Common UI Utilities
const UIUtils = {
    escapeHtml: (str) => {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    },

    updateStatus: (elementId, message, type) => {
        const el = document.getElementById(elementId);
        if (!el) return;
        el.textContent = message;
        
        // Remove all status classes
        el.className = 'status-badge';
        
        // Add new class if needed
        if (type === 'valid') el.classList.add('status-valid');
        else if (type === 'invalid') el.classList.add('status-invalid');
        else if (type === 'repaired') el.classList.add('status-repaired');
    },

    showError: (containerId, messageId, message) => {
        const container = document.getElementById(containerId);
        const msgEl = document.getElementById(messageId);
        if (container && msgEl) {
            msgEl.textContent = message;
            container.classList.remove('hidden');
        }
    },

    hideError: (containerId) => {
        const container = document.getElementById(containerId);
        if (container) {
            container.classList.add('hidden');
        }
    },

    copyToClipboard: async (text, btnElement) => {
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            // Visual feedback on button
            const originalHTML = btnElement.innerHTML;
            btnElement.innerHTML = `<svg viewBox="0 0 24 24" fill="none" class="text-green-500" stroke="var(--accent-success)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"></path></svg>`;
            setTimeout(() => {
                btnElement.innerHTML = originalHTML;
            }, 2000);
        } catch (err) {
            console.error('Failed to copy text: ', err);
            alert('Failed to copy. Please copy manually.');
        }
    },

    // Shared JSON syntax highlighter (single source of truth)
    syntaxHighlight: (json) => {
        json = json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return json.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, function (match) {
            let cls = 'json-number';
            if (/^"/.test(match)) {
                if (/:$/.test(match)) {
                    cls = 'json-key';
                } else {
                    cls = 'json-string';
                }
            } else if (/true|false/.test(match)) {
                cls = 'json-boolean';
            } else if (/null/.test(match)) {
                cls = 'json-null';
            }
            return '<span class="' + cls + '">' + match + '</span>';
        });
    }
};

