// JSON ⇄ TOON Converter Tool
document.addEventListener('DOMContentLoaded', () => {
    const btnJsonToToon = document.getElementById('btn-json-to-toon');
    const btnToonToJson = document.getElementById('btn-toon-to-json');
    const btnToonClear = document.getElementById('btn-toon-clear');
    const btnToonCopy = document.getElementById('btn-toon-copy');
    
    const toonInput = document.getElementById('toon-input');
    const toonOutput = document.querySelector('#toon-output code') || document.getElementById('toon-output');
    const statusBadge = document.getElementById('toon-status');
    
    const indentInput = document.getElementById('toon-indent');
    const foldCheckbox = document.getElementById('toon-fold');
    const delimiterInput = document.getElementById('toon-delimiter');
    const flattenDepthInput = document.getElementById('toon-flatten');

    // Recursively flattens an object until maxDepth is reached.
    function flattenObj(obj, delimiter, maxDepth, currentDepth) {
        if (currentDepth === undefined) currentDepth = 0;
        if (typeof obj !== 'object' || obj === null) return obj;
        if (Array.isArray(obj)) {
            return obj.map(function(item) { return flattenObj(item, delimiter, maxDepth, currentDepth); });
        }
        
        var result = {};
        for (var key in obj) {
            if (!obj.hasOwnProperty(key)) continue;
            var val = obj[key];
            if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
                if (maxDepth !== -1 && currentDepth >= maxDepth) {
                    result[key] = val;
                } else {
                    var flatVal = flattenObj(val, delimiter, maxDepth, currentDepth + 1);
                    var hasNested = false;
                    for (var nestedKey in flatVal) {
                        if (!flatVal.hasOwnProperty(nestedKey)) continue;
                        hasNested = true;
                        result[key + delimiter + nestedKey] = flatVal[nestedKey];
                    }
                    if (!hasNested) {
                        result[key] = {};
                    }
                }
            } else if (Array.isArray(val)) {
                result[key] = val.map(function(item) { return flattenObj(item, delimiter, maxDepth, currentDepth + 1); });
            } else {
                result[key] = val;
            }
        }
        return result;
    }

    // Unflattens an object based on the delimiter
    function unflattenObj(obj, delimiter) {
        if (typeof obj !== 'object' || obj === null) return obj;
        if (Array.isArray(obj)) {
            return obj.map(function(item) { return unflattenObj(item, delimiter); });
        }

        var result = {};
        for (var key in obj) {
            if (!obj.hasOwnProperty(key)) continue;
            var parts = key.split(delimiter);
            var current = result;
            for (var i = 0; i < parts.length - 1; i++) {
                var part = parts[i];
                if (!current[part]) current[part] = {};
                current = current[part];
            }
            var lastPart = parts[parts.length - 1];
            current[lastPart] = Array.isArray(obj[key]) 
                ? obj[key].map(function(item) { return unflattenObj(item, delimiter); }) 
                : (typeof obj[key] === 'object' && obj[key] !== null ? unflattenObj(obj[key], delimiter) : obj[key]);
        }
        return result;
    }

    // Converts JSON object into TOON string format
    function toToonString(obj, indentSpaces, currentIndent) {
        if (currentIndent === undefined) currentIndent = 0;
        var spaces = ' '.repeat(currentIndent);
        var childSpaces = ' '.repeat(currentIndent + indentSpaces);
        
        if (typeof obj !== 'object' || obj === null) {
            return String(obj);
        }
        
        var out = '';
        if (Array.isArray(obj)) {
            if (obj.length === 0) return '[]';
            for (var i = 0; i < obj.length; i++) {
                var val = obj[i];
                if (typeof val === 'object' && val !== null) {
                    var nestedStr = toToonString(val, indentSpaces, currentIndent + indentSpaces);
                    out += childSpaces + '-\n' + nestedStr;
                } else {
                    out += childSpaces + '- ' + String(val) + '\n';
                }
            }
            return out;
        }

        var keys = Object.keys(obj);
        if (keys.length === 0) return '{}';
        
        for (var k = 0; k < keys.length; k++) {
            var key = keys[k];
            var val = obj[key];
            if (typeof val === 'object' && val !== null) {
                if (Array.isArray(val) && val.length === 0) {
                     out += spaces + key + ': []\n';
                } else if (!Array.isArray(val) && Object.keys(val).length === 0) {
                     out += spaces + key + ': {}\n';
                } else {
                     out += spaces + key + ':\n' + toToonString(val, indentSpaces, currentIndent + indentSpaces);
                }
            } else {
                out += spaces + key + ': ' + String(val) + '\n';
            }
        }
        return out;
    }

    // Parses TOON string back into a JS object
    function parseToonString(str, indentSpaces) {
        var lines = str.split('\n').filter(function(l) { return l.trim() !== ''; });
        
        function parseBlock(startIndex, currentIndent) {
            var obj = {};
            var arr = [];
            var isArray = false;
            
            var i = startIndex;
            while (i < lines.length) {
                var line = lines[i];
                var leadingSpaces = line.search(/\S|$/);
                
                if (leadingSpaces < currentIndent) {
                    break;
                }
                if (leadingSpaces > currentIndent) {
                    i++;
                    continue; 
                }
                
                var trimmed = line.trim();
                
                if (trimmed.startsWith('-')) {
                    isArray = true;
                    var valStr = trimmed.substring(1).trim();
                    if (valStr === '') { 
                        var result = parseBlock(i + 1, currentIndent + indentSpaces);
                        arr.push(result.data);
                        i = result.nextIndex;
                    } else { 
                        arr.push(parseValue(valStr));
                        i++;
                    }
                } else {
                    var colonIndex = trimmed.indexOf(':');
                    if (colonIndex === -1) {
                        i++; continue;
                    }
                    var key = trimmed.substring(0, colonIndex).trim();
                    var valStr = trimmed.substring(colonIndex + 1).trim();
                    
                    if (valStr === '') {
                        var result = parseBlock(i + 1, currentIndent + indentSpaces);
                        obj[key] = result.data;
                        i = result.nextIndex;
                    } else if (valStr === '[]') {
                        obj[key] = [];
                        i++;
                    } else if (valStr === '{}') {
                        obj[key] = {};
                        i++;
                    } else {
                        obj[key] = parseValue(valStr);
                        i++;
                    }
                }
            }
            
            return { data: isArray ? arr : obj, nextIndex: i };
        }
        
        function parseValue(val) {
            if (val === 'null') return null;
            if (val === 'true') return true;
            if (val === 'false') return false;
            if (!isNaN(val) && val !== '') return Number(val);
            if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                return val.substring(1, val.length - 1);
            }
            return val;
        }

        var parseResult = parseBlock(0, 0);
        return parseResult.data;
    }

    btnJsonToToon.addEventListener('click', function() {
        var input = toonInput.value.trim();
        if (!input) {
            UIUtils.updateStatus('toon-status', 'Input is empty', 'invalid');
            return;
        }
        
        try {
            var parsedJson = JSON.parse(input);
            var isFold = foldCheckbox.checked;
            var delimiter = delimiterInput.value || '.';
            var indentSpaces = parseInt(indentInput.value) || 2;
            var flattenDepth = parseInt(flattenDepthInput.value);
            
            var processedObj = parsedJson;
            if (isFold) {
                processedObj = flattenObj(parsedJson, delimiter, flattenDepth);
            }
            
            var toonStr = toToonString(processedObj, indentSpaces);
            toonOutput.textContent = toonStr;
            UIUtils.updateStatus('toon-status', 'Converted to TOON', 'valid');
        } catch (err) {
            UIUtils.updateStatus('toon-status', 'Invalid JSON: ' + err.message, 'invalid');
        }
    });

    btnToonToJson.addEventListener('click', function() {
        var input = toonInput.value.trim();
        if (!input) {
            UIUtils.updateStatus('toon-status', 'Input is empty', 'invalid');
            return;
        }
        
        try {
            var indentSpaces = parseInt(indentInput.value) || 2;
            var delimiter = delimiterInput.value || '.';
            var isFold = foldCheckbox.checked;
            
            var parsedObj = parseToonString(input, indentSpaces);
            
            if (isFold) {
                parsedObj = unflattenObj(parsedObj, delimiter);
            }
            
            toonOutput.textContent = JSON.stringify(parsedObj, null, indentSpaces);
            UIUtils.updateStatus('toon-status', 'Converted to JSON', 'valid');
        } catch (err) {
            UIUtils.updateStatus('toon-status', 'Invalid TOON: ' + err.message, 'invalid');
        }
    });
    
    btnToonClear.addEventListener('click', function() {
        toonInput.value = '';
        toonOutput.textContent = '';
        UIUtils.updateStatus('toon-status', 'Awaiting Input', '');
    });
    
    btnToonCopy.addEventListener('click', function() {
        UIUtils.copyToClipboard(toonOutput.textContent, btnToonCopy);
    });
});
