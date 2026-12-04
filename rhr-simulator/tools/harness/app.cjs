// Dev-only: loads the production build (dist/) in headless Chromium through
// Playwright routing, runs scripted steps and writes screenshots.
// usage: node tools/harness/app.cjs '<steps json [{js, wait, shot}]>' outPrefix [width height]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const DIST = path.resolve(__dirname, '../..', process.env.DIST || 'dist');
const TYPES = { '.js': 'application/javascript', '.html': 'text/html', '.css': 'text/css', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.json': 'application/json' };
(async () => {
  const [stepsJson, out, W = 1400, H = 860] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: +W, height: +H } });
  p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('CONSOLE', m.text().slice(0, 300)); });
  await p.route('http://app.test/**', (r) => {
    let u = decodeURIComponent(new URL(r.request().url()).pathname);
    if (u === '/') u = '/index.html';
    const f = path.join(DIST, u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf ' + u });
    r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' });
  });
  await p.goto('http://app.test/');
  await p.waitForFunction(() => window.app && window.app.rig.loaded, null, { timeout: 180000 });
  let i = 0;
  for (const s of JSON.parse(stepsJson)) {
    if (s.js) { const o = await p.evaluate(s.js); if (o !== undefined) console.log(i, JSON.stringify(o)); }
    if (s.wait) await p.waitForTimeout(s.wait);
    if (s.shot) await p.screenshot({ path: `${out}${s.shot}.png` });
    i++;
  }
  await b.close();
})();
