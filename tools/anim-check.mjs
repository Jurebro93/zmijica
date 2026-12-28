// No endless animation may repaint the page: only opacity and transform run on the graphics chip, anything else (a
// pulsing box-shadow, a moving background) makes the phone redraw the menu 60 times a second (it lags, heats up, eats the
// battery). Opens every menu screen of the built page, with the Christmas look and with the things players wear, and
// lists the endless animations that touch anything else. Run after ./build.sh: node tools/anim-check.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), site = path.join(repo, 'site');
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const web = http.createServer((q, r) => { const p = q.url.split('?')[0] === '/' ? '/index.html' : decodeURIComponent(q.url.split('?')[0]), f = path.join(site, p); if (!f.startsWith(site) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
await new Promise(r => web.listen(0, r)); const base = `http://localhost:${web.address().port}`;
const b = await chromium.launch(), page = await (await b.newContext({ ...devices['Pixel 7'] })).newPage(), bad = new Set(), errs = []; let seen = 0;
page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
await page.addInitScript(() => {
  localStorage.setItem('vijuga-xmas', '1'); localStorage.setItem('vijuga-login', 'ana'); localStorage.setItem('vijuga-news-told', '9');
  localStorage.setItem('vijuga-accounts', JSON.stringify({ ana: { name: 'Ana', slug: 'ana', coins: 900, matches: 80, wins: 9, color: 2, owned: ['sk_none', 'bd_none', 'bd_t_gazda', 'x_g_gazda', 'x_g_bow26', 'x_gw_bow26', 'x_fbox'], eq: { skin: 'sk_none', badge: 'bd_t_gazda', pu: '' } } }));
});
await page.goto(base + '/?srvurl=ws://localhost:1'); await page.waitForFunction(() => window.__vijuga && window.__vijuga.profile, null, { timeout: 30000 });
const look = async (where) => {
  const r = await page.evaluate(() => document.getAnimations().filter(a => a.effect && a.effect.getComputedTiming().iterations === Infinity).map(a => {
    const t = a.effect.target, props = new Set(); for (const k of a.effect.getKeyframes()) for (const p of Object.keys(k)) if (!['offset', 'computedOffset', 'easing', 'composite'].includes(p)) props.add(p);
    return { n: a.animationName, on: (t.id ? '#' + t.id : t.className || t.tagName) + (a.effect.pseudoElement || ''), props: [...props].filter(p => !['opacity', 'transform'].includes(p)) }; }));
  seen += r.length; for (const x of r) if (x.props.length) bad.add(`${x.n} (${x.props.join(', ')}) on ${x.on} [${where}]`);
};
for (const t of ['online', 'shop', 'auct', 'board', 'tour', 'local', 'help', 'me', 'chat', 'news', 'play']) {
  await page.evaluate((t) => { document.querySelectorAll('.achov, .updov').forEach(x => x.remove()); for (const id of ['regModal', 'inviteModal']) { const m = document.getElementById(id); if (m) m.hidden = true; } window.__vijuga.navGo(t); }, t); await page.waitForTimeout(350); await look(t);
}
// what only shows with other players about: a live dot, the "you are in" button
await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = '<div class="onbar"><span class="lbl">x</span></div><div class="onhero"><span class="dotlive"></span></div><span class="cbd lbd live"><b class="cg">x</b></span><button class="btn go-online join">x</button><button class="micbtn rec">x</button><div class="hudfx"><span class="fxc big">x</span></div>'; document.querySelector('#menu').prepend(d); });
await page.waitForTimeout(200); await look('live parts');
for (const x of bad) console.log('FAIL ' + x); for (const e of errs) console.log('FAIL script error: ' + e);
if (!seen) console.log('FAIL no endless animation found at all (did the page open?)');
console.log(bad.size || errs.length || !seen ? 'anim-check: not ok' : `anim-check: ok, ${seen} endless animations seen, all of them only opacity/transform`);
await b.close(); web.close(); process.exit(bad.size || errs.length || !seen ? 1 : 0);
