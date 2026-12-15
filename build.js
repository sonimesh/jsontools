#!/usr/bin/env node
'use strict';

// Zero-dependency production build: concatenates every <script src> in index.html
// into one content-hashed bundle, content-hashes style.css, and writes dist/ for
// static hosting (Vercel outputDirectory). Syntax-checks every file with vm.Script
// before writing, so a broken tool fails the deploy instead of shipping.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');
const EXCLUDE_DIRS = new Set(['.git', '.github', '.vercel', '.and-code', 'node_modules', 'dist', 'api', 'lib']);
const EXCLUDE_FILES = new Set([
    'server.js',
    'Dockerfile',
    '.dockerignore',
    '.vercelignore',
    '.gitignore',
    'package.json',
    'package-lock.json',
    'README.md',
    'PHASE1_COMPLETE_PHASE2_PLAN.md',
    'style.css'
]);

function fail(message) {
    console.error('build: ERROR ' + message);
    process.exit(1);
}

function syntaxCheck(code, filename) {
    try {
        new vm.Script(code, { filename });
    } catch (err) {
        fail('syntax error in ' + filename + ': ' + err.message);
    }
}

function shortHash(content) {
    return crypto.createHash('sha256').update(content).digest('hex').slice(0, 10);
}

function copyTree(srcDir, dstDir) {
    fs.mkdirSync(dstDir, { recursive: true });
    for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
            if (EXCLUDE_DIRS.has(entry.name)) continue;
            copyTree(path.join(srcDir, entry.name), path.join(dstDir, entry.name));
        } else {
            if (EXCLUDE_FILES.has(entry.name)) continue;
            fs.copyFileSync(path.join(srcDir, entry.name), path.join(dstDir, entry.name));
        }
    }
}

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const scriptRe = /[ \t]*<script src="([^"]+)"><\/script>\r?\n?/g;
const scripts = [];
let match;
let firstScript = null;
let lastScriptEnd = 0;
while ((match = scriptRe.exec(html)) !== null) {
    const src = match[1];
    if (/^(?:https?:)?\/\//i.test(src) || src.startsWith('/')) fail('external or root-absolute script not supported: ' + src);
    if (!firstScript) firstScript = match;
    lastScriptEnd = scriptRe.lastIndex;
    scripts.push(src);
}
if (scripts.length < 2) fail('expected many <script src> tags in index.html, found ' + scripts.length);

let bundleJs = '';
for (const src of scripts) {
    const full = path.join(ROOT, src);
    if (!fs.existsSync(full)) fail('missing script file: ' + src);
    const code = fs.readFileSync(full, 'utf8');
    syntaxCheck(code, src);
    bundleJs += '\n;\n// ==== ' + src + ' ====\n' + code.replace(/\s+$/, '') + '\n';
}
syntaxCheck(bundleJs, 'bundle.js');
syntaxCheck(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), 'sw.js');

const cssPath = path.join(ROOT, 'style.css');
const css = fs.readFileSync(cssPath, 'utf8');
const jsHash = shortHash(bundleJs);
const cssHash = shortHash(css);

const removedRegion = html.slice(firstScript.index, lastScriptEnd);
const residual = removedRegion.replace(/[ \t]*<script src="[^"]+"><\/script>\r?\n?/g, '').trim();
if (residual) fail('unexpected content inside the script block: ' + residual.slice(0, 120));

const indent = (firstScript[0].match(/^[ \t]*/) || [''])[0];
let outHtml = html.slice(0, firstScript.index)
    + indent + '<script src="bundle.' + jsHash + '.js"></script>\n'
    + html.slice(lastScriptEnd);

const scriptTagCount = (outHtml.match(/<script\b/g) || []).length;
if (scriptTagCount !== 1) fail('rewritten index.html should contain exactly one <script> tag, found ' + scriptTagCount);

const cssTag = '<link rel="stylesheet" href="style.css">';
if (outHtml.indexOf(cssTag) === -1) fail('style.css <link> not found in index.html');
outHtml = outHtml.replace(cssTag, '<link rel="stylesheet" href="style.' + cssHash + '.css">');

fs.rmSync(DIST, { recursive: true, force: true });
copyTree(ROOT, DIST);
fs.writeFileSync(path.join(DIST, 'bundle.' + jsHash + '.js'), bundleJs);
fs.writeFileSync(path.join(DIST, 'style.' + cssHash + '.css'), css);
fs.writeFileSync(path.join(DIST, 'index.html'), outHtml);

// debug.html keeps its per-script tags (that isolation is the diagnostic);
// only the stylesheet reference needs the hashed name in dist/.
const debugSrc = path.join(ROOT, 'debug.html');
if (fs.existsSync(debugSrc)) {
    const debugHtml = fs.readFileSync(debugSrc, 'utf8');
    if (debugHtml.indexOf(cssTag) === -1) fail('style.css <link> not found in debug.html');
    fs.writeFileSync(path.join(DIST, 'debug.html'), debugHtml.replace(cssTag, '<link rel="stylesheet" href="style.' + cssHash + '.css">'));
}

let fileCount = 0;
let byteCount = 0;
(function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else { fileCount++; byteCount += fs.statSync(full).size; }
    }
})(DIST);

console.log('build: ' + scripts.length + ' scripts -> bundle.' + jsHash + '.js ('
    + (Buffer.byteLength(bundleJs) / 1024).toFixed(1) + ' KB)');
console.log('build: style.css -> style.' + cssHash + '.css');
console.log('build: dist/ ready — ' + fileCount + ' files, '
    + (byteCount / 1024 / 1024).toFixed(2) + ' MB');
