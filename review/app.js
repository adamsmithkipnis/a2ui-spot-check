// Review flow: intro, one pair at a time in random order with the two screens in random
// positions, a pick and a reason, then done. Each pick is saved as soon as it is made.
const cfg = window.SPOT_CHECK ?? {};
const api = (cfg.apiUrl || '').replace(/\/$/, '');
const TAGS = ['author', 'designer', 'renter', 'test'];
const asked = new URLSearchParams(location.search).get('tag');
const tag = TAGS.includes(asked) ? asked : 'guest';
const REASONS = [
  ['fewer-steps', 'Fewer steps'], ['clearer', 'Clearer'], ['less-to-read', 'Less to read'],
  ['more-trustworthy', 'More trustworthy'], ['other', 'Something else'],
];
const KEY = 'spot-check-session';
const app = document.getElementById('app');

const uuid = () => crypto.randomUUID ? crypto.randomUUID()
  : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const shuffle = list => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const h = (tagName, attrs = {}, ...kids) => {
  const el = document.createElement(tagName);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, ''); else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
};
const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
const write = s => { try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window: carry on in memory */ } };

async function savePick(pick) {
  const headers = {'content-type': 'application/json', prefer: 'return=minimal'};
  if (cfg.apiKey) headers.apikey = cfg.apiKey;
  const res = await fetch(`${api}/rest/v1/picks`, {method: 'POST', headers, body: JSON.stringify(pick)});
  if (!res.ok && res.status !== 409) throw new Error(`save failed: ${res.status}`);   // 409: already saved
}

const {pairs} = await (await fetch('data.json')).json();
const byCode = new Map(pairs.map(p => [p.code, p]));
let state = read();
if (!state || state.tag !== tag || state.order.some(o => !byCode.has(o.code))) state = null;

function start() {
  state = {
    sessionId: uuid(), tag, i: 0,
    order: shuffle(pairs).map(p => ({code: p.code, first: shuffle(p.screens)[0].token})),
  };
  write(state); show();
}

function intro() {
  const n = pairs.length;
  app.replaceChildren(h('section', {class: 'intro'},
    h('h1', {}, 'Better with one, or two?'),
    h('p', {}, 'You rent an apartment and message your building’s assistant. For each message you’ll see two screens it could reply with. Pick the one that would let you get the job done with less effort.'),
    h('p', {class: 'facts'}, `${n} comparisons, about two minutes. No name or email is collected, only your picks.`),
    h('button', {class: 'button', type: 'button', onclick: start}, 'Start'),
  ));
}

function done() {
  app.replaceChildren(h('section', {class: 'intro'},
    h('h1', {}, 'That’s all of them.'),
    h('p', {}, 'Your picks are saved. You can close this page.'),
    tag === 'author' && h('p', {}, h('a', {href: 'tally.html'}, 'See the tally')),
    h('button', {class: 'button', type: 'button', onclick: () => { sessionStorage.removeItem(KEY); state = null; intro(); }}, 'Start a new round'),
  ));
}

function comparison() {
  const {code, first} = state.order[state.i];
  const pair = byCode.get(code);
  const screens = [pair.screens.find(s => s.token === first), pair.screens.find(s => s.token !== first)];
  const total = state.order.length, shownAt = performance.now();
  const error = h('p', {class: 'error', role: 'alert'});
  const next = h('button', {class: 'button', type: 'submit', disabled: true}, state.i + 1 === total ? 'Finish' : 'Next');
  const why = h('fieldset', {class: 'why', hidden: true},
    h('legend', {}, 'What’s the main reason?'),
    h('div', {class: 'chips'}, REASONS.map(([value, label]) =>
      h('label', {class: 'chip'}, h('input', {type: 'radio', name: 'reason', value}), h('span', {}, label)))));
  const form = h('form', {novalidate: true},
    h('div', {class: 'progress'},
      h('span', {}, `${state.i + 1} of ${total}`),
      h('span', {class: 'track', 'aria-hidden': 'true'}, state.order.map((_, k) => h('i', {class: k < state.i ? 'done' : ''})))),
    h('div', {class: 'said'}, h('span', {class: 'who'}, 'You wrote'), h('br'), h('blockquote', {}, pair.userMessage)),
    h('fieldset', {class: 'ask'},
      h('legend', {class: 'question'}, 'Which reply would let you get this done with less effort?'),
      h('div', {class: 'screens'}, screens.map((s, k) =>
        h('label', {class: 'screen'},
          h('input', {type: 'radio', name: 'choice', value: s.token, 'aria-label': `Screen ${k + 1}`}),
          h('span', {class: 'num', 'aria-hidden': 'true'}, String(k + 1)),
          h('img', {src: s.img, width: s.w / 2, height: s.h / 2, alt: `Screen ${k + 1}, one of two possible replies`})))),
      h('label', {class: 'same'}, h('input', {type: 'radio', name: 'choice', value: ''}), 'About the same')),
    why,
    h('div', {class: 'next'}, next, error));

  const sync = () => {
    const data = new FormData(form), choice = data.get('choice');
    why.hidden = !choice;
    if (!choice) form.querySelectorAll('input[name=reason]').forEach(r => { r.checked = false; });
    next.disabled = choice == null || (choice !== '' && !new FormData(form).get('reason'));
  };
  form.addEventListener('change', sync);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = new FormData(form), choice = data.get('choice');
    if (next.disabled || choice == null) return;
    next.disabled = true; error.textContent = '';
    try {
      await savePick({
        session_id: state.sessionId, tag: state.tag, pair_code: code,
        choice_token: choice || null, first_token: first, position: state.i + 1,
        reason: choice ? data.get('reason') : null, duration_ms: Math.round(performance.now() - shownAt),
      });
    } catch {
      error.textContent = 'This pick wasn’t saved. Check your connection, then press the button again.';
      next.disabled = false; return;
    }
    state.i += 1; write(state); show();
  });
  app.replaceChildren(form);
  window.scrollTo(0, 0);
}

function show() {
  if (!state) return intro();
  return state.i >= state.order.length ? done() : comparison();
}
show();
