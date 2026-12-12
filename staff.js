// Staff workspace (Gem Design B0–B9 v5, rebuilt in brand 11 Dec 2026). Front-end shell only:
// practice data in this file, no database reads or writes, nothing persisted. Text is set with
// text nodes, never innerHTML. Loaded by index.html only after the founder admin check passes.
(() => {
'use strict';
const root = document.getElementById('staff');
if (!root || !document.body.classList.contains('admin')) return; // fail closed

// ---------- tiny DOM helper (text nodes only) ----------
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
    else if (k === 'cls') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}
const chip = (word, kind) => h('span', { cls: 's ' + (kind || '') }, word);
const pd = () => h('span', { cls: 'pd' }, 'Practice data');
let uid = 0; const id = p => `st-${p}-${++uid}`;
const say = t => { msg.textContent = ''; setTimeout(() => { msg.textContent = t; }, 30); };
function table(head, rows, hideOnPhone = []) {
  // Below 560px rows stack: each cell carries its column name (CSS shows it).
  return h('div', { cls: 'tw' }, h('table', {},
    h('thead', {}, h('tr', {}, head.map((c, i) => h('th', { scope: 'col', cls: hideOnPhone.includes(i) ? 'hm' : null }, c)))),
    h('tbody', {}, rows.map(r => h('tr', {}, r.map((c, i) => h('td', { cls: hideOnPhone.includes(i) ? 'hm' : null, 'data-l': (c instanceof HTMLButtonElement ? null : head[i]) || null }, c)))))));
}
function kv(rows) { // label/value pairs, no header row
  return h('table', { cls: 'kv' }, h('tbody', {}, rows.map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', {}, v)))));
}

// ---------- practice data (fictional frog-pond staff; masked Mustermann-Vandersample members) ----------
const STAFF = { leaving: 'Reed Bullfrog', to: ['Pip Lilypad', 'Moss Tadley', 'Wren Marsh'] };
const DECISIONS = [
  { age: 6, tier: 'Critical', t: 'Restore drill sign-off', area: 'archives' },
  { age: 3, tier: 'Sensitive', t: 'Help answer: lost email and 2-step', area: 'content' },
  { age: 1, tier: 'Routine', t: 'Case transfer for leaving staff member', area: 'staff' },
];
const CUSTODY = [
  { t: 'Restore drill report', f: 'Yes', a: 'Yes', c: 'No' },
  { t: 'Help answer review', f: 'Yes', a: 'No', c: 'No' },
  { t: 'Offboarding receipt', f: 'No', a: 'Unknown', c: 'No' },
];
const CHECKS = [
  { t: 'Safety reports', v: 0, when: '2 h ago' },
  { t: 'Backups', v: null, when: null },
  { t: 'Sign-in failures', v: 3, when: '1 h ago' },
];
const CANDS = [
  { m: 'M••••• V•••••', hint: 'Ohio · 1950s', ref: 'AC-•••7' },
  { m: 'M••••• V••••••', hint: 'Texas · 1970s', ref: 'AC-•••2' },
];
const CASES = [
  { id: 'C-1042', type: 'Support', sum: 'Can’t upload a photo', who: 'Verified', to: 'Pip Lilypad' },
  { id: 'C-1047', type: 'Safety', sum: 'Report on a shared story', who: 'Not a member', to: 'Moss Tadley' },
  { id: 'C-1051', type: 'Privacy', sum: 'Export request', who: 'Verified', to: 'Wren Marsh' },
  { id: 'C-1053', type: 'Support', sum: 'Wrong birth year shown', who: 'Waiting', to: 'Pip Lilypad' },
];
const SPACES = [
  { n: 'Frogerson example archive', st: 'Read-only', k: 'ok' },
  { n: 'Lilypad family', st: 'Active', k: 'ok' },
  { n: 'Tadley family', st: 'Export only', k: 'att' },
];
const HELP = [
  ['Lost email and 2-step', 'Help answer', chip('Ready', 'ok'), 'Pip Lilypad · 8 Dec'],
  ['When someone dies', 'Help answer', chip('Review', 'att'), 'Counsel'],
  ['Family history societies', 'Resource', chip('Later', 'off'), '90-day check'],
];

// ---------- shell ----------
const AREAS = [
  ['founder', 'Founder'], ['accounts', 'Accounts'], ['cases', 'Cases', CASES.length], ['archives', 'Archives'],
  ['content', 'Content'], ['commerce', 'Payments'], ['platform', 'Platform'], ['staff', 'Staff', 41],
  ['research', 'Research', null, true], ['orgs', 'Organizations', null, true],
];
root.replaceChildren();
const nav = h('ul', { cls: 'st-areas', 'aria-label': 'Staff areas' });
const msg = h('p', { cls: 'msgl', role: 'status' });
const panel = h('div', { id: 'st-panel', tabindex: '-1' });
root.append(h('div', { cls: 'st-head' }, h('h2', {}, 'Staff'), pd()), nav, msg, panel);
let current = '';
for (const [key, label, n, later] of AREAS) {
  nav.append(h('li', {}, h('button', { type: 'button', 'data-a': key, on: { click: () => show(key, true) } },
    label, n != null ? h('span', { cls: 'n' }, n) : null, later ? h('span', { cls: 'later' }, 'later') : null)));
}
function show(key, focus) {
  current = key;
  nav.querySelectorAll('button').forEach(b => b.dataset.a === key ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  msg.textContent = '';
  panel.replaceChildren(...VIEWS[key]());
  try { sessionStorage.setItem('fff-staff-area', key); } catch {}
  if (focus) (panel.querySelector('h3[tabindex]') || panel).focus();
}

// ---------- Founder: kill switch (fail closed), waiting on you, custody, checks ----------
// AI-change switch state lives only in memory and starts Off. A reload, sign-out or 1 hour = Off.
let aiOn = false, aiTimer = null;
function aiOff(reason) { aiOn = false; clearTimeout(aiTimer); aiTimer = null; if (reason) say(reason); if (current === 'founder') show('founder'); }
function killBox() {
  const box = h('section', { cls: 'box', 'aria-labelledby': 'st-kill' });
  const state = h('span', { cls: 'state' }, aiOn ? chip('On', 'hi') : chip('Off', 'ok'));
  box.append(h('h3', { id: 'st-kill', tabindex: '-1' }, 'AI changes to living people’s records'), h('div', { cls: 'kill' }, state));
  if (aiOn) {
    box.append(h('p', { cls: 'muted' }, 'Turns off by itself in 1 hour.'),
      h('div', { cls: 'acts' }, h('button', { type: 'button', cls: 'stop', on: { click: () => aiOff('AI changes are off.') } }, 'Stop now')));
    return box;
  }
  const rid = id('why'), cid = id('typed');
  const form = h('form', { hidden: true, on: { submit: e => {
    e.preventDefault();
    const why = form.querySelector('#' + rid).value.trim(), typed = form.querySelector('#' + cid).value.trim();
    if (!why || typed !== 'TURN ON') { say('Not turned on. Give a reason and type TURN ON.'); form.querySelector('#' + (why ? cid : rid)).focus(); return; }
    aiOn = true; aiTimer = setTimeout(() => aiOff('AI changes turned off after 1 hour.'), 3600e3);
    show('founder'); say('AI changes are on for 1 hour.'); root.querySelector('button.stop')?.focus();
  } } },
    h('label', { for: rid }, 'Reason'), h('input', { type: 'text', id: rid, autocomplete: 'off' }),
    h('label', { for: cid }, 'Type TURN ON'), h('input', { type: 'text', id: cid, autocomplete: 'off', spellcheck: 'false' }),
    h('div', { cls: 'acts' }, h('button', { type: 'submit' }, 'Turn on for 1 hour'),
      h('button', { type: 'button', cls: 'q', on: { click: () => { form.hidden = true; open.hidden = false; open.focus(); } } }, 'Cancel')));
  const open = h('button', { type: 'button', cls: 'q', on: { click: () => { open.hidden = true; form.hidden = false; form.querySelector('input').focus(); } } }, 'Turn on…');
  box.append(h('div', { cls: 'acts' }, open), form);
  return box;
}
const yn = v => v === 'Yes' ? chip('Yes', 'ok') : v === 'No' ? chip('No', 'off') : chip('Unknown', 'unk');
const VIEWS = {};
VIEWS.founder = () => [h('div', { cls: 'grid' },
  killBox(),
  h('section', { cls: 'box', 'aria-labelledby': 'st-wait' }, h('h3', { id: 'st-wait' }, 'Waiting on you'),
    table(['Item', 'Level', 'Waiting'], DECISIONS.map(d => [
      h('button', { type: 'button', cls: 'q item', on: { click: () => show(d.area, true) } }, d.t),
      chip(d.tier, d.tier === 'Critical' ? 'hi' : d.tier === 'Sensitive' ? 'att' : 'ok'), `${d.age} d`]))),
  h('section', { cls: 'box', 'aria-labelledby': 'st-chk' }, h('h3', { id: 'st-chk' }, 'Checks'),
    table(['Check', 'Result', 'Checked'], CHECKS.map(c => [c.t,
      c.v == null ? chip('No data', 'unk') : c.v === 0 ? chip('None', 'ok') : chip(String(c.v), 'att'),
      c.when || 'Never']))),
  h('section', { cls: 'box two', 'aria-labelledby': 'st-cus' }, h('h3', { id: 'st-cus' }, 'Handoffs'),
    table(['Item', 'Filed', 'Seen', 'Accepted'], CUSTODY.map(c => [c.t, yn(c.f), yn(c.a), yn(c.c)]))),
  h('section', { cls: 'box', 'aria-labelledby': 'st-sp' }, h('h3', { id: 'st-sp' }, 'Spending'),
    kv([['Unapproved', '$0'], ['Payments taken', 'Off']])),
)];

// ---------- Accounts: masked search → verify → scoped profile ----------
let acct = { results: null, open: null, returnTo: null };
VIEWS.accounts = () => {
  const out = [];
  if (acct.open) {
    const c = acct.open;
    out.push(h('section', { cls: 'box wide', 'aria-labelledby': 'st-prof' },
      h('div', { cls: 'scope' }, `${c.mode} · ${c.caseId}`, h('button', { type: 'button', on: { click: endProfile } }, 'End')),
      h('h3', { id: 'st-prof', tabindex: '-1' }, c.m),
      kv([['Account', c.ref], ['Sign-in', '2-step on'], ['Archives', '1 (not opened)'], ['Verified by', c.method]]),
      c.mode === 'Making changes' ? h('div', { cls: 'acts' },
        h('button', { type: 'button', on: { click: () => say('Recovery check sent. Practice only.') } }, 'Send recovery check'),
        h('button', { type: 'button', cls: 'q', on: { click: () => say('No duplicate account found. Practice only.') } }, 'Check for duplicate')) : null));
    return out;
  }
  const qid = id('q'), cid = id('case');
  const form = h('form', { cls: 'box wide', 'aria-labelledby': 'st-find', on: { submit: e => {
    e.preventDefault();
    const q = form.querySelector('#' + qid).value.trim(), cs = form.querySelector('#' + cid).value.trim().toUpperCase();
    if (!cs || !CASES.some(x => x.id === cs)) { say('Enter an open case number to search.'); form.querySelector('#' + cid).focus(); return; }
    if (q.length < 2) { say('Type at least 2 letters.'); form.querySelector('#' + qid).focus(); return; }
    acct.results = { caseId: cs, list: /^m/i.test(q) ? CANDS : [] };
    show('accounts'); say(`${acct.results.list.length} match${acct.results.list.length === 1 ? '' : 'es'}`);
  } } },
    h('h3', { id: 'st-find' }, 'Find an account'),
    h('div', { cls: 'row2' },
      h('div', {}, h('label', { for: cid }, 'Case'), h('input', { type: 'text', id: cid, autocomplete: 'off', placeholder: 'C-1042', value: acct.results?.caseId || '' })),
      h('div', {}, h('label', { for: qid }, 'Name or reference'), h('input', { type: 'search', id: qid, autocomplete: 'off' }))),
    h('div', { cls: 'acts' }, h('button', { type: 'submit' }, 'Search')));
  out.push(form);
  if (acct.results) {
    const r = acct.results;
    out.push(h('section', { cls: 'box wide', 'aria-labelledby': 'st-res' }, h('h3', { id: 'st-res' }, 'Matches'),
      r.list.length ? table(['Name', 'Where · when', 'Account', ''], r.list.map((c, i) => [c.m, c.hint, c.ref,
        h('button', { type: 'button', cls: 'q', id: `st-ver-${i}`, on: { click: e => verify(c, r.caseId, e.currentTarget) } }, 'Verify and open')]), [2])
        : h('p', { cls: 'muted' }, 'No matches.')));
  }
  return out;
};
function verify(c, caseId, btn) {
  acct.returnTo = btn.id;
  const box = h('form', { cls: 'box wide', 'aria-labelledby': 'st-vh', on: { submit: e => {
    e.preventDefault();
    const m = box.querySelector('input[name=vm]:checked'), s = box.querySelector('input[name=sm]:checked');
    if (!m || !s) { say('Choose how you checked and what you’ll do.'); (m ? box.querySelector('input[name=sm]') : box.querySelector('input[name=vm]')).focus(); return; }
    acct.open = { ...c, caseId, method: m.value, mode: s.value };
    show('accounts'); say('Opened for this case only.'); panel.querySelector('#st-prof')?.focus();
  } } },
    h('h3', { id: 'st-vh', tabindex: '-1' }, `Verify · ${caseId}`),
    h('fieldset', {}, h('legend', {}, 'How you checked'),
      ['Support code and caller match', 'Backup email confirmed', 'Second staff check'].map(v => h('label', { cls: 'opt' }, h('input', { type: 'radio', name: 'vm', value: v }), v))),
    h('fieldset', {}, h('legend', {}, 'What you’ll do'),
      ['Looking only', 'Making changes'].map(v => h('label', { cls: 'opt' }, h('input', { type: 'radio', name: 'sm', value: v }), v))),
    h('div', { cls: 'acts' }, h('button', { type: 'submit' }, 'Open'), h('button', { type: 'button', cls: 'q', on: { click: () => { show('accounts'); refocus(); } } }, 'Cancel')));
  panel.append(box); box.querySelector('h3').focus();
}
function refocus() { const b = acct.returnTo && document.getElementById(acct.returnTo); if (b) b.focus(); }
function endProfile() { acct.open = null; show('accounts'); say('Closed.'); refocus(); }

// ---------- Cases: one case at a time, look vs change ----------
let cs = { filter: 'All', open: null, mode: 'Looking only', returnTo: null };
VIEWS.cases = () => {
  if (cs.open) {
    const c = CASES.find(x => x.id === cs.open);
    const change = cs.mode === 'Making changes';
    const nid = id('note');
    return [h('section', { cls: 'box wide', 'aria-labelledby': 'st-case' },
      h('div', { cls: 'scope' }, `${cs.mode} · ${c.id}`, h('button', { type: 'button', on: { click: () => { cs.open = null; cs.mode = 'Looking only'; show('cases'); document.getElementById(cs.returnTo)?.focus(); } } }, 'Close case')),
      h('h3', { id: 'st-case', tabindex: '-1' }, `${c.id} · ${c.sum}`),
      kv([['Type', c.type], ['Requester', c.who], ['With', c.to]]),
      change ? h('form', { on: { submit: e => { e.preventDefault(); const v = e.target.querySelector('textarea').value.trim(); if (!v) { say('Write what you changed.'); return; } say(`Saved to ${c.id}. Practice only.`); e.target.reset(); } } },
        h('label', { for: nid }, 'Change for this case'), h('textarea', { id: nid, rows: '3', style: 'min-height:88px;font-size:16px' }),
        h('div', { cls: 'acts' }, h('button', { type: 'submit' }, 'Save'), h('button', { type: 'button', cls: 'q', on: { click: () => { cs.mode = 'Looking only'; show('cases'); say('Looking only.'); panel.querySelector('#st-case').focus(); } } }, 'Back to looking only')))
        : h('div', { cls: 'acts' }, h('button', { type: 'button', cls: 'q', on: { click: () => { cs.mode = 'Making changes'; show('cases'); say('Making changes to this case.'); panel.querySelector('textarea')?.focus(); } } }, 'Make changes…')))];
  }
  const types = ['All', 'Support', 'Safety', 'Privacy'];
  const list = CASES.filter(c => cs.filter === 'All' || c.type === cs.filter);
  return [h('section', { cls: 'box wide', 'aria-labelledby': 'st-cq' },
    h('h3', { id: 'st-cq', tabindex: '-1' }, 'Cases'),
    h('div', { cls: 'acts', role: 'group', 'aria-label': 'Case type' }, types.map(t => h('button', { type: 'button', cls: cs.filter === t ? null : 'q', 'aria-pressed': String(cs.filter === t), on: { click: () => { cs.filter = t; show('cases'); panel.querySelector(`[aria-pressed=true]`)?.focus(); } } },
      t, ' ', String(t === 'All' ? CASES.length : CASES.filter(c => c.type === t).length)))),
    table(['Case', 'Type', 'Summary', 'Requester', 'With', ''], list.map(c => [c.id, c.type, c.sum, c.who, c.to,
      h('button', { type: 'button', cls: 'q', id: `st-open-${c.id}`, on: { click: e => { cs.open = c.id; cs.mode = 'Looking only'; cs.returnTo = e.currentTarget.id; show('cases'); panel.querySelector('#st-case').focus(); } } }, 'Open')]), [3, 4]))];
};

// ---------- Archives: space states, handover, restore drill with five job states ----------
let drill = { state: 'Queued', detail: 'Not run yet', kind: '' };
const JOB = { Queued: 'off', Running: 'att', Failed: 'hi', Unknown: 'unk', Done: 'ok' };
function runDrill(bad) {
  drill = { state: 'Running', detail: '0 of 6 checked', kind: bad };
  show('archives'); say('Drill running.');
  setTimeout(() => {
    drill = bad ? { state: 'Failed', detail: '5 of 6 match · 1 set aside, nothing merged', kind: bad } : { state: 'Done', detail: '6 of 6 match · evidence saved', kind: bad };
    if (current === 'archives') show('archives');
    say(`Drill ${drill.state.toLowerCase()}.`);
  }, 1200);
}
VIEWS.archives = () => [h('div', { cls: 'grid' },
  h('section', { cls: 'box', 'aria-labelledby': 'st-sp2' }, h('h3', { id: 'st-sp2', tabindex: '-1' }, 'Archive spaces'),
    table(['Archive', 'State'], SPACES.map(s => [s.n, chip(s.st, s.k)]))),
  h('section', { cls: 'box', 'aria-labelledby': 'st-ho' }, h('h3', { id: 'st-ho' }, 'Keeper handovers'),
    table(['Archive', 'Step', ''], [
      ['Lilypad family', 'Waiting period · 9 d left', chip('Waiting', 'att')],
      ['Tadley family', 'Death reported · not verified', chip('Needs review', 'hi')]])),
  h('section', { cls: 'box wide', 'aria-labelledby': 'st-dr' }, h('h3', { id: 'st-dr' }, 'Restore drill'),
    table(['Job', 'State', 'Result'], [
      [drill.kind ? 'Restore with a damaged file' : 'Restore 6 records', chip(drill.state, JOB[drill.state]), drill.detail],
      ['Nightly backup', chip('Unknown', 'unk'), 'No report received']]),
    h('div', { cls: 'acts' },
      h('button', { type: 'button', disabled: drill.state === 'Running', on: { click: () => runDrill(false) } }, 'Run drill'),
      h('button', { type: 'button', cls: 'q', disabled: drill.state === 'Running', on: { click: () => runDrill(true) } }, 'Run with a damaged file'))),
)];

// ---------- Content: help answers, edit levels ----------
VIEWS.content = () => [h('div', { cls: 'grid' },
  h('section', { cls: 'box wide', 'aria-labelledby': 'st-ct' }, h('h3', { id: 'st-ct', tabindex: '-1' }, 'Help and resources'),
    table(['Title', 'Kind', 'State', 'Reviewer'], HELP, [1])),
  h('section', { cls: 'box wide', 'aria-labelledby': 'st-lv' }, h('h3', { id: 'st-lv' }, 'Edit levels'),
    table(['Level', 'Before it goes live'], [
      [chip('Routine', 'ok'), 'Preview · undo'],
      [chip('Sensitive', 'att'), 'Preview · confirm · undo'],
      [chip('Critical', 'hi'), 'Second person checks · undo']])),
)];

// ---------- Payments: free launch, payer ≠ keeper ≠ access ----------
VIEWS.commerce = () => [h('div', { cls: 'grid' },
  h('section', { cls: 'box', 'aria-labelledby': 'st-fl' }, h('h3', { id: 'st-fl', tabindex: '-1' }, 'Free launch'),
    kv([['Checkout', chip('Off', 'off')], ['Card collection', chip('Off', 'off')], ['Paid renewals', chip('Off', 'off')], ['Launch codes', chip('On', 'ok')]])),
  h('section', { cls: 'box', 'aria-labelledby': 'st-who' }, h('h3', { id: 'st-who' }, 'Lilypad family'),
    table(['Role', 'Person', 'Archive access'], [['Pays', 'Moss Tadley', 'None'], ['Keeper', 'Pip Lilypad', 'Full'], ['Member', 'Wren Marsh', 'View']])),
  h('section', { cls: 'box', 'aria-labelledby': 'st-lap' }, h('h3', { id: 'st-lap' }, 'If payment lapses'),
    kv([['Content', 'Kept'], ['Viewing', 'Read-only'], ['Export', 'Free']])),
)];

// ---------- Platform: switches ----------
let readOnly = false;
VIEWS.platform = () => [h('section', { cls: 'box wide', 'aria-labelledby': 'st-sw' }, h('h3', { id: 'st-sw', tabindex: '-1' }, 'Switches'),
  table(['Switch', 'Applies to', 'State', ''], [
    ['Read-only mode', 'Whole site', readOnly ? chip('On', 'hi') : chip('Off', 'ok'),
      h('button', { type: 'button', cls: 'q', 'aria-pressed': String(readOnly), on: { click: () => { readOnly = !readOnly; show('platform'); say(`Read-only mode ${readOnly ? 'on' : 'off'}. Practice only.`); panel.querySelector('[aria-pressed]')?.focus(); } } }, readOnly ? 'Turn off' : 'Turn on')],
    ['Referral tracking', 'Outbound links', chip('Off', 'off'), ''],
    ['Public heritage search', 'Public catalog', chip('Held', 'att'), ''],
  ], [1]))];

// ---------- Staff: offboarding with named acceptance, receipt; counts ----------
const BATCHES = [['C-1001–C-1015', 'Support', 15], ['C-1016–C-1029', 'Safety', 14], ['C-1030–C-1041', 'Privacy', 12]];
let off = { accepted: [false, false, false], done: false, at: null };
function receipt() {
  const lines = ['Four Frogs Family · staff offboarding receipt · PRACTICE DATA', `Leaving: ${STAFF.leaving}`, `Completed: ${off.at}`,
    ...BATCHES.map((b, i) => `${b[0]} (${b[2]} ${b[1]}) -> ${STAFF.to[i]}: accepted`), 'Staff access: ended', 'Personal membership: kept'];
  const url = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], { type: 'text/plain' }));
  const a = h('a', { href: url, download: 'offboarding-receipt-practice.txt' }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
VIEWS.staff = () => {
  const n = off.accepted.filter(Boolean).length;
  return [h('div', { cls: 'grid' },
    h('section', { cls: 'box wide', 'aria-labelledby': 'st-off' },
      h('h3', { id: 'st-off', tabindex: '-1' }, `${STAFF.leaving} is leaving · 41 open cases`),
      table(['Cases', 'Type', 'Count', 'To', 'Accepted'], BATCHES.map((b, i) => [b[0], b[1], b[2], STAFF.to[i],
        off.accepted[i] ? chip('Accepted', 'ok') : h('button', { type: 'button', cls: 'q', id: `st-acc-${i}`, disabled: off.done, on: { click: () => {
          off.accepted[i] = true; show('staff'); say(`${STAFF.to[i]} accepted ${b[2]} cases.`);
          (panel.querySelector('button[id^=st-acc-]') || panel.querySelector('#st-end'))?.focus(); } } }, `Accept as ${STAFF.to[i].split(' ')[0]}`)]), [1]),
      h('ul', { cls: 'steps', style: 'margin-top:8px' },
        h('li', {}, 'Staff access', off.done ? chip('Ended', 'off') : chip('Active', 'att')),
        h('li', {}, 'Personal membership', chip('Kept', 'ok')),
        h('li', {}, 'Cases moved', h('span', {}, `${off.done ? 41 : 0} of 41`))),
      h('div', { cls: 'acts' },
        off.done ? h('button', { type: 'button', on: { click: receipt } }, 'Download receipt')
          : h('button', { type: 'button', id: 'st-end', disabled: n < 3, 'aria-describedby': 'st-endn', on: { click: () => {
            off.done = true; off.at = new Date().toLocaleString(); show('staff'); say('Staff access ended. Receipt ready.'); panel.querySelector('.acts button')?.focus(); } } }, 'End staff access'),
        off.done ? null : h('span', { cls: 'muted', id: 'st-endn' }, `${n} of 3 accepted`))),
    h('section', { cls: 'box', 'aria-labelledby': 'st-cnt' }, h('h3', { id: 'st-cnt' }, 'Counts ', h('span', { cls: 'pd' }, 'Simulated')),
      kv([['Exports that worked', '6 of 6'], ['Minutes per case', '14'], ['Private content tracked', 'None']])),
  )];
};

// ---------- Later ----------
VIEWS.research = () => [h('section', { cls: 'box wide', 'aria-labelledby': 'st-rs' }, h('h3', { id: 'st-rs', tabindex: '-1' }, 'Research ', chip('Later', 'off')),
  table(['Item', 'Source', 'State'], [['Ship crossing, 1865', 'Museum ship record', chip('Not checked', 'unk')], ['Record order', 'County clerk', chip('Not ordered', 'off')]]))];
VIEWS.orgs = () => [h('section', { cls: 'box wide', 'aria-labelledby': 'st-og' }, h('h3', { id: 'st-og', tabindex: '-1' }, 'Organizations ', chip('Later', 'off')),
  kv([['New organizations', chip('Closed', 'off')], ['Family archive access for org staff', 'None']]))];

let start = 'founder'; try { start = sessionStorage.getItem('fff-staff-area') || 'founder'; } catch {}
show(VIEWS[start] ? start : 'founder');
// Leaving the admin shell or signing out drops the AI-change switch back to Off.
new MutationObserver(() => { if (!document.body.classList.contains('admin')) { aiOff(); root.replaceChildren(); } })
  .observe(document.body, { attributes: true, attributeFilter: ['class'] });
window.addEventListener('pagehide', () => aiOff());
})();
