/* Crawler HUD — GM console: the Map (hud-v45; a House theme per Floor since hud-v51). The place a session runs from.
 * Each Floor is a schematic map (House layout; the books describe each Floor but this isn't their art):
 *   Floors 1–2  hallways joining Neighborhoods, saferooms, the stairwell and special rooms (Atlas pp.10–18)
 *   Floor 3     the Over City's Neighborhoods and Quest sites around the liminal spaces (Core pp.266, 331)
 *   Floor 4     the Iron Tangle's lines and stations (Core pp.426–429)
 *   Floor 5     one bubble: Land, Sea, Air and Subterranean quadrants with their castles (Core p.523)
 * It's drawn wide on a computer and turned on its side on a phone. Tap a place to go inside: its quarters
 * from the books (or a Quest's stage locations) become a map of their own.
 * Everything rolled here is pinned as a dot, the way the HUD's minimap shows them (Atlas p.6, Core p.17):
 * red = hostile Mobs and Bosses, white = NPCs, blue = crawlers. Tap a dot for its card, its fight and its loot.
 * Quests are pinned to their place, with their stages on the quarters. Tokens show where the party is.
 * Kept on this device and, when connected, in the campaign (settings.map).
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
  const Q = () => root.QUEST_DATA || { maps: {}, fixed: {}, places: {} };
  const ENC = () => root.ENC_DATA || { floors: {} };
  const Enc = () => root.GMEnc;
  const Qst = () => root.GMQuest;
  const $ = (s) => document.querySelector(s);
  const rint = (n) => Math.floor(Math.random() * n);
  const pick = (l) => (l && l.length ? l[rint(l.length)] : null);

  const TOK_COLORS = ['#F2C94C', '#4FC3F7', '#FF8A80', '#9BE81A', '#D63AF9', '#FF9F1C', '#7FD3FF', '#3DDC84'];
  const KIND_COLOR = { hood: '#43C6F7', quest: '#F8C008', hall: '#9AA8B8', stairs: '#7FD3FF', safe: '#6FD872', guild: '#B48CFF', reward: '#FF9F1C', boss: '#FF5A4F', path: '#9AA8B8', club: '#D63AF9', station: '#E6EEF5', abyss: '#FF5A4F', fog: '#9AA8B8' };
  const DOT_COLOR = { mob: '#FF5A4F', boss: '#FF5A4F', npc: '#F2F5F8', crawler: '#43C6F7' };
  const DOT_NAME = { mob: 'Mobs', boss: 'Boss', npc: 'NPC', crawler: 'Crawler' };
  const STATUS = [['', 'Unexplored'], ['visited', 'Visited'], ['cleared', 'Cleared']];
  const STRENGTHS = ['Weak', 'Moderate', 'Strong', 'Overwhelming'];
  const MAX_DOTS = 150;

  const BLANK = () => ({ floor: null, open: {}, sel: {}, zone: null, dot: null, tokens: [], pick: null, places: {}, castles: {}, dots: [], log: [], res: null, at: 0, pace: 'Normal', rough: false, travel: {}, trip: null, time: {}, themes: {}, stash: {} });
  const S = { m: Object.assign(BLANK(), LS.get('gm.map', {})) };
  if (!Array.isArray(S.m.dots)) S.m.dots = [];
  // Everything that happens goes in the Log (gm/log.js). The map's own travel log from before hud-v52 moves there once.
  const log = (k, t, m) => { if (root.GMLog) root.GMLog.add(k, t, m); };
  if (Array.isArray(S.m.log) && S.m.log.length && root.GMLog && !root.GMLog.state.l.entries.length) {
    S.m.log.slice().reverse().forEach((l) => { const e = root.GMLog.add(/ theme: /.test(l.text) ? 'map' : 'travel', l.text, { f: num((/Floor (\d+)/.exec(l.text) || [])[1], 1) }); e.at = num(l.at, e.at); });
    S.m.log = []; LS.set('gm.map', S.m);
  }
  // House themes per Floor (gm/themes.js): the saved choices go into the data before anything reads it
  const Th = () => root.GMThemes;
  const themesNow = () => { if (root.KRAMPUS_F1) root.KRAMPUS_F1.cleanMap(S.m); if (Th()) Th().ensure(S.m.themes || {}); };
  themesNow();
  let pushT = null;
  function save() {
    S.m.at = Date.now(); LS.set('gm.map', S.m);
    if (!connected() || !api().saveCampaign) return;
    clearTimeout(pushT);
    pushT = setTimeout(() => { const m = copy(S.m); delete m.res; api().saveCampaign({ settings: Object.assign({}, api().settings(), { map: m }) }).catch(() => {}); }, 800);
  }
  const render = () => { if (api().render) api().render(); };
  const tall = () => (root.innerWidth || 1024) < 760;

  // ---------- floors and places ----------
  const mapDef = (f) => (Q().maps || {})[f] || null;
  const floors = () => Object.keys(Q().maps || {}).map(Number).sort((a, b) => a - b);
  const curFloor = () => { const f = num(S.m.floor || (api().floor ? api().floor() : 1), 1); const l = floors(); return l.includes(f) ? f : l[0] || 1; };
  const areaDef = (f, id) => (((ENC().floors || {})[f] || {}).areas || []).find((a) => a.id === id) || null;
  const fixedDef = (f, id) => ((Q().fixed || {})[f] || []).find((x) => x.id === id) || null;
  const railDef = (f, id) => ((mapDef(f) || {}).rails || []).find((r) => r.id === id) || null;
  const FIXED_KIND = { Stairwell: 'stairs', Saferoom: 'safe', Guild: 'guild', 'Reward Room': 'reward', 'Boss room': 'boss', 'Between places': 'path', Club: 'club', Station: 'station', 'End of the Line': 'abyss', 'Between bubbles': 'fog' };
  // Everything the map knows about one spot
  function node(f, id) {
    const a = areaDef(f, id);
    if (a) {
      const p = (Q().places || {})[id] || {};
      return { id, name: a.name, kind: a.kind || 'Area', kw: a.kw || '', icon: a.kind === 'Quest' ? 'quest' : a.kind === 'Neighborhood' ? ((mapDef(f) || {}).style === 'rail' ? 'station' : 'hood') : 'hall', text: a.text, desc: p.desc, notes: p.descNotes || [], ref: p.descRef || a.ref, textRef: a.ref, area: id, zones: p.zones || [], quad: p.quad, quadHouse: p.quadHouse, castle: p.castle, book: p.b, theme: a.theme || null };
    }
    const x = fixedDef(f, id);
    if (x) return { id, name: x.name, kind: x.kind, icon: FIXED_KIND[x.kind] || 'path', text: x.text, desc: x.desc, notes: x.notes || [], ref: x.descRef || x.ref, textRef: x.ref, area: x.area || null, safe: !!x.safe, noMobs: !!x.noMobs, stairs: !!x.stairs, zones: [] };
    return null;
  }
  const hasInside = (n) => !!n && n.zones.length >= 2;
  const label = (f, id) => { const m = mapDef(f) || {}; const r = (m.nodes || []).find((x) => x[0] === id); return (r && r[3]) || (m.labels || {})[id] || ((railDef(f, id) || {}).label) || ((node(f, id) || {}).name) || id; };
  const nodeIds = (f) => {
    const m = mapDef(f) || {};
    if (m.style === 'bubble') return m.quads.reduce((a, q) => a.concat(q[1]), []).concat(m.outside || []);
    return (m.nodes || []).map((n) => n[0]).concat((m.rails || []).map((r) => r.id));
  };
  const key = (f, id) => `${f}:${id}`;
  const pl = (f, id) => S.m.places[key(f, id)] || {};
  const setPl = (f, id, patch) => { S.m.places[key(f, id)] = Object.assign({}, pl(f, id), patch); };
  const quadOf = (f, id) => (node(f, id) || {}).quad || null;

  // ---------- travel: time between squares and encounters to roll (gm/travel.js) ----------
  const Tr = () => root.GMTravel;
  const tset = () => S.m.travel || {};
  const pace = () => (Tr() && Tr().PACE[S.m.pace] ? S.m.pace : 'Normal');
  const legMin = (e) => Tr().edgeMin(e, tset(), pace(), !!S.m.rough);
  const tShort = (m) => Tr().fmtShort(m);
  const tLong = (m) => Tr().fmt(m);

  // ---------- tokens ----------
  function syncTokens() {
    const f = api().floor ? api().floor() : 1;
    if (connected() && api().party) {
      const party = api().party(); const ids = new Set(party.map((c) => 'c:' + c.id));
      S.m.tokens = S.m.tokens.filter((t) => !t.id.startsWith('c:') || ids.has(t.id));
      party.forEach((c) => {
        const t = S.m.tokens.find((x) => x.id === 'c:' + c.id);
        if (t) t.name = c.name || t.name; else S.m.tokens.push({ id: 'c:' + c.id, name: c.name || 'Crawler', floor: num(c.floor, f), place: null, zone: null });
      });
      if (party.length) S.m.tokens = S.m.tokens.filter((t) => t.id !== 'party');
    }
    if (!S.m.tokens.length) S.m.tokens.push({ id: 'party', name: 'Party', floor: f, place: null, zone: null });
  }
  const tokColor = (t) => TOK_COLORS[Math.max(0, S.m.tokens.indexOf(t)) % TOK_COLORS.length];
  const picked = () => { const all = S.m.tokens.map((t) => t.id); return Array.isArray(S.m.pick) ? S.m.pick.filter((id) => all.includes(id)) : all; };
  const tokensAt = (f, id, zone) => S.m.tokens.filter((t) => t.floor === f && t.place === id && (zone === undefined || t.zone === zone));
  // Where most of the party is: what the Quests tab uses as "here"
  function here() {
    syncTokens();
    const placed = S.m.tokens.filter((t) => t.place); if (!placed.length) return null;
    const count = {}; placed.forEach((t) => { const k = key(t.floor, t.place); count[k] = (count[k] || 0) + 1; });
    const best = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    const t = placed.find((x) => key(x.floor, x.place) === best); const n = node(t.floor, t.place);
    return { floor: t.floor, area: n && n.area && n.area !== 'any' ? n.area : null, place: t.place, zone: t.zone, name: n ? n.name : t.place };
  }

  // ---------- dots (the minimap's colored dots) ----------
  const dotsAt = (f, id, zone) => S.m.dots.filter((d) => d.floor === f && d.place === id && (zone === undefined || d.zone === zone));
  const liveDots = (list) => list.filter((d) => d.st !== 'down');
  const dotName = (d) => { const w = d.enc && d.enc.who && d.enc.who[0]; return w ? `${w.name}${w.count > 1 ? ' ×' + w.count : ''}` : DOT_NAME[d.kind] || 'Encounter'; };
  const questsAt = (f, n) => (Qst() && n && n.area ? Qst().openAt(f, n.area) : []);
  function addDot(f, placeId, zone, enc) {
    const d = { id: enc.id, floor: f, place: placeId, zone: zone || null, kind: enc.kind, enc, st: 'active', at: Date.now() };
    if (zone) enc.zone = zone;
    S.m.dots.push(d);
    if (S.m.dots.length > MAX_DOTS) { const old = S.m.dots.filter((x) => x.st === 'down').sort((a, b) => a.at - b.at)[0] || S.m.dots[0]; S.m.dots = S.m.dots.filter((x) => x !== old); }
    return d;
  }
  // Size of the group: the crawlers standing there when connected, else the party size in the roll row
  function sizeHere(f, id) {
    const chars = tokensAt(f, id).filter((t) => t.id.startsWith('c:')).length;
    if (connected() && chars) return chars;
    const e = Enc() ? Enc().state : null; return (e && e.opts.size) || (connected() && api().party ? api().party().length : 0) || 4;
  }
  const strength = () => (GMx().enc && GMx().enc.strength) || 'Moderate';
  function rollDot(f, id, kind, zone) {
    const n = node(f, id); if (!Enc() || !n) return null;
    if ((n.safe || n.noMobs) && (kind === 'mob' || kind === 'boss')) return null;
    if (n.safe && kind === 'crawler') return null;
    const area = n.area || 'any';
    if (kind !== 'npc' && !Enc().pool(f, area, kind).length) return null;
    const z = zone || (n.zones.length ? pick(n.zones)[0] : null);
    const e = Enc().gen({ floor: f, area, kind, size: sizeHere(f, id), strength: strength(), zone: z });
    if (!e.who.length) return null;
    return addDot(f, id, z, e);
  }

  // ---------- a trip: who moves, from where, how long, and what to roll ----------
  const moversNow = () => { const ids = picked(); return S.m.tokens.filter((t) => ids.includes(t.id)); };
  // Where the movers are: the spot most of them share
  function originOf(movers) {
    const placed = movers.filter((t) => t.place); if (!placed.length) return null;
    const c = {}; const k = (t) => `${key(t.floor, t.place)}|${t.zone || ''}`;
    placed.forEach((t) => { c[k(t)] = (c[k(t)] || 0) + 1; });
    const best = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; const t = placed.find((x) => k(x) === best);
    return { floor: t.floor, place: t.place, zone: t.zone || null, split: Object.keys(c).length > 1 || placed.length < movers.length };
  }
  function insideLeg(f, n, fromZ, toZ) {
    const mi = Tr().insideMi(f, n, tset());
    return { kind: 'walk', inside: true, a: fromZ, b: toZ, mi, min: legMin({ kind: 'walk', mi }) };
  }
  const allCastles = () => ['Land', 'Air', 'Sea', 'Subterranean'].every((q) => S.m.castles[q]);
  // Everything about moving the picked tokens to this square, before they go
  function plan(f, id, z) {
    const T = Tr(); const n = node(f, id); if (!T || !n) return null;
    const movers = moversNow(); const o = originOf(movers);
    const p = { f, id, z: z || null, from: o, legs: [], min: 0, checks: [], warn: [], notes: [], state: 'go' };
    if (!movers.length) p.state = 'nobody';
    else if (!o) p.state = 'unplaced';
    else if (o.floor !== f) p.state = 'floor';
    else if (o.place === id) {
      if (z && o.zone !== z) p.legs.push(insideLeg(f, n, o.zone, z));
      else p.state = 'here';
    } else {
      const r = T.route(f, o.place, id, tset(), pace(), !!S.m.rough, nodeIds(f).filter((x) => (node(f, x) || {}).kind === 'Boss room'));
      if (!r || !r.ok) p.state = 'noroute';
      else { p.legs = r.legs; if (z) p.legs.push(insideLeg(f, n, null, z)); }
    }
    p.min = p.legs.reduce((t, l) => t + l.min, 0);
    p.checks = T.checks(f, p.legs);
    const walk = p.legs.filter((l) => l.kind !== 'train' && l.kind !== 'board').reduce((t, l) => t + l.min, 0);
    // The Fifth Floor's castles (Core p.523)
    p.legs.forEach((l) => {
      if (l.cross) { const q1 = quadOf(f, l.a); if (q1 && !S.m.castles[q1]) p.warn.push(`This crosses out of the ${q1} quadrant. By the book, crawlers can’t leave it until its castle falls (Core p.523).`); }
      if (l.lacuna && !allCastles()) p.warn.push('Crawlers can only leave the bubble for the Lacuna once all four castles have fallen (Core p.523).');
    });
    p.warn = p.warn.filter((w, i) => p.warn.indexOf(w) === i);
    if (p.legs.some((l) => l.lacuna)) p.notes.push('Flying is the easiest way across the Lacuna; mounts and vehicles work too. Finding a particular bubble takes even longer (Core p.524).');
    if (p.legs.some((l) => l.kind === 'train')) p.notes.push('Train time doesn’t change with pace. Walking the service tunnels between stations (Core p.428) is your call; getting caught on the tracks costs 1d2 hours (Core Table 85, p.426).');
    if (walk > 600) p.warn.push(`That’s more than a day’s travel (10 hours of the 30-hour day). Past 10 hours, each crawler makes an Unopposed Endurance Check every 2 more hours or gains a level of Fatigue (Core p.71).`);
    const st = pl(f, id);
    p.arr = p.state === 'here' ? null : T.arrival({ node: n, floor: f, id, zone: z || null, status: st.st || '', zoneSeen: !!(z && (st.zs || {})[z]), hasMobs: !!pool(f, n, 'mob') });
    // The places passed on the way: where wandering Mobs come from when they leave home
    p.areas = [o && o.floor === f ? o.place : null].concat(p.legs.map((l) => (l.inside ? null : l.b))).filter(Boolean)
      .map((pid) => (node(f, pid) || {}).area).filter((a) => a && a !== 'any' && Enc() && Enc().pool(f, a, 'mob').length);
    return p;
  }
  // One thing met on a trip, pinned to the map like any other roll
  function meetDot(f, placeId, zone, ground, die, str, t) {
    if (!Enc()) return null;
    const T = Tr(); let kind = T.meet(die)[1];
    let area = ground === 'arrive' ? (node(f, t.id) || {}).area || 'any'
      : ground === 'hall' ? ((mapDef(f) || {}).wayArea && areaDef(f, mapDef(f).wayArea) ? mapDef(f).wayArea : areaDef(f, `hallways-${f}`) ? `hallways-${f}` : 'any')
        : ground === 'train' ? (areaDef(f, 'training-day') ? 'training-day' : 'any')
          : ground === 'lacuna' ? 'any' : (pick(t.areas || []) || 'any');
    if (kind === 'crawler' && !Enc().pool(f, area, 'crawler').length) kind = 'mob';
    if (kind === 'mob' && !Enc().pool(f, area, 'mob').length) area = 'any';
    // A place with quarters: met at its edge, so in its first quarter
    const pn = node(f, placeId); if (!zone && pn && pn.zones.length) zone = pn.zones[0][0];
    const e = Enc().gen({ floor: f, area, kind, size: sizeHere(f, placeId), strength: str, zone: zone || undefined });
    if (!e.who.length) return null;
    e.via = ground === 'arrive' ? 'On arrival' : `On the way: ${(T.groundOf ? T.groundOf(f, ground) : T.GROUND[ground]) ? (T.groundOf ? T.groundOf(f, ground) : T.GROUND[ground]).name : 'between places'}`;
    return addDot(f, placeId, zone, e);
  }
  function rollTrip() {
    const t = S.m.trip; if (!t || t.rolled || !Enc()) return;
    const T = Tr(); const f = t.f; const res = [];
    const dest = node(f, t.id);
    // Met on the way, but the party ended up somewhere safe: pin it where they came from
    const wayAt = dest && (dest.safe || dest.noMobs) && t.prev ? t.prev : t.id;
    const wayZone = wayAt === t.id ? t.z : null;
    const met = (row, ground, str, at, zone) => { const m = 1 + rint(6); const d = meetDot(f, at, zone, ground, m, str, t); return Object.assign(row, { m, meet: T.meet(m)[2], dot: d ? d.id : null, name: d ? dotName(d) : null }); };
    (t.checks || []).forEach((c) => { for (let i = 0; i < c.n; i++) { const r = 1 + rint(6); const row = { k: 'way', ground: c.kind, r, on: c.on, hit: r <= c.on }; res.push(row.hit ? met(row, c.kind, 'Weak', wayAt, wayZone) : row); } });
    const a = t.arr;
    if (a && a.n) res.push(met({ k: 'arrive', hit: true }, 'arrive', a.strength || strength(), t.id, t.z));
    else if (a && a.check) { const r = 1 + rint(6); const row = { k: 'arrive', r, on: a.on, hit: r <= a.on }; res.push(row.hit ? met(row, a.ground || 'arrive', a.strength || (a.ground ? 'Weak' : strength()), t.id, t.z) : row); }
    else if (a && a.boss) { const d = rollDot(f, t.id, 'boss', t.z); res.push({ k: 'arrive', hit: true, boss: true, dot: d ? d.id : null, name: d ? dotName(d) : null }); }
    t.res = res; t.rolled = true;
    const first = res.find((x) => x.dot); if (first) { S.m.dot = first.dot; const d = S.m.dots.find((x) => x.id === first.dot); if (d && Enc()) { Enc().state.cur = d.enc; LS.set('gm.encCur', d.enc); } }
  }

  // ---------- drawing helpers ----------
  const Art = () => root.GMMapArt;
  const ICONS = {
    hood: '<path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"/>',
    quest: '<path d="M12 2 4 6v6c0 5 3.5 8.5 8 10 4.5-1.5 8-5 8-10V6zM12 8v5M12 16v.5"/>',
    hall: '<path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M3 21h18M14 12h.5"/>',
    stairs: '<path d="M3 20h5v-5h5v-5h5V5h3"/>',
    safe: '<path d="M3 18V8M3 14h18v4M21 18v-4a3 3 0 0 0-3-3h-7v3M7 11.5h.5"/>',
    guild: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5"/>',
    reward: '<path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0"/>',
    boss: '<path d="M12 3a8 8 0 0 0-8 8c0 3 1.5 5 4 6v3h8v-3c2.5-1 4-3 4-6a8 8 0 0 0-8-8zM9 12h.5M15 12h.5M10 20v-2M14 20v-2"/>',
    path: '<path d="M5 19c4 0 4-6 7-6s3-6 7-6M5 19h.5M19 7h.5"/>',
    club: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
    station: '<path d="M6 4h12a2 2 0 0 1 2 2v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2zM4 11h16M8 21l2-3M16 21l-2-3M8 15h.5M16 15h.5"/>',
    abyss: '<path d="M12 12a1 1 0 1 1 1-1 3 3 0 1 1-3 3 5 5 0 1 1 5-5 7 7 0 1 1-7 7"/>',
    fog: '<path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z"/>',
    castle: '<path d="M4 21V9l2 1V6l2 1V5h8v2l2-1v4l2-1v12zM10 21v-4h4v4"/>',
  };
  const defs = () => `<defs>${Object.keys(ICONS).map((k) => `<symbol id="mi-${k}" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</g></symbol>`).join('')}
    <pattern id="m-fog" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#0A1016"/><line x1="0" y1="0" x2="0" y2="8" stroke="#1C2A38" stroke-width="3"/></pattern>
    <filter id="m-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>${Art() ? Art().defs() : ''}</defs>`;
  const wrap = (s, n, max) => { const out = []; let line = ''; String(s || '').split(' ').forEach((w) => { if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); }); if (line) out.push(line); if (max && out.length > max) { let last = out.slice(max - 1).join(' '); if (last.length > n) last = last.slice(0, Math.max(1, n - 1)).trimEnd() + '…'; out.length = max - 1; out.push(last); } return out; };
  const textBlock = (lines, x, y, cls, anchor, lh) => `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor || 'start'}">${lines.map((l, i) => `<tspan x="${x}" dy="${i ? lh || 15 : 0}">${esc(l)}</tspan>`).join('')}</text>`;
  const icon = (k, x, y, s, color) => `<use href="#mi-${k}" x="${x}" y="${y}" width="${s}" height="${s}" style="color:${color}"/>`;
  function tokenMarks(list, x, y) {
    return list.slice(0, 4).map((t, i) => `<g class="mtok"><circle class="mtok-ring" cx="${x - i * 20}" cy="${y}" r="13"/><circle cx="${x - i * 20}" cy="${y}" r="10" style="fill:${tokColor(t)}"/><text x="${x - i * 20}" y="${y + 4}" text-anchor="middle">${esc((t.name || '?')[0].toUpperCase())}</text></g>`).join('')
      + (list.length > 4 ? `<text class="mtok-more" x="${x - 4 * 20}" y="${y + 4}" text-anchor="middle">+${list.length - 4}</text>` : '');
  }
  const dotRow = (list, x, y, max) => list.slice(0, max).map((d, i) => `<circle class="mdot ${d.st === 'down' ? 'down' : ''}" cx="${x + i * 14}" cy="${y}" r="5.5" style="fill:${d.st === 'down' ? '#3A4756' : DOT_COLOR[d.kind]}"/>`).join('')
    + (list.length > max ? `<text class="mdot-more" x="${x + max * 14 - 2}" y="${y + 4}">+${list.length - max}</text>` : '');
  // A place on the Floor map: a room drawn with its own ground (terrain) and emblem, a name plate,
  // status, dots, party tokens and Quest marks
  function room(f, id, x, y, w, h) {
    const n = node(f, id); if (!n) return '';
    const st = pl(f, id); const toks = tokensAt(f, id); const dots = dotsAt(f, id); const qs = questsAt(f, n);
    const c = KIND_COLOR[n.icon] || '#9AA8B8';
    const fog = !st.st && !toks.length && !(n.stairs && st.stairs);
    const sel = (S.m.sel[f] || null) === id;
    const cls = ['mnode', fog ? 'fog' : '', st.st || '', sel ? 'is-sel' : '', toks.length ? 'is-here' : '', n.safe ? 'is-safe' : ''].join(' ');
    const lines = wrap(label(f, id), Math.floor((w - (hasInside(n) ? 26 : 14)) / (tall() ? 7.3 : 8.2)), 2);
    const PH = lines.length > 1 ? 40 : 27; const art = Art() ? Art().place(f, id, n.icon) : null;
    const es = Math.round(Math.min(h * 0.52, w * 0.42, 56));
    const live = liveDots(dots);
    return `<g class="${cls}" data-g="map-tap" data-k="${esc(id)}" role="button" tabindex="0" aria-label="${esc(n.name)}" transform="translate(${x - w / 2} ${y - h / 2})">
      <rect class="m-wall" x="-4" y="-4" width="${w + 8}" height="${h + 8}" rx="13"/>
      <rect class="m-terr" width="${w}" height="${h}" rx="10" style="fill:${art ? `url(#t-${art.t})` : '#16202B'}"/>
      ${art ? Art().emblem(art.e, w - es - 8, Math.max(8, (h - PH - es) / 2), es, art.a, 'm-emb') : ''}
      <rect class="m-shadeR" width="${w}" height="${h}" rx="10" fill="url(#m-shade)"/>
      ${fog ? `<rect class="m-fog" width="${w}" height="${h}" rx="10" fill="url(#m-fog)"/>` : ''}
      <rect class="m-room" width="${w}" height="${h}" rx="10"/>
      <rect class="m-band" width="${w}" height="5" rx="2.5" style="fill:${c}"/>
      <circle class="m-badge" cx="19" cy="22" r="13"/>${icon(n.icon, 10, 13, 18, c)}
      ${etaAt === id ? '' : (() => { const kw = ((tall() ? { 'Boss room': 'Boss', 'Reward room': 'Reward', 'End of line': 'End' }[kindWord(n)] : '') || kindWord(n)).toUpperCase() + (n.stairs && st.stairs ? ' ✓' : ''); return kw.length * (tall() ? 7.2 : 7.6) <= w - 44 ? `<text class="m-st" x="${w - 9}" y="22" text-anchor="end">${esc(kw)}</text>` : ''; })()}
      ${live.length ? `<rect class="m-dotbg" x="6" y="${h - PH - 24}" width="${Math.min(live.length, Math.max(2, Math.floor((w - 40) / 14))) * 14 + 10 + (live.length > Math.max(2, Math.floor((w - 40) / 14)) ? 22 : 0)}" height="18" rx="9"/>` : ''}
      ${dotRow(live, 16, h - PH - 15, Math.max(2, Math.floor((w - 40) / 14)))}
      <path class="m-plate" d="M0 ${h - PH}h${w}v${PH - 10}a10 10 0 0 1-10 10H10a10 10 0 0 1-10-10z"/>
      ${textBlock(lines, (hasInside(n) ? w / 2 - 6 : w / 2), h - PH + (lines.length > 1 ? 17 : 19), 'm-name', 'middle', 16)}
      ${hasInside(n) ? `<text class="m-in" x="${w - 10}" y="${h - PH / 2 + 7}" text-anchor="end">›</text>` : ''}
      ${st.st === 'cleared' ? `<text class="mck" x="${w - 12}" y="${h - PH - 10}" text-anchor="end">✓</text>` : ''}
      ${st.boss ? icon('boss', w - 30, 30, 18, '#FF8A80') : ''}
      ${qs.length ? `<g class="mq" transform="translate(-6 ${h / 2 - 9})"><rect width="18" height="18" rx="3" transform="rotate(45 9 9)"/><text x="9" y="14" text-anchor="middle">!</text></g>` : ''}
      ${tokenMarks(toks, w - 4, -4)}</g>`;
  }

  // ---------- the Floor map ----------
  // Time to the next square, on each hallway, road, rail or gap; the planned route glows
  const timePill = (x, y, txt, cls) => { const T = tall(); const w = txt.length * (T ? 6.2 : 7) + (T ? 11 : 15); const h = T ? 17 : 20;
    return `<g class="m-time ${cls || ''}" transform="translate(${Math.round(x)} ${Math.round(y)})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${h / 2}"/><text y="${T ? 4 : 4.5}" text-anchor="middle">${esc(txt)}</text></g>`; };
  // Points along a polyline, by distance (the Fourth Floor's rails)
  function polyTools(pts) {
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const proj = ([x, y]) => { let best = [Infinity, 0]; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1]; const [bx, by] = pts[i]; const L2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1; const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2)); const d = Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y); if (d < best[0]) best = [d, cum[i - 1] + t * Math.sqrt(L2)]; } return best[1]; };
    const at = (sv) => { for (let i = 1; i < pts.length; i++) { if (sv <= cum[i] || i === pts.length - 1) { const L = cum[i] - cum[i - 1] || 1; const t = Math.max(0, Math.min(1, (sv - cum[i - 1]) / L)); return { x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, y: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t, dx: (pts[i][0] - pts[i - 1][0]) / L, dy: (pts[i][1] - pts[i - 1][1]) / L }; } } return { x: pts[0][0], y: pts[0][1], dx: 1, dy: 0 }; };
    const between = (s1, s2) => { const [a, b] = s1 <= s2 ? [s1, s2] : [s2, s1]; const p0 = at(a); const p1 = at(b); return [[p0.x, p0.y]].concat(pts.filter((_, i) => cum[i] > a && cum[i] < b)).concat([[p1.x, p1.y]]); };
    return { proj, at, between };
  }
  // The trip the panel below would make, for the glow and the ETA
  function routeNow(f) {
    const id = S.m.sel[f]; if (!id || !Tr() || S.m.open[f]) return null;
    const p = plan(f, id, null); return p && p.state === 'go' && p.legs.length ? p : null;
  }
  const onRoute = (rp, e) => !!rp && rp.legs.some((l) => (l.a === e.a && l.b === e.b) || (l.a === e.b && l.b === e.a));
  let etaAt = null; // the square that shows how far away it is (its kind label makes room)
  function floorSVG(f) {
    const m = mapDef(f); if (!m) return '';
    const T = tall(); let W = 0; let H = 0; let body = '';
    const G = Tr() ? Tr().graph(f, tset()) : { edges: [], lines: {} };
    const rp = routeNow(f); const at = {}; let pills = ''; etaAt = rp ? S.m.sel[f] : null;
    if (m.style === 'hall' || m.style === 'ruin') {
      // Phones get the map on its side, unless it's already taller than wide (a House theme like Mountain Trek)
      const turn = T && m.cols > m.rows;
      const cols = turn ? m.rows : m.cols; const rows = turn ? m.cols : m.rows;
      const CW = T ? 128 : 188; const CH = T ? 128 : 140; const NW = T ? 104 : 140; const NH = T ? 98 : 104; const P = T ? 10 : 14;
      // The Over City gets its ruined skyline along the top
      const SKY = m.style === 'ruin' ? (T ? 54 : 74) : 0;
      const pos = (c, r) => { const [cc, rr] = turn ? [r, c] : [c, r]; return [P + cc * CW + CW / 2, SKY + P + rr * CH + CH / 2]; };
      const posOf = (id) => { const nd = m.nodes.find((x) => x[0] === id); return nd ? pos(nd[1], nd[2]) : [0, 0]; };
      W = P * 2 + cols * CW; H = SKY + P * 2 + rows * CH;
      body += Art() ? Art().ground(f, W, H, m.style === 'ruin' ? 0.5 : 0.7, m.look && m.look.ground) : '';
      // A House theme's scenery: snowfall, the mountain, the mall's skylights and meteor glow, hedges, junk, lights
      if (m.theme && Art() && Art().backdrop) body += Art().backdrop(m.look.backdrop, W, H, T, { glow: m.glow ? posOf(m.glow) : null });
      if (m.style === 'hall') body += m.links.map(([c1, r1, c2, r2]) => { const [a, b] = pos(c1, r1); const [c, d] = pos(c2, r2); return !Art() ? `<line class="mh" x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>` : m.theme && Art().link ? Art().link(m.look.link, a, b, c, d, m.color, T) : Art().corridor(a, b, c, d, m.color || '#3DDC84', T); }).join('');
      else {
        const [hx, hy] = posOf(m.hub);
        if (Art()) body += Art().skyline(W, SKY + 26);
        // Roads through the liminal spaces: the outer places are reached through their row's inner one
        const roads = G.edges.length ? G.edges : m.nodes.filter((x) => x[0] !== m.hub).map((x) => ({ a: m.hub, b: x[0] }));
        body += roads.map((e) => { const [x1, y1] = posOf(e.a); const [x2, y2] = posOf(e.b); return Art() ? Art().road(x1, y1, x2, y2, T) : `<line class="mr" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }).join('');
        body += `<circle class="m-plaza" cx="${hx}" cy="${hy}" r="${T ? 66 : 84}"/>`;
      }
      if (rp) body += rp.legs.filter((l) => !l.inside).map((l) => { const [x1, y1] = posOf(l.a); const [x2, y2] = posOf(l.b); return `<line class="m-route" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }).join('');
      if (Art()) body += Art().vignette(W, H);
      body += m.nodes.map(([id, c, r]) => { const [x, y] = pos(c, r); at[id] = [x, y, NW, NH]; return room(f, id, x, y, NW, NH); }).join('');
      pills = G.edges.map((e) => { const [x1, y1] = posOf(e.a); const [x2, y2] = posOf(e.b); return timePill((x1 + x2) / 2, (y1 + y2) / 2, tShort(legMin(e)), onRoute(rp, e) ? 'on' : ''); }).join('');
    } else if (m.style === 'rail') {
      const UX = 140; const UY = 112; const P = 52; const tl = T && m.tall;
      const pos = ([u, v]) => [P + u * UX, P + v * UY];
      const rPts = (r) => (tl ? tl.rails[r.id].pts : r.pts.map(pos)); const rAt = (r) => (tl ? tl.rails[r.id].at : pos(r.at));
      const nPos = (nd) => (tl ? tl.nodes[nd[0]].slice(0, 2) : pos([nd[1], nd[2]]));
      if (tl) { W = tl.w; H = tl.h; } else { const pts = m.rails.reduce((a, r) => a.concat(r.pts), []).concat(m.nodes.map((n) => [n[1], n[2]])).map(pos); W = Math.max(...pts.map((p) => p[0])) + 70; H = Math.max(...pts.map((p) => p[1])) + 64; }
      if (Art()) body += Art().ground(f, W, H, 0.55, 'cave') + Art().vignette(W, H) + m.rails.map((r) => Art().track(rPts(r), r.color)).join('');
      body += m.rails.map((r) => `<polyline class="mrl" points="${rPts(r).map((p) => p.join(',')).join(' ')}" style="stroke:${r.color}"/>`).join('');
      if (Art()) body += m.rails.map((r, i) => Art().train(rPts(r), r.color, [0.12, 0.7, 0.18, 0.62, 0.8][i % 5])).join('');
      // Each stretch between two stations, as a piece of its line's drawing
      const stPos = (id) => { const nd = m.nodes.find((x) => x[0] === id); return nd ? nPos(nd) : null; };
      const stretch = (e) => { const r = railDef(f, (e.seg || [])[0]); const a = stPos(e.a); const b = stPos(e.b); if (!r || !a || !b) return null; const pt = polyTools(rPts(r)); return { pt, s1: pt.proj(a), s2: pt.proj(b) }; };
      if (rp) body += rp.legs.filter((l) => l.kind === 'train').map((l) => { const sx = stretch(Object.assign({}, l, { seg: [l.line] })); return sx ? `<polyline class="m-route" points="${sx.pt.between(sx.s1, sx.s2).map((q) => q.map(Math.round).join(',')).join(' ')}"/>` : ''; }).join('');
      // Lit stations are islands in the dark (Core p.428); the Abyss is a hole
      if (Art()) body += m.nodes.map((nd) => { const [x, y] = nPos(nd); return nd[0] === 'abyss' ? Art().pit(x, y, 44) : Art().halo(x, y, T ? 38 : 50); }).join('');
      body += m.rails.map((r) => {
        const id = r.id; const n = node(f, id); const st = pl(f, id); const sel = (S.m.sel[f] || null) === id;
        const txt = T ? r.label.replace(' Line (cut off)', ' (cut off)') : r.label; const w = txt.length * 7.6 + 28;
        let [x, y] = rAt(r); x = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, x)); at[id] = [x, y, w, 30];
        const toks = tokensAt(f, id); const dots = liveDots(dotsAt(f, id)); const qs = questsAt(f, n);
        return `<g class="mnode mrail ${sel ? 'is-sel' : ''} ${st.st || ''} ${toks.length ? 'is-here' : ''}" data-g="map-tap" data-k="${esc(id)}" role="button" tabindex="0" aria-label="${esc(r.label)}" transform="translate(${x - w / 2} ${y - 15})">
          <rect class="m-pill" width="${w}" height="30" rx="15" style="stroke:${r.color}"/><text class="m-pt" x="${w / 2}" y="20" text-anchor="middle">${esc(txt)}</text>
          ${dots.length ? dotRow(dots, w / 2 - (Math.min(dots.length, 5) - 1) * 7, 40, 5) : ''}${qs.length ? `<g class="mq" transform="translate(-10 6)"><rect width="18" height="18" rx="3" transform="rotate(45 9 9)"/><text x="9" y="14" text-anchor="middle">!</text></g>` : ''}${tokenMarks(toks, w + 6, 0)}</g>`;
      }).join('');
      body += m.nodes.map((nd) => {
        const [id, , , lab] = nd; const n = node(f, id); const st = pl(f, id); const sel = (S.m.sel[f] || null) === id; const [x, y] = nPos(nd);
        const toks = tokensAt(f, id); const dots = liveDots(dotsAt(f, id)); const qs = questsAt(f, n); const c = KIND_COLOR[n.icon] || '#E6EEF5';
        const fog = !st.st && !toks.length && !(n.stairs && st.stairs);
        const lines = wrap(lab, T ? 11 : 15, 2); at[id] = [x, y, 52, 40];
        const off = tl ? tl.nodes[id].slice(2) : (m.wideLabel || {})[id] || [0, 36, 'middle'];
        const lx = off[0]; const anchor = off[2]; const ly = off[1] < 0 ? off[1] - (lines.length - 1) * 15 : anchor === 'middle' ? off[1] : off[1] - (lines.length - 1) * 7;
        return `<g class="mnode mstation ${fog ? 'fog' : ''} ${sel ? 'is-sel' : ''} ${st.st || ''} ${toks.length ? 'is-here' : ''}" data-g="map-tap" data-k="${esc(id)}" role="button" tabindex="0" aria-label="${esc(n.name)}" transform="translate(${x} ${y})">
          <rect class="m-plat" x="-26" y="-9" width="52" height="18" rx="4"/><circle class="m-stn" r="17"/>${Art() ? Art().emblem(Art().place(f, id, n.icon).e, -11, -11, 22, c) : icon(n.icon, -10, -10, 20, c)}
          ${textBlock(lines, lx, ly, 'm-sl', anchor, 15)}
          ${dots.length ? dotRow(dots, anchor === 'start' ? lx + 6 : anchor === 'end' ? lx - 6 - (Math.min(dots.length, 5) - 1) * 14 : -((Math.min(dots.length, 5) - 1) * 7), off[1] < 0 ? -30 : ly + lines.length * 15 + 2, 5) : ''}
          ${st.st === 'cleared' ? '<text class="mck" x="12" y="-10">✓</text>' : ''}${qs.length ? '<g class="mq" transform="translate(-30 -26)"><rect width="18" height="18" rx="3" transform="rotate(45 9 9)"/><text x="9" y="14" text-anchor="middle">!</text></g>' : ''}
          ${tokenMarks(toks, 18, -22)}</g>`;
      }).join('');
      // Ride times sit mid-stretch, or beside the line's name when that's there
      // Ride times sit along each stretch, clear of the lines' names and the stations
      const names = m.rails.map((r) => { const [x, y] = rAt(r); return [x, y, at[r.id] ? at[r.id][2] : 100]; });
      const PH = T ? 17 : 20; const boxes = names.map(([nx, ny, nw]) => [nx - nw / 2, ny - 15, nw, 30]).concat(m.nodes.map((nd) => { const [sx2, sy2] = nPos(nd); return [sx2 - 26, sy2 - 17, 52, 34]; }));
      const hits = (a, b) => a[0] < b[0] + b[2] + 2 && b[0] < a[0] + a[2] + 2 && a[1] < b[1] + b[3] + 2 && b[1] < a[1] + a[3] + 2;
      const clear = (x, y, w) => { const r = [x - w / 2, y - PH / 2, w, PH]; return r[0] >= 2 && r[0] + w <= W - 2 && !boxes.some((b) => hits(r, b)); };
      pills = G.edges.map((e) => {
        const sx = stretch(e); if (!sx) return '';
        const txt = tShort(legMin(e)); const w = txt.length * (T ? 6.2 : 7) + (T ? 11 : 15);
        let q = null;
        for (let k = 0; k <= 8 && !q; k++) for (const t of k ? [0.5 - k * 0.05, 0.5 + k * 0.05] : [0.5]) { const c = sx.pt.at(sx.s1 + (sx.s2 - sx.s1) * t); if (clear(c.x, c.y, w)) { q = c; break; } }
        if (!q) { const c = sx.pt.at((sx.s1 + sx.s2) / 2); let nx = -c.dy; let ny = c.dx; if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
          q = [30, -30, 46, -46].map((d) => ({ x: c.x + nx * d, y: c.y + ny * d })).find((o) => clear(o.x, o.y, w)) || { x: c.x + nx * 30, y: c.y + ny * 30 }; }
        boxes.push([q.x - w / 2, q.y - PH / 2, w, PH]);
        return timePill(q.x, q.y, txt, onRoute(rp, e) ? 'on' : '');
      }).join('');
    } else if (m.style === 'bubble') {
      const P = T ? 16 : 24; const QW = T ? 392 : 400; const QH = T ? 172 : 190; const G2 = T ? 12 : 14;
      W = T ? P * 2 + QW : P * 2 + QW * 2 + G2;
      const qpos = (i) => (T ? [P, P + i * (QH + G2)] : [P + (i % 2) * (QW + G2), P + Math.floor(i / 2) * (QH + G2)]);
      const qrows = T ? 4 : 2; const ly = P + qrows * (QH + G2); H = ly + 80 + P;
      if (Art()) body += Art().ground(f, W, H, 0.9, 'void') + Art().lacuna(W, ly, H - ly);
      body += `<rect class="mbub" x="4" y="4" width="${W - 8}" height="${ly - 4}" rx="${T ? 40 : 70}"/>`;
      body += `<path class="mbub-hi" d="M${T ? 10 : 14} ${T ? 120 : 160}Q${T ? 10 : 14} ${T ? 10 : 14} ${T ? 120 : 200} ${T ? 10 : 14}"/>`;
      body += m.quads.map(([q, ids], i) => {
        const [qx, qy] = qpos(i); const fallen = !!S.m.castles[q];
        const n = ids.length; const NW = Math.min(T ? 122 : 124, (QW - 24 - (n - 1) * 10) / n); const NH = T ? 92 : 98;
        const cy = qy + (T ? 108 : 116); const xs = ids.map((id, k) => qx + 12 + NW / 2 + k * (NW + 10) + (QW - 24 - n * NW - (n - 1) * 10) / 2);
        const row = ids.map((id, k) => { at[id] = [xs[k], cy, NW, NH]; return room(f, id, xs[k], cy, NW, NH); }).join('');
        // Time between next-door places, under the gap between them
        pills += G.edges.filter((e) => e.row && e.row[0] === i).map((e) => timePill((xs[e.row[1]] + xs[e.row[1] + 1]) / 2, cy + NH / 2 + (T ? 9 : 12), tShort(legMin(e)), onRoute(rp, e) ? 'on' : '')).join('');
        const qa = Art() ? Art().quad(q) : null;
        return `<g class="mquad ${fallen ? 'is-fallen' : ''}">${qa ? `<rect class="mq-terr" x="${qx}" y="${qy}" width="${QW}" height="${QH}" rx="14" style="fill:url(#t-${qa.t})"/>${Art().emblem(qa.e, qx + QW - 96, qy + QH - 92, 84, qa.a, 'm-emb')}<rect class="mq-shade" x="${qx}" y="${qy}" width="${QW}" height="${QH}" rx="14"/>` : ''}<rect class="mq-frame" x="${qx}" y="${qy}" width="${QW}" height="${QH}" rx="14"/><rect class="mq-plate" x="${qx + 8}" y="${qy + 9}" width="${q.length * 13 + 28}" height="28" rx="8"/><text class="mq-t" x="${qx + 20}" y="${qy + 29}">${esc(q)}</text>
          <g class="mq-castle" data-g="map-castle" data-k="${esc(q)}" role="button" tabindex="0" aria-label="${esc(q)} castle: ${fallen ? 'fallen' : 'standing'}" transform="translate(${qx + QW - 166} ${qy + 10})"><rect width="156" height="28" rx="14"/>${icon('castle', 10, 5, 18, fallen ? '#6FD872' : '#F2C94C')}<text x="34" y="19">${fallen ? 'Castle fallen' : 'Castle standing'}</text></g>${row}</g>`;
      }).join('');
      body += (m.outside || []).map((id) => { at[id] = [W / 2, ly + 40, T ? 220 : 260, 64]; return room(f, id, W / 2, ly + 40, T ? 220 : 260, 64); }).join('');
    }
    // How far the tapped square is from the party
    // Rooms show it inside, over their status; stations and lines above
    const sel = S.m.sel[f]; const eta = rp && at[sel] ? (() => { const [x, y, w, h] = at[sel]; const txt = `${tShort(rp.min)} away`; const room2 = m.style !== 'rail';
      const ew = txt.length * (T ? 6.2 : 7) + (T ? 11 : 15);
      return `<g class="m-eta">${timePill(room2 ? x + w / 2 - ew / 2 - 5 : x, room2 ? y - h / 2 + (T ? 20 : 22) : y - h / 2 - (railDef(f, sel) ? 4 : 8), txt, 'eta')}</g>`; })() : '';
    etaAt = null;
    return `<svg class="fmap fmap-${m.style} ${m.theme ? 'fmap-theme fmap-th-' + esc(m.theme) : ''} ${T ? 'is-tall' : ''}" viewBox="0 0 ${Math.round(W)} ${Math.round(H)}" role="img" aria-label="Floor ${f} map" style="--mc:${m.color || '#0098D8'}">${defs()}${body}${pills}${eta}</svg>`;
  }

  // ---------- inside a place: its quarters (or a Quest's stages) ----------
  function placeSVG(f, id) {
    const n = node(f, id); if (!n) return '';
    const T = tall(); const zones = n.zones.length ? n.zones : [['Inside', n.text || '', null]];
    const type = /Quest/.test(n.kind) ? 'path' : railDef(f, id) ? 'line' : zones.length >= 3 ? 'districts' : 'rooms';
    const W = T ? 340 : 820; const P = T ? 10 : 14; const c = KIND_COLOR[n.icon] || '#43C6F7';
    const k = zones.length; const qs = questsAt(f, n);
    const snake = !T && (type === 'districts' || (type === 'path' && k > 2));
    const gapX = type === 'path' ? 44 : T ? 12 : 14; const x0 = T && type === 'line' ? 44 : P; const y0 = !T && type === 'line' ? 64 : P;
    const BW = T ? W - x0 - P : snake ? (W - P * 2 - gapX) / 2 : (W - P * 2 - (k - 1) * gapX) / k;
    // What goes in each quarter: its description, then its dots as chips (as many rows as they need, up to four)
    const CH = T ? 7.2 : 7.8; const ROW = T ? 27 : 29;
    const info = zones.map((z) => {
      const name = z[0]; const dots = dotsAt(f, id).filter((d) => (n.zones.length ? d.zone === name : true));
      const descLines = wrap(z[1], Math.floor((BW - 28) / (T ? 6.5 : 7.3)), T ? 2 : 3);
      const top = (T ? 60 : 62) + descLines.length * (T ? 17 : 19) + (descLines.length ? 4 : 0);
      let x = 14; let row = 0; const chips = [];
      dots.forEach((d) => { const t = dotName(d); const w = Math.min(BW - 28, 26 + t.length * CH); if (x + w > BW - 12) { row++; x = 14; } if (row < 4) chips.push({ d, t, w, x, y: top + row * ROW }); x += w + 6; });
      const rows = chips.length ? chips[chips.length - 1].y - top + ROW : 0;
      return { z, name, dots, descLines, chips, h: Math.max(T ? 112 : 190, top + rows + 12) };
    });
    const boxes = [];
    if (T) { let y = P; info.forEach((it) => { boxes.push(Object.assign(it, { x: x0, y, w: BW })); y += it.h + (type === 'path' ? 34 : 12); }); }
    else if (snake) {
      let y = P;
      for (let r = 0; r * 2 < k; r++) {
        const pair = info.slice(r * 2, r * 2 + 2); const h = Math.max(...pair.map((x) => x.h));
        pair.forEach((it, j) => { const col = type === 'path' && r % 2 ? 1 - j : j; boxes.push(Object.assign(it, { x: P + col * (BW + gapX), y, w: BW, h })); });
        y += h + (type === 'path' ? 40 : P);
      }
    } else { const h = Math.max(...info.map((x) => x.h), type === 'line' && k > 3 ? 236 : 210); info.forEach((it, i) => boxes.push(Object.assign(it, { x: P + i * (BW + gapX), y: y0, w: BW, h }))); }
    const H = Math.max(...boxes.map((b) => b.y + b.h)) + P;
    let body = '';
    // The place's own ground shows between its quarters
    const pa = Art() ? Art().place(f, id, n.icon) : null;
    if (pa) body += Art().ground(f, W, H, 0.4, pa.t) + Art().vignette(W, H);
    if (type === 'line') {
      const lc = (railDef(f, id) || {}).color || c;
      const lp = T ? [[24, P + 20], [24, H - P - 20]] : [[P + 20, 34], [W - P - 20, 34]];
      if (Art()) body += Art().track(lp, lc);
      body += T ? `<line class="mrl" x1="24" y1="${P + 20}" x2="24" y2="${H - P - 20}" style="stroke:${lc}"/>` : `<line class="mrl" x1="${P + 20}" y1="34" x2="${W - P - 20}" y2="34" style="stroke:${lc}"/>`;
      if (Art()) body += Art().train(lp, lc, 0.08);
      body += boxes.map((b) => (T ? `<circle class="m-stop" cx="24" cy="${b.y + b.h / 2}" r="9"/>` : `<circle class="m-stop" cx="${b.x + b.w / 2}" cy="34" r="9"/>`)).join('');
    }
    // Arrows from each stage to the next, whichever way the next one sits
    if (type === 'path') body += boxes.slice(0, -1).map((b, i) => { const nb = boxes[i + 1];
      if (nb.y > b.y + b.h) { const x = T ? b.x + b.w / 2 : b.x + b.w / 2; return `<path class="m-arrow" d="M${x} ${b.y + b.h + 6} V${nb.y - 6} m-7 -8 l7 8 7 -8"/>`; }
      const y = b.y + Math.min(b.h, nb.h) / 2; return nb.x > b.x ? `<path class="m-arrow" d="M${b.x + b.w + 6} ${y} H${nb.x - 6} m-8 -7 l8 7 -8 7"/>` : `<path class="m-arrow" d="M${b.x - 6} ${y} H${nb.x + nb.w + 6} m8 -7 l-8 7 8 7"/>`; }).join('');
    body += boxes.map((b, i) => {
      const name = b.name; const sel = S.m.zone === name;
      const toks = tokensAt(f, id, n.zones.length ? name : null);
      const stages = []; qs.forEach((q) => (q.stages || []).forEach((st, si) => { if (st.z === name) stages.push({ q, si, now: si === Qst().stageNow(q) }); }));
      const chips = b.chips.map(({ d, t, w, x, y }) => `<g class="mchip ${d.st === 'down' ? 'down' : ''} ${S.m.dot === d.id ? 'is-sel' : ''}" data-g="dot-open" data-k="${esc(d.id)}" role="button" tabindex="0" aria-label="${esc(DOT_NAME[d.kind] + ': ' + t)}" transform="translate(${x} ${y})">
          <rect width="${w}" height="22" rx="11"/><circle cx="12" cy="11" r="5.5" style="fill:${d.st === 'down' ? '#3A4756' : DOT_COLOR[d.kind]}"/><text x="23" y="15.5">${esc(t.length > (w - 26) / CH ? t.slice(0, Math.max(1, Math.floor((w - 26) / CH) - 1)) + '…' : t)}</text></g>`).join('');
      const za = Art() ? Art().zone(id, i, f) : null; const es = Math.round(Math.min(b.h * 0.5, b.w * 0.34, 96));
      return `<g class="mzone ${sel ? 'is-sel' : ''} ${toks.length ? 'is-here' : ''}" data-g="map-zone" data-k="${esc(name)}" role="button" tabindex="0" aria-label="${esc(name)}" transform="translate(${b.x} ${b.y})">
        <rect class="m-wall" x="-4" y="-4" width="${b.w + 8}" height="${b.h + 8}" rx="15"/>
        <rect class="m-terr" width="${b.w}" height="${b.h}" rx="12" style="fill:${za ? `url(#t-${za.t})` : '#16202B'}"/>
        ${za ? Art().emblem(za.e, b.w - es - 12, b.h - es - 10, es, za.a, 'm-emb') : ''}
        <rect class="m-shadeT" width="${b.w}" height="${b.h}" rx="12" fill="url(#m-shade-top)"/>
        <rect class="m-room" width="${b.w}" height="${b.h}" rx="12"/><rect class="m-band" width="${b.w}" height="5" rx="2.5" style="fill:${c}"/>
        ${type === 'path' ? `<circle class="m-num" cx="24" cy="30" r="13"/><text class="m-numt" x="24" y="35" text-anchor="middle">${i + 1}</text>` : ''}
        <text class="m-zn" x="${type === 'path' ? 46 : 16}" y="36">${esc(wrap(name, Math.floor((b.w - (type === 'path' ? 120 : 90)) / (T ? 9.4 : 10.4)), 1)[0] || name)}</text>
        ${textBlock(b.descLines, 16, T ? 60 : 62, 'm-zd', 'start', T ? 17 : 19)}
        ${chips}${b.chips.length < b.dots.length ? `<text class="mdot-more" x="${b.w - 14}" y="${b.h - 10}" text-anchor="end">+${b.dots.length - b.chips.length} more</text>` : ''}
        ${stages.map((st, j) => `<g class="mstage ${st.now ? 'now' : ''}" transform="translate(${b.w - 30 - j * 30 - toks.length * 20} 14)"><title>${esc(st.q.title)}: stage ${st.si + 1}</title><rect width="22" height="22" rx="4" transform="rotate(45 11 11)"/><text x="11" y="16" text-anchor="middle">${st.now ? '!' : st.si + 1}</text></g>`).join('')}
        ${tokenMarks(toks, b.w - 14, -2)}</g>`;
    }).join('');
    return `<svg class="fmap fmap-in ${T ? 'is-tall' : ''}" viewBox="0 0 ${W} ${Math.round(H)}" role="img" aria-label="${esc(n.name)} map">${defs()}${body}</svg>`;
  }

  // ---------- the side panel ----------
  const PLACE_TABLE = { heavensworth: 't77', 'noir-town': 't78', 'ruined-snowtime': 't79', 'the-necropolis': 't80', 'hate-high': 't81', 'most-fowl-murder': 't82', 'a-shelf-on-an-elf': 't83', 'the-show-must-go-on': 't84' };
  const FLOOR_TABLE = { 3: 't76', 4: 't85', 5: 't95' };
  const coreT = (id) => (root.CORE_TABLES || []).find((t) => t.id === id) || null;
  const entryOf = (t, r) => { const k = Object.keys(t.map).find((s) => { const [a, b] = s.split('-').map(Number); return r >= a && r <= (b || a); }); const e = t.map[k]; return typeof e === 'string' ? e : `${e.skills ? 'Skills: ' + e.skills + '. ' : ''}${e.text}`; };
  const hasEvent = (f) => (Th() && Th().events(f) ? true : f <= 2 ? !!(GMx().TABLES && GMx().TABLES.grind) : !!coreT(FLOOR_TABLE[f]));
  function rollEvent(f, id) {
    const out = [];
    const te = Th() ? Th().events(f) : null;
    if (te) {
      const n = 1 + rint(te.d); out.push({ title: te.title, ref: te.ref, n, text: te.rows[n - 1], house: true });
      if (f <= 2 && GMx().TABLES && GMx().TABLES.grind) { const t = GMx().TABLES.grind; const n2 = 1 + rint(t.d); out.push({ title: 'Tutorial Floor grinding complication', ref: 'Toolkit Table 2, p.12', n: n2, text: t.entry(n2) }); }
      return out;
    }
    if (f <= 2) { const t = GMx().TABLES.grind; const n = 1 + rint(t.d); out.push({ title: 'Tutorial Floor grinding complication', ref: 'Toolkit Table 2, p.12', n, text: t.entry(n) }); return out; }
    const t = coreT(FLOOR_TABLE[f]); if (!t) return out;
    const n = 1 + rint(t.d); out.push({ title: t.title, ref: t.ref, n, text: entryOf(t, n) });
    const pt = coreT(PLACE_TABLE[id]);
    if (n <= 6 && pt) { const m2 = 1 + rint(pt.d); out.push({ title: pt.title, ref: pt.ref, n: m2, text: entryOf(pt, m2) }); }
    return out;
  }
  const pool = (f, n, k) => (Enc() && n ? Enc().pool(f, n.area || 'any', k).length : 0);
  function rollButtons(f, n) {
    const any = !n; const safe = n && n.safe; const noMobs = n && (n.safe || n.noMobs);
    const btn = (k, t, ok, cls) => `<button class="btn ${cls || 'dice'}" data-g="map-roll" data-k="${k}" ${ok ? '' : 'disabled title="Nothing of this kind here in the books"'}>${t}</button>`;
    const nn = n || { area: 'any' };
    return `<div class="map-rolls">${noMobs ? '' : btn('mob', 'Mobs', pool(f, nn, 'mob')) + btn('boss', 'Boss', pool(f, nn, 'boss'))}
      ${btn('npc', 'NPC', !!Enc())}${safe ? '' : btn('crawler', 'Crawler', pool(f, nn, 'crawler'))}
      ${btn('quest', 'Quest', !!Qst())}${hasEvent(f) ? btn('event', 'Grinding event', true) : ''}</div>`;
  }
  // One card per thing at a location: its stat block, Health Bar, attacks, attitude, wants and loot
  function dotCardHTML(d) {
    const e = d.enc; const down = d.st === 'down';
    const foes = api().foesHTML ? api().foesHTML(e.id) : '';
    const bar = `<div class="ld-bar"><span class="mdot-big" style="background:${down ? '#3A4756' : DOT_COLOR[d.kind]}"></span><b>${esc(DOT_NAME[d.kind])}${down ? (d.kind === 'npc' || d.kind === 'crawler' ? ' • dealt with' : ' • defeated') : ''}</b>
      <span class="sp"></span><button class="btn small ${down ? '' : 'good'}" data-g="dot-down" data-k="${esc(d.id)}">${down ? 'Back on the map' : d.kind === 'npc' || d.kind === 'crawler' ? 'Dealt with' : 'Defeated'}</button>
      <button class="btn small" data-g="dot-del" data-k="${esc(d.id)}" aria-label="Remove ${esc(dotName(d))} from the map">Remove</button></div>`;
    if (down) {
      return `<div class="loc-dot down ${S.m.dot === d.id ? 'is-sel' : ''}" id="dot-${esc(d.id)}" data-enc="${esc(d.id)}">${bar}
        <details><summary>${esc(dotName(d))}${d.zone ? ` <span class="muted small">in ${esc(d.zone)}</span>` : ''}</summary>${Enc().card(e, { embed: true, compact: true, id: 'enc-' + d.id })}</details></div>`;
    }
    return `<div class="loc-dot ${S.m.dot === d.id ? 'is-sel' : ''}" id="dot-${esc(d.id)}" data-enc="${esc(d.id)}">${bar}
      ${foes ? `<div class="map-fight">${foes}</div>` : ''}${Enc().card(e, { embed: true, compact: true, id: 'enc-' + d.id })}</div>`;
  }
  function resultHTML() {
    const r = S.m.res; if (!r) return '';
    if (r.type === 'quest' && Qst() && Qst().state.cur) return `<div class="map-res loc-q">${Qst().card(Qst().state.cur, { embed: true })}</div>`;
    if (r.type === 'event') return `<div class="map-res loc-ev stack"><div class="ld-bar"><b>Grinding event</b></div>${r.rows.map((x) => `<div class="result"><b>${esc(x.title)}: ${x.n}</b>${esc(x.text)} <span class="enc-src ${x.house ? 'house' : 'book'}">${esc(x.ref)}</span></div>`).join('')}
      ${connected() ? `${api().whoBar ? api().whoBar('Send to') : ''}<div class="btn-row"><button class="btn" data-g="map-ev-send" ${api().selIds().length ? '' : 'disabled'}>Send as a message</button></div>` : ''}</div>`;
    return '';
  }
  // ---------- the travel panel ----------
  const miTxt = (mi) => (mi === 0.25 ? '¼ mile' : mi === 0.5 ? '½ mile' : mi === 0.75 ? '¾ mile' : mi === 1 ? '1 mile' : `${+(+mi).toFixed(1)} miles`);
  const LEG_NAME = { hall: 'hallway', liminal: 'liminal spaces', open: 'overland', lacuna: 'the Lacuna', walk: 'on foot' };
  const placeName = (f, id) => (railDef(f, id) ? railDef(f, id).label : (node(f, id) || {}).name || label(f, id));
  function paceHTML() {
    const P = Tr().PACE[pace()];
    return `<div class="lt-pace"><div class="seg pace" role="group" aria-label="Travel pace (Core Table 5)">${['Fast', 'Normal', 'Slow'].map((k) => `<button data-g="map-pace" data-k="${k}" aria-pressed="${pace() === k}">${k}</button>`).join('')}</div>
      <button class="btn small ${S.m.rough ? 'on' : ''}" data-g="map-rough" aria-pressed="${!!S.m.rough}">Rough going ×2</button></div>
      <p class="hint" style="margin:0"><b>${pace()}:</b> ${P.mph} miles an hour. ${esc(P.fx)} <span class="enc-src book">${esc(Tr().PACE_REF)}</span>${S.m.rough ? ' <b>Rough going:</b> Difficult Terrain costs double, and darkness counts as Difficult Terrain (Core p.69).' : ''}</p>`;
  }
  function legRow(f, l) {
    if (l.inside) return `<li><span>${l.a ? `${esc(l.a)} → ` : 'Into '}${esc(l.b)}</span><span class="lt-d">${miTxt(l.mi)} inside • ${tLong(l.min)}</span></li>`;
    if (l.kind === 'board') return railDef(f, l.a) ? `<li><span>Get off at ${esc(placeName(f, l.b))}</span><span class="lt-d">on ${esc(placeName(f, l.a))}</span></li>` : `<li><span>Board ${esc(placeName(f, l.b))} at ${esc(placeName(f, l.a))}</span><span class="lt-d">wait for the train</span></li>`;
    if (l.kind === 'train') return `<li><span>${esc(placeName(f, l.a))} → ${esc(placeName(f, l.b))}</span><span class="lt-d">${esc(placeName(f, l.line))} • ${l.stops} stops • ${tLong(l.min)}</span></li>`;
    const m = mapDef(f) || {}; const lname = m.theme && l.kind === 'hall' && m.ground ? m.ground.name.replace(/^the /, '') : LEG_NAME[l.kind] || 'on foot';
    return `<li><span>${esc(placeName(f, l.a))} → ${esc(placeName(f, l.b))}</span><span class="lt-d">${esc(lname)} • ${miTxt(l.mi)} • ${tLong(l.min)}</span></li>`;
  }
  const HOUSE = '<span class="enc-src house" title="The books set no encounter rate; House rules built from the pages cited">House</span>';
  function countText(checks, a) {
    const n = (checks || []).reduce((t, c) => t + c.n, 0); const parts = [];
    if (n) parts.push(`${n} check${n === 1 ? '' : 's'} on the way`);
    if (a && a.n) parts.push(`${a.n} encounter on arrival`); else if (a && a.check) parts.push('1 check on arrival'); else if (a && a.boss) parts.push('the Boss on arrival');
    return parts.length ? parts.join(' + ') : 'nothing to roll';
  }
  function encList(p) {
    const T = Tr(); const out = [];
    p.checks.forEach((c) => out.push(`<li><b>On the way: ${c.n} check${c.n === 1 ? '' : 's'}</b>, one per ${esc(c.per)} through ${esc(c.name)}. Roll a d6 for each: <b>${T.onText(c.on)}</b> means they meet something. <span class="lt-why">${esc(c.why)}</span></li>`));
    if (!p.checks.length && p.state === 'go') out.push('<li><b>On the way: none.</b> They don’t leave the place.</li>');
    const a = p.arr;
    if (a) out.push(a.n ? `<li><b>On arrival: 1 encounter${a.strength ? ` (${esc(a.strength)})` : ''}.</b> <span class="lt-why">${esc(a.why)}</span></li>`
      : a.check ? `<li><b>On arrival: 1 check.</b> d6: <b>${T.onText(a.on)}</b> means something’s there. <span class="lt-why">${esc(a.why)}</span></li>`
        : a.boss ? `<li><b>On arrival: the Boss.</b> <span class="lt-why">${esc(a.why)}</span></li>` : `<li><b>On arrival: none.</b> <span class="lt-why">${esc(a.why)}</span></li>`);
    return `<div class="lt-enc"><div class="lt-enc-h"><span class="lbl">Encounters to roll</span> ${HOUSE}</div><div class="lt-count">${esc(countText(p.checks, a))}</div><ul>${out.join('')}</ul>
      <p class="hint" style="margin:0">A hit (d6, House): 1–4 Mobs, 5 another crawler, 6 an NPC. Mobs met on the way come Weak (Toolkit p.14); Table 3 sets how many.</p></div>`;
  }
  // After a move: the trip, what to roll, and what came of it
  function tripHTML(f, id) {
    const t = S.m.trip; if (!t || t.f !== f || t.id !== id) return '';
    const T = Tr(); const hrs = Math.round(t.min / 60);
    const clock = connected() && api().setClock && api().settings && api().settings().clock != null;
    const gName = (k) => ((T.groundOf ? T.groundOf(f, k) : T.GROUND[k]) || {}).name || '';
    const rows = (t.res || []).map((x) => `<li class="${x.hit ? 'hit' : ''}"><span>${x.k === 'way' ? `On the way (${esc(gName(x.ground))})` : 'On arrival'}${x.r ? `: d6 <b>${x.r}</b>${x.hit ? ' hit' : ', nothing'}` : ''}</span>${x.hit ? `<span>${x.boss ? 'The Boss' : `d6 ${x.m}: ${esc(x.meet || '')}`}${x.name ? ` → <button class="btn small" data-g="dot-open" data-k="${esc(x.dot)}">${esc(x.name)}</button>` : x.boss || x.m ? ' (nothing of that kind here in the books)' : ''}</span>` : ''}</li>`).join('');
    const met = (t.res || []).filter((x) => x.dot).length;
    return `<div class="lt-trip" id="map-trip"><div class="lt-trip-h"><b>Trip:</b> ${esc(t.who)}${t.from ? `, ${esc(t.from)} →` : ' →'} ${esc(placeName(f, id))}${t.z ? ` (${esc(t.z)})` : ''}${t.min ? ` • <b>${tLong(t.min)}</b> (${esc(t.pace)}${t.rough ? ', rough going' : ''})` : ''}</div>
      ${t.rolled ? `<ul class="lt-res">${rows || '<li>Nothing to roll.</li>'}</ul><p class="small" style="margin:0">${met ? `${met} encounter${met === 1 ? '' : 's'} on the map; tap one to run it.` : 'They got there without meeting anything.'}</p>`
        : `<p class="small" style="margin:0">Roll: <b>${esc(countText(t.checks, t.arr))}</b>.</p>`}
      <div class="btn-row">${t.rolled ? '' : `<button class="btn primary dice" data-g="map-trip-roll" ${countText(t.checks, t.arr) === 'nothing to roll' ? 'disabled' : ''}>Roll them</button>`}
        ${clock && hrs > 0 ? (t.clocked ? `<span class="enc-kind dim">Floor clock −${t.clocked} h</span>` : `<button class="btn" data-g="map-trip-clock">Take ${hrs} h off the Floor clock</button>`) : ''}
        <button class="btn small" data-g="map-trip-x">Done</button></div></div>`;
  }
  function travelHTML(f, id, z) {
    if (!Tr()) return partyHTML(f, id, z);
    const p = plan(f, id, z); if (!p) return partyHTML(f, id, z);
    const n = node(f, id) || {};
    const from = p.from ? `${placeName(f, p.from.place)}${p.from.zone ? ` (${p.from.zone})` : ''}` : '';
    let body = '';
    if (p.state === 'here') {
      const nb = Tr().neighbors(f, id, tset()).filter((e) => (node(f, e.to) || railDef(f, e.to)) && (!e.cross || S.m.castles[quadOf(f, id)]) && (!e.lacuna || allCastles()));
      body = `<p class="small" style="margin:0"><b>The party is here.</b> Tap another square to see how long it takes to get there.</p>
        ${nb.length ? `<div class="lt-nb"><span class="lbl">Next door</span>${nb.map((e) => `<button class="btn small" data-g="map-tap" data-k="${esc(e.to)}">${esc(placeName(f, e.to))} <b>${e.kind === 'board' ? (railDef(f, e.to) ? 'board' : 'get off') : tShort(legMin(e))}</b></button>`).join('')}</div>` : ''}
        ${hasInside(n) ? `<p class="hint" style="margin:0">Quarter to quarter inside: ${miTxt(Tr().insideMi(f, n, tset()))}, ${tLong(legMin({ kind: 'walk', mi: Tr().insideMi(f, n, tset()) }))} (House).</p>` : ''}`;
    } else {
      const head = p.state === 'go' ? `<div class="lt-time"><b class="lt-big">${tLong(p.min)}</b><span>${from ? `from ${esc(from)}` : ''}${p.from && p.from.split ? ' (where most of them are)' : ''}</span></div><ol class="lt-legs">${p.legs.map((l) => legRow(f, l)).join('')}</ol>`
        : p.state === 'unplaced' ? '<p class="small" style="margin:0"><b>The party isn’t on the map yet.</b> Moving them here starts the trip log; no travel time.</p>'
          : p.state === 'floor' ? `<p class="small" style="margin:0"><b>They’re on Floor ${p.from.floor}.</b> They arrive here by the stairs, so there’s no travel time on this map.</p>`
            : p.state === 'noroute' ? `<p class="small" style="margin:0"><b>No train on this map goes there.</b>${id === 'chartreuse-line' ? ' The Chartreuse Line was cut off (Core p.444).' : ''} How they get there is your call.</p>`
              : '<p class="small" style="margin:0">Pick who’s moving below.</p>';
      body = `${head}${p.warn.map((w) => `<div class="map-warn small">${esc(w)}</div>`).join('')}${p.notes.map((w) => `<p class="hint" style="margin:0">${esc(w)}</p>`).join('')}${p.state === 'nobody' ? '' : encList(p)}`;
    }
    return `<div class="loc-travel" id="map-travel"><div class="lt-top"><div class="lbl">Travel</div>${paceHTML()}</div>
      ${tripHTML(f, id)}${body}${partyHTML(f, id, z, p)}</div>`;
  }
  function partyHTML(f, id, z, p) {
    const pick2 = picked(); const toks = tokensAt(f, id);
    const t = p && p.state === 'go' && p.min ? ` • ${tLong(p.min)}` : '';
    return `<div class="mp-move"><div class="lbl">The party</div>
      <p class="small" style="margin:0">${toks.length ? toks.map((t2) => `<b style="color:${tokColor(t2)}">${esc(t2.name)}</b>${t2.zone ? ` (${esc(t2.zone)})` : ''}`).join(', ') + ' here.' : 'Nobody here.'}</p>
      <div class="map-toks">${S.m.tokens.map((t2) => `<button class="btn small tok ${pick2.includes(t2.id) ? 'on' : ''}" data-g="map-tok" data-k="${esc(t2.id)}" aria-pressed="${pick2.includes(t2.id)}"><i style="background:${tokColor(t2)}"></i>${esc(t2.name)}</button>`).join('')}</div>
      <button class="btn primary block" data-g="map-move" ${pick2.length && !(p && p.state === 'here') ? '' : 'disabled'}>${p && p.state === 'here' ? 'They’re here' : `Move ${pick2.length === S.m.tokens.length && pick2.length > 1 ? 'everyone' : pick2.length === 1 ? esc((S.m.tokens.find((t2) => t2.id === pick2[0]) || {}).name || '') : pick2.length + ' tokens'} here${z ? ` (${esc(z)})` : ''}${t}`}</button></div>`;
  }
  const sizeStep = () => { if (connected() || !Enc() || !Enc().partySize) return ''; const n = Enc().partySize(); return `<div class="map-size"><span class="lbl">Crawlers</span><div class="step"><button data-g="enc-size" data-d="-1" aria-label="One fewer crawler">−</button><output>${n}</output><button data-g="enc-size" data-d="1" aria-label="One more crawler">+</button></div></div>`; };
  const strengthSeg = () => `<div class="map-str">${sizeStep()}<div class="seg str" role="group" aria-label="How hard (Table 3)">${STRENGTHS.map((k) => `<button data-g="enc-str" data-k="${k}" aria-pressed="${strength() === k}">${k}</button>`).join('')}</div></div>`;
  // Under the map: the Floor when nothing is tapped
  // The description: read-aloud box, then notes for the GM
  function descHTML(read, notes, ref) {
    if (!read && !(notes || []).length) return '';
    return `${read ? `<div class="loc-read"><div class="loc-read-h">Read aloud</div><p>${esc(read)}</p></div>` : ''}
      ${(notes || []).length ? `<div class="loc-notes"><div class="loc-notes-h">For the GM${ref ? ` <span class="enc-src ${/^House/.test(ref) ? 'house' : 'book'}">${esc(ref)}</span>` : ''}</div><ul>${notes.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ref ? `<p class="small" style="margin:0"><span class="enc-src ${/^House/.test(ref) ? 'house' : 'book'}">${esc(ref)}</span></p>` : ''}`;
  }
  // Who the books put in a place: its Mobs, Boss, named NPCs and crawlers (from the encounter data)
  function whoHere(f, n) {
    if (!Enc() || !Enc().pool || !n.area) return '';
    const KINDS = [['boss', 'Boss'], ['mob', 'Mobs'], ['npc', 'NPCs'], ['crawler', 'Crawlers']];
    const rows = KINDS.map(([k, lab]) => {
      const seen = new Set(); const list = Enc().pool(f, n.area, k).filter((x) => x && x.name && !seen.has(x.name) && seen.add(x.name));
      if (!list.length) return '';
      return `<div class="loc-who-row"><span class="mdot-big" style="background:${DOT_COLOR[k]}"></span><b>${lab}</b> ${list.map((x) => `<span class="loc-who-n">${esc(x.name)}${(() => { const r = x.ref || (x.page ? `${x.book || (f >= 3 ? 'Core' : 'Toolkit')} p.${x.page}` : ''); return r ? ` <span class="muted">${esc(r)}</span>` : ''; })()}</span>`).join(', ')}</div>`;
    }).join('');
    return rows ? `<details class="loc-who"><summary>${n.theme ? 'Who lives here (House theme)' : 'Who the books put here'}</summary>${rows}<p class="hint" style="margin:4px 0 0">Roll below to meet one; it lands as a dot on the map.</p></details>` : '';
  }
  // The Floor's travel rules, with the House numbers the GM can change
  function stepper(k, v, txt) { return `<div class="inline lt-set"><span class="small">${txt}</span><div class="step"><button data-g="map-tset" data-k="${k}" data-d="-1" aria-label="Less">−</button><output>${v}</output><button data-g="map-tset" data-k="${k}" data-d="1" aria-label="More">+</button></div></div>`; }
  function floorTravelHTML(f) {
    if (!Tr()) return '';
    const T = Tr(); const mi = T.miOf(f, tset()); const s2 = T.settings(tset()); const g = T.groundOf ? T.groundOf(f, T.floorGround(f)) : T.GROUND[T.floorGround(f)];
    const one = (x) => tLong(legMin({ kind: 'walk', mi: x })); const ms = (mapDef(f) || {});
    const rail = ms.style === 'rail';
    const steps = ms.theme ? `Along ${esc(g.name)} between next-door squares: <b>${miTxt(mi)}</b>, ${one(mi)} at ${pace()} pace (House distance for ${esc(ms.themeName || 'this theme')}).`
      : f <= 2 ? `Each hallway between next-door squares: <b>${miTxt(mi)}</b>, ${one(mi)} at ${pace()} pace.`
      : f === 3 ? `Through the liminal spaces: <b>${miTxt(mi)}</b> per map square, ${one(mi)} at ${pace()} pace (diagonals are farther; the outer column goes through its row’s inner place).`
        : f === 4 ? `By train: stops follow the drawn length of each stretch, <b>${s2.stopMin} min a stop</b>. Pace doesn’t change a train.`
          : `Next-door places in a quadrant: <b>${miTxt(mi)}</b>, ${one(mi)} at ${pace()} pace. Into a next-door quadrant, or down to the Lacuna, is one more step.`;
    const spent = num((S.m.time || {})[f]);
    return `<div class="loc-travel" id="map-travel"><div class="lt-top"><div class="lbl">Travel on Floor ${f}</div>${paceHTML()}</div>
      <p class="small" style="margin:0">${steps} Times are on the map between the squares. Quarters inside a place are ${miTxt(T.insideMi(f, {}, tset()))} apart${rail ? '' : ` (Quest stages ${miTxt(T.DEF.insideQuest)})`}.</p>
      <div class="lt-enc"><div class="lt-enc-h"><span class="lbl">How many encounters to roll</span> ${HOUSE}</div><ul>
        <li><b>On the way:</b> one check per ${esc(g.per)} through ${esc(g.name)}. d6: <b>${T.onText(g.on)}</b> = an encounter. <span class="lt-why">${esc(g.why)}</span></li>
        <li><b>On arrival:</b> first time in a Neighborhood or Quest, 1 encounter, Weak, at its outskirts (Toolkit p.14). Each quarter they haven’t been in yet, 1 encounter: every quarter in the books has its own scene (Core p.262). Somewhere they’ve been, 1 check (d6 1–2). Cleared or safe: none.</li></ul>
        <p class="hint" style="margin:0">The books give no distances for these maps and no encounter rate; both are House, built from the pages cited. A hit (d6): 1–4 Mobs, 5 another crawler, 6 an NPC. Clearing a whole Neighborhood takes about 5 hours (Core p.63).</p></div>
      <div class="inline" style="justify-content:space-between"><span class="small">On the move on Floor ${f}: <b>${spent ? tLong(spent) : 'none yet'}</b></span>${spent ? '<button class="btn small" data-g="map-time-reset">Reset</button>' : ''}</div>
      <details class="lt-house" ${Object.keys(S.m.travel || {}).length ? 'open' : ''}><summary>Change the House distances</summary><div class="stack" style="margin-top:8px">
        ${rail ? stepper('stopMin', `${s2.stopMin} min`, 'Minutes per train stop') : stepper('mi', miTxt(mi), `Miles per map step on Floor ${f}`)}
        ${stepper('inside', miTxt(num(s2.inside, T.DEF.inside)), 'Miles between quarters')}
        <div class="btn-row"><button class="btn small" data-g="map-tset-reset">Back to the House numbers</button></div></div></details></div>`;
  }
  // ---------- the panel under the map: a header, the roll row, then tabs ----------
  const KIND_WORD = { Neighborhood: 'Neighborhood', Quest: 'Quest', Area: 'Hallways', Stairwell: 'Stairs', Saferoom: 'Saferoom', Guild: 'Guild', 'Reward Room': 'Reward room', 'Boss room': 'Boss room', 'Between places': 'Liminal', Club: 'Club', Station: 'Station', 'End of the Line': 'End of line', 'Between bubbles': 'Outside' };
  const kindWord = (n) => (n ? n.kw || KIND_WORD[n.kind] || n.kind || '' : '');
  // Where the party is: the spot most tokens share
  function partyAt() {
    const placed = S.m.tokens.filter((t) => t.place); if (!placed.length) return null;
    const c = {}; const k = (t) => `${t.floor}|${t.place}|${t.zone || ''}`; placed.forEach((t) => { c[k(t)] = (c[k(t)] || 0) + 1; });
    const best = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; const t = placed.find((x) => k(x) === best);
    return { floor: t.floor, place: t.place, zone: t.zone || null, n: c[best], all: placed.length, split: Object.keys(c).length > 1 };
  }
  const zoneOf = (f, n) => (n && S.m.zone && n.zones.some((x) => x[0] === S.m.zone) ? S.m.zone : null);
  // The tabs a level has, and which one opens first
  const TABS_FLOOR = ['about', 'places', 'travel', 'party'];
  const TABS_PLACE = ['about', 'here', 'travel', 'notes'];
  function tabNow(list) { return list.includes(S.m.ptab) ? S.m.ptab : 'about'; }
  function defaultTab(f, id, z) { const live = id ? liveDots(dotsAt(f, id)).filter((d) => !z || d.zone === z) : []; return live.length ? 'here' : 'about'; }
  function tabsHTML(list, cur) {
    return `<div class="loc-tabs" role="tablist" aria-label="About this spot">${list.map(([k, t, badge]) => `<button role="tab" data-g="map-ptab" data-k="${k}" aria-selected="${cur === k}" aria-controls="map-pane">${t}${badge ? ` <b class="tb">${badge}</b>` : ''}</button>`).join('')}</div>`;
  }
  // Where you are, and where the party is
  function whereHTML(f) {
    const id = S.m.sel[f] || null; const n = id ? node(f, id) : null; const z = zoneOf(f, n);
    const fd = (ENC().floors || {})[f] || {}; const pa = partyAt();
    const pf = new Set(S.m.tokens.filter((t) => t.place).map((t) => t.floor));
    const paName = pa ? `${placeName(pa.floor, pa.place)}${pa.zone ? ` › ${pa.zone}` : ''}` : '';
    const atParty = pa && pa.floor === f && pa.place === id && (pa.zone || null) === (z || null);
    return `<div class="map-where">
      <div class="seg map-floors" role="group" aria-label="Floor">${floors().map((k) => `<button data-g="map-floor" data-k="${k}" aria-pressed="${k === f}">Floor ${k}${pf.has(k) ? '<i class="fdot" aria-label=" (party here)"></i>' : ''}</button>`).join('')}</div>
      ${themePick(f)}
      <nav class="map-crumbs" aria-label="Where you are">
        <button class="crumb lv-floor ${n ? '' : 'now'}" data-g="map-home" ${n ? '' : 'aria-current="location"'}><small>Floor ${f}</small><b>${esc(fd.name || HUD.floorName(f))}</b></button>
        ${n ? `<span class="crumb-sep" aria-hidden="true">›</span><button class="crumb lv-place ${z ? '' : 'now'}" data-g="map-up" ${z ? '' : 'aria-current="location"'}><small>${esc(kindWord(n))}</small><b>${esc(n.name)}</b></button>` : ''}
        ${z ? `<span class="crumb-sep" aria-hidden="true">›</span><span class="crumb lv-zone now" aria-current="location"><small>${/Quest/.test(n.kind) ? 'Stage location' : 'Quarter'}</small><b>${esc(z)}</b></span>` : ''}
      </nav>
      <div class="map-party"><i class="lg tok" aria-hidden="true"></i>${pa ? `<span>Party: <b>${esc(paName)}</b>${pa.floor !== f ? ` (Floor ${pa.floor})` : ''}${pa.split ? ` <span class="muted">• ${pa.n} of ${pa.all} tokens; the rest elsewhere</span>` : ''}</span>${atParty ? '<span class="enc-kind good">You’re looking at it</span>' : '<button class="btn small" data-g="map-party">Show the party</button>'}`
        : '<span>The party isn’t on the map yet. Tap the square they’re in, then <b>Travel › Move</b>.</span>'}</div>
    </div>`;
  }
  // Each Floor's theme: Canon (the books) or a House theme (gm/themes.js)
  function themePick(f) {
    if (!Th()) return '';
    const cur = Th().of(f); const list = Th().list(); const t = list.find((x) => x.id === cur) || list[0];
    return `<div class="map-theme"><label class="map-theme-l"><span class="lbl">Floor ${f} theme</span>
        <select class="input" id="map-theme" data-gi="map-theme" aria-label="Theme for Floor ${f}">${list.map((x) => `<option value="${esc(x.id)}" ${x.id === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <p class="hint map-theme-b">${esc(t.blurb || '')}${cur !== 'canon' ? ' <span class="enc-src house" title="Not in the books: written for this app">House theme</span> Mobs and Bosses scale to this Floor by the Core’s Mob rules (pp.270–273).' : ''}</p></div>`;
  }
  // Switching a Floor's theme: tokens there come off the map (and come back if the GM switches back)
  function setTheme(f, id) {
    if (!Th()) return; const cur = Th().of(f); if (cur === id) return;
    const T = Th().list().find((x) => x.id === id); if (!T) return;
    S.m.themes = Object.assign({}, S.m.themes, { [f]: id }); S.m.stash = S.m.stash || {};
    const onF = S.m.tokens.filter((t) => t.floor === f && t.place);
    S.m.stash[`${f}:${cur}`] = onF.map((t) => ({ id: t.id, place: t.place, zone: t.zone || null }));
    onF.forEach((t) => { t.place = null; t.zone = null; });
    themesNow();
    (S.m.stash[`${f}:${id}`] || []).forEach((x) => { const t = S.m.tokens.find((y) => y.id === x.id); if (t && !t.place && node(f, x.place)) { t.floor = f; t.place = x.place; t.zone = x.zone; } });
    S.m.floor = f; S.m.sel[f] = null; S.m.open[f] = null; S.m.zone = null; S.m.dot = null; S.m.res = null; S.m.ptab = 'about';
    if (S.m.trip && S.m.trip.f === f) S.m.trip = null;
    log('map', `Floor ${f} theme: ${T.name}`, { f });
    save(); render();
    HUD.toast(`${esc(T.name)}${T.boss ? `. The Boss: ${esc(T.boss)}` : ''}.${onF.length ? ' Tokens on this Floor came off the map; switching back puts them back.' : ''}`, { title: `Floor ${f} theme` });
  }
  function headHTML(kicker, title, facts, actions) {
    return `<header class="loc-head"><div class="loc-head-t"><div class="loc-kicker">${kicker}</div><h2 class="loc-title">${esc(title)}</h2>${facts ? `<div class="loc-facts">${facts}</div>` : ''}</div>${actions ? `<div class="loc-head-a">${actions}</div>` : ''}</header>`;
  }
  function selDotHTML() { const d = S.m.dot && S.m.dots.find((x) => x.id === S.m.dot); return d ? `<div class="loc-cards">${dotCardHTML(d)}</div>` : ''; }
  // Under the map: the Floor when nothing is tapped
  function floorLoc(f) {
    const fd = (ENC().floors || {})[f] || {}; const m = mapDef(f) || {};
    const ids = nodeIds(f); const idSet = new Set(ids); const pa = partyAt();
    const all = S.m.dots.filter((d) => d.floor === f && idSet.has(d.place)); const live = liveDots(all);
    const cur = tabNow(TABS_FLOOR);
    const facts = `<span class="enc-kind dim">${ids.length} squares</span>${pa && pa.floor === f ? '<span class="enc-kind good">Party on this Floor</span>' : ''}${live.length ? `<span class="enc-kind dim">${live.length} on the map</span>` : ''}${m.style === 'bubble' ? `<span class="enc-kind ${['Land', 'Sea', 'Air', 'Subterranean'].every((q) => S.m.castles[q]) ? 'good' : 'dim'}">Castles fallen: ${['Land', 'Sea', 'Air', 'Subterranean'].filter((q) => S.m.castles[q]).length}/4</span>` : ''}`;
    let pane = '';
    if (cur === 'about') {
      pane = `<article class="loc-card">${m.desc ? descHTML(m.desc, m.notes, m.descRef || fd.ref) : fd.text ? `<p class="loc-desc">${esc(fd.text)} <span class="enc-src book">${esc(fd.ref || '')}</span></p>` : ''}
        ${m.note ? `<p class="small" style="margin:0"><b>On this map:</b> ${esc(m.note)} ${m.theme ? `A House theme map (${esc(m.themeName)}): pick Canon above to go back to the books’ Floor.` : 'It’s a schematic, not the book’s map.'}</p>` : ''}
        ${m.style === 'bubble' ? (() => { const c = ['Land', 'Sea', 'Air', 'Subterranean'].filter((q) => S.m.castles[q]).length; return `<p class="small" style="margin:0"><b>Castles fallen: ${c}/4.</b> ${c === 4 ? 'The stairs are open, and crawlers can cross the Lacuna.' : 'Crawlers can’t leave their quadrant until its castle falls, and the stairs stay shut until all four fall (Core p.523).'} Tap a castle on the map when it falls.</p>`; })() : ''}
        <p class="hint" style="margin:0">Tap a square on the map to see it here. Squares with › have quarters: tap again, or use <b>Open its map</b>, to go inside.</p></article>`;
    } else if (cur === 'places') {
      pane = `<div class="map-list">${ids.map((pid) => { const pn = node(f, pid); if (!pn) return ''; const t = tokensAt(f, pid).length; const dl = liveDots(dotsAt(f, pid)).length; const q = questsAt(f, pn).length;
        return `<button class="btn map-pl" data-g="map-tap" data-k="${esc(pid)}"><span class="map-pl-k">${esc(kindWord(pn))}</span><span>${esc(pn.name)}</span><span class="map-badges">${t ? `<b class="mb here">${t === S.m.tokens.length && t > 1 ? 'Party' : t}</b>` : ''}${dl ? `<b class="mb dots">${dl}</b>` : ''}${q ? `<b class="mb quest">${q} Quest${q > 1 ? 's' : ''}</b>` : ''}${pl(f, pid).st ? `<b class="mb st">${esc(pl(f, pid).st === 'cleared' ? 'Cleared' : 'Visited')}</b>` : ''}${pl(f, pid).stairs ? '<b class="mb stairs">Stairs</b>' : ''}</span></button>`; }).join('')}</div>`;
    } else if (cur === 'travel') {
      pane = floorTravelHTML(f);
    } else {
      pane = `<div class="map-more stack">
        <p class="small" style="margin:0">${connected() ? 'Each crawler in the campaign has a token. Add more for NPCs or other parties.' : 'Add a token per crawler to track a split party, or keep one for the whole party.'}</p>
        <div class="inline"><input class="input" id="map-tok-name" maxlength="24" placeholder="Name"><button class="btn" data-g="map-tok-add">Add token</button></div>
        <div class="map-toks">${S.m.tokens.map((t) => `<span class="tok-row"><i style="background:${tokColor(t)}"></i>${esc(t.name)} <span class="muted small">${t.place ? `Floor ${t.floor}, ${esc((node(t.floor, t.place) || {}).name || t.place)}${t.zone ? ' (' + esc(t.zone) + ')' : ''}` : 'not placed'}</span>${t.id.startsWith('c:') ? '' : ` <button class="btn small" data-g="map-tok-del" data-k="${esc(t.id)}" aria-label="Remove ${esc(t.name)}">×</button>`}</span>`).join('')}</div>
        ${(() => { const moves = root.GMLog ? root.GMLog.recent((e) => e.k === 'travel', 8) : []; return `<div class="group-head">Recent moves</div>${moves.length ? `<ul class="map-log">${moves.map((l) => `<li><span class="muted small">${esc(HUD.timeAgo ? HUD.timeAgo(l.at) : '')}</span> ${esc(l.t)}</li>`).join('')}</ul>` : '<p class="muted small" style="margin:0">No moves this session.</p>'}
          <div class="btn-row"><button class="btn small" data-g="tab" data-k="log">The whole Log</button></div>`; })()}
        <div class="btn-row"><button class="btn small" data-g="map-reset">Reset Floor ${f}’s marks and dots</button></div></div>`;
    }
    const spent = num((S.m.time || {})[f]);
    return `<section class="loc" id="map-loc" aria-label="Floor ${f}">
      ${headHTML(`Floor ${f}`, fd.name || HUD.floorName(f), facts, '')}
      <div class="loc-roll"><div class="lbl">Roll anywhere on Floor ${f}</div>${strengthSeg()}${rollButtons(f, null)}
        <div class="btn-row"><button class="btn" data-g="map-populate" data-k="floor">Populate the whole Floor</button>${all.length ? '<button class="btn" data-g="map-clear" data-k="floor">Clear this Floor’s dots</button>' : ''}</div>
        <p class="hint" style="margin:0">A roll lands as a dot in the creature’s own place. Populate puts a few dots in every place, plus each place’s Boss (every Neighborhood has one, Atlas p.12); how many is House.</p></div>
      ${resultHTML()}${selDotHTML()}
      ${tabsHTML([['about', 'About'], ['places', 'Places', ids.length], ['travel', 'Travel', spent ? tShort(spent) : ''], ['party', 'Party', S.m.tokens.length]], cur)}
      <div class="loc-pane" id="map-pane" role="tabpanel">${pane}</div>
    </section>`;
  }
  // Under the map: the tapped square (a place, or one of its quarters)
  function locHTML(f) {
    const id = S.m.sel[f] || null; const n = id ? node(f, id) : null;
    if (!n) return floorLoc(f);
    const st = pl(f, id); const z = zoneOf(f, n); const zd = z ? n.zones.find((x) => x[0] === z) : null;
    const m = mapDef(f) || {}; const open = S.m.open[f] === id;
    const here = dotsAt(f, id).filter((d) => !z || d.zone === z).sort((a, b) => (a.st === 'down') - (b.st === 'down') || b.at - a.at);
    const liveN = here.filter((d) => d.st !== 'down').length;
    const qs = questsAt(f, n).filter((q) => !z || (q.stages || []).some((s2) => s2.z === z));
    const hostileHere = liveDots(dotsAt(f, id)).filter((d) => (d.kind === 'mob' || d.kind === 'boss') && tokensAt(f, id, d.zone).length);
    const ref = zd ? (zd[2] ? `${n.book || 'Core'} p.${zd[2]}` : '') : n.ref || '';
    const desc = zd ? (zd[3] || zd[1]) : n.desc || n.text;
    const notes = zd ? (zd[4] || []) : n.notes || [];
    const inZone = (name) => dotsAt(f, id).filter((d) => d.zone === name && d.st !== 'down').length;
    const toksHere = tokensAt(f, id).filter((t) => !z || t.zone === z);
    const p = Tr() ? plan(f, id, z) : null;
    const cur = tabNow(TABS_PLACE);
    const kicker = `${esc(z ? (/Quest/.test(n.kind) ? 'Stage location in ' : 'Quarter of ') + n.name : kindWord(n))}${!z && n.quad ? ` • ${esc(n.quad)} quadrant${n.quadHouse ? ' (House: the book gives none)' : ''}` : ''} • Floor ${f}`;
    const facts = `${toksHere.length ? `<span class="enc-kind good">${toksHere.length === S.m.tokens.length && toksHere.length > 1 ? 'Party' : esc(toksHere.map((t) => t.name).join(', '))} here</span>` : ''}${(() => { const seen = z ? !!(st.zs || {})[z] || toksHere.length : st.st || (n.stairs && st.stairs); return st.st === 'cleared' ? '<span class="enc-kind good">Cleared</span>' : seen ? '<span class="enc-kind dim">Visited</span>' : '<span class="enc-kind dim">Unexplored</span>'; })()}${st.boss ? '<span class="enc-kind dim">Boss defeated</span>' : ''}${st.stairs ? '<span class="enc-kind">Stairwell here</span>' : ''}${n.safe ? '<span class="enc-kind good">Safe</span>' : ''}${n.noMobs ? '<span class="enc-kind dim">No Mobs</span>' : ''}${liveN ? `<span class="enc-kind bad">${liveN} on the map here</span>` : ''}`;
    const actions = hasInside(n) && !open ? `<button class="btn primary" data-g="map-open">Open its map ›</button>` : open && !z ? `<button class="btn" data-g="map-back">‹ Back to the Floor ${f} map</button>` : '';
    let pane = '';
    if (cur === 'about') {
      pane = `<article class="loc-card">${descHTML(desc, notes, ref)}
        ${!z ? whoHere(f, n) : ''}
        ${!z && n.desc && n.text ? `<p class="loc-sit"><b>The situation:</b> ${esc(n.text)} ${n.textRef && n.textRef !== ref ? `<span class="enc-src book">${esc(n.textRef)}</span>` : ''}</p>` : ''}
        ${!z && n.castle ? `<p class="small" style="margin:0"><b>Castle:</b> ${esc(n.castle)} (Core p.523)</p>` : ''}
        ${n.zones.length ? `<div class="loc-zones-h lbl">${/Quest/.test(n.kind) ? 'Where its stages happen' : 'Its quarters'}${hasInside(n) ? ' (opens its map)' : ''}</div><div class="loc-zones">${n.zones.map((x) => `<button class="btn small ${z === x[0] ? 'on' : ''}" data-g="map-zone" data-k="${esc(x[0])}" aria-pressed="${z === x[0]}">${esc(x[0])}${inZone(x[0]) ? ` <b class="mb dots">${inZone(x[0])}</b>` : ''}</button>`).join('')}</div>` : ''}
      </article>`;
    } else if (cur === 'here') {
      pane = `${hostileHere.length ? `<div class="map-warn">Hostiles where the party stands: ${hostileHere.map((d) => `<button class="btn small" data-g="dot-open" data-k="${esc(d.id)}">${esc(dotName(d))}</button>`).join(' ')}</div>` : ''}
        ${resultHTML()}
        <div class="loc-here"><div class="group-head">${here.length ? `${liveN} on the map${here.length > liveN ? `, ${here.length - liveN} dealt with` : ''}` : 'Nothing here yet'}</div>
          ${here.length ? `<div class="loc-cards">${here.map(dotCardHTML).join('')}</div>` : '<p class="muted small" style="margin:0">Roll something above, or Populate. Each roll lands as a dot on the map and a card here.</p>'}</div>
        ${qs.length ? `<div><div class="group-head">Quests here</div><div class="map-qs">${qs.map((q) => { const at = Qst().stageNow(q); const s2 = (q.stages || [])[at];
          return `<div class="map-q"><div><b>${esc(q.title)}</b><div class="muted small">${s2 ? `Stage ${at + 1} of ${q.stages.length}: ${esc(s2.n)}${s2.z ? ' • ' + esc(s2.z) : ''}` : 'All stages done'}</div></div>
            <div class="btn-row">${s2 ? `<button class="btn small" data-g="q-stage" data-id="${esc(q.id)}" data-d="1">Stage done</button>` : ''}<button class="btn small" data-g="map-q-open" data-k="${esc(q.id)}">Open</button></div></div>`; }).join('')}</div></div>` : ''}
        ${n.safe || n.noMobs ? '' : `<div class="btn-row"><button class="btn" data-g="map-populate" data-k="place">Populate ${esc(n.name)}</button>${dotsAt(f, id).length ? '<button class="btn" data-g="map-clear" data-k="place">Clear its dots</button>' : ''}</div>`}`;
    } else if (cur === 'travel') {
      pane = travelHTML(f, id, z);
    } else {
      pane = `<div class="loc-tools">
        <div class="lbl">How far they’ve explored ${esc(n.name)}</div>
        <div class="mp-row"><div class="seg" role="group" aria-label="How far they've explored">${STATUS.map(([k, t]) => `<button data-g="map-st" data-k="${k}" aria-pressed="${(st.st || '') === k}">${t}</button>`).join('')}</div></div>
        <div class="btn-row">${pool(f, n, 'boss') ? `<button class="btn small ${st.boss ? 'on' : ''}" data-g="map-flag" data-k="boss" aria-pressed="${!!st.boss}">${st.boss ? 'Boss defeated' : 'Boss alive'}</button>` : ''}
          <button class="btn small ${st.stairs ? 'on' : ''}" data-g="map-flag" data-k="stairs" aria-pressed="${!!st.stairs}">${st.stairs ? 'Stairwell found here' : 'Mark stairwell here'}</button>
          ${m.style === 'bubble' && n.quad ? `<button class="btn small ${S.m.castles[n.quad] ? 'on' : ''}" data-g="map-castle" data-k="${esc(n.quad)}" aria-pressed="${!!S.m.castles[n.quad]}">${S.m.castles[n.quad] ? `${esc(n.quad)} castle has fallen` : `Mark the ${esc(n.quad)} castle fallen`}</button>` : ''}</div>
        <label class="field" style="margin:0"><span class="lbl">GM notes for ${esc(n.name)}</span><textarea class="input" rows="3" data-gi="map-note" maxlength="600" placeholder="Who they angered, what they left behind…">${esc(st.note || '')}</textarea></label></div>`;
    }
    const tripBadge = S.m.trip && S.m.trip.f === f && S.m.trip.id === id && !S.m.trip.rolled ? '!' : p && p.state === 'go' && p.min ? tShort(p.min) : p && p.state === 'here' ? 'here' : '';
    return `<section class="loc" id="map-loc" aria-label="${esc(z || n.name)}">
      ${headHTML(kicker, z || n.name, facts, actions)}
      <div class="loc-roll"><div class="lbl">Roll ${z ? 'in ' + esc(z) : 'in ' + esc(n.name)}</div>
        ${n.safe ? '<p class="small" style="margin:0">Safe: no Mobs attack here (Atlas p.11). You can still meet an NPC.</p>' : n.noMobs ? '<p class="small" style="margin:0">The books give no Mobs here. NPCs and other crawlers, yes; the Desperado Club is a neutral zone, not a saferoom (Core p.26).</p>' : strengthSeg()}
        ${rollButtons(f, n)}
        <p class="hint" style="margin:0">${n.safe || n.noMobs ? '' : `Mobs come in the Table 3 count for ${sizeHere(f, id)} crawler${sizeHere(f, id) === 1 ? '' : 's'}. `}${n.zones.length && !z ? 'Pick a quarter first to put it there, or it lands in a random one. ' : ''}Results show under <b>Here</b>.</p></div>
      ${tabsHTML([['about', 'About'], ['here', 'Here', here.length ? liveN || '✓' : ''], ['travel', 'Travel', tripBadge], ['notes', 'Notes', st.note ? '•' : '']], cur)}
      <div class="loc-pane" id="map-pane" role="tabpanel">${pane}</div>
    </section>`;
  }
  // The legend: the dots, and what the squares' icons mean
  function legendHTML(openN) {
    const kinds = [['hood', 'Neighborhood'], ['quest', 'Quest'], ['safe', 'Saferoom'], ['stairs', 'Stairs'], ['boss', 'Boss room']];
    const items = `<span><i class="lg red"></i>hostile</span><span><i class="lg white"></i>NPC</span><span><i class="lg blue"></i>crawler</span><span><i class="lg tok"></i>party</span><span><i class="lg q"><b>!</b></i>Quest here</span><span>✓ cleared</span>${openN ? '' : `<span class="lg-fog">hatched = unexplored</span><span><b class="lg-in">›</b> has quarters inside</span><span><i class="lg time">1h</i>time to the next square (${esc(pace())})</span>`}
      ${openN ? '' : `<span class="lg-kinds">${kinds.map(([k, t]) => `<span><svg class="lg-ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#mi-${k}" style="color:${KIND_COLOR[k]}"/></svg>${t}</span>`).join('')}</span>`}`;
    return tall() ? `<details class="map-legend small muted"><summary>Map key</summary><div class="lg-items">${items}</div></details>` : `<div class="map-legend small muted">${items}</div>`;
  }
  function view() {
    themesNow(); syncTokens();
    const f = curFloor();
    const openId = S.m.open[f]; const openN = openId ? node(f, openId) : null;
    const sel = S.m.sel[f] ? node(f, S.m.sel[f]) : null;
    const z = zoneOf(f, sel);
    const rp = routeNow(f);
    return `<section class="box map-box ${tall() && sel ? 'has-bar' : ''}" id="map-box"><div class="bar">Map</div><div class="inner stack">
      ${whereHTML(f)}
      <div class="map-stage ${openN ? 'is-inside' : ''}">
        ${openN ? `<div class="map-in-h"><button class="btn small" data-g="map-back">‹ Floor ${f} map</button><div class="map-in-t"><small>Inside</small><b>${esc(openN.name)}</b> <span class="muted small">${esc(kindWord(openN))}${/Quest/.test(openN.kind) ? ': where the stages happen' : ''}${Tr() ? ` • ${miTxt(Tr().insideMi(f, openN, tset()))} between ${/Quest/.test(openN.kind) ? 'stages' : 'quarters'}: ${tLong(legMin({ kind: 'walk', mi: Tr().insideMi(f, openN, tset()) }))}` : ''}</span></div></div>` : ''}
        <div class="map-wrap ${openN ? 'inside' : ''}">${openN ? placeSVG(f, openId) : floorSVG(f)}</div>
        ${legendHTML(openN)}</div>
      ${locHTML(f)}
    </div></section>
    ${tall() && sel ? `<div class="map-bar" role="toolbar" aria-label="${esc(sel.name)}"><div class="mbar-t">${esc(z || sel.name)}${rp ? ` <span class="mbar-eta">${tShort(rp.min)} away</span>` : ''}</div>
        <div class="mbar-b">${sel.safe || sel.noMobs ? '' : `<button class="btn dice" data-g="map-roll" data-k="mob" ${pool(f, sel, 'mob') ? '' : 'disabled'}>Mobs</button>`}<button class="btn dice" data-g="map-roll" data-k="npc">NPC</button><button class="btn" data-g="map-travel" aria-label="Travel here">Travel</button><button class="btn" data-g="map-scroll" aria-label="What’s here">Here</button></div></div>` : ''}`;
  }

  // ---------- actions ----------
  const scrollTo = (sel, block) => setTimeout(() => { const el = $(sel); if (el) el.scrollIntoView({ block: block || 'start', behavior: 'smooth' }); }, 0);
  // After a roll: bring its card into view
  const showCard = (sel) => scrollTo(sel || '.loc-dot.is-sel, .map-res');
  // After tapping a square: show the top of its card under the map without losing the map
  const peekLoc = () => setTimeout(() => { const el = $('#map-loc'); if (!el) return; const top = el.getBoundingClientRect().top; if (top > innerHeight - 140) root.scrollBy({ top: top - innerHeight * 0.45, behavior: 'smooth' }); }, 0);
  // Tapping a square picks it: the Floor map stays, and the panel below shows it. Its quarters open on a second tap.
  function select(f, id) { S.m.floor = f; if (S.m.open[f] && S.m.open[f] !== id) S.m.open[f] = null; S.m.sel[f] = id; S.m.zone = null; S.m.res = null; S.m.dot = null; S.m.ptab = defaultTab(f, id, null); save(); }
  function show(f, area) { if (!mapDef(f)) return; select(f, area); GMx().tab = 'map'; render(); scrollTo('#map-box'); }
  function openDot(id) {
    const d = S.m.dots.find((x) => x.id === id); if (!d) return;
    const f = d.floor; S.m.floor = f;
    if (S.m.sel[f] !== d.place) { S.m.sel[f] = d.place; S.m.zone = null; S.m.open[f] = null; }
    // In a quarter: open the place's map at that quarter
    if (d.zone && hasInside(node(f, d.place))) { S.m.open[f] = d.place; S.m.zone = d.zone; }
    S.m.dot = id; S.m.res = null; S.m.ptab = 'here';
    if (Enc()) { Enc().state.cur = d.enc; LS.set('gm.encCur', d.enc); }
    save(); render(); showCard('#dot-' + CSS.escape(id));
  }
  // A button inside a map card works on that card's encounter (gm.js calls this before the action)
  function focusEnc(id) {
    const d = S.m.dots.find((x) => x.id === id); if (!d || !Enc()) return;
    S.m.dot = id; Enc().state.cur = d.enc; LS.set('gm.encCur', d.enc);
  }
  function populate(f, id, few) {
    const n = node(f, id); if (!n || n.safe || n.noMobs || !Enc()) return 0;
    const area = n.area || 'any'; let made = 0;
    const kinds = ['mob', 'mob', 'mob', 'npc'].concat(Enc().pool(f, area, 'crawler').length ? ['crawler'] : []);
    const count = few ? 1 + rint(2) : 3 + rint(3);
    for (let i = 0; i < count; i++) if (rollDot(f, id, pick(kinds))) made++;
    // Every Neighborhood has a Boss (Atlas p.12): put it in the last quarter unless it's dead or already placed
    if (Enc().pool(f, area, 'boss').length && !pl(f, id).boss && !dotsAt(f, id).some((d) => d.kind === 'boss' && d.st !== 'down')) {
      if (rollDot(f, id, 'boss', n.zones.length ? n.zones[n.zones.length - 1][0] : null)) made++;
    }
    return made;
  }
  const act = {
    'map-floor': (el) => { S.m.floor = num(el.dataset.k, 1); S.m.zone = null; S.m.res = null; S.m.dot = null; const f = curFloor(); S.m.ptab = S.m.sel[f] ? defaultTab(f, S.m.sel[f], null) : TABS_FLOOR.includes(S.m.ptab) ? S.m.ptab : 'about'; save(); render(); },
    'map-tap': (el) => {
      const f = curFloor(); const id = el.dataset.k; const n = node(f, id);
      // A second tap on a picked square with quarters goes inside
      if (el.tagName !== 'BUTTON' && S.m.sel[f] === id && hasInside(n) && S.m.open[f] !== id) { S.m.open[f] = id; S.m.zone = null; save(); render(); return; }
      select(f, id); render(); if (el.tagName === 'BUTTON') scrollTo('#map-box'); else peekLoc();
    },
    'map-open': () => { const f = curFloor(); const id = S.m.sel[f]; if (!hasInside(node(f, id))) return; S.m.open[f] = id; S.m.zone = null; save(); render(); scrollTo('#map-box'); },
    'map-back': () => { const f = curFloor(); S.m.open[f] = null; S.m.zone = null; S.m.dot = null; S.m.res = null; save(); render(); },
    'map-home': () => { const f = curFloor(); S.m.sel[f] = null; S.m.open[f] = null; S.m.zone = null; S.m.dot = null; S.m.res = null; S.m.ptab = 'about'; save(); render(); },
    'map-up': () => { const f = curFloor(); S.m.zone = null; S.m.dot = null; S.m.res = null; S.m.ptab = defaultTab(f, S.m.sel[f], null); save(); render(); },
    'map-party': () => {
      const pa = partyAt(); if (!pa) return;
      S.m.floor = pa.floor; S.m.sel[pa.floor] = pa.place; S.m.dot = null; S.m.res = null;
      const n = node(pa.floor, pa.place); S.m.zone = pa.zone && n && n.zones.some((x) => x[0] === pa.zone) ? pa.zone : null;
      S.m.open[pa.floor] = S.m.zone && hasInside(n) ? pa.place : null; S.m.ptab = defaultTab(pa.floor, pa.place, S.m.zone);
      save(); render(); scrollTo('#map-box');
    },
    'map-zone': (el) => {
      const f = curFloor(); const id = S.m.sel[f]; const k = el.dataset.k;
      S.m.zone = el.tagName !== 'BUTTON' && S.m.zone === k ? null : k; S.m.dot = null; S.m.res = null;
      if (S.m.zone && hasInside(node(f, id))) S.m.open[f] = id;
      S.m.ptab = defaultTab(f, id, S.m.zone); save(); render();
      if (el.tagName !== 'BUTTON') peekLoc(); else scrollTo('#map-box');
    },
    'map-ptab': (el) => { S.m.ptab = el.dataset.k; save(); render(); },
    'map-scroll': () => { S.m.ptab = 'here'; save(); render(); scrollTo('#map-loc'); },
    'map-st': (el) => {
      const f = curFloor(); const id = S.m.sel[f]; const k = el.dataset.k; if ((pl(f, id).st || '') === k) return;
      setPl(f, id, { st: k }); const nm = placeName(f, id);
      log('map', `${nm}: ${(STATUS.find((x) => x[0] === k) || [])[1] || k}`, { f, w: nm, tag: k === 'cleared' ? 'cleared' : undefined });
      save(); render();
    },
    'map-flag': (el) => {
      const f = curFloor(); const id = S.m.sel[f]; const k = el.dataset.k; const on = !pl(f, id)[k]; setPl(f, id, { [k]: on }); const nm = placeName(f, id);
      log('map', k === 'boss' ? (on ? `${nm}: Boss defeated` : `${nm}: Boss back to alive`) : on ? `${nm}: stairwell found` : `${nm}: stairwell mark removed`, { f, w: nm, tag: on ? (k === 'boss' ? 'boss' : 'stairs') : undefined });
      save(); render();
    },
    'map-castle': (el) => { const q = el.dataset.k; S.m.castles[q] = !S.m.castles[q]; log('map', S.m.castles[q] ? `The ${q} castle has fallen` : `The ${q} castle is standing again`, { tag: S.m.castles[q] ? 'cleared' : undefined, w: `${q} castle` }); save(); render(); },
    'map-tok': (el) => { const all = picked(); const id = el.dataset.k; S.m.pick = all.includes(id) ? all.filter((x) => x !== id) : all.concat(id); save(); render(); },
    'map-move': () => {
      const f = curFloor(); const id = S.m.sel[f]; const n = node(f, id); if (!n) return;
      const z = S.m.zone && n.zones.some((x) => x[0] === S.m.zone) ? S.m.zone : null;
      const movers = moversNow(); if (!movers.length) return;
      // Before anyone moves: how long it takes and what waits there (gm/travel.js)
      const pv = Tr() ? plan(f, id, z) : null;
      // Fifth Floor: nobody leaves a quadrant until its castle falls (Core p.523). The GM can still move them.
      const q = quadOf(f, id);
      const stuck = (mapDef(f) || {}).style === 'bubble' && q ? movers.filter((t) => t.floor === f && t.place && quadOf(f, t.place) && quadOf(f, t.place) !== q && !S.m.castles[quadOf(f, t.place)]) : [];
      movers.forEach((t) => { t.floor = f; t.place = id; t.zone = z; });
      if (!pl(f, id).st) setPl(f, id, { st: 'visited' });
      if (z) setPl(f, id, { zs: Object.assign({}, pl(f, id).zs, { [z]: 1 }) });
      const who = movers.length === S.m.tokens.length && movers.length > 1 ? 'Everyone' : movers.map((t) => t.name).join(', ');
      const min = pv && pv.state === 'go' ? Tr().round5(pv.min) : 0;
      if (min) { S.m.time = S.m.time || {}; S.m.time[f] = num(S.m.time[f]) + min; }
      if (pv && pv.state !== 'here' && pv.state !== 'nobody') {
        // Met on the way but arriving somewhere safe: those get pinned to the last place on the way that isn't
        const stops = pv.legs.filter((l) => !l.inside).reduce((a, l) => a.concat([l.a, l.b]), []).reverse();
        const prev = stops.find((x) => { const xn = node(f, x); return xn && x !== id && !xn.safe && !xn.noMobs && !railDef(f, x); }) || null;
        S.m.trip = { at: Date.now(), f, id, z, who, from: pv.from && pv.from.floor === f && pv.state !== 'unplaced' ? placeName(f, pv.from.place) : '', min, pace: pace(), rough: !!S.m.rough,
          checks: pv.checks.map((c) => ({ kind: c.kind, n: c.n, on: c.on, name: c.name, per: c.per })), arr: pv.arr, areas: pv.areas, prev, rolled: false, res: [] };
      }
      log('travel', `${who} → ${n.name}${z ? ' (' + z + ')' : ''}${min ? ` • ${tLong(min)} at ${pace()} pace` : ''}`, { f, w: n.name, tag: 'move', n: min });
      S.m.ptab = 'travel'; save(); render();
      if (S.m.trip && S.m.trip.at > Date.now() - 1000) scrollTo('#map-travel');
      if (stuck.length) HUD.toast(`By the book, crawlers can’t leave their quadrant until its castle has fallen (Core p.523). Moved anyway: ${esc(stuck.map((t) => t.name).join(', '))}.`, { title: 'Castle still standing', kind: 'bad', ms: 7000 });
      const hostile = liveDots(dotsAt(f, id)).filter((d) => (d.kind === 'mob' || d.kind === 'boss') && (!z || d.zone === z));
      if (hostile.length) HUD.toast(`${esc(hostile.map(dotName).join(', '))} ${hostile.length === 1 ? 'is' : 'are'} here. Tap the red dot to run it.`, { title: 'Hostiles here', ms: 6000 });
    },
    'map-pace': (el) => { S.m.pace = el.dataset.k; save(); render(); },
    'map-rough': () => { S.m.rough = !S.m.rough; save(); render(); },
    'map-travel': () => { S.m.ptab = 'travel'; save(); render(); scrollTo('#map-loc'); },
    'map-trip-roll': () => {
      const t = S.m.trip; rollTrip();
      if (t && t.rolled) { const hits = (t.res || []).filter((x) => x.name); log('roll', `Travel checks to ${placeName(t.f, t.id)}: ${hits.length ? hits.map((x) => x.name).join(', ') : 'nothing met'}`, { f: t.f, w: placeName(t.f, t.id) }); }
      save(); render(); scrollTo('#map-trip', 'start');
    },
    'map-trip-x': () => { S.m.trip = null; save(); render(); },
    'map-trip-clock': async () => {
      const t = S.m.trip; if (!t || t.clocked || !api().setClock) return;
      const h = Math.round(t.min / 60); const cur = num((api().settings() || {}).clock, NaN); if (!h || !Number.isFinite(cur)) return;
      try { t.clocked = h; save(); await api().setClock(cur - h); } catch (e) { t.clocked = 0; if (api().fail) api().fail(e); }
      render();
    },
    'map-tset': (el) => {
      const T = Tr(); if (!T) return; const f = curFloor(); const k = el.dataset.k; const d = num(el.dataset.d);
      const tv = Object.assign({ mi: {} }, S.m.travel || {}); tv.mi = Object.assign({}, tv.mi);
      if (k === 'mi') tv.mi[f] = Math.max(0.5, Math.min(30, T.miOf(f, tv) + d * 0.5));
      else if (k === 'stopMin') tv.stopMin = Math.max(1, Math.min(60, num(T.settings(tv).stopMin) + d));
      else if (k === 'inside') tv.inside = Math.max(0.25, Math.min(5, num(T.settings(tv).inside) + d * 0.25));
      S.m.travel = tv; save(); render();
    },
    'map-tset-reset': () => { S.m.travel = {}; save(); render(); },
    'map-time-reset': () => { const f = curFloor(); S.m.time = Object.assign({}, S.m.time, { [f]: 0 }); save(); render(); },
    'map-roll': (el) => {
      const f = curFloor(); const id = S.m.sel[f] || null; const n = id ? node(f, id) : null; const k = el.dataset.k;
      const z = n && S.m.zone && n.zones.some((x) => x[0] === S.m.zone) ? S.m.zone : null;
      S.m.res = null; S.m.dot = null;
      if (k === 'event') S.m.res = { type: 'event', rows: rollEvent(f, id) };
      else if (k === 'quest') {
        if (!Qst()) return;
        Qst().rollNow({ floor: f, area: n && n.area && n.area !== 'any' ? n.area : 'any', zone: z });
        S.m.res = { type: 'quest' };
        // Rolled anywhere: open the Quest's own place
        const q = Qst().state.cur; if (!id && q && q.area) { S.m.sel[f] = q.area; S.m.zone = null; if (S.m.open[f] && S.m.open[f] !== q.area) S.m.open[f] = null; }
      } else {
        if (!Enc()) return;
        let d = null;
        if (n) d = rollDot(f, id, k, z);
        else {
          // Anywhere on the Floor: the creature's own place gets the dot
          const e = Enc().gen({ floor: f, area: 'any', kind: k, size: sizeHere(f, null), strength: strength() });
          if (e.who.length) {
            const pid = e.area && nodeIds(f).includes(e.area) ? e.area : (nodeIds(f).find((x) => (node(f, x) || {}).area === 'any') || nodeIds(f)[0]);
            const pn = node(f, pid); const zz = pn && pn.zones.length ? pick(pn.zones)[0] : null;
            d = addDot(f, pid, zz, e); S.m.sel[f] = pid; S.m.zone = null; if (S.m.open[f] && S.m.open[f] !== pid) S.m.open[f] = null;
          }
        }
        if (!d) { HUD.toast('Nothing of that kind lives here in the books.', { title: 'Nothing to roll' }); render(); return; }
        S.m.dot = d.id; if (Enc()) { Enc().state.cur = d.enc; LS.set('gm.encCur', d.enc); }
        Object.assign(Enc().state.opts, { floor: f, area: d.enc.area || 'any', kind: k }); LS.set('gm.encGen', Enc().state.opts);
        log('roll', `${DOT_NAME[k] || k} at ${placeName(f, d.place)}${d.zone ? ' (' + d.zone + ')' : ''}: ${dotName(d)}`, { f, w: placeName(f, d.place) });
      }
      if (k === 'event' && S.m.res) S.m.res.rows.forEach((x) => log('roll', `${x.title}: ${x.n}. ${x.text}`, { f }));
      if (k === 'quest' && Qst() && Qst().state.cur) log('roll', `Rolled a Quest: ${Qst().state.cur.title}`, { f, w: id ? placeName(f, id) : undefined });
      S.m.ptab = 'here'; save(); render(); showCard();
    },
    'map-populate': (el) => {
      const f = curFloor(); let made = 0;
      if (el.dataset.k === 'floor') nodeIds(f).forEach((pid) => { const pn = node(f, pid); if (pn && pn.area && pn.area !== 'any' && !pn.safe && !pn.noMobs) made += populate(f, pid, true); });
      else { made = populate(f, S.m.sel[f]); S.m.ptab = 'here'; }
      if (made) log('roll', `Populated ${el.dataset.k === 'floor' ? `Floor ${f}` : placeName(f, S.m.sel[f])}: ${made} dot${made === 1 ? '' : 's'}`, { f });
      save(); render();
      HUD.toast(`${made} dot${made === 1 ? '' : 's'} placed. Red = hostile, white = NPC, blue = crawler. Tap one to open it.`, { title: 'Populated' });
    },
    'map-clear': (el) => {
      const f = curFloor(); const id = S.m.sel[f];
      const here2 = new Set(nodeIds(f)); const keep = (d) => !(d.floor === f && here2.has(d.place) && (el.dataset.k === 'floor' || d.place === id));
      const n = S.m.dots.filter((d) => !keep(d)).length; if (!n || !confirm(`Remove ${n} dot${n === 1 ? '' : 's'}? Their fights stay on the Fight tab.`)) return;
      S.m.dots = S.m.dots.filter(keep); if (!S.m.dots.some((d) => d.id === S.m.dot)) S.m.dot = null;
      log('map', `Cleared ${n} dot${n === 1 ? '' : 's'} from ${el.dataset.k === 'floor' ? `Floor ${f}` : placeName(f, id)}`, { f }); save(); render();
    },
    'map-q-open': (el) => { const q = Qst() && Qst().state.lib.find((x) => x.id === el.dataset.k); if (!q) return; Qst().state.cur = copy(q); LS.set('gm.questCur', Qst().state.cur); S.m.dot = null; S.m.res = { type: 'quest' }; S.m.ptab = 'here'; save(); render(); showCard(); },
    'dot-close': () => { S.m.dot = null; save(); render(); },
    'dot-open': (el) => openDot(el.dataset.k),
    'dot-down': (el) => {
      const d = S.m.dots.find((x) => x.id === el.dataset.k); if (!d) return;
      d.st = d.st === 'down' ? 'active' : 'down';
      if (d.kind === 'boss' && d.st === 'down') setPl(d.floor, d.place, { boss: true });
      const nm = placeName(d.floor, d.place); const talk = d.kind === 'npc' || d.kind === 'crawler';
      log(talk ? 'map' : 'fight', d.st === 'down' ? `${dotName(d)} ${talk ? 'dealt with' : 'defeated'} at ${nm}` : `${dotName(d)} back on the map at ${nm}`,
        { f: d.floor, w: d.kind === 'boss' ? `${dotName(d)} (${nm})` : nm, tag: d.st === 'down' && d.kind === 'boss' ? 'boss' : undefined });
      save(); render();
    },
    'dot-del': (el) => { S.m.dots = S.m.dots.filter((x) => x.id !== el.dataset.k); if (S.m.dot === el.dataset.k) S.m.dot = null; save(); render(); },
    'map-ev-send': async () => { const r = S.m.res; if (!r || r.type !== 'event') return; for (const x of r.rows) await api().send(api().selIds(), 'note', { title: x.title, text: `${x.n}: ${x.text}` }, x.title); },
    'map-tok-add': () => { const i = $('#map-tok-name'); const name = (i && i.value || '').trim(); if (!name) return; S.m.tokens.push({ id: 't' + Date.now().toString(36), name: name.slice(0, 24), floor: curFloor(), place: null, zone: null }); if (Array.isArray(S.m.pick)) S.m.pick = null; save(); render(); },
    'map-tok-del': (el) => { S.m.tokens = S.m.tokens.filter((t) => t.id !== el.dataset.k); save(); render(); },
    'map-reset': () => {
      const f = curFloor(); if (!confirm(`Clear Floor ${f}’s explored marks, notes, castles and dots? Tokens stay where they are.`)) return;
      Object.keys(S.m.places).filter((k) => k.startsWith(f + ':')).forEach((k) => delete S.m.places[k]);
      S.m.dots = S.m.dots.filter((d) => d.floor !== f); S.m.dot = null;
      if ((mapDef(f) || {}).style === 'bubble') S.m.castles = {};
      log('map', `Floor ${f}’s marks and dots reset`, { f }); save(); render();
    },
  };
  const input = {
    'map-note': (v) => { const f = curFloor(); setPl(f, S.m.sel[f], { note: String(v).slice(0, 600) }); save(); },
    'map-theme': (v) => setTheme(curFloor(), String(v)),
  };
  // The campaign's copy wins when it's newer (another device moved the party)
  function merge(remote) {
    if (!remote || typeof remote !== 'object') { if (connected() && S.m.at) save(); return; }
    if (num(remote.at) > num(S.m.at)) { S.m = Object.assign(BLANK(), remote, { res: null }); if (!Array.isArray(S.m.dots)) S.m.dots = []; LS.set('gm.map', S.m); themesNow(); }
  }
  // Phones get the map on its side; redraw when the window crosses that width
  let lastTall = tall();
  root.addEventListener('resize', () => { const t = tall(); if (t !== lastTall) { lastTall = t; if (GMx().tab === 'map' || !GMx().cloud) render(); } });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.closest && e.target.closest('svg [data-g]')) { e.preventDefault(); e.target.closest('[data-g]').dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });

  // New session (gm/log.js): dots, open cards and the pending trip go; explored and cleared places, Bosses down,
  // stairwells, castles, notes, tokens, themes and time on each Floor stay
  function newSession() {
    S.m.dots = []; S.m.dot = null; S.m.res = null; S.m.trip = null; S.m.pick = null; S.m.zone = null; S.m.open = {}; S.m.sel = {}; S.m.ptab = 'about'; S.m.log = [];
    save();
  }
  // The party moved Floors (Party tab): the Map, and every tab with it, follows
  function goFloor(n) { if (!floors().includes(num(n))) return; S.m.floor = num(n); S.m.zone = null; S.m.dot = null; S.m.res = null; S.m.ptab = S.m.sel[n] ? S.m.ptab : 'about'; save(); }
  // Put an encounter rolled elsewhere (a Quest's Mobs or Boss) on the map and open it
  function pinEnc(e, f, placeId, zone) {
    if (!e) return; const f2 = num(f, curFloor()); const pid = placeId && node(f2, placeId) ? placeId : e.area;
    let d = S.m.dots.find((x) => x.id === e.id);
    if (!d) d = addDot(f2, pid, zone || null, copy(e));
    GMx().tab = 'map'; openDot(d.id);
  }
  root.GMMap = { view, act, input, merge, here, show, pinEnc, focusEnc, setTheme, curFloor, goFloor, newSession, state: S };
})(window);
