/* Crawler HUD — GM console: Krampus!, First Floor (hud-v66). Nick's own Floor: his map grid, his beings, his portraits.
 * It replaces everything the Krampus! theme had on Floor 1. Floors 2–5 keep the theme's scaled data (gm/themes-data.js).
 * Stats: the "Krampus forest: Floor 1 stat blocks" doc. Ice Goblin, Aaron Lee and Betrice Lee are Toolkit p.136 blocks
 * with new names; the rest are House, built with the Core's Mob rules (pp.270–273). Values are written "+F", as in the books.
 */
(function (root) {
  'use strict';
  const HOUSE = 'House: Krampus!'; const BUILT = 'built with the Core’s Mob rules (pp.270–273)';
  const SIZE = { Tiny: 1, Small: 2, Petite: 3, Medium: 4, Large: 5, Huge: 6 };
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  // name, place, kind, size, type, Level, [Str Int Con Dex Cha], [slots, CON Mod], Surprise, Evade (before F), DR, Move, attacks, note, more
  const B = (name, at, kind, size, type, level, st, hb, sur, ev, dr, move, atk, note, more) => Object.assign({
    id: `krf1-${slug(name)}`, name, kind, size, sizeNum: SIZE[size], type, floor: 1, page: null, book: 'House', ref: HOUSE, built: BUILT, source: at, theme: 'krampus',
    level, surprise: `${sur}+F`, evade: `${ev}+F`, move, dr, stats: { str: st[0], int: st[1], con: st[2], dex: st[3], cha: st[4] }, hb: Array(hb[0]).fill(hb[1]),
    attacks: atk.map(([n, hit, dice, ty, range, fx]) => ({ name: n, toHit: `${hit}+F`, dice, type: ty, range, fx: fx || '' })), note: note || '',
  }, more || {});
  const TK = { book: 'Toolkit', page: 136, ref: 'Toolkit p.136, renamed', built: '' };
  const mobs = [
    B('Crow', 'krf1-crow', 'Mob', 'Tiny', 'Beastly', 1, [1, 2, 1, 3, 1], [1, 1], 11, 12, 0, '10+S, fly 30+S', [['Peck', 12, '1d4+2', 'Piercing', '5ft']],
      'When a crawler comes within 10ft, it flies up into the tree. It fights only if cornered.', { group: 1 }),
    B('Fox', 'krf1-crow', 'Mob', 'Small', 'Beastly', 2, [1, 3, 1, 3, 3], [2, 1], 12, 12, 1, '30+S', [['Bite', 12, '1d6+2', 'Piercing', '5ft']],
      'Kill the crow and it tells its secret. Talking the secret out of it instead is Difficulty 13. It runs if attacked.', { group: 1 }),
    B('The Witch', 'krf1-ginger', 'Neighborhood Boss', 'Large', 'Humanoid', 5, [6, 14, 8, 5, 7], [11, 3], 14, 12, 1, '20+S', [
      ['Peppermint Crook', 13, '2d8+3', 'Bludgeoning', '10ft'],
      ['Icing Hex', 14, '1d6+4', 'Force', '30ft', 'On a hit, the target gains Held (stuck in icing). Escape Artist, Difficulty 14.'],
      ['Oven Blast', 14, '1d6+4', 'Fire', '20ft Cone', 'On an Evade Major Fail or worse, the target gains Burned.']],
      '1 Action per crawler each round. Icing Hex first, then the Crook on whoever is Held. At half Health she uses the prisoners as cover and offers a trade. Carries the snowglobe from “K.”'),
    B('Teddy Bear', 'krf1-village', 'Mob', 'Small', 'Construct', 2, [3, 1, 3, 3, 1], [2, 2], 11, 12, 1, '20+S', [['Claws', 12, '1d6+2', 'Slashing', '5ft'], ['Teeth', 12, '1d6+2', 'Piercing', '5ft']],
      'They keep sorting toys until someone touches the sack, the train or a bear.'),
    B('Snowman Guard', 'krf1-shed', 'Mob', 'Large', 'Construct', 4, [6, 1, 6, 2, 2], [4, 3], 11, 11, 2, '10+S', [['Broom Sweep', 13, '1d8+3', 'Bludgeoning', '10ft'],
      ['Snowball', 13, '1d6+3', 'Ice', '30ft', 'On an Evade Major Fail or worse, the target gains Stiff Legs.']],
      'Packed ice (+1 DR). It never goes more than 30ft from the storage shed.', { group: 1 }),
    B('Gremlin', 'krf1-breaker', 'Mob', 'Tiny', 'Humanoid', 3, [1, 4, 2, 6, 1], [3, 1], 12, 13, 1, '20+S', [['Broken Toy Toss', 13, '1d6+3', 'Piercing', '30ft'],
      ['Wrench Work', 13, '1d4+3', 'Bludgeoning', '5ft', 'On a hit, one item the crawler is holding jams until they spend an Action to fix it.']]),
    B('Undead Elf', 'krf1-lodge', 'Mob', 'Petite', 'Undead', 2, [3, 1, 3, 3, 1], [2, 2], 11, 12, 1, '20+S', [['Toy Hammer', 12, '1d6+2', 'Bludgeoning', '5ft']],
      'They keep making broken toys until someone attacks or stops the work.'),
    B('Reindead', 'krf1-stable', 'Mob', 'Large', 'Undead', 3, [6, 1, 3, 3, 1], [3, 2], 11, 12, 1, '30+S', [['Antlers', 13, '1d6+3', 'Piercing', '5ft'], ['Trample', 13, '1d6+3', 'Bludgeoning', '30ft Line']], '', { group: 2 }),
    B('Krampus', 'krf1-krampus', 'City Boss', 'Huge', 'Demon', 8, [16, 12, 14, 12, 11], [21, 4], 14, 14, 2, '30+S', [
      ['Birch Switches', 14, '2d8+4', 'Slashing', '10ft', 'On an Evade Major Fail or worse, the target gains Blood Trail.'],
      ['Chain Lash', 14, '1d8+4', 'Bludgeoning', '20ft', 'On a hit, the target gains Held and is pulled to Krampus. Escape Artist, Difficulty 15.'],
      ['Into the Sack', 14, '1d6+4', 'Bludgeoning', '5ft', 'Only on a Held target: it goes in the sack, stays Held, and takes the damage again at the start of each of its turns.'],
      ['Bell Toll', 14, '1d6+4', 'Sonic', '30ft Burst', 'On a hit, the target gains Terrified.']],
      'Thick hide (+1 DR). 1 Action per crawler each round. He takes the naughtiest crawler first. At half Health, 1d4 Undead Elves come out of the dark. A crawler who hands him a wrapped gift isn’t attacked by him for one round.'),
    B('Ice Goblin', 'krf1-spare', 'Mob', 'Petite', 'Humanoid', 2, [1, 2, 1, 6, 1], [2, 1], 11, 13, 1, '20+S', [['Icicle Dagger', 11, '1d6+1', 'Piercing', '5ft', 'Icicle Tip: +1d4 Ice damage, until an attack takes 3 or more Health Bar slots from a crawler and the tip snaps off.']],
      'The book’s Goblin in ice. Spunk: a melee hit removes only 1 Health Bar slot unless it’s an Amazing Success or better. +1 damage while below full Health.', Object.assign({ group: 2 }, TK)),
    B('Christmas Elf', 'krf1-spare', 'Mob', 'Petite', 'Humanoid', 3, [2, 3, 3, 4, 2], [3, 2], 12, 12, 1, '20+S', [['Tinsel Whip', 12, '1d6+2', 'Slashing', '10ft']],
      'An ally if the party helps.', { group: 1 }),
    B('Sour Gummy', 'krf1-spare', 'Mob', 'Small', 'Ooze', 1, [3, 1, 2, 1, 1], [1, 1], 11, 11, 1, '10+S', [['Sour Slap', 12, '1d6+2', 'Acid', '5ft']],
      'While its crafting vat runs, one more Gummy climbs out every second round. Shutting it down is an Unopposed Check, Difficulty 11.', { each: 2 }),
    B('Toy Soldier', 'krf1-spare', 'Mob', 'Small', 'Construct', 2, [3, 2, 3, 2, 1], [2, 2], 11, 11, 2, '20+S', [['Bayonet', 12, '1d6+2', 'Piercing', '5ft'], ['Key-Twist Rush', 12, '1d6+2', 'Bludgeoning', '30ft Line']],
      'Tin body (+1 DR). After round 4 they lose their Move Action.'),
    B('Aaron Lee', 'krf1-spare', 'Crawler', 'Medium', 'Human', 5, [6, 2, 6, 4, 3], [5, 3], 11, 12, 3, '20+S', [['Pointy Stick', 13, '2d8+3', 'Piercing', '5ft']],
      'The book’s Bruiser. Killing a crawler earns a player-killer skull (Core p.311).', TK),
    B('Betrice Lee', 'krf1-spare', 'Crawler', 'Medium', 'Human', 5, [3, 6, 4, 2, 5], [5, 2], 13, 11, 3, '20+S', [['Magic Missile Spell', 13, '2d4+3', 'Force', 'Line of Sight']],
      'The book’s Wise-Guy. Killing a crawler earns a player-killer skull (Core p.311).', TK),
  ];
  const npc = (name, area, r, t, k, how, w) => ({ n: name, area, r, t, a: [k, how], w });
  const npcs = [
    npc('Abernathy', 'krf1-guild', 'Honey Badger, guildmaster, Level 50', 'Runs the Tutorial Guild House and becomes the party’s Game Guide. A Non-Combatant NPC. Following his advice usually grants 1 AI Favor to a crawler who has none (Toolkit p.7).', 'friendly', 'Answers questions about how the dungeon works.', 'To get new crawlers through the first Floors.'),
    npc('Hansel', 'krf1-ginger', 'The Witch’s prisoner', 'A Non-Combatant child in a cage. Health 1, Evade 12, DR 0. Opening the cage is an Unopposed Check, Difficulty 11.', 'friendly', 'Scared, and glad to see anyone who isn’t the Witch.', 'Out of the cage, with Gretel.'),
    npc('Gretel', 'krf1-ginger', 'The Witch’s prisoner', 'A Non-Combatant child in a cage. Health 1, Evade 12, DR 0. She knows where the Witch keeps the key.', 'friendly', 'Scared, but she’s been watching everything.', 'Out of the cage, with Hansel.'),
    npc('The caged children', 'krf1-krampus', 'Krampus’s prisoners', 'Non-Combatants. Health 1, Evade 12, DR 0 each. Opening a cage is an Unopposed Check, Difficulty 11, one Action per cage.', 'friendly', 'Quiet until Krampus looks away.', 'To go home.'),
    npc('Krapy Krindel', 'krf1-spare', 'Market keeper', 'A Non-Combatant. Unopposed Checks against him are Difficulty 12, or 17 for haggling or cheating (his specialty), or 7 when playing on a weakness (House, after Core p.311).', 'neutral', 'Happy as long as you’re buying.', 'A sale.'),
  ];
  const place = (id, name, kind, art, text, notes, hooks) => ({ id, name, kind, kw: kind === 'Area' ? 'Place' : '', art, text, desc: text, notes: notes || [], hooks: hooks || [], mobs: [] });
  const places = [
    place('krf1-crow', 'Crow and Fox', 'Area', ['snow', 'feather'], 'A bare tree on the west path. A crow eats bread under it, then flies up into the branches. A fox sits and watches the crow.',
      ['The Fox wants the crow dead and trades a secret for it. You decide what the secret is.'], ['The Fox asks the party to kill the crow. In return, it tells them a secret.']),
    place('krf1-ginger', 'Gingerbread House', 'Neighborhood', ['gingerbread', 'house'], 'A gingerbread house at the end of the west path. An 8-foot-tall Witch lives here and keeps Hansel and Gretel prisoner.',
      ['The Witch is this place’s Neighborhood Boss: Level 5, 33 Health. She can kill a fresh Level 1 party.', 'The snowglobe here is a gift from “K.”'], ['Two children call for help from inside a house made of gingerbread.']),
    place('krf1-village', 'Krassmass Village', 'Neighborhood', ['snow', 'gift'], 'Past the open gate, a sign says Krassmass Village. Teddy bears empty sacks of toys and load them onto a train.',
      ['The train runs to the Toy Breaker House, then the Lodge of Non-Toy Making.', 'Hopping on: Dexterity Check, Difficulty 11. On a Failure, 1d6 Bludgeoning.'], ['The train is about to leave, full of toys.']),
    place('krf1-shed', 'Storage Shed', 'Area', ['snow', 'door'], 'A storage shed at the end of a tree-lined path west of the village. A Snowman stands guard.', ['The Snowman Guard never goes more than 30ft from the shed.'], ['The shed is locked, and the snowman out front just turned its head.']),
    place('krf1-breaker', 'Toy Breaker House', 'Neighborhood', ['metal', 'wrench'], 'The train’s first stop. Gremlins smash the toys to pieces here.', ['A crawler still aboard the train makes a Dexterity Check, Difficulty 11, or takes 1d6 Bludgeoning from the toy smashers.'], ['Crunching and laughter come from inside, one toy after another.']),
    place('krf1-lodge', 'Lodge of Non-Toy Making', 'Neighborhood', ['planks', 'gear'], 'The end of the train line. Undead elves make broken toys here.', [], ['The elves at the benches don’t look up. They aren’t breathing, either.']),
    place('krf1-canes', 'Candy Cane Forest', 'Area', ['candy', 'tree'], 'Candy canes as tall as trees. Paths loop through them, around the Toy Breaker House and the Lodge.', ['An old man lies dead on the southwest path. He was a crawler, so he can be looted like a Mob: 1d6 Misc. Junk, no gold on this Floor.'], ['An old man lies dead on the path. He was a crawler.']),
    place('krf1-stable', 'Reindead Stable', 'Area', ['planks', 'skull'], 'A stable south of the Candy Cane Forest. The reindeer inside are dead, and still moving.', [], ['Something in the stable stamps, and no breath shows in the cold.']),
    place('krf1-guild', 'Tutorial Guild House', 'Area', ['planks', 'book'], 'The Tutorial Guild, north of the village. Abernathy the Honey Badger runs it. It’s also a Safe Room.', ['Three strikes for breaking the peace: frozen 100 seconds, frozen 1 hour, then stripped of all gear and teleported into a Mob nest (Atlas p.11).'], ['Abernathy has time for a few questions.']),
    Object.assign(place('krf1-krampus', 'Krampus House', 'Boss lair', ['coal', 'skull'], 'The house at the top of the map. Cages hold children, and there are snow globes everywhere.',
      ['Krampus is a City Boss: 1 Action per crawler (Core p.270). Once the party is in, the only way out is past him.', 'The snow globes match the one the Witch got from “K.”'], ['A child’s voice comes from the house to the north.']), { lair: true }),
    place('krf1-spare', 'Spare Mobs (not on the map)', 'Area', ['snow', 'snowflake'], 'Beings with stats that aren’t placed on this map: Ice Goblins, the Christmas Elf, Sour Gummies, Toy Soldiers, Aaron Lee, Betrice Lee and Krapy Krindel.', [], ['Someone new comes up the path.']),
  ];
  // Read aloud: what the crawlers see, with no names or secrets
  const SEE = {
    "krf1-crow": "A bare tree stands beside the path. A crow pecks at a crust of bread under it, sees you, and flaps up into the branches. A fox sits in the snow, watching the crow.",
    "krf1-ginger": "The path ends at a gingerbread house, all frosting and candy canes. Warm light fills the windows.",
    "krf1-village": "Past the open gate, a sign reads: Krassmass Village. Teddy bears empty sacks of toys and load them onto a small train.",
    "krf1-shed": "Trees line the path on both sides. At the end is a storage shed, with a snowman in front of it, holding a broom.",
    "krf1-breaker": "The rails pass a gray workshop with a big X on the wall. Something inside is crunching.",
    "krf1-lodge": "The rails end at a log lodge with a star over the door. Hammers tap inside, slow and out of time.",
    "krf1-canes": "Candy canes as tall as trees crowd the path, red and white in every direction.",
    "krf1-stable": "A red stable stands in the snow. Something heavy shifts in the straw.",
    "krf1-guild": "A solid house with lights in the windows and a guild crest over the door.",
    "krf1-krampus": "A dark house stands alone at the end of the path. Snow globes sit on either side of the door.",
    "krf1-spare": "Someone, or something, is coming through the snow."
  };
  places.forEach((p) => { p.desc = SEE[p.id] || p.text; });
  const fx = (id, name, kind, area, art, text, more) => Object.assign({ id, name, kind, area, art, text, desc: text, notes: [] }, more || {});
  const cane = (id, more) => fx(id, 'Candy Cane Forest', 'Path', 'krf1-canes', ['candy', 'path'], 'A path through the candy canes.', more);
  const fixed = [
    fx('krf1-elevator', 'Elevator', 'Start', null, ['snow', 'door'], 'Where the crawlers arrive. The doors open on a large wintry forest.'),
    fx('krf1-cross', 'The West Turn', 'Path', null, ['snow', 'path'], 'The path from the elevator meets a path going west.'),
    fx('krf1-gate', 'Open Gate', 'Path', null, ['snow', 'door'], 'An open gate. Krassmass Village is just past it.'),
    cane('krf1-c-nw', { text: 'Paths go north, east and south.' }), cane('krf1-c-ne', { text: 'Paths go south and west.' }), cane('krf1-c-e', { text: 'Paths go north and south.' }),
    cane('krf1-c-sw', { name: 'Dead Old Man', art: ['candy', 'skull'], text: 'Paths go north and east. An old man lies dead here. He was a crawler.' }),
    cane('krf1-c-s', { text: 'Paths go west, east, north to the Lodge and south to the Reindead Stable.' }), cane('krf1-c-se', { text: 'Paths go west and north.' }),
  ];
  const ALL = [['Do what Krampus put it here to do.', 'Hungry, and crawlers are warm.', 'Guarding its place from anyone on the path.'], ['Wants the crawlers gone, or in a cage.', 'Protecting what’s in its house.'], ['To stay alive until the snow stops.', 'A trade: help for help.'], ['To find the way down before the Floor collapses.', 'Gear, and a warm coat.']];
  const F1 = {
    boss: 'Krampus', blurb: 'Nick’s Krampus Forest: his own map, Mobs and portraits.', floorName: 'The Krampus Forest', text: 'A large wintry forest. The elevator opens at the south end, and Krampus House stands at the north.',
    desc: 'The elevator opens on a large wintry forest. One path runs north through the snow.',
    notes: ['Your own Floor: the map, beings and pictures are yours. The Floor’s own rules still apply.', 'By your grid, no path joins the village to the Candy Cane Forest. The train is the way across.', 'Your map doesn’t show a stairwell down. Decide where it is.'],
    mapNote: 'The slanted path from Krassmass Village is the train to the Toy Breaker House.',
    ground: { name: 'the snowy paths', on: 2, why: 'Anything in this forest can come down a path.' }, miles: 1, cols: 7, rows: 7,
    nodes: [['krf1-krampus', 4, 0, 'Krampus House'], ['krf1-c-nw', 4, 1, 'Candy Cane Forest'], ['krf1-canes', 5, 1, 'Candy Cane Forest'], ['krf1-c-ne', 6, 1, 'Candy Cane Forest'],
      ['krf1-guild', 3, 2, 'Tutorial Guild House'], ['krf1-breaker', 4, 2, 'Toy Breaker House'], ['krf1-lodge', 5, 2, 'Lodge of Non-Toy Making'], ['krf1-c-e', 6, 2, 'Candy Cane Forest'],
      ['krf1-shed', 1, 3, 'Storage Shed'], ['krf1-village', 3, 3, 'Krassmass Village'], ['krf1-c-sw', 4, 3, 'Dead Old Man'], ['krf1-c-s', 5, 3, 'Candy Cane Forest'], ['krf1-c-se', 6, 3, 'Candy Cane Forest'],
      ['krf1-gate', 3, 4, 'Open Gate'], ['krf1-stable', 5, 4, 'Reindead Stable'], ['krf1-ginger', 0, 5, 'Gingerbread House'], ['krf1-crow', 2, 5, 'Crow and Fox'], ['krf1-cross', 3, 5, 'The West Turn'], ['krf1-elevator', 3, 6, 'Elevator']],
    links: [[3, 6, 3, 2], [0, 5, 3, 5], [1, 3, 3, 3], [3, 3, 4, 2], [4, 2, 5, 2], [4, 0, 4, 3], [4, 1, 6, 1], [6, 1, 6, 3], [4, 3, 6, 3], [5, 1, 5, 4]],
    wayArea: 'krf1-canes', peoples: ['elf', 'human survivor', 'talking animal'], items: ['a snow globe', 'a sack of toys', 'a broken toy', 'a cage key'], zonesGeneric: ['a snowbank', 'a stand of pines', 'a bend in the path'],
    why: { mob: ALL[0], boss: ALL[1], npc: ALL[2], crawler: ALL[3] },
    goals: [{ k: 'train', t: 'Stop the toy train before {mobs} at {zone} get another load.', foes: true, titles: ['End of the Line'] }, { k: 'gift', t: 'Bring {item} to {npc} in {zone}. {mobs} want it back.', foes: true, needs: 'npc', titles: ['Special Delivery'] }, { k: 'boss', t: 'Free the prisoners and finish {boss}.', boss: true, titles: ['Silent Night'] }],
    events: ['Heavy snow: travel is rough going until it passes (1d4 hours).', 'The train whistle blows. Another load of toys is on the way to the Toy Breaker House.', 'A broken toy lies on the path, still trying to walk.', 'The crow lands nearby and watches the party.', 'Fresh hoofprints cross the path. No breath hangs in the air.', 'Something big moves in the trees to the north, then stops.'],
    places, fixed, mobs, npcs,
  };
  root.KRAMPUS_F1 = F1;
  const T = ((root.THEME_DATA || {}).themes || []).find((x) => x.id === 'krampus'); if (T) T.floor1 = F1;

  // ---------- the old Krampus! Floor 1, wherever it was saved ----------
  const oldPlace = (id) => /^kr-/.test(String(id || '')); const oldMob = (id) => /^th-krampus-.*-f1$/.test(String(id || ''));
  const old = (e) => !!e && Number(e.floor) === 1 && (oldPlace(e.area) || oldPlace(e.place) || (e.who || []).some && (Array.isArray(e.who) ? e.who : []).some((w) => oldMob(w && w.ref)));
  function cleanMap(m) {
    let hit = false; if (!m) return hit;
    const drop = (o, test) => { Object.keys(o || {}).forEach((k) => { if (test(k, o[k])) { delete o[k]; hit = true; } }); };
    (m.tokens || []).forEach((t) => { if (t.floor === 1 && oldPlace(t.place)) { t.place = null; t.zone = null; hit = true; } });
    if (Array.isArray(m.dots)) { const n = m.dots.length; m.dots = m.dots.filter((d) => !(d.floor === 1 && (oldPlace(d.place) || old(d.enc)))); if (m.dots.length !== n) hit = true; }
    drop(m.places, (k) => /^1:kr-/.test(k)); drop(m.stash, (k) => k === '1:krampus' && m.stash[k].some((x) => oldPlace(x.place)));
    [m.sel, m.open].forEach((o) => { if (o && oldPlace(o[1])) { o[1] = null; hit = true; } });
    if (m.trip && Number(m.trip.f) === 1 && /"kr-/.test(JSON.stringify(m.trip))) { m.trip = null; hit = true; }
    return hit;
  }
  const edit = (k, fn) => { try { const v = JSON.parse(localStorage.getItem(k)); if (v == null) return; const n = fn(v); if (n !== undefined) localStorage.setItem(k, JSON.stringify(n)); } catch (e) { /* nothing saved */ } };
  F1.old = old; F1.cleanMap = cleanMap;
  edit('gm.map', (m) => (cleanMap(m) ? m : undefined));
  edit('gm.mobs', (l) => l.filter((m) => !oldMob(m.lib && m.lib.id))); edit('gm.foes', (l) => l.filter((x) => !oldMob(x.ref)));
  ['gm.encLib', 'gm.questLib'].forEach((k) => edit(k, (l) => l.filter((e) => !old(e))));
  ['gm.encCur', 'gm.questCur'].forEach((k) => edit(k, (e) => (old(e) ? null : undefined)));
  ['gm.encGen', 'gm.questGen'].forEach((k) => edit(k, (o) => (oldPlace(o.area) ? Object.assign(o, { area: 'any' }) : undefined)));
})(window);
