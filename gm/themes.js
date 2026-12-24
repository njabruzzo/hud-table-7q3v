/* Crawler HUD — GM console: House themes for a Floor (hud-v51).
 * The GM picks a theme for each Floor on the Map tab: Canon (the books) or one of the House themes in
 * gm/themes-data.js (Krampus!, Mountain Trek, Mall of Undead America, The Maze, The Junk Yard, Carnival of the Damned).
 * A theme swaps in that Floor's map, places, quarters, fixed spots, Mobs, Bosses, NPCs, Quests, House goals, items
 * and events. Everything else (the Encounter and Quests tabs, travel, loot) reads the same data, so it follows along.
 *
 * Power comes from the Floor, by the Core's own "Create Your Own Mobs and Bosses" rules (pp.270–273):
 *   Mob Level: Table 51's range for the Floor (1–4, 5–9, 10–29, 30–59), at the archetype's spot in it. Where a range
 *     covers several Floors, a deeper Floor uses its upper part (House): Floor 3 10–23, Floor 4 16–29, Floor 5 30–44.
 *   Boss Level: the next row down, low / middle / high third for Neighborhood / Borough / City (Table 50).
 *   Stats: Mobs 1 in each + 3 points per Level; Bosses 5 in each + Table 50's points per Level; spread by the
 *     archetype's weights. Stat Mods from the C&C table.
 *   Health Bar: Mobs one slot per Level (max 10), Bosses 10/15/20 + F slots; each slot holds the CON Mod.
 *   Surprise 10 + INT + F; Evade 10 + DEX + F; DR = the Floor (+1 or 2 for armor or hide).
 *   Damage: Table 51's dice for the Level; Area attacks and attacks with an added effect lose 1d (p.273).
 *   To hit: 10 + the attack's Stat Mod + F; damage adds the same Mod (as the book's Bad Llama, p.267).
 */
(function (root) {
  'use strict';
  const TD = () => root.THEME_DATA || { themes: [], order: [] };
  const Q = () => root.QUEST_DATA || { maps: {}, fixed: {}, places: {}, house: {} };
  const ENC = () => root.ENC_DATA || { floors: {}, mobs: [], npcs: [] };
  const Art = () => root.GMMapArt;
  const FLOORS = [1, 2, 3, 4, 5];

  // ---------- the Core's tables (pp.270–273) ----------
  const T51 = [[1, 4, 1, [1]], [5, 9, 2, [2]], [10, 29, 3, [3, 4]], [30, 59, 5, [5, 6, 7]], [60, 99, 7, [8, 9, 10]], [100, 159, 9, [11, 12, 13]], [160, 249, 12, [14, 15, 16]], [250, 400, 15, [17, 18]]];
  const T50 = { 'Neighborhood Boss': [3, 10, 'low'], 'Borough Boss': [4, 15, 'middle'], 'City Boss': [5, 20, 'high'] };
  const rowOfFloor = (f) => Math.max(0, T51.findIndex((r) => r[3].includes(f)));
  const rowOfLevel = (L) => T51.find((r) => L >= r[0] && L <= r[1]) || T51[T51.length - 1];
  // Where Table 51 gives one range to two or more Floors, a deeper Floor uses the upper part of it, as the books' own
  // Fourth Floor Mobs and Bosses sit higher than the Third Floor's (House): Floor 3 → 10–23, Floor 4 → 16–29.
  function slice(r, f) {
    const hi0 = r[1] === Infinity ? r[0] + 49 : r[1]; const j = Math.max(0, r[3].indexOf(f)); const k = r[3].length; const span = hi0 - r[0];
    return [Math.round(r[0] + (span * j) / (k + 1)), Math.round(r[0] + (span * (j + 2)) / (k + 1))];
  }
  const mobRange = (f) => slice(T51[rowOfFloor(f)], f);
  // Bosses: the next row down, at the same part of it, then its low / middle / high third (Table 50, p.271)
  function bossBand(f, kind) {
    const own = T51[rowOfFloor(f)]; const next = T51[Math.min(T51.length - 1, rowOfFloor(f) + 1)];
    const [lo, hi] = slice(Object.assign([], next, { 3: own[3] }), f); const third = Math.floor((hi - lo + 1) / 3);
    const pos = (T50[kind] || T50['Neighborhood Boss'])[2];
    if (pos === 'low') return [lo, lo + Math.max(0, third - 1)];
    if (pos === 'middle') return [lo + third, lo + Math.max(third, 2 * third - 1)];
    return [lo + 2 * third, hi];
  }
  const MODS = () => ((root.DCC || {}).STAT_MODS) || [[300, 10], [200, 9], [150, 8], [100, 7], [50, 6], [20, 5], [10, 4], [6, 3], [3, 2], [1, 1]];
  const statMod = (v) => { if (root.Rules && root.Rules.statMod) return root.Rules.statMod(v); const s = Math.floor(v); for (const [min, m] of MODS()) if (s >= min) return m; return 0; };
  const SIZE_NUM = { Tiny: 1, Small: 2, Petite: 3, Medium: 4, Large: 5, Huge: 6, Colossal: 7, Gargantuan: 8 };
  const STAT_KEYS = ['str', 'int', 'con', 'dex', 'cha'];
  const STAT_OF = { s: 'str', i: 'int', c: 'con', d: 'dex', h: 'cha' };
  const slug = (s) => String(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // Spread points by weight, whole numbers, largest remainders first
  function spread(points, w) {
    const W = w.reduce((a, b) => a + b, 0) || 1; const raw = w.map((x) => (points * x) / W); const out = raw.map(Math.floor);
    let left = points - out.reduce((a, b) => a + b, 0);
    raw.map((x, i) => [x - Math.floor(x), w[i], i]).sort((a, b) => b[0] - a[0] || b[1] - a[1]).forEach(([, , i]) => { if (left > 0) { out[i]++; left--; } });
    return out;
  }
  const BUILT = 'built with the Core’s Mob rules (pp.270–273)';
  // One archetype, as a stat block for Floor f
  function build(T, p, a, f) {
    const kind = a.k || 'Mob'; const boss = /Boss/.test(kind);
    let L;
    if (boss) { const [lo, hi] = bossBand(f, kind); L = Math.round(lo + (hi - lo) * (a.p == null ? 0.5 : a.p)); }
    else { const [lo, hi] = mobRange(f); L = Math.max(1, Math.round(lo + (hi - lo) * a.p)); }
    const base = boss ? 5 : 1; const per = boss ? T50[kind][0] : 3;
    const pts = spread(per * L, a.w);
    const stats = {}; STAT_KEYS.forEach((k, i) => { stats[k] = base + pts[i]; });
    const mod = {}; STAT_KEYS.forEach((k) => { mod[k] = statMod(stats[k]); });
    const slots = boss ? T50[kind][1] + f : Math.min(L, 10);
    const dice = rowOfLevel(L)[2];
    const attacks = a.a.map(([name, st, die, type, range, lose, fx]) => {
      const m = st === '-' ? 0 : mod[STAT_OF[st]] || 0; const hitMod = st === '-' ? mod.dex : m;
      const n = Math.max(1, dice - (lose ? 1 : 0));
      return { name, toHit: `${10 + hitMod}+F`, dice: die ? `${n}d${die}${m ? '+' + m : ''}` : 'No damage', type: type || '', range, fx: fx || '' };
    });
    return {
      id: `th-${T.id}-${slug(a.n)}-${p.id}-f${f}`, name: a.n, kind, size: a.sz, sizeNum: SIZE_NUM[a.sz] || 4, type: a.ty,
      floor: f, page: null, book: 'House', ref: `House: ${T.name}`, built: BUILT, source: p.id, theme: T.id,
      level: L, surprise: `${10 + mod.int}+F`, evade: `${10 + mod.dex}+F`, move: a.mv, dr: Math.max(0, f + (a.dr || 0)),
      stats, hb: Array(slots).fill(Math.max(1, mod.con)), attacks, note: a.note || '',
    };
  }
  const themeRef = (T) => `House: ${T.name}`;

  // ---------- one-time registration: places, creatures for every Floor, artwork ----------
  const byId = {}; const placeOf = {};
  function register() {
    const Qd = Q(); const E = ENC(); const A = Art();
    E.mobs = E.mobs || []; E.npcs = E.npcs || [];
    TD().themes.forEach((T) => {
      byId[T.id] = T; const ref = themeRef(T);
      T.places.forEach((p) => {
        placeOf[p.id] = T.id;
        Qd.places[p.id] = {
          b: 'House', theme: T.id, themeName: T.name,
          zones: (p.zones || []).map((z) => [z[0], z[1], null, z[2], z[3]]),
          desc: p.desc, descNotes: p.notes || [], descRef: ref,
          hooks: (p.hooks || []).map((h) => [h, null]),
          tq: p.quest ? [Object.assign({ ref }, p.quest)] : [],
        };
        FLOORS.forEach((f) => {
          if (f === 1 && T.floor1) return; // Krampus!'s First Floor is its own data (gm/krampus-f1.js)
          (p.mobs || []).concat(p.boss ? [p.boss] : [], p.crawlers || []).forEach((a) => E.mobs.push(build(T, p, Object.assign({ k: (p.crawlers || []).includes(a) ? 'Crawler' : a.k }, a), f)));
          (p.npcs || []).forEach((n) => E.npcs.push({
            id: `th-${T.id}-${slug(n.n)}-${p.id}-f${f}`, floor: f, area: p.id, name: n.n, role: n.r, text: n.t,
            att: { k: n.a[0], text: n.a[1], ref, house: true }, wants: { text: n.w, ref, house: true }, ref, crawler: !!n.c, theme: T.id,
          }));
        });
        if (A) { A.PLACES[p.id] = p.art; if (p.zones) A.ZONES[p.id] = p.zones.map((z) => z[4]); }
      });
      T.fixed.forEach((x) => { placeOf[x.id] = T.id; if (A) A.PLACES[x.id] = x.art; });
      const V = T.floor1; if (!V) return;
      V.places.forEach((p) => { placeOf[p.id] = T.id; if (A) A.PLACES[p.id] = p.art; Qd.places[p.id] = { b: 'House', theme: T.id, themeName: T.name, zones: [], desc: p.desc, descNotes: p.notes, descRef: ref, hooks: p.hooks.map((h) => [h, null]), tq: [] }; });
      V.fixed.forEach((x) => { placeOf[x.id] = T.id; if (A) A.PLACES[x.id] = x.art; });
      V.mobs.forEach((m) => E.mobs.push(m));
      V.npcs.forEach((n) => E.npcs.push({ id: `krf1-npc-${slug(n.n)}`, floor: 1, area: n.area, name: n.n, role: n.r, text: n.t, att: { k: n.a[0], text: n.a[1], ref, house: true }, wants: { text: n.w, ref, house: true }, ref, crawler: false, theme: T.id }));
    });
  }

  // ---------- the books' own Floors, kept so a Floor can go back to Canon ----------
  const canon = {};
  function snapshot() {
    const Qd = Q(); const H = Qd.house || {}; const A = Art();
    FLOORS.forEach((f) => {
      canon[f] = { map: Qd.maps[f], fixed: Qd.fixed[f], enc: ENC().floors[f], goals: (H.floorGoals || {})[f], items: (H.items || {})[f], peoples: ((H.npc || {}).peoples || {})[f], ground: A && A.GROUND ? A.GROUND[f] : null };
    });
  }

  const applied = {};
  const whyTabs = (T) => { const o = {}; ['mob', 'boss', 'npc', 'crawler'].forEach((k) => { o[k] = { label: `House: ${T.name}`, rows: T.why[k] }; }); return o; };
  function apply(f, id) {
    const Qd = Q(); const H = Qd.house || {}; const A = Art();
    const T0 = byId[id] || null; const c = canon[f]; if (!c) return;
    const T = T0 && f === 1 && T0.floor1 ? Object.assign({}, T0, T0.floor1) : T0;
    if (!T) {
      Qd.maps[f] = c.map; Qd.fixed[f] = c.fixed; ENC().floors[f] = c.enc;
      if (H.floorGoals) H.floorGoals[f] = c.goals; if (H.items) H.items[f] = c.items; if (H.npc && H.npc.peoples) H.npc.peoples[f] = c.peoples;
      if (A && A.GROUND) A.GROUND[f] = c.ground;
      applied[f] = 'canon';
    } else {
      const ref = themeRef(T);
      Qd.maps[f] = {
        style: 'hall', theme: T.id, themeName: T.name, house: true, color: T.look.color, cols: T.cols, rows: T.rows,
        nodes: T.nodes, links: T.links, note: T.mapNote, desc: T.desc, notes: T.notes, descRef: ref, look: T.look,
        ground: { name: T.ground.name, on: T.ground.on, per: 'hour', why: T.ground.why }, miles: T.miles, wayArea: T.wayArea, zonesGeneric: T.zonesGeneric,
        glow: (T.fixed.find((x) => x.kind === 'Boss room') || {}).id || null,
      };
      Qd.fixed[f] = T.fixed.map((x) => ({ id: x.id, name: x.name, kind: x.kind, text: x.text, ref, desc: x.desc, notes: x.notes || [], descRef: ref, safe: !!x.safe, stairs: !!x.stairs, area: x.area || null }));
      ENC().floors[f] = {
        name: T.floorName, ref, text: T.text, theme: T.id,
        areas: T.places.map((p) => ({ id: p.id, name: p.name, kind: p.kind, kw: p.kw || '', ref, text: p.text, src: p.id, theme: T.id, why: whyTabs(T) })),
      };
      if (H.floorGoals) H.floorGoals[f] = T.goals; if (H.items) H.items[f] = T.items; if (H.npc && H.npc.peoples) H.npc.peoples[f] = T.peoples;
      if (A && A.GROUND) A.GROUND[f] = T.look.ground;
      applied[f] = T.id;
    }
    if (root.GMTravel && root.GMTravel.clearCache) root.GMTravel.clearCache();
  }
  // Make the data match a { floor: themeId } map (the Map tab's saved choices)
  function ensure(choice) {
    FLOORS.forEach((f) => { const want = byId[(choice || {})[f]] ? choice[f] : 'canon'; if ((applied[f] || 'canon') !== want) apply(f, want); });
  }

  // ---------- what the rest of the console asks ----------
  const of = (f) => applied[f] || 'canon';
  const def = (f) => byId[of(f)] || null;
  const list = () => [{ id: 'canon', name: 'Canon (the books)', blurb: 'The Floor as the Atlas, Toolkit and Core describe it.' }].concat(TD().order.map((id) => byId[id]).filter(Boolean).map((T) => ({ id: T.id, name: T.name, blurb: T.blurb, boss: T.boss })));
  // The theme's own event table (House), for the map's Grinding event button
  function events(f) { const T = def(f); if (!T) return null; return { title: `${T.name}: event`, ref: `House: ${T.name}`, d: T.events.length, rows: T.events }; }
  const themeOfPlace = (id) => placeOf[id] || null;

  register(); snapshot();
  root.GMThemes = { list, of, def, apply, ensure, events, themeOfPlace, build, bossBand, mobRange, BUILT, FLOORS, get: (id) => byId[id] || null };
})(window);
