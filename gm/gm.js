/* Crawler HUD — Game Master console.
 * A separate app from the player HUD that shares its database (see supabase/schema.sql).
 * Seven tabs, named by job (hud-v52; the UX review is in the project's crawler-hud-gm-ux-review.md):
 *   Party  — every crawler, live (Health Bar, Mana, Evade, DR, Debuffs), what to send them (Levels, AI Favor, gold,
 *            loot boxes, items, achievements, damage, healing, Debuffs, messages), and Time and Floor (the 2-hour
 *            block, the Floor, the collapse clock). Only with a server.
 *   Map    — where the party is and everything rolled there (gm/map.js): the one place to roll.
 *   Fight  — the Mobs in the fight with their Health Bars, their attacks, combat for the crawlers in it, adding Mobs.
 *   Quests — the Quest log and new Quests (gm/quests.js).    Loot — loot boxes (gm/loot-gm.js).
 *   Rules  — Difficulty and degree of success, the book tables, Popularity, Mob Levels and Bosses.
 *   Log    — everything that happened, by session; New session and Start over (gm/log.js).
 * The Floor in view is the Map's Floor on every tab. Crawlers are picked wherever something is sent.
 * Nothing here invents rules: numbers the books leave to the GM are typed in by the GM.
 */
(function (root) {
  'use strict';
  const HUD = root.HUD; const R = root.Rules; const D = root.DCC; const E = root.Equipment;
  const { esc } = HUD; const M = HUD.modal;
  const $ = (s, el = document) => el.querySelector(s);
  const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  };
  const plural = (n, w, ws) => `${n} ${n === 1 ? w : (ws || w + 's')}`;

  const G = {
    sb: null, user: null, cloud: false, status: 'connecting', error: '',
    campaign: LS.get('gm.campaign', null),
    chars: {}, events: [], members: [], sel: new Set(),
    prepOpen: false, // the database is older than hud-v54: players could read the GM's prep
    tab: (() => { try { return JSON.parse(localStorage.getItem('gm.tab')) || 'party'; } catch (e) { return 'party'; } })(),
    check: { kind: 'unopposed', mod: 0, total: '', nat: '', as: 'other' },
    block: LS.get('gm.block', null), // { start } real-time start of the current 2-hour block
    enc: LS.get('gm.enc', { strength: 'Moderate' }),
    mobs: LS.get('gm.mobs', []),
    foes: LS.get('gm.foes', []), // each Mob in the fight with its own Health Bar (Core p.267)
    foeAP: false,
    lib: { q: '' },
    guide: { floor: null, level: '', int: '', dex: '', tier: 'Neighborhood' },
    roll: null, lastDeg: null,
  };
  // Tabs before hud-v52 land on their new home
  const TAB_ALIAS = { table: 'party', clock: 'party', encounter: 'fight', checks: 'rules', tables: 'rules', sent: 'log' };
  const tabOf = (k) => TAB_ALIAS[k] || k;
  const TABS = [['party', 'Party'], ['map', 'Map'], ['fight', 'Fight'], ['quests', 'Quests'], ['loot', 'Loot'], ['rules', 'Rules'], ['log', 'Log']];
  const Lg = () => root.GMLog;
  const log = (k, t, m) => { if (Lg()) Lg().add(k, t, m); };
  /* Book tables (GM Campaign Toolkit). Short paraphrases; the book's own text is the reference. */
  const TABLE3 = { Weak: [1, 2, 2, 3, 3, 4], Moderate: [2, 3, 4, 5, 6, 7], Strong: [3, 5, 6, 8, 9, 11], Overwhelming: [4, 6, 8, 10, 12, 14] };
  const GRIND2 = [
    [[1, 6], 'See the current Neighborhood.'],
    [[7, 7], 'A tax collector patrol demands Floor × 100 gold for killing the warlord’s subjects. Refuse and they try to arrest the party, and word of it reaches lower-floor officials.'],
    [[8, 8], 'Another crawler party is grinding here. Only one party gets credit. If you have a rival party, it’s them.'],
    [[9, 9], 'The Mobs’ mothers show up, double the Level of their children.'],
    [[10, 16], 'Nothing bad happens.'],
    [[17, 17], 'The party got lost: take 10–40% (1d4 × 10) off the time left before Floor Collapse.'],
    [[18, 19], 'The party stumbles into a trap.'],
    [[20, 20], 'A Mob drops something it was carrying for the local Boss.'],
  ];
  const SHOW11 = ['The crawlers must sing a karaoke song.', 'The crawlers must show off a Skill, talent-show style.', 'The crawlers must answer personal, probing, or unhinged questions from the audience.', 'The host brings out a rival or antagonist crawler to stir up drama.', 'The host starts a competition pitting two crawlers against each other.', 'The audience votes on what prize the crawlers get, if any.'];
  const GREEN12 = ['The green room isn’t locked down: crawlers can change gear or take items after learning the show’s topics.', 'The green room has showers or beds that allow a short rest in minutes.', 'The crawlers are late and get rushed onto the show without warning.', 'The crawlers get five unplanned minutes with a Communications Agent or Production Assistant.', 'Through chance or a rival’s doing, the party gets a worse green room than expected.', 'The amenities malfunction or don’t exist, and a crawler has a bad experience to carry onto the show.'];
  const CRUEL13 = ['The host offers a chance to fight a Boss near the party’s location. Refusing means mockery from the host and audience.', 'Two guests are encouraged to duel to the death, with a reward for the winner.', 'The host brings out a surviving human or Earth pet tied to a crawler’s Past Trauma, Loose End, or Regret.', 'The host brings out surprise guests to confront any crawler who gave a negative opinion of them.', 'Each guest gets a gift choice, and every choice ties back to a recent failure or a Regret.', 'The host puts a party member in danger, and the guests must choose who to save.'];
  const TABLES = {
    grind: { title: 'Grinding complication (Table 2)', d: 20, entry: (r) => GRIND2.find(([[a, b]]) => r >= a && r <= b)[1] },
    quirk: { title: 'Interview show quirk (Table 11)', d: 6, entry: (r) => SHOW11[r - 1] },
    green: { title: 'Green room complication (Table 12)', d: 6, entry: (r) => GREEN12[r - 1] },
    cruel: { title: 'Cruel host behavior (Table 13)', d: 6, entry: (r) => CRUEL13[r - 1] },
  };
  /* Table 10: Popularity from a show check, by degree of success. */
  const POP10 = { crit: [2, 'Critical Hit: +2 Popularity and the host likes you (or +1 for the whole party)'], amazing: [2, 'Amazing Success: +2 Popularity and the host likes you (or +1 for the whole party)'], success: [1, 'Standard Success: +1 Popularity'], near: [0, 'Near Miss: no change'], fail: [-1, 'Standard Fail: −1 Popularity'], major: [-2, 'Major Fail: −2 Popularity, or −1 and alienate the host'], fumble: [-2, 'Critical Fail: −2 Popularity, or −1 and alienate the host'] };

  root.GM = G;

  // ---------- data ----------
  const configured = () => { const c = root.HUD_CONFIG || {}; return !!(c.supabaseUrl && c.supabaseAnonKey && root.supabase && root.supabase.createClient); };
  const setStatus = (s, err) => { G.status = s; G.error = err || ''; render(); };
  const rowToCh = (row) => Object.assign({}, row.data, { id: row.id, _owner: row.owner_id, _at: row.updated_at, name: row.name || (row.data || {}).name, level: (row.data || {}).level || row.level });
  const party = () => Object.values(G.chars).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const floor = () => num(G.campaign && G.campaign.current_floor, 1);
  const settings = () => (G.campaign && G.campaign.settings) || {};

  async function init() {
    if (!configured()) { G.cloud = false; G.status = 'local'; render(); return; }
    G.cloud = true;
    const c = root.HUD_CONFIG;
    G.sb = root.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'hud-auth' }, realtime: { params: { eventsPerSecond: 5 } },
    });
    root.addEventListener('online', connect);
    root.addEventListener('offline', () => setStatus('offline'));
    await connect();
  }
  async function connect() {
    try {
      G.status = 'connecting'; render();
      let { data: { session } } = await G.sb.auth.getSession();
      if (!session) {
        const { data, error } = await G.sb.auth.signInAnonymously();
        if (error) throw new Error(/anonymous/i.test(error.message) ? 'Anonymous sign-ins are off. In Supabase, open Authentication → Sign In / Providers and turn on "Allow anonymous sign-ins".' : error.message);
        session = data.session;
      }
      G.user = session.user;
      if (G.campaign) await loadCampaign();
      if (!G.campaign) await pullMine();
      setStatus('synced');
      // Live updates can drop (sleeping laptop, flaky Wi-Fi): check now and then, and on coming back
      if (!G.poll) {
        G.poll = setInterval(() => { if (document.visibilityState === 'visible') catchUp(); }, 60000);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') catchUp(); });
      }
    } catch (e) { console.error(e); setStatus(navigator.onLine === false ? 'offline' : 'error', e.message || String(e)); }
  }
  // Every campaign this device is the GM of, newest first: the list on the front screen
  async function pullMine() {
    const m = await G.sb.from('campaign_members').select('campaign_id, role, joined_at').eq('user_id', G.user.id).eq('role', 'gm');
    const ids = (m.data || []).map((x) => x.campaign_id); if (m.error || !ids.length) { G.mine = []; return; }
    const c = await G.sb.from('campaigns').select('id, name, join_code, current_floor, created_at').in('id', ids);
    G.mine = (c.data || []).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  }
  async function loadCampaign() {
    const id = G.campaign.id;
    const { data: mem } = await G.sb.from('campaign_members').select('role').eq('campaign_id', id).eq('user_id', G.user.id).maybeSingle();
    if (!mem || mem.role !== 'gm') { G.campaign = null; LS.set('gm.campaign', null); return; }
    const { data: camp, error } = await G.sb.from('campaigns').select('id, name, join_code, current_floor').eq('id', id).single();
    if (error) throw error;
    // The GM's prep (Quest log, map, loot, Log) comes through gm_settings(), which only the GM can read (hud-v54)
    const gs = await G.sb.rpc('gm_settings', { p_campaign: id });
    if (!gs.error) { camp.settings = gs.data || {}; G.prepOpen = false; } else {
      const old = await G.sb.from('campaigns').select('settings').eq('id', id).single(); // a database from before hud-v54
      if (old.error) throw old.error;
      camp.settings = (old.data && old.data.settings) || {}; G.prepOpen = true;
    }
    G.campaign = camp; LS.set('gm.campaign', camp);
    if (root.GMLoot) root.GMLoot.merge((camp.settings || {}).lootLib);
    if (root.GMEnc) root.GMEnc.merge((camp.settings || {}).encLib);
    if (root.GMQuest) root.GMQuest.merge((camp.settings || {}).questLib);
    if (root.GMMap) root.GMMap.merge((camp.settings || {}).map);
    if (root.GMLog) root.GMLog.merge((camp.settings || {}).log);
    await Promise.all([pullChars(), pullEvents(), pullMembers()]);
    if (root.GMPic) root.GMPic.load().catch(() => {});
    subscribe();
  }
  // Who has joined with the player code (the GM included)
  async function pullMembers() {
    // gm_members() also says which player each device belongs to: one player can have two phones (recovery codes, hud-v56)
    let { data, error } = await G.sb.rpc('gm_members', { p_campaign: G.campaign.id });
    if (error) ({ data, error } = await G.sb.from('campaign_members').select('user_id, role, joined_at').eq('campaign_id', G.campaign.id)); // a database from before hud-v56
    if (!error) G.members = data || [];
  }
  const acct = (m) => m.account_id || m.user_id;
  async function catchUp() {
    if (!G.sb || !G.user || !G.campaign || navigator.onLine === false) return;
    try {
      await Promise.all([pullChars(), pullEvents(), pullMembers()]);
      if (!G.channel || (G.channel.state && G.channel.state !== 'joined' && G.channel.state !== 'joining')) subscribe();
      softRender();
    } catch (e) { console.warn(e); }
  }
  async function pullChars() {
    const { data, error } = await G.sb.from('characters').select('id, owner_id, name, level, data, updated_at').eq('campaign_id', G.campaign.id);
    if (error) throw error;
    G.chars = {}; (data || []).forEach((r) => { G.chars[r.id] = rowToCh(r); });
    [...G.sel].forEach((id) => { if (!G.chars[id]) G.sel.delete(id); });
  }
  async function pullEvents() {
    const { data, error } = await G.sb.from('gm_events').select('id, character_id, kind, payload, created_at, applied_at').eq('campaign_id', G.campaign.id).order('created_at', { ascending: false }).limit(80);
    if (error) { G.schemaOld = /gm_events|schema cache/i.test(error.message || ''); G.events = []; return; }
    G.schemaOld = false; G.events = data || [];
  }
  function subscribe() {
    if (G.channel) { G.sb.removeChannel(G.channel); G.channel = null; }
    const f = 'campaign_id=eq.' + G.campaign.id;
    const cid = G.campaign.id;
    const ch = G.channel = G.sb.channel('gm-' + cid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'characters', filter: f }, (p) => {
        if (p.eventType === 'DELETE') { delete G.chars[p.old.id]; G.sel.delete(p.old.id); } else if (p.new && p.new.id) {
          const isNew = !G.chars[p.new.id]; G.chars[p.new.id] = rowToCh(p.new);
          // A crawler made in, or brought into, this campaign
          if (isNew) { const n = G.chars[p.new.id].name || 'A crawler'; HUD.toast(`${esc(n)} joined the party.`, { title: 'New crawler' }); log('party', `${n} joined the party`, { tag: 'join' }); }
        }
        softRender();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'gm_events', filter: f }, (p) => {
        if (p.new && p.new.id) { const i = G.events.findIndex((e) => e.id === p.new.id); if (i >= 0) G.events[i] = p.new; else G.events.unshift(p.new); }
        softRender();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'campaign_members', filter: f }, (p) => {
        if (p.eventType === 'INSERT' && p.new && p.new.campaign_id === cid) {
          const known = new Set(G.members.map(acct));
          if (!G.members.some((m) => m.user_id === p.new.user_id)) G.members.push(p.new);
          if (p.new.role !== 'gm' && p.new.user_id !== G.user.id) pullMembers().then(() => {
            softRender();
            const m = G.members.find((x) => x.user_id === p.new.user_id);
            if (m && known.has(acct(m))) return; // a player's second phone, not a new player
            HUD.toast('A player joined with the code. Their crawlers show up here as soon as their app syncs.', { title: 'Player joined' }); log('party', 'A player joined the campaign', { tag: 'join' });
          }).catch(() => {});
        } else if (p.eventType === 'UPDATE' && p.new && p.new.campaign_id === cid) {
          const m = G.members.find((x) => x.user_id === p.new.user_id); if (m) Object.assign(m, p.new);
        } else if (p.eventType === 'DELETE' && p.old && p.old.campaign_id === cid) {
          const gone = G.members.find((x) => x.user_id === p.old.user_id); G.members = G.members.filter((x) => x.user_id !== p.old.user_id);
          if (gone && !G.members.some((x) => acct(x) === acct(gone))) {
            const names = party().filter((c) => c._owner === acct(gone)).map((c) => c.name || 'crawler');
            HUD.toast(`${names.length ? esc(names.join(', ')) + '’s player' : 'A player'} left the campaign.`, { title: 'Player left' }); log('party', `${names.length ? names.join(', ') + '’s player' : 'A player'} left the campaign`, { tag: 'leave' });
            // their crawlers leave with them once their app saves; look again shortly
            setTimeout(() => { pullChars().then(softRender).catch(() => {}); }, 2500);
          }
        }
        softRender();
      })
      .subscribe((st) => {
        if (ch !== G.channel) return;
        G.live = st === 'SUBSCRIBED';
        if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') setTimeout(() => { if (ch === G.channel) subscribe(); }, 15000);
        softRender();
      });
  }
  async function saveCampaign(patch) {
    // Start over (gm/log.js): while it wipes, only the wipe itself reaches the campaign
    if (G.wiping && !(patch && patch.settings && !Object.keys(patch.settings).length)) return;
    const next = Object.assign({}, G.campaign, patch);
    const { error } = await G.sb.from('campaigns').update({ current_floor: next.current_floor, settings: next.settings || {} }).eq('id', G.campaign.id);
    if (error) throw error;
    G.campaign = next; LS.set('gm.campaign', next);
  }
  /* Send one event per chosen crawler. The player's app applies it and marks it received. */
  async function send(ids, kind, payload, label) {
    if (!ids.length) { HUD.toast('Pick at least one crawler first: tap their names.', { title: 'No one picked' }); return false; }
    const rows = ids.map((id) => ({ campaign_id: G.campaign.id, character_id: id, kind, payload: typeof payload === 'function' ? payload(id) : payload })); // an attack rolls its own damage for each target
    const { data, error } = await G.sb.from('gm_events').insert(rows).select('id, character_id, kind, payload, created_at, applied_at');
    if (error) { HUD.toast(esc(/gm_events|schema cache/i.test(error.message) ? 'Your database needs the GM upgrade: run supabase/schema.sql again in the Supabase SQL Editor.' : error.message), { title: 'Not sent', kind: 'bad', ms: 9000 }); return false; }
    (data || []).forEach((r) => { if (!G.events.some((e) => e.id === r.id)) G.events.unshift(r); });
    const names = ids.length === party().length && ids.length > 1 ? 'everyone' : ids.map((id) => (G.chars[id] || {}).name || 'crawler').join(', ');
    HUD.toast(`${esc(label)} → ${esc(names)}.`, { title: 'Sent' });
    // The Log: sends are under Players, combat under Fights, clocks and Floors under Time
    const lk = { combat: 'fight', mobatk: 'fight', clock: 'time', floor: 'time', block: 'time' }[kind] || 'party';
    log(lk, `Sent to ${names}: ${label}`, { tag: { level: 'level', box: 'box', floor: 'floor' }[kind], n: kind === 'level' ? num(payload.n) : undefined, w: kind === 'floor' ? `Floor ${num(payload.n)}` : undefined, ev: (data || []).map((r) => r.id) });
    render(); return true;
  }
  const allIds = () => party().map((c) => c.id);
  const selIds = () => [...G.sel].filter((id) => G.chars[id]);

  // ---------- describe an event (also used by the Sent tab) ----------
  const boxName = (p) => `${p.tier} ${p.type === 'Other' ? (p.custom || 'Mystery') : p.type} Box`;
  function describe(ev) {
    const p = ev.payload || {};
    switch (ev.kind) {
      case 'level': return `+${plural(num(p.n, 1), 'Level')}${p.why ? ' (' + p.why + ')' : ''}`;
      case 'quest': return `Quest${p.status === 'done' ? ' complete' : p.status === 'failed' ? ' failed' : p.status === 'open' && p.reopen ? ' reopened' : ''}: ${p.title || ''}`;
      case 'favor': return `+${num(p.n, 1)} AI Favor`;
      case 'gold': return `${num(p.n) >= 0 ? '+' : '−'}${Math.abs(num(p.n)).toLocaleString('en-US')} gold`;
      case 'box': return boxName(p) + (Array.isArray(p.items) ? ` (${p.items.length} item${p.items.length === 1 ? '' : 's'}${num(p.gold) ? ', ' + num(p.gold).toLocaleString('en-US') + ' gold' : ''})` : '');
      case 'item': return `${num(p.qty, 1) > 1 ? p.qty + ' × ' : ''}${root.LootKit ? root.LootKit.label(p) : p.n}`;
      case 'achievement': return `Achievement: ${p.name || ''}${p.tier ? ' (' + boxName(p) + ')' : ''}`;
      case 'damage': return `${num(p.amount)}${p.type ? ' ' + p.type : ''} damage${p.area ? ', Area' : ''}${p.area && p.evaded ? ', Evaded (half)' : ''}${p.ap ? ', ignores DR' : ''}`;
      case 'heal': return `Heal ${plural(num(p.slots, 1), 'slot')}`;
      case 'debuff': return `Debuff: ${p.n}`;
      case 'undebuff': return `Remove ${p.n}`;
      case 'floor': return `Floor ${p.n}`;
      case 'clock': return `Floor clock: ${clockText(num(p.hours))}`;
      case 'block': return 'End of 2-hour block';
      case 'note': return `Message: ${p.text || ''}`;
      case 'combat': return p.on === false ? 'Combat ended' : 'Combat started';
      case 'mobatk': return `${p.from || 'Mob'}${p.atk ? `: ${p.atk}` : ''} attacks: Difficulty ${num(p.toHit)}${p.dmg != null ? `, ${num(p.dmg)}${p.type ? ' ' + p.type : ''} damage` : p.dice ? ', ' + p.dice : ''}`;
      case 'popularity': return `${num(p.n) >= 0 ? '+' : '−'}${Math.abs(num(p.n))} Popularity`;
      default: return ev.kind;
    }
  }
  const clockText = (h) => (h == null ? 'not set' : `${Math.floor(h / 30)}d ${h % 30}h`);

  // ---------- views ----------
  const statusLine = () => {
    const map = { connecting: ['off', 'Connecting…'], synced: ['', 'Live'], offline: ['off', 'Offline'], error: ['err', 'Connection problem'], local: ['local', 'No server set up'] };
    let [cls, txt] = map[G.status] || map.local;
    if (G.status === 'synced' && G.campaign && !G.live) { cls = 'off'; txt = 'Reconnecting…'; }
    return `<span class="status-line"><span class="dot ${cls}"></span>${txt}</span>`;
  };
  const top = () => `<header class="gm-top"><div class="mark">Crawler HUD <b>GM</b></div>
    ${G.campaign ? `<div class="camp"><span class="gm-camp-n">${esc(G.campaign.name)}</span> <span class="gm-camp-c">code <strong>${esc(G.campaign.join_code)}</strong></span></div>` : ''}
    <span class="sp"></span>${statusLine()}${G.campaign ? `<button class="btn small gm-switch" data-g="leave">Switch campaign</button>` : ''}</header>`;
  const tabsNav = (list, cur) => `<div class="gm-tabs-wrap"><nav class="gm-tabs" role="tablist">${list.map(([k, t]) => `<button role="tab" data-g="tab" data-k="${k}" aria-selected="${cur === k}">${t}</button>`).join('')}</nav></div>`;
  // The Floor every tab works on: the one the Map is showing
  const viewFloor = () => (root.GMMap && root.GMMap.curFloor ? root.GMMap.curFloor() : floor());
  // Pick crawlers right where something gets sent (they're the same picks as the Party tab's ticks)
  function whoBar(label) {
    if (!G.cloud || !G.campaign) return '';
    const list = party(); if (!list.length) return '';
    const n = selIds().length; const all = n === list.length;
    return `<div class="who-bar" role="group" aria-label="${esc(label || 'Who')}"><span class="lbl">${esc(label || 'Who')}</span>
      ${list.map((c) => `<button class="chip who" data-g="who" data-id="${esc(c.id)}" aria-pressed="${G.sel.has(c.id)}">${esc(c.name || 'Crawler')}</button>`).join('')}
      <button class="chip who-all" data-g="${all ? 'sel-none' : 'sel-all'}">${all ? 'Nobody' : 'Everyone'}</button></div>`;
  }

  function body(tab, offline) {
    return tab === 'map' ? vMap() : tab === 'fight' ? vFight(offline) : tab === 'quests' ? vQuests() : tab === 'loot' ? (root.GMLoot ? root.GMLoot.view() : '')
      : tab === 'rules' ? vRules(offline) : tab === 'log' ? (Lg() ? Lg().view() : '') : vParty();
  }
  function vSetup() {
    const list = TABS.filter(([k]) => k !== 'party');
    let tab = tabOf(G.tab); if (!list.some(([k]) => k === tab)) tab = 'map';
    G.tab = tab;
    return `${top()}${tabsNav(list, tab)}
      <main class="page stack"><details class="ai-note gm-off gm-off-d"><summary><b>Working on this device only</b><span>No server set up yet.</span><span class="more">What that means ›</span></summary><div>You can track the party on the map, roll encounters and Quests, build loot boxes, save them, and give them to players as <b>box codes</b> right now. To send straight to players’ apps and see their sheets live, follow “Turn on shared campaigns” in the README (a free Supabase project), put the two values in <code>config.js</code>, and run <code>supabase/schema.sql</code>.</div></details>
      ${body(tab, true)}</main>`;
  }
  function vSignIn() {
    return `${top()}<main class="page stack"><h1 class="head">Game Master console</h1>
      ${G.status === 'error' ? `<div class="ai-note"><b>Connection problem</b><div>${esc(G.error)}</div></div>` : ''}
      <section class="box" id="my-camps"><div class="bar">Your campaigns</div><div class="inner stack">
        ${(G.mine || []).length ? `<div class="camp-list">${G.mine.map((c) => `<button class="camp-pick" data-g="camp-open" data-id="${esc(c.id)}"><span><b>${esc(c.name)}</b><small>Player code ${esc(c.join_code)} • Floor ${num(c.current_floor, 1)}${c.created_at ? ` • started ${esc(new Date(c.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }))}` : ''}</small></span><em>Open</em></button>`).join('')}</div>`
      : `<p class="muted" style="margin:0">${G.status === 'connecting' ? 'Looking…' : 'None on this device yet. Open one below with its player code and GM passcode, and it’s listed here from then on.'}</p>`}
        <details class="how"><summary>Forgot your GM passcode?</summary><p class="small" style="margin:6px 0 0">On a device where the campaign is listed here, open it, then go to <b>Log › Change GM passcode</b>. You don’t need the old one.</p></details></div></section>
      <div class="gm-two">
        <section class="box"><div class="bar">Start a new campaign</div><div class="inner stack">
          <label class="field"><span class="lbl">Campaign name</span><input class="input" id="nc-name" maxlength="60" placeholder="The Crawl"></label>
          <label class="field"><span class="lbl">Player code (players type this to join)</span><input class="input" id="nc-code" maxlength="24" placeholder="BOGBRICKS" style="text-transform:uppercase"></label>
          <label class="field"><span class="lbl">GM passcode (keep this to yourself)</span><input class="input" id="nc-gm" type="password" minlength="6" autocomplete="new-password"></label>
          <p class="hint" style="margin:0">The passcode is what makes you the GM. You’ll need it to open this console on another device.</p>
          <button class="btn primary" data-g="create">Create campaign</button></div></section>
        <section class="box"><div class="bar">Open your campaign</div><div class="inner stack">
          <label class="field"><span class="lbl">Player code</span><input class="input" id="cl-code" maxlength="24" style="text-transform:uppercase"></label>
          <label class="field"><span class="lbl">GM passcode</span><input class="input" id="cl-gm" type="password" autocomplete="current-password"></label>
          <button class="btn primary" data-g="claim">Open as GM</button>
          <p class="hint" style="margin:0">Made your campaign before this console existed? Run <code>supabase/new-campaign.sql</code> once to give it a GM passcode.</p></div></section>
      </div></main>`;
  }

  const hpColor = (pct) => (pct > 66 ? 'var(--green)' : pct > 33 ? 'var(--amber)' : 'var(--red-hi)');
  function card(ch) {
    const left = R.slotsLeft(ch); const dying = R.hasDebuff(ch, 'Dying');
    const ev = R.evadeBonus(ch); const waiting = G.events.filter((e) => e.character_id === ch.id && !e.applied_at).length;
    const cb = ch.combat && ch.combat.on;
    return `<article class="gc ${G.sel.has(ch.id) ? 'sel' : ''} ${dying ? 'dying' : ''}">
      <div class="gc-head"><div class="pic">${HUD.portrait(ch.portrait, ch.isAnimal)}</div>
        <div><div class="gc-name">${esc(ch.name || 'Unnamed crawler')}</div>
          <div class="tag-row">${HUD.lvlTag(num(ch.level, 1))}${HUD.floorTag(num(ch.floor, 1))}</div><div class="gc-meta">${ch.race ? esc(ch.race) : ''}${cb ? ` • in combat, round ${num(ch.combat.round, 1)}` : ''}</div>
          ${ch._at ? `<div class="gc-sync" title="When this player’s app last saved the sheet">Synced ${esc(HUD.timeAgo(new Date(ch._at).getTime()))}</div>` : ''}</div>
        <label class="gc-pick" title="Select"><input type="checkbox" data-gc="pick" data-id="${ch.id}" ${G.sel.has(ch.id) ? 'checked' : ''} aria-label="Select ${esc(ch.name || 'crawler')}"></label></div>
      <div class="gc-hb" style="--hpc:${hpColor(left * 10)}" aria-label="Health ${left} of 10 slots">${Array.from({ length: 10 }, (_, i) => `<i class="${i >= left ? 'lost' : ''}"></i>`).join('')}</div>
      <div class="gc-nums">
        <div><b>${R.healthLeft(ch)}/${R.healthTotal(ch)}</b><span>Health</span></div>
        <div><b>${R.mana(ch)}/${R.maxMana(ch)}</b><span>Mana</span></div>
        <div><b>${HUD.sign(ev)}</b><span>Evade</span></div>
        <div><b>${R.drTotal(ch)}</b><span>DR</span></div></div>
      <div class="gc-stats">${D.STATS.map((s) => `<div>${esc(HUD.cap(s.k))}<br><b>${HUD.sign(R.mod(ch, s.k))}</b></div>`).join('')}</div>
      ${(ch.debuffs || []).length ? `<div class="chips">${ch.debuffs.map((d) => `<span class="chip debuff">${esc(d.n)}${d.count > 1 ? `<span class="n">${d.count}</span>` : ''}${d.n === 'Dying' && d.rounds != null ? `<span class="n">${d.rounds}</span>` : ''}</span>`).join('')}</div>` : ''}
      <div class="gc-foot"><span class="gc-meta">1 slot per ${R.slotValue(ch)} dmg • AI Favor ${num(ch.aiFavor)} • ${num(ch.gold).toLocaleString('en-US')} gold • Grind ${R.grindProgress(ch).have}/${R.grindProgress(ch).need} h${waiting ? ` • <span class="ev-wait">${waiting} not received yet</span>` : ''}</span>
        <button class="btn small" data-g="detail" data-id="${ch.id}">Sheet</button></div>
    </article>`;
  }
  const SEND = [
    ['level', 'Levels', ''], ['box', 'Loot box', ''], ['achievement', 'Achievement', ''], ['gold', 'Gold', ''], ['favor', 'AI Favor', ''], ['item', 'Item', ''],
    ['damage', 'Damage', 'attack'], ['heal', 'Heal', 'heal'], ['debuff', 'Debuff', ''], ['note', 'Message', ''],
  ];
  // Who joined with the player code: each player by their crawlers, and anyone still without one
  function roster() {
    // One chip per player, however many phones they've linked
    const byAcct = new Map();
    G.members.filter((m) => m.role !== 'gm').forEach((m) => { const k = acct(m); if (!byAcct.has(k) || m.joined_at < byAcct.get(k).joined_at) byAcct.set(k, m); });
    const players = [...byAcct.values()];
    if (!players.length) return '';
    const chips = players.map((m) => {
      const mine = party().filter((c) => c._owner === acct(m));
      const last = Math.max(0, ...mine.map((c) => (c._at ? new Date(c._at).getTime() : 0)));
      return mine.length
        ? `<span class="gm-pl"><b>${esc(mine.map((c) => c.name || 'crawler').join(', '))}</b><i>${last ? 'synced ' + esc(HUD.timeAgo(last)) : 'joined'}</i></span>`
        : `<span class="gm-pl none"><b>New player</b><i>joined ${esc(HUD.timeAgo(new Date(m.joined_at).getTime()))}, no crawler here yet</i></span>`;
    }).join('');
    return `<div class="gm-roster" role="group" aria-label="Players who joined"><span class="lbl">${plural(players.length, 'player')} joined</span>${chips}</div>`;
  }
  function vParty() {
    const list = party(); const n = selIds().length;
    if (!list.length) return `${roster()}<div class="empty-state stack"><p class="es-t">No crawlers yet</p><p>Give your players the link to the player app and the code <b>${esc(G.campaign.join_code)}</b>. They tap <b>Join with a code</b> on its home screen, and their crawlers appear here.</p></div>${vTime()}`;
    return `${roster()}<div class="inline" style="justify-content:space-between;margin-bottom:12px"><p class="sub-line" style="margin:0">${plural(list.length, 'crawler')} • ${G.live ? 'updates live' : 'reconnecting…'}</p>
        <button class="btn small" data-g="${n === list.length ? 'sel-none' : 'sel-all'}">${n === list.length ? 'Pick nobody' : 'Pick everyone'}</button></div>
      <div class="gm-grid">${list.map(card).join('')}</div>
      <div class="gm-send"><div class="who">${n ? `Send to ${n === list.length && n > 1 ? 'everyone' : esc(selIds().map((id) => G.chars[id].name || 'crawler').join(', '))}` : 'Tick crawlers above, then send them something'}</div><div class="row">
        ${SEND.map(([k, t, cls]) => `<button class="btn ${cls}" data-g="${k === 'box' ? 'to-loot' : k === 'item' ? 'item-new' : 'send'}" data-k="${k}" ${n || k === 'box' ? '' : 'disabled'}>${t}</button>`).join('')}</div></div>
      ${vTime()}`;
  }

  const vQuests = () => (root.GMQuest ? root.GMQuest.view() : '');
  const vMap = () => (root.GMMap ? root.GMMap.view() : '');
  // Fight: the Mobs in this fight (Health Bars and attacks), combat for the crawlers in it, and adding Mobs.
  // Rolling happens on the Map; this is where the fight is run.
  function vFight(offline) {
    const n = selIds().length; const any = G.mobs.length || G.foes.length;
    const mobRow = (g) => `<div class="mob-row">${Pic() ? Pic().thumb(g.name) : ''}<div class="mob-main"><div class="mob-n"><b>${esc(g.name)}</b>${statLine(g)}</div>
        <ul class="enc-atk">${g.rows.map((m) => `<li><b>${esc(atkName(m) || 'Attack')}</b> Difficulty ${num(m.toHit)}${m.dice ? ' • ' + esc(m.dice) : ''}${m.type ? ' ' + esc(m.type) : ''}${m.range ? ' • ' + esc(m.range) : ''}</li>`).join('')}</ul></div>
      <div class="btn-row">${offline ? '' : `<button class="btn small attack" data-g="mob-attack" data-id="${g.rows[0].id}" ${party().length ? '' : 'disabled'}>Attack…</button>`}<button class="btn small" data-g="mob-del" data-id="${g.rows[0].id}" aria-label="Remove the attacks of ${esc(g.name)}">×</button></div></div>`;
    const inCombat = party().filter((c) => c.combat && c.combat.on).length;
    const combat = offline ? '' : `<section class="box"><div class="bar">Combat</div><div class="inner stack">
        ${whoBar('In this fight')}
        <div class="btn-row"><button class="btn primary" data-g="cb-start" ${n ? '' : 'disabled'}>Start combat</button><button class="btn" data-g="cb-end" ${n ? '' : 'disabled'}>End combat</button>
          ${inCombat ? `<span class="muted small">${plural(inCombat, 'crawler')} in combat now</span>` : ''}</div></div></section>`;
    return `${combat}
    <section class="box d-sec" id="enc-fight-list"><div class="bar">Mobs in this fight</div><div class="inner stack">
      ${any ? '' : `<div class="empty-state" style="padding:14px"><p class="es-t" style="font-size:20px">No Mobs in the fight</p><p class="small" style="margin:0">Roll on the <button class="linkish" data-g="tab" data-k="map">Map</button> and tap <b>Add to the fight</b>, or add a Mob from Floor ${viewFloor()} below.</p></div>`}
      ${foesHTML()}
      ${G.mobs.length ? `<div class="foes-h"><b>Attacks</b></div>${mobGroups().map(mobRow).join('')}` : ''}
      ${offline ? '' : atkFeed()}
      ${any ? '<div class="btn-row"><button class="btn" data-g="mob-clear">Clear the fight</button></div>' : ''}
      <details class="how"><summary>How this works</summary><div class="small stack" style="margin-top:6px">
        <p style="margin:0">Health Bars: type the damage a crawler rolled and tap Hit. The Mob’s DR comes off each hit and the boxes empty from the right (Core p.267). Tell the players the percentage left.</p>
        <p style="margin:0">Attacks: a Mob’s “to hit” is the Difficulty of the crawlers’ Evade Checks (GM Toolkit p.13). ${offline ? 'With a server set up, <b>Attack</b> opens Evade on each picked player’s app.' : 'Tap a Mob’s picture box to add or change its picture; players see it when that Mob attacks. Tap <b>Attack</b> for its full stat block: pick the attack and who gets hit, and check the damage the app rolled. Each target’s app shows the attack with its Difficulty filled in. If the Evade fails, the damage comes off their Health by itself, and you see how it went here. Don’t send that damage again from the Party tab.'}</p>
        ${offline ? '' : '<p style="margin:0">Start combat opens Combat on each picked player’s app with Round 1 and two Actions.</p>'}</div></details></div></section>
    ${vAddMob()}`;
  }
  /* ---------- A Mob attacks (hud-v63) ----------
   * The GM taps who it goes for. The Evade Difficulty is filled in and the damage is rolled up front, one roll for
   * each target (an Area attack: one roll for all, RfS p.35). The player's app does the rest (attacks.js). */
  // "2d6+3", "6d10+6+F": every die and number in it, with F as the Floor in view. '' when there is nothing to roll.
  function rollStr(str, F) {
    const t = String(str || '').replace(/[−–]/g, '-').replace(/\s+/g, ''); let sum = 0; let any = false;
    for (const x of t.matchAll(/([+-]?)(?:(\d+)d(\d+)|(F)|(\d+))/g)) { any = true; const v = x[2] ? R.roll(+x[2], +x[3]).total : x[4] ? num(F, 1) : +x[5]; sum += x[1] === '-' ? -v : v; }
    return any && /d\d/.test(t) ? Math.max(0, sum) : '';
  }
  const Pic = () => root.GMPic || null;
  // "Gobblin’ Gators ×2: Bite" is the Bite of Gobblin’ Gators. Rows of one Mob go together.
  const mobBase = (m) => String(m.name || '').split(': ')[0].replace(/ ×\d+$/, '');
  const atkName = (m) => String(m.name || '').split(': ').slice(1).join(': ');
  const mobRec = (id) => (id && root.GMEnc && root.GMEnc.mob ? root.GMEnc.mob(id) : null);
  const foeBase = (f) => { const r = mobRec(f.ref); return r ? r.name : String(f.name || '').replace(/ \d+$/, ''); };
  function mobGroups() {
    const by = new Map();
    G.mobs.forEach((m) => { const n = mobBase(m); const k = (m.lib && m.lib.id) || n; if (!by.has(k)) by.set(k, { key: k, name: n, rows: [], rec: mobRec(m.lib && m.lib.id), F: (m.lib && m.lib.floor) || floor() }); by.get(k).rows.push(m); });
    return [...by.values()].map((g) => { if (g.rec) g.name = g.rec.name; g.foes = G.foes.filter((f) => (g.rec && f.ref ? f.ref === g.rec.id : foeBase(f) === g.name)); g.st = g.rec || Object.assign({}, ...g.rows.map((m) => m.st || {})); return g; });
  }
  const showStat = (v, F) => { const x = plusF(v, F); return x == null ? String(v == null ? '' : v) : String(x); };
  function statLine(g) {
    const s = g.st || {}; const up = g.foes.filter((f) => foeLeft(f));
    const bits = [s.level !== undefined && s.level !== '' ? `Level ${esc(s.level)}` : '', s.evade ? `Evade ${esc(showStat(s.evade, g.F))}` : '', s.dr !== undefined && s.dr !== '' ? `DR ${esc(s.dr)}` : '', g.foes.length ? `${up.length} of ${g.foes.length} standing` : ''].filter(Boolean);
    return bits.length ? ` <span class="muted small">${bits.join(' • ')}</span>` : '';
  }
  // Everything the console knows about this Mob, next to the attack it's making
  function statBlock(g) {
    const s = g.st || {}; const F = g.F; const cell = (k, v) => (v === undefined || v === null || v === '' ? '' : `<div class="sb-c"><span>${k}</span><b>${esc(v)}</b></div>`);
    const hb = Array.isArray(s.hb) && s.hb.length ? hbTotal(s.hb) : '';
    const rows = g.rec ? g.rec.attacks || [] : [];
    const fx = rows.filter((a) => a.fx);
    return `<div class="sb">${Pic() ? `<div class="sb-pic">${Pic().thumb(g.name, 'big')}${Pic().get(g.name) ? `<button class="linkish" data-g="pic-del" data-name="${esc(g.name)}">Remove picture</button>` : ''}</div>` : ''}
      <div class="sb-main"><div class="muted small">${[s.kind, s.size, s.type].filter(Boolean).map(esc).join(' • ')}${g.rec ? ` • ${s.ref ? esc(s.ref) : `${esc(s.book || 'Core')} p.${esc(s.page)}`}` : 'Added by hand'}</div>
        <div class="sb-grid">${cell('Level', s.level)}${cell('Evade', showStat(s.evade, F))}${cell('DR', s.dr)}${cell('Health', hb)}${cell('Surprise', showStat(s.surprise, F))}${cell('Move', s.move)}</div>
        ${s.stats ? `<div class="sb-grid five">${['str', 'int', 'con', 'dex', 'cha'].map((k) => cell(k.toUpperCase(), s.stats[k])).join('')}</div>` : ''}
        ${fx.map((a) => `<p class="small" style="margin:6px 0 0"><b>${esc(a.name)}:</b> ${esc(a.fx)}</p>`).join('')}
        ${s.note ? `<p class="small" style="margin:6px 0 0"><b>Notes:</b> ${esc(s.note)}</p>` : ''}</div></div>`;
  }
  const atkRoll = () => rollStr(G.atk.m.dice, (G.atk.m.lib && G.atk.m.lib.floor) || floor());
  const atkArea = (m) => /area|radius|blast|burst|cone|splash/i.test(`${m.range || ''} ${m.name}`);
  const atkGroup = () => mobGroups().find((g) => g.rows.some((m) => m.id === G.atk.m.id));
  function atkOpen(m) {
    G.atk = { m, toHit: num(m.toHit, 10), area: atkArea(m), ap: false, deb: '', by: '', to: {}, one: '' };
    const g = atkGroup(); const up = g ? g.foes.filter((f) => foeLeft(f)) : []; if (up.length) G.atk.by = up[0].id;
    G.atk.one = atkRoll(); const list = party(); if (list.length === 1) G.atk.to[list[0].id] = G.atk.one;
    atkShow();
  }
  // Another attack of the same Mob: its own Difficulty and fresh damage, same targets
  function atkUse(m) { const a = G.atk; a.m = m; a.toHit = num(m.toHit, 10); a.area = atkArea(m); a.one = atkRoll(); Object.keys(a.to).forEach((k) => { a.to[k] = a.area ? a.one : atkRoll(); }); }
  function atkRead() { // what's typed stays when the screen redraws
    const h = $('#atk-hit'); if (h) G.atk.toHit = h.value;
    const d = $('#atk-deb'); if (d) G.atk.deb = d.value;
    document.querySelectorAll('[data-atk-dmg]').forEach((i) => { if (i.dataset.atkDmg in G.atk.to) G.atk.to[i.dataset.atkDmg] = i.value; });
  }
  G.atkRedraw = () => { if (!$('#atk-hit') || !M.isOpen()) return false; atkRead(); atkShow(); return true; };
  const atkFrom = (g) => { const f = g && g.foes.find((x) => x.id === G.atk.by); return f ? f.name : g ? g.name : mobBase(G.atk.m); };
  function atkShow() {
    const a = G.atk; const m = a.m; const ids = Object.keys(a.to); const g = atkGroup(); const keep = $('#modal .m-body') ? $('#modal .m-body').scrollTop : 0; const keepD = $('#modal') ? $('#modal').scrollTop : 0;
    const row = (c) => { const on = c.id in a.to; const cb = c.combat || {}; const deb = (c.debuffs || []).map((d) => `${d.n}${num(d.count) > 1 ? ' ×' + d.count : ''}`);
      const st = [`Health ${R.slotsLeft(c)}/10`, cb.on ? `${plural(num(cb.acts), 'Action')} left${cb.evaded ? ', Evading' : ''}` : 'not in combat', `Evade d20${HUD.sign(R.evadeBonus(c))}`, `DR ${R.drTotal(c)}`, `AI Favor ${num(c.aiFavor)}`].join(' • ');
      return `<div class="atk-row ${on ? 'on' : ''}"><button class="atk-pick" data-g="atk-who" data-id="${esc(c.id)}" aria-pressed="${on}"><b>${esc(c.name || 'Crawler')}</b><small>${esc(st)}</small>${deb.length ? `<small class="atk-debs">${deb.map(esc).join(', ')}</small>` : ''}</button>
        ${on ? `<label class="atk-d"><span class="lbl">Damage</span><input class="input num" type="number" min="0" inputmode="numeric" data-atk-dmg="${esc(c.id)}" value="${esc(a.to[c.id])}" placeholder="None"></label>${m.dice ? `<button class="btn small" data-g="atk-reroll" data-id="${esc(c.id)}" aria-label="Roll ${esc(m.dice)} again for ${esc(c.name || 'crawler')}">Reroll</button>` : ''}` : ''}</div>`; };
    const foes = g ? g.foes : []; const dd = a.deb ? R.debuffDef(a.deb) : null;
    M.open({ title: `${g ? g.name : m.name} attacks`,
      body: `<div class="stack">${g ? statBlock(g) : ''}
        ${foes.length ? `<div><p class="lbl" style="margin:0 0 6px">${foes.length > 1 ? 'Which one?' : 'Health now'}</p><div class="chips">${foes.map((f) => { const left = foeLeft(f); return `<button class="chip atk-by" data-g="atk-by" data-id="${esc(f.id)}" aria-pressed="${a.by === f.id}" ${left ? '' : 'disabled'}>${esc(f.name)} <small>${left ? `${left}/${hbTotal(f.hb)}` : 'Dead'}</small></button>`; }).join('')}</div></div>` : ''}
        <div><p class="lbl" style="margin:0 0 6px">Which attack?</p><div class="atk-list">${(g ? g.rows : [m]).map((x) => `<button class="atk-opt" data-g="atk-use" data-id="${esc(x.id)}" aria-pressed="${x.id === m.id}"><b>${esc(atkName(x) || 'Attack')}</b><small>Difficulty ${num(x.toHit)}${x.dice ? ' • ' + esc(x.dice) : ' • no damage'}${x.type ? ' ' + esc(x.type) : ''}${x.range ? ' • ' + esc(x.range) : ''}</small></button>`).join('')}</div></div>
        <div><p class="lbl" style="margin:0 0 6px">Who gets attacked?</p><div class="atk-list">${party().map(row).join('')}</div></div>
        <div class="gm-two"><label class="field" style="margin:0"><span class="lbl">Evade Difficulty</span><input class="input num" id="atk-hit" type="number" min="1" inputmode="numeric" value="${esc(a.toHit)}"></label>
          <label class="field" style="margin:0"><span class="lbl">Debuff if it hits</span><select class="input" id="atk-deb">${opt('', 'None')}${D.DEBUFFS.filter((d) => d.n !== 'Dying').map((d) => `<option value="${esc(d.n)}" ${a.deb === d.n ? 'selected' : ''}>${esc(d.n)}</option>`).join('')}</select></label></div>
        ${dd ? `<p class="hint" style="margin:0"><b>${esc(dd.n)}:</b> ${esc(dd.e)}${dd.dur ? ' Lasts: ' + esc(dd.dur) : ''}</p>` : ''}
        <label class="check"><input type="checkbox" data-g="atk-area" ${a.area ? 'checked' : ''}> Area attack: one damage roll, and a good Evade halves it</label>
        <label class="check"><input type="checkbox" data-g="atk-ap" ${a.ap ? 'checked' : ''}> Ignores DR</label>
        <p class="hint" style="margin:0">${m.dice ? `Rolled ${esc(m.dice)}${m.type ? ' ' + esc(m.type) : ''} for you. Change it if you like.` : 'This attack lists no damage. Leave it empty, or type some.'} The player doesn’t see it until it lands, and it lands only if the Evade fails. Bad Evades add their extra by themselves.</p></div>`,
      foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn attack" data-g="atk-go" ${ids.length ? '' : 'disabled'}>${ids.length ? `Attack ${esc(ids.length > 2 ? `${ids.length} crawlers` : ids.map((id) => (G.chars[id] || {}).name || 'crawler').join(' and '))}` : 'Pick a target'}</button>` });
    if ($('#modal .m-body')) $('#modal .m-body').scrollTop = keep; $('#modal').scrollTop = keepD;
  }
  // How each attack went, from the players' own sheets
  function atkFeed() {
    const list = G.events.filter((e) => e.kind === 'mobatk' && G.chars[e.character_id]).sort((x, y) => String(y.created_at || '').localeCompare(String(x.created_at || ''))).slice(0, 8); if (!list.length) return '';
    return `<div class="foes-h"><b>How the attacks went</b></div><div class="atk-feed">${list.map((e) => {
      const c = G.chars[e.character_id]; const p = e.payload || {}; const r = (c.atkLog || []).find((x) => x.id === e.id);
      const roll = r && r.total != null ? ` (${num(r.total)} vs ${num(r.dc)})` : '';
      const t = r ? (r.r === 'other' ? ['ok', 'Avoided another way'] : r.r === 'evaded' ? ['ok', `Evaded${roll}${r.slots ? `, half damage: lost ${plural(r.slots, 'slot')}` : ''}`]
        : ['bad', `${r.k === 'none' ? 'Hit, no Evade' : `Hit${roll}`}${r.k === 'major' ? ', Major Fail' : r.k === 'fumble' ? ', Critical Fail' : ''}${r.none ? ': say what it does' : `: ${num(r.dmg)} damage, lost ${plural(num(r.slots), 'slot')}. Health ${num(r.left)}/10`}${r.deb ? `. Now ${r.deb}` : ''}`])
        : e.applied_at ? ['', 'Received'] : c.atkFail && c.atkFail.id === e.id ? ['wait', `Missed the Evade (${num(c.atkFail.total)} vs ${num(c.atkFail.dc)}). Reroll or Intervene?`] : ['wait', 'Waiting for the player'];
      return `<div class="ev-row"><div><b>${esc(p.from || 'Mob')} → ${esc(c.name || 'Crawler')}</b>${p.atk ? ` <span class="muted small">${esc(p.atk)}</span>` : ''} <span class="atk-r ${t[0]}">${esc(t[1])}</span></div>${!r && !e.applied_at ? `<button class="btn small" data-g="ev-del" data-id="${esc(e.id)}">Take back</button>` : ''}</div>`; }).join('')}</div>`;
  }
  // Add a Mob from the Floor in view: every Mob, Boss and GM crawler the console knows for that Floor
  // (the books' and, on a themed Floor, the theme's), searched by name or place
  function vAddMob() {
    const f = viewFloor(); const E = root.GMEnc;
    const all = E ? ['mob', 'boss', 'crawler'].flatMap((k) => E.pool(f, 'any', k)).filter((m) => m && m.attacks) : [];
    const places = ((((root.ENC_DATA || {}).floors || {})[f] || {}).areas || []);
    const placeOf = (m) => { const a = places.find((x) => x.src === m.source || x.id === m.area); return a ? a.name : ''; };
    const q = (G.lib.q || '').trim().toLowerCase();
    const key = (m) => `${m.name} ${placeOf(m)} ${m.kind || ''}`.toLowerCase();
    const hits = all.filter((m) => !q || key(m).includes(q)); const shown = Math.min(8, hits.length);
    const ref = (m) => (m.ref ? esc(m.ref) : `${esc(m.book || 'Core')} p.${esc(m.page)}`);
    let k = 0;
    const row = (m) => { const ok = !q || key(m).includes(q); const hide = !ok || k >= 8; if (ok) k++; return `<div class="ev-row am-row" data-s="${esc(key(m))}" ${hide ? 'hidden' : ''}><div><b>${esc(m.name)}</b> <span class="muted small">${esc(m.kind)} • Level ${esc(m.level)}${m.hb ? ` • Health ${hbTotal(m.hb)}` : ''} • DR ${esc(m.dr)}${placeOf(m) ? ' • ' + esc(placeOf(m)) : ''} • ${ref(m)}</span></div>
      ${Pic() ? Pic().thumb(m.name, 'xs') : ''}<button class="btn small primary" data-g="lib-mob" data-id="${esc(m.id)}" aria-label="Add ${esc(m.name)} to the fight">Add</button></div>`; };
    const saved = root.GMEnc ? root.GMEnc.state.lib : [];
    return `<section class="box d-sec" id="add-mob"><div class="bar">Add a Mob from Floor ${f}</div><div class="inner stack">
      ${all.length ? `<label class="field" style="margin:0"><span class="lbl">Search by name or place</span><input class="input" data-gi="lib-q" maxlength="60" value="${esc(G.lib.q || '')}" placeholder="${esc((all[0] || {}).name || 'Name')}"></label>
      <div class="am-list">${all.map(row).join('')}</div>
      <p class="hint" style="margin:0"><span id="am-count">${hits.length > shown ? `${shown} of ${hits.length} shown; type to narrow. ` : hits.length ? '' : 'No Mob by that name on this Floor. '}</span>Each comes with its Health Bar and attacks, “+F” worked out for Floor ${f}. Change the Floor on the Map.</p>`
      : `<p class="muted small" style="margin:0">The books give no Mob stat blocks for Floor ${f}. Add one by hand below, or switch the Map to another Floor.</p>`}
      <details class="mob-hand"><summary>Add a Mob by hand</summary>
      <div class="gm-two"><label class="field"><span class="lbl">Mob name</span><input class="input" id="m-name" maxlength="60" placeholder="Rat"></label>
        <label class="field"><span class="lbl">To hit (Evade Difficulty)</span><input class="input num" id="m-hit" type="number" min="1" value="12"></label>
        <label class="field"><span class="lbl">Damage dice</span><input class="input" id="m-dice" maxlength="20" placeholder="1d4+2"></label>
        <label class="field"><span class="lbl">Damage type (optional)</span><select class="input" id="m-type">${opt('', 'None')}${D.DAMAGE_TYPES.map((t) => opt(t)).join('')}</select></label>
        <label class="field"><span class="lbl">Range</span><input class="input" id="m-range" maxlength="20" placeholder="5 ft"></label>
        <label class="field"><span class="lbl">Health Bar boxes (optional)</span><input class="input num" id="m-hbn" type="number" min="0" max="40" placeholder="3"></label>
        <label class="field"><span class="lbl">Damage each box holds</span><input class="input num" id="m-hbv" type="number" min="0" placeholder="2"></label>
        <label class="field"><span class="lbl">DR</span><input class="input num" id="m-dr" type="number" min="0" value="0"></label>
        <label class="field"><span class="lbl">Evade (optional)</span><input class="input num" id="m-evade" type="number" min="0" placeholder="13"></label>
        <label class="field"><span class="lbl">Level (optional)</span><input class="input num" id="m-level" type="number" min="0" placeholder="2"></label>
        <label class="field"><span class="lbl">Notes (optional)</span><input class="input" id="m-note" maxlength="300" placeholder="Special abilities, tactics"></label></div>
      <div class="btn-row"><button class="btn" data-g="mob-add">Add Mob</button></div></details>
      ${saved.length ? `<details class="mob-hand"><summary>Saved encounters (${saved.length})</summary><div class="stack" style="margin-top:8px">${saved.slice(0, 40).map((e) => { const w = e.who[0]; return `<div class="ev-row"><div><b>${esc(w ? w.name + (w.count > 1 ? ' ×' + w.count : '') : 'Encounter')}</b> <span class="muted small">Floor ${num(e.floor, 1)} • ${esc(e.kind)}</span></div>
        <div class="btn-row">${root.GMEnc.fightRows(e).length ? `<button class="btn small" data-g="sv-fight" data-id="${esc(e.id)}">Add to the fight</button>` : ''}<button class="btn small" data-g="sv-map" data-id="${esc(e.id)}">On the map</button><button class="btn small" data-g="enc-del" data-id="${esc(e.id)}" aria-label="Delete saved encounter">×</button></div></div>`; }).join('')}</div></details>` : ''}</div></section>`;
  }

  /* ---------- Mob Health Bars (Core p.267, Toolkit p.13) ----------
   * A stat block's colored line is the creature's Health Bar: boxes, each holding the damage printed in it.
   * Subtract the creature's DR from each hit. Tell the players what percentage of Health is left. */
  const hbTotal = (hb) => (hb || []).reduce((a, b) => a + num(b), 0);
  const foeLeft = (f) => Math.max(0, hbTotal(f.hb) - num(f.dmg));
  const foePct = (f) => { const t = hbTotal(f.hb); return t ? Math.floor((100 * foeLeft(f)) / t) : 0; };
  // Boxes drain from the last one: a box is full while the Health left reaches its end, partly full in between
  function hbBar(hb, left, cls) {
    let c = 0;
    return `<div class="mhb ${cls || ''}" aria-hidden="true">${(hb || []).map((v) => { const a = c; c += num(v); const fill = left >= c ? 100 : left > a ? Math.round((100 * (left - a)) / num(v)) : 0; return `<i style="--f:${fill}%" title="${num(v)}"><b>${num(v)}</b></i>`; }).join('')}</div>`;
  }
  G.hbBar = hbBar; G.hbTotal = hbTotal;
  function foeHTML(f) {
    const left = foeLeft(f); const pct = foePct(f); const dead = !left;
    return `<div class="foe ${dead ? 'dead' : ''}" id="foe-${esc(f.id)}">
      <div class="foe-top">${Pic() ? Pic().img(foeBase(f), 'foe-pic') : ''}<b>${esc(f.name)}</b><span class="foe-pct ${pct <= 33 ? 'low' : ''}">${dead ? 'Dead' : `${pct}%`}</span></div>
      ${hbBar(f.hb, left)}
      <div class="foe-meta muted small">${left} of ${hbTotal(f.hb)} Health • ${plural((f.hb || []).length, 'box', 'boxes')} of ${esc(f.hb && f.hb[0])} • DR ${num(f.dr)}${f.page ? ` • ${esc(f.book || 'Core')} p.${esc(f.page)}` : ''}</div>
      <div class="foe-go">${dead ? '' : `<label class="sr-only" for="fh-${esc(f.id)}">Damage to ${esc(f.name)}</label><input class="input num" id="fh-${esc(f.id)}" type="number" min="0" inputmode="numeric" placeholder="Damage">
        <button class="btn small attack" data-g="foe-hit" data-id="${esc(f.id)}">Hit</button>`}
        ${(f.hits || []).length ? `<button class="btn small" data-g="foe-undo" data-id="${esc(f.id)}">Undo ${num(f.hits[f.hits.length - 1])}</button>` : ''}
        <button class="btn small" data-g="foe-del" data-id="${esc(f.id)}" aria-label="Remove ${esc(f.name)}">×</button></div></div>`;
  }
  // encId: only the Mobs from one encounter (the map shows a dot's fight this way)
  function foesHTML(encId) {
    const list = encId ? G.foes.filter((f) => f.enc === encId) : G.foes;
    if (!list.length) return '';
    const alive = list.filter((f) => foeLeft(f)).length;
    return `<div class="foes-h"><b>Health Bars</b> <span class="muted small">${alive} of ${list.length} standing</span></div>
      <label class="check"><input type="checkbox" data-gc="foe-ap" ${G.foeAP ? 'checked' : ''}> This hit ignores DR (Armor-Piercing)</label>
      <div class="foes">${list.map(foeHTML).join('')}</div>`;
  }
  // Mobs from a stat block (encounter or library) join the fight one by one, each with its own Health Bar
  function addFoes(list) {
    list.forEach((f) => { if (!Array.isArray(f.hb) || !f.hb.length) return; G.foes.push(Object.assign({ id: R.uid(), dmg: 0, hits: [] }, f)); });
    LS.set('gm.foes', G.foes);
  }
  const saveFoes = () => LS.set('gm.foes', G.foes);

  /* Core Rulebook Table 51 (Mob level, Floor, and damage dice) and Table 50 (Boss tiers), p.271.
   * Boss Levels use the row below the Floor's Mob row. Surprise = 10 + INT + F; Evade = 10 + DEX + F. */
  const GUIDE51 = [[1, 4, '1d', [1]], [5, 9, '2d', [2]], [10, 29, '3d', [3, 4]], [30, 59, '5d', [5, 7]], [60, 99, '7d', [8, 10]], [100, 159, '9d', [11, 13]], [160, 249, '12d', [14, 16]], [250, Infinity, '15d', [17, 18]]];
  const GUIDE50 = [['Neighborhood', 3, 10, 'low'], ['Borough', 4, 15, 'middle'], ['City', 5, 20, 'high'], ['Province', 6, 25, 'above'], ['Country', 8, 30, 'above'], ['Floor', 10, 40, 'above']];
  const guideRow = (lvl) => GUIDE51.find((r) => lvl >= r[0] && lvl <= r[1]);
  const floorRow = (f) => GUIDE51.findIndex((r) => r[3].includes(f));
  function bossBand(f, tier) {
    const i = floorRow(f); const r = GUIDE51[Math.min(GUIDE51.length - 1, Math.max(0, i) + 1)];
    const lo = r[0]; const hi = r[1] === Infinity ? lo + 49 : r[1]; const third = Math.floor((hi - lo + 1) / 3);
    const pos = (GUIDE50.find((t) => t[0] === tier) || GUIDE50[0])[3];
    if (pos === 'low') return [lo, lo + third - 1];
    if (pos === 'middle') return [lo + third, lo + 2 * third - 1];
    if (pos === 'high') return [lo + 2 * third, hi];
    return [hi + 1, hi + third];
  }
  function vGuide(f) {
    const g = G.guide; f = Math.min(18, Math.max(1, Math.floor(num(f, 1))));
    const mobR = GUIDE51[floorRow(f)]; const bossR = GUIDE51[Math.min(GUIDE51.length - 1, floorRow(f) + 1)];
    const t = GUIDE50.find((x) => x[0] === g.tier) || GUIDE50[0];
    const [b1, b2] = bossBand(f, t[0]);
    const lvl = g.level === '' ? null : Math.floor(num(g.level));
    const lr = lvl ? guideRow(lvl) : null;
    const int = g.int === '' ? null : Math.floor(num(g.int)); const dex = g.dex === '' ? null : Math.floor(num(g.dex));
    const range = (r) => (r[1] === Infinity ? `${r[0]}+` : `${r[0]}–${r[1]}`);
    return `<section class="box d-sec" id="rules-guide"><div class="bar">Mob Levels and Bosses (Core Tables 50–51, p.271)</div><div class="inner stack">
        <div class="result"><b>Mobs on Floor ${f}: Level ${range(mobR)}</b>Damage dice ${mobR[2]}X.</div>
        <div class="seg wrap" role="group" aria-label="Boss tier">${GUIDE50.map((x) => `<button data-g="gd-tier" data-k="${x[0]}" aria-pressed="${x[0] === t[0]}">${x[0]}</button>`).join('')}</div>
        <div class="result"><b>${t[0]} Boss on Floor ${f}: Level ${b1}${b2 !== b1 ? '–' + b2 : ''}</b>${t[3] === 'above' ? 'Above the Floor’s Mob range; the book says Province and Country Bosses can be stronger still. ' : ''}Damage dice ${bossR[2]}X. Stats per Level ${t[1]}. Health Bar slots ${t[2]}+F = ${t[2] + f}.</div>
        <details class="how"><summary>Check a Mob you’re making</summary><div class="stack" style="margin-top:8px">
          <div class="inline">
            <label class="field" style="margin:0"><span class="lbl">Mob Level</span><input class="input num" type="number" min="1" data-gi="gd-level" value="${esc(g.level)}" placeholder="12"></label>
            <label class="field" style="margin:0"><span class="lbl">INT Mod</span><input class="input num" type="number" data-gi="gd-int" value="${esc(g.int)}" placeholder="+2"></label>
            <label class="field" style="margin:0"><span class="lbl">DEX Mod</span><input class="input num" type="number" data-gi="gd-dex" value="${esc(g.dex)}" placeholder="+4"></label></div>
          ${lr ? `<div class="result"><b>Level ${lvl}</b>Damage dice ${lr[2]}X (Floors ${lr[3].join('–')}).</div>` : ''}
          ${int === null && dex === null ? '' : `<div class="result"><b>Surprise ${int === null ? '?' : 10 + int}+F = ${int === null ? '?' : 10 + int + f}</b><b>Evade ${dex === null ? '?' : 10 + dex}+F = ${dex === null ? '?' : 10 + dex + f}</b>+F is the current Floor (Floor ${f} here).</div>`}
          <p class="hint" style="margin:0">Mob Levels are the GM’s choice. Dice are written “dX” as in the book: X is the die type in the Mob’s description. These ranges are typical for each Floor (Table 51); the low, middle, or high third of a Boss band follows Table 50.</p></div></details></div></section>`;
  }
  const plusF = (s, F) => { const m = /^(\d+)((?:\+F)*)$/.exec(String(s || '').replace(/\s+/g, '')); return m ? Number(m[1]) + F * (m[2].match(/\+F/g) || []).length : null; };
  // Rules: checks, the book tables and Mob Levels, all for the Floor in view
  function vRules(offline) {
    const f = viewFloor();
    const away = !offline && floor() !== f ? ` The party is on Floor ${floor()}.` : '';
    return `<p class="sub-line rules-floor">Floor ${f}: ${esc(HUD.floorName(f))}<span class="muted small"> • change the Floor on the Map.${away}</span></p>
      <div class="gm-two">${vChecks(f, offline)}${vBookTables(f, offline)}</div>
      ${vGuide(f)}`;
  }
  function vBookTables(f, offline) {
    const r = G.roll; const n = selIds().length; const core = coreTables(f);
    return `<section class="box" id="rules-tables"><div class="bar">Roll a book table</div><div class="inner stack">
        <div><div class="lbl">GM Toolkit</div><div class="btn-row">${Object.keys(TABLES).map((k) => `<button class="btn small" data-g="roll-t" data-k="${k}">${esc(TABLES[k].title.replace(/ \(.*\)$/, ''))}</button>`).join('')}</div></div>
        ${core.length ? `<div><div class="lbl">Core Rulebook, Floor ${f}</div><div class="btn-row">${core.map((t) => `<button class="btn small" data-g="core-roll" data-k="${t.id}">${esc(t.title)}</button>`).join('')}</div></div>` : ''}
        ${r ? `<div class="result" id="roll-res"><b>${esc(r.title)}: ${r.n}</b>${esc(r.text)}</div>
          ${offline ? '' : `${whoBar('Send to')}<div class="btn-row"><button class="btn primary" data-g="roll-send" ${n ? '' : 'disabled'}>Send as a message</button></div>`}` : ''}
        <details class="how"><summary>About these tables</summary><p class="small" style="margin:6px 0 0">Grinding (Table 2) is rolled once per grind, even if the party grinds for different amounts of time (GM Toolkit p.12). The Core Rulebook’s grinding tables (Tables 76–85) are rolled per Neighborhood or Quest when the GM wishes (Core p.170); they cover Floors 3 to 5. Hours and Endurance checks are on the player’s Grind screen.</p></details></div></section>`;
  }

  /* Core Rulebook grinding and event tables by Floor (p.170 for grinding). Grinding tables are rolled
   * per Neighborhood or Quest when the GM wishes. Event tables list skills gained; the GM grants them. */
  const coreTables = (f) => (root.CORE_TABLES || []).filter((t) => t.floors.includes(f));
  const coreEntry = (t, r) => {
    const k = Object.keys(t.map).find((key) => { const [a, b] = key.split('-').map(Number); return r >= a && r <= (b || a); });
    const e = t.map[k];
    return typeof e === 'string' ? e : `${e.skills ? 'Skills: ' + e.skills + '. ' : ''}${e.text}`;
  };

  function vTime() {
    const s = settings(); const h = s.clock == null ? null : num(s.clock);
    const b = G.block; const el = b ? Math.max(0, Date.now() - b.start) : 0;
    const mm = (ms) => { const t = Math.floor(ms / 1000); return `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
    return `<h2 class="group-head" id="time-floor" style="margin-top:22px">Time and Floor</h2><div class="gm-two">
      <section class="box"><div class="bar">2-hour block</div><div class="inner stack">
        <p class="small" style="margin:0">At the end of every 2 hours of play each party member gains 1 crawler Level (C&amp;C p.43), and skills at Rank 4 or lower with a mark roll Skill Advancement (C&amp;C p.42).</p>
        <div class="big-num" id="blk-t">${b ? mm(el) : '0:00:00'}<small>of 2:00:00</small></div>
        <div class="btn-row">${b ? `<button class="btn" data-g="blk-reset">Reset timer</button>` : `<button class="btn" data-g="blk-start">Start timer</button>`}
          <button class="btn primary" data-g="blk-end">End block for everyone</button></div>
        <p class="hint" style="margin:0">Ending the block opens “End of a 2-hour block” on each player’s app, where they take the crawler Level and roll.</p></div></section>
      <section class="box"><div class="bar">Dungeon Floor</div><div class="inner stack">
        <div class="inline"><span class="lbl">${HUD.icon.stairs} Current Floor</span><div class="step"><button data-g="fl" data-d="-1" aria-label="Floor down">−</button><output id="fl-n">${G.flDraft || floor()}</output><button data-g="fl" data-d="1" aria-label="Floor up">+</button></div>
          <button class="btn primary" data-g="fl-set">Move everyone to Floor ${G.flDraft || floor()}</button></div>
        <p class="hint" style="margin:0">Where the party is: it sets every Difficulty and each player’s background scene, and the Map follows. It isn’t a crawler Level. Players see a “New Floor” notice.</p>
        <div><div class="lbl">Floor collapses in</div><div class="big-num">${h == null ? '—' : clockText(h)}</div></div>
        <div class="inline"><label class="field"><span class="lbl">Days</span><input class="input num" id="ck-d" type="number" min="0" value="${h == null ? '' : Math.floor(h / 30)}"></label>
          <label class="field" style="margin-top:0"><span class="lbl">Hours</span><input class="input num" id="ck-h" type="number" min="0" max="29" value="${h == null ? '' : h % 30}"></label>
          <button class="btn" data-g="ck-set">Set for everyone</button></div>
        <div class="btn-row"><button class="btn small" data-g="ck-pre" data-h="150">Floor 1: 5 days</button><button class="btn small" data-g="ck-pre" data-h="180">Floor 2: 6 days</button>
          ${h != null ? `<button class="btn small" data-g="ck-sub" data-h="1">−1 hour</button><button class="btn small" data-g="ck-sub" data-h="2">−2 hours</button><button class="btn small" data-g="ck-sub" data-h="8">−8 hours</button>` : ''}</div>
        <p class="hint" style="margin:0">Dungeon days are 30 hours (RfS p.17). Each change is sent to every player’s Saferoom clock.</p></div></section></div>`;
  }

  function vChecks(f, offline) {
    const c = G.check; const def = D.DIFFICULTY[c.kind];
    const dc = def.calc ? def.calc(f, num(c.mod)) : num(c.mod);
    let res = '';
    if (c.total !== '' && Number.isFinite(+c.total)) {
      const deg = R.degree(+c.total, c.nat === '' ? 0 : +c.nat, dc);
      G.lastDeg = { k: deg.k, label: deg.label };
      res = `<div class="result"><b>${esc(deg.label)}</b>${esc((deg.fx || {})[c.as] || '')}<div class="hint" style="margin-top:4px">${+c.total} against ${dc}: ${deg.margin >= 0 ? 'beat it by ' + deg.margin : 'missed by ' + Math.abs(deg.margin)}</div></div>`;
    }
    const kinds = ['unopposed', 'opposed', 'stat', 'evade'];
    const pop = res && G.lastDeg && POP10[G.lastDeg.k];
    return `<section class="box" id="rules-check"><div class="bar">Difficulty (RfS pp.13–15)</div><div class="inner stack">
      <div class="seg wrap" role="group" aria-label="Check type">${kinds.map((k) => `<button data-g="ck-kind" data-k="${k}" aria-pressed="${c.kind === k}">${esc(D.DIFFICULTY[k].label)}</button>`).join('')}</div>
      <p class="small" style="margin:0">${esc(def.help)} <b>${esc(def.formula)}</b></p>
      ${def.needsMod ? `<label class="field"><span class="lbl">${c.kind === 'evade' ? 'Their Dex Mod' : 'Their Mod'}</span><input class="input num" type="number" data-gi="ck-mod" value="${num(c.mod)}"></label>` : ''}
      <div class="big-num">${dc}<small>Difficulty on Floor ${f}</small></div>
      <div class="inline"><label class="field"><span class="lbl">Player’s total</span><input class="input num" type="number" data-gi="ck-total" value="${esc(c.total)}"></label>
        <label class="field" style="margin-top:0"><span class="lbl">Number on the d20</span><input class="input num" type="number" min="1" max="20" data-gi="ck-nat" value="${esc(c.nat)}"></label></div>
      <div class="seg" role="group" aria-label="What kind of roll">${[['other', 'Skill or Stat'], ['attack', 'Attack'], ['evade', 'Evade']].map(([k, t]) => `<button data-g="ck-as" data-k="${k}" aria-pressed="${c.as === k}">${t}</button>`).join('')}</div>
      <div id="ck-res">${res}</div>
      ${pop ? `<details class="how" ${G.popOpen ? 'open' : ''} data-k="pop"><summary>Was it a show check? Popularity (Table 10)</summary><div class="stack" style="margin-top:8px">
        <div class="result"><b>${esc(pop[1].split(':')[0])}</b>${esc(pop[1].split(':').slice(1).join(':').trim())}</div>
        ${offline || !pop[0] ? '' : `${whoBar('Send to')}<div class="btn-row"><button class="btn primary" data-g="pop-send" data-n="${pop[0]}" ${selIds().length ? '' : 'disabled'}>Send ${pop[0] > 0 ? '+' : ''}${pop[0]} Popularity</button></div>`}
        <p class="hint" style="margin:0">Popularity is the sheet’s count of views, followers, and favorites. Table 10 sets the change from a show check (GM Toolkit p.70).</p></div></details>` : ''}</div></section>`;
  }

  // What was sent and whether it arrived is in the Log (each send shows Received or Waiting)
  const vSent = () => `<div class="ai-note"><b>Database upgrade needed</b><div>Run <code>supabase/schema.sql</code> again in the Supabase SQL Editor. It adds what the GM console needs and leaves your data alone.</div></div>`;
  const vPrepOpen = () => `<div class="ai-note"><b>Players can read your prep</b><div>Your database is from before this version, so a player who knows how could read your Quest log, map notes and loot. Run <code>supabase/schema.sql</code> again in the Supabase SQL Editor to close that. It leaves your data alone.</div></div>`;

  function vMain() {
    G.tab = tabOf(G.tab); if (!TABS.some(([k]) => k === G.tab)) G.tab = 'party';
    return `${top()}${tabsNav(TABS, G.tab)}
      <main class="page">${G.schemaOld && G.tab === 'party' ? vSent() : !G.schemaOld && G.prepOpen && G.tab === 'party' ? vPrepOpen() : ''}${body(G.tab, false)}</main>`;
  }
  function render() {
    const app = $('#app'); if (!app) return;
    const y = root.scrollY;
    app.innerHTML = !G.cloud ? vSetup() : !G.campaign ? vSignIn() : vMain();
    LS.set('gm.tab', G.tab);
    const on = document.querySelector('.gm-tabs [aria-selected="true"]'); const nav = on && on.parentElement;
    if (on && nav && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2);
    const bg = $('#floor-bg'); if (bg) bg.dataset.floor = String(Math.min(8, floor()));
    root.scrollTo(0, y);
  }
  // Live updates shouldn't wipe a form the GM is typing in.
  function softRender() {
    const a = document.activeElement;
    if (M.isOpen() || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && $('#app').contains(a))) { G.stale = true; return; }
    render();
  }

  // ---------- a crawler's Levels: where they came from (the player app keeps the log) ----------
  function levelsSec(ch) {
    const ic = (k) => (HUD.icon && HUD.icon[k]) || '';
    const tot = R.levelTotals(ch); const hist = R.levelHistory(ch).slice(0, 15);
    const g = R.grindProgress(ch); const pc = R.playClock(ch);
    const when = (t) => { try { return new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } };
    return `<div class="d-sec gm-lv"><h3>Levels</h3>
      <p class="small" style="margin:0 0 8px">Grinding ${g.have} of ${g.need} h toward Level ${num(ch.level, 1) + 1} • Play clock ${pc.started ? `${R.clockHM(pc.ms)} ${pc.due ? '(2 hours up)' : pc.running ? 'running' : 'paused'}` : 'not started'}</p>
      ${Object.keys(tot).length ? `<div class="lv-tots">${R.LEVEL_KINDS.filter((k) => tot[k.k]).map((k) => `<span class="lv-tot">${ic(k.ic)}${esc(k.short)} <b>${tot[k.k] > 0 ? '+' : ''}${tot[k.k]}</b></span>`).join('')}</div>` : ''}
      ${hist.length ? `<div class="lv-hist">${hist.map((x) => `<div class="lv-hrow ${esc(x.kind)}${x.undone ? ' undone' : ''}${num(x.n) < 0 ? ' down' : ''}"><span class="lh-ic">${ic(R.levelKindDef(x.kind).ic)}</span>
        <div class="lh-txt"><div class="lh-t"><b class="lh-n">${num(x.n) > 0 ? '+' : ''}${num(x.n)}</b> ${esc(x.why)}${x.note ? `: ${esc(x.note)}` : ''}</div><div class="lh-m">Level ${num(x.from)} → ${num(x.to)} • Floor ${num(x.floor, 1)} • ${esc(when(x.at))}${x.undone ? ' • taken back' : ''}</div></div><span></span></div>`).join('')}</div>`
        : '<p class="muted small" style="margin:0">No Level history yet. It starts with this version of the player app.</p>'}</div>`;
  }

  // ---------- sheet detail ----------
  function detail(id) {
    const ch = G.chars[id]; if (!ch) return;
    const sk = (ch.skills || []).slice().sort((a, b) => num(b.rank) - num(a.rank) || String(a.n).localeCompare(b.n));
    const gear = R.gearItems(ch);
    M.open({ title: ch.name || 'Crawler', wide: true, body: `
      <p class="sub-line tag-row" style="margin:0">${HUD.lvlTag(num(ch.level, 1))}${HUD.floorTag(num(ch.floor, 1))}${ch.race ? ' ' + esc(ch.race) : ''}${ch.cls ? ' • ' + esc(ch.cls) : ''} • Move ${R.move(ch)} ft</p>
      ${levelsSec(ch)}
      <div class="d-sec"><h3>Stats</h3><div class="gc-stats d-stats">${D.STATS.map((s) => `<div title="${esc(s.name)}">${esc(HUD.cap(s.k))}<br><b>${R.enhanced(ch, s.k)} (${HUD.sign(R.mod(ch, s.k))})</b></div>`).join('')}</div></div>
      <div class="d-sec"><h3>Skills (Rank, then what they add to the d20)</h3><div class="kv">${sk.map((s) => `<span>${esc(s.n)}${s.mark ? ' ✓' : ''}</span><span>Rank ${R.skillRank(ch, s.n)}${s.stat ? ' • ' + HUD.sign(R.skillBonus(ch, s)) : ''}</span>`).join('') || '<span class="muted">None</span><span></span>'}</div></div>
      <div class="d-sec"><h3>Attacks</h3><div class="kv">${(ch.attacks || []).map((a) => `<span>${esc(a.n)}</span><span>${HUD.sign(R.attackToHit(ch, a))} to hit${a.dice ? ' • ' + esc(a.dice) : ''}${a.type ? ' ' + esc(a.type) : ''}</span>`).join('') || '<span class="muted">None</span><span></span>'}</div></div>
      <div class="d-sec"><h3>Wearing and holding</h3><p class="small" style="margin:0">${gear.map((g) => esc(g.n)).join(' • ') || '<span class="muted">Nothing</span>'}</p></div>
      <div class="d-sec"><h3>Hotlist</h3><p class="small" style="margin:0">${(ch.hotlist || []).filter((x) => x && x.n).map((x) => esc(x.n) + (num(x.qty, 1) > 1 ? ' ×' + x.qty : '')).join(' • ') || '<span class="muted">Empty</span>'}</p></div>
      <div class="d-sec"><h3>Inventory</h3><p class="small" style="margin:0">${(ch.inv || []).map((x) => esc(x.n) + (num(x.qty, 1) > 1 ? ' ×' + x.qty : '')).join(' • ') || '<span class="muted">Empty</span>'}</p></div>
      <div class="d-sec"><h3>Recent log</h3>${(ch.log || []).slice(0, 12).map((l) => `<div class="small">${esc(l.msg)} <span class="muted">${esc(HUD.timeAgo(l.t))}</span></div>`).join('') || '<p class="muted small">Nothing yet</p>'}</div>`,
      foot: `<button class="btn" data-act="modal-close">Close</button>` });
  }

  // ---------- send forms ----------
  const opt = (v, t, sel) => `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(t == null ? v : t)}</option>`;
  const boxFields = (optional) => `<label class="field"><span class="lbl">Loot box tier</span><select class="input" id="s-tier">${optional ? opt('', 'No box') : ''}${E.TIERS.map((t) => opt(t.k)).join('')}</select></label>
    <label class="field"><span class="lbl">Box type</span><select class="input" id="s-type">${E.BOX_TYPES.map((t) => opt(t.k)).join('')}</select></label>
    <label class="field"><span class="lbl">Name, if the type is Other</span><input class="input" id="s-custom" maxlength="40"></label>`;
  const FORMS = {
    level: () => [`<label class="field"><span class="lbl">Why</span><select class="input" id="s-src">${D.LEVEL_SOURCES.map((s) => opt(s.k, `${s.label} (+${s.levels})`)).join('')}${opt('other', 'Something else')}</select></label>
      <label class="field"><span class="lbl">${HUD.icon.trophy} Crawler Levels to give</span><input class="input num" id="s-n" type="number" min="1" value="1"></label>
      <p class="hint">Crawler Levels, not Floors (use the Clock tab to move the party to another Floor). Level awards are on C&amp;C p.43. Use the Clock tab to end a 2-hour block, which also handles Skill Advancement.</p>`, 'Give crawler Levels'],
    achievement: () => [`<label class="field"><span class="lbl">Achievement name</span><input class="input" id="s-name" maxlength="80" autofocus></label>
      <label class="field"><span class="lbl">What the System AI says</span><textarea class="input" id="s-text" rows="3" maxlength="500"></textarea></label>${boxFields(true)}`, 'Announce'],
    gold: () => [`<label class="field"><span class="lbl">Gold (use a minus to take it away)</span><input class="input num" id="s-n" type="number" style="width:160px" autofocus></label>`, 'Send gold'],
    favor: () => [`<label class="field"><span class="lbl">AI Favor</span><input class="input num" id="s-n" type="number" min="1" value="1"></label>`, 'Give AI Favor'],
    item: () => [`<label class="field"><span class="lbl">Item</span><input class="input" id="s-name" maxlength="80" list="s-items" autofocus><datalist id="s-items">${(E.LIST || []).map((i) => `<option value="${esc(i.n)}">`).join('')}</datalist></label>
      <label class="field"><span class="lbl">How many</span><input class="input num" id="s-n" type="number" min="1" value="1"></label>
      <label class="field"><span class="lbl">Notes (what it does)</span><textarea class="input" id="s-text" rows="2" maxlength="400"></textarea></label>`, 'Send item'],
    damage: () => [`<label class="field"><span class="lbl">Damage rolled</span><input class="input num" id="s-n" type="number" min="0" autofocus></label>
      <label class="field"><span class="lbl">Type</span><select class="input" id="s-type">${opt('', 'No type')}${D.DAMAGE_TYPES.map((t) => opt(t)).join('')}</select></label>
      <label class="field"><span class="lbl">From (optional)</span><input class="input" id="s-name" maxlength="60" placeholder="Goblin shiv"></label>
      <label class="check"><input type="checkbox" id="s-area"> Area attack</label>
      <label class="check"><input type="checkbox" id="s-evaded"> They Evaded it (halves Area damage, RfS p.35)</label>
      <label class="check"><input type="checkbox" id="s-ap"> Ignores DR (Armor-Piercing)</label>
      <p class="hint">Each player’s app takes off their DR, applies gear resistances and immunities, and removes Health Bar slots.</p>`, 'Deal damage'],
    heal: () => [`<label class="field"><span class="lbl">Health Bar slots healed</span><input class="input num" id="s-n" type="number" min="1" max="10" value="1"></label>`, 'Heal'],
    debuff: () => [`<label class="field"><span class="lbl">Debuff (RfS Table 8)</span><select class="input" id="s-type">${D.DEBUFFS.map((d) => opt(d.n)).join('')}</select></label>
      <p class="small" id="s-dbf"></p>
      <label class="field"><span class="lbl">Note (optional)</span><input class="input" id="s-name" maxlength="80"></label>
      <label class="check"><input type="checkbox" id="s-remove"> Remove this Debuff instead</label>`, 'Apply'],
    note: () => [`<label class="field"><span class="lbl">Message</span><textarea class="input" id="s-text" rows="4" maxlength="600" autofocus></textarea></label>`, 'Send message'],
  };
  const val = (id) => ($('#' + id) || {}).value;
  const on = (id) => !!($('#' + id) || {}).checked;
  const box = () => ({ tier: val('s-tier'), type: val('s-type'), custom: (val('s-custom') || '').trim() });
  const BUILD = {
    level: () => { const s = D.LEVEL_SOURCES.find((x) => x.k === val('s-src')); const n = Math.floor(num(val('s-n'))); return n >= 1 ? ['level', { n, why: s ? s.label : '' }] : null; },
    achievement: () => { const name = (val('s-name') || '').trim(); if (!name) return null; const b = box(); return ['achievement', Object.assign({ name, text: (val('s-text') || '').trim() }, b.tier ? b : {})]; },
    gold: () => { const n = Math.floor(num(val('s-n'))); return n ? ['gold', { n }] : null; },
    favor: () => { const n = Math.floor(num(val('s-n'))); return n >= 1 ? ['favor', { n }] : null; },
    item: () => { const n = (val('s-name') || '').trim(); return n ? ['item', { n, qty: Math.max(1, Math.floor(num(val('s-n'), 1))), notes: (val('s-text') || '').trim() }] : null; },
    damage: () => { const a = val('s-n'); return a !== '' && num(a) >= 0 ? ['damage', { amount: Math.floor(num(a)), type: val('s-type'), from: (val('s-name') || '').trim(), area: on('s-area'), evaded: on('s-evaded'), ap: on('s-ap') }] : null; },
    heal: () => { const n = Math.floor(num(val('s-n'))); return n >= 1 ? ['heal', { slots: n }] : null; },
    debuff: () => [on('s-remove') ? 'undebuff' : 'debuff', { n: val('s-type'), note: (val('s-name') || '').trim() }],
    note: () => { const t = (val('s-text') || '').trim(); return t ? ['note', { text: t }] : null; },
  };
  function sendForm(k) {
    const [body, go] = FORMS[k](); const ids = selIds();
    G.form = k;
    const to = ids.length ? `To ${esc(ids.map((id) => G.chars[id].name || 'crawler').join(', '))}` : 'To nobody yet. Close this, tick crawlers, then send.';
    M.open({ title: (SEND.find((s) => s[0] === k) || [])[1] || 'Send', body: `<p class="sub-line" style="margin:0 0 12px">${to}</p><div class="stack">${body}</div>`,
      foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-g="send-go">${go}</button>`,
      onClose: () => { G.form = null; if (G.stale) { G.stale = false; render(); } } });
    syncForm();
  }
  function syncForm() {
    if (G.form === 'level') { const s = D.LEVEL_SOURCES.find((x) => x.k === val('s-src')); if (s && $('#s-n')) $('#s-n').value = s.levels; }
    if (G.form === 'debuff') { const d = R.debuffDef(val('s-type')); if (d && $('#s-dbf')) $('#s-dbf').textContent = `${d.e}${d.dur ? ' Lasts: ' + d.dur : ''}`; }
  }

  // ---------- actions ----------
  const fail = (e) => HUD.toast(esc(e.message || String(e)), { title: 'That didn’t work', kind: 'bad', ms: 8000 });
  async function setClock(h) {
    h = Math.max(0, Math.floor(h)); const s = Object.assign({}, settings(), { clock: h });
    if (s.clockStart == null || h > s.clockStart) s.clockStart = Math.ceil(h / 30) * 30;
    await saveCampaign({ settings: s });
    if (allIds().length) await send(allIds(), 'clock', { hours: h, start: s.clockStart }, `Floor clock ${clockText(h)}`); else render();
  }
  const ACT = {
    tab: (el) => { G.tab = tabOf(el.dataset.k); render(); root.scrollTo(0, 0); },
    // A crawler chip: the same pick as the Party tab's tick
    who: (el) => { const id = el.dataset.id; if (G.sel.has(id)) G.sel.delete(id); else G.sel.add(id); render(); },
    'sel-all': () => { allIds().forEach((id) => G.sel.add(id)); render(); },
    'sel-none': () => { G.sel.clear(); render(); },
    detail: (el) => detail(el.dataset.id),
    send: (el) => sendForm(el.dataset.k),
    'to-loot': () => { G.tab = 'loot'; render(); root.scrollTo(0, 0); },
    'item-new': () => { if (root.GMLoot) root.GMLoot.itemSend(); },
    'send-go': async () => {
      const built = BUILD[G.form] && BUILD[G.form]();
      if (!built) { HUD.toast('Fill in the form first.', { title: 'Missing something' }); return; }
      const ok = await send(selIds(), built[0], built[1], describe({ kind: built[0], payload: built[1] }));
      if (ok) M.close();
    },
    'ev-del': async (el) => { const { error } = await G.sb.from('gm_events').delete().eq('id', el.dataset.id).is('applied_at', null); if (error) return fail(error); G.events = G.events.filter((e) => e.id !== el.dataset.id); render(); },
    create: async () => {
      try {
        const { data, error } = await G.sb.rpc('create_campaign', { p_name: (val('nc-name') || '').trim() || 'The Crawl', p_code: (val('nc-code') || '').trim().toUpperCase(), p_gm_code: val('nc-gm') || '' });
        if (error) throw new Error(/create_campaign|schema cache/i.test(error.message) ? 'Your database needs the GM upgrade: run supabase/schema.sql again in the Supabase SQL Editor.' : error.message);
        G.campaign = Array.isArray(data) ? data[0] : data; LS.set('gm.campaign', G.campaign); await loadCampaign(); render();
      } catch (e) { fail(e); }
    },
    claim: async () => {
      try {
        const { data, error } = await G.sb.rpc('claim_gm', { p_code: (val('cl-code') || '').trim().toUpperCase(), p_gm_code: val('cl-gm') || '' });
        if (error) throw new Error(/claim_gm|schema cache/i.test(error.message) ? 'Your database needs the GM upgrade: run supabase/schema.sql again in the Supabase SQL Editor.' : error.message);
        G.campaign = Array.isArray(data) ? data[0] : data; LS.set('gm.campaign', G.campaign); await loadCampaign(); render();
      } catch (e) { fail(e); }
    },
    leave: () => { if (G.channel) { G.sb.removeChannel(G.channel); G.channel = null; } G.campaign = null; G.chars = {}; G.events = []; G.members = []; G.live = false; G.sel.clear(); LS.set('gm.campaign', null); render(); pullMine().then(render).catch(() => {}); },
    'camp-open': async (el) => {
      const c = (G.mine || []).find((x) => x.id === el.dataset.id); if (!c) return; el.disabled = true;
      try { G.campaign = Object.assign({}, c); await loadCampaign(); render(); root.scrollTo(0, 0); } catch (e) { G.campaign = null; fail(e); render(); }
    },
    'code-new': () => {
      M.open({ title: 'Change GM passcode', body: `<div class="stack"><p style="margin:0">For <b>${esc(G.campaign.name)}</b> (player code ${esc(G.campaign.join_code)}). You’ll use it to open this campaign on another device. Players never see it, and their code stays the same.</p>
        <label class="field" style="margin:0"><span class="lbl">New GM passcode (6 characters or more)</span><input class="input" id="gc-new" type="password" minlength="6" maxlength="80" autocomplete="new-password" autofocus></label>
        <label class="check"><input type="checkbox" data-g="code-show"> Show it</label></div>`,
        foot: '<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" data-g="code-save">Save passcode</button>' });
    },
    'code-show': (el) => { const i = $('#gc-new'); if (i) i.type = el.checked ? 'text' : 'password'; },
    'code-save': async (el) => {
      const v = val('gc-new') || ''; if (v.length < 6) { HUD.toast('Use at least 6 characters.', { title: 'Too short' }); return; }
      el.disabled = true; const { error } = await G.sb.rpc('set_gm_code', { p_campaign: G.campaign.id, p_new: v });
      if (error) { el.disabled = false; fail(/set_gm_code|schema cache/i.test(error.message) ? new Error('Your database needs the hud-v65 upgrade: run supabase/schema.sql again.') : error); return; }
      M.close(); HUD.toast('Write it down. You’ll need it, with the player code, on another device.', { title: 'New GM passcode saved', ms: 8000 });
    },
    'blk-start': () => { G.block = { start: Date.now() }; LS.set('gm.block', G.block); render(); },
    'blk-reset': () => { G.block = null; LS.set('gm.block', null); render(); },
    'blk-end': async () => { if (await send(allIds(), 'block', {}, 'End of 2-hour block')) { G.block = { start: Date.now() }; LS.set('gm.block', G.block); render(); } },
    fl: (el) => { G.flDraft = Math.max(1, num(G.flDraft || floor()) + num(el.dataset.d)); render(); },
    'fl-set': async () => {
      try {
        const n = num(G.flDraft || floor()); await saveCampaign({ current_floor: n }); G.flDraft = null;
        // The Map (and with it Fight, Quests and Rules) follows the party
        if (root.GMMap && root.GMMap.goFloor) root.GMMap.goFloor(n);
        if (allIds().length) await send(allIds(), 'floor', { n }, `Floor ${n}`); else { log('time', `The party moved to Floor ${n}`, { f: n, tag: 'floor', w: `Floor ${n}` }); render(); }
      } catch (e) { fail(e); }
    },
    'ck-set': async () => { try { await setClock(num(val('ck-d')) * 30 + num(val('ck-h'))); } catch (e) { fail(e); } },
    'ck-pre': async (el) => { try { await setClock(num(el.dataset.h)); } catch (e) { fail(e); } },
    'ck-sub': async (el) => { try { await setClock(num(settings().clock) - num(el.dataset.h)); } catch (e) { fail(e); } },
    'ck-kind': (el) => { G.check.kind = el.dataset.k; render(); },
    'enc-str': (el) => { G.enc.strength = el.dataset.k; LS.set('gm.enc', G.enc); render(); },
    'mob-add': () => {
      const name = (val('m-name') || '').trim(); if (!name) { HUD.toast('Give the Mob a name.', { title: 'Missing' }); return; }
      log('fight', `${name} joined the fight (by hand)`, { w: name });
      G.mobs.push({ id: R.uid(), name, toHit: Math.max(1, Math.floor(num(val('m-hit'), 10))), dice: (val('m-dice') || '').trim(), type: val('m-type') || '', range: (val('m-range') || '').trim(), st: { dr: Math.max(0, Math.floor(num(val('m-dr')))), evade: (val('m-evade') || '').trim(), level: (val('m-level') || '').trim(), note: (val('m-note') || '').trim() } });
      const hn = Math.min(40, Math.floor(num(val('m-hbn')))); const hv = Math.floor(num(val('m-hbv')));
      if (hn > 0 && hv > 0) addFoes([{ name, hb: Array(hn).fill(hv), dr: Math.max(0, Math.floor(num(val('m-dr')))) }]);
      LS.set('gm.mobs', G.mobs); render();
    },
    'mob-clear': () => {
      if ((G.mobs.length || G.foes.length) && !confirm('Clear every Mob and Health Bar from this fight?')) return;
      const k = G.foes.filter((f) => !foeLeft(f)).length; const t = G.foes.length;
      G.mobs = []; G.foes = []; LS.set('gm.mobs', G.mobs); saveFoes();
      if (t) log('fight', `Fight cleared: ${k} of ${plural(t, 'Mob')} killed`);
      render();
    },
    'foe-hit': (el) => {
      const f = G.foes.find((x) => x.id === el.dataset.id); const inp = $('#fh-' + el.dataset.id); if (!f || !inp) return;
      const raw = Math.floor(num(inp.value, -1)); if (raw < 0 || inp.value === '') { HUD.toast('Type the damage rolled first.', { title: 'No damage' }); inp.focus(); return; }
      const dealt = Math.max(0, raw - (G.foeAP ? 0 : num(f.dr)));
      f.hits = (f.hits || []).concat(dealt); f.dmg = Math.min(hbTotal(f.hb), num(f.dmg) + dealt); saveFoes();
      const left = foeLeft(f);
      log('fight', left ? `${f.name} takes ${dealt} (${foePct(f)}% left)` : `${f.name} killed (took ${dealt})`, { tag: left ? 'hit' : 'kill', w: f.name });
      HUD.toast(`${esc(f.name)} takes ${dealt}${!G.foeAP && num(f.dr) ? ` (${raw} − DR ${num(f.dr)})` : ''}. ${left ? `${foePct(f)}% Health left.` : 'It’s dead.'}`, { title: left ? 'Hit' : 'Mob killed' });
      render(); const n = $('#fh-' + f.id); if (n) n.focus();
    },
    'foe-undo': (el) => { const f = G.foes.find((x) => x.id === el.dataset.id); if (!f || !(f.hits || []).length) return; const h = f.hits.pop(); f.dmg = Math.max(0, num(f.dmg) - num(h)); saveFoes(); log('fight', `Undid ${num(h)} damage to ${f.name}`, { w: f.name }); render(); },
    'foe-del': (el) => { G.foes = G.foes.filter((x) => x.id !== el.dataset.id); saveFoes(); render(); },
    // A Mob from the Floor in view (the books', or the Floor theme's), with its Health Bar and attacks
    'lib-mob': (el) => {
      const all = (window.MOBS_CORE || []).concat((root.ENC_DATA || {}).mobs || []);
      const m = all.find((x) => x.id === el.dataset.id); if (!m) return;
      const F = num(m.floor, viewFloor()); const n = G.foes.filter((x) => x.ref === m.id).length + 1;
      if (Array.isArray(m.hb) && m.hb.length) addFoes([{ ref: m.id, name: `${m.name} ${n}`, hb: m.hb, dr: num(m.dr), page: m.page, book: m.book || 'Core' }]);
      (m.attacks || []).forEach((a) => { const toHit = plusF(a.toHit, F); if (toHit == null || G.mobs.some((x) => x.lib && x.lib.id === m.id && x.name === `${m.name}: ${a.name}`)) return; G.mobs.push({ id: R.uid(), name: `${m.name}: ${a.name}`, toHit, dice: /^no damage$/i.test(a.dice || '') ? '' : a.dice || '', type: a.type || '', range: a.range || '', lib: { floor: F, page: m.page, id: m.id } }); });
      LS.set('gm.mobs', G.mobs); log('fight', `${m.name} ${n} joined the fight`, { f: F, w: m.name });
      HUD.toast(`${esc(m.name)} ${n} joined the fight${Array.isArray(m.hb) && m.hb.length ? ' with its Health Bar' : ''}.`, { title: 'Mob added' }); render();
    },
    // Saved encounters (saved from a map card): straight into the fight, or back onto the map
    'sv-fight': (el) => {
      const E = root.GMEnc; const e = E && E.state.lib.find((x) => x.id === el.dataset.id); if (!e) return;
      const n = E.addFight(e); if (!n) return; const w = e.who[0];
      log('fight', `${w ? w.name + (w.count > 1 ? ' ×' + w.count : '') : 'A saved encounter'} joined the fight`, { f: e.floor });
      render(); const sct = $('#enc-fight-list'); if (sct) sct.scrollIntoView({ block: 'start' });
    },
    'sv-map': (el) => { const E = root.GMEnc; const e = E && E.state.lib.find((x) => x.id === el.dataset.id); if (e && root.GMMap) root.GMMap.pinEnc(e, e.floor, null, e.zone); },
    'mob-del': (el) => { const g = mobGroups().find((x) => x.rows.some((m) => m.id === el.dataset.id)); G.mobs = G.mobs.filter((m) => !(g ? g.rows.includes(m) : m.id === el.dataset.id)); LS.set('gm.mobs', G.mobs); render(); },
    'mob-attack': (el) => { const m = G.mobs.find((x) => x.id === el.dataset.id); if (m) atkOpen(m); },
    'atk-who': (el) => { atkRead(); const t = G.atk.to; const id = el.dataset.id; if (id in t) delete t[id]; else t[id] = G.atk.area ? G.atk.one : atkRoll(); atkShow(); },
    'atk-reroll': (el) => { atkRead(); const id = el.dataset.id; if (G.atk.area) { G.atk.one = atkRoll(); Object.keys(G.atk.to).forEach((k) => { G.atk.to[k] = G.atk.one; }); } else G.atk.to[id] = atkRoll(); atkShow(); },
    'atk-use': (el) => { atkRead(); const m = G.mobs.find((x) => x.id === el.dataset.id); if (m && m !== G.atk.m) atkUse(m); atkShow(); },
    'atk-by': (el) => { atkRead(); G.atk.by = el.dataset.id; atkShow(); },
    'atk-area': () => { atkRead(); const a = G.atk; a.area = !a.area; a.one = atkRoll(); Object.keys(a.to).forEach((k) => { a.to[k] = a.area ? a.one : atkRoll(); }); atkShow(); },
    'atk-ap': () => { atkRead(); G.atk.ap = !G.atk.ap; atkShow(); },
    'atk-go': async (el) => {
      atkRead(); const a = G.atk; const ids = Object.keys(a.to).filter((id) => G.chars[id]);
      if (!ids.length) { HUD.toast('Tap who gets attacked first.', { title: 'No target' }); return; }
      if (!(num(a.toHit) > 0)) { HUD.toast('Type the Evade Difficulty first.', { title: 'No Difficulty' }); return; }
      el.disabled = true; const m = a.m; const g = atkGroup(); const from = atkFrom(g); const an = atkName(m); const hit = Math.floor(num(a.toHit));
      const pn = g ? g.name : mobBase(m); let pic = null;
      if (Pic() && Pic().get(pn)) { try { if (await Pic().push(Pic().key(pn))) pic = { pic: Pic().key(pn), picV: Pic().stamp(pn) }; } catch (e) { console.warn(e); } } // the attack goes out with or without its picture
      const ok = await send(ids, 'mobatk', (id) => { const p = Object.assign({ from, toHit: hit, type: m.type, range: m.range }, pic); if (an) p.atk = an; const d = a.to[id]; if (d !== '' && d != null) p.dmg = Math.max(0, Math.floor(num(d))); if (a.area) p.area = true; if (a.ap) p.ap = true; if (a.deb) p.debuff = a.deb; return p; }, `${from} attacks${an ? ` with ${an}` : ''} (Difficulty ${hit}${ids.some((id) => a.to[id] !== '') ? `, damage ${[...new Set(ids.map((id) => a.to[id]))].join(' / ')}` : ''}${a.deb ? `, ${a.deb} on a hit` : ''})`);
      if (ok) M.close(); else el.disabled = false;
    },
    'cb-start': async () => { await send(selIds(), 'combat', { on: true }, 'Combat started'); },
    'cb-end': async () => { await send(selIds(), 'combat', { on: false }, 'Combat ended'); },
    'roll-t': (el) => {
      const t = TABLES[el.dataset.k]; const n = 1 + Math.floor(Math.random() * t.d);
      G.roll = { k: el.dataset.k, title: t.title, n, text: t.entry(n) }; log('roll', `${t.title}: ${n}. ${G.roll.text}`, { f: viewFloor() }); render();
    },
    'gd-tier': (el) => { G.guide.tier = el.dataset.k; render(); },
    'core-roll': (el) => {
      const t = (root.CORE_TABLES || []).find((x) => x.id === el.dataset.k); if (!t) return;
      const n = 1 + Math.floor(Math.random() * t.d);
      G.roll = { k: 'core:' + t.id, title: `${t.title} (${t.ref})`, n, text: coreEntry(t, n) }; log('roll', `${G.roll.title}: ${n}. ${G.roll.text}`, { f: viewFloor() }); render();
    },
    'roll-send': async () => { const r = G.roll; if (r) await send(selIds(), 'note', { title: r.title, text: `${r.n}: ${r.text}` }, r.title); },
    'pop-send': async (el) => { const n = Math.floor(num(el.dataset.n)); if (n) await send(selIds(), 'popularity', { n }, `${n > 0 ? '+' : ''}${n} Popularity`); },
    'ck-as': (el) => { G.check.as = el.dataset.k; render(); },
  };
  const INPUT = {
    'gd-level': (v) => { G.guide.level = v; }, 'gd-int': (v) => { G.guide.int = v; }, 'gd-dex': (v) => { G.guide.dex = v; },
    'ck-mod': (v) => { G.check.mod = v; }, 'ck-total': (v) => { G.check.total = v; }, 'ck-nat': (v) => { G.check.nat = v; },
  };
  document.addEventListener('click', (e) => {
    const close = e.target.closest('[data-act="modal-close"]'); if (close) { M.close(); return; }
    const el = e.target.closest('[data-g]'); if (!el || el.disabled) return;
    const k = el.dataset.g;
    // A button inside one of the map's encounter cards works on that card's encounter
    const host = el.closest('[data-enc]'); if (host && root.GMMap && root.GMMap.focusEnc) root.GMMap.focusEnc(host.dataset.enc);
    const fn = ACT[k] || (root.GMLog && root.GMLog.act[k]) || (root.GMPic && root.GMPic.act[k]) || (root.GMLoot && root.GMLoot.act[k]) || (root.GMEnc && root.GMEnc.act[k]) || (root.GMQuest && root.GMQuest.act[k]) || (root.GMMap && root.GMMap.act[k]); if (fn) fn(el);
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.gc === 'pick') { if (t.checked) G.sel.add(t.dataset.id); else G.sel.delete(t.dataset.id); render(); return; }
    if (t.dataset.gc === 'foe-ap') { G.foeAP = t.checked; return; }
    if (t.dataset.gc && root.GMQuest && root.GMQuest.change[t.dataset.gc]) { root.GMQuest.change[t.dataset.gc](t); return; }
    if (t.id === 's-src' || t.id === 's-type') syncForm();
    if (t.id === 'atk-deb') { atkRead(); atkShow(); return; }
    if (t.dataset.gi && INPUT[t.dataset.gi]) { INPUT[t.dataset.gi](t.value); render(); }
    else if (t.dataset.gi && root.GMLoot && root.GMLoot.input[t.dataset.gi]) root.GMLoot.input[t.dataset.gi](t.value, t);
    else if (t.dataset.gi && root.GMEnc && root.GMEnc.input[t.dataset.gi]) root.GMEnc.input[t.dataset.gi](t.value, t);
    else if (t.dataset.gi && root.GMQuest && root.GMQuest.input[t.dataset.gi]) root.GMQuest.input[t.dataset.gi](t.value, t);
    else if (t.dataset.gi && root.GMMap && root.GMMap.input[t.dataset.gi]) root.GMMap.input[t.dataset.gi](t.value, t);
  });
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t || t.dataset.gi !== 'lib-q') return;
    G.lib.q = t.value; const q = t.value.trim().toLowerCase(); let shown = 0; let hits = 0;
    document.querySelectorAll('#add-mob .am-row').forEach((r) => { const ok = !q || r.dataset.s.includes(q); if (ok) hits++; r.hidden = !ok || shown >= 8; if (ok && shown < 8) shown++; });
    const c = $('#am-count'); if (c) c.textContent = hits > shown ? `${shown} of ${hits} shown; type to narrow. ` : hits ? '' : 'No Mob by that name on this Floor. ';
  });
  document.addEventListener('keydown', (e) => { const t = e.target; if (e.key === 'Enter' && t.id && t.id.startsWith('fh-')) { const b = document.querySelector(`[data-g="foe-hit"][data-id="${t.id.slice(3)}"]`); if (b) b.click(); } });
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') M.close(); });
  $('#modal').addEventListener('cancel', (e) => { e.preventDefault(); M.close(); });
  document.addEventListener('focusout', () => setTimeout(() => { if (G.stale && !M.isOpen()) { G.stale = false; softRender(); } }, 50));
  setInterval(() => {
    const el = $('#blk-t'); if (!el || !G.block) return;
    const t = Math.floor((Date.now() - G.block.start) / 1000);
    el.firstChild.textContent = `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    el.style.color = t >= 7200 ? 'var(--red-hi)' : '';
  }, 1000);

  // What the Loot tab (gm/loot-gm.js) uses from here
  // New session (gm/log.js): clear the clutter. The map clears its own; Quests and loot keep everything.
  function clearClutter() {
    G.foes = []; G.mobs = []; saveFoes(); LS.set('gm.mobs', G.mobs);
    G.block = null; LS.set('gm.block', null); G.roll = null; G.lastDeg = null; G.flDraft = null;
    G.check = Object.assign({}, G.check, { total: '', nat: '' }); G.lib.q = '';
    if (root.GMEnc) { root.GMEnc.state.cur = null; LS.set('gm.encCur', null); }
    if (root.GMQuest && root.GMQuest.clearCur) root.GMQuest.clearCur();
    if (root.GMMap && root.GMMap.newSession) root.GMMap.newSession();
  }
  G.api = { render, send, party, selIds, allIds, floor, viewFloor, settings, saveCampaign, fail, addFoes, foesHTML, foeLeft, setClock, whoBar, clearClutter, log };
  G.TABLE3 = TABLE3;
  G.TABLES = TABLES;
  render();
  init();
})(window);
