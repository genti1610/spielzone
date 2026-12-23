// Records the hover previews from real gameplay. First copy docs/tools/dev.html and dev-client.js to the project folder (git ignores them there) and run
// `npx wrangler dev --port 8787`.
//   node docs/previews/record.mjs <id…|all> [--draft] [--probe] [--out dir] [--lib path/to/lib.mjs]
// --probe: one picture and the DOM outline right before the recording. --draft: writes only to --out, not to assets/.
// What is recorded is described per game in clips.mjs. Every clip dissolves into its own beginning, so it loops.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync, spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { clips } from './clips.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const a = process.argv.slice(2); const opt = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a.splice(i, 2)[1]; };
const work = path.resolve(opt('out', path.join(os.tmpdir(), 'spielzone-clips')));
const { withBrowser } = await import(opt('lib', '../tools/browser.mjs'));
process.setMaxListeners(40);
const draft = a.includes('--draft'), probe = a.includes('--probe');
let ids = a.filter((x) => !x.startsWith('--')); if (ids.includes('all')) ids = Object.keys(clips);
const MAX = 179000;
fs.mkdirSync(work, { recursive: true });

async function record(browser, id) {
  const c = { size: [1120, 700], seconds: 4.6, fade: 0.4, crf: 25, fps: 30, ...clips[id] };
  const [width, height] = c.size, FPS = c.fps, t0 = Date.now();
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, locale: 'de-DE' });
  await ctx.addInitScript({ path: path.join(here, 'clock.js') });
  if (c.store) await ctx.addInitScript((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, c.store);
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log(id, '[error]', m.text().slice(0, 400)));
  page.on('pageerror', (e) => console.log(id, '[pageerror]', String(e.stack).slice(0, 500)));
  // `patch` adds a peephole to a module on its way into the page; the files on disk stay as they are.
  for (const [file, edits] of Object.entries(c.patch || {})) {
    await page.route(`**/js/games/${file}`, async (r) => {
      const res = await r.fetch(); let body = await res.text();
      for (const [from, to] of edits) { if (!body.includes(from)) console.log(id, 'patch does not fit any more:', String(from).slice(0, 80)); body = body.replace(from, () => to); }
      await r.fulfill({ response: res, body });
    });
  }
  const h = {
    page, width, height,
    wait: (ms) => page.evaluate((n) => window.__clock.advance(n, 1000 / 60), ms),      // game time, as fast as possible
    real: (ms) => new Promise((r) => setTimeout(r, ms)),                              // real time, for workers
    js: (code, arg) => page.evaluate(code, arg),
    tap: (sel) => page.evaluate((s) => { const e = [...document.querySelectorAll(s.split('::')[0])].find((x) => !s.includes('::') || x.textContent.includes(s.split('::')[1])); if (!e) throw new Error('nothing to tap: ' + s); e.click(); }, sel),
    hide: (css) => page.addStyleTag({ content: css.includes('{') ? css : `${css}{visibility:hidden!important}` }),
    until: async (code, max = 60000, step = 100) => { for (let t = 0; t < max; t += step) { if (await page.evaluate(code)) return true; await h.wait(step); } console.log(id, 'never happened:', String(code).slice(0, 120)); return false; },
  };
  await page.goto(`http://localhost:8787/dev?m=${c.m}&fn=${c.fn}&seed=${c.seed || 7}${c.query || ''}`);
  await page.waitForFunction('window.__game', null, { timeout: 20000 });
  await page.evaluate(() => document.fonts.ready); await h.real(c.settle ?? 900);
  // Loading takes a different time every time: go on to the same moment, so that the runs differ less.
  await page.evaluate(() => { const c = window.__clock; c.stop(); const n = performance.now(); c.advance(Math.ceil((n + 1) / 6000) * 6000 - n, 1000 / 60); c.reseed(11); });
  if (c.css) await h.hide(c.css);
  await c.play?.(h);
  const cdp = await ctx.newCDPSession(page);
  const shoot = async () => Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 96, optimizeForSpeed: true })).data, 'base64');
  if (probe) {
    fs.writeFileSync(path.join(work, `${id}.probe.jpg`), await shoot());
    console.log(id, await page.evaluate(() => { const out = []; const walk = (e, d) => { if (d > 5 || out.length > 60) return; for (const k of e.children) { if (['STYLE', 'SCRIPT'].includes(k.tagName) || k instanceof SVGElement) continue; const r = k.getBoundingClientRect(); if (r.width && r.height && getComputedStyle(k).visibility !== 'hidden') { out.push('  '.repeat(d) + k.tagName.toLowerCase() + '.' + [...k.classList].join('.') + ` ${r.x | 0},${r.y | 0} ${r.width | 0}x${r.height | 0} ` + (k.children.length ? '' : k.textContent.slice(0, 30))); walk(k, d + 1); } } }; walk(document.getElementById('m'), 0); return '\n' + out.join('\n'); }));
    return ctx.close();
  }
  const raw = path.join(work, `${id}.raw.mp4`), n = Math.round((c.seconds + c.fade) * FPS);
  const crop = c.crop ? `crop=${c.crop.join(':')},` : '';
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', `${crop}scale=560:350:flags=lanczos:out_range=tv,setsar=1,format=yuv420p`, '-c:v', 'libx264', '-qp', '8', '-preset', 'veryfast', raw], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r) => ff.on('close', r));
  for (let i = 0; i < n; i++) {
    await c.frame?.(h, i, i / FPS);
    await page.evaluate((ms) => window.__clock.advance(ms, ms / 2), (1000 / FPS) * (c.speed || 1));
    const img = await shoot(); if (!ff.stdin.write(img)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await done; await ctx.close();
  encode(id, c, raw);
  console.log(id, (fs.statSync(path.join(work, id + '.mp4')).size / 1024).toFixed(0) + ' KB', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
}

function encode(id, c, raw) {
  const out = path.join(work, id + '.mp4'), f = c.fade, end = c.seconds, FPS = c.fps;
  // The tail dissolves into the very first frames, the clip itself starts right after them.
  const loop = f ? `[0:v]split[x][y];[x]trim=start=${f},setpts=PTS-STARTPTS,fps=${FPS}[main];[y]trim=end=${f},setpts=PTS-STARTPTS,fps=${FPS}[head];[main][head]xfade=transition=fade:duration=${f}:offset=${(end - f).toFixed(3)}` : '[0:v]null';
  let crf = c.crf;
  do execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-filter_complex', loop + (c.soft ? `,hqdn3d=${c.soft}` : '') + ',format=yuv420p[v]', '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'veryslow', '-profile:v', 'high', '-tune', 'animation', '-crf', String(crf), '-g', '150', '-color_range', 'tv', '-map_metadata', '-1', '-movflags', '+faststart', out]);
  while (fs.statSync(out).size > MAX && (crf += 1.5) < 45);
  const d = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).toString());
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out, '-vf', `fps=${(6 / d).toFixed(4)},tile=3x2`, '-frames:v', '1', path.join(work, id + '.sheet.png')]);
  console.log(id, `crf ${crf}`, d.toFixed(2) + ' s');
  if (!draft) { fs.mkdirSync(path.join(root, 'assets/previews'), { recursive: true }); fs.copyFileSync(out, path.join(root, 'assets/previews', id + '.mp4')); }
}

for (let i = 0; i < ids.length; i++) {
  if (!clips[ids[i]]) { console.log('unknown:', ids[i]); continue; }
  await withBrowser(async (b) => { try { await record(b, ids[i]); } catch (e) { console.log(ids[i], 'FAILED', String(e.stack).slice(0, 700)); } }, { maxMs: 170000 });
}
