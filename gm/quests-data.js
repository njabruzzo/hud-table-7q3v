/* Crawler HUD — GM console: Quest and floor-map data (hud-v44).
 * Book material is paraphrased and cited: the GM Campaign Toolkit ("Toolkit", printed pages), the
 * Core Rulebook ("Core", printed pages) and the Atlas: Tutorial Floors ("Atlas"). Read the book for the real thing.
 * Where the books don't say, short House tables fill in; the app always labels those House.
 *
 * places[id]          id = the Encounter tab's place id (gm/encounters-data.js)
 *   b                 the book the page numbers belong to
 *   zones             [name, what it's like, page]  the Neighborhood's quarters, a Quest's stage locations,
 *                     or the Atlas's named rooms. They are the sub-locations on the map.
 *   hooks             [text, page]  Strong Starts: ways to pull the crawlers in
 *   arcs              { t: title, x: what happens, g: who gives it, z: zone, p: page, box? }  Story Arcs
 *   quest             a book Quest: { title, goal, how, box: {tier, p, note}, levels, official, stages: [name, text, page], boss }
 *   quad, castle      Fifth Floor: the bubble quadrant and the castle the book suggests (Core pp.523, 526–622)
 */
(function (root) {
  'use strict';
  const places = {
    // ---------------- First Floor ----------------
    'hallways-1': { b: 'Atlas', zones: [] },
    goblin: { b: 'Atlas', zones: [
      ['Goblin Workshop', 'Bomb Bards, Shamankas and Engineers build vehicles and explosives on commission.', 12],
      ['Goblin Boss Room', 'The Goblin Chieftain’s nursery, full of Goblin babies. Audiences by appointment only.', 12]] },
    'bad-llama': { b: 'Atlas', zones: [['Trailer park', 'Mobile homes, fast-food wrappers and llamas who hate anyone flashing money.', 13]] },
    scatterer: { b: 'Atlas', zones: [
      ['Garbage mounds', 'Colonies of loaf-sized mutant cockroaches that eat anything.', 13],
      ['Hoarder Boss Room', 'Towers of old magazines and laundry. One wrong move starts a trash avalanche.', 13]] },
    troglodyte: { b: 'Atlas', zones: [
      ['The swamp', 'Humid jungle, quicksand, murky water and poisonous plants.', 14],
      ['Juicer Boss Room', 'A 24-hour gym where you dodge flaming plates for cardio.', 14]] },
    bogbricks: { b: 'Toolkit', zones: [
      ['The Gaslamp District', 'Precise, ancient-feeling brickwork under gas lamps.', 23],
      ['Cypress Halls', 'Painted brick gives way to polished boards, still lit by gas.', 23],
      ['Still Waters', 'Vine-choked, crumbling brick over brackish water.', 23],
      ['Vibrant Walls', 'Near-untouched wilderness of dirt and moss.', 24]],
    hooks: [
      ['The lights flicker in time with pounding jazz drums, and no one can tell which way the sound is coming from.', 17],
      ['The smell of great food pulls a crawler down a flooded brick corridor, where another crawler is already waiting.', 17]],
    arcs: [
      { t: 'Ghost Hunt', x: 'Mad Driscoll, a Scat Thug folk hero and master trapsmith, lost a leg to Ghost, a giant alligator with a crawler number. He wants revenge.', g: 'Mad Driscoll, the Scat Hero', p: 17 },
      { t: 'Save the Gator', x: 'Selina, a marine biologist crawler, followed Ghost into the dungeon to keep him safe, and has an Enchanted Pet Carrier to do it.', g: 'Selina Poe Deveraux', p: 17 },
      { t: 'Taming Ghost', x: 'Ghost is used to people. Enterprising crawlers might try to win the giant alligator over.', p: 17 }] },
    'prickly-pack-alley': { b: 'Toolkit', zones: [
      ['Packed Halls', 'The biggest, most “normal” quarter, where crawlers usually come in.', 33],
      ['Pack Alley Pall', 'The blue-green stone fades to pale gray the deeper you go.', 34],
      ['The Packrooms', 'Maybe the smallest quarter. The maze makes it impossible to be sure.', 35],
      ['The Sprawl', 'More color here, and big decaying panes of glass smeared with sticky globs.', 36]],
    hooks: [
      ['Six shadowed alleys meet at an intersection, and a Weak group of Canidnas jumps out, with more joining the next round.', 29],
      ['A rising buzz, a gunshot, then silence: crawler Terri Campion stands over whatever made the noise.', 29]],
    arcs: [
      { t: 'The Pickaxe Killer', x: 'Terri Campion, a former police officer, saw a crawler kill another with an enchanted pickaxe and wants help bringing them in.', g: 'Terri Campion', p: 29 },
      { t: 'Who Killed the Kua-Tin?', x: 'A murdered Borant employee turns up. The Game Guide hints that Borant might be grateful to whoever finds out who or what did it.', p: 29 },
      { t: 'The Gnome Who Wasn’t', x: 'Jonai is in mourning. He’s a Gnome, not a Bopca, meant to run a Master-Apprentice program that never got started.', g: 'Jonai', p: 29 }] },
    'serving-warrens': { b: 'Toolkit', zones: [
      ['The Walls', 'A battlefield of Rat-kin and Goblin corpses.', 44],
      ['The Cold Halls', 'Oddly little carnage, and only at the entrance.', 45],
      ['The Tunnels', 'Raw earth shored up with wooden beams.', 45],
      ['Sewers', 'Huge, high sewers with narrow walkways on either side.', 46]],
    hooks: [
      ['Goblin and Rat-kin bodies lie locked together exactly where they killed each other.', 39],
      ['The crawlers nearly trip over a dead, regal three-headed Rat-kin as a chorus of voices starts singing Queen.', 39]],
    arcs: [
      { t: 'Wrong Place, Wrong Time', x: 'The Rat-kin blame the crawlers for killing their old MisChief and attack on sight. They keep mentioning a new MisChief and a Rat Bastard.', p: 39 },
      { t: 'The Rat Prince’s Ritual', x: 'The old Rat-King’s son is collecting his parents’ tails and two more Rat-kin tails for a dark ritual that would make him Rat-King.', g: 'The Rat Prince', p: 39 },
      { t: 'Bethany’s Grief', x: 'Crawler Bethany Dow is sinking under grief and anxiety. Unless someone patiently pulls her out of it, she won’t survive.', g: 'Bethany Dow', p: 39 }] },
    webbinghoods: { b: 'Toolkit', zones: [
      ['The Hole in the Web', 'A rumored secret path through the thick webs at the center.', 54],
      ['The Markets', 'A huge place to buy, trade, and not get eaten for a few minutes.', 56],
      ['The Underwebs', 'Dark, connected caverns and tunnels.', 57],
      ['Croaker Paradise', 'Tunnels and access corridors under the streets.', 57]],
    hooks: [
      ['A young NPC boy survived a Giant Spider lair by smearing himself in Slimy Croaker slime, and offers to guide the crawlers.', 49],
      ['A warm, roomy cabin in the woods that even the Giant Spiders and Bad Llamas avoid. There’s a bed for everyone.', 49],
      ['A klaxon blares, a sign reads “Web Harvest in Progress,” and giant combines start rolling through.', 49]],
    arcs: [
      { t: 'Croaker Court', x: 'The crawlers walk into a courtroom full of Slimy Croakers in the middle of a trial.', p: 50 },
      { t: 'No Fear!', x: 'Crawler Zach Nophobia sprints past at full speed to heavy rock and chants of “No Fear!” Something is chasing him, or he’s chasing it.', g: 'Zach Nophobia, Spider Slayer Supreme', p: 50 },
      { t: 'Llama Wedding', x: 'A Bad Llama wedding celebrating peace between two rival families invites the crawlers to eat and stay over.', p: 50 },
      { t: 'Rooftop Run', x: 'Floodwater forces the crawlers onto the rooftops, where Vine Creepers have buried pods inside the buildings.', p: 50 }] },
    'food-is-love': { b: 'Toolkit', zones: [
      ['The pizzeria', 'The Rat-kin family business, split over pizza.', 66],
      ['Around the floor', 'Where the runaways left clues.', 67],
      ['The saferoom kitchen', 'Where the runaways turn up, and where the Boss fight goes best.', 67]],
    hooks: [
      ['A Rat Brute fighting with the Mobs turns on them when the crawlers win, and begs for help for the Rat-kin.', 61],
      ['A Rat Shaman saves the crawlers from certain death because one of them has something the runaways might like. Now they owe the Rat-kin.', 61]],
    quest: { title: 'Food Is Love', official: false,
      goal: 'Rat-kin mobsters who want to move their family down a Floor need help finding two runaway kids.',
      how: 'Not an official Quest: the AI calls it an achievement (Toolkit p.61).',
      box: { tier: 'Bronze', type: 'Adventurer', p: 61, note: 'The achievement for taking the job gives a Bronze Adventurer Box; doing it the right way earns a Silver Ring Box (p.66).' },
      stages: [
        ['If You’re Here, You’re Family', 'The Rat-kin have split into two camps over pizza. Godpapa John leads the meat-loving Rat Brutes.', 66],
        ['A Recipe for Disaster', 'Find Quest items around the floor that piece together the runaways’ story and where they went.', 67],
        ['Better Ingredients, Better Berserker', 'The runaways, Snookie and Luigi, are arguing when the crawlers find them.', 67]],
      boss: ['The Critical Consensus, a Shambling Berserker made of restaurant influencers. The saferoom kitchen holds ingredients that exploit its weaknesses.', 68] } },

    // ---------------- Second Floor ----------------
    'hallways-2': { b: 'Atlas', zones: [] },
    krakaren: { b: 'Atlas', zones: [
      ['The holler', 'Toilet-grade moonshine, pyramid schemes, and creepy Clurichaun family Polaroids.', 17],
      ['The “Boss room”', 'Not always the real Boss room. On this floor, Bosses can leave their rooms.', 18]] },
    kobold: { b: 'Atlas', zones: [
      ['Kobold streets', 'Smushable Kobolds, Danger Dingo mounts, and growl-metal at full volume.', 18],
      ['Kobold Boss Room', 'A giant kennel of starved Dingoes, and Ralph the Frenzied Gerbil.', 18]] },
    arcadia: { b: 'Toolkit', zones: [
      ['Bigtown', 'The biggest settlement, mostly Sprites. Food and lodging.', 90],
      ['The Bad Lands', 'Plains, deserts, enchanted forests and mushroom suburbs side by side.', 91],
      ['The Stadium Maximus', 'Banners and a great stadium on the skyline.', 91],
      ['The Temple Doom', 'A huge ziggurat at the center, channeling magic.', 92]],
    hooks: [
      ['A hundred-piece orchestra of human-like Mobs marches out of a giant crystal gate, playing as the crawlers enter.', 85],
      ['In an abandoned gas station, a dead elf in familiar-looking clothes carries a supposedly powerful device.', 85],
      ['A huge pack of Shambling Acid Impalers shambles out of the fog, and the crawlers need shelter fast.', 85]],
    arcs: [
      { t: 'Grub Overflow', x: 'A hoard of Brindle Grubs far past the 5,000 a quarter this size allows. Something big seems to be feeding them.', p: 85 },
      { t: 'Dread Weather', x: 'Badly rendered storm clouds roll in while the crawlers rest: Grimblegore is making himself known.', p: 85 },
      { t: 'A Peasant’s Plea', x: 'Right after the crawlers cut down a Canis Knight, a weeping Sprite peasant comes to ask them for help.', p: 85 }] },
    'downunder-desert': { b: 'Toolkit', zones: [
      ['Crimson Barrens', 'Endless red sand under an artificial sun.', 100],
      ['Billabong Oasis', 'A waterhole where Cocaine Kobolds lounge, and Mick Moran’s shack.', 101],
      ['Searing Caverns', 'Scorching sandstone caves with sandblasting winds.', 101],
      ['Thunder Arena', 'A scrap-metal cage colosseum.', 102]],
    hooks: [
      ['Past a shack wedged in the hall, the heat climbs and guinea-pig-looking things start dive-bombing.', 95],
      ['An eight-sided cage with a sign: “Survive one round and win big!”', 95],
      ['A tourist guidebook with a big X marked “dig here.”', 95]],
    arcs: [
      { t: 'Dingo Patrol', x: 'Cocaine Kobolds riding Danger Dingoes patrol the edge of the Neighborhood, carrying gold, Dingo pelts and marked vials.', p: 95 },
      { t: 'Angel Whyte’s Suitors', x: 'Angel Whyte, a stacked kangaroo, entertains suitors at a service station. Show interest and she may take a liking.', g: 'Angel Whyte', p: 95 },
      { t: 'Huey’s Lettuce Trick', x: 'Crawler Huey J. sings while pounding Whambats he tricked into smashing into a floor painted like lettuce.', g: 'Huey J.', p: 95 }] },
    'dungeon-mall': { b: 'Toolkit', zones: [
      ['ADHypermarket', 'The main drag: flashing signs and overfull aisles.', 111],
      ['The Last Food Court Standing', 'The mall’s power junction is sealed in the subbasement here.', 111],
      ['Rev-Up Retention Vaults', 'A maze of identical storage sheds.', 112],
      ['Commons', 'Playground equipment, benches, and worse.', 113]],
    hooks: [
      ['A headless mannequin in a six-seasons-old outfit stands in a big-brand storefront.', 105],
      ['Flickering light around a corner leads through a broken wall into the Commons.', 105],
      ['Burnt grease and sour soda under a neon sign: The Last Food Court Standing.', 105]],
    arcs: [
      { t: 'Rollback to Oblivion', x: 'Janis, a Pickmee, warns that the Rev-Up Empire pushed a catastrophic update through the ADHypermarket. This one leads to the Boss.', g: 'Janis', z: 'ADHypermarket', p: 105 },
      { t: 'Five-Second Rule Feud', x: 'In the food court, Smombies trapped behind an Endless Refill trap dissolve rather than look up from their screens, and Brindle Grubs gather.', z: 'The Last Food Court Standing', p: 105 },
      { t: 'Retention Bonus', x: 'A Pickmee cell is pinned down in the storage vaults by Clurichaun consultants riding battery-powered plush animals.', z: 'Rev-Up Retention Vaults', p: 105 }] },
    'mind-maze': { b: 'Toolkit', zones: [
      ['Stream of Consciousness', 'An oily river, the maze’s only constant and the quickest way through.', 122],
      ['Cracking Erudite Foundation', 'Halls of learning from across space and time.', 122],
      ['The Mind Slurry', 'Sweating walls and a smothering mist.', 123],
      ['Nightmare Circuit', 'Streets laid out like a marathon course, blocked at every turn.', 123]],
    hooks: [
      ['A big glimmering pearl rolls out of an alley. Whoever grabs for it gets a sudden stabbing headache.', 117],
      ['Signs to the next saferoom get vaguer and start contradicting each other.', 117],
      ['A shared nightmare of floating brains in endless corridors, and they wake up somewhere else.', 117],
      ['One building in the maze was a crawler’s old apartment complex, and their light is on.', 117]],
    arcs: [
      { t: 'The Lost Notebook', x: 'Crawler Kamonrat N. has beaten the Mind Maze before and wrote down the exit puzzle, then lost the notebook.', g: 'Kamonrat N.', p: 117 },
      { t: 'The Library of Answers', x: 'Rumor says a library somewhere in the maze answers every question and every puzzle.', p: 117 },
      { t: 'Lost to the Fog', x: 'A crawler the party met before is losing themself to the Thought Fog and turning into a Lost Soul.', p: 117 }] },
    'passive-aggressive-perception': { b: 'Toolkit', zones: [
      ['The corridor', 'Where the Bugaboos grab Spit and Spat.', 132],
      ['Harvest pens', 'Where the Bugaboo Socket-Pickers work.', 133],
      ['The Goblin encampment', 'The last Goblin survivors.', 133],
      ['Stiggy’s security hub', 'A stadium of cameras and monitors, all aimed inward.', 134]],
    hooks: [
      ['Bugaboos are dragging off two Goblins, Spit and Spat, who yell for help. Rescued, they point out a Screye Camera.', 127],
      ['A Screye Camera watches the saferoom door. Next time out, Bugaboos attack with Stiggy’s written orders to collect crawler eyes.', 127]],
    quest: { title: 'Passive (Aggressive) Perception', official: 'test',
      goal: 'Stiggy watches everything through his cameras while his Bugaboos snatch Goblins. Put a stop to it.',
      how: 'Quests aren’t usually offered this early, but the System AI tests its Quest system now and then (Toolkit p.127).',
      box: { tier: 'Silver', type: 'Quest', p: 127 }, levels: 1,
      stages: [
        ['Goblin-Napped!', 'Save Spit and Spat from a Screye Drone and a Bugaboo patrol.', 132],
        ['I Need an Eyeball…', 'Track down a Bugaboo Socket-Picker, at a harvest pen or by making Stiggy send one.', 133],
        ['Why Can’t We Be Friends?', 'A Screye Drone approaches a lone crawler with an offer.', 133],
        ['Opening the Iris', 'Use the eye and the slab to break into Stiggy’s network.', 134]],
      boss: ['Stiggy’s security hub, a football stadium studded with cameras.', 134] } },

    // ---------------- Third Floor: the Over City ----------------
    heavensworth: { b: 'Core', zones: [
      ['Gilded Feathers', 'Townhouses, shops and smithies on wide, inviting streets.', 338],
      ['Skyward Sanctum', 'The old temple district, now an eclectic ruin.', 339],
      ['The Roosts', 'Skyfowl homes built for fliers. Groundbound folk are looked down on.', 339],
      ['Fallen Watch', 'Ruins of the old watch station and prison.', 340]],
    hooks: [
      ['Bouncers throw a drunk Grulke named Steve out of a beer hall. He keeps muttering that “he’s still there.”', 332],
      ['A ruined floor gives way and drops the crawlers into a hardware store basement with a birdcage and a freshly dismembered City Elf.', 332]],
    arcs: [
      { t: 'Toads and Zealots', x: 'The Grulke are brutally stamping out the City Elves’ worship. Stay out of it and the Grulke share warnings; help the Elves and they share a patrol schedule and a tip about the “angel” guarding the old prison.', z: 'Fallen Watch', p: 332 },
      { t: 'Annie’s Heist', x: 'Crawler Annie is frozen in a stasis field mid-theft in the Agento Lodge, and Village Guards are coming. Free her and the guards hunt you too, but she joins up with documents about the Boss.', g: 'Annie Hariston', z: 'Gilded Feathers', p: 332 },
      { t: 'The Oversized Lift', x: 'A Dwarf installed a huge, reinforced lift for a Skyfowl magistrate whose home is furnished for something much bigger, and people keep vanishing near Alecturis’ house.', g: 'Margit Winchgrinder', z: 'The Roosts', p: 332 }] },
    'noir-town': { b: 'Core', zones: [
      ['Skid Row', 'Rotting shotgun houses and tenements.', 350],
      ['High Town Gables', 'Mansions, pools and movie stars.', 350],
      ['The Red-Light District', 'Neon, rain and sleaze.', 351],
      ['The Docks', 'Fog, horns, and shipping, legal or not.', 352]],
    hooks: [
      ['An NPC elsewhere wants the Maltese Falcon found in Noir Town, and will pay in upgrades, tips, maybe a map.', 344],
      ['A jazz crawler swears the best tunes are in Noir Town, and that learning them can put Mobs in a trance.', 344],
      ['Crawlers warn about the Divider, a giant sea-monster Boss with a legendary body count.', 344]],
    arcs: [
      { t: 'The Maltese Falcon', x: 'Everyone in Noir Town is after the solid-gold Falcon, and they will betray and kill each other for it. Zoe Salt is part of the plot. Hide it wherever you like.', g: 'Zoe Salt', p: 344 },
      { t: 'The Politician’s Daughter', x: 'Fiona, a local politician’s daughter, is partying with unsavory people underground. The dungeon makes bringing her home to High Town Gables a Quest.', z: 'High Town Gables', p: 344 },
      { t: 'Bodyguard', x: 'A celebrity crawler in denial wants bodyguards, and knows something the party needs.', p: 344 }] },
    'ruined-snowtime': { b: 'Core', zones: [
      ['Redbrick Village', 'A High Elf town of handmade brick, with idols to the Crimson Lord.', 362],
      ['Frosted Fastness', 'Hills and stairs climbing to a promontory over the floor.', 363],
      ['Snowy Swamp', 'Low ground, water, and trees.', 363],
      ['Frozen Foothills', 'Rolling hills, reached only through the swamp or the Fastness.', 364]],
    hooks: [
      ['City Elves in festive uniforms jeer at a High Elf “Mr. Fancypants.” He offers to take the crawlers home if they help.', 356],
      ['Screaming heads fly between the crawlers and a lit village, while nearby another crawler roasts dinner over a fire.', 356]],
    arcs: [
      { t: 'The Merry Militia', x: 'City Elves broke away from the 201st to follow Big Daddy Nick, a survivalist sure that the Oak Fell is coming.', p: 356 },
      { t: 'The Stolen Cutting', x: 'Someone stole Redbrick Village’s World Tree cutting, which kept undead and wild animals out.', z: 'Redbrick Village', p: 356 },
      { t: 'Where’s Betty-Lou?', x: 'The mayor’s adopted daughter vanished with the cutting. He is sliding back into the monster he used to be, and may need putting down if she isn’t found.', z: 'Redbrick Village', p: 356, box: { tier: 'Gold', type: 'Quest', p: 361, note: 'Reuniting them earns a Gold Beguiler Box, or a Gold Quest Box if it’s an official Quest.' } }] },
    'the-necropolis': { b: 'Core', zones: [
      ['Procession Way', 'The main road that linked every cemetery.', 373],
      ['Aldgrave Manor', 'A black-stone gothic manor on a hill.', 374],
      ['Bone Bramble', 'A ruin of a dozen graveyards of the once-notable.', 375],
      ['Lamentation Station', 'Clan Boltcrank’s fortified labs and workshops.', 375]],
    hooks: [
      ['Shambling Berserkers swarm the crawlers until a hearse full of Hobgoblins rolls up to save them.', 368],
      ['A Hobgoblin funeral procession arrives, and Under Tucker asks the crawlers to guard the undertakers on the way home.', 368],
      ['Ruin Flockers stampede through camp and snag a prized possession, while the Dispenser glides overhead.', 368]],
    arcs: [
      { t: 'Three Families', x: 'Under Tucker Mournewick asks the crawlers to broker a truce between the Mournewicks, Boltcranks and Aldgraves at their coming meeting.', g: 'Under Tucker Mournewick', p: 368 },
      { t: 'Taken to the Dispenser', x: 'Shambling Berserkers have started dragging crawlers, NPCs and Mobs off to the Dispenser’s lair. No one comes back.', p: 368 },
      { t: 'The Last Ride', x: 'Dr. Bartleby Boltcrank needs a hearse guarded deep into the Necropolis, to a family crypt full of traps.', g: 'Dr. Bartleby Boltcrank', p: 368 }] },
    'hate-high': { b: 'Core', zones: [
      ['The cliques', 'Every clique wants something.', 386],
      ['Teacher’s Lounge', 'Neutral teachers hiding from the clique war.', 386],
      ['Student Academic Resource Center', 'Halls of locks and the copy machine.', 387],
      ['The library', 'A labyrinth of shelves with a hidden room.', 387]],
    hooks: [
      ['After the crawlers take out a nasty Boss, Bad Idea Jeans offers them a chance to “clean up a bit of a mess”: going undercover in high school.', 380],
      ['Teachers here can supposedly tutor a crawler in Skills or offer upgrades, which the AI uses to sell the Quest.', 380]],
    quest: { title: 'Hate High', official: true,
      goal: 'Go undercover as seniors, work the cliques, find who’s behind the cheating scandal, and take down the Boss.',
      how: 'Bad Idea Jeans gets the crawlers in with fake IDs, cameras rolling (Core p.380).',
      stages: [
        ['Homecoming', 'Mix and mingle with the cliques to learn who knows what.', 386],
        ['Teacher’s Lounge', 'The teachers will talk about the stolen answer keys. Anyone who leaves the lounge gets killed.', 386],
        ['The Student Academic Resource Center', 'Get through the halls of locks to the copy machine and the code behind the copies.', 387],
        ['Library Learning', 'Deep in the library’s maze of shelves is a hidden room.', 387]] } },
    'most-fowl-murder': { b: 'Core', zones: [
      ['The body', 'In the ruins, with City Elves demanding blood.', 396],
      ['Broadside', 'A treehouse Skyfowl settlement that welcomes you a little too warmly.', 397],
      ['Peregrin’s Perch', 'A settlement on a giant rock; flightless Races live halfway up.', 398],
      ['Hangman', 'A mobile Skyfowl camp of tents and giant birdhouses, deep in the ruins.', 398]],
    hooks: [
      ['Black-clad Skyfowl stand around one of their dead, with City Elves sobbing nearby. The Skyfowl ask if the crawlers saw anything.', 390],
      ['A scream in the ruins, and the crawlers end up standing over a dying Skyfowl who begs them for help.', 390]],
    quest: { title: 'Most Fowl Murder', official: true,
      goal: 'The crawlers are the prime suspects in a Skyfowl murder. Find the real killer and clear their names.',
      how: 'The AI announces it with the body at their feet (Core p.390).',
      box: { tier: 'Platinum', type: 'Quest', p: 390 },
      stages: [
        ['The Body', 'Blood on their hands, City Elves demanding their death, and Crowcorps asking questions.', 396],
        ['Broadside', 'Welcomed with open wings, food and wine. It isn’t what it seems.', 397],
        ['Peregrin’s Perch', 'One rope ladder up to where the flightless live.', 398],
        ['Hangman', 'A Skyfowl settlement unlike the others, away in the ruins.', 398]] } },
    'a-shelf-on-an-elf': { b: 'Core', zones: [
      ['The warehouse', 'A half-rebuilt warehouse topped with a giant welded cupcake.', 407],
      ['The lake', 'Where Keeble lost the blue marble.', 408],
      ['The ruins', 'Where parkour-tagging teenagers trampled him and the red one went missing.', 408],
      ['The marketplace', 'Where the green one was pawned.', 409]],
    hooks: [
      ['Keeble, an Elf in cosplay-grade armor, is pinned under a fallen shelf while Scolopendrini close in. Any noise might bring Helga Elfcrusher.', 402],
      ['The Unfound Ones of the 404th Legion haul glowing “marbles” through flooded streets, shouting warnings about a tyrant named Keeble.', 402]],
    quest: { title: 'A Shelf on an Elf', official: true,
      goal: 'Keeble wants his lost “marbles” (Soul Crystals) back from the Sewer-Lakes, the ruined districts, and wherever else they rolled.',
      how: 'The AI hands it over when the crawlers rescue Keeble (Core p.402).',
      box: { tier: 'Silver', type: 'Quest', p: 402 },
      stages: [
        ['Ruins', 'Follow the panicked voice to the warehouse and get Keeble out from under the shelf.', 407],
        ['The Blue Crystal', 'It sank in a nearby lake. Keeble can lead you there, not down.', 408],
        ['The Red Crystal', 'Lost in the ruins when teenagers playing “parkour tag” trampled him.', 408],
        ['The Green Crystal', 'Stolen, stashed in the market, found, and pawned.', 409]] } },
    'the-show-must-go-on': { b: 'Core', zones: [
      ['The Neighborhood', 'Circus flyers everywhere, for a show that’s been “in town for the weekend” for centuries.', 418],
      ['The streets at night', 'Stilt Clowns and Fat Clowns hunting strays.', 419],
      ['The circus grounds', 'Traps, games, and a once-wonderful carnival gone sour.', 420],
      ['The Big Top', 'The talent competition, and Grimaldi.', 420]],
    hooks: [
      ['Former Circus Lemurs pelt the crawlers with knives and drive them toward the circus. Any of them might carry a Big Top Ticket, which starts the Quest.', 412],
      ['Tsarina Signet is lounging in the crawlers’ saferoom when they wake, offering a tattoo to anyone who’ll be her ally.', 412],
      ['A stilt clown kidnaps an NPC the crawlers know, to make them a permanent member of the circus.', 412]],
    quest: { title: 'The Show Must Go On', official: true,
      goal: 'Discover the secrets of the rotting circus and close the curtain for good.',
      how: 'The AI announces it, usually when a crawler picks up a Big Top Ticket (Core p.412).',
      box: { tier: 'Gold', type: 'Quest', p: 412 },
      stages: [
        ['Come One, Come All!', 'The circus’ influence is everywhere in the Neighborhood.', 418],
        ['No Funny Business', 'At nightfall the clowns come out to eat.', 419],
        ['The Greatest Show Unearthed', 'The circus grounds: traps, games, and its sorry state.', 420],
        ['Curtain Call', 'Enter the talent show or assist other crawlers to get close enough to Grimaldi.', 420]] } },

    // ---------------- Fourth Floor: the Iron Tangle ----------------
    'training-day': { b: 'Core', zones: [
      ['Engine car', 'A Mantaur engineer drives every colored line from the first car. Their key only works on their own line.', 429],
      ['Employee cars', 'The fifth, tenth and fifteenth cars: break room, luggage, janitorial.', 429],
      ['Passenger cars', 'Mobs board in groups and ride exactly five stops.', 429],
      ['Station platform', 'Where Mobs get on and off, and nobody misses their stop on purpose.', 429]],
    hooks: [
      ['Total darkness, a rattle of wood and metal underfoot, then thunder and an endless roar.', 428],
      ['A flashing red light shows huge shapes in the dark, one blink at a time.', 428],
      ['A train appears in total silence: warm light, plush seats, no engine noise at all.', 428],
      ['Train after train blasts past without stopping, while something growls closer and closer.', 428],
      ['A dying steam train arrives dripping blood, and something invisible breathes on your neck.', 428]],
    arcs: [
      { t: 'Rambling Rumbler', x: 'Mobs board and fight to the death or until their stop. The crawlers have five stops to survive or win.', z: 'Passenger cars', p: 429 },
      { t: 'Puzzle Boxcar', x: 'The doors seal and an alarm warns: ten stops to derailment. Or the train carries a treasure, or the goal is simply to derail it.', p: 429 }] },
    'chartreuse-line': { b: 'Core', zones: [
      ['Kjol Station', 'The only part of the line the showrunners finished.', 449],
      ['Construction Zone', 'Construction everywhere.', 450],
      ['Broad Beard Express', 'The one train on the line with a name.', 450],
      ['Switching Yard', 'Cut off from the rest of the Tangle by showrunner negligence.', 451]],
    hooks: [
      ['A dwarven crew sings while laying rails beside an idle steam drilling rig.', 444],
      ['Mobs gamble with bone dice on a new platform, guarding sleeping workers, and one of them spots the crawlers.', 444],
      ['A lone Dwarf with foam in her beard, a stein and a well-used pickax comes down the tunnel.', 444]],
    arcs: [
      { t: 'The Vinegar Temple', x: 'A cave-in opens a hidden temple of Ysalte, the Vinegar Bitch. Her influence spreads down the line and the Dwarves fall apart.', p: 444 },
      { t: 'Off the Plans', x: 'The repair Dwarves dig their own line with no regard for anyone’s plans, and their tunneling rig has punched straight through into somewhere it shouldn’t be.', p: 444 }] },
    'the-conga-line': { b: 'Core', zones: [
      ['Party Down', 'Three party buses linked like an articulated bus.', 460],
      ['Big Little Reveals', 'Four groups aboard with secret fears Penthos wants to use.', 462],
      ['Mage With a Plan', 'Penthos, disguised in Hot Toddy’s polycule, waits to strike.', 462],
      ['Boiling Point', 'The party’s water is coming from the boiler’s cooling line.', 462]],
    hooks: [
      ['A party train pulls in: strobe lights, bass, and every dot on the minimap white.', 456],
      ['Totally Ken, a Mantaur, bursts out of the engine car: “She’s giving birth! Please help!” He swears by Grull not to hurt them.', 456]],
    arcs: [
      { t: 'Friendship’s Worn Paths', x: 'Hot Toddy is having babies, and her work husbands and wives are over the moon.', g: 'Pebbles', p: 456 },
      { t: 'Mage-Level Marketing', x: 'Penthos, an emotion-twisting middle manager, is smuggling Rev-Up Amazing Cure-All shots aboard for the Krakarens.', p: 456 },
      { t: 'Sabotage!', x: 'The War Mage diverted the boiler’s water to kiddie pools and water balloons. Restore it before the engine overheats and derails the line.', z: 'Boiling Point', p: 456 }] },
    'ghostlight-station': { b: 'Core', zones: [
      ['Ghostlight Station', 'An old three-story hotel turned station.', 472],
      ['Sandstone Line', 'A modern subway with English signs.', 473],
      ['The Foxville Grapeshot', 'A cold derelict steam train behind the station.', 474],
      ['Service Tunnels', 'Dark, narrow halls behind a side door.', 474]],
    hooks: [
      ['Smoke and burned flesh. A train pulls in, shadows move, and something the crawlers carry floats toward a door.', 468],
      ['Kaybra, the Dwarf who runs the hotel bar, quietly asks for help finding Chuck, the local Grease Gremlin.', 468],
      ['A Moderate group of Gray Cornets blocks the station market. Want to shop? Deal with them.', 468]],
    arcs: [
      { t: 'The Haunting', x: 'Ghostlight is haunted. Vendors whisper about a ghost in the Service Tunnels, and good treasure down there.', z: 'Service Tunnels', p: 468 },
      { t: 'John the Engineer', x: 'A drunk old Dwarf engineer on the Sandstone Line reminisces about his mentor John, steamed alive by a faulty boiler.', z: 'Sandstone Line', p: 468 }] },
    'junkyard-jumble': { b: 'Core', zones: [
      ['Outer Platform Junction', 'The arrival platform and switching junction.', 483],
      ['Dropworks', 'Gantries plunging down into the station.', 484],
      ['Grease Gremlin Enclave', 'Workshops and parts cages.', 485],
      ['Factory Line', 'The Disassembly Line and Construct Assembly Bay.', 485]],
    hooks: [
      ['The train stops at the maintenance station. Railcar debris blocks the track past the switching junction.', 478],
      ['Rumor of a master artificer who can repair anything and build from scrap.', 478]],
    arcs: [
      { t: 'Frankie’s Escort', x: 'Frankie, chased by a Harvester, trades information (like the clearing arm’s missing part) for an escort to the Grease Gremlin Enclave.', g: 'Frankie', z: 'Outer Platform Junction', p: 478 },
      { t: 'Walkout', x: 'Workers under Supervisor Henrique are terrified. Get them to walk off the job and they hand over signal dampeners that confuse Harvesters.', g: 'Henrique', z: 'Dropworks', p: 478 },
      { t: 'Gus on the Line', x: 'Crawler Gus is shackled to the Disassembly Line, about to become scrap.', g: 'Gustav “Gus” Johannson', z: 'Factory Line', p: 478 }] },
    'tunnels-of-tiamat': { b: 'Core', zones: [
      ['Mudge-Filled Station', 'An abandoned station taken over by Cave Mudges.', 494],
      ['Mudge Caves', 'The Mudges’ wrecked old home.', 496],
      ['Drake Caverns', 'Big, plain caverns full of Drakes.', 496],
      ['Temple of Tiamat', 'A dark underground lake in a vast cavern.', 496]],
    hooks: [
      ['The best trap store on the floor is here: closed, locked, booby-trapped, in a station full of Cave Mudges.', 490],
      ['A rough tunnel leads straight to the underground lake and the Temple of Tiamat.', 490],
      ['Penelope, a sad mole who deals potions, offers a discount for a captured Drake Bitch.', 490]],
    arcs: [
      { t: 'Overrun', x: 'An Overwhelming number of Cave Mudges have already killed crawlers at the station. One survivor, Declan, has the terminal Ripped in Half Debuff.', z: 'Mudge-Filled Station', p: 490 },
      { t: 'Free the Duck King', x: 'Aadhya asks for help freeing Tiamat’s imprisoned child, King Ghiduckrah. A goddess’s favor is on the table.', g: 'Aadhya Ghosh', z: 'Temple of Tiamat', p: 490 }] },
    'all-revved-up': { b: 'Core', zones: [
      ['The station', 'Flooded with eager Clurichaun Aspirants.', 505],
      ['Seminar cars', 'Self-help seminars and team-building.', 506],
      ['The Harmacy', 'Woodrow’s refrigerated lab car.', 507]],
    hooks: [
      ['Rev-Up recruitment ads cover the stations: riches, experimental substances, camaraderie.', 500],
      ['Someone the crawlers know boarded the Cerulean Star looking for medical supplies and went missing.', 500]],
    quest: { title: 'All Revved Up with No Place to Go', official: true,
      goal: 'The Cerulean Star is a rolling pyramid scheme. Get aboard, get through it, and see what’s really being sold.',
      how: 'The AI announces it (Core p.500).',
      box: { tier: 'Gold', type: 'Quest', p: 500, note: 'The book calls it a Gold Consultants Box, a Quest Box.' },
      stages: [
        ['All Aboard!', 'A station flooded with eager Clurichaun Aspirants, all marked as non-combatants.', 505],
        ['Train of Fools', 'The Boss Babe Battle Badge opens the rest of the train: seminars and team-building.', 506],
        ['Welcome to the Harmacy', 'Woodrow’s lab car, where he poisons the Cure-All shots.', 507]] } },
    'fuschia-line-fever': { b: 'Core', zones: [
      ['The Trash Prophet’s station', 'Where the Quest begins.', 516],
      ['Tape Head turf', 'Where the Blessed Cassette Tape is fought over.', 517],
      ['Grand Central', 'Ruined and partly flooded.', 518],
      ['The Lobes’ hideout', 'Where they hold the Prez.', 519]],
    hooks: [
      ['After the crawlers find cassette tapes in some Misc. Junk, Tape Head Mobs of rising strength attack, demanding the tapes.', 510],
      ['A shopkeeper points them to vending machines with 1980s prices.', 510],
      ['A Lobe hires them to help his cousin’s cousin marry into the rival Gristle Gang, for cash and Lobe Ganger Pass Tattoos.', 510],
      ['Rumor of a Blessed Cassette Tape recorded by Elvis and Sid Vicious.', 510]],
    quest: { title: 'Seek the Holy Grail (Fuschia Line Fever)', official: true,
      goal: 'The Trash Prophet sends the crawlers for the Atomic Grail, to deliver to the Prez.',
      how: 'The AI announces it (Core p.510).',
      box: { tier: 'Gold', type: 'Quest', p: 510, note: 'Delivering the Atomic Grail to the Prez upgrades it to Platinum (p.516).' },
      stages: [
        ['Trash Prophet', 'It starts with the blind Trash Prophet.', 516],
        ['The Blessed Cassette Tape', 'Everyone wants the tape, for very different reasons.', 517],
        ['Atomic Grail', 'Grand Central, ruined and partly flooded.', 518],
        ['The Prez', 'The Lobes hold the Prez and will kill him in ten hours.', 519]] } },

    // ---------------- Fifth Floor: the Bubbles ----------------
    'backyard-blitz': { b: 'Core', quad: 'Land', castle: 'The Rat King’s Sandcastle', zones: [
      ['Grass Jungle', 'Grass and clover stalks tower overhead.', 532],
      ['Sandbox Desert', 'Low dunes with plastic toys sticking out.', 532],
      ['Puddle Lake', 'A wide puddle fed by a garden hose.', 533],
      ['Gerbil Kingdom', 'A Gerbil colony beside a ripped-open wire cage.', 533]],
    hooks: [
      ['Everything grows huge: grass like skyscrapers, toy soldiers like monuments, bugs twice their size.', 526],
      ['Skyfowl crawler Erik is stuck in a spiderweb high off the ground. He hasn’t seen the spider.', 526],
      ['Maia, a Hobgoblin crawler, rides a bucking ladybug overhead and gets thrown.', 526]],
    arcs: [
      { t: 'Ladybug Rodeo', x: 'Join Maia’s ladybug rodeo for Bug Juice and a way into a hidden aphid colony, where a dead crawler carries a crayon map.', g: 'Maia (a crawler)', z: 'Grass Jungle', p: 526 },
      { t: 'Gerbil Raiders', x: 'Gerbil Raiders stole Jeremy the Jerboa Trader’s goods and headed for their kingdom.', g: 'Jeremy', z: 'Sandbox Desert', p: 526 },
      { t: 'Puddle Crossing', x: 'Water snakes hunt the banks, and a couple of Grulke need their tadpoles escorted to safety.', z: 'Puddle Lake', p: 526 }] },
    'city-of-aculeus': { b: 'Core', quad: 'Land', castle: 'The top of Girtablullu’s Ziggurat', zones: [
      ['Desert Wastes', 'Tall dunes, blazing sun and sandstorms.', 543],
      ['Buried Tombs', 'Tombs of a forgotten civilization just under the sand.', 544],
      ['City of Aculeus', 'Narrow streets, crowds and mismatched buildings.', 544],
      ['Ziggurat', 'The opulent step pyramid that runs the city.', 545]],
    hooks: [
      ['Punk band the Piss Urchins plays an impromptu show. Punks and Bootlickers both want them off the stage.', 538],
      ['The Hidden Market: more vendors than anywhere in the dungeon, with treasures to buy and requests to fill.', 538]],
    arcs: [
      { t: 'Riot’s Revolution', x: 'Riot, a Pazuzu, introduces them to her people, hoping they’ll help topple the regime.', p: 538 },
      { t: 'Tomb Maps', x: 'Zenzo the Razor Fox says the Buried Tombs often hold old maps. One might show a secret passage.', g: 'Zenzo', z: 'Buried Tombs', p: 538 }] },
    'howling-winds': { b: 'Core', quad: 'Air', castle: 'The Elven Camp', zones: [
      ['Upper Montane', 'Greener trees and bigger canopies, Pterolykos territory.', 554],
      ['Lower Montane', 'Shorter trees and a higher canopy.', 555],
      ['Wolfwind Village', 'Tucked safely under the canopy.', 555],
      ['Elven Camp', 'A clear-cut construction camp against the cliff.', 556]],
    hooks: [
      ['The crawlers stand at the edge of a cliff with a huge drop, a forest of low, wide trees behind them.', 550],
      ['Ash, old moss and rain. A forest slopes down to a far-off cliff.', 550]],
    arcs: [
      { t: 'False Angels', x: 'The City Elves are cutting down the forest to catch the Pterolykos, whom they call false angels.', p: 550 },
      { t: 'Elder Silkpaw’s Legacy', x: 'Elder Silkpaw wants to do something good for his people before he dies.', g: 'Elder Silkpaw', z: 'Wolfwind Village', p: 550 },
      { t: 'The Helping Hand', x: 'A crawler party is helping the City Elves, convinced the Pterolykos are hiding the castle and the stairwell. Both of them have doubts.', z: 'Elven Camp', p: 550 }] },
    'midnight-city': { b: 'Core', quad: 'Subterranean', castle: 'Kesla’s Throne Room in the Cathedral’s dungeon', zones: [
      ['Igneous Encampment', 'A cavern lit faint blue at the end of sandstone tunnels.', 564],
      ['Outer Streets', 'Broken cobblestones and abandoned houses.', 564],
      ['Dead Center', 'Downtown, under the bulk of the Cathedral.', 566],
      ['Cathedral', 'Shadowed halls, defaced altars, broken stained glass.', 566]],
    hooks: [
      ['Rumor: Night Elves in a cavern city perfected a weapon mod that burns undead on contact.', 560],
      ['Pet Ghasts charge, stop short, hiss, and flee back the way they came.', 560]],
    arcs: [
      { t: 'Basalthea’s Satchel', x: 'A Vampire broke his fangs on Basalthea’s stone skin and stole her satchel. She wants it back.', g: 'Basalthea', z: 'Igneous Encampment', p: 560 },
      { t: 'Prove It', x: 'Free Seluna from the rubble and she vouches for you with the Vampire Hunters, who demand proof you aren’t Vampires.', z: 'Dead Center', p: 560 },
      { t: 'The Countess’ Pendant', x: 'Martinus offers to betray Countess Kesla if the party brings him her pendant.', z: 'Cathedral', p: 560 }] },
    'ocean-explosion': { b: 'Core', quad: 'Sea', castle: 'Unbound Will’s Lightless Cavern', zones: [
      ['Borderlands', 'Shoreline, shallows and sea caves.', 575],
      ['Minefield', 'Thousands of naval mines from every era.', 576],
      ['The Flotilla', 'Wrecked ships and platforms tied together.', 576],
      ['Kelp Farms', 'Farms inside massive air bubbles.', 576]],
    hooks: [
      ['A small submarine dives deeper, a light dangling beneath it and people inside.', 570],
      ['A beautiful blue glow drifts on the waves. Then the shapes under it move.', 570],
      ['A Crocodilian rambles about Captain Bustabeard Trent, a pirate who scuttled his ship somewhere here.', 570]],
    arcs: [
      { t: 'Sea Thieves', x: 'A crew of thieves in a small submarine plans to rob everyone. Thievery is still illegal at sea, with harsh penalties.', p: 570 },
      { t: 'Earl', x: 'Earl, a Half-Giant far too calm for a shark-filled minefield, is a crawler from an earlier season.', z: 'Minefield', p: 570 },
      { t: 'Bustabeard’s Hoard', x: 'Mel, a scavenger hiding on the sea floor, has a map to Captain Bustabeard Trent’s legendary hoard.', p: 570 }] },
    'screaming-sea': { b: 'Core', quad: 'Sea', castle: 'Admiral Stoma’s Galleon', zones: [
      ['Wreckwater Beach', 'Sand littered with shipwrecks, home to ex-pirates.', 586],
      ['Leviathan Tavern', 'A neutral tavern inside a dead sea monster’s ribcage.', 587],
      ['Maritime Mausoleum', 'Glass-clear water over a blue-lit graveyard.', 588],
      ['The Turn', 'Pirate ships battling each other and the Admiral’s galleon.', 588]],
    hooks: [
      ['The crawlers wake on a beach where Grulke, Crocodilian and Monk Seal Pirates party at a cabana.', 582],
      ['Two sailors whose ship ran aground argue on a deserted shore.', 582]],
    arcs: [
      { t: 'Set Sail', x: 'Fix up an abandoned ship on Wreckwater Beach, then break a Bubble Beluga blockade through pirate and jellyfish waters.', z: 'Wreckwater Beach', p: 582 },
      { t: 'Turtle Island', x: 'Pirates are stranded on a giant sea turtle’s back. Help and careful talk may win their captain to your crew.', p: 582 },
      { t: 'Maps and Grudges', x: 'Pirates sell treasure maps, hunters chase grudges, and there’s gambling everywhere.', z: 'Leviathan Tavern', p: 582 }] },
    'shaft-of-despair': { b: 'Core', quad: 'Subterranean', castle: 'The Donjon of Dolor', zones: [
      ['Nudist Villages', 'Rock platforms and narrow walkways at the top of the Shaft.', 597],
      ['The Pudding Pits', 'A plain of pudding on top of the Warding Weave.', 598],
      ['Under the Warding Weave', 'Spider City, woven from webs.', 598],
      ['Noxavel and the Donjon of Dolor', 'Utter darkness that puts out every light.', 598]],
    hooks: [
      ['The crawlers arrive in the middle of a Nude Glaber amputation festival.', 592],
      ['They surface from a pool of pudding to a welcome from Pudding Pals.', 592],
      ['If the AI is annoyed with them, it drops them straight into Noxavel.', 592]],
    arcs: [
      { t: 'Ceqob’s Invitation', x: 'Ceqob, an Arachnid Grappler, invites the crawlers to Spider City.', g: 'Ceqob', p: 592 },
      { t: 'Queen Joro’s Scepter', x: 'Without the lost Scepter, the Warding Weave fails and Spider City drowns in pudding.', g: 'Queen Joro', z: 'Under the Warding Weave', p: 592 },
      { t: 'Szykalli', x: 'In Noxavel, Szykalli hangs in a web cocoon. She knows where the Scepter is.', z: 'Noxavel and the Donjon of Dolor', p: 592 },
      { t: 'The Scepter’s Price', x: 'The Scepter can destroy the Weave and drown Kensington in pudding, along with every Arachnid in Spider City.', p: 592 }] },
    'tundra-rumble': { b: 'Core', quad: 'Air', castle: 'The old ice-breaker ship in the Snow Fields', zones: [
      ['The Last Resort', 'The Frost Maidens’ place.', 606],
      ['Gnome Academy', 'Blimps lashed together above the clouds.', 607],
      ['Cloud Home', 'Homes carved into the mountain.', 608],
      ['Snow Fields', 'Weather, traps and bomb drops.', 608]],
    hooks: [
      ['A Frost Maiden lies bleeding and reaches out. When her fingers touch, she grins.', 602],
      ['A gnomish plane lies smoking, and the ground starts to shake and crack.', 602]],
    arcs: [
      { t: 'The Snow Shifter', x: 'Something called the Snow Shifter hunts the Skyfowl, the Dirigible Gnomes and the Frost Maidens alike.', p: 602 },
      { t: 'The Kidnapped General', x: 'The Dirigible Gnomes hold a Skyfowl general hostage over what they know about the Snow Shifter.', z: 'Gnome Academy', p: 602 },
      { t: 'Diana’s Contract', x: 'Diana, a maverick Dirigible Gnome, wants Braen dead for her own safety.', p: 602 }] },
    'lutin-plunder': { b: 'Core', quad: 'Land', quadHouse: true, castle: 'The Great Domed Temple', zones: [
      ['Zhaton', 'Cypress-tree homes over the swamp.', 617],
      ['The swamp', 'Crocodilians below, bounty hunters everywhere.', 617],
      ['The Crocodilian castle', 'Gaudy and gold. King LaClaw holds court.', 617],
      ['The domed temple', 'A geodesic sphere over the village.', 618]],
    hooks: [
      ['A tall figure in a fancy hat bows to the Chosen One across the swamp and warns that not everyone will be glad to see them.', 612],
      ['Children see the Chosen One’s golden glow and run, calling them liars.', 612],
      ['A young, intense Lutin appears out of nowhere to check a wounded crawler.', 612]],
    quest: { title: 'The Chosen One of Shafted Destiny (Lutin Plunder)', official: true,
      goal: 'Marked as a Chosen One the moment they step into Zhaton, the crawlers are told to find the Staff of Smacking in the domed temple. The village leaders want them kept out.',
      how: 'The first crawler into the village gets it, and a golden glow that lasts until it’s done or they die (Core p.612).',
      box: { tier: 'Silver', type: 'Quest', p: 612 },
      stages: [
        ['Warm Welcome', 'The Lutin priest offers to heal wounds for a few gold.', 617],
        ['The Hunt', 'Crocodilian Clawpads and Lutin Bounty Hunters close in; villagers think the Chosen One is evil.', 617],
        ['Castle Confrontation', 'King LaClaw, a smooth talker, lets them in to talk.', 617],
        ['Temple Run', 'With every key, into the temple to face the truth.', 618]] } },
    'toxic-positivity-protocol': { b: 'Core', quad: 'Air', castle: 'Whisper’s Castle', zones: [
      ['The plaza', 'Where emo concerts break out.', 628],
      ['Under the storm', 'Where Whisper comes down on her skateboard.', 629],
      ['The skies', 'The way up to the castle in the clouds.', 629],
      ['Whisper’s Castle', 'A maze of wings, one for each color.', 630]],
    hooks: [
      ['Rainbow Sprites mob an emo Ursine band called The Bleak in the middle of a song.', 622],
      ['Sprites blast the crawlers with color for looking too drab, and an Ursine hands them a towel.', 622],
      ['A huge dragon, Cirrus, hunts the Air Quadrant and wants a friendly ear.', 622]],
    quest: { title: 'Toxic Positivity Protocol', official: true,
      goal: 'Whisper’s weaponized cheer is at war with the gloomy Ursine of The Bleak. Find out what’s really driving it.',
      how: 'The AI announces it (Core p.622).',
      box: { tier: 'Gold', type: 'Quest', p: 622 },
      stages: [
        ['Night at the Improv', 'An emo concert breaks out in the plaza.', 628],
        ['Polychromatic Storm', 'Whisper arrives, and not quietly.', 629],
        ['To the Skies!', 'Getting to Whisper means getting up to her castle.', 629],
        ['The Siege', 'A maze of rainbow wings full of Sprites and Bune Lieutenants.', 630]] } },
  };

  // Atlas: if Quests existed on the Tutorial Floors (paraphrased)
  const tutorial = {
    1: [['Find a Tutorial Guild', 'Find one and unlock the Crawler Menu.', 15], ['Kill a Mob', 'Kill something. Bonus if it’s with your feet.', 15], ['Cast a Spell', 'Cast Heal or any Spell.', 15],
      ['Use a Weapon', 'Deal damage with a weapon for the first time.', 15], ['Defeat a Boss', 'Find a Boss, then kill it for a bigger prize.', 15], ['It’s Party Time!', 'Form an official party.', 15]],
    2: [['Defying Grabbity', 'Escape the grasp of a Mob or Boss.', 18], ['Trick a Mob', 'Trick a Mob into letting you go, giving you something valuable, or betraying its own. Better reward on a Boss.', 18],
      ['Solo-Leveling', 'Kill ten Mobs alone with no help at all. Bonus for soloing a Boss and living.', 19]],
  };

  /* ---------- Map-only locations (not Neighborhoods) ----------
   * area: the Encounter place to roll in; safe: no Mobs here */
  const fixed = {
    1: [
      { id: 'stairs', name: 'Stairwell', kind: 'Stairwell', text: 'The only reliable way down. Found through Quests, Bosses, or dumb luck.', ref: 'Atlas p.11', stairs: true },
      { id: 'safe', name: 'Saferoom', kind: 'Saferoom', text: 'Bopca food, rented beds, recap screens. Three strikes for breaking the peace.', ref: 'Atlas p.11', safe: true },
      { id: 'guild', name: 'Tutorial Guild', kind: 'Guild', text: 'Talk to the guildmaster to unlock the Crawler Menu, Health Bar, minimap and loot boxes.', ref: 'Atlas p.10', safe: true },
      { id: 'reward', name: 'Reward Room', kind: 'Reward Room', text: 'Timed choices between potions, pets and other prizes, usually after a Quest or Boss.', ref: 'Atlas p.14', safe: true },
      { id: 'borough', name: 'Ball of Swine (Borough Boss)', kind: 'Boss room', text: 'A maze of spiraling corridors around a round courtyard. The only way out is to kill the Boss.', ref: 'Atlas p.14', area: 'hallways-1' }],
    2: [
      { id: 'stairs', name: 'Stairwell', kind: 'Stairwell', text: 'The way down to Race and Class selection on the Third Floor.', ref: 'Atlas p.11', stairs: true },
      { id: 'safe', name: 'Saferoom', kind: 'Saferoom', text: 'Safe, with Bopca Protectors and recap screens. The Kobold ones serve Mana Toast.', ref: 'Atlas pp.11, 18', safe: true }],
    3: [
      { id: 'stairs', name: 'Stairwell', kind: 'Stairwell', text: 'Know your exits: finding the stairwell drives much of the action.', ref: 'Core p.265', stairs: true },
      { id: 'safe', name: 'Saferoom', kind: 'Saferoom', text: 'Where crawlers spend Stat points after leveling.', ref: 'Core p.169', safe: true },
      { id: 'liminal', name: 'Liminal spaces', kind: 'Between places', text: 'Wide access corridors and empty tunnels between Neighborhoods. Mobs rarely come here; Janitor Mobs do.', ref: 'Core p.266', area: 'any' },
      { id: 'clubs', name: 'Desperado Club / Club Vanquisher', kind: 'Club', text: 'An entrance turns up on Third Floor grinding Table 76.', ref: 'Core p.331', safe: true }],
    4: [
      { id: 'st10', name: 'Station 10: Trainyard', kind: 'Station', text: 'Train employees board here each day.', ref: 'Core p.429', area: 'training-day' },
      { id: 'safe', name: 'Full-Service Station', kind: 'Saferoom', text: 'Every prime-numbered stop has a saferoom.', ref: 'Core p.429', safe: true },
      { id: 'desperado', name: 'Desperado Club', kind: 'Club', text: 'At stops ending in 1.', ref: 'Core p.429', safe: true },
      { id: 'vanq', name: 'Club Vanquisher', kind: 'Club', text: 'At stations ending in 9.', ref: 'Core p.429', safe: true },
      { id: 'stairs', name: 'Stairwell stations', kind: 'Stairwell', text: 'Stairwells are on the colored lines at Stations 12, 24, 36, 48 and 72.', ref: 'Core p.429', stairs: true },
      { id: 'abyss', name: 'Stations 435–436: the Abyss', kind: 'End of the Line', text: 'Employees portal home from 435. At 436, trains plunge into a giant hole.', ref: 'Core p.429', area: 'training-day' }],
    5: [
      { id: 'lacuna', name: 'The Lacuna', kind: 'Between bubbles', text: 'Foggy ground below the popped bubbles. A few stray Mobs; crossing takes time.', ref: 'Core p.524', area: 'any' }],
  };

  /* ---------- Map layouts (House: schematic, not to scale) ----------
   * Grid layouts in cells: [id, column, row, short label]. The map draws them wide on a computer and turned
   * on its side (columns ↔ rows) on a phone, so no Floor needs sideways scrolling.
   * hall: corridors are [c1, r1, c2, r2]. ruin: every place joins the hub. rail: stations and lines in the
   * same cell units. bubble: the places in each quadrant. */
  const maps = {
    1: { style: 'hall', color: '#3DDC84', cols: 5, rows: 3, note: 'Hallways lit by green lichen (Atlas p.10).',
      nodes: [['goblin', 0, 0, 'Goblin'], ['bad-llama', 1, 0, 'Bad Llama'], ['guild', 2, 0, 'Tutorial Guild'], ['scatterer', 3, 0, 'Scatterer'], ['troglodyte', 4, 0, 'Troglodyte'],
        ['stairs', 0, 1, 'Stairwell'], ['bogbricks', 1, 1, 'Bogbricks'], ['hallways-1', 2, 1, 'Hallways'], ['prickly-pack-alley', 3, 1, 'Prickly Pack Alley'], ['safe', 4, 1, 'Saferoom'],
        ['reward', 0, 2, 'Reward Room'], ['serving-warrens', 1, 2, 'Serving Warrens'], ['borough', 2, 2, 'Ball of Swine'], ['webbinghoods', 3, 2, 'Webbinghoods'], ['food-is-love', 4, 2, 'Food Is Love']],
      links: [[0, 0, 4, 0], [0, 1, 4, 1], [0, 2, 4, 2], [0, 0, 0, 2], [2, 0, 2, 2], [4, 0, 4, 2]] },
    2: { style: 'hall', color: '#FF9F1C', cols: 5, rows: 3, note: 'Cinder block halls with orange lichen (Atlas p.17). Bosses can leave their rooms on this Floor (Atlas p.18).',
      nodes: [['krakaren', 0, 0, 'Krakaren'], ['arcadia', 1, 0, 'Arcadia'], ['stairs', 2, 0, 'Stairwell'], ['mind-maze', 3, 0, 'Mind Maze'], ['kobold', 4, 0, 'Kobold'],
        ['safe', 0, 1, 'Saferoom'], ['downunder-desert', 1, 1, 'Downunder Desert'], ['hallways-2', 2, 1, 'Hallways'], ['dungeon-mall', 3, 1, 'Dungeon Mall'], ['passive-aggressive-perception', 4, 1, 'Passive (Aggressive) Perception'],
        ['food-is-love', 2, 2, 'Food Is Love']],
      links: [[0, 0, 4, 0], [0, 1, 4, 1], [0, 0, 0, 1], [2, 0, 2, 2], [4, 0, 4, 1]] },
    3: { style: 'ruin', color: '#9AA8B8', cols: 4, rows: 3, hub: 'liminal', note: 'The Over City: settlements and ruins joined by liminal access corridors (Core p.266). It has days and nights (Core p.331).',
      nodes: [['heavensworth', 0, 0, 'Heavensworth'], ['most-fowl-murder', 1, 0, 'Most Fowl Murder'], ['noir-town', 2, 0, 'Noir Town'], ['clubs', 3, 0, 'Clubs'],
        ['safe', 0, 1, 'Saferoom'], ['liminal', 1, 1, 'Liminal spaces'], ['a-shelf-on-an-elf', 2, 1, 'A Shelf on an Elf'], ['stairs', 3, 1, 'Stairwell'],
        ['ruined-snowtime', 0, 2, 'Ruined Snowtime'], ['the-necropolis', 1, 2, 'The Necropolis'], ['hate-high', 2, 2, 'Hate High'], ['the-show-must-go-on', 3, 2, 'The Show Must Go On']] },
    4: { style: 'rail', note: 'The Iron Tangle: stations and train lines (Core pp.426–429). Even the novels say you don’t need to understand it.',
      rails: [
        { id: 'training-day', color: '#0098D8', label: 'Colored lines', pts: [[0, 1.6], [1.2, 0.7], [2.5, 0], [4, 0], [5.2, 1.6]], at: [3.25, 0] },
        { id: 'the-conga-line', color: '#FF4FA3', label: 'Conga Line', pts: [[0, 1.6], [2.5, 1.6], [5.2, 1.6]], at: [1.25, 1.6] },
        { id: 'fuschia-line-fever', color: '#D63AF9', label: 'Fuschia Line', pts: [[1.2, 2.8], [2.5, 1.6], [4, 0]], at: [1.85, 2.2] },
        { id: 'all-revved-up', color: '#7FD3FF', label: 'Cerulean Star', pts: [[1.2, 2.8], [3.6, 2.8], [5.2, 2.8]], at: [2.4, 2.8] },
        { id: 'chartreuse-line', color: '#9BE81A', label: 'Chartreuse Line (cut off)', pts: [[0, 3.8], [2.6, 3.8]], at: [1.3, 3.8] }],
      nodes: [['st10', 0, 1.6, 'Station 10'], ['safe', 1.2, 0.7, 'Full-Service'], ['desperado', 2.5, 0, 'Desperado Club'], ['vanq', 4, 0, 'Club Vanquisher'], ['abyss', 5.2, 1.6, 'The Abyss'],
        ['ghostlight-station', 2.5, 1.6, 'Ghostlight Station'], ['stairs', 1.2, 2.8, 'Stairwells'], ['junkyard-jumble', 3.6, 2.8, 'Junkyard Jumble'], ['tunnels-of-tiamat', 5.2, 2.8, 'Tunnels of Tiamat']],
      // Wide: label offsets where the default (below the station) would sit on a line
      wideLabel: { desperado: [0, -26, 'middle'], vanq: [0, -26, 'middle'] },
      // Phones get their own drawing in pixels (turning the wide one on its side tangles the labels)
      tall: { w: 400, h: 684,
        rails: { 'training-day': { pts: [[50, 46], [50, 156], [50, 266], [50, 376], [50, 476], [200, 566]], at: [69, 211] }, 'the-conga-line': { pts: [[50, 46], [200, 46], [200, 236], [200, 566]], at: [125, 46] },
          'fuschia-line-fever': { pts: [[330, 156], [200, 236], [50, 376]], at: [265, 196] }, 'all-revved-up': { pts: [[330, 156], [330, 316], [330, 476]], at: [330, 236] }, 'chartreuse-line': { pts: [[40, 640], [250, 640]], at: [145, 640] } },
        nodes: { st10: [50, 46, 0, -24, 'middle'], safe: [50, 156, 22, 5, 'start'], desperado: [50, 266, 22, 5, 'start'], vanq: [50, 376, 22, 5, 'start'], abyss: [200, 566, 22, 5, 'start'],
          'ghostlight-station': [200, 236, 12, 30, 'start'], stairs: [330, 156, -22, 5, 'end'], 'junkyard-jumble': [330, 316, -22, 5, 'end'], 'tunnels-of-tiamat': [330, 476, -22, 5, 'end'] } } },
    5: { style: 'bubble', note: 'One bubble: Land, Sea, Air and Subterranean quadrants, each with a castle and one set of stairs (Core p.523).',
      quads: [['Land', ['backyard-blitz', 'city-of-aculeus', 'lutin-plunder']], ['Air', ['howling-winds', 'tundra-rumble', 'toxic-positivity-protocol']],
        ['Sea', ['ocean-explosion', 'screaming-sea']], ['Subterranean', ['midnight-city', 'shaft-of-despair']]],
      outside: ['lacuna'],
      labels: { 'backyard-blitz': 'Backyard Blitz', 'city-of-aculeus': 'City of Aculeus', 'lutin-plunder': 'Lutin Plunder', 'howling-winds': 'Howling Winds', 'tundra-rumble': 'Tundra Rumble', 'toxic-positivity-protocol': 'Toxic Positivity', 'ocean-explosion': 'Ocean Explosion', 'screaming-sea': 'Screaming Sea', 'midnight-city': 'Midnight City', 'shaft-of-despair': 'Shaft of Despair', lacuna: 'The Lacuna' } },
  };

  /* ---------- House tables (the books don't print these) ---------- */
  const house = {
    // How to start a generated Quest when the place has no Strong Start in the books
    hooks: [
      'Someone is screaming for help just out of sight.',
      'A corpse with a note pinned to it, addressed “to whoever finds me.”',
      'A Bopca in the last saferoom says it “heard something” and won’t say more.',
      'The minimap pings a dot that shouldn’t be there.',
      'A Mob the crawlers are about to kill starts bargaining.',
      'A recap show airs footage of this place, and the crawlers spot something everyone else missed.',
      'Another crawler party runs past the other way, hard. One of them yells “Don’t!”',
      'The AI interrupts with a chime: “Oh, this’ll be good.”',
    ],
    givers: [
      { t: '{npc}, who lives here', needs: 'npc' },
      { t: '{crawler}, another crawler with more problems than sense', needs: 'crawler' },
      { t: 'The System AI, announcing it to the whole party' },
      { t: 'A {mob} that turns on its own kind mid-fight and begs for help', needs: 'mob', ref: 'like Toolkit p.61' },
      { t: 'A show producer who smells ratings', ref: 'shows, Toolkit p.72' },
      { t: 'A note on a corpse, addressed to whoever finds it' },
      { t: 'A Bopca in a saferoom who “heard something”' },
      { t: 'A dying NPC’s last request' },
    ],
    // Objectives. Tokens: {mobs} {mob} {count} {boss} {npc} {crawler} {zone} {zone2} {item} {n} {line} {castle} {quad}
    goals: [
      { k: 'rescue', t: 'Get {npc} out of {zone} alive. {mobs} have them, and they won’t hand them over nicely.', foes: true, titles: ['Extraction Point', 'Hostage Situation Comedy', 'Bring Them Home', 'No Crawler Left Behind'] },
      { k: 'escort', t: 'Walk {npc} from {zone} to {zone2}. They’re slow, loud, and sure they know a shortcut.', foes: true, titles: ['Babysitting Duty', 'The Long Walk', 'Are We There Yet?'] },
      { k: 'retrieve', t: 'Recover {item} from {zone} before anyone else gets it.', foes: true, titles: ['Finders Keepers', 'Lost and Found', 'Fetch Quest Supreme'] },
      { k: 'hunt', t: 'Kill {count} {mobs} in {zone} and bring proof. The AI wants the body count on camera.', foes: true, titles: ['Pest Control', 'Body Count', 'Thinning the Herd'] },
      { k: 'boss', t: 'Take down {boss}.', boss: true, titles: ['Regime Change', 'Off With Its Head', 'Under New Management'] },
      { k: 'hold', t: 'Hold {zone} against {mobs} until the clock runs out.', foes: true, titles: ['Last Stand', 'Not One Step Back', 'Hold the Line'] },
      { k: 'investigate', t: 'Find out who {crime} in {zone}. The locals think it was you.', foes: true, titles: ['Whodunit', 'The Usual Suspects', 'Clear Your Name'] },
      { k: 'deliver', t: 'Carry {item} to {npc} in {zone2}. Don’t open it. Seriously.', foes: true, needs: 'npc', titles: ['Special Delivery', 'Do Not Open', 'Signature Required'] },
      { k: 'sabotage', t: 'Wreck whatever the {mobs} are building in {zone} before it’s finished.', foes: true, titles: ['Monkey Wrench', 'Demolition Day', 'Some Assembly Required'] },
      { k: 'truce', t: 'Stop the fighting between the {mobs} and the {mobs2}, by talking, tricking, or thinning both sides.', foes: true, needs: 'mob2', titles: ['Peace in Our Time', 'Mediator', 'Can’t We All Just Get Along'] },
      { k: 'show', t: 'Survive six hours in {zone} on camera, and make it entertaining.', foes: true, titles: ['Ratings Week', 'Live From the Dungeon', 'Night Shift'] },
      { k: 'collect', t: 'Gather {n} pieces of {item} scattered across {zone} and {zone2}.', foes: true, titles: ['Gotta Grab ’Em All', 'Scavenger Hunt', 'Some Assembly Required'] },
      { k: 'heist', t: 'Steal {item} from {boss}’s lair without starting a Boss fight. If it wakes up, that’s your problem.', boss: true, titles: ['Ocean’s Crawlers', 'Smash and Grab', 'Quiet as a Mouse'] },
      { k: 'expose', t: 'Prove {npc} isn’t who they say they are, then decide what to do about it.', needs: 'npc', titles: ['Unmasked', 'Imposter Syndrome', 'Trust Issues'] },
      { k: 'recruit', t: 'Talk {crawler} into joining the party for the rest of the Floor, or at least not killing you.', needs: 'crawler', titles: ['Party Finder', 'Plus One', 'Friend Request'] },
    ],
    floorGoals: {
      1: [{ k: 'stairs', t: 'Find the stairwell down and get the whole party to it before the collapse.', titles: ['Exit Strategy', 'Going Down'] },
        { k: 'guild', t: 'Clear a path to a Tutorial Guild for a group of terrified newbies.', foes: true, titles: ['Orientation Day', 'Freshman Year'] }],
      2: [{ k: 'lure', t: 'Lure {boss} out of its room into a trap you built. Bosses can leave their rooms on this floor (Atlas p.18).', boss: true, titles: ['Come Out and Play', 'Bait and Switch'] },
        { k: 'stairs', t: 'Find the stairwell down before the last tutorial floor collapses.', titles: ['Graduation', 'Going Down'] }],
      3: [{ k: 'flightless', t: 'Get someone flightless through a Skyfowl settlement without starting a war. The Skyfowl look down on anyone without wings (Core p.335).', foes: true, titles: ['Grounded', 'Ugly Ducklings'] },
        { k: 'night', t: 'Be back under a roof before night falls in {zone}. This floor has days and nights (Core p.331).', foes: true, titles: ['Curfew', 'Lights Out'] },
        { k: 'elite', t: 'An Elite wants a favor done in {zone}. Saying no is an option. A bad one (Core p.264).', foes: true, titles: ['An Offer You Can’t Refuse', 'Friends in High Places'] }],
      4: [{ k: 'ride', t: 'Ride the {line} five stops and live. Mobs aboard ride exactly five stops (Core p.429).', foes: true, titles: ['Five Stops to Freedom', 'Mind the Gap'] },
        { k: 'derail', t: 'Derail the train before it reaches {zone}.', foes: true, titles: ['Off the Rails', 'Train Wreck'] },
        { k: 'key', t: 'Get a Mantaur engineer’s key. It only works on that engineer’s line (Core p.429).', foes: true, titles: ['Skeleton Key', 'Ticket to Ride'] },
        { k: 'stairs', t: 'Find a stairwell station: 12, 24, 36, 48 or 72 on the colored lines (Core p.429).', foes: true, titles: ['Next Stop: Downstairs', 'Transfer Station'] },
        { k: 'boxcar', t: 'The doors seal and an alarm sounds: ten stops to derailment (Core p.429). Solve the car.', titles: ['Puzzle Boxcar', 'Escape Room Express'] }],
      5: [{ k: 'castle', t: 'Help bring down the {quad} castle: {castle}. Nobody leaves the quadrant until it falls (Core p.523).', boss: true, titles: ['Siege Mentality', 'Storm the Castle'] },
        { k: 'lacuna', t: 'Cross the Lacuna to another bubble and bring back proof (Core p.524).', foes: true, titles: ['Over the Edge', 'Bubble Hopping'] },
        { k: 'sponsor', t: 'Do something spectacular in {zone} before sponsor bidding closes, about 45 hours into the Floor (Core p.523).', foes: true, titles: ['Sponsored Content', 'Bidding War'] }],
    },
    crimes: ['killed a local', 'stole the town’s protection', 'keeps making people disappear', 'poisoned the food', 'burned down the market', 'framed another crawler'],
    items: {
      any: ['a locked lunchbox that hums', 'a dead crawler’s Inventory dump', 'a Boss room’s spare key', 'a jar of something that glows', 'a map fragment', 'an unopened loot box someone else earned', 'a recording someone would kill for', 'a family heirloom the AI labeled Misc. Junk'],
      1: ['a Goblin music box that plays lullabies', 'a tub of funpowder'],
      2: ['a crate of Mana Toast', 'a part from a Clurichaun moonshine still'],
      3: ['a Skyfowl magistrate’s seal', 'a cracked Soul Crystal'],
      4: ['a conductor’s ticket punch', 'a Mantaur engineer’s key'],
      5: ['a castle gate key', 'a sponsor’s sealed offer'],
    },
    twists: [
      { t: 'The giver lied about why they want it done.' },
      { t: 'The target would rather talk, and knows something about the Boss.' },
      { t: 'Another crawler party wants the same thing and has a head start.' },
      { t: 'What they’re after is cursed, glitched, or a Mimic.' },
      { t: 'It’s on camera. The producers want drama and will “help.”' },
      { t: 'The Mobs aren’t guarding a thing. They’re protecting someone.' },
      { t: 'Halfway through, the AI changes the reward. It thinks this is hilarious.' },
      { t: 'The person being rescued doesn’t want to be rescued.' },
      { t: 'Someone else offers a Quest that undoes this one.' },
      { t: 'The Boss leaves its room to deal with them personally (Bosses can, from the Second Floor, Atlas p.18).', min: 2 },
      { t: 'An Elite needs the crawlers alive, for now, and keeps interfering (Core p.264).', min: 3 },
      { t: 'The train doesn’t stop where it’s supposed to.', floor: 4 },
      { t: 'Another party topples the castle first, and wants the credit.', floor: 5 },
    ],
    clocks: [
      { t: 'No deadline, but someone else is racing them.' },
      { t: 'Before the Floor collapses.' },
      { t: 'Within 6 hours.' },
      { t: 'Within 12 hours.' },
      { t: 'By nightfall.', min: 3 },
      { t: 'Within five stops.', floor: 4 },
      { t: 'Before sponsor bidding closes, about 45 hours into the Floor.', floor: 5 },
    ],
    /* House NPCs, for places the books give no named NPC (or when the GM wants a new face). The peoples are
     * ones the books put on that Floor; names, jobs, quirks and secrets are House. */
    npc: {
      peoples: {
        1: ['Bopca', 'Goblin', 'Rat-kin', 'Scat Thug', 'Gnome', 'Slimy Croaker', 'human survivor'],
        2: ['Bopca', 'Goblin survivor', 'Clurichaun', 'Kobold', 'Sprite', 'Pickmee', 'human survivor'],
        3: ['Skyfowl', 'City Elf', 'High Elf', 'Hobgoblin', 'Dwarf', 'Grulke', 'Lemur'],
        4: ['Dwarf', 'Mantaur', 'Grease Gremlin', 'Clurichaun', 'mole', 'Feveroid'],
        5: ['Lutin', 'Crocodilian', 'Arachnid', 'Pazuzu', 'Ursine', 'Bune', 'Frost Maiden', 'Dirigible Gnome', 'Skyfowl', 'Jerboa', 'Grulke'],
      },
      first: ['Bartholomew', 'Mopsy', 'Gristle', 'Wendell', 'Pip', 'Ludmila', 'Crumb', 'Ozzie', 'Tansy', 'Bertrand', 'Fizz', 'Marguerite', 'Dunkle', 'Snibb', 'Hortense', 'Rolo', 'Velma', 'Grub', 'Ignatius', 'Petunia', 'Squint', 'Barnaby', 'Noodle', 'Agatha', 'Thaddeus', 'Wink', 'Delphine', 'Borkus', 'Clementine', 'Mungo', 'Quill', 'Sprocket', 'Zelda', 'Ferris', 'Lumpy', 'Ottoline'],
      last: ['the Unwashed', 'Two-Teeth', 'Sidewinder', 'Puddlefoot', 'the Lesser', 'Glimmerton', 'Moss', 'No-Nose', 'Ironsides', 'Quickfinger', 'the Third', 'Bucketbrain', 'Greaseworth', 'Halfpint', 'Crankshaft', 'Mudwhistle', 'the Polite', 'Gravelgut', 'Featherby', 'Spoons'],
      roles: ['trader with a cart of mystery goods', 'guide who knows a shortcut (maybe)', 'bartender who hears everything', 'off-duty guard', 'refugee looking for family', 'scavenger', 'cult recruiter', 'informant who sells to both sides', 'cook', 'tinkerer', 'healer who charges extra', 'gambler', 'smuggler', 'street preacher', 'collector of crawler trinkets', 'bouncer', 'superfan of the show', 'map seller', 'retired hero', 'nervous apprentice'],
      quirks: ['Talks only in questions.', 'Keeps a pet rock and asks its opinion.', 'Laughs at the wrong moments.', 'Constantly checks over one shoulder.', 'Wants a selfie with every crawler.', 'Smells strongly of onions and isn’t sorry.', 'Collects teeth. Asks for yours.', 'Narrates their own actions.', 'Insists on a handshake that goes on far too long.', 'Has strong opinions about the recap show.', 'Whispers everything, even greetings.', 'Is very proud of a terrible hat.'],
      secrets: ['Works for this place’s Boss.', 'Knows where the stairwell is.', 'Owes a dangerous someone a lot of gold.', 'Is hiding a wounded crawler.', 'Sold out the last party who came through.', 'Is being watched by the AI for a show.', 'Has a loot box they can’t open.', 'Is about to betray their own people.', 'Knows a Mob’s weakness and wants paying for it.', 'Is lying about who they are.'],
    },
    // Bonus achievements on top of the Quest Box (one tier lower)
    bonus: [
      { n: 'No Rest for the Wicked', c: 'Finish without setting foot in a saferoom.', type: 'Survivor’s' },
      { n: 'Boom Goes the Quest', c: 'Finish it with explosives.', type: 'Goblin' },
      { n: 'Pocket Lint', c: 'Loot every body along the way.', type: 'Looter' },
      { n: 'Plot Armor', c: 'Finish with someone down to one Health slot.', type: 'Lucky Bastard' },
      { n: 'Speedrun Betrayal', c: 'Double-cross the one who gave you the Quest.', type: 'Asshole' },
      { n: 'Good Boy', c: 'A pet lands the deciding blow.', type: 'Pet' },
      { n: 'Ride or Die', c: 'Finish riding something you built or tamed.', type: 'Mechanic’s' },
      { n: 'Talk Is Cheap', c: 'Finish it without killing anyone who didn’t attack first.', type: 'Adventurer' },
    ],
    // Quest Box tier by difficulty. The books' own Quests give Silver to Platinum (Toolkit p.127; Core pp.390, 402, 412, 500, 510, 612, 622).
    tiers: { Individual: { Easy: 'Bronze', Standard: 'Silver', Hard: 'Silver', Deadly: 'Gold' }, Group: { Easy: 'Silver', Standard: 'Gold', Hard: 'Gold', Deadly: 'Platinum' } },
    // Tutorial floors: an achievement box instead (Atlas p.20: tutorial achievements are plentiful and generous)
    tutorialTiers: { Easy: 'Bronze', Standard: 'Bronze', Hard: 'Silver', Deadly: 'Gold' },
    strength: { Easy: 'Weak', Standard: 'Moderate', Hard: 'Strong', Deadly: 'Overwhelming' },
  };

  const rules = {
    official: 'Official Quests start on the Third Floor (Core p.20). The Tutorial Floors get Quest-like content, and the AI sometimes tests its Quest system there (Toolkit pp.12, 61, 127).',
    levels: 'Finishing a Quest gives each crawler at least 1 Level, more if it ran across several Floors (Core p.170).',
    box: 'Quest Boxes depend on how hard the Quest was and how it was done (Atlas p.21).',
    group: 'Group Quests are bigger and harder than Individual Quests, and the rewards grow to match (Core p.21).',
    stages: 'Quests run in stages; end each one on something memorable, and expect twists (Core pp.264–265).',
    boss: 'A Boss kill adds Levels by tier (Core p.170), a Boss Box by tier (Atlas p.21) and a map (Atlas p.22).',
  };

  root.QUEST_DATA = { places, tutorial, fixed, maps, house, rules };
})(window);
