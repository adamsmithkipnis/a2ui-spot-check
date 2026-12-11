// End-to-end test of the review flow. By default it runs against the local dev server.
// With BASE_URL set (for example the live site) it runs one session tagged "test", which the
// tally leaves out, and skips the checks that need to read stored picks.
// SHOTS=dir saves screenshots of the review page and tally.
import {createRequire} from 'module'; import fs from 'fs'; import assert from 'assert';
import {startServer} from './dev-server.mjs';
import {pairCode, variantToken} from './lib.mjs';
const {chromium, devices} = createRequire(import.meta.url)('playwright');

const live = process.env.BASE_URL?.replace(/\/$/, '');
const local = live ? null : await startServer();
const base = live ?? `http://localhost:${local.port}`;
const shots = process.env.SHOTS; if (shots) fs.mkdirSync(shots, {recursive: true});
const index = JSON.parse(fs.readFileSync('pairs/index.json', 'utf8'));
const variantOf = new Map(index.flatMap(p => ['a', 'b'].map(v => [variantToken(p.id, v), v])));
const browser = await chromium.launch();

// Runs one whole session. `want` is 'a', 'b' or 'same'; returns what was seen along the way.
async function session(context, tag, want, name) {
  const page = await context.newPage(); const errors = [], saves = [];
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.url().includes('/rest/v1/picks')) saves.push(r.status()); });
  await page.goto(`${base}/?tag=${tag}`);
  await page.getByRole('heading', {name: 'Better with one, or two?'}).waitFor();
  if (shots) await page.screenshot({path: `${shots}/${name}-intro.png`});
  await page.getByRole('button', {name: 'Start'}).click();
  const firstSides = [];
  for (let i = 0; i < index.length; i++) {
    await page.getByText(`${i + 1} of ${index.length}`).waitFor();
    const tokens = await page.locator('.screen input').evaluateAll(els => els.map(e => e.value));
    assert.equal(tokens.length, 2);
    firstSides.push(variantOf.get(tokens[0]));
    const src = await page.locator('.screen img').evaluateAll(els => els.map(e => e.getAttribute('src')));
    assert.ok(src.every(s => /^img\/[0-9a-f]{16}\.png$/.test(s)), 'image names must not reveal the variant');
    assert.ok(await page.locator('.screen img').evaluateAll(els => els.every(e => e.complete && e.naturalWidth > 0)), 'images load');
    assert.ok(await page.getByRole('button', {name: /Next|Finish/}).isDisabled(), 'cannot continue without a pick');
    if (want === 'same') await page.getByLabel('About the same').check();
    else {
      await page.locator(`.screen input[value="${tokens.find(t => variantOf.get(t) === want)}"]`).check();
      assert.ok(await page.getByRole('button', {name: /Next|Finish/}).isDisabled(), 'a reason is required with a pick');
      await page.getByLabel(want === 'a' ? 'Fewer steps' : 'Clearer').check();
    }
    if (shots && i === 0) await page.screenshot({path: `${shots}/${name}-pair.png`, fullPage: true});
    await page.getByRole('button', {name: /Next|Finish/}).click();
  }
  await page.getByRole('heading', {name: 'That’s all of them.'}).waitFor();
  if (shots) await page.screenshot({path: `${shots}/${name}-done.png`});
  assert.deepEqual(errors, [], 'no page errors');
  assert.equal(saves.length, index.length, 'one save per pair');
  assert.ok(saves.every(s => s === 201), `every pick saved (${saves.join(',')})`);
  const page2 = page; return {firstSides, page: page2};
}

if (live) {
  await session(await browser.newContext({viewport: {width: 1200, height: 900}}), 'test', 'a', 'live');
  console.log(`live session saved ${index.length} picks tagged "test" at ${base}`);
} else {
  const desktop = await browser.newContext({viewport: {width: 1200, height: 900}, deviceScaleFactor: 1});
  const phone = await browser.newContext({...devices['iPhone 13']});
  await session(desktop, 'designer', 'a', 'desktop');
  await session(await browser.newContext({viewport: {width: 1200, height: 900}}), 'designer', 'same', 'desktop2');
  const r = await session(phone, 'renter', 'b', 'phone');
  await session(await browser.newContext(), 'test', 'b', 'test');
  await session(await browser.newContext(), 'nonsense', 'b', 'guest');

  // Stored picks carry the right variant, tag and position.
  const P = local.picks;
  assert.equal(P.length, index.length * 5);
  for (const k of P.filter(k => k.tag === 'renter')) assert.equal(variantOf.get(k.choice_token), 'b');
  assert.deepEqual(P.filter(k => k.tag === 'renter').map(k => k.position), index.map((_, i) => i + 1));
  assert.ok(P.every(k => k.duration_ms >= 0 && k.first_token));
  assert.equal(new Set(P.map(k => k.session_id)).size, 5);

  // Duplicate and malformed picks are refused.
  const post = body => fetch(`${base}/rest/v1/picks`, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)}).then(x => x.status);
  assert.equal(await post(P[0]), 409);
  assert.equal(await post({...P[0], session_id: crypto.randomUUID(), tag: 'admin'}), 400);
  assert.equal(await post({...P[0], session_id: crypto.randomUUID(), choice_token: 'zzz'}), 400);
  assert.equal(await post({...P[0], session_id: crypto.randomUUID(), choice_token: null, reason: 'clearer'}), 400);

  // Tally: counts by tag, test rows left out, unknown tags counted as guests.
  const tally = await (await fetch(`${base}/rest/v1/rpc/tally`, {method: 'POST', body: '{}'})).json();
  assert.equal(tally.length, index.length);
  for (const p of tally) {
    const t = Object.fromEntries(p.by_tag.map(x => [x.tag, x]));
    assert.deepEqual(Object.keys(t).sort(), ['designer', 'guest', 'renter']);
    assert.deepEqual([t.designer.n, t.designer.a, t.designer.same, t.designer.b], [2, 1, 1, 0]);
    assert.deepEqual([t.renter.n, t.renter.b], [1, 1]);
    assert.equal(p.a_token, variantToken(p.pair_id, 'a'));
  }

  // The tally page renders the same numbers.
  const page = await desktop.newPage(); await page.goto(`${base}/tally.html`);
  await page.locator('.tally-pair').first().waitFor();
  assert.equal(await page.locator('.tally-pair').count(), index.length);
  assert.ok((await page.locator('.tally-pair').first().innerText()).includes('Designers'));
  if (shots) await page.screenshot({path: `${shots}/tally.png`, fullPage: true});

  // Refreshing mid-session resumes on the same pair.
  const ctx = await browser.newContext(); const pg = await ctx.newPage();
  await pg.goto(`${base}/?tag=designer`); await pg.getByRole('button', {name: 'Start'}).click();
  await pg.getByLabel('About the same').check(); await pg.getByRole('button', {name: 'Next'}).click();
  await pg.getByText(`2 of ${index.length}`).waitFor(); await pg.reload(); await pg.getByText(`2 of ${index.length}`).waitFor();

  // Left-right order is actually shuffled (12 fair coin flips all landing the same way: 1 in 2048).
  const sides = [...r.firstSides, ...(await session(await browser.newContext(), 'test', 'same', 'shuffle')).firstSides];
  assert.ok(new Set(sides).size === 2, 'both variants appear first sometimes');
  console.log(`e2e passed: ${local.picks.length} picks across ${new Set(local.picks.map(k => k.session_id)).size} sessions`);
}
await browser.close(); local?.server.close();
