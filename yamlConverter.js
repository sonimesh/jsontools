document.addEventListener('DOMContentLoaded', () => {
    const inputArea = document.getElementById('yaml-input');
    const outputArea = document.getElementById('yaml-output');
    const btnJsonToYaml = document.getElementById('btn-json-to-yaml');
    const btnYamlToJson = document.getElementById('btn-yaml-to-json');
    const btnClear = document.getElementById('btn-yaml-clear');
    const btnCopy = document.getElementById('btn-yaml-copy');



    // NATIVE JSON TO YAML ENGINE
    function jsonToYaml(obj, indent = 0) {
        if (obj === null) return 'null';
        if (typeof obj !== 'object') return JSON.stringify(obj);

        const spaces = '  '.repeat(indent);
        let yaml = '';

        if (Array.isArray(obj)) {
            if (obj.length === 0) return '[]';
            for (let i = 0; i < obj.length; i++) {
                let item = obj[i];
                if (typeof item === 'object' && item !== null && Object.keys(item).length > 0) {
                    let child = jsonToYaml(item, indent + 1);
                    yaml += `\n${spaces}- ${child.trimStart()}`;
                } else {
                    yaml += `\n${spaces}- ${jsonToYaml(item, 0)}`;
                }
            }
        } else {
            const keys = Object.keys(obj);
            if (keys.length === 0) return '{}';
            for (let i = 0; i < keys.length; i++) {
                let k = keys[i];
                let v = obj[k];
                let keyStr = /^[a-zA-Z0-9_]+$/.test(k) ? k : JSON.stringify(k);
                
                if (typeof v === 'object' && v !== null && Object.keys(v).length > 0) {
                    yaml += `\n${spaces}${keyStr}:\n${jsonToYaml(v, indent + 1)}`;
                } else {
                    yaml += `\n${spaces}${keyStr}: ${jsonToYaml(v, 0)}`;
                }
            }
        }
        return indent === 0 ? yaml.trim() : yaml;
    }

    // NATIVE YAML TO JSON ENGINE
    function yamlToJson(str) {
        const lines = str.split(/\r?\n/);
        const result = { _: null }; 
        const stack = [{ indent: -1, obj: result, key: '_' }];

        for (let line of lines) {
            if (!line.trim() || line.trim().startsWith('#')) continue;

            let indent = line.search(/\S/);
            let content = line.trim();

            let isArrayItem = content.startsWith('-');
            if (isArrayItem && content[1] === ' ') {
                content = content.slice(2).trim();
            } else if (isArrayItem && content.length === 1) {
                content = "";
            } else {
                isArrayItem = false;
            }

            let colonIdx = content.indexOf(':');
            let key = null;
            let value = null;
            let isObjectKey = false;

            if (colonIdx !== -1 && (colonIdx === content.length - 1 || content[colonIdx + 1] === ' ')) {
                key = content.slice(0, colonIdx).trim();
                if(key.startsWith('"') || key.startsWith("'")) key = key.slice(1, -1);
                value = content.slice(colonIdx + 1).trim();
                isObjectKey = true;
            } else {
                value = content;
            }

            if (value === '') value = null;
            else if (value === 'null') value = null;
            else if (value === 'true') value = true;
            else if (value === 'false') value = false;
            else if (!isNaN(Number(value))) value = Number(value);
            else if (value && value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
            else if (value && value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);

            while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
                stack.pop();
            }

            if(stack.length === 0) throw new Error("Invalid indentation flow.");
            let parent = stack[stack.length - 1];

            // If we are pushing into a specific key vs pushing into an active object context
            let containerRef = parent.key === null ? parent.obj : parent.obj[parent.key];

            // Dynamic Initialization of expected bounds
            if (isArrayItem && containerRef === null) {
                parent.obj[parent.key] = []; 
                containerRef = parent.obj[parent.key];
            } else if (isObjectKey && containerRef === null) {
                parent.obj[parent.key] = {};
                containerRef = parent.obj[parent.key];
            }
            
            // Correction for empty objects resolving to arrays automatically
            if (isArrayItem && !Array.isArray(containerRef) && Object.keys(containerRef||{}).length === 0) {
                 parent.obj[parent.key] = [];
                 containerRef = parent.obj[parent.key];
            }

            if (isArrayItem && isObjectKey) {
                let newObj = {};
                newObj[key] = value;
                if (!Array.isArray(containerRef)) throw new Error("Expected Array.");
                containerRef.push(newObj);
                
                // The object boundary acts as the stack context. Child properties align here.
                stack.push({ indent: indent, obj: newObj, key: null });
                if(value === null) stack.push({ indent: indent + 1, obj: newObj, key: key });
                
            } else if (isArrayItem) {
                if (!Array.isArray(containerRef)) throw new Error("Expected Array.");
                containerRef.push(value);
                if(value === null) stack.push({ indent: indent, obj: containerRef, key: containerRef.length - 1 });
            } else if (isObjectKey) {
                containerRef[key] = value;
                if(value === null) stack.push({ indent: indent, obj: containerRef, key: key });
            }
        }
        
        if(result._ === null) return {};
        return result._;
    }

    btnJsonToYaml.addEventListener('click', () => {
        const val = inputArea.value.trim();
        if(!val) {
            UIUtils.updateStatus('yaml-status', 'Awaiting Input', '');
            return;
        }
        try {
            const jsonRoot = JSON.parse(val);
            const yamlResult = jsonToYaml(jsonRoot);
            // Minimal syntax highlighting for YAML
            let highlight = UIUtils.escapeHtml(yamlResult)
                .replace(/^(\s*)([a-zA-Z0-9_]+):/gm, '$1<span class="json-key">$2</span>:')
                .replace(/^(\s*)- /gm, '$1<span class="text-accent">- </span>');
                
            outputArea.innerHTML = `<code>${highlight}</code>`;
            UIUtils.updateStatus('yaml-status', 'Transpiled to YAML', 'valid');
        } catch(e) {
            outputArea.innerHTML = `<code><span class="json-null">Parse Error</span>\n${UIUtils.escapeHtml(e.message)}</code>`;
            UIUtils.updateStatus('yaml-status', 'Invalid JSON Input', 'invalid');
        }
    });

    btnYamlToJson.addEventListener('click', () => {
        const val = inputArea.value.trim();
        if(!val) {
            UIUtils.updateStatus('yaml-status', 'Awaiting Input', '');
            return;
        }
        try {
            const jsonResult = yamlToJson(val);
            outputArea.innerHTML = `<code>${UIUtils.syntaxHighlight(JSON.stringify(jsonResult, null, 2))}</code>`;
            UIUtils.updateStatus('yaml-status', 'Transpiled to JSON', 'valid');
        } catch(e) {
            outputArea.innerHTML = `<code><span class="json-null">YAML Parse Error</span>\n${UIUtils.escapeHtml(e.message)}</code>`;
            UIUtils.updateStatus('yaml-status', 'Invalid YAML Format', 'invalid');
        }
    });

    btnClear.addEventListener('click', () => {
        inputArea.value = '';
        outputArea.innerHTML = '<code><!-- Converted syntax will appear here --></code>';
        UIUtils.updateStatus('yaml-status', 'Awaiting Input', '');
    });

    btnCopy.addEventListener('click', () => {
        const dummy = document.createElement('div');
        dummy.innerHTML = outputArea.innerHTML;
        UIUtils.copyToClipboard(dummy.textContent || dummy.innerText || '', btnCopy);
    });
});
