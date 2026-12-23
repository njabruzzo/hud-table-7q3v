/* Crawler HUD — GM console: the Log (hud-v52). One record of everything that happens, grouped by session.
 *   add(kind, text, meta)  every part of the console writes here: rolls, moves and travel, fights, everything sent
 *                          to players (with whether it arrived), Quests, loot, clocks and Floors, map marks, notes.
 *   New session            files this session (with a recap) and starts the next one; the console keeps what's been
 *                          done (explored and cleared places, Bosses down, Quests, where the party is) and clears the
 *                          clutter (dots, the fight, rolled cards, the 2-hour timer).
 *   Start over             wipes everything the GM console keeps, here and in the campaign. Players' sheets stay.
 * Kept on this device (gm.log) and, when connected, in the campaign (settings.log).
 */
(function (root) {
  'use strict';
  const HUD = root.HUD;
  const { esc } = HUD;
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  };
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const GMx = () => root.GM || {};
  const api = () => GMx().api || {};
  const connected = () => !!(GMx().cloud && GMx().campaign);
  // The campaign keeps a copy, so the Log stays a sensible size: 600 lines a session, the last 10 sessions (300 lines each; the recap counts them all)
  const MAX = 600; const MAX_PAST = 10; const PAST_LINES = 300;

  // What a line is about. The filter chips use the same list.
  const KINDS = [
    ['all', 'Everything'], ['roll', 'Rolls'], ['travel', 'Travel'], ['fight', 'Fights'], ['party', 'Players'],
    ['quest', 'Quests'], ['loot', 'Loot'], ['time', 'Time and Floors'], ['map', 'Map'], ['note', 'Notes'],
  ];
  const TAG = { roll: 'Roll', travel: 'Travel', fight: 'Fight', party: 'Sent', quest: 'Quest', loot: 'Loot', time: 'Time', map: 'Map', note: 'Note', session: 'Session' };
  // Players joining and leaving are under Players too (hud-v54)
  const tagOf = (e) => (e.k === 'party' && e.tag === 'join' ? 'Joined' : e.k === 'party' && e.tag === 'leave' ? 'Left' : TAG[e.k] || e.k);

  const BLANK = () => ({ n: 1, start: Date.now(), at: 0, entries: [], past: [], recap: null });
  const S = { l: Object.assign(BLANK(), LS.get('gm.log', {})), filter: 'all', open: {} };
  if (!Array.isArray(S.l.entries)) S.l.entries = [];
  if (!Array.isArray(S.l.past)) S.l.past = [];

  let pushT = null;
  function save() {
    S.l.at = Date.now(); LS.set('gm.log', S.l);
    if (!connected() || !api().saveCampaign) return;
    clearTimeout(pushT);
    pushT = setTimeout(() => { api().saveCampaign({ settings: Object.assign({}, api().settings(), { log: copy(S.l) }) }).catch(() => {}); }, 900);
  }
  const floorNow = () => { const m = root.GMMap && root.GMMap.state && root.GMMap.state.m; return num((m && m.floor) || (api().floor ? api().floor() : 1), 1); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // One line. meta: { f: Floor, w: where, tag: what it was (cleared, boss, kill, move, level, box, done…), n: a number, ev: sent event ids }
  function add(k, text, meta) {
    const m = meta || {};
    const e = { id: uid(), at: Date.now(), k, t: String(text || '').slice(0, 400), f: m.f == null ? floorNow() : num(m.f, 1) };
    if (m.w) e.w = String(m.w).slice(0, 80);
    if (m.tag) e.tag = m.tag;
    if (m.n != null) e.n = num(m.n);
    if (Array.isArray(m.ev) && m.ev.length) e.ev = m.ev.slice(0, 12);
    S.l.entries.unshift(e); S.l.entries = S.l.entries.slice(0, MAX);
    save();
    return e;
  }
  const recent = (test, n) => S.l.entries.filter(test || (() => true)).slice(0, n || 8);

  // ---------- the recap of a session: what got done ----------
  function recap(entries) {
    const r = { rolls: 0, moves: 0, min: 0, kills: 0, levels: 0, boxes: 0, sends: 0, cleared: [], bosses: [], quests: [], failed: [], stairs: [], floors: [] };
    const addU = (list, v) => { if (v && !list.includes(v)) list.push(v); };
    entries.forEach((e) => {
      if (e.k === 'roll') r.rolls++;
      if (e.k === 'travel' && e.tag === 'move') { r.moves++; r.min += num(e.n); }
      if (e.tag === 'kill') r.kills++;
      if (e.tag === 'cleared') addU(r.cleared, e.w);
      if (e.tag === 'boss') addU(r.bosses, e.w);
      if (e.tag === 'stairs') addU(r.stairs, e.w);
      if (e.tag === 'done') addU(r.quests, e.w);
      if (e.tag === 'failed') addU(r.failed, e.w);
      if (e.tag === 'level') r.levels += num(e.n);
      if (e.tag === 'box') r.boxes++;
      if (e.k === 'party') r.sends++;
      if (e.tag === 'floor') addU(r.floors, e.w);
    });
    return r;
  }
  const hrs = (min) => (min >= 60 ? `${Math.round((min / 60) * 10) / 10} h` : `${min} min`);
  const list = (a) => a.join(', ');
  function recapLines(r) {
    if (!r) return [];
    const out = [];
    if (r.cleared.length) out.push(`Cleared ${list(r.cleared)}`);
    if (r.bosses.length) out.push(`Bosses down: ${list(r.bosses)}`);
    if (r.quests.length) out.push(`Quests done: ${list(r.quests)}`);
    if (r.failed.length) out.push(`Quests failed: ${list(r.failed)}`);
    if (r.stairs.length) out.push(`Stairwell found: ${list(r.stairs)}`);
    if (r.floors.length) out.push(`Moved to ${list(r.floors)}`);
    const nums = [];
    if (r.levels) nums.push(`Levels sent: +${r.levels}`);
    if (r.boxes) nums.push(`${r.boxes} loot box${r.boxes === 1 ? '' : 'es'} sent`);
    if (r.kills) nums.push(`${r.kills} Mob${r.kills === 1 ? '' : 's'} killed`);
    if (r.moves) nums.push(`${r.moves} move${r.moves === 1 ? '' : 's'}${r.min ? `, ${hrs(r.min)} on the move` : ''}`);
    if (r.rolls) nums.push(`${r.rolls} roll${r.rolls === 1 ? '' : 's'}`);
    if (nums.length) out.push(nums.join(' • '));
    return out;
  }

  // ---------- New session / Start over ----------
  function newSession() {
    const n = S.l.n; const had = S.l.entries.filter((e) => e.k !== 'session').length;
    if (!confirm(`Start session ${n + 1}?\n\nKept: explored and cleared places, Bosses down, stairwells, where the party is, Quests, Floor themes, saved boxes and the Floor clock.\nCleared: dots on the map, the fight, rolled cards and the 2-hour timer.\n\nSession ${n} (${had} entr${had === 1 ? 'y' : 'ies'}) is filed in the Log.`)) return;
    const prev = { n, start: S.l.start, end: Date.now(), entries: S.l.entries.slice(0, PAST_LINES), recap: recap(S.l.entries) };
    S.l.past.unshift(prev); S.l.past = S.l.past.slice(0, MAX_PAST);
    S.l.n = n + 1; S.l.start = Date.now(); S.l.entries = []; S.l.recap = prev.recap; S.filter = 'all';
    if (api().clearClutter) api().clearClutter();
    add('session', `Session ${S.l.n} started`, { tag: 'start' });
    if (api().render) api().render();
    HUD.toast(`Session ${S.l.n}. Session ${n} is filed in the Log, with a recap.`, { title: 'New session' });
  }
  async function startOver() {
    if (!confirm(`Start over?\n\nThis wipes everything the GM console keeps${connected() ? ', on this device and in the campaign' : ' on this device'}: the map and its themes, the party’s spots, dots, fights, Quests, loot boxes, the Log and the clocks.\n\nPlayers’ crawler sheets aren’t touched. This can’t be undone.`)) return;
    clearTimeout(pushT); GMx().wiping = true;
    // The campaign's copy first: if that fails, nothing is wiped
    if (connected() && api().saveCampaign) {
      try { await api().saveCampaign({ settings: {} }); } catch (e) { GMx().wiping = false; if (api().fail) api().fail(e); return; }
    }
    Object.keys(localStorage).filter((k) => k.startsWith('gm.') && k !== 'gm.campaign').forEach((k) => localStorage.removeItem(k));
    const c = LS.get('gm.campaign', null); if (c) { c.settings = {}; LS.set('gm.campaign', c); }
    LS.set('gm.tab', connected() ? 'party' : 'map');
    root.location.reload();
  }

  // ---------- the campaign's copy (another device) ----------
  function merge(remote) {
    if (!remote || typeof remote !== 'object') { if (connected() && S.l.at) save(); return; }
    if (num(remote.at) > num(S.l.at)) { S.l = Object.assign(BLANK(), remote); if (!Array.isArray(S.l.entries)) S.l.entries = []; if (!Array.isArray(S.l.past)) S.l.past = []; LS.set('gm.log', S.l); }
  }

  // ---------- the screen ----------
  const clock = (t) => { try { return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } };
  const day = (t) => { try { return new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } };
  // A send's delivery, from the events the console already has
  function delivery(e) {
    if (!e.ev || !connected()) return '';
    const evs = (GMx().events || []).filter((x) => e.ev.includes(x.id)); if (!evs.length) return '';
    const waiting = evs.filter((x) => !x.applied_at);
    return waiting.length ? `<span class="ev-wait">Waiting (${waiting.length})</span> <button class="btn small" data-g="log-takeback" data-id="${esc(e.id)}">Take back</button>` : '<span class="ev-ok">Received</span>';
  }
  const rowHTML = (e) => `<li class="slog-row k-${esc(e.k)}" data-k="${esc(e.k)}">
      <span class="slog-time">${esc(clock(e.at))}</span>
      <span class="slog-tag">${esc(tagOf(e))}</span>
      <span class="slog-t">${esc(e.t)}${e.w && !e.t.includes(e.w) ? ` <span class="muted">• ${esc(e.w)}</span>` : ''}<span class="slog-f">Floor ${num(e.f, 1)}</span></span>
      ${e.ev ? `<span class="slog-del">${delivery(e)}</span>` : ''}</li>`;
  const shown = (entries) => (S.filter === 'all' ? entries : entries.filter((e) => e.k === S.filter));
  function listHTML(entries, empty) {
    const l = shown(entries);
    return l.length ? `<ul class="slog-list">${l.map(rowHTML).join('')}</ul>` : `<p class="muted small" style="margin:0">${esc(empty)}</p>`;
  }
  const recapHTML = (r, n) => { const lines = recapLines(r); return lines.length ? `<div class="slog-recap"><div class="slog-recap-h">Last time (session ${n})</div><ul>${lines.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''; };
  function view() {
    const l = S.l; const n = l.entries.filter((e) => e.k !== 'session').length;
    const prev = l.past[0];
    return `<section class="box slog-box" id="log-now"><div class="bar">Session ${l.n}</div><div class="inner stack">
        <div class="slog-head"><p class="sub-line" style="margin:0">Started ${esc(day(l.start))} • ${n} entr${n === 1 ? 'y' : 'ies'}</p>
          <button class="btn primary" data-g="log-new">New session</button></div>
        ${prev ? recapHTML(l.recap || prev.recap, prev.n) : ''}
        <div class="slog-note"><label class="sr-only" for="log-note">Add a note to the Log</label><input class="input" id="log-note" maxlength="300" placeholder="A note, a ruling, a reminder">
          <button class="btn" data-g="log-add">Add note</button></div>
        ${l.entries.some((e) => e.k !== 'session') ? `<div class="chips slog-filter" role="group" aria-label="Show">${KINDS.filter(([k]) => k === 'all' || k === S.filter || l.entries.some((e) => e.k === k)).map(([k, t]) => `<button class="chip ${S.filter === k ? 'on' : ''}" data-g="log-filter" data-k="${k}" aria-pressed="${S.filter === k}">${esc(t)}</button>`).join('')}</div>` : ''}
        ${listHTML(l.entries, S.filter === 'all' ? 'Nothing yet. Everything you roll, move, fight, send and mark shows up here as it happens.' : 'Nothing of that kind this session.')}
        ${l.entries.length ? `<div class="btn-row"><button class="btn small" data-g="log-copy">Copy this session</button><button class="btn small" data-g="log-dl">Download as text</button></div>` : ''}
      </div></section>
      ${l.past.length ? `<section class="box"><div class="bar">Earlier sessions</div><div class="inner stack">${l.past.map((p) => `<details class="slog-past" ${S.open[p.n] ? 'open' : ''} data-n="${p.n}"><summary><b>Session ${p.n}</b> <span class="muted small">${esc(day(p.start))} – ${esc(clock(p.end))} • ${p.entries.filter((e) => e.k !== 'session').length} entries</span></summary>
          <div class="stack" style="margin-top:8px">${recapLines(p.recap).length ? `<ul class="slog-recap-l">${recapLines(p.recap).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${listHTML(p.entries, 'Nothing of that kind.')}
          <div class="btn-row"><button class="btn small" data-g="log-copy" data-n="${p.n}">Copy</button><button class="btn small" data-g="log-dl" data-n="${p.n}">Download as text</button></div></div></details>`).join('')}</div></section>` : ''}
      ${connected() ? `<section class="box"><div class="bar">Campaign</div><div class="inner"><div class="inline" style="justify-content:space-between"><p class="small" style="margin:0"><b>${esc(GMx().campaign.name)}</b> • player code <b>${esc(GMx().campaign.join_code)}</b></p><span class="btn-row"><button class="btn small" data-g="code-new">Change GM passcode</button><button class="btn small" data-g="leave">Switch campaign</button></span></div></div></section>` : ''}
      <section class="box slog-wipe"><div class="bar">Start over</div><div class="inner stack">
        <p class="small" style="margin:0">For testing: wipes everything this console keeps${connected() ? ', here and in the campaign' : ''} (the map and its themes, the party’s spots, dots, fights, Quests, loot boxes, this Log and the clocks), so you can try something and see exactly what it does. Players’ crawler sheets aren’t touched.</p>
        <div class="btn-row"><button class="btn danger" data-g="log-wipe">Start over</button></div></div></section>`;
  }
  function text(n) {
    const s = n == null ? { n: S.l.n, start: S.l.start, entries: S.l.entries } : S.l.past.find((p) => String(p.n) === String(n));
    if (!s) return '';
    const head = `Session ${s.n} • ${day(s.start)}${s.end ? ' – ' + clock(s.end) : ''}`;
    const rl = recapLines(s.recap || (n == null ? recap(s.entries) : null));
    return [head, ...(rl.length ? ['', ...rl.map((x) => '• ' + x)] : []), '', ...s.entries.slice().reverse().map((e) => `${clock(e.at)}  [${tagOf(e)}]  ${e.t}${e.w && !e.t.includes(e.w) ? ' • ' + e.w : ''} (Floor ${num(e.f, 1)})`)].join('\n');
  }
  const act = {
    'log-new': () => newSession(),
    'log-wipe': () => startOver(),
    'log-filter': (el) => { S.filter = el.dataset.k; if (api().render) api().render(); },
    'log-add': () => { const i = document.querySelector('#log-note'); const t = (i && i.value || '').trim(); if (!t) { if (i) i.focus(); return; } add('note', t); if (api().render) api().render(); const j = document.querySelector('#log-note'); if (j) j.focus(); },
    'log-copy': async (el) => {
      const t = text(el.dataset.n == null ? null : el.dataset.n);
      try { await navigator.clipboard.writeText(t); HUD.toast('Copied. Paste it into your notes.', { title: 'Log copied' }); } catch (e) { HUD.toast('Copying isn’t allowed here. Use Download as text.', { title: 'Not copied', kind: 'bad' }); }
    },
    'log-dl': (el) => {
      const n = el.dataset.n == null ? S.l.n : el.dataset.n; const t = text(el.dataset.n == null ? null : el.dataset.n);
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' })); a.download = `crawl-session-${n}.txt`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    },
    'log-takeback': async (el) => {
      const e = S.l.entries.find((x) => x.id === el.dataset.id); if (!e || !e.ev || !GMx().sb) return;
      const ids = (GMx().events || []).filter((x) => e.ev.includes(x.id) && !x.applied_at).map((x) => x.id);
      for (const id of ids) { const { error } = await GMx().sb.from('gm_events').delete().eq('id', id).is('applied_at', null); if (error) { if (api().fail) api().fail(error); return; } }
      GMx().events = (GMx().events || []).filter((x) => !ids.includes(x.id));
      add('party', `Took back: ${e.t.replace(/^Sent /, '')}`, { f: e.f });
      if (api().render) api().render();
    },
  };
  document.addEventListener('toggle', (e) => { const d = e.target; if (d && d.classList && d.classList.contains('slog-past')) S.open[d.dataset.n] = d.open; }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.id === 'log-note') { e.preventDefault(); act['log-add'](); } });

  root.GMLog = { add, recent, view, act, merge, recap, recapLines, text, KINDS, state: S, newSession, startOver };
})(window);
