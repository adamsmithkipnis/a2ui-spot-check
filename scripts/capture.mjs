// Renders every pair with the real A2UI renderer in a headless browser and saves one image per
// screen to shots/. Run `npm run build` first. THEME=0 turns the test theme off.
import {createRequire} from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = path.resolve('dist');
const types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json'};
const srv = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html')));
  if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {'content-type': types[path.extname(p)] || 'application/octet-stream'}); fs.createReadStream(p).pipe(res);
}).listen(0);
const port = srv.address().port, theme = process.env.THEME === '0' ? '' : '&theme=1';
const ids = process.argv.length > 2 ? process.argv.slice(2) : JSON.parse(fs.readFileSync('pairs/index.json', 'utf8')).map(p => p.id);
fs.mkdirSync('shots', {recursive: true});
const browser = await chromium.launch(); let problems = 0;
for (const id of ids) for (const v of ['a', 'b']) {
  const page = await browser.newPage({viewport: {width: 422, height: 900}, deviceScaleFactor: 2});
  const logs = []; page.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(m.text().slice(0, 200)); }); page.on('pageerror', e => logs.push(String(e).slice(0, 200)));
  await page.goto(`http://localhost:${port}/?pair=${id}&v=${v}${theme}`); await page.waitForFunction('window.__ready===true'); await page.waitForTimeout(500);
  await page.locator('#screen').screenshot({path: `shots/${id}-${v}.png`, omitBackground: true});
  if (logs.length) problems++;
  console.log(`${logs.length ? 'WARN' : 'ok  '} ${id}-${v}${logs.length ? '  ' + logs.join(' | ') : ''}`); await page.close();
}
await browser.close(); srv.close(); process.exit(problems ? 1 : 0);
