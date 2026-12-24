/* Crawler HUD — GM console: the Quest log and Quest generator (hud-v44; hud-v52: the Map's Floor, log first).
 * On the Map's Floor, pick a place (or anywhere), where the Quest comes from (the books, generated, or either),
 * Group or Individual, and how hard. A Quest has a hook, someone who gives it, a goal, stages, a twist,
 * a clock, the Mobs and maybe the Boss in the way, and the reward:
 *   Floors 3+: official Quests (Core p.20). A Quest Box (Atlas p.21) and at least 1 Level each (Core p.170).
 *   Floors 1–2: Quest-like content (Toolkit pp.12, 61). An achievement box, or, if the GM runs it as the
 *               AI testing its Quest system (Toolkit p.127), a Quest Box and a Level.
 * Book Quests and Story Arcs are paraphrased with their pages (gm/quests-data.js). Anything the books
 * don't give is rolled on short House tables and labeled House.
 * Opposition comes from the encounter engine (gm/encounters.js), so it has stat blocks, Table 3 counts,
 * Health Bars and loot; it goes on the map or straight into the Fight tab.
 */
(function (root) {
  'use strict';
  const HUD = root.HUD; const R = root.Rules; const E = root.Equipment; const K = root.LootKit;
  const { esc } = HUD;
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
  const Q = () => root.QUEST_DATA || { places: {}, house: {}, tutorial: {}, rules: {} };
  const ENC = () => root.ENC_DATA || { floors: {} };
  const Enc = () => root.GMEnc;

  const SRC = [['mix', 'Either'], ['book', 'From the books'], ['house', 'Generated']]; // on a themed Floor, "From the books" reads "Written for …"
  const WHO = [['Group', 'Group'], ['Individual', 'Individual']];
  const DIFF = ['Easy', 'Standard', 'Hard', 'Deadly'];
  const TIER_ORDER = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Legendary', 'Celestial'];

  const S = {
    opts: Object.assign({ floor: null, area: 'any', src: 'mix', who: 'Group', diff: 'Standard', test: false }, LS.get('gm.questGen', {})),
    cur: LS.get('gm.questCur', null),
    lib: LS.get('gm.questLib', []),
    rng: Math.random,
  };
  const saveOpts = () => LS.set('gm.questGen', S.opts);
  const saveCur = () => LS.set('gm.questCur', S.cur);
  const render = () => { if (api().render) api().render(); };
  const rint = (n, rng) => Math.floor((rng || S.rng)() * n);
  const pick = (list, rng) => (list && list.length ? list[rint(list.length, rng)] : null);
  // House tables shrink or grow by Floor, so a result reads "6 of 11" (an even pick from the list), not a die size
  const roll = (list, rng) => { if (!list || !list.length) return null; const n = 1 + rint(list.length, rng); return { n, die: list.length, row: list[n - 1] }; };

  // ---------- places ----------
  const floorsAvail = () => Object.keys(ENC().floors || {}).map(Number).filter((f) => ENC().floors[f]).sort((a, b) => a - b);
  const floorDef = (f) => (ENC().floors || {})[f] || null;
  const areas = (f) => ((floorDef(f) || {}).areas || []);
  const areaDef = (f, id) => areas(f).find((a) => a.id === id) || null;
  const P = (id) => (Q().places || {})[id] || {};
  const bookRef = (id, p) => `${P(id).b || 'Core'} p.${p}`;
  const curFloor = () => {
    const list = floorsAvail(); const want = num(api().viewFloor ? api().viewFloor() : api().floor ? api().floor() : 1, 1);
    return list.includes(want) ? want : list.length ? list.reduce((b, f) => (Math.abs(f - want) < Math.abs(b - want) ? f : b), list[0]) : want;
  };
  const partySize = () => (Enc() && Enc().state.opts.size) || (connected() && api().party ? api().party().length : 0) || 4;
  // Ready-made Quests (gm/krampus-quests.js), while their theme is on this Floor
  const ready = (f) => (f === 1 && ((Q().maps || {})[1] || {}).theme === 'krampus' && root.KRAMPUS_F1 && root.KRAMPUS_F1.quests) || [];
  const readyId = (k) => `krq1-${k.id}`;
  const hasBook = (id) => { if (ready(1).some((k) => k.area === id)) return true; const p = P(id); return !!(p.quest || (p.arcs && p.arcs.length) || (p.tq && p.tq.length)); };
  // A House theme on this Floor (gm/themes.js): its written Quests stand where the books' would
  const themed = (f) => !!((Q().maps || {})[f] || {}).theme;
  const themeName = (f) => ((Q().maps || {})[f] || {}).themeName || '';
  const srcLabel = (f, k) => (k === 'book' && themed(f) ? `Written for ${themeName(f)}` : (SRC.find((x) => x[0] === k) || [])[1] || k);
  const officialOn = (f) => f >= 3;
  const zonesOf = (id) => (P(id).zones || []).map((z) => z[0]);
  const GENERIC_ZONES = {
    1: ['a side hallway', 'a dead-end room', 'the next intersection'], 2: ['a side hallway', 'a collapsed room', 'the next intersection'],
    3: ['the ruins', 'a collapsed street', 'an old watchtower'], 4: ['the next station', 'the last car', 'a service tunnel'], 5: ['the quadrant’s edge', 'the castle approach', 'a hidden cave'],
  };

  // Names from the Encounter engine's pools
  const poolNames = (f, area, kind) => (Enc() ? Enc().pool(f, area, kind) : []).map((m) => m.name);
  function pluralMob(n) {
    if (/s$|elves$|kin$|folk$|people$|grulke$|fish$|sheep$|mudges?$/i.test(n)) return n;
    if (/[^aeiou]y$/i.test(n)) return n.slice(0, -1) + 'ies';
    return n + 's';
  }
  const fill = (t, ctx) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => (ctx[k] != null ? ctx[k] : m));

  // ---------- rolling ----------
  function encFor(f, area, kind, size, strength, rng) {
    if (!Enc()) return null;
    const here = area && Enc().pool(f, area, kind).length ? area : 'any';
    if (!Enc().pool(f, here, kind).length) return null;
    return Enc().gen({ floor: f, area: here, kind, size, strength }, rng);
  }
  function tierShift(t, d) { const i = TIER_ORDER.indexOf(t); return TIER_ORDER[Math.max(0, Math.min(TIER_ORDER.length - 1, (i < 0 ? 0 : i) + d))]; }
  function fillBox(tier, type, f, rng) {
    const b = E.rollBox(tier, type, rng);
    return { tier: b.tier, type: b.type, custom: '', name: '', gold: b.gold, items: b.items.map((x) => { const sp = K.fromBook(x.eq, { floor: f }); sp.qty = x.qty; return sp; }) };
  }
  function bossLevels(q) {
    const w = q.bossEnc && q.bossEnc.who[0]; if (!w) return null;
    const tierName = String(w.kind || '').split(' ')[0];
    const i = (E.BOSS_TIERS || []).findIndex((b) => b.boss.toLowerCase() === tierName.toLowerCase());
    return i >= 0 ? { n: i + 1, tier: E.BOSS_TIERS[i].boss } : null;
  }
  const readyDef = (q) => (q.ready ? ((root.KRAMPUS_F1 || {}).quests || []).find((k) => k.id === q.ready) : null);
  function rollReward(q, rng) {
    const H = Q().house; const p = P(q.area); const f = q.floor;
    const bk = q.kind === 'quest' && p.quest && p.quest.box ? p.quest.box : q.kind === 'arc' && q.arc && q.arc.box ? q.arc.box : null;
    const r = { levels: 0 };
    if (bk && (q.official || bk.type !== 'Quest')) {
      r.box = Object.assign(fillBox(bk.tier, bk.type, f, rng), { src: 'book', ref: bookRef(q.area, bk.p), note: bk.note || '' });
    } else if (q.official) {
      const tier = (H.tiers[q.who] || H.tiers.Group)[q.diff] || 'Silver';
      r.box = Object.assign(fillBox(tier, 'Quest', f, rng), { src: 'house', note: `${q.who} Quest, ${q.diff}` });
    } else {
      // Quest-like on a Tutorial Floor: an achievement box (Atlas p.20)
      const tier = H.tutorialTiers[q.diff] || 'Bronze'; const type = (readyDef(q) || {}).box || pick(['Adventurer', 'Survivor’s', 'Looter'], rng);
      r.box = Object.assign(fillBox(tier, type, f, rng), { src: 'house', achievement: true, note: 'An achievement box. Tutorial achievements are plentiful and generous (Atlas p.20).' });
    }
    if (q.official === true) { r.levels = 1; r.levelsRef = 'Core p.170'; } else if (q.official === 'test') { r.levels = 1; r.levelsRef = 'Toolkit p.134'; }
    const bl = bossLevels(q); if (bl) { r.bossLevels = bl.n; r.bossTier = bl.tier; }
    const bb = q.bossEnc && q.bossEnc.loot && q.bossEnc.loot.box;
    if (bb && !bb.setTier) { r.bossBox = copy(bb); r.map = q.bossEnc.loot.map || ''; }
    const b = roll(H.bonus, rng);
    if (b) r.bonus = Object.assign({}, b.row, { tier: tierShift(r.box.tier, -1), roll: `${b.n} of ${b.die}` });
    return r;
  }
  function rollTwist(f, rng) {
    const list = (Q().house.twists || []).filter((t) => (!t.min || f >= t.min) && (!t.floor || (t.floor === f && !themed(f))));
    const r = roll(list, rng); return r ? { text: r.row.t, roll: `${r.n} of ${r.die}` } : null;
  }
  function rollClock(f, rng) {
    const list = (Q().house.clocks || []).filter((t) => (!t.min || f >= t.min) && (!t.floor || (t.floor === f && !themed(f))));
    const r = roll(list, rng); return r ? { text: r.row.t, roll: `${r.n} of ${r.die}` } : null;
  }
  function rollHook(q, rng) {
    const hooks = P(q.area).hooks || [];
    if (hooks.length && (q.src === 'book' || q.src === 'theme' || rng() < 0.75)) { const h = pick(hooks, rng); return P(q.area).theme ? { text: h[0], src: 'house', ref: `House: ${P(q.area).themeName}` } : { text: h[0], src: 'book', ref: bookRef(q.area, h[1]) }; }
    const r = roll(Q().house.hooks, rng); return r ? { text: r.row, src: 'house', roll: `${r.n} of ${r.die}` } : null;
  }
  // The context every House sentence is filled from
  function context(q, rng) {
    const f = q.floor; const H = Q().house; const p = P(q.area);
    const w = q.enc && q.enc.who[0]; const bw = q.bossEnc && q.bossEnc.who[0];
    const mobs = poolNames(f, q.area, 'mob');
    const mob2 = pick(mobs.filter((n) => !w || n !== w.name), rng);
    const npcs = poolNames(f, q.area, 'npc');
    const crawlers = (Enc() ? Enc().pool(f, q.area, 'crawler') : []).filter((c) => !c.attacks).map((c) => c.name);
    const z = zonesOf(q.area).length ? zonesOf(q.area) : ((Q().maps || {})[f] || {}).zonesGeneric || GENERIC_ZONES[f] || GENERIC_ZONES[1];
    const zs = z.slice().sort(() => rng() - 0.5);
    const a = areaDef(f, q.area);
    const lines = ['the Chartreuse Line', 'the Conga Line', 'the Fuschia Line', 'a colored line'];
    return {
      mob: w ? w.name : (mobs[0] || 'Mob'), mobs: w ? pluralMob(w.name) : mobs[0] ? pluralMob(mobs[0]) : 'the Mobs', count: w ? w.count : 3,
      mobs2: mob2 ? pluralMob(mob2) : 'their rivals', boss: bw ? bw.name : 'the Boss',
      npc: pick(npcs, rng) || 'a terrified local', crawler: pick(crawlers, rng) || 'a lost crawler',
      zone: zs[0] || 'here', zone2: zs[1] || zs[0] || 'there', zone3: zs[2] || zs[0] || 'there',
      item: pick((H.items[f] || []).concat(H.items.any || []), rng), n: 3 + rint(3, rng), crime: pick(H.crimes, rng),
      line: q.area === 'training-day' ? 'a colored line' : a && /line/i.test(a.name) ? 'the ' + a.name.replace(/^The /, '') : pick(lines, rng),
      quad: p.quad || 'quadrant’s', castle: p.castle || 'the quadrant’s castle', place: a ? a.name : `Floor ${f}`,
    };
  }
  // Goals that make sense here: the generic list, plus this Floor's (weighted up), minus ones that need what isn't here
  function goalList(q) {
    const H = Q().house; const f = q.floor;
    const hasBoss = Enc() && Enc().pool(f, q.area, 'boss').length;
    const hasCrawler = Enc() && Enc().pool(f, q.area, 'crawler').some((c) => !c.attacks);
    const hasMob2 = poolNames(f, q.area, 'mob').length > 1;
    const hasNpc = poolNames(f, q.area, 'npc').length > 0;
    const ok = (g) => (!g.boss || hasBoss) && (g.needs !== 'crawler' || hasCrawler) && (g.needs !== 'mob2' || hasMob2) && (g.needs !== 'npc' || hasNpc) && !(g.k === 'castle' && !P(q.area).castle);
    const fl = ((H.floorGoals || {})[f] || []).filter(ok);
    return (H.goals || []).filter(ok).concat(fl, fl);
  }
  function stagesFor(q, ctx) {
    const end = q.bossEnc && q.bossEnc.who[0] ? q.bossEnc.who[0].name : ctx.mobs;
    const real = zonesOf(q.area); const z = (n) => (real.includes(n) ? n : null);
    return [
      { n: `${ctx.zone}: the way in`, t: `Pick up the trail${q.giver && q.giver.name ? ` from ${q.giver.name}` : ''} and get past the first ${ctx.mob}.`, src: 'house', z: z(ctx.zone) },
      { n: `${ctx.zone2}: it gets worse`, t: 'The twist lands here. End the stage on something memorable: a win, a cliffhanger, or a great NPC (Core p.265).', src: 'house', z: z(ctx.zone2) },
      { n: `${ctx.zone3}: the showdown`, t: `Face ${end} and finish the job.`, src: 'house', z: z(ctx.zone3) },
    ];
  }

  // A named fight: one kind in its Table 3 count, or two named beings side by side
  function namedEnc(ids, f, area, size, strength, rng) {
    const ms = [].concat(ids || []).map((id) => Enc() && Enc().mob(id)).filter(Boolean); if (!ms.length) return null;
    const kind = /boss/i.test(ms[0].kind) ? 'boss' : /crawler/i.test(ms[0].kind) ? 'crawler' : 'mob';
    const n = (m) => (kind !== 'mob' ? 1 : num(m.group) || Enc().table3(strength, Math.max(2, size)) * num(m.each, 1));
    const e = { id: R.uid(), at: Date.now(), floor: f, area: ms[0].source === 'krf1-spare' ? area : ms[0].source, kind, size, strength,
      who: ms.map((m) => ({ ref: m.id, src: 'mob', name: m.name, count: n(m), kind: m.kind, level: m.level, page: m.page, book: m.book, bref: m.ref })) };
    ['att', 'why', 'loot'].forEach((p) => Enc().reroll(e, p, rng)); return e;
  }
  function written(k, o, rng) {
    rng = rng || S.rng; o = o || {}; const H = Q().house; const f = 1; const src = { src: 'house', ref: 'House: Krampus!' };
    const size = num(o.size, partySize()); const strength = k.boss && k.foes ? 'Weak' : H.strength[k.diff] === 'Overwhelming' ? 'Strong' : H.strength[k.diff] || 'Moderate';
    const q = { id: readyId(k), at: Date.now(), floor: f, area: k.area, who: 'Group', diff: k.diff, size, strength, src: 'theme', kind: 'ready', ready: k.id, status: 'open', note: '', official: o.test ? 'test' : false,
      title: k.title, goal: Object.assign({ text: k.goal }, src), hook: Object.assign({ text: k.hook }, src), giver: Object.assign({ text: k.how }, src), end: k.end, stageAt: 0,
      stages: k.stages.map((s) => Object.assign({ n: s[0], t: s[1], z: null }, src)), twist: Object.assign({ text: k.twist }, src), clock: Object.assign({ text: k.clock }, src) };
    if (k.foes) q.enc = namedEnc(k.foes, f, k.area, size, strength, rng);
    if (k.boss) q.bossEnc = namedEnc(k.boss, f, k.area, size, strength, rng);
    q.reward = rollReward(q, rng); q.announce = announce(q); return q;
  }

  /* Build a whole Quest. o: { floor, area, src, who, diff, test, size } */
  function gen(o, rng) {
    rng = rng || S.rng;
    const H = Q().house;
    const f = num(o.floor, curFloor());
    const list = areas(f);
    let area = o.area && o.area !== 'any' && areaDef(f, o.area) ? o.area : null;
    // Anywhere: when the books are wanted, pick among places that have book material
    if (!area) { const book = list.filter((a) => hasBook(a.id)); area = (pick(o.src === 'book' && book.length ? book : list, rng) || {}).id || null; }
    const p = P(area);
    const tut = f <= 2 ? (Q().tutorial[f] || []) : [];
    // Book candidates: this place's Quest (weighted), its Story Arcs, and on the Tutorial Floors the Atlas tutorial quests
    const cands = [];
    if (p.quest) cands.push({ kind: 'quest' }, { kind: 'quest' });
    (p.arcs || []).forEach((arc) => cands.push({ kind: 'arc', arc }));
    if (tut.length) cands.push({ kind: 'tutorial' });
    (p.tq || []).forEach((tq) => cands.push({ kind: 'theme', tq }, { kind: 'theme', tq }));
    ready(f).filter((k) => k.area === area).forEach((k) => cands.push({ kind: 'ready', k }, { kind: 'ready', k }));
    const wantBook = o.src === 'book' || (o.src === 'mix' && cands.length && rng() < 0.5);
    const c = wantBook ? pick(cands, rng) : null;
    if (c && c.kind === 'ready') return written(c.k, o, rng);
    const strength = H.strength[o.diff] || 'Moderate';
    const size = o.who === 'Individual' ? 1 : num(o.size, partySize());
    const q = {
      id: R.uid(), at: Date.now(), floor: f, area, who: o.who || 'Group', diff: o.diff || 'Standard', size, strength,
      src: c ? (c.kind === 'theme' ? 'theme' : 'book') : 'house', kind: c ? c.kind : 'gen', status: 'open', note: o.src === 'book' && !c ? (themed(f) ? `No written Quest for this place in ${themeName(f)}, so this one is generated.` : 'No book Quest or Story Arc for this place, so this one is generated.') : '',
    };
    // Official on the Third Floor and down; the tutorial floors get Quest-like content or an AI test (Toolkit p.127)
    q.official = officialOn(f) ? true : c && c.kind === 'quest' && p.quest.official === 'test' ? 'test' : o.test ? 'test' : false;
    if (c && c.kind === 'quest' && p.quest.official === false) q.official = o.test ? 'test' : false;

    // The opposition, from the place's Mobs (Table 3), and a Boss when the story calls for one
    q.enc = encFor(f, area, 'mob', Math.max(2, size), strength, rng);
    const wantsBoss = c ? c.kind === 'quest' || c.kind === 'theme' || (c.kind === 'arc' && o.diff === 'Deadly') : false;
    if (wantsBoss) q.bossEnc = encFor(f, area, 'boss', size, strength, rng);

    if (c && c.kind === 'quest') {
      const k = p.quest;
      q.title = k.title;
      q.goal = { text: k.goal, src: 'book', ref: bookRef(area, (p.hooks && p.hooks[0] ? p.hooks[0][1] : (k.stages[0] || [])[2])) };
      q.giver = { text: k.how, src: 'book' };
      q.stages = k.stages.map((s, i) => ({ n: s[0], t: s[1], src: 'book', ref: bookRef(area, s[2]), z: (p.zones && p.zones[i] ? p.zones[i][0] : null) }));
      if (k.boss) q.stages.push({ n: 'B-B-B-Boss Battle!', t: k.boss[0], src: 'book', ref: bookRef(area, k.boss[1]) });
    } else if (c && c.kind === 'theme') {
      // Written for a House theme: goal, giver, stages on the place's quarters, and its Boss
      const k = c.tq; const H2 = { src: 'house', ref: k.ref };
      q.title = k.title; q.goal = Object.assign({ text: k.goal }, H2); q.giver = Object.assign({ text: k.how }, H2);
      q.stages = k.stages.map((st) => Object.assign({ n: st[0], t: st[1], z: st[2] != null && p.zones && p.zones[st[2]] ? p.zones[st[2]][0] : null }, H2));
      if (k.boss) q.stages.push(Object.assign({ n: 'B-B-B-Boss Battle!', t: k.boss }, H2));
    } else if (c && c.kind === 'tutorial') {
      const t = pick(tut, rng);
      q.title = `Quest—${t[0]}`; q.goal = { text: t[1], src: 'book', ref: `Atlas p.${t[2]}` };
      q.giver = { text: 'The System AI, as one of its tutorial quests (the Atlas says “if quests did exist on this floor”).', src: 'book', ref: `Atlas p.${t[2]}` };
      if (/Boss/.test(t[0])) q.bossEnc = encFor(f, area, 'boss', size, strength, rng);
    } else if (c && c.kind === 'arc') {
      q.arc = c.arc; q.title = c.arc.t;
      q.goal = { text: c.arc.x, src: 'book', ref: bookRef(area, c.arc.p) };
      q.giver = c.arc.g ? { text: c.arc.g, name: c.arc.g, src: 'book', ref: bookRef(area, c.arc.p) } : null;
    }
    const ctx = context(q, rng);
    // A Story Arc that names its quarter starts there
    // A Story Arc that names its quarter starts there; so does a Quest rolled in one quarter on the map
    const startZ = c && c.kind === 'arc' && c.arc.z ? c.arc.z : o.zone && zonesOf(area).includes(o.zone) ? o.zone : null;
    if (startZ) { const others = [ctx.zone, ctx.zone2, ctx.zone3].filter((z) => z !== startZ); ctx.zone = startZ; ctx.zone2 = others[0] || ctx.zone2; ctx.zone3 = others[1] || ctx.zone3; }
    if (!c) {
      // Generated: a goal for this Floor and place, then its title and the one who hands it out
      const g = roll(goalList(q), rng); const goal = g ? g.row : { t: 'Survive.', titles: ['Survive'] };
      if (goal.boss && !q.bossEnc) q.bossEnc = encFor(f, area, 'boss', size, strength, rng);
      const ctx2 = context(q, rng);
      if (startZ) { const others = [ctx2.zone, ctx2.zone2, ctx2.zone3].filter((z) => z !== startZ); ctx2.zone = startZ; ctx2.zone2 = others[0] || ctx2.zone2; ctx2.zone3 = others[1] || ctx2.zone3; }
      q.goalKey = goal.k; q.title = pick(goal.titles, rng) || 'A Quest';
      q.goal = { text: fill(goal.t, ctx2), src: 'house', roll: `${g ? g.n : 1} of ${g ? g.die : 1}` };
      const gv = roll((H.givers || []).filter((x) => (x.needs !== 'crawler' || ctx2.crawler !== 'a lost crawler') && (x.needs !== 'npc' || ctx2.npc !== 'a terrified local')), rng);
      if (gv) {
        const name = gv.row.needs === 'npc' ? ctx2.npc : gv.row.needs === 'crawler' ? ctx2.crawler : '';
        q.giver = { text: fill(gv.row.t, ctx2), name, src: 'house', roll: `${gv.n} of ${gv.die}` };
        if (!officialOn(f) && /System AI/.test(gv.row.t)) q.giver.text = 'The System AI, testing its Quest system early';
      }
      Object.assign(ctx, ctx2);
    }
    if (q.who === 'Individual') q.forWho = connected() && api().party && api().party().length ? (pick(api().party(), rng) || {}).name || '' : '';
    q.stageAt = 0;
    q.hook = rollHook(q, rng);
    if (!q.stages) q.stages = stagesFor(q, ctx);
    q.twist = rollTwist(f, rng); q.clock = rollClock(f, rng);
    q.reward = rollReward(q, rng);
    q.announce = announce(q);
    return q;
  }
  const SNARK = ['Try not to die. Or do. Ratings are ratings.', 'The viewers have money riding on this.', 'I’ve seen worse odds. Not many.', 'Don’t make me regret this. I won’t, but still.', 'Good luck. You’ll need it more than most.', 'Somebody had to do it. Congratulations, it’s you.'];
  function announce(q) {
    const b = q.reward && q.reward.box; const boxTxt = b ? `${b.tier} ${b.type === 'Other' ? b.custom || 'Mystery' : b.type} Box` : 'a reward';
    // The AI doesn't cite page numbers
    const goal = q.goal ? q.goal.text.replace(/\s*\((?:Core|Atlas|Toolkit)[^)]*\)/g, '') : '';
    const T = /[.!?]$/.test(q.title || '') ? q.title : `${q.title}.`;
    const sn = SNARK[(q.title || '').length % SNARK.length];
    if (q.official === true) return `New Quest. ${T} ${goal} ${sn} Reward: You will receive a ${boxTxt}.`;
    if (q.official === 'test') return `New Quest (test). ${T} Quests aren’t supposed to be live yet, but here we are. ${goal} Reward: a ${boxTxt}.`;
    return `${T} ${goal} It isn’t an official Quest, but pull it off and there’s an achievement in it: a ${boxTxt}.`;
  }
  // What the player app keeps for a Quest: the announcement, the reward in a line, and its status
  function questPayload(q, status) {
    const r = q.reward || {}; const b = r.box;
    const reward = [b ? K.boxName(b) : '', r.levels ? `+${plural(r.levels, 'Level')}` : ''].filter(Boolean).join(' • ');
    return { id: q.id, title: q.title, text: q.announce || '', floor: num(q.floor, 1), official: q.official === true ? true : q.official === 'test' ? 'test' : false, reward, status };
  }
  function reroll(q, part, rng) {
    rng = rng || S.rng;
    if (part === 'hook') q.hook = rollHook(q, rng);
    if (part === 'twist') q.twist = rollTwist(q.floor, rng);
    if (part === 'clock') q.clock = rollClock(q.floor, rng);
    if (part === 'foes' && readyDef(q)) { const k = readyDef(q); if (k.foes) q.enc = namedEnc(k.foes, q.floor, q.area, q.size, q.strength, rng); if (k.boss) q.bossEnc = namedEnc(k.boss, q.floor, q.area, q.size, q.strength, rng); q.reward = rollReward(q, rng); }
    else if (part === 'foes') { q.enc = encFor(q.floor, q.area, 'mob', Math.max(2, q.size), q.strength, rng); if (q.bossEnc) q.bossEnc = encFor(q.floor, q.area, 'boss', q.size, q.strength, rng); q.reward = rollReward(q, rng); }
    if (part === 'reward') q.reward = rollReward(q, rng);
    q.announce = announce(q);
    return q;
  }

  // ---------- views ----------
  const srcTag = (x) => (!x ? '' : x.src === 'house' ? `<span class="enc-src house" title="The books don't print this; a House table filled it in">House${x.roll ? ' • ' + esc(x.roll) : ''}</span>` : x.ref ? `<span class="enc-src book">${esc(x.ref)}</span>` : '');
  const boxLine = (b) => `<span class="tier ${esc(String(b.tier).toLowerCase())}">${esc(b.tier)}</span> <b>${esc(K.boxName(b))}</b>`;
  const contents = (b) => `${num(b.gold) ? num(b.gold).toLocaleString('en-US') + ' gold • ' : ''}${b.items && b.items.length ? b.items.map((s) => esc(K.label(s)) + (num(s.qty, 1) > 1 ? ' ×' + s.qty : '')).join(' • ') : 'Build it in the Loot tab'}`;
  const officialTag = (q) => (q.official === true ? '<span class="enc-kind">Official Quest</span>' : q.official === 'test' ? '<span class="enc-kind">AI test Quest</span>' : '<span class="enc-kind dim">Quest-like</span>');
  const re = (k, what) => `<button class="btn small re" data-g="q-re" data-k="${k}" aria-label="Reroll ${what}" title="Reroll ${what}">↻</button>`;
  function foesHTML(e, label) {
    if (!e || !e.who.length) return '';
    const l = e.loot;
    return `<div class="q-foe">${e.who.map((w) => `<div><b>${esc(w.name)}</b>${w.count > 1 ? ` <span class="enc-x">×${w.count}</span>` : ''} <span class="muted small">${esc(w.kind || '')}${w.level != null ? ' • Level ' + esc(w.level) : ''} • ${w.bref ? esc(w.bref) : `${esc(w.book || 'Core')} p.${esc(w.page)}`}</span></div>`).join('')}
      ${l && l.bodies ? `<div class="muted small">Loot on the bodies: ${plural(num(l.misc), 'Misc. Junk', 'Misc. Junk')}${num(l.gold) ? `, ${num(l.gold).toLocaleString('en-US')} gold` : ''} (${esc(l.miscDice)}${l.goldDice ? ' and ' + esc(l.goldDice) + ' gold' : ''}, Core p.215)</div>` : ''}
      <button class="btn small" data-g="q-fight" data-k="${label}">${GMx().tab === 'map' ? 'Put this fight on the map' : 'Add to the fight'}</button></div>`;
  }
  // Who has this Quest in their app
  const sentLine = (q) => { const names = (q.sentTo || []).map((id) => (api().party ? api().party().find((c) => c.id === id) : null)).filter(Boolean).map((c) => c.name || 'crawler'); return names.length ? `<p class="q-sent">In the Quest list of ${esc(names.join(', '))}</p>` : ''; };
  const stageNow = (q) => Math.max(0, Math.min((q.stages || []).length, num(q.stageAt)));
  function card(q, opts) {
    opts = opts || {};
    const a = areaDef(q.floor, q.area); const r = q.reward || {}; const b = r.box; const at = stageNow(q);
    const n = api().selIds ? api().selIds().length : 0; const saved = S.lib.some((x) => x.id === q.id);
    return `<article class="enc-card q-card" id="q-card">
      <div class="enc-head"><div class="tag-row">${HUD.floorTag(q.floor)}${officialTag(q)}<span class="enc-kind dim">${esc(q.who)} • ${esc(q.diff)}</span>${q.src === 'book' ? '<span class="enc-kind dim">From the books</span>' : q.src === 'theme' ? `<span class="enc-kind dim">Written for ${esc(themeName(q.floor) || 'this theme')}</span>` : ''}</div>
        <div class="enc-place">${esc(q.title)}</div>
        <div class="muted small">${esc(a ? `${a.kind ? a.kind + ': ' : ''}${a.name}` : `Floor ${q.floor}`)}${q.forWho ? ` • for ${esc(q.forWho)}` : ''}</div></div>
      ${q.note ? `<p class="hint" style="margin:0">${esc(q.note)}</p>` : ''}
      <div class="q-ann"><div class="q-ann-h">The announcement</div><p>${esc(q.announce)}</p>${q.src === 'book' && q.kind === 'quest' ? '<p class="hint" style="margin:4px 0 0">Paraphrased. The book prints the AI’s own words.</p>' : ''}
        ${connected() ? `${api().whoBar ? api().whoBar('Send to') : ''}<button class="btn small" data-g="q-announce" ${n ? '' : 'disabled'}>Send the announcement</button>${sentLine(q)}` : ''}</div>
      <div class="enc-sec"><div class="enc-sh"><h3>How it starts</h3>${re('hook', 'how it starts')}</div>
        ${q.hook ? `<p class="small" style="margin:0">${esc(q.hook.text)} ${srcTag(q.hook)}</p>` : ''}
        ${q.giver ? `<p class="small" style="margin:6px 0 0"><b>Given by:</b> ${esc(q.giver.text)} ${srcTag(q.giver)}</p>` : ''}</div>
      <div class="enc-sec"><div class="enc-sh"><h3>The goal</h3></div><p class="small" style="margin:0">${esc(q.goal ? q.goal.text : '')} ${srcTag(q.goal)}</p></div>
      <div class="enc-sec"><div class="enc-sh"><h3>Stages</h3><div class="btn-row">${at > 0 ? '<button class="btn small" data-g="q-stage" data-d="-1">Back a stage</button>' : ''}${at < (q.stages || []).length ? `<button class="btn small" data-g="q-stage" data-d="1">Stage ${at + 1} done</button>` : '<span class="enc-kind">All stages done</span>'}</div></div>
        <ol class="q-stages">${(q.stages || []).map((s, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><b>${esc(s.n)}</b> <span class="small">${esc(s.t)}</span> ${s.src === 'house' ? '<span class="enc-src house">House</span>' : srcTag(s)}${i === at ? ' <span class="enc-kind">Now</span>' : ''}</li>`).join('')}</ol></div>
      <div class="gm-two q-two">
        <div class="enc-sec"><div class="enc-sh"><h3>The twist</h3>${re('twist', 'the twist')}</div>${q.twist ? `<p class="small" style="margin:0">${esc(q.twist.text)} ${srcTag(Object.assign({ src: 'house' }, q.twist))}</p>` : ''}</div>
        <div class="enc-sec"><div class="enc-sh"><h3>The clock</h3>${re('clock', 'the clock')}</div>${q.clock ? `<p class="small" style="margin:0">${esc(q.clock.text)} ${srcTag(Object.assign({ src: 'house' }, q.clock))}</p>` : ''}</div></div>
      ${q.end ? `<div class="enc-sec"><div class="enc-sh"><h3>Finishing it</h3></div><p class="small" style="margin:0">${esc(q.end)} <span class="enc-src house">House</span></p></div>` : ''}
      <div class="enc-sec"><div class="enc-sh"><h3>In the way</h3>${re('foes', 'who’s in the way')}</div>
        ${q.enc ? foesHTML(q.enc, 'enc') : `<p class="muted small" style="margin:0">${q.ready ? (q.bossEnc ? 'Only the Boss.' : 'No fight planned for this one.') : 'No Mobs listed for this place.'}</p>`}
        ${q.bossEnc ? `<div class="q-boss-h">Boss</div>${foesHTML(q.bossEnc, 'boss')}` : ''}
        <p class="hint" style="margin:6px 0 0">${esc(q.strength)} group for ${plural(q.size, 'crawler')} (Table 3${q.size < 2 ? ' starts at 2 crawlers, so that row is used' : ''}). Quest Mobs shouldn’t be much tougher than the Neighborhood’s own (Core p.264).</p></div>
      <div class="enc-sec"><div class="enc-sh"><h3>Reward</h3>${re('reward', 'the reward')}</div>
        ${b ? `<div class="enc-box">${boxLine(b)} ${b.src === 'book' ? srcTag(b) : `<span class="enc-src house" title="The books don't set this tier; House by difficulty">House</span>`}${b.achievement ? ' <span class="muted small">(achievement)</span>' : ''}
          <div class="muted small">${contents(b)}</div>${b.note ? `<div class="hint">${esc(b.note)}</div>` : ''}</div>` : ''}
        <div class="enc-box"><b>${r.levels ? `+${plural(r.levels, 'Level')} each` : 'No Quest Levels'}</b> <span class="muted small">${r.levels ? `${esc(r.levelsRef)}${q.official === true ? '. More if it ran across several Floors.' : ', when the AI tests its Quest system.'}` : 'Not an official Quest. Levels still come from play (Core p.169).'}</span></div>
        ${r.bossBox ? `<div class="enc-box">${boxLine(r.bossBox)} <span class="muted small">for killing the ${esc(r.bossTier || '')} Boss (Atlas p.21)${r.bossLevels ? `, +${plural(r.bossLevels, 'Level')} each (Core p.170)` : ''}${r.map ? `, and the Boss drops a ${esc(r.map)} (Atlas p.22)` : ''}</span>
          <div class="muted small">${contents(r.bossBox)}</div></div>` : ''}
        ${r.bonus ? `<div class="enc-box"><b>Bonus achievement: ${esc(r.bonus.n)}</b> <span class="muted small">${esc(r.bonus.c)}</span> <span class="enc-src house">House • ${esc(r.bonus.roll)}</span>
          <div class="muted small">${esc(r.bonus.tier)} ${esc(r.bonus.type)} Box</div></div>` : ''}
        <div class="btn-row"><button class="btn small" data-g="q-up" data-d="1">Tier up</button><button class="btn small" data-g="q-up" data-d="-1">Tier down</button><span class="hint">How they finished it can change the box (Atlas p.21).</span></div></div>
      ${connected() && (r.levels || r.bossLevels) && api().whoBar ? api().whoBar('Who finished it') : ''}
      <div class="enc-go">
        ${b ? '<button class="btn" data-g="q-box">Quest Box in the Loot tab</button>' : ''}
        ${r.bossBox ? '<button class="btn" data-g="q-bossbox">Boss Box in the Loot tab</button>' : ''}
        ${connected() && (r.levels || r.bossLevels) ? `<button class="btn" data-g="q-levels" ${n ? '' : 'disabled'}>Give ${plural(num(r.levels) + num(r.bossLevels), 'Level')} each</button>` : ''}
        ${root.GMMap && !opts.embed ? '<button class="btn" data-g="q-map">Show on the map</button>' : ''}
        <button class="btn" data-g="q-save">${saved ? 'Saved' : opts.embed ? 'Save and pin to the map' : 'Save to the Quest log'}</button>
        ${opts.embed ? '' : '<button class="btn" data-g="q-close">Close</button>'}</div>
    </article>`;
  }
  const STATUS = { open: 'Active', done: 'Done', failed: 'Failed' };
  function libRow(q) {
    const a = areaDef(q.floor, q.area); const st = q.status || 'open'; const at = stageNow(q); const ns = (q.stages || []).length;
    return `<div class="lib-card q-lib ${esc(st)} ${S.cur && S.cur.id === q.id ? 'is-open' : ''}"><div class="lib-t"><b>${esc(q.title)}</b><div class="muted small">Floor ${q.floor}${a ? ' • ' + esc(a.name) : ''} • ${st === 'open' ? (ns ? `stage ${Math.min(at + 1, ns)} of ${ns}` : 'Active') : esc(STATUS[st])}${q.reward && q.reward.box ? ' • ' + esc(q.reward.box.tier) + ' box' : ''}</div></div>
      <div class="btn-row"><button class="btn small primary" data-g="q-open" data-id="${esc(q.id)}">Open</button>
        ${st === 'open' ? `<button class="btn small good" data-g="q-status" data-id="${esc(q.id)}" data-k="done">Done</button><button class="btn small" data-g="q-status" data-id="${esc(q.id)}" data-k="failed">Failed</button>` : `<button class="btn small" data-g="q-status" data-id="${esc(q.id)}" data-k="open">Reopen</button>`}
        <button class="btn small" data-g="q-del" data-id="${esc(q.id)}" aria-label="Delete ${esc(q.title)}">×</button></div></div>`;
  }
  function libHTML() {
    const open = S.lib.filter((q) => (q.status || 'open') === 'open'); const shut = S.lib.filter((q) => (q.status || 'open') !== 'open');
    return `<section class="box" id="q-log"><div class="bar">Quest log</div><div class="inner stack">
      ${open.length ? open.slice(0, 60).map(libRow).join('') : `<p class="muted small" style="margin:0">${S.lib.length ? 'No active Quests.' : 'No Quests yet. Roll one below, or with the Quest button on the Map, and save it here.'}</p>`}
      ${shut.length ? `<details class="how"><summary>Finished (${shut.length})</summary><div class="stack" style="margin-top:8px">${shut.slice(0, 60).map(libRow).join('')}</div></details>` : ''}</div></section>`;
  }
  function readyHTML(f) {
    const l = ready(f); if (!l.length) return '';
    return `<section class="box" id="q-ready"><div class="bar">Ready-made Quests: ${esc((floorDef(f) || {}).name || '')}</div><div class="inner stack">
      <p class="hint" style="margin:0">Open one to read it, add its fight, and send the announcement to players. Quest-like, with an achievement box: official Quests start on the Third Floor (Core p.20).</p>
      ${l.map((k) => { const s = S.lib.find((x) => x.id === readyId(k)); const a = areaDef(f, k.area); return `<div class="lib-card q-lib"><div class="lib-t"><b>${esc(k.title)}</b><div class="muted small">${esc(a ? a.name : '')} • ${esc(k.diff)} • ${esc(Q().house.tutorialTiers[k.diff])} box${s ? ` • ${esc(STATUS[s.status || 'open'])} in the log` : ''}</div><div class="small">${esc(k.goal)}</div></div>
        <div class="btn-row"><button class="btn small primary" data-g="q-ready" data-id="${esc(k.id)}" aria-label="Open ${esc(k.title)}">Open</button></div></div>`; }).join('')}</div></section>`;
  }
  function view() {
    const fl = floorsAvail(); if (!fl.length) return '';
    const f = curFloor(); const fd = floorDef(f) || {}; const o = S.opts;
    if (o.area && o.area !== 'any' && !areaDef(f, o.area)) o.area = 'any';
    const here = root.GMMap && root.GMMap.here ? root.GMMap.here() : null;
    const hereA = here && here.floor === f && here.area ? areaDef(f, here.area) : null;
    const rules = Q().rules || {};
    return `${S.cur ? card(S.cur) : ''}
    ${libHTML()}
    ${readyHTML(f)}
    <section class="box enc-gen q-gen" id="q-gen"><div class="bar">New Quest on Floor ${f}</div><div class="inner stack">
      <p class="hint" style="margin:0">${esc(fd.name || HUD.floorName(f))}${themed(f) ? ` (House theme: ${esc(themeName(f))})` : ''} • ${f >= 3 ? 'official Quests' : 'Quest-like content only (Core p.20)'} • change the Floor on the Map</p>
      <label class="field" style="margin:0"><span class="lbl">Where</span><select class="input" data-gi="q-area"><option value="any">Anywhere on Floor ${f}</option>${areas(f).map((a) => `<option value="${esc(a.id)}" ${o.area === a.id ? 'selected' : ''}>${esc(a.kind ? a.kind + ': ' : '')}${esc(a.name)}${hasBook(a.id) ? ' ★' : ''}</option>`).join('')}</select>
        <span class="hint">${themed(f) ? `★ has a Quest written for ${esc(themeName(f))}.` : '★ has a Quest or Story Arcs in the books.'}${hereA ? ` The party is in ${esc(hereA.name)}. <button class="btn small" data-g="q-here">Use the party’s location</button>` : ''}</span></label>
      <div class="gm-two">
        <div><div class="lbl">Where it comes from</div><div class="seg wrap" role="group" aria-label="Source">${SRC.map(([k]) => `<button data-g="q-src" data-k="${k}" aria-pressed="${o.src === k}">${esc(srcLabel(f, k))}</button>`).join('')}</div></div>
        <div><div class="lbl">Who it’s for</div><div class="seg" role="group" aria-label="Group or Individual">${WHO.map(([k, t]) => `<button data-g="q-who" data-k="${k}" aria-pressed="${o.who === k}">${t}</button>`).join('')}</div></div></div>
      <div><div class="lbl">How hard</div><div class="seg str" role="group" aria-label="Difficulty">${DIFF.map((k) => `<button data-g="q-diff" data-k="${k}" aria-pressed="${o.diff === k}">${k}</button>`).join('')}</div>
        <p class="hint" style="margin:4px 0 0">Sets the Mob group (${esc(Q().house.strength ? Q().house.strength[o.diff] : '')} on Table 3) and the Quest Box tier. ${esc(rules.group || '')}</p></div>
      ${f <= 2 ? `<label class="check"><input type="checkbox" data-gc="q-test" ${o.test ? 'checked' : ''}> Run it as the AI testing its Quest system: a Quest Box and a Level (Toolkit p.127)</label>` : ''}
      <button class="btn primary dice block" data-g="q-gen">Roll a Quest</button>
      <details class="how"><summary>How Quests work</summary><p class="small" style="margin:6px 0 0">${esc([rules.official, rules.levels, rules.box, rules.stages, rules.boss].filter(Boolean).join(' '))} House tables fill in what the books leave open, and say so.</p></details></div></section>`;
  }

  // ---------- actions ----------
  const $ = (s) => document.querySelector(s);
  const keepView = (fn) => { fn(); render(); const c = $('#q-card'); if (c && c.getBoundingClientRect().top > innerHeight) c.scrollIntoView({ block: 'start' }); };
  function saveLib() {
    S.lib = S.lib.slice(0, 60); LS.set('gm.questLib', S.lib);
    if (connected() && api().saveCampaign) api().saveCampaign({ settings: Object.assign({}, api().settings(), { questLib: S.lib }) }).catch(() => {});
  }
  const syncLib = () => { if (!S.cur) return; const i = S.lib.findIndex((x) => x.id === S.cur.id); if (i >= 0) { S.lib[i] = copy(S.cur); saveLib(); } };
  function rollNow(o) { S.cur = gen(Object.assign({ floor: curFloor(), area: S.opts.area, src: S.opts.src, who: S.opts.who, diff: S.opts.diff, test: S.opts.test }, o || {})); saveCur(); return S.cur; }
  const log = (k, t, m) => { if (root.GMLog) root.GMLog.add(k, t, m); };
  // Off the map: the Quest's Mobs (or Boss) go straight into the Fight tab
  function toFight(e) {
    if (!e || !Enc()) return;
    const n = Enc().addFight(e); if (!n) return; const w = e.who[0];
    log('fight', `${w ? w.name + (w.count > 1 ? ' ×' + w.count : '') : 'Quest Mobs'} joined the fight (${S.cur ? S.cur.title : 'Quest'})`, { f: e.floor });
    GMx().tab = 'fight'; render(); root.scrollTo(0, 0);
  }
  function loadBox(b, name) {
    if (!b || !root.GMLoot) return;
    const box = copy(b); delete box.src; delete box.ref; delete box.note; delete box.achievement; box.name = String(name || 'Quest reward').slice(0, 60);
    root.GMLoot.load(box); GMx().tab = 'loot'; render(); root.scrollTo(0, 0);
    HUD.toast('The box is in the builder. Change anything, then send it or give a box code.', { title: 'Loot box ready' });
  }
  const act = {
    'q-src': (el) => { S.opts.src = el.dataset.k; saveOpts(); render(); },
    'q-who': (el) => { S.opts.who = el.dataset.k; saveOpts(); render(); },
    'q-diff': (el) => { S.opts.diff = el.dataset.k; saveOpts(); render(); },
    'q-here': () => { const h = root.GMMap && root.GMMap.here(); if (!h) return; S.opts.area = h.area && areaDef(h.floor, h.area) ? h.area : 'any'; saveOpts(); render(); },
    'q-gen': () => { root.scrollTo(0, 0); keepView(() => { rollNow(); log('roll', `Rolled a Quest: ${S.cur.title}`, { f: S.cur.floor, w: (areaDef(S.cur.floor, S.cur.area) || {}).name }); }); },
    'q-ready': (el) => { const k = ready(1).find((x) => x.id === el.dataset.id); if (!k) return; const s = S.lib.find((x) => x.id === readyId(k)); S.cur = s ? copy(s) : written(k, { test: S.opts.test }); saveCur(); render(); root.scrollTo(0, 0); },
    'q-close': () => { S.cur = null; saveCur(); render(); },
    'q-re': (el) => { if (!S.cur) return; reroll(S.cur, el.dataset.k); syncLib(); saveCur(); log('roll', `Rerolled part of ${S.cur.title}`, { f: S.cur.floor }); render(); },
    'q-up': (el) => {
      const b = S.cur && S.cur.reward && S.cur.reward.box; if (!b) return;
      const t = tierShift(b.tier, num(el.dataset.d)); if (t === b.tier) return;
      const nb = fillBox(t, b.type, S.cur.floor); Object.assign(b, nb, { src: b.src === 'book' ? 'book' : 'house', note: `${b.note ? b.note + ' ' : ''}Changed to ${t} by the GM.`.trim() });
      if (S.cur.reward.bonus) S.cur.reward.bonus.tier = tierShift(t, -1);
      S.cur.announce = announce(S.cur); syncLib(); saveCur(); render();
    },
    'q-fight': (el) => {
      if (!S.cur) return; const e = el.dataset.k === 'boss' ? S.cur.bossEnc : S.cur.enc;
      // From the map: pin the fight where the Quest's current stage is, and open it there
      if (root.GMMap && GMx().tab === 'map' && e) { const st = (S.cur.stages || [])[stageNow(S.cur)]; root.GMMap.pinEnc(e, S.cur.floor, S.cur.area, el.dataset.k === 'boss' ? null : st && st.z); return; }
      toFight(e);
    },
    'q-box': () => { if (S.cur && S.cur.reward) loadBox(S.cur.reward.box, `${S.cur.title} reward`); },
    'q-bossbox': () => { if (S.cur && S.cur.reward && S.cur.reward.bossBox) loadBox(S.cur.reward.bossBox, `${(S.cur.bossEnc.who[0] || {}).name || 'Boss'} loot`); },
    // The announcement lands in each picked crawler's Quest list (player app, Party screen), and the
    // Quest remembers who has it, so finishing or failing it tells them too (hud-v54)
    'q-announce': async () => {
      if (!S.cur) return; const ids = api().selIds();
      const ok = await api().send(ids, 'quest', questPayload(S.cur, 'open'), `Quest: ${S.cur.title}`);
      if (!ok) return;
      S.cur.sentTo = [...new Set((S.cur.sentTo || []).concat(ids))];
      syncLib(); saveCur(); render();
    },
    'q-levels': async () => {
      const r = S.cur && S.cur.reward; if (!r) return; const ids = api().selIds();
      if (r.levels) await api().send(ids, 'level', { n: r.levels, why: `Completed a Quest: ${S.cur.title}` }, `+${plural(r.levels, 'Level')} (Quest)`);
      if (r.bossLevels) await api().send(ids, 'level', { n: r.bossLevels, why: `${r.bossTier} Boss` }, `+${plural(r.bossLevels, 'Level')} (${r.bossTier} Boss)`);
    },
    'q-map': () => { if (!S.cur || !root.GMMap) return; root.GMMap.show(S.cur.floor, S.cur.area); },
    'q-save': () => {
      if (!S.cur) return; const had = S.lib.some((x) => x.id === S.cur.id);
      S.lib = [copy(S.cur)].concat(S.lib.filter((x) => x.id !== S.cur.id)); saveLib();
      if (!had) log('quest', `New Quest in the log: ${S.cur.title}`, { f: S.cur.floor, w: S.cur.title, tag: 'new' });
      render(); HUD.toast('Saved to the Quest log. The map marks its place.', { title: 'Quest saved' });
    },
    'q-open': (el) => { const q = S.lib.find((x) => x.id === el.dataset.id); if (!q) return; GMx().tab = 'quests'; S.cur = copy(q); saveCur(); render(); root.scrollTo(0, 0); },
    'q-status': (el) => {
      const q = S.lib.find((x) => x.id === el.dataset.id); if (!q) return; q.status = el.dataset.k; q.at = Date.now();
      if (S.cur && S.cur.id === q.id) { S.cur.status = q.status; saveCur(); } saveLib();
      log('quest', q.status === 'done' ? `Quest done: ${q.title}` : q.status === 'failed' ? `Quest failed: ${q.title}` : `Quest reopened: ${q.title}`, { f: q.floor, w: q.title, tag: q.status === 'open' ? 'reopen' : q.status });
      // Crawlers who were sent the Quest see it marked in their Quest list
      const to = connected() && api().party ? (q.sentTo || []).filter((id) => api().party().some((c) => c.id === id)) : [];
      if (to.length) api().send(to, 'quest', Object.assign(questPayload(q, q.status), q.status === 'open' ? { reopen: true } : {}), q.status === 'done' ? `Quest complete: ${q.title}` : q.status === 'failed' ? `Quest failed: ${q.title}` : `Quest reopened: ${q.title}`);
      render();
    },
    'q-del': (el) => { const q = S.lib.find((x) => x.id === el.dataset.id); if (q && !confirm(`Delete “${q.title}” from the Quest log?`)) return; S.lib = S.lib.filter((x) => x.id !== el.dataset.id); if (S.cur && S.cur.id === el.dataset.id) { S.cur = null; saveCur(); } saveLib(); render(); },
    // Move a Quest along its stages: the card's current Quest, or one from the log (data-id, from the map)
    'q-stage': (el) => {
      const id = el.dataset.id || (S.cur && S.cur.id); const d = num(el.dataset.d, 1);
      const targets = [S.cur && S.cur.id === id ? S.cur : null, S.lib.find((x) => x.id === id)].filter(Boolean);
      if (!targets.length) return;
      targets.forEach((q) => { q.stageAt = Math.max(0, Math.min((q.stages || []).length, stageNow(q) + d)); q.at = Date.now(); });
      const q = targets[0]; const st = (q.stages || [])[q.stageAt - 1];
      log('quest', d > 0 ? `${q.title}: stage ${q.stageAt} done${st ? ` (${st.n})` : ''}` : `${q.title}: back to stage ${q.stageAt + 1}`, { f: q.floor, w: q.title, tag: 'stage' });
      if (q.stageAt >= (q.stages || []).length) HUD.toast(`Every stage of ${esc(q.title)} is done. Mark it done in the Quest log and hand out the reward.`, { title: 'Quest finished' });
      saveCur(); saveLib(); render();
    },
  };
  const input = { 'q-area': (v) => { S.opts.area = v; saveOpts(); render(); } };
  const change = { 'q-test': (t) => { S.opts.test = t.checked; saveOpts(); } };
  // The campaign keeps a copy of the Quest log (settings.questLib), so the GM sees it on another device
  function merge(remote) {
    if (!Array.isArray(remote)) { if (S.lib.length && connected()) saveLib(); return; }
    const by = {}; S.lib.concat(remote).forEach((q) => { if (q && q.id && (!by[q.id] || num(q.at) > num(by[q.id].at))) by[q.id] = q; });
    S.lib = Object.values(by).sort((a, b) => num(b.at) - num(a.at)).slice(0, 60).filter((q) => !(root.KRAMPUS_F1 && root.KRAMPUS_F1.old(q))); LS.set('gm.questLib', S.lib);
  }
  // Quests saved for a place, for the map
  const clearCur = () => { S.cur = null; saveCur(); };
  const openAt = (f, area) => S.lib.filter((q) => q.floor === f && q.area === area && (q.status || 'open') === 'open');

  root.GMQuest = { view, act, input, change, merge, gen, reroll, card, openAt, rollNow, stageNow, clearCur, state: S };
})(window);
