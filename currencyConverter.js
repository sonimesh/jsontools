// Currency Converter Logic — live rates via the free fawazahmed0 currency-api,
// with a built-in offline fallback so the tool still works without network access.
// The from/to pickers are searchable comboboxes (type to filter by code or name).
document.addEventListener('DOMContentLoaded', () => {
    const amountInput = document.getElementById('currency-amount');
    const fromHidden = document.getElementById('currency-from');
    const toHidden = document.getElementById('currency-to');
    const resultEl = document.getElementById('currency-result');
    const rateNote = document.getElementById('currency-rate-note');
    const swapBtn = document.getElementById('btn-currency-swap');
    if (!amountInput || !fromHidden || !toHidden || !resultEl) return;

    const LIST_ENDPOINTS = [
        'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies.json',
        'https://latest.currency-api.pages.dev/v1/currencies.json'
    ];
    const rateEndpoints = (code) => [
        `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${code}.json`,
        `https://latest.currency-api.pages.dev/v1/currencies/${code}.json`
    ];

    // code: [display name, approximate units per 1 USD] — used when offline.
    const FALLBACK_TABLE = {
        usd: ['United States Dollar', 1], eur: ['Euro', 0.92], gbp: ['British Pound', 0.79],
        jpy: ['Japanese Yen', 157], cny: ['Chinese Yuan', 7.25], inr: ['Indian Rupee', 83.5],
        aud: ['Australian Dollar', 1.5], cad: ['Canadian Dollar', 1.37], chf: ['Swiss Franc', 0.89],
        hkd: ['Hong Kong Dollar', 7.81], sgd: ['Singapore Dollar', 1.35], nzd: ['New Zealand Dollar', 1.64],
        krw: ['South Korean Won', 1380], sek: ['Swedish Krona', 10.5], nok: ['Norwegian Krone', 10.7],
        dkk: ['Danish Krone', 6.87], pln: ['Polish Zloty', 3.95], czk: ['Czech Koruna', 23.2],
        huf: ['Hungarian Forint', 355], ron: ['Romanian Leu', 4.58], bgn: ['Bulgarian Lev', 1.8],
        rub: ['Russian Ruble', 89], try: ['Turkish Lira', 32.5], brl: ['Brazilian Real', 5.4],
        mxn: ['Mexican Peso', 18], ars: ['Argentine Peso', 900], clp: ['Chilean Peso', 950],
        cop: ['Colombian Peso', 4000], pen: ['Peruvian Sol', 3.75], zar: ['South African Rand', 18.3],
        egp: ['Egyptian Pound', 48], ngn: ['Nigerian Naira', 1500], kes: ['Kenyan Shilling', 130],
        ghs: ['Ghanaian Cedi', 15], mad: ['Moroccan Dirham', 10], aed: ['UAE Dirham', 3.6725],
        sar: ['Saudi Riyal', 3.75], qar: ['Qatari Riyal', 3.64], kwd: ['Kuwaiti Dinar', 0.307],
        bhd: ['Bahraini Dinar', 0.376], omr: ['Omani Rial', 0.3845], ils: ['Israeli New Shekel', 3.7],
        jod: ['Jordanian Dinar', 0.709], pkr: ['Pakistani Rupee', 278], bdt: ['Bangladeshi Taka', 117],
        lkr: ['Sri Lankan Rupee', 300], npr: ['Nepalese Rupee', 133], thb: ['Thai Baht', 36.5],
        vnd: ['Vietnamese Dong', 25400], idr: ['Indonesian Rupiah', 16200], myr: ['Malaysian Ringgit', 4.7],
        php: ['Philippine Peso', 58], twd: ['New Taiwan Dollar', 32.3], isk: ['Icelandic Krona', 138],
        uah: ['Ukrainian Hryvnia', 41], kzt: ['Kazakhstani Tenge', 470], uzs: ['Uzbekistani Som', 12600],
        byn: ['Belarusian Ruble', 3.27], rsd: ['Serbian Dinar', 108], mop: ['Macanese Pataca', 8.05],
        bnd: ['Brunei Dollar', 1.35], khr: ['Cambodian Riel', 4100], lak: ['Lao Kip', 21000],
        mnt: ['Mongolian Tugrik', 3400], kgs: ['Kyrgyzstani Som', 89], afn: ['Afghan Afghani', 71],
        iqd: ['Iraqi Dinar', 1310], mmk: ['Myanmar Kyat', 2100], mzn: ['Mozambican Metical', 64],
        zmw: ['Zambian Kwacha', 27], bwp: ['Botswana Pula', 13.6], mur: ['Mauritian Rupee', 46],
        mvr: ['Maldivian Rufiyaa', 15.4], fjd: ['Fijian Dollar', 2.25], pgk: ['Papua New Guinean Kina', 3.9],
        xaf: ['Central African CFA Franc', 600], xof: ['West African CFA Franc', 600],
        xcd: ['East Caribbean Dollar', 2.7], jmd: ['Jamaican Dollar', 156], ttd: ['Trinidad & Tobago Dollar', 6.8],
        dop: ['Dominican Peso', 59], gtq: ['Guatemalan Quetzal', 7.8], crc: ['Costa Rican Colon', 520],
        pab: ['Panamanian Balboa', 1], uyu: ['Uruguayan Peso', 40], pyg: ['Paraguayan Guarani', 7500],
        bob: ['Bolivian Boliviano', 6.9], ves: ['Venezuelan Bolivar', 36], ang: ['Netherlands Antillean Guilder', 1.79],
        bsd: ['Bahamian Dollar', 1], bbd: ['Barbadian Dollar', 2], bzd: ['Belize Dollar', 2],
        kyd: ['Cayman Islands Dollar', 0.83], gyd: ['Guyanese Dollar', 209], srd: ['Surinamese Dollar', 34]
    };

    const ratesCache = new Map(); // fromCode -> { rates, date, source }
    const state = { currencies: [] };

    async function fetchJSON(urls) {
        if (typeof fetch !== 'function') return null;
        for (const url of urls) {
            const controller = typeof AbortController === 'function' ? new AbortController() : null;
            const timer = controller ? setTimeout(() => controller.abort(), 7000) : null;
            try {
                const res = await fetch(url, controller ? { signal: controller.signal, cache: 'no-store' } : { cache: 'no-store' });
                if (!res.ok) throw new Error('HTTP ' + res.status);
                const data = await res.json();
                if (timer) clearTimeout(timer);
                return data;
            } catch (e) {
                if (timer) clearTimeout(timer);
            }
        }
        return null;
    }

    function labelFor(code) {
        const item = state.currencies.find(c => c.code === code);
        return item ? `${item.code.toUpperCase()} — ${item.name}` : code.toUpperCase();
    }

    // Searchable combobox: a text input filters a listbox; the canonical value
    // is kept in a hidden input so the conversion logic stays simple.
    function setupCombo(inputId, menuId, hiddenEl, onSelect) {
        const input = document.getElementById(inputId);
        const menu = document.getElementById(menuId);
        if (!input || !menu || !hiddenEl) return null;

        let filtered = [];
        let activeIndex = -1;

        function renderLabel() {
            input.value = labelFor(hiddenEl.value);
        }
        function open() {
            menu.hidden = false;
            input.setAttribute('aria-expanded', 'true');
        }
        function close() {
            menu.hidden = true;
            input.setAttribute('aria-expanded', 'false');
            input.removeAttribute('aria-activedescendant');
            activeIndex = -1;
            renderLabel();
        }
        function highlight() {
            Array.from(menu.children).forEach((el, i) => {
                el.classList.toggle('active', i === activeIndex);
                el.setAttribute('aria-selected', i === activeIndex ? 'true' : 'false');
            });
            if (activeIndex >= 0 && menu.children[activeIndex]) {
                input.setAttribute('aria-activedescendant', menu.children[activeIndex].id);
                if (menu.children[activeIndex].scrollIntoView) {
                    menu.children[activeIndex].scrollIntoView({ block: 'nearest' });
                }
            } else {
                input.removeAttribute('aria-activedescendant');
            }
        }
        function build(query) {
            const q = String(query || '').trim().toLowerCase();
            filtered = state.currencies.filter(c =>
                !q || c.code.includes(q) || c.name.toLowerCase().includes(q)
            );
            menu.innerHTML = '';
            filtered.forEach((c) => {
                const li = document.createElement('li');
                li.className = 'combo-option';
                li.id = menuId + '-' + c.code;
                li.setAttribute('role', 'option');
                li.dataset.code = c.code;
                li.textContent = `${c.code.toUpperCase()} — ${c.name}`;
                const choose = (e) => { e.preventDefault(); select(c.code); };
                li.addEventListener('mousedown', choose);
                li.addEventListener('click', choose);
                menu.appendChild(li);
            });
            activeIndex = filtered.length ? 0 : -1;
            highlight();
        }
        function select(code) {
            if (!code) return;
            const changed = hiddenEl.value !== code;
            hiddenEl.value = code;
            close();
            if (changed && onSelect) onSelect(code);
        }

        input.addEventListener('focus', () => { build(''); open(); input.select(); });
        input.addEventListener('input', () => { build(input.value); open(); });
        input.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (menu.hidden) { build(input.value); open(); }
                activeIndex = Math.min(activeIndex + 1, filtered.length - 1);
                highlight();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                activeIndex = Math.max(activeIndex - 1, 0);
                highlight();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (activeIndex >= 0 && filtered[activeIndex]) select(filtered[activeIndex].code);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                close();
            }
        });
        input.addEventListener('blur', () => { setTimeout(close, 150); });
        document.addEventListener('mousedown', (e) => {
            if (!menu.hidden && !input.closest('.combo').contains(e.target)) close();
        });

        return { renderLabel, close };
    }

    const fromCombo = setupCombo('currency-from-input', 'currency-from-menu', fromHidden, () => refreshFrom());
    const toCombo = setupCombo('currency-to-input', 'currency-to-menu', toHidden, () => updateResult());

    async function loadCurrencies() {
        const data = await fetchJSON(LIST_ENDPOINTS);
        let list;
        if (data) {
            list = Object.entries(data)
                .filter(([code, name]) => /^[a-z]{3}$/.test(code) && typeof name === 'string')
                .map(([code, name]) => ({ code, name }));
        } else {
            list = Object.entries(FALLBACK_TABLE).map(([code, [name]]) => ({ code, name }));
        }
        list.sort((a, b) => a.code.localeCompare(b.code));
        state.currencies = list;

        const codes = new Set(list.map(c => c.code));
        if (!codes.has(fromHidden.value)) fromHidden.value = codes.has('usd') ? 'usd' : list[0].code;
        if (!codes.has(toHidden.value)) toHidden.value = codes.has('eur') ? 'eur' : (list[1] ? list[1].code : list[0].code);
        if (fromHidden.value === toHidden.value && list.length > 1) {
            toHidden.value = list.find(c => c.code !== fromHidden.value).code;
        }
        if (fromCombo) fromCombo.renderLabel();
        if (toCombo) toCombo.renderLabel();
    }

    async function loadRates(fromCode) {
        if (ratesCache.has(fromCode)) return ratesCache.get(fromCode);
        const data = await fetchJSON(rateEndpoints(fromCode));
        let entry;
        if (data && data[fromCode]) {
            entry = { rates: data[fromCode], date: data.date || '', source: 'live' };
            if (typeof StateStore !== 'undefined' && StateStore) {
                StateStore.set('currency:' + fromCode, { rates: entry.rates, date: entry.date, savedAt: Date.now() });
            }
        } else {
            // Live fetch failed: prefer rates persisted by a previous visit (<24h),
            // then the static offline estimate table.
            let persisted = null;
            if (typeof StateStore !== 'undefined' && StateStore) {
                persisted = await StateStore.get('currency:' + fromCode);
            }
            if (persisted && persisted.rates && Date.now() - (persisted.savedAt || 0) < 24 * 3600 * 1000) {
                entry = { rates: persisted.rates, date: persisted.date || '', source: 'cached' };
            } else if (FALLBACK_TABLE[fromCode]) {
                const base = FALLBACK_TABLE[fromCode][1];
                const rates = {};
                for (const [code, [, usdRate]] of Object.entries(FALLBACK_TABLE)) {
                    rates[code] = usdRate / base;
                }
                entry = { rates: rates, date: '', source: 'offline' };
            } else {
                entry = { rates: null, date: '', source: 'unavailable' };
            }
        }
        ratesCache.set(fromCode, entry);
        return entry;
    }

    function formatNumber(n) {
        if (!isFinite(n)) return '—';
        const abs = Math.abs(n);
        const maxFrac = abs >= 1000 ? 2 : abs >= 1 ? 4 : abs > 0 ? 6 : 2;
        return new Intl.NumberFormat(undefined, { maximumFractionDigits: maxFrac }).format(n);
    }

    function updateResult() {
        const amount = parseFloat(amountInput.value);
        const from = fromHidden.value;
        const to = toHidden.value;
        if (!from || !to) return;
        const entry = ratesCache.get(from);
        if (!entry) return; // rates still loading

        if (!isFinite(amount)) {
            resultEl.textContent = '—';
            rateNote.textContent = 'Enter a valid amount to convert.';
            UIUtils.updateStatus('currency-status', 'Awaiting Input', 'repaired');
            return;
        }

        if (!entry.rates) {
            resultEl.textContent = '—';
            rateNote.textContent = `No exchange rate available for ${from.toUpperCase()}.`;
            UIUtils.updateStatus('currency-status', 'Rate Unavailable', 'invalid');
            return;
        }

        const rateStatus = entry.source === 'live' ? 'Live Rates' : entry.source === 'cached' ? 'Cached Rates' : 'Offline Rates';

        if (from === to) {
            resultEl.textContent = formatNumber(amount);
            rateNote.textContent = 'Same currency selected — no conversion applied.';
            UIUtils.updateStatus('currency-status', rateStatus, entry.source === 'live' ? 'valid' : 'repaired');
            return;
        }

        const rate = entry.rates[to];
        if (rate == null) {
            resultEl.textContent = '—';
            rateNote.textContent = `No exchange rate for ${to.toUpperCase()} from ${from.toUpperCase()}.`;
            UIUtils.updateStatus('currency-status', 'Rate Unavailable', 'invalid');
            return;
        }

        resultEl.textContent = formatNumber(amount * rate);
        const stamp = entry.date ? ` · Updated ${entry.date}` : '';
        const sourceLabel = entry.source === 'live' ? 'Live rates' : entry.source === 'cached' ? 'Cached rates' : 'Offline estimate';
        rateNote.textContent = `1 ${from.toUpperCase()} = ${formatNumber(rate)} ${to.toUpperCase()}${stamp} · ${sourceLabel}`;
        UIUtils.updateStatus('currency-status', rateStatus, entry.source === 'live' ? 'valid' : 'repaired');
    }

    async function refreshFrom() {
        UIUtils.updateStatus('currency-status', 'Loading rates…', 'repaired');
        await loadRates(fromHidden.value);
        updateResult();
    }

    async function init() {
        UIUtils.updateStatus('currency-status', 'Loading rates…', 'repaired');
        await loadCurrencies();
        await loadRates(fromHidden.value);
        updateResult();
    }

    amountInput.addEventListener('input', updateResult);
    if (swapBtn) {
        swapBtn.addEventListener('click', async () => {
            const from = fromHidden.value;
            fromHidden.value = toHidden.value;
            toHidden.value = from;
            if (fromCombo) fromCombo.renderLabel();
            if (toCombo) toCombo.renderLabel();
            await refreshFrom();
        });
    }

    init().catch(() => {
        resultEl.textContent = '—';
        rateNote.textContent = 'Unable to load exchange rates. Check your connection and try again.';
        UIUtils.updateStatus('currency-status', 'Load Failed', 'invalid');
    });
});
