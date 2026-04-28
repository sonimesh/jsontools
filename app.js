// Tab Navigation Logic
document.addEventListener('DOMContentLoaded', () => {
    const navButtons = document.querySelectorAll('.nav-btn[data-tab]');
    const tabPanes = document.querySelectorAll('.tab-pane');

    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active class and aria-selected from all buttons and tabs
            navButtons.forEach(b => {
                b.classList.remove('active');
                b.setAttribute('aria-selected', 'false');
            });
            tabPanes.forEach(t => t.classList.remove('active'));

            // Add active class to clicked button
            btn.classList.add('active');
            btn.setAttribute('aria-selected', 'true');

            // Show corresponding tab pane
            const targetId = btn.getAttribute('data-tab');
            const targetPane = document.getElementById(targetId);
            if (targetPane) {
                targetPane.classList.add('active');
            }
        });
    });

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

