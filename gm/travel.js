/* Crawler HUD — GM console: travel time between squares and how many encounters to roll (hud-v49; House themes, hud-v51).
 *
 * Time (book): Core Table 5, Travel Pace (pp.70–71). Fast 4 miles an hour, Normal 3, Slow 2. Fast gives Disadvantage
 *   on Perception and Survival Checks to notice danger and find the way and no Hide in Shadows; Slow gives Advantage.
 *   A day's travel is 10 hours of the 30-hour day; past that, an Unopposed Endurance Check every 2 more hours or a
 *   level of Fatigue (Core p.71). Darkness makes the ground Difficult Terrain, which costs double (Core p.69).
 * Distance (House): the books give no distances between the places on these maps, so each map step has a House
 *   number of miles the GM can change. Floor 4 is ridden by train: stops follow the drawn length of each stretch, at a
 *   House number of minutes per stop.
 * Encounters (House): the books set no random-encounter rate. These rules are built from what they do say:
 *   on the way, one check per hour on foot (per five stops on a train), with odds by the ground crossed;
 *   on arrival, one encounter the first time in a Neighborhood (Weak at its outskirts, Toolkit p.14) or a quarter.
 */
(function (root) {
  'use strict';
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const Q = () => root.QUEST_DATA || { maps: {} };
  const mapDef = (f) => (Q().maps || {})[f] || null;

  const PACE = {
    Fast: { mph: 4, ft: 400, day: 38, fx: 'Disadvantage on Perception and Survival Checks to notice danger and find the way, and no Hide in Shadows.' },
    Normal: { mph: 3, ft: 300, day: 29, fx: 'No bonus or penalty.' },
    Slow: { mph: 2, ft: 200, day: 20, fx: 'Advantage on Perception and Survival Checks to notice danger and find the way.' },
  };
  const PACE_REF = 'Core Table 5, pp.70–71';
  // House distances: miles per map step on each Floor, minutes per train stop, and miles between quarters
  const DEF = { mi: { 1: 3, 2: 3, 3: 2, 5: 6 }, stopMin: 10, stopsPerUnit: 3, inside: 0.5, insideQuest: 1, insideTrain: 0.25 };
  // The ground crossed between squares, and the odds of meeting something there on each check (House)
  const GROUND = {
    hall: { name: 'the hallways', on: 2, per: 'hour', why: 'Hallways carry crawlers and Mobs alike, so they’re prime places for conflict (Atlas p.10).' },
    liminal: { name: 'the liminal spaces', on: 1, per: 'hour', why: 'Mobs rarely venture from home, but never let the party feel too safe there (Core p.266).' },
    train: { name: 'the trains', on: 3, per: 'five stops', why: 'Mobs board at stations as part of their routine and ride exactly five stops (Core p.429).' },
    open: { name: 'the quadrant', on: 2, per: 'hour', why: 'Open ground inside the bubble, and feral creatures start to appear on this Floor (Core p.523).' },
    lacuna: { name: 'the Lacuna', on: 1, per: 'hour', why: 'A few stray Mobs that mostly stay out of the way: really dangerous or really boring (Core p.524).' },
  };
  // What a check that hits turns out to be (House d6)
  const MEET = [[4, 'mob', 'Mobs'], [5, 'crawler', 'another crawler (Mobs if the books put none here)'], [6, 'npc', 'an NPC']];

  const settings = (s) => Object.assign({ mi: {}, stopMin: DEF.stopMin, inside: DEF.inside }, s || {});
  // A House theme (gm/themes.js) brings its own miles per step and its own ground between places
  const miOf = (f, s) => num((settings(s).mi || {})[f], ((mapDef(f) || {}).theme && mapDef(f).miles) || DEF.mi[f] || 3);
  const floorGround = (f, id) => { const m = mapDef(f) || {}; if (m.theme) return 'hall'; return f <= 2 ? 'hall' : f === 3 ? 'liminal' : f === 4 ? 'train' : id === 'lacuna' ? 'lacuna' : 'open'; };
  // The ground's name, odds and reason: a theme's own ground stands in for the hallways
  const groundOf = (f, k) => { const m = mapDef(f) || {}; return k === 'hall' && m.theme && m.ground ? m.ground : GROUND[k]; };

  // ---------- the graph of squares on a Floor map ----------
  const cache = {};
  function graph(f, s) {
    const m = mapDef(f); if (!m) return { edges: [], lines: {} };
    const mi = miOf(f, s); const ck = `${f}|${mi}|${m.theme || 'canon'}`;
    if (cache[ck]) return cache[ck];
    const E = []; const lines = {};
    const add = (a, b, o) => { if (a === b) return; const k = [a, b].sort().join('|'); const old = E.find((e) => e.k === k);
      if (old) { if (o.kind === 'train' && o.stops < old.stops) Object.assign(old, o, { a, b, k }); if (o.line && old.lines && !old.lines.includes(o.line)) old.lines.push(o.line); return; }
      E.push(Object.assign({ a, b, k }, o, o.line ? { lines: [o.line] } : {})); };
    if (m.style === 'hall') {
      // A hallway runs along each link; neighboring squares on it are joined
      const at = {}; m.nodes.forEach(([id, c, r]) => { at[`${c},${r}`] = id; });
      m.links.forEach(([c1, r1, c2, r2]) => {
        const dc = Math.sign(c2 - c1); const dr = Math.sign(r2 - r1); let prev = null; let pc = 0; let pr = 0;
        for (let c = c1, r = r1, i = 0; i < 99; c += dc, r += dr, i++) {
          const id = at[`${c},${r}`];
          if (id) { if (prev) { const cells = Math.max(Math.abs(c - pc), Math.abs(r - pr)); add(prev, id, { kind: 'hall', mi: cells * mi, cells }); } prev = id; pc = c; pr = r; }
          if (c === c2 && r === r2) break;
        }
      });
    } else if (m.style === 'ruin') {
      // The Over City: the liminal spaces at the middle; the outer column reaches them through its row's inner place
      const hub = m.nodes.find((n) => n[0] === m.hub); const [hc, hr] = [hub[1], hub[2]];
      const at = {}; m.nodes.forEach(([id, c, r]) => { at[`${c},${r}`] = id; });
      m.nodes.forEach(([id, c, r]) => {
        if (id === m.hub) return;
        let to = m.hub; let tc = hc; let tr = hr;
        if (Math.max(Math.abs(c - hc), Math.abs(r - hr)) > 1) { const nc = c - Math.sign(c - hc); if (at[`${nc},${r}`]) { to = at[`${nc},${r}`]; tc = nc; tr = r; } }
        const cells = Math.hypot(c - tc, r - tr);
        add(to, id, { kind: 'liminal', mi: Math.round(cells * mi * 10) / 10, cells, road: true });
      });
    } else if (m.style === 'rail') {
      // Stations along each line; stops follow the drawn length of each stretch (House)
      const stationAt = (p) => (m.nodes.find((n) => Math.abs(n[1] - p[0]) < 0.01 && Math.abs(n[2] - p[1]) < 0.01) || [])[0];
      m.rails.forEach((r) => {
        const idx = r.pts.map((p, i) => [stationAt(p), i]).filter((x) => x[0]);
        lines[r.id] = { label: r.label, stations: idx.map((x) => x[0]) };
        for (let j = 1; j < idx.length; j++) {
          const [a, i0] = idx[j - 1]; const [b, i1] = idx[j]; let len = 0;
          for (let i = i0 + 1; i <= i1; i++) len += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]);
          add(a, b, { kind: 'train', stops: Math.max(1, Math.round(len * DEF.stopsPerUnit)), line: r.id, seg: [r.id, i0, i1] });
        }
      });
    } else if (m.style === 'bubble') {
      // Places side by side in a quadrant; next-door quadrants meet at their borders; the Lacuna lies outside
      m.quads.forEach(([q, ids], qi) => ids.forEach((id, k) => { if (k) add(ids[k - 1], id, { kind: 'open', mi, quad: q, row: [qi, k - 1] }); }));
      [[0, 1], [2, 3], [0, 2], [1, 3]].forEach(([x, y]) => {
        const A = m.quads[x]; const B = m.quads[y]; if (!A || !B) return;
        A[1].forEach((a) => B[1].forEach((b) => add(a, b, { kind: 'open', mi, cross: [A[0], B[0]] })));
      });
      const all = m.quads.reduce((l, q) => l.concat(q[1]), []);
      (m.outside || []).forEach((L) => all.forEach((p) => add(p, L, { kind: 'lacuna', mi, lacuna: true })));
    }
    cache[ck] = { edges: E, lines };
    return cache[ck];
  }

  // Minutes for one stretch at this pace
  function edgeMin(e, s, pace, rough) {
    if (e.kind === 'train') return e.stops * num(settings(s).stopMin, DEF.stopMin);
    if (e.kind === 'board') return 0;
    return (e.mi / (PACE[pace] || PACE.Normal).mph) * 60 * (rough ? 2 : 1);
  }
  const round5 = (m) => Math.max(0, Math.round(m / 5) * 5);
  const fmt = (m) => { m = round5(m); if (m < 60) return `${m} min`; const h = Math.floor(m / 60); const r = m % 60; return r ? `${h} h ${r} min` : `${h} h`; };
  const fmtShort = (m) => { m = round5(m); if (m < 60) return `${m}m`; const h = Math.floor(m / 60); const r = m % 60; return r ? `${h}h${String(r).padStart(2, '0')}` : `${h}h`; };

  // Squares next to this one, with the stretch that joins them
  function neighbors(f, id, s) {
    const G = graph(f, s);
    const out = G.edges.filter((e) => e.a === id || e.b === id).map((e) => Object.assign({}, e, { to: e.a === id ? e.b : e.a }));
    const line = G.lines[id];
    if (line) line.stations.forEach((st) => out.push({ kind: 'board', to: st, line: id }));
    Object.keys(G.lines).forEach((L) => { if (G.lines[L].stations.includes(id)) out.push({ kind: 'board', to: L, line: L }); });
    return out;
  }

  // The quickest way from one square to another. Lines on Floor 4 are boarded at a station, never ridden through;
  // squares in `avoid` (a Boss room: once in, the only way out is to beat the Boss, Atlas p.14) are never passed through.
  function route(f, from, to, s, pace, rough, avoid) {
    if (!from || !to || from === to) return null;
    const G = graph(f, s); const lineIds = Object.keys(G.lines);
    const ids = new Set([from, to]); G.edges.forEach((e) => { ids.add(e.a); ids.add(e.b); }); lineIds.forEach((L) => ids.add(L));
    const dist = {}; const prev = {}; const done = new Set();
    ids.forEach((i) => { dist[i] = Infinity; }); dist[from] = 0;
    for (;;) {
      let u = null; ids.forEach((i) => { if (!done.has(i) && dist[i] < Infinity && (u == null || dist[i] < dist[u])) u = i; });
      if (u == null || u === to) break;
      done.add(u);
      if ((lineIds.includes(u) || (avoid || []).includes(u)) && u !== from) continue;
      neighbors(f, u, s).forEach((e) => {
        const c = dist[u] + edgeMin(e, s, pace, rough) + 0.001;
        if (c < dist[e.to]) { dist[e.to] = c; prev[e.to] = { from: u, e }; }
      });
    }
    if (!(dist[to] < Infinity)) return { ok: false, legs: [] };
    const legs = []; let cur = to;
    while (cur !== from) { const p = prev[cur]; legs.unshift(Object.assign({}, p.e, { a: p.from, b: cur, min: edgeMin(p.e, s, pace, rough) })); cur = p.from; }
    return { ok: true, legs, min: legs.reduce((t, l) => t + l.min, 0) };
  }

  // How many checks the legs of a trip call for, by the ground they cross
  function checks(f, legs) {
    const by = {};
    legs.forEach((l) => {
      if (l.kind === 'board' || l.inside) return;
      const k = l.kind === 'train' ? 'train' : l.kind === 'hall' ? 'hall' : l.kind === 'liminal' ? 'liminal' : l.kind === 'lacuna' ? 'lacuna' : 'open';
      by[k] = by[k] || { min: 0, stops: 0 }; by[k].min += l.min; by[k].stops += num(l.stops);
    });
    return Object.keys(by).map((k) => {
      const n = k === 'train' ? Math.ceil(by[k].stops / 5) : Math.ceil(by[k].min / 60 - 1e-9);
      return Object.assign({ kind: k, n: Math.max(by[k].min > 0 || by[k].stops > 0 ? 1 : 0, n) }, groundOf(f, k));
    }).filter((c) => c.n > 0);
  }

  // What waits on arrival. o: { node, floor, id, zone, status, zoneSeen, hasMobs }
  function arrival(o) {
    const n = o.node; if (!n) return { none: true, why: '' };
    if (n.safe) return { none: true, why: 'Safe: no Mobs attack here (Atlas p.11). An NPC can still turn up.' };
    if (n.noMobs) return { none: true, why: 'The books give no Mobs here; it’s a neutral zone, not a saferoom (Core p.26).' };
    if (n.kind === 'Boss room') return { boss: true, why: 'Its Boss is inside, and once you’re in, the only way out is to beat it (Atlas p.14).' };
    if (!/Neighborhood|Quest/.test(n.kind)) {
      const g = floorGround(o.floor, o.id); const G2 = groundOf(o.floor, g);
      return { check: true, on: G2.on, ground: g, why: `Not a Neighborhood: one check, as on the way through ${G2.name}.` };
    }
    if (!o.hasMobs) return { none: true, why: 'The books give no Mobs to roll here. Roll an NPC or a Quest if you want one.' };
    if (o.status === 'cleared') return { none: true, why: 'Cleared: nothing new turns up unless you want it to.' };
    if (o.zone) {
      if (!o.zoneSeen) return { n: 1, why: 'First time in this quarter: each quarter in the books has its own scene and Mobs (Core p.262).' };
      return { check: true, on: 2, why: 'They’ve been in this quarter before.' };
    }
    if (o.status === 'visited') return { check: true, on: 2, strength: 'Weak', why: 'They’ve been here before. A group that turns up comes Weak, at the outskirts (Toolkit p.14).' };
    return { n: 1, strength: 'Weak', why: 'First time here: one encounter, Weak, at the outskirts (Toolkit p.14 suggests Weak groups there).' };
  }

  // Miles between the quarters of a place (House)
  const insideMi = (f, n, s) => (/Quest/.test((n || {}).kind || '') ? DEF.insideQuest : (mapDef(f) || {}).style === 'rail' ? DEF.insideTrain : num(settings(s).inside, DEF.inside));
  const meet = (r) => (MEET.find((x) => r <= x[0]) || MEET[0]);
  const onText = (on) => (on === 1 ? '1' : `1–${on}`);

  const clearCache = () => { Object.keys(cache).forEach((k) => delete cache[k]); };
  root.GMTravel = { PACE, PACE_REF, DEF, GROUND, MEET, graph, neighbors, route, checks, arrival, edgeMin, insideMi, fmt, fmtShort, round5, meet, onText, floorGround, groundOf, miOf, settings, clearCache };
})(window);
