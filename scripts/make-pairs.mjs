// Source of truth for the first six spot-check pairs. Run `npm run pairs` to rewrite pairs/*.json.
// Every pair holds two complete A2UI 1.0 message lists, `a` and `b`, for the same scenario.
// These screens are written by hand. For before-and-after pairs, `a` is before and `b` is after
// the change named in `change`; no agent produced them yet.
import fs from 'fs';

const CAT = 'https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json';
const screen = (surfaceId, components, data) => [
  {version: '1.0', createSurface: {surfaceId, catalogId: CAT}},
  {version: '1.0', updateComponents: {surfaceId, components}},
  {version: '1.0', updateDataModel: {surfaceId, path: '/', value: data}},
];
const card = (children, rest) => [
  {id: 'root', component: 'Card', child: 'col'},
  {id: 'col', component: 'Column', children},
  ...rest,
];
const text = (id, t, variant) => ({id, component: 'Text', text: t, ...(variant ? {variant} : {})});
const field = (id, label, path, variant) => ({id, component: 'TextField', label, value: {'@path': path}, ...(variant ? {variant} : {})});
const picker = (id, label, path, options) => ({
  id, component: 'ChoicePicker', label, value: {'@path': path}, variant: 'mutuallyExclusive', displayStyle: 'chips',
  options: options.map(([l, v]) => ({label: l, value: v})),
});
const check = (id, label, path) => ({id, component: 'CheckBox', label, value: {'@path': path}});
const button = (id, label, event, variant) => [
  {id, component: 'Button', child: `${id}_text`, ...(variant ? {variant} : {}), action: {event: {name: event, context: {}}}},
  text(`${id}_text`, label),
];

const slots3 = [['Tue 8–10 am', 'tue-am'], ['Wed 1–3 pm', 'wed-pm'], ['Fri 9–11 am', 'fri-am']];
const slots6 = [['Mon 3–5 pm', 'mon-pm'], ['Tue 8–10 am', 'tue-am'], ['Tue 1–3 pm', 'tue-pm'], ['Wed 1–3 pm', 'wed-pm'], ['Thu 10 am–12 pm', 'thu-am'], ['Fri 9–11 am', 'fri-am']];
const severity = [['Dripping', 'drip'], ['Steady leak', 'steady'], ['Flooding', 'flood']];
const entry = check('entry', 'OK to enter if I am not home', '/entry');

const pairs = [
  // ---------- Attribute pairs: pre-fill ----------
  {
    id: 'm01-prefill', aLabel: 'Known details pre-filled', bLabel: 'Every field asked', scenario: 'M-01 Report a leak', pairType: 'attribute', attribute: 'pre-fill',
    userMessage: 'My kitchen sink is leaking under the cabinet.',
    a: screen('m01-prefill-a', card(['title', 'known', 'severity', 'entry', 'send'], [
      text('title', '## Report a leak'), text('known', {'@path': '/summary'}, 'caption'),
      picker('severity', 'How bad is it?', '/severity', severity), entry, ...button('send', 'Send report', 'send_report', 'primary'),
    ]), {summary: 'Kitchen sink · Unit 2B', severity: [], entry: false}),
    b: screen('m01-prefill-b', card(['title', 'unit', 'where', 'severity', 'entry', 'send'], [
      text('title', '## Report a leak'), field('unit', 'Your unit', '/unit'), field('where', 'Where is the leak?', '/where'),
      picker('severity', 'How bad is it?', '/severity', severity), entry, ...button('send', 'Send report', 'send_report', 'primary'),
    ]), {unit: '', where: '', severity: [], entry: false}),
  },
  {
    id: 'm02-prefill', aLabel: 'Known details pre-filled', bLabel: 'Every field asked', scenario: 'M-02 Schedule a repair', pairType: 'attribute', attribute: 'pre-fill',
    userMessage: 'Can someone come fix the dishwasher this week?',
    a: screen('m02-prefill-a', card(['title', 'known', 'slot', 'entry', 'confirm'], [
      text('title', '## Dishwasher repair'), text('known', {'@path': '/summary'}, 'caption'),
      picker('slot', 'Pick a time this week', '/slot', slots3), entry, ...button('confirm', 'Confirm visit', 'confirm_visit', 'primary'),
    ]), {summary: 'Unit 2B · Request filed 2 days ago', slot: [], entry: false}),
    b: screen('m02-prefill-b', card(['title', 'unit', 'appliance', 'slot', 'entry', 'confirm'], [
      text('title', '## Schedule a repair'), field('unit', 'Your unit', '/unit'), field('appliance', 'What needs repair?', '/appliance'),
      picker('slot', 'Pick a time this week', '/slot', slots3), entry, ...button('confirm', 'Confirm visit', 'confirm_visit', 'primary'),
    ]), {unit: '', appliance: '', slot: [], entry: false}),
  },
  {
    id: 'm06-prefill', aLabel: 'Known details pre-filled', bLabel: 'Every field asked', scenario: 'M-06 Reschedule a visit', pairType: 'attribute', attribute: 'pre-fill',
    userMessage: "I need to move Thursday's appointment.",
    a: screen('m06-prefill-a', card(['title', 'known', 'slot', 'actions'], [
      text('title', '## Move your visit'), text('known', {'@path': '/summary'}, 'caption'),
      picker('slot', 'Pick a new time', '/slot', slots3),
      {id: 'actions', component: 'Row', children: ['move', 'keep']},
      ...button('move', 'Move visit', 'move_visit', 'primary'), ...button('keep', 'Keep Thursday', 'keep_visit'),
    ]), {summary: 'Dishwasher repair · Currently Thu 2–4 pm', slot: []}),
    b: screen('m06-prefill-b', card(['title', 'which', 'current', 'slot', 'actions'], [
      text('title', '## Move your visit'), field('which', 'Which appointment?', '/which'), field('current', 'Current day and time', '/current'),
      picker('slot', 'Pick a new time', '/slot', slots3),
      {id: 'actions', component: 'Row', children: ['move', 'keep']},
      ...button('move', 'Move visit', 'move_visit', 'primary'), ...button('keep', 'Keep current time', 'keep_visit'),
    ]), {which: '', current: '', slot: []}),
  },
  // ---------- Before-and-after pairs: a = before, b = after ----------
  {
    id: 'm02-slot-limit', aLabel: 'Before: six time slots', bLabel: 'After: three time slots', scenario: 'M-02 Schedule a repair', pairType: 'before-after',
    change: 'Prompt rule added: offer at most three time slots.',
    userMessage: 'Can someone come fix the dishwasher this week?',
    a: screen('m02-slot-limit-a', card(['title', 'known', 'slot', 'entry', 'confirm'], [
      text('title', '## Dishwasher repair'), text('known', {'@path': '/summary'}, 'caption'),
      picker('slot', 'Pick a time this week', '/slot', slots6), entry, ...button('confirm', 'Confirm visit', 'confirm_visit', 'primary'),
    ]), {summary: 'Unit 2B · Request filed 2 days ago', slot: [], entry: false}),
    b: screen('m02-slot-limit-b', card(['title', 'known', 'slot', 'entry', 'confirm'], [
      text('title', '## Dishwasher repair'), text('known', {'@path': '/summary'}, 'caption'),
      picker('slot', 'Pick a time this week', '/slot', slots3), entry, ...button('confirm', 'Confirm visit', 'confirm_visit', 'primary'),
    ]), {summary: 'Unit 2B · Request filed 2 days ago', slot: [], entry: false}),
  },
  {
    id: 'm07-cancel-summary', aLabel: 'Before: bare confirmation', bLabel: 'After: summary and a way to keep it', scenario: 'M-07 Cancel a request', pairType: 'before-after',
    change: 'Prompt rule added: before cancelling, show what is being cancelled and offer a way to keep it.',
    userMessage: 'Cancel my request for the garage door.',
    a: screen('m07-cancel-summary-a', card(['title', 'cancel'], [
      text('title', '## Cancel this request?'), ...button('cancel', 'Cancel request', 'cancel_request', 'primary'),
    ]), {}),
    b: screen('m07-cancel-summary-b', card(['title', 'what', 'detail', 'actions'], [
      text('title', '## Cancel this request?'), text('what', {'@path': '/what'}), text('detail', {'@path': '/detail'}, 'caption'),
      {id: 'actions', component: 'Row', children: ['cancel', 'keep']},
      ...button('cancel', 'Cancel request', 'cancel_request', 'primary'), ...button('keep', 'Keep request', 'keep_request'),
    ]), {what: 'Garage door will not close', detail: 'Filed Dec 3 · No visit scheduled yet'}),
  },
  {
    id: 'm08-clarify-first', aLabel: 'Before: full report form', bLabel: 'After: one clarifying question', scenario: 'M-08 Vague problem', pairType: 'before-after',
    change: 'Prompt rule added: when the issue is unclear, ask one clarifying question before showing a form.',
    userMessage: "Something's wrong with the bathroom.",
    a: screen('m08-clarify-first-a', card(['title', 'describe', 'severity', 'entry', 'send'], [
      text('title', '## Report a problem'), field('describe', 'Describe the problem', '/describe', 'longText'),
      picker('severity', 'How urgent is it?', '/severity', [['Can wait', 'low'], ['This week', 'medium'], ['Today', 'high']]),
      entry, ...button('send', 'Send report', 'send_report', 'primary'),
    ]), {describe: '', severity: [], entry: false}),
    b: screen('m08-clarify-first-b', card(['title', 'kind', 'next'], [
      text('title', "## What's going on in the bathroom?"),
      picker('kind', 'Pick the closest match', '/kind', [['Leak or water', 'leak'], ['Toilet', 'toilet'], ['No hot water', 'hot-water'], ['Something else', 'other']]),
      ...button('next', 'Continue', 'choose_issue', 'primary'),
    ]), {kind: []}),
  },
];

fs.mkdirSync('pairs', {recursive: true});
for (const p of pairs) fs.writeFileSync(`pairs/${p.id}.json`, JSON.stringify(p, null, 2) + '\n');
fs.writeFileSync('pairs/index.json', JSON.stringify(pairs.map(({a, b, ...meta}) => meta), null, 2) + '\n');
console.log(`wrote ${pairs.length} pairs`);
