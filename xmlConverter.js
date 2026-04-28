// JSON ⇄ XML Converter Tool
document.addEventListener('DOMContentLoaded', function () {
    var inputArea = document.getElementById('xml-input');
    var outputArea = document.querySelector('#xml-output code') || document.getElementById('xml-output');
    var btnJsonToXml = document.getElementById('btn-json-to-xml');
    var btnXmlToJson = document.getElementById('btn-xml-to-json');
    var btnClear = document.getElementById('btn-xml-clear');
    var btnCopy = document.getElementById('btn-xml-copy');
    var rootTagInput = document.getElementById('xml-root-tag');

    // ─── Escape helpers ───
    function escapeXml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }


    // ─── JSON → XML ───
    function jsonToXml(obj, indent, tagName) {
        var spaces = '  '.repeat(indent);
        var xml = '';

        if (obj === null || obj === undefined) {
            xml += spaces + '<' + tagName + ' xsi:nil="true"/>\n';
            return xml;
        }

        if (typeof obj !== 'object') {
            // Primitive value
            xml += spaces + '<' + tagName + '>' + escapeXml(String(obj)) + '</' + tagName + '>\n';
            return xml;
        }

        if (Array.isArray(obj)) {
            // Each array item gets its own element with the parent tag name
            for (var i = 0; i < obj.length; i++) {
                xml += jsonToXml(obj[i], indent, tagName);
            }
            return xml;
        }

        // Object
        var keys = Object.keys(obj);

        // Separate attribute keys (prefixed with @) from child element keys
        var attrKeys = [];
        var childKeys = [];
        var textKey = null;

        for (var k = 0; k < keys.length; k++) {
            if (keys[k] === '#text') {
                textKey = keys[k];
            } else if (keys[k].charAt(0) === '@') {
                attrKeys.push(keys[k]);
            } else {
                childKeys.push(keys[k]);
            }
        }

        // Build opening tag with attributes
        xml += spaces + '<' + tagName;
        for (var a = 0; a < attrKeys.length; a++) {
            xml += ' ' + attrKeys[a].substring(1) + '="' + escapeXml(String(obj[attrKeys[a]])) + '"';
        }

        if (childKeys.length === 0 && textKey === null) {
            xml += '/>\n';
            return xml;
        }

        xml += '>';

        if (textKey !== null && childKeys.length === 0) {
            // Text-only node with attributes
            xml += escapeXml(String(obj[textKey])) + '</' + tagName + '>\n';
            return xml;
        }

        xml += '\n';

        if (textKey !== null) {
            xml += spaces + '  ' + escapeXml(String(obj[textKey])) + '\n';
        }

        // Child elements
        for (var c = 0; c < childKeys.length; c++) {
            var childTag = childKeys[c];
            xml += jsonToXml(obj[childTag], indent + 1, childTag);
        }

        xml += spaces + '</' + tagName + '>\n';
        return xml;
    }

    function convertJsonToXml() {
        var input = inputArea.value.trim();
        if (!input) {
            UIUtils.updateStatus('xml-status', 'Input is empty', 'invalid');
            return;
        }

        try {
            var parsed = JSON.parse(input);
            var rootTag = (rootTagInput.value.trim()) || 'root';

            var xmlStr = '<?xml version="1.0" encoding="UTF-8"?>\n';

            if (Array.isArray(parsed)) {
                // Wrap array in root element
                xmlStr += '<' + rootTag + '>\n';
                for (var i = 0; i < parsed.length; i++) {
                    xmlStr += jsonToXml(parsed[i], 1, 'item');
                }
                xmlStr += '</' + rootTag + '>\n';
            } else if (typeof parsed === 'object' && parsed !== null) {
                xmlStr += jsonToXml(parsed, 0, rootTag);
            } else {
                xmlStr += '<' + rootTag + '>' + escapeXml(String(parsed)) + '</' + rootTag + '>\n';
            }

            outputArea.textContent = xmlStr;
            UIUtils.updateStatus('xml-status', 'Converted to XML', 'valid');
        } catch (err) {
            UIUtils.updateStatus('xml-status', 'Invalid JSON: ' + err.message, 'invalid');
        }
    }

    // ─── XML → JSON ───
    function xmlToJson(xmlStr) {
        var parser = new DOMParser();
        var doc = parser.parseFromString(xmlStr, 'application/xml');

        // Check for parse errors
        var parseError = doc.querySelector('parsererror');
        if (parseError) {
            throw new Error('XML Parse Error: ' + parseError.textContent.substring(0, 200));
        }

        function nodeToJson(node) {
            var result = {};
            var hasChildren = false;
            var hasText = false;
            var textContent = '';

            // Collect attributes
            if (node.attributes && node.attributes.length > 0) {
                for (var a = 0; a < node.attributes.length; a++) {
                    var attr = node.attributes[a];
                    result['@' + attr.name] = parseValue(attr.value);
                    hasChildren = true;
                }
            }

            // Collect child elements and text nodes
            var elementChildren = {};
            for (var i = 0; i < node.childNodes.length; i++) {
                var child = node.childNodes[i];

                if (child.nodeType === 1) {
                    // Element node
                    var childName = child.nodeName;
                    var childValue = nodeToJson(child);

                    if (elementChildren[childName] !== undefined) {
                        // Already exists → make array
                        if (!Array.isArray(result[childName])) {
                            result[childName] = [result[childName]];
                        }
                        result[childName].push(childValue);
                    } else {
                        elementChildren[childName] = true;
                        result[childName] = childValue;
                    }
                    hasChildren = true;
                } else if (child.nodeType === 3 || child.nodeType === 4) {
                    // Text or CDATA node
                    var trimmed = child.nodeValue.trim();
                    if (trimmed) {
                        textContent += trimmed;
                        hasText = true;
                    }
                }
            }

            if (hasText && hasChildren) {
                // Mixed content — store text as #text
                result['#text'] = parseValue(textContent);
                return result;
            } else if (hasText && !hasChildren) {
                // Text-only node
                return parseValue(textContent);
            } else if (!hasChildren && !hasText) {
                // Empty element
                return null;
            }

            return result;
        }

        return nodeToJson(doc.documentElement);
    }

    function parseValue(val) {
        if (val === 'null') return null;
        if (val === 'true') return true;
        if (val === 'false') return false;
        if (val !== '' && !isNaN(Number(val)) && val.trim() === val) return Number(val);
        return val;
    }

    function convertXmlToJson() {
        var input = inputArea.value.trim();
        if (!input) {
            UIUtils.updateStatus('xml-status', 'Input is empty', 'invalid');
            return;
        }

        try {
            var jsonObj = xmlToJson(input);
            var jsonStr = JSON.stringify(jsonObj, null, 2);

            // Syntax highlight
            outputArea.innerHTML = UIUtils.syntaxHighlight(jsonStr);
            UIUtils.updateStatus('xml-status', 'Converted to JSON', 'valid');
        } catch (err) {
            UIUtils.updateStatus('xml-status', 'Invalid XML: ' + err.message, 'invalid');
        }
    }

    // ─── Event Listeners ───
    btnJsonToXml.addEventListener('click', convertJsonToXml);
    btnXmlToJson.addEventListener('click', convertXmlToJson);

    btnClear.addEventListener('click', function () {
        inputArea.value = '';
        outputArea.textContent = '';
        UIUtils.updateStatus('xml-status', 'Awaiting Input', '');
    });

    btnCopy.addEventListener('click', function () {
        var text = outputArea.textContent || outputArea.innerText || '';
        UIUtils.copyToClipboard(text, btnCopy);
    });
});
