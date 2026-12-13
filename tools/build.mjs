// Builds one offline HTML file: dist/Riffbook.html
import { build } from 'esbuild'; import { writeFileSync, mkdirSync, statSync } from 'node:fs'; import { resolve } from 'node:path';
mkdirSync('dist', { recursive: true });
const dev = process.argv.includes('--dev'), base = { bundle: true, write: false, minify: !dev, format: 'iife', target: 'es2022', jsx: 'automatic', loader: { '.woff2': 'dataurl', '.bin': 'binary', '.json': 'json' }, define: { 'process.env.NODE_ENV': '"production"', global: 'globalThis' }, logLevel: 'error' };
const app = await build({ ...base, entryPoints: ['src/main.jsx'], outdir: 'x' });
const heavy = await build({ ...base, entryPoints: ['src/import/heavy.js'], globalName: 'RB_HEAVY', alias: { '@tensorflow/tfjs': resolve('src/import/tf-slim.js') }, external: ['node:*', 'fs', 'path', 'util', 'crypto', 'worker_threads'] });
const js = app.outputFiles.find(f => f.path.endsWith('.js')).text, css = app.outputFiles.find(f => f.path.endsWith('.css'))?.text || '', safe = s => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const icon = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M4 5q12-5 24 0 1 13-12 25Q3 18 4 5z" fill="#ff5a1f" stroke="#000" stroke-width="3"/></svg>')}`;
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Riffbook</title><meta name="author" content="nipanko (Tried Indie)"><link rel="icon" href="${icon}"><style>${css}</style></head>
<body><div id="app"></div><script type="text/plain" id="heavy">${safe(heavy.outputFiles[0].text)}</script><script>${safe(js)}</script></body></html>`;
writeFileSync('dist/Riffbook.html', html);
console.log(`dist/Riffbook.html ${(statSync('dist/Riffbook.html').size / 1e6).toFixed(1)} MB (app ${(js.length / 1e6).toFixed(2)}, readers ${(heavy.outputFiles[0].text.length / 1e6).toFixed(2)}, css ${(css.length / 1e6).toFixed(2)})`);
