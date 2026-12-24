/* Crawler HUD — GM console: random encounters (hud-v42; rolled on the Map since hud-v44, and only there since hud-v52).
 * The Map picks the Floor and place, the party size and how hard it should be, then rolls:
 *   Mobs   — a Mob from that place in the books, as many as GM Toolkit Table 3 gives for the party.
 *   Boss   — one of that place's Bosses; its loot box tier follows the Boss tier.
 *   Crawler — a GM crawler from the books.
 *   NPC    — someone who lives there, from the books.
 * Each encounter shows the place's description (with its page), who they are (stat lines from the books),
 * their attitude toward the crawlers, what they want, and what they carry.
 * Where a book prints an attitude, motivation, or loot, the card uses it and cites the page. Where it
 * doesn't, short House tables fill in (gm/encounters-data.js), always labeled House.
 * The encounter can be rerolled in parts, added to the fight, started for the crawlers picked on the card,
 * turned into a loot box in the Loot tab, and saved. Works with no server, too.
 */
(function (root) {
  'use strict';
  const HUD = root.HUD; const R = root.Rules; const E = root.Equipment; const K = root.LootKit;
  const { esc } = HUD;
  const $ = (s, el = document) => el.querySelector(s);
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  };
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const plural = (n, w, ws) => `${n} ${n === 1 ? w : (ws || w + 's')}`;
  const GMx = () => root.GM || {};
  const api = () => GMx().api || {};
  const connected = () => !!(GMx().cloud && GMx().campaign);
  const DATA = () => root.ENC_DATA || { floors: {}, mobs: [], npcs: [], house: {} };

  // GM Toolkit Table 3 (number of Mobs by party size 2–7), used by the Map's rolls
  const TABLE3 = { Weak: [1, 2, 2, 3, 3, 4], Moderate: [2, 3, 4, 5, 6, 7], Strong: [3, 5, 6, 8, 9, 11], Overwhelming: [4, 6, 8, 10, 12, 14] };
  const KIND_NAME = { mob: 'Mobs', boss: 'Boss', crawler: 'GM crawler', npc: 'NPC' };

  const S = {
    opts: Object.assign({ floor: null, area: 'any', size: null, kind: 'any' }, LS.get('gm.encGen', {})),
    cur: LS.get('gm.encCur', null),
    lib: LS.get('gm.encLib', []),
    rng: Math.random,
  };
  const saveOpts = () => LS.set('gm.encGen', S.opts);
  const saveCur = () => LS.set('gm.encCur', S.cur);
  const render = () => { if (api().render) api().render(); };
  const rint = (n, rng) => Math.floor((rng || S.rng)() * n);
  const pick = (list, rng) => (list && list.length ? list[rint(list.length, rng)] : null);
  const d = (sides, rng) => 1 + rint(sides, rng);

  // ---------- the books' data ----------
  const floorsAvail = () => Object.keys(DATA().floors || {}).map(Number).filter((f) => DATA().floors[f]).sort((a, b) => a - b);
  const floorDef = (f) => (DATA().floors || {})[f] || null;
  const areas = (f) => ((floorDef(f) || {}).areas || []);
  const areaDef = (f, id) => areas(f).find((a) => a.id === id) || null;
  const allMobs = () => (root.MOBS_CORE || []).concat(DATA().mobs || []);
  const mobById = (id) => allMobs().find((m) => m.id === id) || null;
  const npcById = (id) => (DATA().npcs || []).find((n) => n.id === id) || null;
  const isBoss = (m) => /boss/i.test(m.kind || '');
  const kindOfEntry = (m) => (isBoss(m) ? 'boss' : /crawler/i.test(m.kind || '') ? 'crawler' : 'mob');
  // Creatures in a place: the books list each Mob under its Neighborhood or Quest (m.source)
  // Only this Floor's places count: a House theme (gm/themes.js) swaps the places, and their creatures with them
  function pool(f, areaId, kind) {
    const a = areaId && areaId !== 'any' ? areaDef(f, areaId) : null;
    const ids = new Set(areas(f).map((x) => x.id)); const srcs = new Set(areas(f).map((x) => x.src));
    const named = (DATA().npcs || []).filter((n) => n.floor === f && (a ? !n.area || n.area === a.id : !n.area || ids.has(n.area)));
    if (kind === 'npc') return named.filter((n) => !n.crawler);
    const statted = allMobs().filter((m) => m.floor === f && kindOfEntry(m) === kind && (a ? m.source === a.src : srcs.has(m.source)));
    return kind === 'crawler' ? statted.concat(named.filter((n) => n.crawler)) : statted;
  }
  // House NPCs (gm/quests-data.js) mean an NPC can be met anywhere, even where the books name none
  const houseNPCs = () => !!(((root.QUEST_DATA || {}).house || {}).npc);
  const kindsHere = (f, areaId) => ['mob', 'boss', 'crawler', 'npc'].filter((k) => pool(f, areaId, k).length || (k === 'npc' && houseNPCs()));
  function houseNPC(f, rng) {
    const N = ((root.QUEST_DATA || {}).house || {}).npc; if (!N) return null;
    const people = pick(N.peoples[f] || N.peoples[1], rng); const role = pick(N.roles, rng);
    return { ref: null, src: 'npc', house: true, count: 1, name: `${pick(N.first, rng)} ${pick(N.last, rng)}`,
      role: `${people[0].toUpperCase() + people.slice(1)} ${role}`, text: `${pick(N.quirks, rng)} Secret (GM only): ${pick(N.secrets, rng)}` };
  }
  const plusF = (s, F) => { const m = /^(\d+)((?:\+F)*)$/.exec(String(s || '').replace(/\s+/g, '')); return m ? Number(m[1]) + F * (m[2].match(/\+F/g) || []).length : null; };
  const showF = (s, F) => { const v = plusF(s, F); return v == null ? String(s || '') : String(v); };
  const partySize = () => {
    if (S.opts.size) return Math.max(1, Math.floor(num(S.opts.size, 4)));
    const n = connected() && api().party ? api().party().length : 0;
    return n || 4;
  };
  const curFloor = () => {
    const list = floorsAvail(); const want = num(S.opts.floor || (api().floor ? api().floor() : 1), 1);
    return list.includes(want) ? want : list.length ? list.reduce((b, f) => (Math.abs(f - want) < Math.abs(b - want) ? f : b), list[0]) : want;
  };
  // Table 3 count for this party; the book lists parties of 2 to 7, so the nearest size is used outside that
  const table3 = (str, size) => { const row = TABLE3[str] || TABLE3.Moderate; return row[Math.min(7, Math.max(2, size)) - 2]; };

  // ---------- rolling the parts ----------
  // Who: one entry from the place's list. Mobs come in the Table 3 count.
  function rollWho(e, rng) {
    const list = pool(e.floor, e.area, e.kind);
    // NPCs: the books' named NPCs first; a House NPC where the books name none, or when the GM asks for a new face
    if (e.kind === 'npc' && (e.house || !list.length)) { const h = houseNPC(e.floor, rng); e.house = !!h; return h ? [h] : []; }
    const m = pick(list, rng); if (!m) return [];
    if (!m.attacks) return [{ ref: m.id, src: 'npc', name: m.name, count: 1 }];
    const count = e.kind === 'mob' ? num(m.group) || table3(e.strength, e.size) * num(m.each, 1) : num(m.group, 1); // some come in a set number (gm/krampus-f1.js)
    return [{ ref: m.id, src: 'mob', name: m.name, count, kind: m.kind, level: m.level, page: m.page, book: m.book || 'Core', bref: m.ref || '' }];
  }
  const houseRow = (tab, rng) => { if (!tab || !tab.rows || !tab.rows.length) return null; const n = d(tab.rows.length, rng); return { n, die: tab.rows.length, row: tab.rows[n - 1] }; };
  // Attitude: the book's own, if it prints one for this creature or place; otherwise the House table for the kind
  function rollAtt(e, rng) {
    const w = e.who[0]; const ent = w && (w.src === 'npc' ? npcById(w.ref) : mobById(w.ref));
    const book = (ent && ent.att) || ((DATA().bookAtt || {})[e.kind]);
    const h = houseRow(((DATA().house || {}).att || {})[e.kind], rng);
    const how = h ? { text: h.row.text, roll: `d${h.die} ${h.n}`, k: h.row.k } : null;
    // Mobs and Bosses: the book says hostile; the House line says how they come at the party
    if (book && !(ent && ent.att)) return { k: book.k, text: book.text, src: 'book', ref: book.ref, how };
    if (book) return { k: book.k, text: book.text, src: book.house ? 'house' : 'book', ref: book.ref };
    if (!how) return null;
    return { k: how.k, text: how.text, src: 'house', roll: how.roll };
  }
  // Motivation: the book's own if printed; otherwise House, from this Floor's (or place's) list, else the kind's list
  function rollWhy(e, rng) {
    const w = e.who[0]; const ent = w && (w.src === 'npc' ? npcById(w.ref) : mobById(w.ref)); const a = areaDef(e.floor, e.area);
    if (ent && ent.wants) return { text: ent.wants.text, src: ent.wants.house ? 'house' : 'book', ref: ent.wants.ref };
    const H = (DATA().house || {}).why || {};
    const tabs = [a && a.why && a.why[e.kind], a && a.why && a.why.any, (H.floor || {})[e.floor] && H.floor[e.floor][e.kind], (H.floor || {})[e.floor] && H.floor[e.floor].any, (H.kind || {})[e.kind]].filter((t) => t && t.rows && t.rows.length);
    const tab = tabs[0]; const h = houseRow(tab, rng); if (!h) return null;
    return { text: typeof h.row === 'string' ? h.row : h.row.text, src: 'house', roll: `d${h.die} ${h.n}`, from: tab.label || '' };
  }
  // Loot: what the books say this kind carries; a Boss's box tier follows its Boss tier
  function bossTier(kind) { const t = String(kind || '').split(' ')[0]; return (E.BOSS_TIERS || []).find((b) => b.boss.toLowerCase() === t.toLowerCase()) || null; }
  const rollDice = (s, rng) => { const g = R.parseDice(s); return g ? R.roll(g.n, g.d, (n) => d(n, rng)).total : 0; };
  function rollLoot(e, rng) {
    const w = e.who[0]; if (!w) return null;
    const L = DATA().loot || {};
    const isQuest = /quest/i.test(w.kind || '');
    const rule = e.kind === 'boss' ? (isQuest ? L.quest : L.boss) : e.kind === 'npc' ? L.npc : L[e.kind === 'crawler' ? 'crawler' : 'mob'];
    if (!rule) return null;
    const out = { text: rule.text, src: rule.ref ? 'book' : 'none', ref: rule.ref };
    if (e.kind === 'mob' || e.kind === 'crawler') {
      // Core p.215: roll once for Misc. Junk and gold, then multiply by the number of bodies
      const bodies = Math.max(1, num(w.count, 1)); const gd = (rule.gold || {})[e.floor];
      out.bodies = bodies; out.misc = rollDice(rule.misc, rng) * bodies; out.gold = gd ? rollDice(gd, rng) * bodies : 0;
      out.goldDice = gd || ''; out.miscDice = rule.misc;
    } else if (e.kind === 'boss') {
      const bt = bossTier(w.kind);
      if (isQuest) out.box = { tier: 'Bronze', type: 'Quest', custom: '', name: '', gold: 0, items: [], setTier: true };
      else if (bt) {
        const b = E.rollBox(bt.tier, 'Boss', rng); out.bossTier = bt.boss;
        out.box = { tier: b.tier, type: b.type, custom: '', name: '', gold: b.gold, items: b.items.map((x) => { const sp = K.fromBook(x.eq, { floor: e.floor }); sp.qty = x.qty; return sp; }) };
        // The map comes off the Boss itself (Atlas p.22); it rides in the box so it reaches the crawler
        if (bt.map && E.byId(bt.map) && !out.box.items.some((s) => s.eq === bt.map)) { out.box.items.push(K.fromBook(bt.map, { floor: e.floor })); out.map = E.byId(bt.map).n; }
      }
    }
    return out;
  }
  function gen(o, rng) {
    rng = rng || S.rng;
    const f = num(o.floor, curFloor());
    const place = o.area && o.area !== 'any' ? o.area : null;
    const kinds = o.kind && o.kind !== 'any' ? [o.kind] : kindsHere(f, place);
    // "Any": Mobs most of the time, the way the books fill a Floor; the rest split evenly
    let kind = kinds[0];
    if (kinds.length > 1) { const wts = kinds.map((k) => (k === 'mob' ? 3 : 1)); let r = rng() * wts.reduce((a, b) => a + b, 0); kind = kinds.find((k, i) => (r -= wts[i]) < 0) || kinds[0]; }
    const e = { id: R.uid(), at: Date.now(), floor: f, area: place, kind: kind || 'mob', size: num(o.size, 4), strength: o.strength || 'Moderate', who: [], house: !!o.house };
    if (o.zone) e.zone = o.zone;
    // "Any place": the creature decides the place, so the card shows where it lives
    e.who = rollWho(Object.assign({}, e, { area: place || 'any' }), rng);
    if (!place && e.who[0]) { const ent = e.who[0].src === 'npc' ? npcById(e.who[0].ref) : mobById(e.who[0].ref); const a = ent && areas(f).find((x) => x.src === ent.source || x.id === ent.area); if (a) e.area = a.id; }
    e.att = rollAtt(e, rng); e.why = rollWhy(e, rng); e.loot = rollLoot(e, rng);
    return e;
  }
  function reroll(e, part, rng) {
    rng = rng || S.rng;
    if (part === 'house' || part === 'book') { e.house = part === 'house'; part = 'who'; }
    if (part === 'who') { e.who = rollWho(e, rng); e.att = rollAtt(e, rng); e.why = rollWhy(e, rng); e.loot = rollLoot(e, rng); }
    if (part === 'att') e.att = rollAtt(e, rng);
    if (part === 'why') e.why = rollWhy(e, rng);
    if (part === 'loot') e.loot = rollLoot(e, rng);
    return e;
  }

  // ---------- views ----------
  const ATT_CLASS = { hostile: 'bad', unfriendly: 'bad', suspicious: 'warn', wary: 'warn', neutral: 'mid', indifferent: 'mid', friendly: 'good', helpful: 'good' };
  const attLabel = (k) => ((DATA().attitudes || []).find((a) => a.k === k) || {}).label || (k ? k[0].toUpperCase() + k.slice(1) : '');
  const themeOf = (ref) => String(ref || '').replace(/^House:?\s*/, '');
  const re = (k, what) => `<button class="btn small re" data-g="enc-re" data-k="${k}" aria-label="Reroll ${what}" title="Reroll ${what}">↻</button>`;
  const srcTag = (x) => (!x ? '' : x.src === 'house' ? `<span class="enc-src house" title="The books don't print this; a House table filled it in">House${x.roll ? ' • ' + esc(x.roll) : themeOf(x.ref) ? ' • ' + esc(themeOf(x.ref)) : ''}</span>` : x.src === 'book' ? `<span class="enc-src book">${esc(x.ref || 'Book')}</span>` : '');
  const refTag = (ref) => (ref ? `<span class="enc-src ${/^House/.test(ref) ? 'house' : 'book'}">${esc(ref)}</span>` : '');
  function whoHTML(e) {
    const F = e.floor;
    if (!e.who.length) return '<p class="muted small" style="margin:0">Nothing in the books for this choice. Try another place or kind.</p>';
    return e.who.map((w) => {
      if (w.src === 'npc') {
        const n = npcById(w.ref) || w;
        return `<div class="enc-who"><div class="enc-wn"><b>${esc(n.name)}</b>${n.role ? ` <span class="muted small">${esc(n.role)}</span>` : ''}</div>
          ${n.text ? `<p class="small" style="margin:4px 0 0">${esc(n.text)} ${w.house ? '<span class="enc-src house" title="The books name no one here; a House table made this NPC">House NPC</span>' : refTag(n.ref || '')}</p>` : ''}
          ${n.crawler ? '<div class="muted small">No stat block in the book. Use a rival crawler’s numbers or your own if it comes to a fight.</div>' : ''}</div>`;
      }
      const m = mobById(w.ref);
      if (!m) return `<div class="enc-who"><b>${esc(w.name)}</b>${w.count > 1 ? ` ×${w.count}` : ''}<div class="muted small">No longer in the library.</div></div>`;
      return `<div class="enc-who">${root.GMPic ? root.GMPic.thumb(m.name, 'side') : ''}<div class="enc-wn"><b>${esc(m.name)}</b>${w.count > 1 ? ` <span class="enc-x">×${w.count}</span>` : ''} <span class="muted small">${esc(m.kind)} • Level ${esc(m.level)} • ${esc(m.size)} ${esc(m.type)}</span></div>
        <div class="muted small">Surprise ${esc(showF(m.surprise, F))} • Evade ${esc(showF(m.evade, F))} • DR ${esc(m.dr)} • Move ${esc(m.move)} • ${m.ref ? `<span class="enc-src house" title="${esc(m.built || '')}">${esc(m.ref)}</span>` : `${esc(m.book || 'Core')} p.${esc(m.page)}`}</div>
        ${m.stats ? `<div class="muted small enc-stats">STR ${m.stats.str} • INT ${m.stats.int} • CON ${m.stats.con} • DEX ${m.stats.dex} • CHA ${m.stats.cha}${m.built ? ` <span class="hint">(${esc(m.built)}, for Floor ${esc(m.floor)})</span>` : ''}</div>` : ''}
        ${Array.isArray(m.hb) && m.hb.length && GMx().hbBar ? `<div class="enc-hb"><span class="small"><b>Health Bar</b> ${m.hb.length} ${m.hb.length === 1 ? 'box' : 'boxes'} × ${m.hb[0]} = ${GMx().hbTotal(m.hb)}${w.count > 1 ? ' each' : ''}</span>${GMx().hbBar(m.hb, GMx().hbTotal(m.hb), 'sm')}</div>` : ''}
        <ul class="enc-atk">${(m.attacks || []).map((a) => `<li><b>${esc(a.name)}</b> ${plusF(a.toHit, F) != null ? plusF(a.toHit, F) + ' to hit' : esc(a.toHit)}${a.dice ? ' • ' + esc(a.dice) : ''}${a.type ? ' ' + esc(a.type) : ''}${a.range ? ' • ' + esc(a.range) : ''}${a.fx ? `<div class="enc-fx">${esc(a.fx)}</div>` : ''}</li>`).join('')}</ul>
        ${m.note ? `<p class="small enc-note" style="margin:4px 0 0"><b>Notes:</b> ${esc(m.note)}</p>` : ''}</div>`;
    }).join('');
  }
  function lootHTML(e) {
    const l = e.loot; if (!l) return '<p class="muted small" style="margin:0">Nothing listed.</p>';
    const b = l.box;
    const body = l.bodies ? `<div class="enc-box"><b>${plural(num(l.misc), 'Misc. Junk', 'Misc. Junk')}</b>${num(l.gold) ? ` • <b>${num(l.gold).toLocaleString('en-US')} gold</b>` : ' • no gold'}
        <div class="muted small">${l.bodies > 1 ? `${l.bodies} bodies: ` : ''}${esc(l.miscDice)} Misc. Junk${l.goldDice ? ` and ${esc(l.goldDice)} gold` : ''}${l.bodies > 1 ? ` (rolled once, ×${l.bodies})` : ''}${l.goldDice ? '' : '. First Floor Mobs drop no gold'}.</div></div>` : '';
    return `${l.text ? `<p class="small" style="margin:0">${esc(l.text)} ${srcTag(l)}</p>` : ''}${body}
      ${b ? `<div class="enc-box"><span class="tier ${esc(String(b.tier).toLowerCase())}">${esc(b.tier)}</span> <b>${esc(K.boxName(b))}</b>${l.bossTier ? ` <span class="muted small">(${esc(l.bossTier)} Boss)</span>` : ''}${b.setTier ? ' <span class="muted small">(choose the tier)</span>' : ''}
        <div class="muted small">${num(b.gold) ? num(b.gold).toLocaleString('en-US') + ' gold • ' : ''}${b.items.length ? b.items.map((s) => esc(K.label(s)) + (num(s.qty, 1) > 1 ? ' ×' + s.qty : '')).join(' • ') : 'Empty: build it in the Loot tab'}</div></div>` : ''}`;
  }
  function card(e, opts) {
    opts = opts || {};
    const fd = floorDef(e.floor) || {}; const a = areaDef(e.floor, e.area);
    const bookNPCs = e.kind === 'npc' && pool(e.floor, e.area || 'any', 'npc').length;
    const n = api().selIds ? api().selIds().length : 0;
    const att = e.att;
    // compact (the map's cards): the location card above already describes the place, so skip it here
    const w0 = e.who && e.who[0];
    return `<article class="enc-card ${opts.compact ? 'compact' : ''}" id="${esc(opts.id || 'enc-card')}">
      ${opts.compact ? `<div class="enc-head"><div class="tag-row"><span class="enc-kind">${esc(KIND_NAME[e.kind] || e.kind)}</span>${e.kind === 'mob' ? `<span class="enc-kind dim">${esc(e.strength)} • party of ${e.size}</span>` : ''}${e.zone ? `<span class="enc-kind dim">in ${esc(e.zone)}</span>` : ''}${e.via ? `<span class="enc-kind dim">${esc(e.via)}</span>` : ''}</div>
        <div class="enc-place">${esc(w0 ? w0.name + (w0.count > 1 ? ' ×' + w0.count : '') : KIND_NAME[e.kind] || 'Encounter')}</div></div>` : `<div class="enc-head"><div class="tag-row">${HUD.floorTag(e.floor)}<span class="enc-kind">${esc(KIND_NAME[e.kind] || e.kind)}</span>${e.kind === 'mob' ? `<span class="enc-kind dim">${esc(e.strength)} • party of ${e.size}</span>` : ''}</div>
        <div class="enc-place">${esc(a ? `${a.kind ? a.kind + ': ' : ''}${a.name}` : fd.name || HUD.floorName(e.floor))}</div>${e.zone ? `<div class="muted small">in ${esc(e.zone)}</div>` : ''}</div>
      ${a && a.text ? `<p class="enc-ctx">${esc(a.text)} ${refTag(a.ref || '')}</p>` : fd.text ? `<p class="enc-ctx">${esc(fd.text)} ${refTag(fd.ref || '')}</p>` : ''}`}
      ${opts.top || ''}
      <div class="enc-sec"><div class="enc-sh"><h3>Who</h3><div class="btn-row">${e.kind === 'npc' && houseNPCs() ? (e.house && bookNPCs ? '<button class="btn small" data-g="enc-re" data-k="book">From the books</button>' : !e.house ? '<button class="btn small" data-g="enc-re" data-k="house">New face (House)</button>' : '') : ''}${re('who', 'who they are')}</div></div>${whoHTML(e)}</div>
      <div class="enc-sec"><div class="enc-sh"><h3>Attitude toward the crawlers</h3>${re('att', 'the attitude')}</div>
        ${att ? `<div><span class="enc-att ${ATT_CLASS[att.k] || 'mid'}">${esc(attLabel(att.k))}</span> ${srcTag(att)}</div>${att.text ? `<p class="small" style="margin:6px 0 0">${esc(att.text)}</p>` : ''}
          ${att.how ? `<p class="small" style="margin:6px 0 0">${esc(att.how.text)} <span class="enc-src house" title="The books don't print this; a House table filled it in">House • ${esc(att.how.roll)}</span></p>` : ''}` : '<p class="muted small" style="margin:0">Not set.</p>'}
        ${!opts.compact && (DATA().attNote || {})[e.kind] ? `<p class="hint" style="margin:6px 0 0">${esc(DATA().attNote[e.kind])}</p>` : ''}</div>
      <div class="enc-sec"><div class="enc-sh"><h3>What they want</h3>${re('why', 'what they want')}</div>
        ${e.why ? `<p class="small" style="margin:0">${esc(e.why.text)} ${srcTag(e.why)}</p>` : '<p class="muted small" style="margin:0">Not set.</p>'}</div>
      <div class="enc-sec"><div class="enc-sh"><h3>Loot</h3>${re('loot', 'the loot')}</div>${lootHTML(e)}</div>
      ${(connected() && (fightRows(e).length || (e.loot && e.loot.bodies))) && api().whoBar ? api().whoBar('Who') : ''}
      <div class="enc-go">
        ${fightRows(e).length ? `<button class="btn" data-g="enc-fight">Add to the fight</button>` : ''}
        ${connected() && fightRows(e).length ? `<button class="btn attack" data-g="enc-start" ${n ? '' : 'disabled'}>Add and start combat</button>` : ''}
        ${e.loot && e.loot.box ? `<button class="btn" data-g="enc-loot">${e.loot.box.setTier ? 'Build the Quest Box' : 'Boss Box in the Loot tab'}</button>` : ''}
        ${connected() && e.loot && e.loot.bodies && (num(e.loot.misc) || num(e.loot.gold)) ? `<button class="btn" data-g="enc-give" ${n ? '' : 'disabled'}>Give the loot</button>` : ''}
        <button class="btn" data-g="enc-save">${S.lib.some((x) => x.id === e.id) ? 'Saved' : 'Save for later'}</button></div>
    </article>`;
  }
  // ---------- actions ----------
  function saveLib() {
    S.lib = S.lib.slice(0, 40); LS.set('gm.encLib', S.lib);
    if (connected() && api().saveCampaign) api().saveCampaign({ settings: Object.assign({}, api().settings(), { encLib: S.lib }) }).catch(() => {});
  }
  function fightRows(e) {
    const rows = [];
    e.who.forEach((w) => {
      const m = w.src === 'mob' && mobById(w.ref); if (!m) return;
      (m.attacks || []).forEach((a) => {
        const toHit = plusF(a.toHit, e.floor); if (toHit == null) return;
        rows.push({ id: R.uid(), name: `${m.name}${w.count > 1 ? ' ×' + w.count : ''}: ${a.name}`, toHit, dice: /^no damage$/i.test(a.dice || '') ? '' : (a.dice || ''), type: a.type || '', range: a.range || '', lib: { floor: e.floor, page: m.page, enc: e.id, id: m.id } });
      });
    });
    return rows;
  }
  function addFight(e) {
    const G = GMx(); const rows = fightRows(e);
    if (!rows.length) { HUD.toast('This encounter has no attacks to add.', { title: 'Nothing to add' }); return 0; }
    G.mobs = (G.mobs || []).filter((m) => !(m.lib && m.lib.enc === e.id)).concat(rows);
    LS.set('gm.mobs', G.mobs);
    // One Health Bar per Mob (Core p.267): four Gnawtria are four bars
    G.foes = (G.foes || []).filter((f) => f.enc !== e.id);
    const foes = [];
    e.who.forEach((w) => {
      const m = w.src === 'mob' && mobById(w.ref); if (!m || !Array.isArray(m.hb)) return;
      const n = Math.max(1, num(w.count, 1));
      for (let i = 1; i <= n; i++) foes.push({ enc: e.id, ref: m.id, name: n > 1 ? `${m.name} ${i}` : m.name, hb: m.hb, dr: num(m.dr), page: m.page, book: m.book || 'Core' });
    });
    if (api().addFoes) api().addFoes(foes);
    return rows.length;
  }
  const whoName = (e) => { const w = e && e.who && e.who[0]; return w ? `${w.name}${w.count > 1 ? ' ×' + w.count : ''}` : 'An encounter'; };
  const log = (k, t, m) => { if (root.GMLog) root.GMLog.add(k, t, m); };
  const act = {
    // Party size without a server (the Map's roll row)
    'enc-size': (el) => { S.opts.size = Math.max(1, Math.min(12, partySize() + num(el.dataset.d))); saveOpts(); render(); },
    'enc-size-auto': () => { S.opts.size = null; saveOpts(); render(); },
    'enc-re': (el) => {
      if (!S.cur) return; reroll(S.cur, el.dataset.k); const i = S.lib.findIndex((x) => x.id === S.cur.id); if (i >= 0) { S.lib[i] = copy(S.cur); saveLib(); } saveCur();
      log('roll', `Rerolled ${{ who: 'who', house: 'who', book: 'who', att: 'the attitude', why: 'what they want', loot: 'the loot' }[el.dataset.k] || el.dataset.k}: ${whoName(S.cur)}`, { f: S.cur.floor });
      render();
    },
    'enc-fight': () => {
      if (!S.cur) return; const n = addFight(S.cur); if (!n) return;
      const k = (GMx().foes || []).filter((f) => f.enc === S.cur.id).length; const map = !!$('#map-loc');
      log('fight', `${whoName(S.cur)} joined the fight`, { f: S.cur.floor });
      HUD.toast(`${k ? plural(k, 'Health Bar') + ' and ' : ''}${plural(n, 'attack')} added to the Fight tab${map && k ? '. The Health Bars are on this card too' : ''}.`, { title: 'Added to the fight' });
      render();
    },
    'enc-start': async () => {
      if (!S.cur) return; const ids = api().selIds ? api().selIds() : [];
      if (!ids.length) { HUD.toast('Pick the crawlers in this fight first: tap their names.', { title: 'No one picked' }); return; }
      const n = addFight(S.cur); if (!n) return;
      log('fight', `${whoName(S.cur)} joined the fight`, { f: S.cur.floor });
      if (await api().send(ids, 'combat', { on: true }, 'Combat started')) { GMx().tab = 'fight'; render(); root.scrollTo(0, 0); }
    },
    'enc-loot': () => {
      if (!S.cur || !S.cur.loot || !S.cur.loot.box || !root.GMLoot) return;
      const w = S.cur.who[0]; const b = copy(S.cur.loot.box);
      b.name = `${w ? w.name : 'Encounter'} loot`.slice(0, 60);
      root.GMLoot.load(b);
      GMx().tab = 'loot'; render(); root.scrollTo(0, 0);
      HUD.toast('The box is in the builder. Change anything, then send it or give a box code.', { title: 'Loot box ready' });
    },
    'enc-give': async () => {
      const l = S.cur && S.cur.loot; if (!l || !l.bodies) return; const ids = api().selIds ? api().selIds() : [];
      if (!ids.length) { HUD.toast('Pick the crawlers who loot the bodies: tap their names.', { title: 'No one picked' }); return; }
      if (num(l.gold)) await api().send(ids, 'gold', { n: num(l.gold) }, `+${num(l.gold)} gold`);
      if (num(l.misc)) { const sp = K.fromBook('p-junk', { floor: S.cur.floor }); sp.qty = num(l.misc); await api().send(ids, 'item', sp, `${num(l.misc)} × Misc. Junk`); }
    },
    'enc-save': () => { if (!S.cur) return; S.lib = [copy(S.cur)].concat(S.lib.filter((x) => x.id !== S.cur.id)); saveLib(); render(); HUD.toast('Saved. It’s on the Fight tab, under Saved encounters.', { title: 'Encounter saved' }); },
    'enc-del': (el) => { S.lib = S.lib.filter((x) => x.id !== el.dataset.id); saveLib(); render(); },
  };
  const input = {};
  // The campaign keeps a copy of saved encounters (settings.encLib), so the GM sees them on another device
  function merge(remote) {
    if (!Array.isArray(remote)) { if (S.lib.length && connected()) saveLib(); return; }
    const by = {}; S.lib.concat(remote).forEach((e) => { if (e && e.id && !by[e.id]) by[e.id] = e; });
    S.lib = Object.values(by).sort((a, b) => num(b.at) - num(a.at)).slice(0, 40).filter((e) => !(root.KRAMPUS_F1 && root.KRAMPUS_F1.old(e))); LS.set('gm.encLib', S.lib);
  }

  root.GMEnc = { mob: mobById, showF, act, input, merge, gen, reroll, pool, fightRows, table3, card, houseNPC, kindsHere, addFight, partySize, state: S, TABLE3 };
})(window);
