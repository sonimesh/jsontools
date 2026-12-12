// Tab Navigation Logic
document.addEventListener('DOMContentLoaded', () => {
    const navButtons = document.querySelectorAll('.nav-btn[data-tab]');
    const tabPanes = document.querySelectorAll('.tab-pane');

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
        if (localStorage.getItem(storageKey) === 'collapsed') {
            submenu.classList.add('is-collapsed');
            catBtn.setAttribute('aria-expanded', 'false');
        }
        catBtn.addEventListener('click', () => {
            const collapsed = submenu.classList.toggle('is-collapsed');
            catBtn.setAttribute('aria-expanded', String(!collapsed));
            localStorage.setItem(storageKey, collapsed ? 'collapsed' : 'expanded');
        });
    });

    // Ensure the category containing the active tool is expanded (on load)
    const activeBtn = document.querySelector('.nav-btn[data-tab].active');
    if (activeBtn) {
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
        let isLight = localStorage.getItem('theme') === 'light';

        if (isLight) rootBase.classList.add('light-theme');

        themeBtnDark.addEventListener('click', () => {
            rootBase.classList.remove('light-theme');
            localStorage.setItem('theme', 'dark');
        });
        themeBtnLight.addEventListener('click', () => {
            rootBase.classList.add('light-theme');
            localStorage.setItem('theme', 'light');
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
    if (sidebar && localStorage.getItem('sidebar-collapsed') === 'true') {
        sidebar.classList.add('sidebar-collapsed');
    }
    if (btnCollapseRail && sidebar) {
        btnCollapseRail.addEventListener('click', () => {
            sidebar.classList.toggle('sidebar-collapsed');
            const collapsed = sidebar.classList.contains('sidebar-collapsed');
            localStorage.setItem('sidebar-collapsed', collapsed);
            btnCollapseRail.title = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
            btnCollapseRail.setAttribute('aria-label', btnCollapseRail.title);
        });
        // Sync icon title on load
        if (sidebar.classList.contains('sidebar-collapsed')) {
            btnCollapseRail.title = 'Expand sidebar';
            btnCollapseRail.setAttribute('aria-label', 'Expand sidebar');
        }
    }
});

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

