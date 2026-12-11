// Local stand-in for hosting: serves site/ and answers the two database calls the pages make
// (add a pick, read the tally) from memory, applying the same rules as supabase/schema.sql.
// Run `npm run site` first. Usage: node scripts/dev-server.mjs [port]
import http from 'http'; import fs from 'fs'; import path from 'path';
import {pairCode, variantToken} from './lib.mjs';

const TAGS = ['author', 'designer', 'renter', 'guest', 'test'];
const REASONS = ['fewer-steps', 'clearer', 'less-to-read', 'more-trustworthy', 'other'];
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2'};

export function startServer(port = 0) {
  const root = path.resolve('site');
  const index = JSON.parse(fs.readFileSync('pairs/index.json', 'utf8'));
  const pairs = index.map(p => ({...p, code: pairCode(p.id), a: variantToken(p.id, 'a'), b: variantToken(p.id, 'b')}));
  const byCode = new Map(pairs.map(p => [p.code, p]));
  const picks = [];

  const addPick = k => {
    const p = byCode.get(k.pair_code);
    const ok = p && TAGS.includes(k.tag) && /^[0-9a-f-]{36}$/.test(k.session_id ?? '')
      && [p.a, p.b].includes(k.first_token) && (k.choice_token === null || [p.a, p.b].includes(k.choice_token))
      && (k.reason === null || (REASONS.includes(k.reason) && k.choice_token !== null))
      && Number.isInteger(k.position) && k.position >= 1;
    if (!ok) return 400;
    if (picks.some(x => x.session_id === k.session_id && x.pair_code === k.pair_code)) return 409;
    picks.push(k); return 201;
  };
  const tally = () => [...pairs].sort((x, y) => x.id.localeCompare(y.id)).map(p => {
    const rows = picks.filter(k => k.pair_code === p.code && k.tag !== 'test');
    const variant = k => k.choice_token === p.a ? 'a' : k.choice_token === p.b ? 'b' : null;
    const reasons = new Map();
    for (const k of rows) if (k.reason && variant(k)) { const key = `${k.tag}|${variant(k)}|${k.reason}`; reasons.set(key, (reasons.get(key) ?? 0) + 1); }
    return {
      pair_id: p.id, scenario: p.scenario, pair_type: p.pairType, label: p.attribute ?? 'before and after', change: p.change ?? null,
      user_message: p.userMessage, a_label: p.aLabel, b_label: p.bLabel, a_token: p.a, b_token: p.b,
      by_tag: [...new Set(rows.map(k => k.tag))].sort().map(tag => {
        const r = rows.filter(k => k.tag === tag);
        return {tag, n: r.length, a: r.filter(k => variant(k) === 'a').length, b: r.filter(k => variant(k) === 'b').length,
          same: r.filter(k => k.choice_token === null).length, chose_first: r.filter(k => k.choice_token === k.first_token).length};
      }),
      reasons: [...reasons].sort().map(([key, n]) => { const [tag, v, reason] = key.split('|'); return {tag, variant: v, reason, n}; }),
    };
  });

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const body = () => new Promise(done => { let s = ''; req.on('data', c => { s += c; }); req.on('end', () => done(s)); });
    if (req.method === 'POST' && url.pathname === '/rest/v1/picks')
      return body().then(s => { let code = 400; try { code = addPick(JSON.parse(s)); } catch { /* 400 */ } res.writeHead(code); res.end(); });
    if (req.method === 'POST' && url.pathname === '/rest/v1/rpc/tally')
      return body().then(() => { res.writeHead(200, {'content-type': 'application/json'}); res.end(JSON.stringify(tally())); });
    if (url.pathname === '/config.js') {   // locally, the pages talk to this server, not the hosted database
      res.writeHead(200, {'content-type': 'text/javascript'}); return res.end("window.SPOT_CHECK = {apiUrl: '', apiKey: ''};");
    }
    const file = path.join(root, decodeURIComponent(url.pathname.replace(/\/$/, '/index.html')));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, {'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream'});
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(ready => server.listen(port, () => ready({server, port: server.address().port, picks, pairs})));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const {port} = await startServer(Number(process.argv[2] ?? 4173));
  console.log(`review: http://localhost:${port}/?tag=author\ntally:  http://localhost:${port}/tally.html`);
}
