/* Names panel for keepers (migration 0063). Practice system first: loaded by the tester page's People list.
   One row per name, exactly as given. Nothing is guessed: no word gets a meaning until a keeper says so, and a name
   is only cut where the keeper cuts it. The database decides who may read or change names (owner or editor, 2-step).
   FFNames.open(box, { rpc, archive, person, onclose, onmain }) draws the panel in `box`. */
window.FFNames = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KIND = { recorded: 'As written in the records', birth: 'Birth name', married: 'Married name', changed: 'Changed name',
    religious: 'Religious name', generation: 'Generation name', everyday: 'Everyday name or nickname', imposed: 'Forced on them', other: 'Another kind' };
  const PART = { given: 'Given name', family: 'Family name', patronymic: 'Father’s or mother’s name', clan: 'Clan name', generation: 'Generation name',
    farm: 'Farm or place name', particle: 'Joining word (de, van, bin)', initial: 'Initial', title: 'Title', suffix: 'Ending (Jr., III)', other: 'Something else' };
  const FORM = { other_script: 'The same name in other letters', reading: 'How the name is said' };
  const SURE = { not_said: 'Not said', sure: 'Sure', unsure: 'Not sure', disputed: 'People disagree' };
  const WHO = { not_said: 'Not said', the_person: 'They did', family: 'The family', keeper: 'I did' };
  const LANG = { af: 'Afrikaans', ar: 'Arabic', zh: 'Chinese', en: 'English', fil: 'Filipino', fr: 'French', de: 'German', el: 'Greek', he: 'Hebrew',
    hi: 'Hindi', it: 'Italian', ja: 'Japanese', naq: 'Khoekhoe', ko: 'Korean', no: 'Norwegian', hz: 'Otjiherero', kj: 'Oshikwanyama', ng: 'Oshindonga',
    pl: 'Polish', pt: 'Portuguese', qu: 'Quechua', ay: 'Aymara', ru: 'Russian', st: 'Sesotho', es: 'Spanish', sv: 'Swedish', ta: 'Tamil', te: 'Telugu',
    uk: 'Ukrainian', ur: 'Urdu', vi: 'Vietnamese', cy: 'Welsh', xh: 'isiXhosa', zu: 'isiZulu' };
  const SCRIPTS = ['Latin:Latn', 'Tamil:Taml', 'Devanagari:Deva', 'Telugu:Telu', 'Arabic:Arab', 'Hebrew:Hebr', 'Greek:Grek', 'Cyrillic:Cyrl', 'Hangul:Hang', 'Thai:Thai',
    'Han:Hani', 'Hiragana:Hira', 'Katakana:Kana'].map(x => { const [n, c] = x.split(':'); return [new RegExp(`\\p{Script=${n}}`, 'u'), c]; });
  // Names in these scripts may be written with no space, so they can be cut between letters.
  const NOSPACE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Tibetan}]/u;
  const STYLE = `.nmx{flex:1 1 100%;border:1.5px solid var(--line);border-radius:12px;padding:12px;margin-top:4px;font-size:16px;line-height:1.45}
.nmx h3,.nmx h4{font:700 17px Inter,sans-serif;margin:0}.nmx h4{font-size:16px;margin:12px 0 4px}
.nmx .nh{display:flex;justify-content:space-between;align-items:center;gap:10px}.nmx .nm{font-size:19px;font-weight:700;overflow-wrap:anywhere}
.nmx ul{list-style:none;margin:0;padding:0}.nmx .list li,.nmx .nl>li{display:block;border-top:1px solid var(--line);padding:10px 0}.nmx .nl .nl{margin:6px 0 0 4px;padding-left:12px;border-left:3px solid var(--line)}.nmx .nl .nl>li:first-child{border-top:0;padding-top:2px}
.nmx .nd{color:var(--soft);font-size:15px;overflow-wrap:anywhere}.nmx .ntag{display:inline-block;font-size:15px;padding:0 9px;border-radius:99px;border:1.5px solid var(--pond);color:var(--pond);margin-left:6px;font-weight:600}
.nmx .na{display:flex;flex-wrap:wrap;gap:0 18px}.nmx .na .linkish,.nmx .linkish{font-size:15px}
.nmx .ng{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:0 14px}.nmx label{font-size:15px;margin:8px 0 4px}
.nmx input[type=text],.nmx select{width:100%;min-height:44px;font-size:16px;padding:0 10px;border-radius:8px;border-color:light-dark(#8a6a8d,#8f7a92)}
.nmx .nw{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:2px 10px;align-items:center;border-top:1px solid var(--line);padding:6px 0}.nmx .nw b{overflow-wrap:anywhere}.nmx .nw .na{grid-column:1/-1}
.nmx .ck{display:flex;gap:10px;align-items:center;min-height:44px;margin:6px 0 0;font-weight:600}.nmx .ck input{width:24px;height:24px;flex:none;accent-color:var(--pond)}
.nmx button:not(.linkish){min-height:44px;font-size:16px;padding:0 16px;border-radius:8px}.nmx .nb{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.nmx .nbox{border:1.5px solid var(--pond);border-radius:10px;padding:10px 12px;margin-top:6px}.nmx .nbox p{margin:0}.nmx summary{cursor:pointer;min-height:44px;line-height:44px;font-weight:600;font-size:15px}
.nmx .msg{margin:8px 0;padding:8px 12px;border-radius:8px;font-size:16px}.nmx .msg:empty{display:none}.nmx h3:focus{outline:none}`;

  const newOp = () => (crypto.randomUUID ? crypto.randomUUID() : 'op-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12));
  const nfc = s => String(s ?? '').normalize('NFC').trim();
  function scriptOf(t) {
    const f = SCRIPTS.filter(([re]) => re.test(t)).map(x => x[1]);
    if (f.length === 1) return f[0];
    return f.length && f.every(c => c === 'Hani' || c === 'Hira' || c === 'Kana') ? 'Jpan' : null;   // two scripts: nobody has said which
  }
  // ---- words: ranges over the name as typed, so a part is always the same letters in the same order
  const EDGE = /^[\s,;()"“”«»]+|[\s,;()"“”«»]+$/g;
  function words(t) { const out = []; for (const m of t.matchAll(/\S+/g)) { const lead = (m[0].match(/^[,;()"“”«»]+/) || [''])[0].length, x = m[0].replace(EDGE, ''); if (x) out.push({ a: m.index + lead, b: m.index + lead + x.length, kind: '' }); } return out; }
  function fromParts(t, parts) {       // what was said before, laid back over the words; the rest stays unsaid
    let at = 0; const said = [];
    for (const p of parts || []) { const i = t.indexOf(p.text, at); if (i < 0) return words(t); said.push({ a: i, b: i + p.text.length, kind: p.kind }); at = i + p.text.length; }
    const out = []; let from = 0;
    for (const s of [...said, { a: t.length, b: t.length }]) { for (const w of words(t.slice(from, s.a))) out.push({ a: w.a + from, b: w.b + from, kind: '' }); if (s.kind) out.push(s); from = s.b; }
    return out;
  }
  function cuts(t, w) {                // where this piece may be cut: at a space, or between letters where names are written without one
    const s = t.slice(w.a, w.b), out = [];
    for (const m of s.matchAll(/\s+/g)) out.push([m.index, m.index + m[0].length]);
    if (!out.length && NOSPACE.test(s)) {
      const g = window.Intl && Intl.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].map(x => x.index) : [];
      for (const i of g.slice(1)) if (NOSPACE.test(s.slice(0, i).slice(-2)) || NOSPACE.test(s.slice(i, i + 2))) out.push([i, i]);
    }
    return out;
  }

  let cur = null;      // the one open panel
  const opts = (o, v, none) => (none ? `<option value="">${none}</option>` : '') + Object.entries(o).map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const word = t => `<span dir="auto">${esc(t)}</span>`;
  const named = n => `<span class="nm" dir="auto"${n.lang ? ` lang="${esc(n.lang)}"` : ''}>${esc(n.text)}</span>`;

  function open(box, o) {
    if (!document.getElementById('nmx-style')) { const s = document.createElement('style'); s.id = 'nmx-style'; s.textContent = STYLE; document.head.append(s); }
    const P = { box, o, data: null, form: null, ask: null, op: null }; cur = P;
    box.className = 'nmx'; box.innerHTML = '<p class="nd" role="status">Opening…</p>'; box.hidden = false;
    load(P).then(ok => { if (ok && cur === P) { draw(P); P.box.querySelector('h3').focus(); } });
  }
  function close(force) { const P = cur; if (!P) return true; if (!force && !canLeave()) return false; cur = null; P.box.innerHTML = ''; P.box.hidden = true; if (P.o.onclose) P.o.onclose(); return true; }
  const dirty = () => !!(cur && cur.form && (sync(cur), JSON.stringify(cur.form.v) !== cur.form.was));
  function canLeave() {                // true = nothing would be lost; otherwise the panel asks, in place
    if (cur && cur.busy) { say(cur, 'Still saving. One moment.'); return false; }
    if (!dirty()) return true;
    const b = cur.box.querySelector('.nleave'); b.hidden = false; b.querySelector('button').focus(); return false;
  }
  window.addEventListener('beforeunload', e => { if (dirty() || (cur && cur.busy)) { e.preventDefault(); e.returnValue = ''; } });

  const WRONG = e => { const m = (e && e.message) || '';
    return /could not find the function/i.test(m) ? 'Names aren’t switched on here yet.'
      : /name_required/.test(m) ? 'Please type the name first.'
      : /name_in_use/.test(m) ? 'This is the main name. Choose another main name first.'
      : /not found/.test(m) ? 'That couldn’t be opened. Check your 2-step sign-in, then try again.'
      : /bad_request/.test(m) ? 'Something in the form couldn’t be saved as written. Please check it.'
      : 'That didn’t save. Check your connection and try again.'; };
  async function load(P) {
    let r; try { r = await P.o.rpc('family_names', { p_archive: P.o.archive, p_person: P.o.person }); } catch (e) { r = { error: e }; }
    if (cur !== P) return false;
    if (r.error) { const t = WRONG(r.error).replace('That didn’t save.', 'The names didn’t open.');
      if (P.data) { say(P, t, 1); return false; }
      P.box.innerHTML = `<p class="msg bad" role="alert">${esc(t)}</p><button type="button" class="quiet" data-n="close">Close</button>`; wire(P); return false; }
    P.data = r.data; return true;
  }
  // beside the open form when there is one, so it is on the screen
  const say = (P, t, bad) => { const a = [...P.box.querySelectorAll('.nsay')], m = (t && a.find(x => x.closest('.nbox'))) || a[0]; if (!t) a.forEach(x => x.textContent = ''); if (m) { m.className = 'nsay msg ' + (bad ? 'bad' : 'ok'); m.textContent = t || ''; } };

  // A change is sent under one id. If the answer is lost, the same id goes again, so nothing is saved twice.
  async function write(P, fn, args) {
    const key = JSON.stringify([fn, args]); if (!P.op || P.op.key !== key) P.op = { key, id: newOp() };
    P.busy = true; P.box.setAttribute('aria-busy', 'true'); say(P, 'Saving…');
    let r;
    for (let i = 0; i < 3; i++) {
      try { r = await P.o.rpc(fn, Object.assign({ p_archive: P.o.archive, p_op_id: P.op.id, p_person: P.o.person }, args)); } catch (e) { r = { error: { message: String(e) } }; }
      if (!r.error || r.error.code) break;       // the database answered
      await new Promise(f => setTimeout(f, 500 * (i + 1)));
    }
    P.busy = false; P.box.removeAttribute('aria-busy');
    if (r.error) { say(P, WRONG(r.error), 1); return false; }
    P.op = null; return true;
  }

  // ---- the list
  const active = P => P.data.names.filter(n => n.status === 'active');
  const shown = (P, use) => (P.data.shown[use] || {}).name;
  function about(P, n) {
    const a = [];
    if (n.form !== 'original') a.push(FORM[n.form]); else if (n.kind !== 'recorded') a.push(KIND[n.kind]);
    if (n.imposed && n.kind !== 'imposed') a.push('Forced on them');
    if (n.lang) a.push(LANG[n.lang] || n.lang);
    if (n.from || n.to) a.push(n.from && n.to ? `${n.from} to ${n.to}` : n.from ? `From ${n.from}` : `Until ${n.to}`);
    if (n.told_by) a.push(`Told by ${n.told_by}`);
    if (n.certainty !== 'not_said') a.push(SURE[n.certainty]);
    const s = P.data.shown.short; if (s && s.name === n.id && s.chosen_by !== 'not_said') a.push(`Short name chosen by ${{ the_person: 'them', family: 'the family', keeper: 'a keeper' }[s.chosen_by]}`);
    return (n.parts ? `<div class="nd">${n.parts.map(p => `<b dir="auto">${esc(p.text)}</b> ${esc(PART[p.kind].toLowerCase())}`).join(', ')}</div>` : '') +
      (a.length ? `<div class="nd">${a.map(word).join(' · ')}</div>` : '') + (n.note ? `<div class="nd" dir="auto">${esc(n.note)}</div>` : '');
  }
  function row(P, n) {
    const main = shown(P, 'full') === n.id, short = shown(P, 'short') === n.id, kids = active(P).filter(k => k.form_of === n.id), q = esc(n.text);
    return `<li data-id="${n.id}">${named(n)}${main ? '<span class="ntag">Main name</span>' : ''}${short ? '<span class="ntag">Short name</span>' : ''}${about(P, n)}
      <div class="na"><button type="button" class="linkish" data-n="change" aria-label="Change ${q}">Change</button>${n.form === 'original' ? `<button type="button" class="linkish" data-n="form" aria-label="Other letters or sound for ${q}">Other letters</button>` : ''}<button type="button" class="linkish" data-n="use" aria-expanded="false" aria-label="More for ${q}">More</button></div>
      <div class="nslot"></div>${kids.length ? `<ul class="nl">${kids.map(k => row(P, k)).join('')}</ul>` : ''}</li>`;
  }
  function draw(P, msg, focus) {
    P.form = null;
    const act = active(P), top = act.filter(n => n.form === 'original' || !act.some(x => x.id === n.form_of)), old = P.data.names.filter(n => n.status !== 'active');
    top.sort((a, b) => (shown(P, 'full') === b.id) - (shown(P, 'full') === a.id));
    const main = act.find(n => n.id === shown(P, 'full')), have = new Set(P.data.names.map(n => n.text)), also = [...new Set(P.data.also)].filter(t => !have.has(t));
    P.box.innerHTML = `<div class="nh"><h3 tabindex="-1">Names${main ? ` for ${word(main.text)}` : ''}</h3><button type="button" class="linkish" data-n="close">Close</button></div>
      <p class="nsay msg ok" role="status"></p>
      <ul class="nl">${top.map(n => row(P, n)).join('') || '<li class="nd">No name yet.</li>'}</ul>
      ${also.length ? `<h4>Other names on their card</h4><ul class="nl">${also.map((t, i) => `<li><span class="nm" dir="auto">${esc(t)}</span><div class="na"><button type="button" class="linkish" data-n="also" data-i="${i}" aria-label="Add details for ${esc(t)}">Add details</button></div></li>`).join('')}</ul>` : ''}
      <div class="nb"><button type="button" data-n="add">+ Add a name</button></div><div class="nadd"></div>
      ${old.length ? `<details class="nold"><summary>Older names (${old.length})</summary><ul class="nl">${old.map(n => `<li data-id="${n.id}"><span class="nm" dir="auto">${esc(n.text)}</span><div class="nd">${n.status === 'withdrawn' ? 'Taken off the list' : 'Changed since'}</div><div class="na"><button type="button" class="linkish" data-n="erase" aria-label="Erase ${esc(n.text)}">Erase</button></div><div class="nslot"></div></li>`).join('')}</ul></details>` : ''}`;
    P.also = also; wire(P); if (msg) say(P, msg);
    const f = focus && P.box.querySelector(focus); (f || (msg ? P.box.querySelector('h3') : null))?.focus();
  }
  function wire(P) { P.box.onclick = e => { const b = e.target.closest('[data-n]'); if (b && P.box.contains(b) && !P.busy) ACT[b.dataset.n](P, b, (b.closest('li[data-id]') || { dataset: {} }).dataset.id); }; }
  const slot = (P, id) => P.box.querySelector(`li[data-id="${id}"]>.nslot`);
  const byId = (P, id) => P.data.names.find(n => n.id === id);
  function shut(P) { P.box.querySelectorAll('.nslot,.nadd').forEach(x => x.innerHTML = ''); P.box.querySelectorAll('[aria-expanded]').forEach(x => x.setAttribute('aria-expanded', 'false')); P.form = null; say(P, ''); }

  // ---- the form
  function edit(P, where, n, from) {   // n = the name being changed, or null; from = starting values
    shut(P);
    const v = Object.assign({ text: '', kind: 'recorded', imposed: false, form: 'original', form_of: null, lang: '', script: null, from: '', to: '', told_by: '', note: '', certainty: 'not_said', audience: 'keepers' }, from || {}, n || {});
    const F = P.form = { id: n ? n.id : null, where, back: n ? `li[data-id="${n.id}"] [data-n="change"]` : '[data-n="add"]',
      v: { text: v.text, kind: v.kind, imposed: v.imposed, form: v.form, form_of: v.form_of || null, lang: v.lang, from: v.from, to: v.to, told_by: v.told_by, note: v.note, certainty: v.certainty, audience: v.audience, w: fromParts(v.text, v.parts) } };
    F.was = JSON.stringify(from && from.text ? 0 : F.v);
    const own = v.form === 'original', i = (k, l, max, ph) => `<div><label for="nmx-${k}">${l}</label><input id="nmx-${k}" type="text" maxlength="${max}" value="${esc(v[k])}" dir="auto" autocomplete="off"${ph ? ` placeholder="${ph}"` : ''}></div>`;
    const kinds = Object.assign({}, KIND); if (v.kind !== 'imposed') delete kinds.imposed;
    const langs = v.lang && !LANG[v.lang] ? Object.assign({ [v.lang]: v.lang }, LANG) : LANG;
    where.innerHTML = `<form class="nbox" novalidate><label for="nmx-text" style="margin-top:0">${own ? 'Name, exactly as it is written' : 'The name written this way'}</label><input id="nmx-text" type="text" maxlength="120" value="${esc(v.text)}" dir="auto" autocomplete="off" spellcheck="false">
      ${own ? '' : `<label for="nmx-form">What is it?</label><select id="nmx-form">${opts(FORM, v.form)}</select>`}
      <h4 id="nmx-wh">What each word is, if you know</h4><div class="nws" role="group" aria-labelledby="nmx-wh"></div>
      <div class="ng">${own ? `<div><label for="nmx-kind">Kind of name</label><select id="nmx-kind">${opts(kinds, v.kind)}</select></div>` : ''}
      <div><label for="nmx-lang">Language</label><select id="nmx-lang">${opts(langs, v.lang, 'Not said')}</select></div>
      ${own ? i('from', 'Used from', 60, 'For example: about 1920') + i('to', 'Used until', 60) : ''}
      ${i('told_by', 'Who told us', 200)}<div><label for="nmx-certainty">How sure are they?</label><select id="nmx-certainty">${opts(SURE, v.certainty)}</select></div></div>
      ${i('note', 'Note', 2000)}${own ? `<label class="ck"><input id="nmx-imposed" type="checkbox"${v.imposed ? ' checked' : ''}>This name was forced on them</label>` : ''}
      <p class="nsay msg ok" role="status"></p><div class="nb"><button type="submit">Save name</button><button type="button" class="quiet" data-n="cancel">Cancel</button></div>
      <div class="nleave nbox" role="group" aria-label="Changes not saved" hidden><p>You have changes that aren’t saved.</p><div class="nb"><button type="button" class="quiet" data-n="stay">Keep editing</button><button type="button" class="quiet" data-n="drop">Don’t save</button></div></div></form>`;
    drawWords(P);
    const t = where.querySelector('#nmx-text');
    t.addEventListener('input', () => {  // a changed word loses what was said about it; the others keep it
      const old = F.v.w.map(w => ({ t: F.v.text.slice(w.a, w.b), kind: w.kind })); let k = 0;
      const w = words(t.value); F.v.text = t.value;
      for (const x of w) { const s = t.value.slice(x.a, x.b), j = old.findIndex((y, m) => m >= k && y.t === s); if (j >= 0) { x.kind = old[j].kind; k = j + 1; } }
      F.v.w = w; drawWords(P);
    });
    where.querySelector('form').addEventListener('submit', e => { e.preventDefault(); if (!P.busy) save(P); });
    t.focus();
  }
  function drawWords(P, focus) {
    const F = P.form, g = F.where.querySelector('.nws'), t = F.v.text;
    g.innerHTML = F.v.w.map((w, i) => { const s = t.slice(w.a, w.b), c = cuts(t, w), nx = F.v.w[i + 1];
      return `<div class="nw"><b dir="auto" id="nmx-w${i}">${esc(s)}</b><select data-w="${i}" aria-labelledby="nmx-w${i}">${opts(PART, w.kind, 'Not said')}</select>${c.length || nx ? `<div class="na">${c.length === 1 ? `<button type="button" class="linkish" data-n="cut" data-i="${i}" data-c="0">Split “${esc(s)}”</button>` : ''}${nx ? `<button type="button" class="linkish" data-n="join" data-i="${i}">Join with “${esc(t.slice(nx.a, nx.b))}”</button>` : ''}</div>` : ''}${c.length > 1 ? `<select data-cut="${i}" aria-label="Split ${esc(s)}" style="grid-column:1/-1"><option value="">Split this…</option>${c.map(([a, b], k) => `<option value="${k}">${esc(s.slice(0, a))} + ${esc(s.slice(b))}</option>`).join('')}</select>` : ''}</div>`; }).join('') || '<p class="nd">Type the name first.</p>';
    g.onchange = e => { const d = e.target.dataset; if (d.w) F.v.w[+d.w].kind = e.target.value; else if (d.cut && e.target.value !== '') cut(P, +d.cut, +e.target.value); };
    if (focus != null) g.querySelector(`[data-w="${focus}"]`)?.focus();
  }
  function cut(P, i, k) { const F = P.form, w = F.v.w[i], [a, b] = cuts(F.v.text, w)[k]; F.v.w.splice(i, 1, { a: w.a, b: w.a + a, kind: '' }, { a: w.a + b, b: w.b, kind: '' }); drawWords(P, i); }
  function sync(P) { const F = P.form; for (const k of ['text', 'form', 'kind', 'lang', 'from', 'to', 'told_by', 'certainty', 'note']) { const x = F.where.querySelector('#nmx-' + k); if (x) F.v[k] = x.value; } const c = F.where.querySelector('#nmx-imposed'); if (c) F.v.imposed = c.checked; }
  async function save(P) {
    sync(P); const F = P.form, v = F.v, text = nfc(v.text);
    if (!text) { say(P, 'Please type the name first.', 1); F.where.querySelector('#nmx-text').focus(); return; }
    const parts = v.w.filter(w => w.kind).map(w => ({ text: nfc(v.text.slice(w.a, w.b)), kind: w.kind }));
    const name = { text, kind: v.kind, imposed: v.imposed, form: v.form, form_of: v.form_of, parts: parts.length ? parts : null, lang: v.lang || null, script: scriptOf(text),
      from: nfc(v.from), to: nfc(v.to), told_by: nfc(v.told_by), note: nfc(v.note), certainty: v.certainty, audience: v.audience };
    const was = F.id && byId(P, F.id), moved = was && was.text !== text && active(P).some(n => n.form_of === F.id), main = F.id && shown(P, 'full') === F.id && was.text !== text;
    const before = new Set(P.data.names.map(n => n.id));
    if (!await write(P, 'family_name_save', { p_name: name, p_replaces: F.id })) return;
    P.form = null;
    const ok = await load(P); if (cur !== P) return;
    if (!ok) { done(P); return; }
    const id = (active(P).find(n => !before.has(n.id)) || {}).id;
    draw(P, moved ? 'Saved. Its other letters and sound are now marked “Not sure”, because they were given for the old wording.' : 'Saved.', id && `li[data-id="${id}"] [data-n="change"]`);
    if (main && P.o.onmain) P.o.onmain(text);
  }
  function done(P) { P.box.innerHTML = '<p class="msg ok" role="status">Saved. Close this and open it again to see the names.</p><button type="button" class="quiet" data-n="close">Close</button>'; wire(P); P.box.querySelector('button').focus(); }

  async function act(P, what, id, who, msg) {
    const main = what === 'show_full' && byId(P, id).text;
    if (!await write(P, 'family_name_act', { p_act: what, p_name: id || null, p_chosen_by: who || 'not_said' })) return;
    const ok = await load(P); if (cur !== P) return; if (!ok) { done(P); return; }
    draw(P, msg, id && byId(P, id) && byId(P, id).status === 'active' ? `li[data-id="${id}"] [data-n="use"]` : null);
    if (main && P.o.onmain) P.o.onmain(main);
  }
  const ACT = {
    close: () => close(),
    add: P => { if (canLeave()) edit(P, P.box.querySelector('.nadd'), null); },
    also: (P, b) => { if (canLeave()) { edit(P, P.box.querySelector('.nadd'), null, { text: P.also[+b.dataset.i] }); } },
    change: (P, b, id) => { if (canLeave()) edit(P, slot(P, id), byId(P, id)); },
    form: (P, b, id) => { if (canLeave()) { edit(P, slot(P, id), null, { form: 'other_script', form_of: id }); P.form.back = `li[data-id="${id}"] [data-n="form"]`; } },
    cancel: P => { if (canLeave()) ACT.drop(P); },
    stay: P => { P.box.querySelector('.nleave').hidden = true; P.form.where.querySelector('#nmx-text').focus(); },
    drop: P => { const f = P.form.back; shut(P); P.box.querySelector(f)?.focus(); },
    cut: (P, b) => cut(P, +b.dataset.i, +b.dataset.c),
    join: (P, b) => { const w = P.form.v.w, i = +b.dataset.i; w.splice(i, 2, { a: w[i].a, b: w[i + 1].b, kind: w[i].kind === w[i + 1].kind ? w[i].kind : '' }); drawWords(P, i); },
    use: (P, b, id) => {
      if (b.getAttribute('aria-expanded') === 'true') { shut(P); return; }
      if (!canLeave()) return; shut(P); b.setAttribute('aria-expanded', 'true');
      const n = byId(P, id), main = shown(P, 'full') === id, short = shown(P, 'short') === id;
      slot(P, id).innerHTML = `<div class="nbox">${short ? '<div class="na"><button type="button" class="linkish" data-n="noshort">Stop using it as the short name</button></div>' : ''}
        <label for="nmx-who" style="margin-top:0">Who chose it?</label><select id="nmx-who">${opts(WHO, (P.data.shown[short ? 'short' : 'full'] || {}).name === id ? P.data.shown[short ? 'short' : 'full'].chosen_by : 'not_said')}</select>
        <div class="nb">${n.form === 'original' ? `<button type="button" class="quiet" data-n="main">${main ? 'Keep as the main name' : 'Make it the main name'}</button>` : ''}<button type="button" class="quiet" data-n="short">${short ? 'Keep as the short name' : 'Make it the short name'}</button></div>
        ${main ? '<p class="nd" style="margin-top:8px">To take this name off, choose another main name first.</p>' : '<div class="na" style="margin-top:6px"><button type="button" class="linkish" data-n="off">Take it off the list</button><button type="button" class="linkish" data-n="erase">Erase</button></div>'}<p class="nsay msg ok" role="status"></p></div>`;
      slot(P, id).querySelector('select').focus();
    },
    main: (P, b, id) => act(P, 'show_full', id, P.box.querySelector('#nmx-who').value, 'Saved as the main name.'),
    short: (P, b, id) => act(P, 'show_short', id, P.box.querySelector('#nmx-who').value, 'Saved as the short name.'),
    noshort: (P, b, id) => act(P, 'clear_short', null, null, 'There is no short name now.'),
    off: (P, b, id) => act(P, 'withdraw', id, null, 'Taken off the list. It is under Older names.'),
    erase: (P, b, id) => {
      if (!canLeave()) return; const n = byId(P, id), kids = P.data.names.some(k => k.form_of === id); shut(P);
      slot(P, id).innerHTML = `<div class="nbox" role="group" aria-label="Erase this name"><p>Erase ${word('“' + n.text + '”')}? It is taken out of this person’s names for good${kids ? ', with its other letters and sound' : ''}. Stories, photos and papers that use it are not changed.</p><div class="nb"><button type="button" class="quiet" data-n="noerase">Keep it</button><button type="button" data-n="yeserase">Erase it</button></div><p class="nsay msg ok" role="status"></p></div>`;
      slot(P, id).querySelector('button').focus();
    },
    noerase: (P, b, id) => { shut(P); P.box.querySelector(`li[data-id="${id}"] [data-n="use"],li[data-id="${id}"] [data-n="erase"]`)?.focus(); },
    yeserase: (P, b, id) => act(P, 'erase', id, null, 'Erased from this person’s names.'),
  };
  return { open, close, canLeave };
})();
