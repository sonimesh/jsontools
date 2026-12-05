// Dynamic JSON Builder Logic
document.addEventListener('DOMContentLoaded', () => {
    const rootContainer = document.getElementById('builder-root');
    const outputArea = document.getElementById('builder-output');
    const btnReset = document.getElementById('btn-builder-reset');
    const btnCopy = document.getElementById('btn-builder-copy');
    const templateSelect = document.getElementById('builder-template');

    // Use shared UIUtils.syntaxHighlight for JSON highlighting

    // Predefined Schema.org JSON-LD templates. Values are editable examples.
    const TEMPLATES = {
        breadcrumbs: {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://example.com/" },
                { "@type": "ListItem", "position": 2, "name": "Category", "item": "https://example.com/category" },
                { "@type": "ListItem", "position": 3, "name": "Page" }
            ]
        },
        faq: {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [
                {
                    "@type": "Question",
                    "name": "What is DevTools Pro?",
                    "acceptedAnswer": { "@type": "Answer", "text": "A zero-dependency developer toolkit." }
                },
                {
                    "@type": "Question",
                    "name": "Is my data uploaded?",
                    "acceptedAnswer": { "@type": "Answer", "text": "No. Everything runs in your browser." }
                }
            ]
        },
        event: {
            "@context": "https://schema.org",
            "@type": "Event",
            "name": "Example Conference 2026",
            "startDate": "2026-09-15T09:00:00+00:00",
            "endDate": "2026-09-16T17:00:00+00:00",
            "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
            "eventStatus": "https://schema.org/EventScheduled",
            "location": {
                "@type": "Place",
                "name": "Convention Center",
                "address": "123 Main St, Springfield"
            },
            "description": "A sample event description.",
            "organizer": { "@type": "Organization", "name": "Example Org", "url": "https://example.com" }
        },
        article: {
            "@context": "https://schema.org",
            "@type": "Article",
            "headline": "How to build JSON visually",
            "description": "A short summary of the article.",
            "author": { "@type": "Person", "name": "Ada Lovelace" },
            "publisher": {
                "@type": "Organization",
                "name": "Example Org",
                "logo": { "@type": "ImageObject", "url": "https://example.com/logo.png" }
            },
            "datePublished": "2026-01-15",
            "dateModified": "2026-02-01",
            "image": "https://example.com/cover.jpg",
            "mainEntityOfPage": "https://example.com/article"
        },
        person: {
            "@context": "https://schema.org",
            "@type": "Person",
            "name": "Ada Lovelace",
            "jobTitle": "Mathematician",
            "url": "https://example.com/ada",
            "email": "ada@example.com",
            "sameAs": ["https://twitter.com/example", "https://github.com/example"]
        },
        organization: {
            "@context": "https://schema.org",
            "@type": "Organization",
            "name": "Example Org",
            "url": "https://example.com",
            "logo": "https://example.com/logo.png",
            "description": "What the organization does.",
            "address": {
                "@type": "PostalAddress",
                "streetAddress": "123 Main St",
                "addressLocality": "Springfield",
                "postalCode": "12345",
                "addressCountry": "US"
            },
            "contactPoint": { "@type": "ContactPoint", "telephone": "+1-555-0100", "contactType": "customer service" }
        },
        product: {
            "@context": "https://schema.org",
            "@type": "Product",
            "name": "Example Product",
            "description": "A short product description.",
            "image": "https://example.com/product.jpg",
            "brand": { "@type": "Brand", "name": "Example Brand" },
            "sku": "SKU-12345",
            "offers": {
                "@type": "Offer",
                "url": "https://example.com/product",
                "priceCurrency": "USD",
                "price": "19.99",
                "availability": "https://schema.org/InStock"
            },
            "aggregateRating": { "@type": "AggregateRating", "ratingValue": "4.5", "reviewCount": 42 }
        },
        recipe: {
            "@context": "https://schema.org",
            "@type": "Recipe",
            "name": "Example Pancakes",
            "description": "Fluffy pancakes for breakfast.",
            "author": { "@type": "Person", "name": "Ada Lovelace" },
            "prepTime": "PT10M",
            "cookTime": "PT15M",
            "totalTime": "PT25M",
            "recipeYield": "4 servings",
            "recipeIngredient": ["2 cups flour", "2 eggs", "1.5 cups milk"],
            "recipeInstructions": [
                { "@type": "HowToStep", "text": "Mix the dry ingredients." },
                { "@type": "HowToStep", "text": "Whisk in the wet ingredients." },
                { "@type": "HowToStep", "text": "Cook until golden." }
            ]
        },
        localBusiness: {
            "@context": "https://schema.org",
            "@type": "LocalBusiness",
            "name": "Example Cafe",
            "image": "https://example.com/cafe.jpg",
            "telephone": "+1-555-0100",
            "address": {
                "@type": "PostalAddress",
                "streetAddress": "123 Main St",
                "addressLocality": "Springfield",
                "postalCode": "12345",
                "addressCountry": "US"
            },
            "openingHoursSpecification": [
                { "@type": "OpeningHoursSpecification", "dayOfWeek": "Monday", "opens": "09:00", "closes": "17:00" }
            ]
        },
        blogPosting: {
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            "headline": "My First Post",
            "author": { "@type": "Person", "name": "Ada Lovelace" },
            "datePublished": "2026-01-15",
            "dateModified": "2026-02-01",
            "image": "https://example.com/post.jpg",
            "publisher": { "@type": "Organization", "name": "Example Org" },
            "mainEntityOfPage": "https://example.com/blog/my-first-post"
        },
        jobPosting: {
            "@context": "https://schema.org",
            "@type": "JobPosting",
            "title": "Frontend Developer",
            "description": "Build great user interfaces.",
            "datePosted": "2026-01-15",
            "validThrough": "2026-03-15",
            "employmentType": "FULL_TIME",
            "hiringOrganization": { "@type": "Organization", "name": "Example Org", "sameAs": "https://example.com" },
            "jobLocation": {
                "@type": "Place",
                "address": { "@type": "PostalAddress", "addressLocality": "Remote", "addressCountry": "US" }
            },
            "baseSalary": {
                "@type": "MonetaryAmount",
                "currency": "USD",
                "value": { "@type": "QuantitativeValue", "minValue": 80000, "maxValue": 120000, "unitText": "YEAR" }
            }
        },
        videoObject: {
            "@context": "https://schema.org",
            "@type": "VideoObject",
            "name": "Example Video",
            "description": "A short video description.",
            "thumbnailUrl": "https://example.com/thumb.jpg",
            "uploadDate": "2026-01-15",
            "duration": "PT2M30S",
            "contentUrl": "https://example.com/video.mp4",
            "embedUrl": "https://example.com/embed/123"
        },
        website: {
            "@context": "https://schema.org",
            "@type": "WebSite",
            "name": "Example Site",
            "url": "https://example.com",
            "potentialAction": {
                "@type": "SearchAction",
                "target": "https://example.com/search?q={search_term_string}",
                "query-input": "required name=search_term_string"
            }
        },
        howTo: {
            "@context": "https://schema.org",
            "@type": "HowTo",
            "name": "How to do something",
            "description": "A short overview of the task.",
            "totalTime": "PT15M",
            "step": [
                { "@type": "HowToStep", "name": "Step 1", "text": "Do the first thing." },
                { "@type": "HowToStep", "name": "Step 2", "text": "Do the second thing." }
            ]
        },
        review: {
            "@context": "https://schema.org",
            "@type": "Review",
            "itemReviewed": { "@type": "Thing", "name": "Example Product" },
            "reviewRating": { "@type": "Rating", "ratingValue": "5", "bestRating": "5" },
            "author": { "@type": "Person", "name": "Ada Lovelace" },
            "reviewBody": "This is a great product."
        },
        course: {
            "@context": "https://schema.org",
            "@type": "Course",
            "name": "Intro to JSON",
            "description": "Learn the basics of JSON.",
            "provider": { "@type": "Organization", "name": "Example Org", "sameAs": "https://example.com" }
        }
    };

    // Convert a plain JSON value into a builder field spec.
    function specFromValue(key, value) {
        if (Array.isArray(value)) {
            return { key, type: 'Array', items: value.map(v => specFromValue(null, v)) };
        }
        if (value === null) return { key, type: 'Null' };
        if (typeof value === 'object') {
            return { key, type: 'Object', children: Object.keys(value).map(k => specFromValue(k, value[k])) };
        }
        if (typeof value === 'number') return { key, type: 'Number', value };
        if (typeof value === 'boolean') return { key, type: 'Boolean', value };
        return { key, type: 'String', value: String(value) };
    }

    function createNode(isParentArray = false) {
        const node = document.createElement('div');
        node.className = 'builder-node';
        
        // Setup row
        const row = document.createElement('div');
        row.className = 'builder-row';

        // Key Input
        let keyInput = null;
        if (!isParentArray) {
            keyInput = document.createElement('input');
            keyInput.type = 'text';
            keyInput.className = 'builder-input key-input';
            keyInput.placeholder = 'key';
            keyInput.value = 'new_field';
            row.appendChild(keyInput);
        }

        // Type Select
        const typeSelect = document.createElement('select');
        typeSelect.className = 'builder-select type-select';
        const types = ['String', 'Number', 'Boolean', 'Null', 'Object', 'Array'];
        types.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t;
            opt.textContent = t;
            typeSelect.appendChild(opt);
        });
        row.appendChild(typeSelect);

        // Value Input (changes based on type)
        const valContainer = document.createElement('div');
        valContainer.className = 'val-input';
        valContainer.style.display = 'flex';
        valContainer.style.flex = '1';
        
        let valInput = document.createElement('input');
        valInput.type = 'text';
        valInput.className = 'builder-input value-input';
        valInput.style.flex = '1';
        valInput.placeholder = 'value';
        valContainer.appendChild(valInput);
        row.appendChild(valContainer);

        // Remove Button
        const removeBtn = document.createElement('button');
        removeBtn.className = 'builder-remove-btn';
        removeBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
        row.appendChild(removeBtn);

        // Nested Container
        const nested = document.createElement('div');
        nested.className = 'builder-nested';
        nested.style.display = 'none';

        const addBtn = document.createElement('button');
        addBtn.className = 'builder-add-btn';
        addBtn.innerHTML = '+ Add Field';
        nested.appendChild(addBtn);

        node.appendChild(row);
        node.appendChild(nested);

        // Event Listeners
        typeSelect.addEventListener('change', () => {
            const type = typeSelect.value;
            valContainer.innerHTML = ''; // Clear value inputs
            // Clear stale nested children — type change resets the field's structure
            nested.querySelectorAll(':scope > .builder-node').forEach(n => n.remove());

            if (type === 'String' || type === 'Number') {
                nested.style.display = 'none';
                valInput = document.createElement('input');
                valInput.type = type === 'Number' ? 'number' : 'text';
                valInput.className = 'builder-input value-input';
                valInput.style.flex = '1';
                valInput.value = type === 'Number' ? '0' : '';
                valContainer.appendChild(valInput);
            } else if (type === 'Boolean') {
                nested.style.display = 'none';
                valInput = document.createElement('select');
                valInput.className = 'builder-select value-select';
                valInput.style.flex = '1';
                valInput.innerHTML = '<option value="true">true</option><option value="false">false</option>';
                valContainer.appendChild(valInput);
            } else if (type === 'Null') {
                nested.style.display = 'none';
                // no input needed
            } else if (type === 'Object' || type === 'Array') {
                nested.style.display = 'block';
                addBtn.innerHTML = type === 'Array' ? '+ Add Item' : '+ Add Field';
            }
            updateJSON();
        });

        addBtn.addEventListener('click', () => {
            const isArray = typeSelect.value === 'Array';
            const childNode = createNode(isArray);
            nested.insertBefore(childNode, addBtn);
            updateJSON();
        });

        removeBtn.addEventListener('click', () => {
            node.remove();
            updateJSON();
        });

        // Add listeners for text inputs to trigger updates
        row.addEventListener('input', updateJSON);

        return node;
    }

    // Apply a field spec (key/type/value/children) to an existing builder node.
    function applySpec(nodeElement, spec) {
        if (!spec) return;
        const row = nodeElement.querySelector('.builder-row');
        const keyInput = row.querySelector('.key-input');
        const typeSelect = row.querySelector('.type-select');
        const nested = nodeElement.querySelector('.builder-nested');
        const addBtn = nested.querySelector('.builder-add-btn');

        if (keyInput && spec.key != null) keyInput.value = spec.key;

        typeSelect.value = spec.type;
        typeSelect.dispatchEvent(new Event('change', { bubbles: true }));

        if (spec.type === 'String' || spec.type === 'Number') {
            const valInput = row.querySelector('.value-input');
            if (valInput) valInput.value = spec.value != null ? String(spec.value) : '';
        } else if (spec.type === 'Boolean') {
            const valSelect = row.querySelector('.value-select');
            if (valSelect) valSelect.value = spec.value ? 'true' : 'false';
        } else if (spec.type === 'Object') {
            (spec.children || []).forEach(childSpec => {
                const childNode = createNode(false);
                nested.insertBefore(childNode, addBtn);
                applySpec(childNode, childSpec);
            });
        } else if (spec.type === 'Array') {
            (spec.items || []).forEach(itemSpec => {
                const childNode = createNode(true);
                nested.insertBefore(childNode, addBtn);
                applySpec(childNode, itemSpec);
            });
        }
    }

    function buildRoot(fieldSpecs) {
        rootContainer.innerHTML = '';

        const rootLabel = document.createElement('div');
        rootLabel.style.fontWeight = 'bold';
        rootLabel.style.marginBottom = '12px';
        rootLabel.style.color = 'var(--text-accent)';
        rootLabel.innerHTML = 'Root Object <span style="font-weight:normal;color:var(--text-muted);font-size:0.8rem;">(Implicit)</span>';

        const addBtn = document.createElement('button');
        addBtn.className = 'builder-add-btn';
        addBtn.innerHTML = '+ Add Root Field';
        addBtn.style.marginTop = '0';

        rootContainer.appendChild(rootLabel);

        fieldSpecs.forEach(spec => {
            const node = createNode(false);
            rootContainer.appendChild(node);
            applySpec(node, spec);
        });

        rootContainer.appendChild(addBtn);

        addBtn.addEventListener('click', () => {
            const childNode = createNode(false);
            rootContainer.insertBefore(childNode, addBtn);
            updateJSON();
        });

        updateJSON();
    }

    function initRoot() {
        buildRoot([{ key: 'new_field', type: 'String', value: '' }]);
    }

    function loadTemplate(name) {
        const template = TEMPLATES[name];
        if (!template) {
            initRoot();
            return;
        }
        buildRoot(Object.keys(template).map(key => specFromValue(key, template[key])));
    }

    function parseNode(nodeElement) {
        const row = nodeElement.querySelector('.builder-row');
        const keyInput = row.querySelector('.key-input');
        const typeSelect = row.querySelector('.type-select');
        const nestedContainer = nodeElement.querySelector('.builder-nested');
        
        const type = typeSelect.value;
        const key = keyInput ? keyInput.value.trim() || 'unnamed_key' : null;
        let value = null;

        if (type === 'String') {
            const valInput = row.querySelector('.value-input');
            value = valInput ? valInput.value : '';
        } else if (type === 'Number') {
            const valInput = row.querySelector('.value-input');
            const raw = valInput ? valInput.value : '0';
            // Self-healing number parsing
            let parsedNum = Number(raw);
            value = isNaN(parsedNum) ? 0 : parsedNum;
        } else if (type === 'Boolean') {
            const valInput = row.querySelector('.value-select');
            value = valInput ? valInput.value === 'true' : false;
        } else if (type === 'Null') {
            value = null;
        } else if (type === 'Array') {
            value = [];
            const childNodes = nestedContainer.querySelectorAll(':scope > .builder-node');
            childNodes.forEach(child => {
                value.push(parseNode(child).value);
            });
        } else if (type === 'Object') {
            value = {};
            const childNodes = nestedContainer.querySelectorAll(':scope > .builder-node');
            childNodes.forEach(child => {
                const childData = parseNode(child);
                
                // Self-healing Duplicate Key Resolution Engine
                let childKey = childData.key;
                let suffix = 1;
                let originalKey = childKey;
                while (value.hasOwnProperty(childKey)) {
                    childKey = `${originalKey}_${suffix}`;
                    suffix++;
                }
                value[childKey] = childData.value;
            });
        }

        return { key, value };
    }

    function updateJSON() {
        // Iterate through top-level nodes in root container
        const obj = {};
        const childNodes = rootContainer.querySelectorAll(':scope > .builder-node');
        
        childNodes.forEach(child => {
            const childData = parseNode(child);
            
            // Duplicate Key Resolution Engine for Root
            let childKey = childData.key;
            let suffix = 1;
            let originalKey = childKey;
            while (obj.hasOwnProperty(childKey)) {
                childKey = `${originalKey}_${suffix}`;
                suffix++;
            }
            obj[childKey] = childData.value;
        });

        // We render it to the output
        try {
            const formatted = JSON.stringify(obj, null, 2);
            outputArea.innerHTML = `<code>${UIUtils.syntaxHighlight(formatted)}</code>`;
            UIUtils.updateStatus('builder-status', 'Valid', 'valid');
        } catch (e) {
            outputArea.innerHTML = `<code><span class="json-null">Fatal serialization error.</span></code>`;
            UIUtils.updateStatus('builder-status', 'Error', 'invalid');
        }
    }

    btnReset.addEventListener('click', () => {
        if (templateSelect) templateSelect.value = '';
        initRoot();
    });

    if (templateSelect) {
        templateSelect.addEventListener('change', () => {
            const name = templateSelect.value;
            if (!name) return;
            loadTemplate(name);
            templateSelect.value = '';
        });
    }
    
    // Aggressive Event Delegation to ensure flawless real-time syncing
    rootContainer.addEventListener('input', updateJSON);
    rootContainer.addEventListener('change', updateJSON);
    
    btnCopy.addEventListener('click', () => {
        // Strip HTML
        const dummy = document.createElement('div');
        dummy.innerHTML = outputArea.innerHTML;
        UIUtils.copyToClipboard(dummy.textContent || dummy.innerText || '', btnCopy);
    });

    // Initialize the root on startup
    initRoot();
});
