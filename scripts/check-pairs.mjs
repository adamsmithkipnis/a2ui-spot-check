// Checks every pair before it is frozen: the A2UI message processor must accept both screens,
// every component must exist in the catalog (the renderer silently drops unknown ones),
// every child reference must resolve, and every data binding must point at a value that exists.
import fs from 'fs';
import {MessageProcessor} from '@a2ui/web_core';
import {basicCatalog} from '@a2ui/web_core/catalogs/basic/v1';

const known = new Set(basicCatalog.components instanceof Map ? basicCatalog.components.keys() : Object.keys(basicCatalog.components));
let failed = 0;
const fail = (where, msg) => { failed++; console.log(`FAIL ${where}: ${msg}`); };

for (const file of fs.readdirSync('pairs').filter(f => f.endsWith('.json') && f !== 'index.json').sort()) {
  const pair = JSON.parse(fs.readFileSync(`pairs/${file}`, 'utf8'));
  for (const v of ['a', 'b']) {
    const where = `${pair.id}/${v}`, msgs = pair[v];
    try { new MessageProcessor([basicCatalog]).processMessages(msgs); } catch (e) { fail(where, String(e.message).slice(0, 200)); continue; }
    const comps = msgs.flatMap(m => m.updateComponents?.components ?? []);
    const data = msgs.find(m => m.updateDataModel)?.updateDataModel.value ?? {};
    const ids = new Set(comps.map(c => c.id));
    if (!ids.has('root')) fail(where, 'no root component');
    if (ids.size !== comps.length) fail(where, 'duplicate component id');
    for (const c of comps) {
      if (!known.has(c.component)) fail(where, `unknown component "${c.component}" (${c.id})`);
      for (const ref of [c.child, ...(Array.isArray(c.children) ? c.children : [])].filter(Boolean))
        if (!ids.has(ref)) fail(where, `${c.id} references missing child "${ref}"`);
      for (const val of Object.values(c)) {
        const path = val && typeof val === 'object' ? val['@path'] : undefined;
        if (typeof path === 'string' && path.startsWith('/') && !(path.slice(1) in data)) fail(where, `${c.id} binds to missing data path ${path}`);
      }
    }
    const reachable = new Set(); const walk = id => { if (reachable.has(id)) return; reachable.add(id); const c = comps.find(x => x.id === id); if (!c) return; [c.child, ...(Array.isArray(c.children) ? c.children : [])].filter(Boolean).forEach(walk); }; walk('root');
    for (const id of ids) if (!reachable.has(id)) fail(where, `component "${id}" is never shown`);
    console.log(`ok   ${where}  ${comps.length} components`);
  }
}
console.log(failed ? `${failed} problem(s)` : 'all pairs pass');
process.exit(failed ? 1 : 0);
