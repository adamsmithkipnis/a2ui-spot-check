// Tally: for each pair, how often each screen was picked, split by who was picking.
const cfg = window.SPOT_CHECK ?? {};
const api = (cfg.apiUrl || '').replace(/\/$/, '');
const root = document.getElementById('tally');
const WHO = {author: 'Author', designer: 'Designers', renter: 'Renters', guest: 'Guests'};
const REASON = {'fewer-steps': 'fewer steps', clearer: 'clearer', 'less-to-read': 'less to read', 'more-trustworthy': 'more trustworthy', other: 'something else'};
const h = (tagName, attrs = {}, ...kids) => {
  const el = document.createElement(tagName);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) el.setAttribute(k, v);
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
};
const pct = (n, of) => of ? `${Math.round(100 * n / of)}%` : '';

const head = h('header', {class: 'tally-head'},
  h('h1', {}, 'Spot check tally'),
  h('p', {}, 'How often each screen was picked as the lower-effort reply. The author made the pairs and knows which is which, so author picks are listed on their own row. With this few picks, read the counts as a direction, not a result.'),
  h('p', {class: 'links'}, 'Review links: ',
    ['designer', 'renter', 'author'].map(t => h('a', {href: `./?tag=${t}`}, `for ${WHO[t].toLowerCase()}`))));

async function load() {
  const headers = {'content-type': 'application/json'};
  if (cfg.apiKey) headers.apikey = cfg.apiKey;
  const [tallyRes, dataRes] = await Promise.all([
    fetch(`${api}/rest/v1/rpc/tally`, {method: 'POST', headers, body: '{}'}), fetch('data.json')]);
  if (!tallyRes.ok) throw new Error(`tally ${tallyRes.status}`);
  const img = new Map((await dataRes.json()).pairs.flatMap(p => p.screens.map(s => [s.token, s.img])));
  return {rows: await tallyRes.json(), img};
}

function pairBlock(p, img) {
  const total = p.by_tag.reduce((n, t) => n + t.n, 0);
  const reasons = (tagName, variant) => p.reasons.filter(r => r.tag === tagName && r.variant === variant)
    .sort((x, y) => y.n - x.n).map(r => `${REASON[r.reason]} (${r.n})`).join(', ');
  return h('section', {class: 'tally-pair'},
    h('div', {},
      h('h2', {}, p.scenario.replace(/^M-\d+\s+/, '')),
      h('p', {class: 'meta'}, p.pair_type === 'attribute' ? `Attribute: ${p.label}` : p.change),
      h('p', {class: 'meta'}, `“${p.user_message}”`),
      h('div', {class: 'thumbs', style: 'margin-top:1rem'},
        [['a', p.a_token, p.a_label, 'var(--ink)'], ['b', p.b_token, p.b_label, 'var(--pick)']].map(([v, token, label, color]) =>
          h('figure', {}, h('img', {src: img.get(token), alt: `Screen ${v.toUpperCase()}: ${label}`, loading: 'lazy'}),
            h('figcaption', {}, h('b', {}, h('span', {class: 'key', style: `background:${color}`}), `Screen ${v.toUpperCase()}`), label))))),
    total === 0
      ? h('p', {class: 'meta'}, 'No picks for this pair yet.')
      : h('div', {},
          h('table', {},
            h('thead', {}, h('tr', {}, h('th', {}, 'Who'), h('th', {class: 'num'}, 'Picks'), h('th', {class: 'num'}, 'A'), h('th', {class: 'num'}, 'Same'), h('th', {class: 'num'}, 'B'), h('th', {}, 'Split'))),
            h('tbody', {}, p.by_tag.map(t => h('tr', {},
              h('td', {}, WHO[t.tag] ?? t.tag), h('td', {class: 'num'}, String(t.n)),
              h('td', {class: 'num'}, `${t.a}`), h('td', {class: 'num'}, `${t.same}`), h('td', {class: 'num'}, `${t.b}`),
              h('td', {}, `${pct(t.a, t.n)} A, ${pct(t.b, t.n)} B`,
                h('div', {class: 'bar', role: 'img', 'aria-label': `${t.a} picked A, ${t.same} said the same, ${t.b} picked B`},
                  h('i', {class: 'a', style: `width:${100 * t.a / t.n}%`}), h('i', {class: 'same', style: `width:${100 * t.same / t.n}%`}), h('i', {class: 'b', style: `width:${100 * t.b / t.n}%`}))))))),
          p.by_tag.map(t => {
            const a = reasons(t.tag, 'a'), b = reasons(t.tag, 'b');
            return (a || b) && h('p', {class: 'reasons'}, `${WHO[t.tag] ?? t.tag}: `, a && `A for ${a}`, a && b && '; ', b && `B for ${b}`, '.');
          })));
}

try {
  const {rows, img} = await load();
  const any = rows.some(p => p.by_tag.length);
  root.replaceChildren(...[head,
    !any && h('p', {class: 'empty'}, 'No picks yet. Open a review link above and make some, or send the link to the people you want to hear from.'),
    ...rows.map(p => pairBlock(p, img))].filter(Boolean));
} catch (err) {
  console.error(err);
  root.replaceChildren(head, h('p', {class: 'empty'}, 'The tally couldn’t be loaded. Check that the database address and key in config.js are set, then reload.'));
}
