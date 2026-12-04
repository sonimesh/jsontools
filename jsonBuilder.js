// Dynamic JSON Builder Logic
document.addEventListener('DOMContentLoaded', () => {
    const rootContainer = document.getElementById('builder-root');
    const outputArea = document.getElementById('builder-output');
    const btnReset = document.getElementById('btn-builder-reset');
    const btnCopy = document.getElementById('btn-builder-copy');

    // Use shared UIUtils.syntaxHighlight for JSON highlighting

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

    function initRoot() {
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
        
        const initialNode = createNode(false);
        rootContainer.appendChild(initialNode);
        
        rootContainer.appendChild(addBtn);

        addBtn.addEventListener('click', () => {
            const childNode = createNode(false);
            rootContainer.insertBefore(childNode, addBtn);
            updateJSON();
        });

        updateJSON();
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

    btnReset.addEventListener('click', initRoot);
    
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
