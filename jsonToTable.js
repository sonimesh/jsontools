// JSON to Table Rendering Tool
document.addEventListener('DOMContentLoaded', () => {
    const inputArea = document.getElementById('table-input');
    const outputArea = document.getElementById('table-output');
    const btnClear = document.getElementById('btn-table-clear');
    const btnExport = document.getElementById('btn-table-export');
    
    let debounceTimer;
    let lastTableData = null;




    function renderTable(data) {
        if (!data || typeof data !== 'object') {
            outputArea.innerHTML = '<div class="table-empty">Input is not a valid JSON array or object.</div>';
            return;
        }
        
        let targetArr = Array.isArray(data) ? data : [data];
        lastTableData = targetArr;
        if (targetArr.length === 0) {
            outputArea.innerHTML = '<div class="table-empty">Array is empty.</div>';
            return;
        }

        // Deep extract keys across ALL objects if array is inconsistent (limit to prevent OOM)
        const keysMap = new Set();
        const maxScan = Math.min(targetArr.length, 5000); 
        for(let i=0; i<maxScan; i++){
            if(typeof targetArr[i] === 'object' && targetArr[i] !== null){
                Object.keys(targetArr[i]).forEach(k => keysMap.add(k));
            }
        }
        const headers = Array.from(keysMap);

        if (headers.length === 0) {
            outputArea.innerHTML = '<div class="table-empty">Objects contain no keys.</div>';
            return;
        }

        // Render Head
        let html = '<table class="data-table"><thead><tr>';
        for(let j=0; j<headers.length; j++){
            html += `<th>${UIUtils.escapeHtml(headers[j])}</th>`;
        }
        html += '</tr></thead><tbody>';

        // Optimized Fragment Array for massive sizes (200k+)
        const rows = [];
        const limit = Math.min(targetArr.length, 250000); // 250k Hard cap for DOM mount memory safety
        
        for(let i=0; i<limit; i++){
            let rowObj = targetArr[i];
            let rawRow = '<tr>';
            for(let j=0; j<headers.length; j++){
                let cellData = rowObj && typeof rowObj === 'object' ? rowObj[headers[j]] : undefined;
                
                if(cellData === undefined || cellData === null) {
                    rawRow += '<td><span class="json-null">null</span></td>';
                } else if(typeof cellData === 'object') {
                    rawRow += `<td><span class="text-muted">{...}</span></td>`;
                } else {
                    rawRow += `<td>${UIUtils.escapeHtml(cellData)}</td>`;
                }
            }
            rawRow += '</tr>';
            rows.push(rawRow);
        }
        
        html += rows.join('') + '</tbody></table>';
        
        if (targetArr.length > limit) {
             html += `<div class="table-empty">Viewing limits hit. Rendering first ${limit} elements.</div>`;
        }
        
        outputArea.innerHTML = html;
    }

    function escapeCsvField(field) {
        if (field === null || field === undefined) return '';
        const s = String(field);
        if (/[",\n\r]/.test(s)) {
            return '"' + s.replace(/"/g, '""') + '"';
        }
        return s;
    }

    function exportTableAsCSV() {
        if (!lastTableData || lastTableData.length === 0) {
            UIUtils.updateStatus('table-status', 'No data to export', 'invalid');
            return;
        }
        const headers = Array.from(new Set(lastTableData.flatMap(row => row && typeof row === 'object' ? Object.keys(row) : [])));
        const lines = [];
        lines.push(headers.map(escapeCsvField).join(','));
        for (const row of lastTableData) {
            if (!row || typeof row !== 'object') continue;
            lines.push(headers.map(h => escapeCsvField(row[h])).join(','));
        }
        const csv = lines.join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'table-export.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        UIUtils.updateStatus('table-status', 'Table exported as CSV', 'valid');
    }

    inputArea.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        const val = inputArea.value.trim();
        if (!val) {
            outputArea.innerHTML = '<div class="table-empty">Awaiting Input...</div>';
            UIUtils.updateStatus('table-status', 'Awaiting Input', '');
            return;
        }

        debounceTimer = setTimeout(() => {
            try {
                const parsed = JSON.parse(val);
                renderTable(parsed);
                UIUtils.updateStatus('table-status', `Table Generated (${Array.isArray(parsed) ? parsed.length : 1} elements)`, 'valid');
            } catch (e) {
                UIUtils.updateStatus('table-status', 'Invalid JSON', 'invalid');
            }
        }, 500);
    });

    btnClear.addEventListener('click', () => {
        inputArea.value = '';
        outputArea.innerHTML = '<div class="table-empty">Awaiting Input...</div>';
        UIUtils.updateStatus('table-status', 'Awaiting Input', '');
        lastTableData = null;
    });

    btnExport.addEventListener('click', exportTableAsCSV);
});
