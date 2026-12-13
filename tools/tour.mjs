// Opens the built app once and screenshots many states: node tools/tour.mjs OUTDIR WxH 'name|#/hash|js|wait' ...
import { chromium } from 'playwright-core'; import { pathToFileURL } from 'node:url';
const [dir, size, ...steps] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const p = await b.newPage({ viewport: { width: w, height: h } }); let at = ''; const seen = new Set(), log = (...a) => { const s = a.join(' ').slice(0, 500); if (!seen.has(s)) { seen.add(s); console.log(`[${at}]`, s); } };
p.on('pageerror', e => log('PAGE ERROR', e.stack)); p.on('console', m => ['error', 'warning'].includes(m.type()) && log(m.type(), m.text())); p.on('request', r => /^https?:/.test(r.url()) && log('NETWORK', r.url()));
await p.goto(pathToFileURL('dist/Riffbook.html').href); await p.waitForTimeout(600);
for (const s of steps) { const [name, hash, js, wait = 900] = s.split('|'); at = name; if (hash) await p.evaluate(x => { location.hash = x; }, hash); await p.waitForTimeout(250); if (js) { const r = await p.evaluate(js).catch(e => 'EVAL ' + e.message); if (r !== undefined && r !== null) console.log(`[${name}]`, JSON.stringify(r).slice(0, 1500)); } await p.waitForTimeout(+wait); await p.screenshot({ path: `${dir}/${name}.png` }); }
await b.close();
