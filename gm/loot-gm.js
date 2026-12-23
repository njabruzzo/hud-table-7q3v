/* Crawler HUD — GM console: the Loot tab.
 * Build a loot box (from the book's tiers and types, or from scratch), keep a library of boxes,
 * then send one to crawlers or hand it out as a box code. Every item is a loot kit spec (lootkit.js):
 * the player's app applies it by the same rules as adding it by hand, so it works when they use it.
 *   Book items carry the GM's choices (which Stat a ring boosts, which Spell a scroll holds, ...).
 *   Enchanted gear follows Atlas Tables 2–6 and the X values on p.27.
 *   Custom items are gear, weapons, or consumables with effects the sheet tracks; a story item is flagged.
 */
(function (root) {
  'use strict';
  const HUD = root.HUD; const E = root.Equipment; const D = root.DCC; const K = root.LootKit; const R = root.Rules;
  const { esc } = HUD; const M = HUD.modal;
  const $ = (s, el = document) => el.querySelector(s);
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const int = (v, d = 0, lo = -999, hi = 99999) => Math.max(lo, Math.min(hi, Math.floor(num(v, d))));
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  };
  const G = () => root.GM || {};
  const api = () => G().api || {};
  const fmt = (n) => Number(n || 0).toLocaleString('en-US');
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const opt = (v, t, sel) => `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(t == null ? v : t)}</option>`;
  const tc = (k) => String(k || '').toLowerCase();
  const STATS = D.STATS;
  const statName = (k) => (STATS.find((s) => s.k === k) || {}).name || k;
  const humanSkills = () => D.SKILLS.filter((x) => !x.animalOnly && !x.core).map((x) => x.n).sort();
  const floorNow = () => { try { return api().floor ? api().floor() : 1; } catch (e) { return 1; } };
  const connected = () => !!(G().cloud && G().campaign);

  const S = {
    draft: LS.get('gm.lootDraft', null),
    lib: LS.get('gm.lootLib', []),
    start: LS.get('gm.lootStart', { tier: 'Bronze', type: 'Adventurer', custom: '' }),
    pick: { q: '', cat: 'tier' },
    ench: null, mk: null, nest: null,
    ctx: 'box', single: null,
  };
  const saveDraft = () => LS.set('gm.lootDraft', S.draft);
  let libTimer = null;
  function saveLib() {
    S.lib = S.lib.filter((b) => b.kind === 'saved').slice(0, 60).concat(S.lib.filter((b) => b.kind === 'sent').slice(0, 15));
    LS.set('gm.lootLib', S.lib);
    // Keep the library with the campaign too, so the GM sees it on another device
    if (connected() && api().saveCampaign) {
      clearTimeout(libTimer);
      libTimer = setTimeout(() => { api().saveCampaign({ settings: Object.assign({}, api().settings(), { lootLib: S.lib }) }).catch(() => {}); }, 600);
    }
  }
  const render = () => { if (api().render) api().render(); };
  // Redraw a modal without losing the GM's place in it
  const keepScroll = (fn) => { const d = $('#modal'); const y = d ? d.scrollTop : 0; fn(); if (d) d.scrollTop = y; };

  /* ---------- the box in the builder ---------- */
  const tierDef = (k) => E.tier(k) || E.TIERS[0];
  const typeDef = (k) => E.boxType(k) || {};
  const goldText = (t) => (t.gold ? `${t.gold.dice}${t.gold.mult > 1 ? ' × ' + fmt(t.gold.mult) : ''}` : '');
  function rollGold(t) { if (!t.gold) return 0; const d = R.parseDice(t.gold.dice); return R.roll(d.n, d.d).total * t.gold.mult; }
  function newDraft(roll) {
    const st = S.start; const t = tierDef(st.tier);
    const d = { tier: t.k, type: st.type, custom: st.custom || '', name: '', gold: 0, items: [] };
    if (roll) {
      const b = E.rollBox(t.k, st.type);
      d.gold = b.gold;
      d.items = b.items.map((x) => { const sp = K.fromBook(x.eq, { floor: floorNow() }); sp.qty = x.qty; return sp; });
      // The Weapon Box is the weapon the crawler should have brought (C&C p.13): start with one to set up
      if (typeDef(st.type).weaponBox) d.items.push(K.fromBook('w-club'));
    }
    return d;
  }
  /* ---------- ready-made boxes for a Floor theme (hud-v55; user, Dec 20: "Create copper silver and gold loot boxes
   * based on the rpg and fitting for the krampus level 1 adventure") ----------
   * The books have no Copper tier: Bronze is the lowest (Atlas p.20). These are Boss Boxes, so the tier follows the Boss
   * (Atlas pp.21–22, Core p.22): Neighborhood Boss → Bronze with the Neighborhood Map, Borough Boss → Silver with the
   * Borough Field Guide, City Boss → Gold with the Boss's map. Gold is rolled with the tier's dice when the box is loaded
   * (Bronze 1d10, Silver 1d10 × 100, Gold 1d6 × 1,000; Atlas p.20). Every other item is on its tier's list (Atlas pp.23–24),
   * with one of the tier's magic items on Silver and Gold, since a Boss Box beats other boxes of its tier (Atlas p.21).
   * House: which items fit the theme, the notes, and one keepsake from the theme's own items with no rules effect.
   * Rings leave the Stat to the player. Each item: [book id, { o, notes }] or a keepsake { n, notes }. */
  const KEEP = 'A keepsake from Krampusnacht (House). No rules effect.';
  const READY = [
    { id: 'kr-bronze', theme: 'Krampus!', floor: 1, tier: 'Bronze', type: 'Boss', boss: 'Neighborhood Boss',
      name: 'Krampus! Baker Bertha’s Boss Box', who: 'Baker Bertha, the Oven Matron (Gingerbread Village), or any of the Floor’s Neighborhood Bosses',
      items: [['l-map-nb', { notes: 'Gingerbread Village. Change it to the Neighborhood whose Boss died.' }], ['p-heal'],
        ['g-armor', { o: { slot: 'torso' }, notes: 'Bertha’s flour-caked apron.' }], ['p-bandage'],
        { n: 'A page torn from the Naughty List', notes: KEEP }] },
    { id: 'kr-silver', theme: 'Krampus!', floor: 1, tier: 'Silver', type: 'Boss', boss: 'Borough Boss',
      name: 'Krampus! Perchta’s Boss Box', who: 'Perchta the Belly-Slitter, who roams the Drifts',
      items: [['l-map-bfg', { notes: 'The Drifts and the Neighborhoods around them.' }], ['p-heal-good'], ['g-ring-silver', { o: { stat: null } }],
        ['p-biscuits'], ['mg-handwraps', { notes: 'Perchta’s own mittens.' }],
        { n: 'A sleigh bell that rings by itself', notes: KEEP }] },
    { id: 'kr-gold', theme: 'Krampus!', floor: 1, tier: 'Gold', type: 'Boss', boss: 'City Boss',
      name: 'Krampus! Krampus’s Boss Box', who: 'Krampus, in his lair at the top of the map',
      items: [['l-map-boss', { notes: 'Krampus’s map of Krampusnacht. Your GM says what it shows (Atlas p.22).' }], ['p-heal-gold'], ['p-skill2'],
        ['g-ring-gold', { o: { stat: null } }], ['mg-exit-cloak', { notes: 'Get out before the snow globe collapses.' }],
        { n: 'Krampus’s spare birch switch', notes: KEEP }] },
  ];
  function readyBox(r) {
    const items = r.items.map((x) => {
      if (!Array.isArray(x)) return { n: x.n, qty: 1, story: true, notes: x.notes };
      const sp = K.fromBook(x[0], { floor: r.floor }); if (!sp) return null;
      const extra = x[1] || {};
      if (extra.o) Object.keys(extra.o).forEach((k) => { if (extra.o[k] == null) delete sp.o[k]; else sp.o[k] = extra.o[k]; });
      if (sp.o && !Object.keys(sp.o).length) delete sp.o;
      if (extra.notes) sp.notes = extra.notes;
      return sp;
    }).filter(Boolean);
    return { tier: r.tier, type: r.type, custom: '', name: r.name, gold: rollGold(tierDef(r.tier)), items };
  }
  function readySec() {
    return `<section class="box lg-ready"><div class="bar">Ready-made: Krampus! (Floor 1)</div><div class="inner stack">
      <p class="small muted" style="margin:0">Boss Boxes for the Krampus! theme. The tier follows the Boss (Atlas pp.21–22); gold is rolled when you load one. Change anything before you give it out.</p>
      <div class="lib-list">${READY.map((r) => `<div class="lib-card ready-card ${tc(r.tier)}"><div class="lib-t"><b>${esc(r.name)}</b>
        <div class="small muted"><span class="tier ${tc(r.tier)}">${esc(r.tier)}</span> ${esc(r.boss)} • ${esc(r.who)}</div></div>
        <div class="btn-row"><button class="btn small primary" data-g="lg-ready" data-id="${esc(r.id)}">Load</button></div></div>`).join('')}</div>
    </div></section>`;
  }
  const kindOf = (s) => (s.bx ? 'Loot box' : s.eq ? 'Book item' : s.g ? (s.g.ench ? 'Enchanted gear' : s.g.wpn ? 'Custom weapon' : 'Custom gear') : s.u ? 'Consumable' : 'Story item');
  const editable = (s) => !!(s._src || s._mk);

  /* ---------- choices for a book item (inline in the builder, and in the single-item sender) ---------- */
  function choices(s, path) {
    const it = s.eq && E.byId(s.eq); if (!it) return '';
    const o = s.o || {}; const need = K.needs(it); const f = [];
    const sel = (k, list, cur, playerOk, label) => `<label class="field"><span class="lbl">${label}</span><select class="input" data-lc="${k}" data-p="${path}">${playerOk ? opt('', 'Player chooses', !cur) : ''}${list.map(([v, t]) => opt(v, t, v === cur)).join('')}</select></label>`;
    const spells = D.SPELLS.map((x) => [x.n, `${x.n}${x.atk ? ' (attack)' : ''}`]);
    if (need.includes('variant')) f.push(sel('variant', it.variants.map((v) => [v, v]), o.variant, true, 'Which one'));
    if (need.includes('spell')) f.push(sel('spell', spells, o.spell, true, 'Spell on the scroll'));
    if (need.includes('rank')) f.push(`<label class="field"><span class="lbl">Scroll Rank</span><input class="input num" type="number" min="1" max="${D.RANK_CAP}" data-lc="rank" data-p="${path}" value="${o.rank || 1}"></label>`);
    if (need.includes('stat')) f.push(sel('stat', STATS.map((x) => [x.k, x.name]), o.stat, true, it.statRing ? `Stat that gets +${it.statRing}` : `Stat that gets +${it.statPct}%`));
    if (need.includes('skill')) f.push(sel('skill', humanSkills().concat(D.SPELLS.map((x) => x.n)).map((n) => [n, n]), o.skill, true, `Skill maxed at Rank ${it.fx.maxSkill}`));
    if (need.includes('slot')) f.push(sel('slot', D.GEAR_SLOTS.filter((g) => it.anySlot || g.k !== 'acc').map((g) => [g.k, g.label]), o.slot, true, 'Gear Slot it fits'));
    if (need.includes('learn')) {
      const L = o.learn || {};
      f.push(sel('learn-spell', spells, L.spell, true, 'Spell it teaches'));
      f.push(`<label class="field"><span class="lbl">Rank</span><span class="inline"><input class="input num" type="number" min="1" max="${D.RANK_CAP}" data-lc="learn-rank" data-p="${path}" value="${L.rank || 1}">${it.id === 'm-spellbook' ? `<button class="btn small dice" data-g="lc-sb-roll" data-p="${path}">Roll 1d6−1</button>` : ''}</span></label>`);
    }
    if (need.includes('rewrite')) {
      const w = o.rewrite || {};
      f.push(sel('rw-stat', STATS.map((x) => [x.k, x.name]), w.stat, true, 'Stat it rewrites'));
      f.push(`<label class="field"><span class="lbl">New score</span><input class="input num" type="number" min="1" data-lc="rw-v" data-p="${path}" value="${w.v || ''}" placeholder="Set later"></label>`);
    }
    if (need.includes('upgrade')) {
      const u = o.upgrade || {};
      f.push(`<label class="field"><span class="lbl">+ To hit</span><input class="input num" type="number" data-lc="up-hit" data-p="${path}" value="${u.hit || 0}"></label>`);
      f.push(`<label class="field"><span class="lbl">+ Damage</span><input class="input num" type="number" data-lc="up-dmg" data-p="${path}" value="${u.dmg || 0}"></label>`);
      f.push(`<label class="field lc-wide"><span class="lbl">What else it does (optional)</span><input class="input" data-lc="up-note" data-p="${path}" maxlength="160" value="${esc(u.note || '')}"></label>`);
    }
    if (need.includes('label')) {
      f.push(`<label class="field"><span class="lbl">Call it (optional)</span><input class="input" data-lc="label" data-p="${path}" maxlength="80" value="${esc(o.label || '')}" placeholder="${esc(it.n)}"></label>`);
      f.push(`<label class="field lc-wide"><span class="lbl">Drawback (Weapon Box, C&amp;C p.13)</span><input class="input" data-lc="drawback" data-p="${path}" maxlength="160" value="${esc(o.drawback || '')}" placeholder="e.g. squeaks on every swing"></label>`);
    }
    if (need.includes('qty')) f.push(`<label class="field"><span class="lbl">How many</span><span class="inline"><input class="input num" type="number" min="1" max="999" data-lc="qty" data-p="${path}" value="${s.qty || 1}">${it.qtyDice ? `<button class="btn small dice" data-g="lc-qty-roll" data-p="${path}">Roll ${esc(it.qtyDice)}</button>` : ''}</span></label>`);
    const left = need.filter((k) => ['stat', 'spell', 'slot', 'variant', 'skill'].includes(k) && !o[k]);
    return (f.length ? `<div class="lc-fields">${f.join('')}</div>` : '') + (left.length ? `<p class="hint lc-left">Left to the player: they choose when they open the box, then the app adds it.</p>` : '');
  }
  const specAt = (path) => (path === 's' ? S.single : path && path.startsWith('d:') && S.draft ? S.draft.items[+path.slice(2)] : null);
  function setChoice(path, k, v, el) {
    const s = specAt(path); if (!s) return;
    const o = s.o || (s.o = {});
    const clear = (key) => { if (v === '' || v == null) delete o[key]; else o[key] = v; };
    if (['variant', 'spell', 'stat', 'skill', 'slot'].includes(k)) clear(k);
    else if (k === 'rank') o.rank = int(v, 1, 1, D.RANK_CAP);
    else if (k === 'learn-spell') { if (v) o.learn = Object.assign({ rank: 1 }, o.learn, { spell: v }); else delete o.learn; }
    else if (k === 'learn-rank') { if (o.learn) o.learn.rank = int(v, 1, 1, D.RANK_CAP); }
    else if (k === 'rw-stat') { if (v) o.rewrite = Object.assign({}, o.rewrite, { stat: v }); else delete o.rewrite; }
    else if (k === 'rw-v') { if (o.rewrite) { if (num(v) > 0) o.rewrite.v = int(v, 1, 1, 99); else delete o.rewrite.v; } }
    else if (k === 'up-hit' || k === 'up-dmg' || k === 'up-note') {
      const u = o.upgrade || (o.upgrade = { hit: 0, dmg: 0, note: '' });
      if (k === 'up-note') u.note = String(v).slice(0, 160); else u[k === 'up-hit' ? 'hit' : 'dmg'] = int(v, 0, -20, 50);
      if (!u.hit && !u.dmg && !u.note) delete o.upgrade;
    } else if (k === 'label') clear('label');
    else if (k === 'drawback') clear('drawback');
    else if (k === 'qty') s.qty = int(v, 1, 1, 999);
    if (!Object.keys(o).length) delete s.o;
    if (path === 's') { if (el && el.tagName === 'SELECT') openSingle(); }
    else { saveDraft(); if (!el || el.tagName === 'SELECT') render(); else refreshItem(+path.slice(2)); }
  }
  // After typing in a field, update that item's name and summary without redrawing the page
  function refreshItem(i) {
    const s = S.draft && S.draft.items[i]; const row = $(`.lg-item[data-i="${i}"]`); if (!s || !row) return;
    const t = row.querySelector('.li-name'); if (t) t.textContent = K.label(s);
    const d = row.querySelector('.li-does'); if (d) d.textContent = K.describe(s).lines.join(' ');
  }

  /* ---------- views ---------- */
  function itemRow(s, i) {
    const d = K.describe(s);
    return `<div class="lg-item ${d.auto ? '' : 'story'}" data-i="${i}">
      <div class="li-top"><div class="li-h"><b class="li-name">${esc(K.label(s))}</b>${(s.qty || 1) > 1 && !s.bx ? ` <span class="li-q">×${s.qty}</span>` : ''}<span class="li-kind">${kindOf(s)}</span></div>
        <div class="btn-row">${editable(s) ? `<button class="btn small" data-g="li-edit" data-i="${i}">Edit</button>` : ''}<button class="btn small" data-g="li-del" data-i="${i}" aria-label="Take out ${esc(K.label(s))}">Remove</button></div></div>
      <div class="li-does">${esc(d.lines.join(' '))}</div>
      ${d.auto ? '' : '<div class="li-flag">No automatic effect: the player reads your description and you rule on it.</div>'}
      ${s.eq ? choices(s, 'd:' + i) : ''}
      ${(s.u || s.story) ? `<div class="lc-fields"><label class="field"><span class="lbl">How many</span><input class="input num" type="number" min="1" max="999" data-lc="qty" data-p="d:${i}" value="${s.qty || 1}"></label></div>` : ''}
    </div>`;
  }
  function editor() {
    const d = S.draft; const t = tierDef(d.tier); const bt = typeDef(d.type);
    const party = api().party ? api().party() : []; const sel = G().sel || new Set();
    const ids = party.filter((c) => sel.has(c.id));
    const auto = d.items.filter((s) => K.describe(s).auto).length;
    return `<section class="box lg-ed" id="lg-ed"><div class="bar">Box builder</div><div class="inner stack">
      <div class="box-hero ${tc(t.k)} lg-hero"><span class="bh-tier">${esc(t.k)}</span><span class="bh-type">${esc(K.boxName(d))}</span><span class="bh-d">${esc(bt.d || t.blurb)}</span></div>
      <div class="lc-fields">
        <label class="field"><span class="lbl">Tier</span><select class="input" data-gi="ld-tier">${E.TIERS.map((x) => opt(x.k, x.k, x.k === d.tier)).join('')}</select></label>
        <label class="field"><span class="lbl">Box type</span><select class="input" data-gi="ld-type">${E.BOX_TYPES.map((x) => opt(x.k, x.k, x.k === d.type)).join('')}</select></label>
        ${bt.custom ? `<label class="field"><span class="lbl">Box name</span><input class="input" data-gi="ld-custom" maxlength="40" value="${esc(d.custom || '')}" placeholder="Shoe"></label>` : ''}
        <label class="field lc-wide"><span class="lbl">Your label for it (only you see this)</span><input class="input" data-gi="ld-name" maxlength="60" value="${esc(d.name || '')}" placeholder="e.g. Goblin box for the bridge fight"></label>
      </div>
      <div class="group-head">Gold</div>
      <div class="inline"><input class="input num" type="number" min="0" data-gi="ld-gold" value="${d.gold || 0}" aria-label="Gold" style="width:150px">
        ${t.gold ? `<button class="btn small dice" data-g="ld-gold-roll">Roll ${esc(goldText(t))}</button>` : '<span class="small muted">Celestial boxes hold no gold (Atlas p.25).</span>'}</div>
      <div class="group-head">Inside (${d.items.length})</div>
      ${d.items.length ? `<div class="lg-items">${d.items.map(itemRow).join('')}</div>` : '<p class="muted small" style="margin:0">Nothing yet. Add items below. An empty box is opened by hand in the player’s app.</p>'}
      <div class="lg-add"><div class="lbl">Add to the box</div><div class="lg-add-row">
        <button class="btn" data-g="li-book">Book item</button><button class="btn" data-g="li-ench">Enchanted gear</button>
        <button class="btn" data-g="li-custom">Custom item</button><button class="btn" data-g="li-box">Loot box inside</button></div>
        <p class="hint" style="margin:6px 0 0">${d.items.length ? `${auto} of ${d.items.length} item${d.items.length === 1 ? '' : 's'} work on their own in the player’s app.` : 'Book items, enchanted gear, and custom items all work in the player’s app when they use them.'}</p></div>
      <div class="group-head">Give it out</div>
      ${connected() ? (party.length ? `<div class="lbl">Who gets it (each gets their own copy)</div>
        <div class="chips lg-who" role="group" aria-label="Who gets it">${party.map((c) => `<button class="chip ${sel.has(c.id) ? 'on' : ''}" data-g="lg-who" data-id="${esc(c.id)}" aria-pressed="${sel.has(c.id)}">${esc(c.name || 'Crawler')}</button>`).join('')}
          <button class="chip" data-g="lg-who-all">${ids.length === party.length ? 'Nobody' : 'Everyone'}</button></div>` : '<p class="small" style="margin:0">No crawlers have joined yet. You can still give the box as a code.</p>')
        : '<p class="small" style="margin:0">Not connected to a server: give it as a <b>box code</b>. The player opens Gear › Loot boxes › Box code and pastes it.</p>'}
      <div class="lg-go">
        ${connected() ? `<button class="btn primary" data-g="ld-send" ${ids.length ? '' : 'disabled'}>${ids.length ? `Send to ${ids.length === party.length && ids.length > 1 ? 'everyone' : esc(ids.map((c) => c.name || 'crawler').join(', '))}` : 'Pick who gets it'}</button>` : ''}
        <button class="btn ${connected() ? '' : 'primary'}" data-g="ld-code">Box code</button>
        <button class="btn" data-g="ld-save">${d.libId && S.lib.some((b) => b.id === d.libId) ? 'Save changes' : 'Save to your boxes'}</button>
        <button class="btn" data-g="ld-close">Close builder</button></div>
    </div></section>`;
  }
  function startSec() {
    const st = S.start; const t = tierDef(st.tier); const bt = typeDef(st.type);
    return `<section class="box"><div class="bar">New loot box</div><div class="inner stack">
      <div class="tier-pick" role="group" aria-label="Tier">${E.TIERS.map((x) => `<button class="tier-chip ${tc(x.k)}" data-g="lg-tier" data-v="${x.k}" aria-pressed="${st.tier === x.k}">${x.k}</button>`).join('')}</div>
      <p class="small" style="margin:0">${esc(t.blurb)}${t.gold ? ` Gold: ${esc(goldText(t))}.` : ''}${t.rolls ? ` Enchanted gear: ${plural(t.rolls, 'roll')}.` : ''}</p>
      <label class="field"><span class="lbl">Box type</span><select class="input" data-gi="lg-type">${E.BOX_TYPES.map((x) => opt(x.k, x.k, x.k === st.type)).join('')}</select></label>
      ${bt.custom ? `<label class="field"><span class="lbl">Box name</span><input class="input" data-gi="lg-custom" maxlength="40" value="${esc(st.custom || '')}" placeholder="Shoe"></label>` : ''}
      ${K.typeInfo(st.type)}
      <div class="btn-row"><button class="btn primary dice" data-g="lg-roll">Roll what’s inside</button><button class="btn" data-g="lg-empty">Start empty</button></div>
      <p class="hint" style="margin:0">Rolled boxes use the tier’s gold and item list plus the type’s usual items (Atlas pp.20–27). Change anything before you send it.</p>
    </div></section>`;
  }
  const ago = (t) => (HUD.timeAgo ? HUD.timeAgo(t) : '');
  function libCard(b) {
    const n = (b.items || []).length;
    return `<div class="lib-card ${tc(b.tier)}"><div class="lib-t"><b>${esc(b.name || K.boxName(b))}</b>
        <div class="small muted"><span class="tier ${tc(b.tier)}">${esc(b.tier)}</span> ${esc(b.name ? K.boxName(b) + ' • ' : '')}${plural(n, 'item')}${b.gold ? ` • ${fmt(b.gold)} gold` : ''}${b.kind === 'sent' ? ` • ${esc(b.to || '')} • ${esc(ago(b.at))}` : ''}</div></div>
      <div class="btn-row"><button class="btn small primary" data-g="lg-use" data-id="${esc(b.id)}">${b.kind === 'sent' ? 'Use again' : 'Open'}</button><button class="btn small" data-g="lg-del" data-id="${esc(b.id)}" aria-label="Delete ${esc(b.name || K.boxName(b))}">Delete</button></div></div>`;
  }
  function libSec() {
    const saved = S.lib.filter((b) => b.kind === 'saved'); const sent = S.lib.filter((b) => b.kind === 'sent');
    return `<section class="box"><div class="bar">Your boxes</div><div class="inner stack">
      ${saved.length ? `<div class="lib-list">${saved.map(libCard).join('')}</div>` : '<p class="small muted" style="margin:0">Boxes you save show up here, ready to send again: Boss rewards, Quest boxes, a box you hand out often.</p>'}
      ${sent.length ? `<div class="group-head">Recently given</div><div class="lib-list">${sent.map(libCard).join('')}</div>` : ''}
    </div></section>`;
  }
  function view() {
    return `<div class="lg-wrap ${S.draft ? 'has-draft' : ''}">
      <div class="lg-side">${startSec()}${readySec()}${libSec()}</div>
      <div class="lg-main">${S.draft ? editor() : `<section class="box"><div class="bar">Box builder</div><div class="inner stack">
        <p style="margin:0">Pick a tier and type, then <b>Roll what’s inside</b> or <b>Start empty</b>. Or open one of your boxes.</p>
        <p class="small muted" style="margin:0">Every item you put in works in the player’s app: potions heal, rings and gear add their bonuses when worn, scrolls cast, spellbooks teach, weapons show up in Attacks. You set the choices (which Stat, which Spell, which Rank) here.</p></div></section>`}
        <details class="bt-guide lg-guide"><summary>All box types and tiers explained</summary>${K.typeGuide()}</details></div></div>`;
  }

  /* ---------- book item picker ---------- */
  const tierPool = () => {
    const d = S.draft; if (!d) return [];
    const t = tierDef(d.tier); const bt = typeDef(d.type);
    return [...new Set([...(bt.suggest || []), ...(t.items || []), ...(t.gear || [])])];
  };
  function pickList() {
    const p = S.pick; const q = p.q.trim().toLowerCase();
    let list = E.LIST;
    if (p.cat === 'tier' && S.ctx === 'box' && S.draft) { const ids = tierPool(); list = ids.map((id) => E.byId(id)).filter(Boolean); }
    else if (p.cat !== 'all' && p.cat !== 'tier') list = list.filter((it) => it.cat === p.cat);
    if (q) list = E.LIST.filter((it) => (it.n + ' ' + (it.rule || it.note || '') + ' ' + (it.skills || []).join(' ')).toLowerCase().includes(q));
    if (!list.length) return '<p class="muted small">Nothing matches.</p>';
    return `<div class="pk-list">${list.map((it) => `<button class="pk-row" data-g="pk-add" data-id="${it.id}"><span class="pk-n">${esc(it.n)}${it.tier ? ` <span class="tier ${tc(it.tier)}">${esc(it.tier)}</span>` : ''}</span><span class="pk-r">${esc(it.rule || it.note || '')}</span></button>`).join('')}</div>`;
  }
  function openPicker() {
    const tierOk = S.ctx === 'box' && S.draft;
    if (!tierOk && S.pick.cat === 'tier') S.pick.cat = 'all';
    const cats = [...(tierOk ? [['tier', `${S.draft.tier} ${S.draft.type}`]] : []), ['all', 'Everything'], ...E.CATS.map((c) => [c.k, c.label])];
    M.open({ title: 'Add a book item', wide: true,
      body: `<label class="field" style="margin-top:0"><span class="lbl">Search</span><input class="input" data-li="pk-q" value="${esc(S.pick.q)}" placeholder="potion, ring, dynamite, scroll…" autocomplete="off"></label>
        <div class="chips scroll" role="group" aria-label="Show">${cats.map(([k, t]) => `<button class="chip ${S.pick.cat === k ? 'on' : ''}" data-g="pk-cat" data-v="${k}" aria-pressed="${S.pick.cat === k}">${esc(t)}</button>`).join('')}</div>
        <p class="hint" style="margin:6px 0 0">${tierOk && S.pick.cat === 'tier' ? 'What the Atlas lists for this tier, plus the box type’s usual items (Atlas pp.20–27).' : 'Every item the books define, with its page.'} After you add it, set its choices in the builder.</p>
        <div id="pk-list">${pickList()}</div>`,
      foot: '<button class="btn" data-act="modal-close">Cancel</button>' });
  }

  /* ---------- enchanted gear (Atlas Tables 2–6) ---------- */
  const enchTiers = () => E.TIERS.filter((t) => t.rolls);
  function enchStart(tier, edit) {
    const t = enchTiers().find((x) => x.k === tier) || enchTiers()[0];
    S.ench = { tier: t.k, type: 'accessory', name: '', slot: 'acc', weapon: '', floor: floorNow(), rows: Array.from({ length: t.rolls }, () => ({ k: '' })), edit: edit == null ? null : edit };
  }
  function enchFields(r, i) {
    const t = tierDef(S.ench.tier); const x = t.x || {};
    const f = (k, inner) => `<label class="field"><span class="lbl">${k}</span>${inner}</label>`;
    const sel = (field, list, cur) => `<select class="input" data-le="${field}" data-i="${i}">${list.map(([v, l]) => opt(v, l, v === cur)).join('')}</select>`;
    switch (r.k) {
      case 'stat': return `<div class="lc-fields">${f('Stat', sel('stat', STATS.map((s) => [s.k, s.name]), r.stat || 'str'))}
        ${x.statPct ? `<p class="small" style="margin:0;align-self:end">+${x.statPct}% of the crawler’s score, worked out when they get it, rounded down (Atlas p.27).</p>` : f(`+X${x.statRange ? ` (Atlas: ${x.statRange})` : ''}`, `<input class="input num" type="number" data-le="v" data-i="${i}" value="${r.v != null ? r.v : x.stat || 1}">`)}</div>`;
      case 'skill': return `<div class="lc-fields">${f('Skill', sel('skill', humanSkills().map((n) => [n, n]), r.skill))}${f(`+X Ranks${x.skillRange ? ` (Atlas: ${x.skillRange})` : ''}`, `<input class="input num" type="number" data-le="v" data-i="${i}" value="${r.v != null ? r.v : x.skill || 1}">`)}</div>
        <p class="hint" style="margin:4px 0 0">A Skill the crawler doesn’t have yet is gained at this Rank (Atlas p.27).</p>`;
      case 'passive': return `<div class="lc-fields">${f('Passive Skill', sel('skill', D.SKILLS.filter((s) => (s.kind === 'passive' || s.kind === 'effect') && !s.animalOnly && !s.core).map((s) => [s.n, s.n]), r.skill))}${f('Rank = Floor', `<input class="input num" type="number" min="1" data-le="floor" data-i="${i}" value="${S.ench.floor}">`)}</div>`;
      case 'buff': return `${f('Buff (RfS pp.43–44)', sel('buff', D.BUFFS.map((b) => [b.n, b.n]).concat([['custom', 'Something else']]), r.buff))}
        ${r.buff === 'custom' ? `<input class="input" style="margin-top:6px" data-le="text" data-i="${i}" maxlength="120" value="${esc(r.text || '')}" placeholder="What the Buff does">` : `<p class="hint" style="margin:4px 0 0">${esc((D.BUFFS.find((b) => b.n === r.buff) || {}).e || '')}</p>`}`;
      case 'spell': { const rank = r.rank != null ? r.rank : x.skill || 1; return `<div class="lc-fields">${f('Spell', sel('spell', D.SPELLS.map((s) => [s.n, s.n]), r.spell))}${f('Fixed Rank', `<input class="input num" type="number" min="1" max="15" data-le="rank" data-i="${i}" value="${rank}">`)}${f('Cooldown (hours)', `<input class="input num" type="number" min="0" data-le="cd" data-i="${i}" value="${r.cd != null ? r.cd : rank * 2}">`)}</div>
        <p class="hint" style="margin:4px 0 0">No Mana to cast; the cooldown is usually 2 hours per Spell Rank (Atlas p.27).</p>`; }
      case 'resist': return f('Resistance to', sel('type', E.ENCHANT.resistTypes.map((t) => [t, t]), r.type));
      case 'dr': return '<p class="small" style="margin:0">+1 Damage Resistance.</p>';
      case 'extbuff': return `${f('Which', sel('ext', [['Recovery', 'Recovery: full Health'], ['Restore', 'Restore: full Mana']], r.ext || 'Recovery'))}<p class="hint" style="margin:4px 0 0">Once per Floor (Atlas Table 5).</p>`;
      case 'unique': return `<div class="inline">${sel('u', E.ENCHANT.unique.map((u, j) => [String(j), `${j + 1}. ${u}`]), String(r.u || 0))}<button class="btn small dice" data-g="en-u-roll" data-i="${i}">Roll 1d6</button></div>
        <input class="input" style="margin-top:6px" data-le="text" data-i="${i}" maxlength="160" value="${esc(r.text || '')}" placeholder="What it does (you decide)">
        <p class="hint" style="margin:4px 0 0">Stop rolling here (Atlas p.27). The app can’t apply a unique power by itself: the player sees your words.</p>`;
      default: return '';
    }
  }
  function fillEnch(r) {
    const human = humanSkills();
    if (r.k === 'stat' && !r.stat) r.stat = 'str';
    if (r.k === 'skill' && !r.skill) r.skill = human[0];
    if (r.k === 'passive' && !r.skill) r.skill = D.SKILLS.find((s) => (s.kind === 'passive' || s.kind === 'effect') && !s.animalOnly && !s.core).n;
    if (r.k === 'buff' && !r.buff) r.buff = D.BUFFS[0].n;
    if (r.k === 'spell' && !r.spell) r.spell = D.SPELLS[0].n;
    if (r.k === 'resist' && !r.type) r.type = E.ENCHANT.resistTypes[0];
    if (r.k === 'extbuff' && !r.ext) r.ext = 'Recovery';
    if (r.k === 'unique' && r.u == null) r.u = 0;
  }
  function openEnch() {
    const st = S.ench; const t = tierDef(st.tier); const table = E.ENCHANT[st.type];
    st.rows.forEach(fillEnch);
    const stop = st.rows.findIndex((r) => r.k === 'unique');
    const slots = st.type === 'clothing' ? D.GEAR_SLOTS.filter((g) => g.k !== 'acc') : st.type === 'accessory' ? D.GEAR_SLOTS.filter((g) => g.k === 'acc') : D.GEAR_SLOTS.filter((g) => g.k === 'hands');
    const preview = K.fromEnchant(Object.assign({}, st, { floor: st.floor }));
    keepScroll(() => M.open({ title: `Enchanted gear${st.edit != null ? ' (editing)' : ''}`, wide: true,
      body: `<p class="small" style="margin:0">Atlas pp.26–27. Roll or pick each result. Gold gear gets 2 rolls, Platinum 3, and so on.</p>
        <div class="tier-pick" role="group" aria-label="Tier">${enchTiers().map((x) => `<button class="tier-chip ${tc(x.k)}" data-g="en-tier" data-v="${x.k}" aria-pressed="${st.tier === x.k}">${x.k} • ${x.rolls}</button>`).join('')}</div>
        <div class="group-head">What is it? (Table 2)</div>
        <div class="chips">${E.ENCHANT.type.map((x) => `<button class="chip ${st.type === x.k ? 'on' : ''}" data-g="en-type" data-v="${x.k}" aria-pressed="${st.type === x.k}">${esc(x.label)}</button>`).join('')}<button class="chip dice" data-g="en-type-roll">Roll 1d6</button></div>
        <div class="lc-fields" style="margin-top:10px">
          <label class="field lc-wide"><span class="lbl">Name</span><input class="input" data-le="name" maxlength="80" value="${esc(st.name)}" placeholder="e.g. Enchanted Socks of the Sulking Gnoll"></label>
          <label class="field"><span class="lbl">Gear Slot</span><select class="input" data-le="slot">${slots.map((g) => opt(g.k, g.label, st.slot === g.k)).join('')}</select></label>
          ${st.type === 'item' ? `<label class="field"><span class="lbl">Is it a weapon?</span><select class="input" data-le="weapon">${opt('', 'Not a weapon', !st.weapon)}${E.WEAPON_SKILLS.map((w) => opt(w, `Works like a ${w}`, st.weapon === w)).join('')}</select></label>` : ''}</div>
        <p class="hint" style="margin:4px 0 0">Names usually go “Thing of the adjective creator”; Gold and better often start with “Enchanted” (Atlas p.27).</p>
        ${st.rows.map((r, i) => { const off = stop >= 0 && i > stop; return `<div class="ench-row ${off ? 'off' : ''}"><div class="er-h"><b>Roll ${i + 1}</b>
          <select class="input" data-le="k" data-i="${i}" ${off ? 'disabled' : ''} aria-label="Roll ${i + 1} result">${opt('', 'Choose…', !r.k)}${table.map((k, j) => opt(k, `${j + 1}. ${E.ENCHANT.short[k]}`, r.k === k)).join('')}</select>
          <button class="btn small dice" data-g="en-roll" data-i="${i}" ${off ? 'disabled' : ''}>Roll 1d6</button></div>
          ${off ? '<p class="small muted" style="margin:6px 0 0">Skipped: Something Unique stops the rolling.</p>' : `${r.k ? `<p class="er-d">${esc(E.ENCHANT.labels[r.k])}</p>` : ''}${enchFields(r, i)}`}</div>`; }).join('')}
        <div class="group-head">What the player gets</div>
        <div class="lg-item"><b>${esc(preview.n)}</b><div class="li-does">${esc(K.describe(preview).lines.join(' '))}</div></div>`,
      foot: `<button class="btn" data-g="en-cancel">Cancel</button><button class="btn primary" data-g="en-save">${S.ctx === 'send' ? 'Next' : st.edit != null ? 'Save changes' : 'Add to box'}</button>` }));
  }

  /* ---------- custom item maker ---------- */
  const blankMk = () => ({ kind: 'gear', n: '', notes: '', qty: 1, slot: 'acc', wpn: 'Club', b: {}, sk: [], res: [], imm: [], buffs: [], spell: null, ext: [],
    u: { heal: 0, mana: 0, manaFull: false, cure: [], cureAllInjuries: false, potion: false, tk: '', tstat: 'str', tv: 1, tdur: 'minutes', tamt: 10 }, edit: null });
  function mkSpec(m) {
    const name = String(m.n || '').trim();
    if (m.kind === 'gear' || m.kind === 'weapon') {
      const g = { slot: m.kind === 'weapon' ? 'hands' : m.slot, b: m.b, sk: m.sk.filter((x) => x.n && +x.v), res: m.res, imm: m.imm, buffs: m.buffs, spells: m.spell ? [m.spell] : [], ext: m.ext.map((k) => ({ k })) };
      if (m.kind === 'weapon') g.wpn = m.wpn;
      return { n: name, qty: 1, notes: m.notes, g };
    }
    if (m.kind === 'use') {
      const u = { heal: m.u.heal, mana: m.u.mana, manaFull: m.u.manaFull, cure: m.u.cure, cureAllInjuries: m.u.cureAllInjuries, potion: m.u.potion };
      if (m.u.tk) {
        const t = {};
        if (m.u.tk === 'stat') { t.stat = m.u.tstat; t.v = m.u.tv; } else if (m.u.tk === 'dr') t.dr = m.u.tv; else if (m.u.tk === 'evade') t.evade = m.u.tv; else if (m.u.tk === 'double') t.doubleDR = true;
        if (m.u.tdur === 'minutes') t.minutes = m.u.tamt; else { t.until = m.u.tdur; if (m.u.tdur === 'rounds' || m.u.tdur === 'hours') t.left = m.u.tamt; }
        u.timed = t;
      }
      return { n: name, qty: m.qty, notes: m.notes, u };
    }
    return { n: name, qty: m.qty, notes: m.notes, story: true };
  }
  function openMk() {
    const m = S.mk; const types = D.DAMAGE_TYPES;
    const numIn = (path, label, v, w) => `<label class="field"><span class="lbl">${label}</span><input class="input num" type="number" data-lm="${path}" value="${v || 0}" style="width:${w || 84}px"></label>`;
    const chip = (act, v, on, label) => `<button class="chip ${on ? 'on' : ''}" data-g="${act}" data-v="${esc(v)}" aria-pressed="${on}">${esc(label || v)}</button>`;
    const kinds = [['gear', 'Wearable gear'], ['weapon', 'Weapon'], ['use', 'Consumable'], ['story', 'Story item']];
    const clean = K.cleanItem(mkSpec(m)); const prev = K.describe(clean);
    let body = `<div class="seg mk-kind" role="group" aria-label="What kind of item">${kinds.map(([k, t]) => `<button data-g="mk-kind" data-v="${k}" aria-pressed="${m.kind === k}">${t}</button>`).join('')}</div>
      <div class="lc-fields" style="margin-top:10px"><label class="field lc-wide"><span class="lbl">Name</span><input class="input" data-lm="n" maxlength="80" value="${esc(m.n)}" placeholder="${m.kind === 'use' ? 'Bottle of Goblin Hooch' : m.kind === 'weapon' ? 'Tire Iron of Regret' : m.kind === 'story' ? 'Mysterious Key' : 'Fanny Pack of Holding'}"></label>
        <label class="field lc-wide"><span class="lbl">Description (the player sees this)</span><input class="input" data-lm="notes" maxlength="400" value="${esc(m.notes)}"></label></div>`;
    if (m.kind === 'gear' || m.kind === 'weapon') {
      body += m.kind === 'weapon'
        ? `<label class="field"><span class="lbl">Works like (C&amp;C pp.12–13: a unique weapon works like the listed weapon it resembles)</span><select class="input" data-lm="wpn">${E.WEAPON_SKILLS.map((w) => opt(w, w, m.wpn === w)).join('')}</select></label>`
        : `<label class="field"><span class="lbl">Gear Slot</span><select class="input" data-lm="slot">${D.GEAR_SLOTS.map((g) => opt(g.k, g.label, m.slot === g.k)).join('')}</select></label>`;
      body += `<div class="group-head">Bonuses while ${m.kind === 'weapon' ? 'held' : 'worn'}</div>
        <div class="lc-fields mk-nums">${STATS.map((s) => numIn('b.' + s.k, s.name, m.b[s.k])).join('')}${numIn('b.dr', 'DR', m.b.dr)}${numIn('b.evade', 'Evade', m.b.evade)}${numIn('b.move', 'Move (ft)', m.b.move)}</div>
        <div class="group-head">Skill bonuses</div>
        ${m.sk.map((x, i) => `<div class="inline mk-sk"><select class="input" data-lm="sk.${i}.n">${humanSkills().concat(D.SPELLS.map((s) => s.n)).map((n) => opt(n, n, x.n === n)).join('')}</select><input class="input num" type="number" data-lm="sk.${i}.v" value="${x.v || 0}" style="width:84px" aria-label="Ranks"><button class="btn small" data-g="mk-sk-del" data-i="${i}">Remove</button></div>`).join('')}
        <button class="btn small" data-g="mk-sk-add">Add a Skill bonus</button>
        <p class="hint" style="margin:4px 0 0">A Skill the crawler doesn’t have is gained at that Rank while they wear it (Atlas p.27).</p>
        <div class="group-head">Resistances (half damage, RfS p.41)</div><div class="chips">${types.concat(['Area']).map((t) => chip('mk-res', t, m.res.includes(t), t === 'Area' ? 'Area damage' : t)).join('')}</div>
        <div class="group-head">Immunities (no damage)</div><div class="chips">${types.map((t) => chip('mk-imm', t, m.imm.includes(t))).join('')}</div>
        <div class="group-head">Buffs (RfS pp.43–44)</div><div class="chips">${D.BUFFS.map((b) => chip('mk-buff', b.n, m.buffs.includes(b.n))).join('')}</div>
        <p class="hint" style="margin:4px 0 0">Recovery and Restore Buffs become buttons on the player’s sheet (once per 5 hours). Other Buffs show on the sheet for the player and you to apply.</p>
        <div class="group-head">Inherent Spell (no Mana, with a cooldown)</div>
        ${m.spell ? `<div class="lc-fields"><label class="field"><span class="lbl">Spell</span><select class="input" data-lm="spell.n">${D.SPELLS.map((s) => opt(s.n, s.n, m.spell.n === s.n)).join('')}</select></label>${numIn('spell.rank', 'Rank', m.spell.rank)}${numIn('spell.cd', 'Cooldown (hours)', m.spell.cd)}</div><button class="btn small" data-g="mk-spell">Remove the Spell</button>` : '<button class="btn small" data-g="mk-spell">Add an Inherent Spell</button>'}
        <div class="group-head">Once per Floor (Atlas Table 5)</div><div class="chips">${chip('mk-ext', 'Recovery', m.ext.includes('Recovery'), 'Recovery: full Health')}${chip('mk-ext', 'Restore', m.ext.includes('Restore'), 'Restore: full Mana')}</div>`;
    } else if (m.kind === 'use') {
      const t = m.u;
      body += `<div class="group-head">When they use it</div>
        <div class="lc-fields mk-nums">${numIn('u.heal', 'Heals HB slots', t.heal)}${numIn('u.mana', '+ Mana', t.mana)}${numIn('qty', 'How many', m.qty)}</div>
        <div class="chips">${chip('mk-flag', 'manaFull', t.manaFull, 'Fills Mana')}${chip('mk-flag', 'cureAllInjuries', t.cureAllInjuries, 'Mends all Injuries')}${chip('mk-flag', 'potion', t.potion, 'It’s a potion')}</div>
        <p class="hint" style="margin:4px 0 0">Potions: one every other round in combat, or Potion Sickness (RfS p.48). The app checks it.</p>
        <div class="group-head">Ends these Debuffs</div><div class="chips">${D.DEBUFFS.filter((d) => d.n !== 'Dying').map((d) => chip('mk-cure', d.n, t.cure.includes(d.n))).join('')}</div>
        <div class="group-head">Timed Buff</div>
        <div class="lc-fields"><label class="field"><span class="lbl">Effect</span><select class="input" data-lm="u.tk">${[['', 'None'], ['stat', '+ to a Stat'], ['dr', '+ DR'], ['evade', '+ Evade'], ['double', 'Double DR']].map(([v, l]) => opt(v, l, t.tk === v)).join('')}</select></label>
          ${t.tk === 'stat' ? `<label class="field"><span class="lbl">Stat</span><select class="input" data-lm="u.tstat">${STATS.map((s) => opt(s.k, s.name, t.tstat === s.k)).concat([opt('all', 'All Stats', t.tstat === 'all')]).join('')}</select></label>` : ''}
          ${t.tk && t.tk !== 'double' ? numIn('u.tv', 'Amount', t.tv) : ''}
          ${t.tk ? `<label class="field"><span class="lbl">Lasts</span><select class="input" data-lm="u.tdur">${[['minutes', 'Minutes'], ['rounds', 'Combat rounds'], ['hours', 'Hours'], ['combat', 'Until combat ends'], ['block', 'Until the 2-hour block ends']].map(([v, l]) => opt(v, l, t.tdur === v)).join('')}</select></label>${['minutes', 'rounds', 'hours'].includes(t.tdur) ? numIn('u.tamt', 'How long', t.tamt) : ''}` : ''}</div>`;
    } else {
      body += `<div class="lc-fields">${numIn('qty', 'How many', m.qty)}</div>
        <div class="li-flag">A story item has no automatic effect: the player reads your description and you rule on it. If it heals, adds a bonus, or works like a weapon, pick one of the other kinds so the app does it.</div>`;
    }
    body += `<div class="group-head">What the player gets</div><div class="lg-item ${prev.auto ? '' : 'story'}"><b>${esc(clean.n)}</b><div class="li-does">${esc(prev.lines.join(' '))}</div></div>`;
    keepScroll(() => M.open({ title: `${m.edit != null ? 'Edit' : 'Make'} a custom item`, wide: true, body,
      foot: `<button class="btn" data-g="mk-cancel">Cancel</button><button class="btn primary" data-g="mk-save">${S.ctx === 'send' ? 'Next' : m.edit != null ? 'Save changes' : 'Add to box'}</button>` }));
  }
  function setPath(obj, path, v) { const ks = path.split('.'); let o = obj; for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]]; o[ks[ks.length - 1]] = v; }
  const toggle = (list, v) => { const i = list.indexOf(v); if (i >= 0) list.splice(i, 1); else list.push(v); };

  /* ---------- a box inside the box ---------- */
  function openNest() {
    const n = S.nest; const saved = S.lib.filter((b) => b.kind === 'saved');
    M.open({ title: 'A loot box inside', body: `<p class="small" style="margin:0">It goes into the player’s Loot boxes, unopened, with its own contents.</p>
      <div class="tier-pick" role="group" aria-label="Tier">${E.TIERS.map((x) => `<button class="tier-chip ${tc(x.k)}" data-g="ns-tier" data-v="${x.k}" aria-pressed="${n.tier === x.k}">${x.k}</button>`).join('')}</div>
      <label class="field"><span class="lbl">Box type</span><select class="input" data-gi="ns-type">${E.BOX_TYPES.map((x) => opt(x.k, x.k, x.k === n.type)).join('')}</select></label>
      <div class="btn-row"><button class="btn primary dice" data-g="ns-roll">Roll what’s inside</button><button class="btn" data-g="ns-empty">Empty (opened by hand)</button></div>
      ${saved.length ? `<div class="group-head">Or one of your boxes</div><div class="lib-list">${saved.map((b) => `<button class="pk-row" data-g="ns-lib" data-id="${esc(b.id)}"><span class="pk-n">${esc(b.name || K.boxName(b))}</span><span class="pk-r">${esc(K.boxName(b))} • ${plural((b.items || []).length, 'item')}</span></button>`).join('')}</div>` : ''}`,
      foot: '<button class="btn" data-act="modal-close">Cancel</button>' });
  }
  function addSpec(spec) {
    if (S.ctx === 'send') { S.single = spec; openSingle(); return; }
    if (!S.draft) return;
    S.draft.items.push(spec); saveDraft(); M.close(); render();
    const i = S.draft.items.length - 1;
    setTimeout(() => { const el = $(`.lg-item[data-i="${i}"]`); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } }, 30);
  }

  /* ---------- one item, sent on its own (Table › Item) ---------- */
  function itemSend() {
    S.ctx = 'send'; S.single = null;
    const ids = api().selIds ? api().selIds() : [];
    M.open({ title: 'Send an item', body: `<p class="sub-line" style="margin:0 0 12px">${ids.length ? `To ${esc(ids.map((id) => (G().chars[id] || {}).name || 'crawler').join(', '))}` : 'Nobody picked yet. Close this and pick crawlers on the Party tab.'}</p>
      <div class="stack si-pick"><button class="btn block" data-g="si-book"><span>Book item</span><span class="muted small">potions, rings, scrolls, weapons…</span></button>
        <button class="btn block" data-g="si-ench"><span>Enchanted gear</span><span class="muted small">Atlas Tables 2–6</span></button>
        <button class="btn block" data-g="si-custom"><span>Custom item</span><span class="muted small">your own gear, weapon, or consumable</span></button></div>
      <p class="hint">It goes where it belongs in their app and works when they use it.</p>`,
      foot: '<button class="btn" data-act="modal-close">Cancel</button>', onClose: () => { S.ctx = 'box'; } });
  }
  function openSingle() {
    const s = S.single; if (!s) return;
    const ids = api().selIds ? api().selIds() : []; const d = K.describe(s);
    keepScroll(() => M.open({ title: 'Send an item', body: `<p class="sub-line" style="margin:0 0 12px">${ids.length ? `To ${esc(ids.map((id) => (G().chars[id] || {}).name || 'crawler').join(', '))}` : 'Nobody picked yet. Close this and pick crawlers on the Party tab.'}</p>
      <div class="lg-item ${d.auto ? '' : 'story'}"><b>${esc(K.label(s))}</b>${(s.qty || 1) > 1 ? ` ×${s.qty}` : ''}<div class="li-does">${esc(d.lines.join(' '))}</div>${d.auto ? '' : '<div class="li-flag">No automatic effect: the player reads your description.</div>'}</div>
      ${s.eq ? choices(s, 's') : ''}`,
      foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-g="single-go" ${ids.length ? '' : 'disabled'}>Send item</button>`, onClose: () => { S.ctx = 'box'; S.single = null; } }));
  }

  /* ---------- giving it out ---------- */
  // No items and no gold: the player opens the box by hand, as with a box they add themselves
  const payload = () => { const d = S.draft; const p = K.cleanBox(Object.assign({}, d, d.items.length || d.gold ? {} : { items: undefined })); return p; };
  function remember(to) {
    const d = S.draft;
    S.lib.unshift(Object.assign(copy(d), { id: R.uid(), kind: 'sent', to, at: Date.now(), libId: undefined }));
    saveLib();
  }
  function codeModal(code) {
    M.open({ title: 'Box code', body: `<p class="small" style="margin:0">Send this to the player any way you like (text, chat, email). In the app they open <b>Gear › Loot boxes › Box code</b> and paste it. Each crawler can open a code once.</p>
      <textarea class="input code-box" id="lg-code" rows="6" readonly spellcheck="false">${esc(code)}</textarea>
      <p class="hint">${code.length.toLocaleString('en-US')} characters. The whole code is needed.</p>`,
      foot: '<button class="btn" data-act="modal-close">Done</button><button class="btn primary" data-g="lg-copy">Copy code</button>' });
    setTimeout(() => { const t = $('#lg-code'); if (t) { t.focus(); t.select(); } }, 40);
  }

  /* ---------- actions ---------- */
  const act = {
    'lg-tier': (el) => { S.start.tier = el.dataset.v; LS.set('gm.lootStart', S.start); render(); },
    'lg-roll': () => { if (S.draft && S.draft.items.length && !confirm('Replace the box you’re building?')) return; S.draft = newDraft(true); saveDraft(); render(); const e = $('#lg-ed'); if (e && innerWidth < 980) e.scrollIntoView(); },
    'lg-empty': () => { if (S.draft && S.draft.items.length && !confirm('Replace the box you’re building?')) return; S.draft = newDraft(false); saveDraft(); render(); const e = $('#lg-ed'); if (e && innerWidth < 980) e.scrollIntoView(); },
    'lg-use': (el) => {
      const b = S.lib.find((x) => x.id === el.dataset.id); if (!b) return;
      if (S.draft && S.draft.items.length && !confirm('Replace the box you’re building?')) return;
      S.draft = Object.assign(copy(b), { libId: b.kind === 'saved' ? b.id : undefined }); delete S.draft.kind; delete S.draft.to; delete S.draft.at; delete S.draft.id;
      saveDraft(); render(); const e = $('#lg-ed'); if (e && innerWidth < 980) e.scrollIntoView();
    },
    'lg-ready': (el) => {
      const r = READY.find((x) => x.id === el.dataset.id); if (!r) return;
      if (S.draft && S.draft.items.length && !confirm('Replace the box you’re building?')) return;
      S.draft = readyBox(r); saveDraft();
      if (root.GMLog) root.GMLog.add('loot', `Ready-made box loaded: ${r.name} (${fmt(S.draft.gold)} gold)`, { f: r.floor });
      render(); const e = $('#lg-ed'); if (e && innerWidth < 980) e.scrollIntoView();
    },
    'lg-del': (el) => { const b = S.lib.find((x) => x.id === el.dataset.id); if (!b || !confirm(`Delete ${b.name || K.boxName(b)}?`)) return; S.lib = S.lib.filter((x) => x !== b); saveLib(); render(); },
    'lg-who': (el) => { const sel = G().sel; if (sel.has(el.dataset.id)) sel.delete(el.dataset.id); else sel.add(el.dataset.id); render(); },
    'lg-who-all': () => { const sel = G().sel; const all = api().allIds(); if (all.every((id) => sel.has(id))) sel.clear(); else all.forEach((id) => sel.add(id)); render(); },
    'ld-gold-roll': () => { const t = tierDef(S.draft.tier); S.draft.gold = rollGold(t); saveDraft(); render(); HUD.toast(`${fmt(S.draft.gold)} gold`, { title: `Rolled ${goldText(t)}` }); },
    'ld-close': () => { if (S.draft.items.length && !(S.draft.libId) && !confirm('Close the builder? This box isn’t saved.')) return; S.draft = null; saveDraft(); render(); },
    'ld-save': () => {
      const d = S.draft; const i = d.libId ? S.lib.findIndex((b) => b.id === d.libId) : -1;
      const entry = Object.assign(copy(d), { kind: 'saved', at: Date.now() });
      if (i >= 0) { entry.id = d.libId; S.lib[i] = entry; } else { entry.id = R.uid(); d.libId = entry.id; S.lib.unshift(entry); }
      delete entry.libId; saveDraft(); saveLib(); if (root.GMLog) root.GMLog.add('loot', `Saved a box: ${d.name || K.boxName(d)}`); render();
      HUD.toast(`${esc(d.name || K.boxName(d))} is in Your boxes.`, { title: 'Saved' });
    },
    'ld-send': async () => {
      const ids = api().selIds(); if (!ids.length) return;
      const p = payload(); const names = ids.map((id) => (G().chars[id] || {}).name || 'crawler').join(', ');
      const ok = await api().send(ids, 'box', p, K.boxName(p) + (p.items ? ` (${plural(p.items.length, 'item')})` : ''));
      if (ok) { remember(names); render(); }
    },
    'ld-code': () => { const code = K.encode(payload()); remember('Box code'); if (root.GMLog) root.GMLog.add('loot', `Box code made: ${S.draft.name || K.boxName(S.draft)}`, { tag: 'box' }); render(); codeModal(code); },
    'lg-copy': () => {
      const t = $('#lg-code'); if (!t) return;
      const done = () => HUD.toast('Paste it to your player.', { title: 'Copied' });
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(done, () => { t.select(); document.execCommand('copy'); done(); });
      else { t.select(); document.execCommand('copy'); done(); }
    },
    'li-del': (el) => { S.draft.items.splice(+el.dataset.i, 1); saveDraft(); render(); },
    'li-edit': (el) => {
      const i = +el.dataset.i; const s = S.draft.items[i]; S.ctx = 'box';
      if (s._src) { S.ench = Object.assign(copy(s._src), { edit: i }); openEnch(); }
      else if (s._mk) { S.mk = Object.assign(copy(s._mk), { edit: i }); openMk(); }
    },
    'li-book': () => { S.ctx = 'box'; openPicker(); },
    'li-ench': () => { S.ctx = 'box'; enchStart(S.draft ? S.draft.tier : 'Silver'); openEnch(); },
    'li-custom': () => { S.ctx = 'box'; S.mk = blankMk(); openMk(); },
    'si-book': () => { S.ctx = 'send'; S.pick.cat = 'all'; openPicker(); },
    'si-ench': () => { S.ctx = 'send'; enchStart('Silver'); openEnch(); },
    'si-custom': () => { S.ctx = 'send'; S.mk = blankMk(); openMk(); },
    'li-box': () => { S.ctx = 'box'; S.nest = { tier: S.draft.tier, type: 'Adventurer' }; openNest(); },
    'lc-qty-roll': (el) => { const s = specAt(el.dataset.p); const it = s && E.byId(s.eq); if (!it) return; s.qty = K.defaultQty(it); HUD.toast(`Rolled ${s.qty}.`, { title: it.qtyDice }); if (el.dataset.p === 's') openSingle(); else { saveDraft(); render(); } },
    'lc-sb-roll': (el) => { const s = specAt(el.dataset.p); if (!s) return; const o = s.o || (s.o = {}); o.learn = Object.assign({ spell: D.SPELLS[0].n }, o.learn, { rank: Math.max(1, R.rng(6) - 1) }); HUD.toast(`Rank ${o.learn.rank}`, { title: 'Spellbook: 1d6−1' }); if (el.dataset.p === 's') openSingle(); else { saveDraft(); render(); } },
    // picker
    'pk-cat': (el) => { S.pick.cat = el.dataset.v; S.pick.q = ''; openPicker(); },
    'pk-add': (el) => { const s = K.fromBook(el.dataset.id, { floor: floorNow() }); if (!s) return; addSpec(s); if (S.ctx === 'box') HUD.toast(`${esc(s.n)} added. Set its choices in the builder.`, { title: 'Added' }); },
    // enchanted gear
    'en-tier': (el) => { const st = S.ench; const t = tierDef(el.dataset.v); st.tier = t.k; while (st.rows.length < t.rolls) st.rows.push({ k: '' }); st.rows.length = t.rolls; openEnch(); },
    'en-type': (el) => { const st = S.ench; st.type = el.dataset.v; st.slot = st.type === 'accessory' ? 'acc' : st.type === 'item' ? 'hands' : 'torso'; if (st.type !== 'item') st.weapon = ''; st.rows.forEach((r) => { r.k = ''; }); openEnch(); },
    'en-type-roll': () => { const v = R.rng(6); const ty = E.ENCHANT.type.find((x) => x.rolls.includes(v)); HUD.toast(`Rolled ${v}: ${esc(ty.label)}.`, { title: 'Table 2' }); act['en-type']({ dataset: { v: ty.k } }); },
    'en-roll': (el) => { const st = S.ench; const i = +el.dataset.i; const v = R.rng(6); st.rows[i] = { k: E.ENCHANT[st.type][v - 1] }; HUD.toast(`Rolled ${v}: ${esc(E.ENCHANT.labels[st.rows[i].k])}.`, { title: `Roll ${i + 1}` }); openEnch(); },
    'en-u-roll': (el) => { const r = S.ench.rows[+el.dataset.i]; const v = R.rng(6); r.u = v - 1; HUD.toast(`Rolled ${v}: ${esc(E.ENCHANT.unique[v - 1])}.`, { title: 'Something Unique' }); openEnch(); },
    'en-cancel': () => { M.close(); S.ench = null; },
    'en-save': () => {
      const st = S.ench; if (!st.rows.some((r) => r.k)) { HUD.toast('Roll or pick at least one result.', { title: 'Not yet', kind: 'bad' }); return; }
      const spec = K.fromEnchant(st); spec._src = Object.assign(copy(st), { edit: null });
      if (st.edit != null && S.ctx === 'box') { S.draft.items[st.edit] = spec; saveDraft(); M.close(); render(); } else addSpec(spec);
      S.ench = null;
    },
    // custom item maker
    'mk-kind': (el) => { S.mk.kind = el.dataset.v; openMk(); },
    'mk-sk-add': () => { S.mk.sk.push({ n: humanSkills()[0], v: 1 }); openMk(); },
    'mk-sk-del': (el) => { S.mk.sk.splice(+el.dataset.i, 1); openMk(); },
    'mk-res': (el) => { toggle(S.mk.res, el.dataset.v); openMk(); },
    'mk-imm': (el) => { toggle(S.mk.imm, el.dataset.v); openMk(); },
    'mk-buff': (el) => { toggle(S.mk.buffs, el.dataset.v); openMk(); },
    'mk-ext': (el) => { toggle(S.mk.ext, el.dataset.v); openMk(); },
    'mk-cure': (el) => { toggle(S.mk.u.cure, el.dataset.v); openMk(); },
    'mk-flag': (el) => { S.mk.u[el.dataset.v] = !S.mk.u[el.dataset.v]; openMk(); },
    'mk-spell': () => { S.mk.spell = S.mk.spell ? null : { n: D.SPELLS[0].n, rank: 1, cd: 2 }; openMk(); },
    'mk-cancel': () => { M.close(); S.mk = null; },
    'mk-save': () => {
      const m = S.mk; if (!String(m.n || '').trim()) { HUD.toast('Give it a name.', { title: 'Name?', kind: 'bad' }); const f = $('[data-lm="n"]'); if (f) f.focus(); return; }
      const spec = K.cleanItem(mkSpec(m));
      if (m.kind === 'use' && !spec.u) { HUD.toast('Give it an effect (healing, Mana, ending a Debuff, or a timed Buff), or make it a Story item.', { title: 'It doesn’t do anything yet', kind: 'bad', ms: 7000 }); return; }
      if (m.kind === 'gear' && spec.g && !Object.keys(spec.g.b).length && !spec.g.sk.length && !spec.g.res && !spec.g.imm && !spec.g.buffs && !spec.g.spells && !spec.g.ext) { HUD.toast('Give it a bonus, or make it a Story item.', { title: 'It doesn’t do anything yet', kind: 'bad', ms: 7000 }); return; }
      spec._mk = Object.assign(copy(m), { edit: null });
      if (m.edit != null && S.ctx === 'box') { S.draft.items[m.edit] = spec; saveDraft(); M.close(); render(); } else addSpec(spec);
      S.mk = null;
    },
    // nested box
    'ns-tier': (el) => { S.nest.tier = el.dataset.v; openNest(); },
    'ns-roll': () => { const b = E.rollBox(S.nest.tier, S.nest.type); addSpec({ n: '', qty: 1, bx: { tier: b.tier, type: b.type, custom: '', gold: b.gold, items: b.items.map((x) => { const sp = K.fromBook(x.eq, { floor: floorNow() }); sp.qty = x.qty; return sp; }) } }); fixNestName(); },
    'ns-empty': () => { addSpec({ n: '', qty: 1, bx: { tier: S.nest.tier, type: S.nest.type, custom: '' } }); fixNestName(); },
    'ns-lib': (el) => { const b = S.lib.find((x) => x.id === el.dataset.id); if (!b) return; addSpec({ n: '', qty: 1, bx: { tier: b.tier, type: b.type, custom: b.custom || '', gold: b.gold || 0, items: copy(b.items || []) } }); fixNestName(); },
    'single-go': async () => {
      const s = K.cleanItem(S.single); const ids = api().selIds(); if (!s || !ids.length) return;
      const ok = await api().send(ids, 'item', s, K.label(s));
      if (ok) { S.single = null; M.close(); }
    },
  };
  function fixNestName() { const it = S.draft && S.draft.items[S.draft.items.length - 1]; if (it && it.bx) { it.n = K.boxName(it.bx); saveDraft(); render(); } }

  const input = {
    'lg-type': (v) => { S.start.type = v; LS.set('gm.lootStart', S.start); render(); },
    'lg-custom': (v) => { S.start.custom = v; LS.set('gm.lootStart', S.start); },
    'ld-tier': (v) => { S.draft.tier = v; saveDraft(); render(); },
    'ld-type': (v) => { S.draft.type = v; saveDraft(); render(); },
    'ld-custom': (v) => { S.draft.custom = v; saveDraft(); render(); },
    'ld-name': (v) => { S.draft.name = String(v).slice(0, 60); saveDraft(); },
    'ld-gold': (v) => { S.draft.gold = int(v, 0, 0, 1e9); saveDraft(); },
    'ns-type': (v) => { S.nest.type = v; },
  };

  // Choice fields, the enchanted gear builder, and the item maker keep their own state
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.lc) { setChoice(t.dataset.p, t.dataset.lc, t.value, t); return; }
    if (t.dataset.le && S.ench) {
      const f = t.dataset.le; const st = S.ench;
      if (t.dataset.i != null && f !== 'name' && f !== 'slot' && f !== 'weapon') {
        const i = +t.dataset.i;
        if (f === 'k') st.rows[i] = { k: t.value };
        else if (f === 'floor') st.floor = int(t.value, 1, 1, 20);
        else st.rows[i][f] = ['v', 'rank', 'cd', 'u'].includes(f) ? (t.value === '' ? null : num(t.value)) : t.value;
      } else st[f] = t.value;
      if (t.tagName === 'SELECT' || f === 'floor' || f === 'rank') openEnch();
      return;
    }
    if (t.dataset.lm && S.mk) {
      const p = t.dataset.lm; const numeric = t.type === 'number';
      setPath(S.mk, p, numeric ? int(t.value, 0, -999, 99999) : t.value);
      if (t.tagName === 'SELECT' || numeric) openMk();
    }
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.li === 'pk-q') { S.pick.q = t.value; const l = $('#pk-list'); if (l) l.innerHTML = pickList(); return; }
    if (t.dataset.le === 'name' && S.ench) { S.ench.name = t.value; return; }
    if (t.dataset.le === 'text' && S.ench) { S.ench.rows[+t.dataset.i].text = t.value; return; }
    if (t.dataset.lm && S.mk && t.type !== 'number' && t.tagName === 'INPUT') setPath(S.mk, t.dataset.lm, t.value);
  });

  /* The campaign keeps a copy of the library (settings.lootLib): combine it with this device's. */
  function merge(remote) {
    if (!Array.isArray(remote)) { if (S.lib.length && connected()) saveLib(); return; }
    const by = {}; S.lib.concat(remote).forEach((b) => { if (b && b.id && (!by[b.id] || num(b.at) > num(by[b.id].at))) by[b.id] = b; });
    S.lib = Object.values(by).sort((a, b) => num(b.at) - num(a.at));
    LS.set('gm.lootLib', S.lib);
  }

  // Put a box into the builder (encounter and Quest cards use this). Any box being built is kept in the library first.
  function load(box) {
    if (S.draft && S.draft.items && S.draft.items.length && !S.draft.libId) { S.lib.unshift(Object.assign(copy(S.draft), { id: R.uid(), kind: 'saved', at: Date.now() })); saveLib(); }
    S.draft = Object.assign({ tier: 'Bronze', type: 'Adventurer', custom: '', name: '', gold: 0, items: [] }, copy(box)); delete S.draft.libId;
    saveDraft();
  }
  root.GMLoot = { view, act, input, merge, itemSend, load, state: S, READY, readyBox };
})(window);
