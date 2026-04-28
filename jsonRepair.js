// JSON Repair and Validation Tool
document.addEventListener('DOMContentLoaded', () => {
    const inputArea = document.getElementById('repair-input');
    const outputArea = document.getElementById('repair-output');
    const btnRepair = document.getElementById('btn-repair');
    const btnClear = document.getElementById('btn-repair-clear');
    const btnCopy = document.getElementById('btn-repair-copy');

    // Auto-fix heuristics
    function attemptRepair(text) {
        if (text.length > 50000) {
            throw new Error("Payload too large (over 50,000 chars) for heuristic auto-fixing. Regex aborted to prevent browser crash.");
        }
        let fixed = text;
        
        // 1. Replace single quotes with double quotes (rough heuristic, avoiding inner quotes)
        // Only if it looks like a property name or string value
        fixed = fixed.replace(/'([^']+)'\s*:/g, '"$1":'); // Keys
        fixed = fixed.replace(/:\s*'([^']+)'/g, ':"$1"'); // Values
        
        // 2. Add quotes to unquoted keys
        fixed = fixed.replace(/([\{\,]\s*)([a-zA-Z0-9_]+)(\s*:)/g, '$1"$2"$3');
        
        // 3. Remove trailing commas (Arrays and Objects)
        fixed = fixed.replace(/,\s*([\]\}])/g, '$1');
        
        // 4. Try parsing again
        return fixed;
    }

    function validateAndRepair() {
        const rawJson = inputArea.value.trim();
        if (!rawJson) {
            UIUtils.hideError('repair-error-container');
            UIUtils.updateStatus('repair-status', 'Awaiting Input', '');
            outputArea.value = '';
            return;
        }

        try {
            // First, check if it's already perfectly valid JSON
            const parsed = JSON.parse(rawJson);
            outputArea.value = JSON.stringify(parsed, null, 2);
            UIUtils.hideError('repair-error-container');
            UIUtils.updateStatus('repair-status', 'Valid JSON', 'valid');
        } catch (e) {
            // If it failed, try to repair
            try {
                const repairedString = attemptRepair(rawJson);
                const parsedRepaired = JSON.parse(repairedString);
                // It worked!
                outputArea.value = JSON.stringify(parsedRepaired, null, 2);
                UIUtils.hideError('repair-error-container');
                UIUtils.updateStatus('repair-status', 'JSON Repaired', 'repaired');
            } catch (err2) {
                // Total failure (includes attemptRepair throwing for >50K payloads)
                outputArea.value = '';
                UIUtils.showError('repair-error-container', 'repair-error-message', err2.message || e.message);
                UIUtils.updateStatus('repair-status', 'Invalid JSON', 'invalid');
            }
        }
    }

    btnRepair.addEventListener('click', validateAndRepair);
    
    // Optional: Realtime validation, but button click is cleaner for repair
    inputArea.addEventListener('input', () => {
        if(!inputArea.value.trim()) {
            UIUtils.hideError('repair-error-container');
            UIUtils.updateStatus('repair-status', 'Awaiting Input', '');
            outputArea.value = '';
        } else {
             UIUtils.updateStatus('repair-status', 'Pending...', '');
        }
    });

    btnClear.addEventListener('click', () => {
        inputArea.value = '';
        outputArea.value = '';
        UIUtils.hideError('repair-error-container');
        UIUtils.updateStatus('repair-status', 'Awaiting Input', '');
    });

    btnCopy.addEventListener('click', () => {
        UIUtils.copyToClipboard(outputArea.value, btnCopy);
    });
});
