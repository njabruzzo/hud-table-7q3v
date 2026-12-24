/* Crawler HUD — GM console: the Achievement form (hud-v68).
 * An achievement can pay AI Favor, gold, healing, an item, a special reward in your own words, a loot box, or nothing.
 * The books give achievements loot boxes or only an insult (Atlas p.20); every other reward here is House, as are the
 * names, triggers and lines. Payload: { name, why, text, favor?, gold?, slots?, item?, perk?, tier?, type?, custom? }.
 */
(function (root) {
  'use strict';
  const HUD = root.HUD; const E = root.Equipment; const K = root.LootKit;
  const { esc } = HUD; const G = () => root.GM || {};
  const $ = (id) => document.getElementById(id);
  const int = (v) => { const n = Math.floor(+v); return Number.isFinite(n) && n > 0 ? Math.min(n, 99999) : 0; };
  // [name, what they did, what the System AI says, reward, box to use instead]
  const FOREST = [
    ['Structural Snacking', 'Ate part of the Gingerbread House', 'That was a load-bearing gumdrop.', { slots: 1 }, 'Bronze Adventurer'],
    ['Bearly Legal', 'Killed a Teddy Bear', 'Somewhere, a child is crying. You did that.', { favor: 1 }, 'Bronze Adventurer'],
    ['Fare Dodger', 'Jumped onto the moving toy train', 'No ticket. No plan. No problem.', { favor: 1 }, 'Bronze Adventurer'],
    ['Clocked Out', 'Ended the elves’ shift with the whistle', 'First paid break in four hundred years. It wasn’t paid.', { favor: 1 }, ''],
    ['Stone Cold', 'Attacked the Snowman before talking to him', 'He wanted his hat. That was the whole thing.', {}, 'Bronze Asshole'],
    ['What Does the Fox Know', 'Got the Fox’s secret without killing the Crow', 'You out-talked a fox. Put it on your résumé.', { favor: 1 }, 'Bronze Adventurer'],
    ['Oven Mitts', 'Defeated the Witch near her own oven', 'Preheated by the victim. That’s service.', { favor: 2 }, 'Silver Adventurer'],
    ['It’s the Thought That Counts', 'Handed Krampus a wrapped gift', 'He’s touched. He’ll still kill you.', { favor: 1 }, 'Bronze Survivor’s'],
    ['Shake Well', 'Broke a snow globe and freed a child', 'Please recycle the glass.', { favor: 1 }, 'Bronze Adventurer'],
    ['Off the Naughty List', 'Helped kill Krampus', 'Christmas is saved. You are not.', { favor: 2, perk: 'Title: Off the Naughty List' }, ''],
  ];
  const ANY = [
    ['First Blood, Second Thoughts', 'Killed your first Mob', 'You killed something. It had a family. Probably. We didn’t check.', { favor: 1 }, 'Bronze Adventurer'],
    ['One Slot Left', 'Ended a fight on 1 Health slot', 'Medically speaking, you’re mostly a rumor.', { slots: 2 }, 'Bronze Survivor’s'],
    ['Not Even Close', 'Won a fight without losing a Health slot', 'No damage at all. The audience is bored, and so am I.', { favor: 1 }, 'Bronze Adventurer'],
    ['Nailed It', 'Rolled your first Natural 20', 'That was skill. No, it wasn’t.', { favor: 1 }, 'Bronze Lucky Bastard'],
    ['Gravity Wins', 'Rolled your first Natural 1', 'I’ve watched it nine times. It gets better.', {}, ''],
    ['If It Isn’t Nailed Down', 'Looted every body and every room', 'You took the curtains. Who takes the curtains?', { gold: 10 }, 'Bronze Looter'],
    ['Human Shield', 'Took a hit meant for someone else', 'Brave, selfless and bleeding. Two of those are temporary.', { slots: 1, favor: 1 }, 'Bronze Survivor’s'],
    ['Use Your Words', 'Ended a fight by talking', 'You talked it to death. We all felt that way.', { favor: 2 }, 'Silver Adventurer'],
    ['Fire in the Hole', 'Got your first kill with explosives', 'Subtle.', { item: 'x-dynamite' }, 'Bronze Goblin'],
    ['It Holds Together', 'Built something that works', 'It’s ugly, it’s dangerous, and it works. Like you.', { item: 'p-junk' }, 'Bronze Crafter’s'],
    ['Good Boy', 'Your pet landed the killing blow', 'The animal is carrying this team.', { favor: 1 }, 'Bronze Pet'],
    ['Crawler Down', 'Killed another crawler for the first time', 'Well. That got dark. Ratings are up.', { box: true }, 'Silver Savage'],
  ];
  const ALL = FOREST.concat(ANY);
  const has = (name) => { const ids = [...(G().sel || [])].filter((id) => (G().chars || {})[id]); return ids.length > 0 && ids.every((id) => String(((G().chars[id].story) || {}).achievements || '').split('\n').some((l) => l.startsWith(`★ ${name}`))); };
  const opts = (list, from) => list.map((a, i) => `<option value="${from + i}">${has(a[0]) ? '✓ ' : ''}${esc(a[0])}</option>`).join('');
  const items = () => (E.LIST || []).filter((i) => i.id);
  const find = (n) => (n ? items().find((i) => i.n.toLowerCase() === n.toLowerCase()) : null);
  const numField = (id, label) => `<label class="field"><span class="lbl">${label}</span><input class="input num" id="${id}" type="number" min="0" placeholder="0"></label>`;

  const GMAch = {
    ALL,
    form(boxFields) {
      return [`<label class="field"><span class="lbl">Ready-made</span><select class="input" id="s-ach"><option value="">Write your own</option>
          <optgroup label="Krampus Forest">${opts(FOREST, 0)}</optgroup><optgroup label="Any time">${opts(ANY, FOREST.length)}</optgroup></select></label>
        <p class="hint" style="margin:-4px 0 0">✓ means everyone you picked already has it.</p>
        <label class="field"><span class="lbl">Achievement name</span><input class="input" id="s-name" maxlength="80"></label>
        <label class="field"><span class="lbl">What they did</span><input class="input" id="s-why" maxlength="160" placeholder="Shown to the player as the reason"></label>
        <label class="field"><span class="lbl">What the System AI says</span><textarea class="input" id="s-text" rows="3" maxlength="500"></textarea></label>
        <h3 style="margin:6px 0 0">Reward</h3>
        <p class="hint" style="margin:0">Fill in any you like, or none for bragging rights. Rewards other than a box are House (Atlas p.20).</p>
        <div class="field-row">${numField('s-fav', 'AI Favor')}${numField('s-gold', 'Gold')}${numField('s-slots', 'Heal slots')}</div>
        <label class="field"><span class="lbl">Item</span><input class="input" id="s-item" maxlength="80" list="s-items" placeholder="From the book, or your own"><datalist id="s-items">${items().map((i) => `<option value="${esc(i.n)}">`).join('')}</datalist></label>
        <label class="field"><span class="lbl">Special reward, in your words</span><input class="input" id="s-perk" maxlength="200" placeholder="Title: Crow Whisperer"></label>
        <details id="s-boxd"><summary>Add a loot box<span id="s-boxhint" class="muted small"></span></summary><div class="stack" style="margin-top:8px">${boxFields(true)}</div></details>`, 'Announce'];
    },
    // A ready-made one fills the whole form; the GM can still change anything
    pick(v) {
      const a = v === '' ? null : ALL[+v]; const r = (a && a[3]) || {}; const set = (id, x) => { const e = $(id); if (e) e.value = x || ''; };
      set('s-name', a && a[0]); set('s-why', a && a[1]); set('s-text', a && a[2]);
      set('s-fav', r.favor); set('s-gold', r.gold); set('s-slots', r.slots); set('s-perk', r.perk);
      set('s-item', r.item && (E.byId(r.item) || {}).n);
      const [tier, ...t] = String((a && a[4]) || '').split(' '); const type = t.join(' ');
      if ($('s-type')) $('s-type').value = type || 'Adventurer';
      set('s-tier', r.box ? tier : ''); if ($('s-boxd')) $('s-boxd').open = !!r.box;
      if ($('s-boxhint')) $('s-boxhint').textContent = type && !r.box ? ` (suggested: ${tier} ${type})` : '';
    },
    build(box) {
      const v = (id) => (($(id) || {}).value || '').trim(); const name = v('s-name'); if (!name) return null;
      const p = { name, text: v('s-text') }; if (v('s-why')) p.why = v('s-why');
      const f = int(v('s-fav')); const g = int(v('s-gold')); const h = Math.min(10, int(v('s-slots')));
      if (f) p.favor = f; if (g) p.gold = g; if (h) p.slots = h; if (v('s-perk')) p.perk = v('s-perk');
      const n = v('s-item'); if (n) { const it = find(n); const sp = it && K.fromBook(it.id, { floor: ((G().campaign || {}).current_floor) || 1 }); p.item = sp || { n, qty: 1 }; }
      if (box && box.tier) Object.assign(p, box);
      return ['achievement', p];
    },
    rewards(p, boxName) {
      const out = [];
      if (p.favor) out.push(`+${p.favor} AI Favor`); if (p.gold) out.push(`+${Number(p.gold).toLocaleString('en-US')} gold`);
      if (p.slots) out.push(`heal ${p.slots}`); if (p.item) out.push(K.label(p.item) || p.item.n); if (p.perk) out.push(p.perk); if (p.tier) out.push(boxName(p));
      return out;
    },
  };
  root.GMAch = GMAch;
})(window);
