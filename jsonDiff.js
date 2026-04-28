document.addEventListener('DOMContentLoaded', () => {
    const input1 = document.getElementById('diff-input1');
    const input2 = document.getElementById('diff-input2');
    const outLeft = document.getElementById('diff-output-left');
    const outRight = document.getElementById('diff-output-right');
    const btnClear1 = document.getElementById('btn-diff-clear1');
    const btnClear2 = document.getElementById('btn-diff-clear2');
    const btnMerge = document.getElementById('btn-diff-merge');

    let debounceTimer;

    // Sync scrolling for side-by-side view
    let isSyncingLeft = false;
    let isSyncingRight = false;
    outLeft.addEventListener('scroll', () => {
        if (!isSyncingLeft) {
            isSyncingRight = true;
            outRight.scrollTop = outLeft.scrollTop;
            outRight.scrollLeft = outLeft.scrollLeft;
        }
        isSyncingLeft = false;
    });
    outRight.addEventListener('scroll', () => {
        if (!isSyncingRight) {
            isSyncingLeft = true;
            outLeft.scrollTop = outRight.scrollTop;
            outLeft.scrollLeft = outRight.scrollLeft;
        }
        isSyncingRight = false;
    });

    // Efficient deep equality check (avoids O(n²) JSON.stringify comparisons)
    function deepEqual(a, b) {
        if (a === b) return true;
        if (a === null || b === null) return false;
        if (typeof a !== typeof b) return false;
        if (typeof a !== 'object') return false;

        const isArrA = Array.isArray(a);
        const isArrB = Array.isArray(b);
        if (isArrA !== isArrB) return false;

        const keysA = Object.keys(a);
        const keysB = Object.keys(b);
        if (keysA.length !== keysB.length) return false;

        for (const key of keysA) {
            if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
            if (!deepEqual(a[key], b[key])) return false;
        }
        return true;
    }

    function highlightValue(val) {
        if (typeof val === 'string') return `<span class="json-string">"${UIUtils.escapeHtml(val)}"</span>`;
        if (typeof val === 'number') return `<span class="json-number">${val}</span>`;
        if (typeof val === 'boolean') return `<span class="json-boolean">${val}</span>`;
        if (val === null) return `<span class="json-null">null</span>`;
        return UIUtils.escapeHtml(JSON.stringify(val));
    }

    // Standalone highlight renderer for each side of the diff
    function standaloneHighlight(obj, referenceObj, trackingAction) {
        if (!obj || typeof obj !== 'object') {
            if (obj !== referenceObj) {
                return trackingAction === 'left' ? `<span class="diff-removed">${highlightValue(obj)}</span>` : `<span class="diff-added">${highlightValue(obj)}</span>`;
            }
            return highlightValue(obj);
        }

        const isArr = Array.isArray(obj);
        let html = isArr ? '[\n' : '{\n';
        const keys = Object.keys(obj);

        const lines = keys.map((key, i) => {
            const hasRef = referenceObj && Object.prototype.hasOwnProperty.call(referenceObj, key);
            const val = obj[key];
            const refVal = referenceObj ? referenceObj[key] : undefined;
            const keyStr = isArr ? '' : `<span class="json-key">"${UIUtils.escapeHtml(key)}"</span>: `;
            const comma = i < keys.length - 1 ? ',' : '';
            
            // Check status
            if (!hasRef) {
                // New/Removed element
                const className = trackingAction === 'left' ? 'diff-removed' : 'diff-added';
                return `<span class="${className}">${keyStr}${UIUtils.escapeHtml(JSON.stringify(val))}${comma}</span>`;
            } else if (!deepEqual(val, refVal)) {
                // Changed element - deeper recursion
                if (typeof val === 'object' && val !== null) {
                    return `${keyStr}${standaloneHighlight(val, refVal, trackingAction)}${comma}`;
                }
                const className = trackingAction === 'left' ? 'diff-removed' : 'diff-added';
                return `<span class="${className}">${keyStr}${UIUtils.escapeHtml(JSON.stringify(val))}${comma}</span>`;
            } else {
                // Identical
                if (typeof val === 'object' && val !== null) {
                    return `${keyStr}${standaloneHighlight(val, refVal, trackingAction)}${comma}`;
                }
                return `${keyStr}${highlightValue(val)}${comma}`;
            }
        });

        html += lines.join('\n');
        html += '\n' + (isArr ? ']' : '}');
        return html;
    }

    function executeDiff() {
        const str1 = input1.value.trim();
        const str2 = input2.value.trim();

        if (!str1 || !str2) {
            UIUtils.updateStatus('diff-status', 'Awaiting Both Inputs', '');
            outLeft.innerHTML = '<code>Original Data will appear here...</code>';
            outRight.innerHTML = '<code>Modified Data will appear here...</code>';
            return;
        }

        try {
            const obj1 = JSON.parse(str1);
            const obj2 = JSON.parse(str2);

            // Execute Side-by-Side Dual Mounting
            const leftRender = standaloneHighlight(obj1, obj2, 'left');
            const rightRender = standaloneHighlight(obj2, obj1, 'right');

            outLeft.innerHTML = `<code>${leftRender.replace(/\n/g, '<br>').replace(/  /g, '&nbsp;&nbsp;')}</code>`;
            outRight.innerHTML = `<code>${rightRender.replace(/\n/g, '<br>').replace(/  /g, '&nbsp;&nbsp;')}</code>`;
            
            UIUtils.updateStatus('diff-status', 'Comparison Rendered', 'valid');
        } catch (e) {
            UIUtils.updateStatus('diff-status', 'Invalid JSON syntax', 'invalid');
        }
    }

    // Deep Merge Algorithm
    function deepMerge(target, source) {
        if (typeof target !== 'object' || target === null) return source;
        if (typeof source !== 'object' || source === null) return source;
        
        if (Array.isArray(target) && Array.isArray(source)) {
            const out = [...target];
            for (let i = 0; i < source.length; i++) {
                if (i < out.length && typeof out[i] === 'object' && out[i] !== null && typeof source[i] === 'object' && source[i] !== null) {
                    out[i] = deepMerge(out[i], source[i]);
                } else {
                    out[i] = source[i];
                }
            }
            return out;
        }

        const output = Object.assign({}, target);
        for (const key of Object.keys(source)) {
            if (source[key] instanceof Object && key in target && target[key] instanceof Object) {
                output[key] = deepMerge(target[key], source[key]);
            } else {
                output[key] = source[key];
            }
        }
        return output;
    }

    btnMerge.addEventListener('click', () => {
        try {
            const obj1 = JSON.parse(input1.value.trim());
            const obj2 = JSON.parse(input2.value.trim());
            const mergedObj = deepMerge(obj1, obj2);
            
            const mergedStr = JSON.stringify(mergedObj, null, 2);
            input2.value = mergedStr; // Output merged payload to right panel
            executeDiff();
            
            // Pulse effect to indicate successful merge
            btnMerge.innerHTML = "Merged!";
            btnMerge.style.backgroundColor = 'var(--accent-success)';
            setTimeout(() => {
                btnMerge.innerHTML = "Merge ➔";
                btnMerge.style.backgroundColor = 'var(--bg-btn-primary)';
            }, 1000);
            
            UIUtils.updateStatus('diff-status', 'Inputs Deep Merged', 'repaired');
        } catch (e) {
            UIUtils.updateStatus('diff-status', 'Cannot merge invalid JSON', 'invalid');
        }
    });

    input1.addEventListener('input', () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(executeDiff, 400); });
    input2.addEventListener('input', () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(executeDiff, 400); });

    btnClear1.addEventListener('click', () => { input1.value = ''; executeDiff(); });
    btnClear2.addEventListener('click', () => { input2.value = ''; executeDiff(); });
});
