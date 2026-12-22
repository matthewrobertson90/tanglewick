// CONTENT: heroes, regions, monsters, bosses, minute-by-minute script, bargains, maps.
(function (FH) {
  const D = FH.D = FH.D || {};
  D.HEROES = {
    nettie: { name: 'Nettie Purl', title: 'The one with the needle', start: 'pins', life: 115, speed: 172, stats: { thread: .15, armor: 15, knot: .3 }, flags: [],
      desc: 'Fast hands, long scarf, no patience.', passive: 'Every Knot that catches four or more heals you and gives a burst of speed.', passiveFlag: 'nettie',
      sig: { id: 'cinch', short: 'Cinch!', name: 'Cinch!', desc: 'Pulls your whole thread tight, right now. Whatever is inside gets Knotted at triple strength.' } },
    bunting: { name: 'Brigadier Bunting', title: 'Badger. Tea cosy. Hero.', start: 'bobbin', life: 135, speed: 140, stats: { armor: 25, totems: 1 }, flags: [],
      desc: 'Finds a good spot and defends it to the last biscuit.', passive: 'Standing still for a second digs in: 30% faster casting and 35% less damage taken.', passiveFlag: 'bunting',
      sig: { id: 'fort', short: 'Fort!', name: 'Blanket Fort', desc: 'A magnificent blanket fort. Nothing gets in for six seconds, and everything you cast goes off twice.' } },
    hexabel: { name: 'Hexabel Moss', title: 'Hedge-witch, mostly hedge', start: 'hex', life: 75, speed: 170, stats: { thread: .35, dur: .2 }, flags: [],
      desc: 'Her thread is cursed. So is her cooking.', passive: 'Monsters that touch your thread are Hexed. Knots set off every Hex inside.', passiveFlag: 'hexabel',
      sig: { id: 'charm', short: 'Charm!', name: 'Best Friends Now', desc: 'Every hexed monster on screen joins your side for seven seconds, then explodes politely.' } },
    felix: { name: 'Felix', title: 'Cannot be stopped. Has been told.', start: 'static', life: 90, speed: 162, stats: { thread: .3 }, flags: [], unlock: 'Beat any region boss.', unlockKey: 'boss1',
      desc: 'Socks on polished floorboards, forever.', passive: 'Zoomies! Keep moving to go up to 45% faster, and hit up to 45% harder with it. Stopping resets it.', passiveFlag: 'felix',
      sig: { id: 'lava', short: 'LAVA!', name: 'THE FLOOR IS LAVA', desc: 'He says it, so it is. The whole floor turns to lava and every monster panics, hopping about on hot feet.' } },
    jasper: { name: 'Jasper', title: 'Small. Loud. Undefeated.', start: 'kettle', life: 150, speed: 160, stats: { regen: 1 }, flags: [], unlock: 'Beat two different region bosses.', unlockKey: 'boss2',
      desc: 'Drags an enormous teddy called Mister Biscuits everywhere he goes.', passive: 'Mister Biscuits swings on the end of your thread and flattens monsters. He grows as you level up.', passiveFlag: 'jasper',
      sig: { id: 'toot', short: 'Toot!', name: 'The Big Toot', desc: 'Rocket-propelled. Jasper blasts forward leaving a green cloud that poisons everything. Keep it away from fire. Or do not.' } }
  };
  // Monsters. ai: chase, swarm, charge, shoot, boom, shield, ghost, hop, zig
  D.MONSTERS = {
    bunny:  { name: 'Dust Bunny', hp: 14, dmg: 7, spd: 52, r: 13, ai: 'chase', xp: 1 },
    ant:    { name: 'Picnic Ant', hp: 8, dmg: 5, spd: 82, r: 9, ai: 'swarm', xp: 1 },
    hog:    { name: 'Pinhog', hp: 40, dmg: 11, spd: 46, r: 16, ai: 'charge', xp: 3 },
    jam:    { name: 'Jam Blob', hp: 58, dmg: 11, spd: 36, r: 19, ai: 'chase', xp: 3, split: 'jamlet' },
    jamlet: { name: 'Jamlet', hp: 14, dmg: 6, spd: 66, r: 10, ai: 'chase', xp: 1 },
    bee:    { name: 'Grumblebee', hp: 26, dmg: 10, spd: 58, r: 12, ai: 'shoot', xp: 3, fly: 1 },
    guppy:  { name: 'Lint Guppy', hp: 9, dmg: 6, spd: 80, r: 10, ai: 'swarm', xp: 1 },
    crab:   { name: 'Button Crab', hp: 60, dmg: 13, spd: 44, r: 17, ai: 'shield', xp: 3 },
    eel:    { name: 'Zip Eel', hp: 34, dmg: 11, spd: 78, r: 13, ai: 'zig', xp: 2 },
    pom:    { name: 'Pufferpom', hp: 30, dmg: 20, spd: 62, r: 14, ai: 'boom', xp: 2 },
    squid:  { name: 'Sock Squid', hp: 40, dmg: 11, spd: 50, r: 15, ai: 'shoot', xp: 3 },
    moth:   { name: 'Wardrobe Moth', hp: 11, dmg: 7, spd: 88, r: 10, ai: 'zig', xp: 1, fly: 1 },
    shirt:  { name: 'Stuffed Shirt', hp: 90, dmg: 14, spd: 40, r: 18, ai: 'chase', xp: 4 },
    hanger: { name: 'Hangerbat', hp: 40, dmg: 15, spd: 60, r: 14, ai: 'charge', xp: 3, fly: 1 },
    hat:    { name: 'Bad Hat', hp: 48, dmg: 13, spd: 56, r: 15, ai: 'hop', xp: 3 },
    ghost:  { name: 'Mothball Ghost', hp: 44, dmg: 12, spd: 48, r: 15, ai: 'ghost', xp: 3, fly: 1 },
    gold:   { name: 'Golden Moth', hp: 260, dmg: 0, spd: 128, r: 14, ai: 'flee', xp: 30, fly: 1, special: 1 },
    // mini-bosses
    auntie: { name: 'Auntie Ant', hp: 900, dmg: 16, spd: 44, r: 34, ai: 'mini', moves: ['summon', 'charge'], pet: 'ant', xp: 60, mini: 1, line: 'You are far too thin, dear.' },
    scone:  { name: 'Sir Scone', hp: 1300, dmg: 20, spd: 40, r: 38, ai: 'mini', moves: ['charge', 'stomp'], xp: 80, mini: 1, line: 'Jam first! JAM FIRST!' },
    clawdia:{ name: 'Clawdia', hp: 1000, dmg: 18, spd: 46, r: 36, ai: 'mini', moves: ['stomp', 'spray'], xp: 60, mini: 1, line: 'I only have two speeds. Sideways and furious.' },
    squint: { name: 'Old Squint', hp: 1450, dmg: 20, spd: 42, r: 38, ai: 'mini', moves: ['spray', 'charge', 'summon'], pet: 'guppy', xp: 80, mini: 1, line: 'Come closer. No, closer. No, that is me.' },
    general:{ name: 'General Starch', hp: 1200, dmg: 20, spd: 38, r: 36, ai: 'mini', moves: ['summon', 'stomp'], pet: 'shirt', xp: 70, mini: 1, line: 'Shoulders BACK. Collars UP.' },
    hatbox: { name: 'The Hatastrophe', hp: 1600, dmg: 22, spd: 50, r: 38, ai: 'mini', moves: ['stomp', 'spray', 'charge'], xp: 90, mini: 1, line: 'I contain multitudes. Mostly bowlers.' },
    // bosses
    basket: { name: 'Baron von Basket', hp: 780000, dmg: 22, spd: 46, r: 56, ai: 'boss', xp: 400, boss: 1, line: 'You have not eaten a THING!', moves: ['lob', 'charge', 'cutlery', 'guests'], pet: 'ant',
              title: 'An extremely generous host', taunts: ['Another sandwich!', 'Nobody leaves hungry!', 'Is it my potato salad?!'] , bye: 'At least take a plate home...' },
    zip:    { name: 'Captain Zipbeard', hp: 760000, dmg: 22, spd: 52, r: 54, ai: 'boss', xp: 400, boss: 1, line: 'Zip it, landlubber!', moves: ['zipline', 'dive', 'bubbles', 'guests'], pet: 'guppy', armor: 1,
              title: 'Keeps his mouth shut, mostly', taunts: ['All zipped up!', 'Fly is OPEN, is it?', 'Down we go!'], bye: 'I am... undone...' },
    diva:   { name: 'Madame Mothilda', hp: 860000, dmg: 22, spd: 58, r: 50, ai: 'boss', xp: 400, boss: 1, line: 'Dim the lights. ALL of them.', moves: ['aria', 'spotlight', 'dive', 'guests'], pet: 'moth',
              title: 'Eleven farewell tours', taunts: ['From the TOP!', 'I am NOT flat!', 'Follow spot, please!'], bye: 'No... encore...' },
    unpick: { name: 'The Unpicker', hp: 1600000, dmg: 28, spd: 60, r: 52, ai: 'boss', xp: 1500, boss: 1, final: 1, line: 'Oh dear. Who sewed this? I shall just take it all out.', moves: ['snipthread', 'zipline', 'cutlery', 'aria', 'unpick', 'guests'], pet: 'thread',
              title: 'He only wants it to be neat', taunts: ['Crooked. Crooked. Crooked.', 'This seam? A crime.', 'Start again, I think.'], bye: 'Actually... rather good stitching.' },
    thread: { name: 'Loose Thread', hp: 22, dmg: 7, spd: 86, r: 10, ai: 'zig', xp: 1 }
  };
  D.ELITES = {
    quick:  { name: 'Hasty', spd: 1.5, col: '#ffe94a' },
    tough:  { name: 'Double-Stitched', hp: 2.2, col: '#d7dde8' },
    fiery:  { name: 'Overheated', trail: 1, col: '#ffa02e' },
    linked: { name: 'Buddy System', heal: 1, col: '#9df04d' },
    giant:  { name: 'Extra Large', hp: 1.6, size: 1.35, dmg: 1.3, col: '#ff9ad5' },
    anchor: { name: 'Unsnaggable', nosnag: 1, col: '#9bb8ff' }
  };
  D.REGIONS = {
    picnic: { name: 'Picnic Plains', sub: 'Where the crumbs fight back', boss: 'basket', minis: ['auntie', 'scone'], hazard: 'yarn', hazardName: 'Runaway Yarn', music: 0,
      waves: [[0, { bunny: 1 }], [40, { bunny: 5, ant: 3 }], [110, { bunny: 5, ant: 3, hog: .8 }], [200, { bunny: 3, jam: 1.4, ant: 3, hog: 1 }], [290, { jam: 2, bee: 1.4, ant: 4, bunny: 3 }], [400, { hog: 2, bee: 1.5, bunny: 4, jam: 2 }], [500, { ant: 6, jam: 3, hog: 2, bee: 2 }]] },
    denim:  { name: 'The Denim Deep', sub: 'At the bottom of a very large pocket', boss: 'zip', minis: ['clawdia', 'squint'], hazard: 'drain', hazardName: 'Plughole', music: 1, req: 'picnic', hard: 1.15,
      waves: [[0, { guppy: 1 }], [35, { guppy: 5, eel: 1.4 }], [100, { guppy: 4, crab: 1.5, eel: 1.5 }], [190, { eel: 3, squid: 1.3, guppy: 4, pom: 1 }], [290, { crab: 2, pom: 1.8, guppy: 4, squid: 1.3 }], [400, { eel: 3, crab: 2.4, pom: 2, guppy: 3 }], [500, { squid: 2, eel: 4, pom: 2.6, crab: 2, guppy: 4 }]] },
    wardrobe:{ name: 'The Midnight Wardrobe', sub: 'Further back than you remember', boss: 'diva', minis: ['general', 'hatbox'], hazard: 'dark', hazardName: 'Lights Out', music: 2, req: 'denim', hard: 1.3,
      waves: [[0, { moth: 1 }], [35, { moth: 5, shirt: 1 }], [100, { moth: 4, hat: 1.6, shirt: 1.2 }], [190, { moth: 4, ghost: 1.6, hanger: 1.3, shirt: 1 }], [290, { hat: 2, hanger: 1.6, moth: 5, shirt: 1.6 }], [400, { ghost: 2.4, shirt: 2.4, moth: 4, hat: 2 }], [500, { hanger: 2.6, ghost: 2, shirt: 3, moth: 5 }]] },
    seam:   { name: 'The Last Seam', sub: 'Where the world is being taken out', boss: 'unpick', minis: ['general', 'scone'], hazard: 'yarn', hazardName: 'Loose Spools', music: 3, hidden: 1,
      waves: [[0, { thread: 1 }], [20, { thread: 5, shirt: 1, eel: 1 }], [90, { thread: 4, crab: 1.4, bee: 1, hat: 1 }], [180, { thread: 5, pom: 1.6, ghost: 1.4, jam: 1.2 }], [260, { thread: 5, hanger: 2, shirt: 2, eel: 2 }]] }
  };
  // Something new every minute. A run rolls one entry per beat.
  D.BEATS = [
    { t: 58, pick: ['elite'] },
    { t: 118, pick: ['bargain'] },
    { t: 178, pick: ['mini0'] },
    { t: 236, pick: ['hazard'] },
    { t: 268, pick: ['goldmoth', 'jackpot', 'hoops'] },
    { t: 298, pick: ['bargain'] },
    { t: 356, pick: ['mini1'] },
    { t: 412, pick: ['stampede', 'hoops', 'jackpot'] },
    { t: 446, pick: ['goldmoth', 'rain'] },
    { t: 476, pick: ['hazard2'] },
    { t: 512, pick: ['bargain'] },
    { t: 540, pick: ['stampede', 'elites'] },
    { t: 570, pick: ['elites'] },
    { t: 600, pick: ['boss'] }
  ];
  D.BARGAINS = [
    { id: 'speed', name: 'Double espresso', down: 'Monsters move 18% faster.', up: 'Pick 2 runes.', give: { runes: 2 }, world: { spd: .18 } },
    { id: 'life', name: 'A pint of stuffing', down: 'Lose 25% of your maximum life.', up: 'Deal 35% more damage.', stats: { more: .35, lifemore: -.25 } },
    { id: 'horde', name: 'Bring a friend', down: '40% more monsters.', up: '45% more experience.', stats: { xpmore: .45 }, world: { dens: .4 } },
    { id: 'elite', name: 'VIP guest list', down: 'Three champions arrive right now.', up: 'They all drop loot, and you pick a rune now.', give: { elites: 3, runes: 1 } },
    { id: 'thread', name: 'Snip a bit off', down: 'Your thread is 25% shorter.', up: 'Knots are 70% stronger.', stats: { thread: -.25, knot: .7 } },
    { id: 'glass', name: 'Hold my buttons', down: 'Take 30% more damage.', up: 'Gain a level on every skill.', give: { skillup: 99 }, stats: { taken: .3 } },
    { id: 'slow', name: 'Lead-lined slippers', down: 'You move 12% slower.', up: 'Skills cast 30% faster.', stats: { move: -.12, rate: .3 } },
    { id: 'tough', name: 'Thicker felt', down: 'Monsters have 35% more life.', up: 'Better loot for the whole run.', world: { hp: .35 }, stats: { luck: .8 } },
    { id: 'key', name: 'Read the small print', down: 'Take an extra 15% damage.', up: 'Choose a keystone now.', give: { keystone: 1 }, stats: { taken: .15 } },
    { id: 'big', name: 'One size up', down: 'You are a bigger target, and 10% slower.', up: 'Everything you do is 35% bigger.', stats: { area: .35, move: -.1 }, flags: ['bigbody'] },
    { id: 'blood', name: 'Donate some stuffing', down: 'Lose half your current life.', up: 'Gain 3 levels.', give: { hurt: .5, levels: 3 } }
  ];
  // Maps: choose modifiers. rew = reward bonus.
  D.MAPMODS = {
    fat:    { name: 'Overstuffed', desc: 'Monsters have 50% more life.', rew: .25, world: { hp: .5 } },
    fast:   { name: 'Caffeinated', desc: 'Monsters move 20% faster.', rew: .3, world: { spd: .2 } },
    many:   { name: 'Family Reunion', desc: '45% more monsters.', rew: .3, world: { dens: .45 } },
    hard:   { name: 'Starched', desc: 'Monsters deal 45% more damage.', rew: .3, world: { dmg: .45 } },
    elites: { name: 'Red Carpet', desc: 'Champions arrive all the time.', rew: .35, world: { elites: 1 } },
    short:  { name: 'Short Measure', desc: 'Your thread is 35% shorter.', rew: .3, stats: { thread: -.35 } },
    noheal: { name: 'Dry Spell', desc: 'All healing is 70% weaker.', rew: .25, stats: { healmore: -.7 } },
    twin:   { name: 'Seeing Double', desc: 'Mini-bosses come in pairs.', rew: .3, world: { twin: 1 } },
    storm:  { name: 'Unmade Bed', desc: 'The region hazard never stops.', rew: .35, world: { hazard: 1 } },
    slots:  { name: 'Carry-On Only', desc: 'You have one fewer skill slot.', rew: .4, stats: { slots: -1 } },
    slow:   { name: 'Sleepy', desc: 'Skills cast 20% slower.', rew: .3, stats: { ratemore: -.2 } },
    boom:   { name: 'Fragile Cargo', desc: 'Beaten monsters sometimes leave a ticking pop.', rew: .35, world: { pops: 1 } },
    boss:   { name: 'Top Billing', desc: 'The boss has double life and drops double loot.', rew: .3, world: { boss: 1 } },
    choice: { name: 'Two Left', desc: 'Level-ups only offer 2 choices.', rew: .4, world: { choice: -1 } }
  };
  D.MAXTIER = 20;
  D.XP = n => Math.round(3 + n * 3 + Math.pow(n, 2.1) * .85 + Math.pow(Math.max(0, n - 20), 2.6) * .35);
})(globalThis.FH = globalThis.FH || {});
