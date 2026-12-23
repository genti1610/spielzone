// node render.mjs [ids…|all] [--draft] [--spp n] [--out dir] [--root projectDir] [--lib path/to/lib.mjs]
// Renders the covers with the path tracer (GPU, about one minute per image) and writes 800x600 WebP files (max. 60 KB).
//   --draft  quick noisy preview.  Default --out is assets/covers; use another folder for drafts.
//   --lib    module exporting withBrowser(fn, { maxMs }); without it a local playwright-core and Chrome are used.
// Needs ffmpeg and cwebp. One id per call keeps the browser below its time limit.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const a = process.argv.slice(2); const opt = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a.splice(i, 2)[1]; };
const root = path.resolve(opt('root', path.join(here, '../..'))), out = path.resolve(opt('out', path.join(root, 'assets/covers')));
const lib = opt('lib', ''); const spp = Number(opt('spp', 0)); const draft = a.includes('--draft');
let ids = a.filter((x) => !x.startsWith('--'));
const { withBrowser } = lib ? await import(path.resolve(lib)) : { withBrowser: async (fn) => { const { chromium } = await import('playwright-core'); const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] }); try { return await fn(b); } finally { await b.close(); } } };
const types = { '.js': 'text/javascript', '.html': 'text/html', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const base = u.startsWith('/covers/') ? here : root; const f = path.join(base, u.startsWith('/covers/') ? u.slice(8) : u); if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r); });
await new Promise((r) => server.listen(0, '127.0.0.1', r)); fs.mkdirSync(out, { recursive: true });
const [w, h, s] = draft ? [800, 600, spp || 40] : [1200, 900, spp || 190];
await withBrowser(async (b) => {
  const ctx = await b.newContext({ viewport: { width: 800, height: 600 } });
  const open = async () => { const p = await ctx.newPage(); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|404/.test(m.text()) && console.log('[' + m.type() + ']', m.text().slice(0, 400))); p.on('pageerror', (e) => console.log('[pageerror]', e.stack)); await p.goto(`http://127.0.0.1:${server.address().port}/covers/page.html`); await p.waitForFunction('window.ready', null, { timeout: 15000 }); return p; };
  if (!ids.length || ids.includes('all')) { const p = await open(); ids = await p.evaluate(async () => Object.keys((await import('./scenes.js')).scenes)); await p.close(); }
  for (const id of ids) {
    const p = await open(); const t = Date.now();
    try {
      const { url, info } = await p.evaluate(([i, o]) => window.renderCover(i, o), [id, { width: w, height: h, samples: s, bands: draft ? 1 : 3 }]);
      const png = path.join(out, id + '.png'), small = path.join(out, id + '.small.png'), webp = path.join(out, id + '.webp'); fs.writeFileSync(png, Buffer.from(url.split(',')[1], 'base64'));
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', '' + (draft ? '' : 'nlmeans=s=1.4:p=5:r=9,') + 'scale=800:600:flags=lanczos', small]);
      let q = 90; do { execFileSync('cwebp', ['-quiet', '-q', String(q), '-m', '6', '-pass', '6', '-sharp_yuv', small, '-o', webp]); q -= 3; } while (fs.statSync(webp).size > 60 * 1024 && q > 30);
      fs.rmSync(png); fs.rmSync(small); console.log(id, `q${q + 3}`, (fs.statSync(webp).size / 1024).toFixed(1) + ' KB', ((Date.now() - t) / 1000).toFixed(1) + ' s |', info);
    } catch (e) { console.log(id, 'FAILED', String(e.message).slice(0, 900)); }
    await p.close();
  }
  await ctx.close();
}, { maxMs: 170000 });
server.close();
