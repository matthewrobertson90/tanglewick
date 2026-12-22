// CONTENT: items, uniques, crafting, the Pattern (passive tree).
(function (FH) {
  const D = FH.D = FH.D || {};
  D.SLOTS = {
    needle:  { name: 'Needle', bases: ['Darning Needle', 'Knitting Needle', 'Upholstery Spike'], imp: { dmg: .06 } },
    hat:     { name: 'Hat', bases: ['Bobble Hat', 'Tea Cosy', 'Rain Hood'], imp: { life: 10 } },
    coat:    { name: 'Coat', bases: ['Quilted Coat', 'Duffel Coat', 'Patchwork Cape'], imp: { armor: 10 } },
    socks:   { name: 'Socks', bases: ['Woolly Socks', 'Grippy Socks', 'Bed Socks'], imp: { move: .04 } },
    thimble: { name: 'Thimble', bases: ['Tin Thimble', 'Brass Thimble', 'China Thimble'], imp: { crit: .03 } },
    charm:   { name: 'Charm', bases: ['Lucky Button', 'Ribbon Rosette', 'Tiny Bell'], imp: { luck: .1 } }
  };
  // pct = shown as a percentage. v = value at the lowest and highest tier. s = slots (omit for any).
  D.STATS = {
    dmg:     { n: 'damage', pct: 1 }, phys: { n: 'Physical damage', pct: 1 }, fire: { n: 'Fire damage', pct: 1 }, cold: { n: 'Cold damage', pct: 1 },
    light:   { n: 'Lightning damage', pct: 1 }, poison: { n: 'Poison damage', pct: 1 }, proj: { n: 'Projectile damage', pct: 1 }, aoe: { n: 'Area damage', pct: 1 },
    totem:   { n: 'bobbin damage', pct: 1 }, minion: { n: 'puppet damage', pct: 1 }, curse: { n: 'Hex explosion damage', pct: 1 }, melee: { n: 'Melee and Orbit damage', pct: 1 },
    rate:    { n: 'cast speed', pct: 1 }, area: { n: 'size of everything', pct: 1 }, dur: { n: 'duration', pct: 1 },
    crit:    { n: 'critical chance', pct: 1 }, critm: { n: 'critical damage', pct: 1 }, ail: { n: 'Burn, Shock and Poison strength', pct: 1 },
    life:    { n: 'maximum life' }, lifep: { n: 'maximum life', pct: 1 }, regen: { n: 'life healed each second', dec: 1 }, armor: { n: 'armour' }, dodge: { n: 'chance to dodge', pct: 1 },
    move:    { n: 'movement speed', pct: 1 }, pickup: { n: 'pick-up range', pct: 1 },
    thread:  { n: 'thread length', pct: 1 }, knot: { n: 'Knot strength', pct: 1 }, weave: { n: 'maximum Weave' },
    luck:    { n: 'loot quality', pct: 1 }, lint: { n: 'Lint found', pct: 1 }, xp: { n: 'experience', pct: 1 }, sig: { n: 'signature power charge', pct: 1 },
    count:   { n: 'extra projectile, zap or blast for every skill' }, totems: { n: 'more bobbins' }, minions: { n: 'more puppets' }, reroll: { n: 'level-up rerolls' },
    echo:    { n: 'chance for anything to echo', pct: 1 }, leech: { n: 'of damage healed', pct: 1, dec: 1 }, more: { n: 'to all damage (multiplies)', pct: 1 }, taken: { n: 'damage taken', pct: 1, bad: 1 },
    lifemore:{ n: 'maximum life (multiplies)', pct: 1 }, xpmore: { n: 'experience (multiplies)', pct: 1 }, ratemore: { n: 'cast speed (multiplies)', pct: 1 }, healmore: { n: 'healing', pct: 1 }, slots: { n: 'skill slots' }
  };
  D.AFFIX = {
    dmg:    { n: 'Pointed', v: [.05, .22], w: 10 }, phys: { n: 'Blunt', v: [.08, .34], w: 6 }, fire: { n: 'Toasty', v: [.08, .34], w: 6 }, cold: { n: 'Nippy', v: [.08, .34], w: 6 },
    light:  { n: 'Fizzing', v: [.08, .34], w: 6 }, poison: { n: 'Mouldy', v: [.08, .34], w: 6 }, proj: { n: 'Flinging', v: [.08, .32], w: 6 }, aoe: { n: 'Billowing', v: [.08, .32], w: 6 },
    totem:  { n: 'Wound', v: [.1, .4], w: 5 }, minion: { n: 'Friendly', v: [.1, .4], w: 5 }, curse: { n: 'Jinxed', v: [.1, .45], w: 5 }, melee: { n: 'Snippy', v: [.1, .38], w: 5 },
    rate:   { n: 'Nimble', v: [.04, .16], w: 7 }, area: { n: 'Roomy', v: [.05, .18], w: 6 }, dur: { n: 'Durable', v: [.08, .3], w: 5 },
    crit:   { n: 'Keen', v: [.02, .1], w: 6 }, critm: { n: 'Cruel', v: [.12, .55], w: 6 }, ail: { n: 'Lingering', v: [.1, .45], w: 5 },
    life:   { n: 'Stuffed', v: [8, 48], w: 10 }, lifep: { n: 'Plump', v: [.04, .16], w: 6 }, regen: { n: 'Mending', v: [.3, 2.4], w: 6 }, armor: { n: 'Padded', v: [6, 34], w: 8 }, dodge: { n: 'Slippery', v: [.02, .09], w: 5 },
    move:   { n: 'Swift', v: [.03, .12], w: 5, s: ['socks', 'charm'] }, pickup: { n: 'Clingy', v: [.1, .5], w: 5 },
    thread: { n: 'Long', v: [.05, .26], w: 7 }, knot: { n: 'Knotted', v: [.08, .4], w: 7 }, weave: { n: 'Woven', v: [1, 4], w: 4, int: 1 },
    luck:   { n: 'Lucky', v: [.06, .3], w: 5 }, lint: { n: 'Fluffy', v: [.1, .5], w: 5 }, xp: { n: 'Clever', v: [.04, .15], w: 4 }, sig: { n: 'Showy', v: [.08, .35], w: 5 },
    count:  { n: 'Doubled', v: [1, 1], w: .7, int: 1, s: ['needle', 'thimble'], min: 5 }, totems: { n: 'Unspooling', v: [1, 1], w: 1.5, int: 1, s: ['charm', 'hat'], min: 3 },
    minions:{ n: 'Sociable', v: [1, 1], w: 1.5, int: 1, s: ['charm', 'socks'], min: 3 }, reroll: { n: 'Picky', v: [1, 2], w: 3, int: 1, s: ['charm', 'thimble'] },
    echo:   { n: 'Echoing', v: [.03, .12], w: 3, s: ['needle', 'hat', 'charm'], min: 3 }, leech: { n: 'Thirsty', v: [.002, .008], w: 3, s: ['needle', 'thimble'] }
  };
  D.RARITY = {
    normal: { name: 'Plain', col: '#cfd6e4', mods: [0, 0], salv: 1 },
    magic:  { name: 'Magic', col: '#79b8ff', mods: [1, 2], salv: 3 },
    rare:   { name: 'Rare', col: '#ffe066', mods: [3, 5], salv: 8 },
    unique: { name: 'Unique', col: '#ff8a3d', mods: [0, 0], salv: 40 }
  };
  D.UNIQUES = {
    rod:     { name: "Grandad's Fishing Rod", slot: 'needle', stats: { knot: .5, thread: -.2 }, flag: 'rod', text: 'Knots reel everything you catch into a pile at your feet, and fire your skills twice.', build: 'Knot build' },
    everlast:{ name: 'The Everlasting Bobbin', slot: 'charm', stats: { totems: 2, totem: .35 }, flag: 'everlast', text: 'Your bobbins never run out. Placing more than you are allowed makes the oldest one explode.', build: 'Totem build' },
    holding: { name: 'Sock of Holding', slot: 'socks', stats: { minions: 2, minion: .25 }, flag: 'holding', text: 'Every puppet is wearing a smaller puppet. You have twice as many puppets.', build: 'Minion build' },
    slippers:{ name: 'Static Slippers', slot: 'socks', stats: { move: .15, light: .4 }, flag: 'slippers', text: 'Shuffling builds up a charge. Every few steps you let off a chain of lightning.', build: 'Never stop moving' },
    emperor: { name: "The Emperor's New Coat", slot: 'coat', stats: { taken: .3 }, flag: 'emperor', text: 'Every skill can hold one more rune. It is definitely a coat. Everyone says so.', build: 'Rune stacking' },
    cardigan:{ name: 'Moth-Eaten Cardigan', slot: 'coat', stats: { poison: .4, life: 20 }, flag: 'cardigan', text: 'Poisoned monsters hatch a moth when beaten. Poison works twice as fast.', build: 'Poison build' },
    thorns:  { name: 'Pincushion Heart', slot: 'thimble', stats: { life: 70, armor: 20 }, flag: 'thorns', text: 'When anything hits you, every skill fires at once.', build: 'Get hit on purpose' },
    golden:  { name: 'The Golden Thimble', slot: 'thimble', stats: { lint: .8 }, flag: 'golden', text: 'Deal 1% more damage for every 4 Lint picked up this run, up to 150%.', build: 'Greed build' },
    doom:    { name: 'Button of Doom', slot: 'charm', stats: { melee: .3 }, flag: 'doom', text: 'Orbiting buttons grow with every monster they beat, up to triple size.', build: 'Orbit build' },
    kettlehat:{ name: 'The Kettle Hat', slot: 'hat', stats: { fire: .35, ail: .4 }, flag: 'kettlehat', text: 'Burning monsters set fire to their neighbours when beaten, and burn four times as hot.', build: 'Fire build' },
    beanie:  { name: 'Frosty Beanie', slot: 'hat', stats: { cold: .35, area: .1 }, flag: 'beanie', text: 'Freezing takes half as long. Beaten frozen monsters burst into a ring of icicles.', build: 'Freeze build' },
    yarnball:{ name: "Kitten's Yarn Ball", slot: 'charm', stats: { proj: .3 }, flag: 'yarnball', text: 'Projectiles bounce off the edge of the screen, twice, gaining 40% damage each time.', build: 'Projectile build' },
    tape:    { name: "Tailor's Tape", slot: 'charm', stats: { thread: .45 }, flag: 'tape', text: 'Deal 1% more damage for every 16 units of thread length.', build: 'Long thread' },
    straw:   { name: 'The Short Straw', slot: 'needle', stats: { thread: -.45, rate: .1 }, flag: 'straw', text: 'Weave never runs out, and each stack is worth twice as much.', build: 'Tiny fast loops' },
    hexagon: { name: 'The Hexagon Quilt', slot: 'coat', stats: { curse: .5, life: 25 }, flag: 'hexagon', text: 'Hexed monsters caught in a Knot explode straight away, without being beaten.', build: 'Hex detonator' },
    chamber: { name: 'Echo Chamber Pot', slot: 'hat', stats: { echo: .3 }, flag: 'reecho', text: 'Echoes can echo. Please do not look inside.', build: 'Echo build' },
    statue:  { name: "The Statue's Slippers", slot: 'socks', stats: { armor: 30 }, flag: 'statue', text: 'Standing still speeds up your casting, up to 120% after five seconds. You move 30% slower.', build: 'Barely move' },
    beads:   { name: 'Worry Beads', slot: 'thimble', stats: { rate: .1 }, flag: 'beads', text: 'Skills can fuse at level 3 instead of level 5.', build: 'Fusion rush' },
    oddsock: { name: 'The Odd Sock', slot: 'socks', stats: { luck: .2 }, flag: 'oddsock', text: 'Start every run with a second skill, already at level 4. You do not get to pick.', build: 'Surprise yourself' },
    fuse:    { name: 'The Slow Fuse', slot: 'needle', stats: { fire: .25, thread: .2 }, flag: 'fuse', text: 'Your thread is on fire. Monsters touching it burn, and Knots go off like a firework.', build: 'Thread is the weapon' }
  };
  D.CRAFT = {
    dye:      { name: 'Re-dye', cost: 24, need: ['magic', 'rare'], desc: 'Replaces every modifier with new random ones.', risk: 'You lose what is there now.' },
    embroider:{ name: 'Embroider', cost: 18, need: ['normal', 'magic', 'rare'], desc: 'Adds one new modifier. Upgrades the item if it needs the room.', risk: 'None, but you cannot choose what you get.' },
    unpick:   { name: 'Unpick', cost: 36, need: ['magic', 'rare'], desc: 'Removes a random modifier you have not pinned, and sews on a better one.', risk: 'It picks which one goes. Pin one first to protect it.' },
    press:    { name: 'Press', cost: 16, need: ['magic', 'rare'], desc: 'Rerolls the numbers on every modifier, keeping the modifiers.', risk: 'Numbers can go down.' },
    moth:     { name: 'Let the moths at it', cost: 60, need: ['magic', 'rare', 'unique'], desc: 'One chance. Four things can happen, two of them wonderful.', risk: 'A quarter of the time the item is eaten. It can never be changed again.' }
  };
  D.STASH = 60;

  // THE PATTERN. Five arms, each with a fork: pick one side of a pair and the other is shut.
  // [stat, amount] small nodes; notables have names; `fork` ends exclude each other.
  D.ARMS = [
    { id: 'thread', name: 'Thread', col: '#ff9ad5', small: ['thread', .08, 'knot', .1, 'move', .03, 'sig', .08],
      n: [['Long Arms', { thread: .18 }, 'Longer reach.'], ['Good Grip', { knot: .3 }, 'Knots hit harder.'], ['Weaver', { weave: 4 }, 'Stack more Weave.']],
      fork: [['Granny Knot', { knot: .5 }, 'granny', 'Knots that catch ten or more fire your skills one extra time.'], ['Loose Weave', { thread: .35, move: .06 }, 'fence', 'Monsters touching your thread take damage and are slowed much more.']] },
    { id: 'blade', name: 'Points', col: '#fff3d6', small: ['proj', .1, 'phys', .1, 'crit', .02, 'melee', .1],
      n: [['Sharp Eye', { crit: .06 }, 'More critical hits.'], ['Follow Through', { critm: .4 }, 'Crueller critical hits.'], ['Fast Fingers', { rate: .1 }, 'Cast faster.']],
      fork: [['Pincushion', { count: 1, dmg: -.1 }, 'none', 'Every skill does one more of whatever it does.'], ['Single Stitch', { more: .3 }, 'single', 'Every skill does one fewer (never below one), but 30% more damage.']] },
    { id: 'element', name: 'Weather', col: '#7fe3ff', small: ['fire', .1, 'cold', .1, 'light', .1, 'poison', .1],
      n: [['Bad Forecast', { ail: .35 }, 'Stronger Burn, Shock and Poison.'], ['Big Weather', { area: .12 }, 'Bigger everything.'], ['Long Winter', { dur: .2 }, 'Everything lasts longer.']],
      fork: [['Perfect Storm', { dmg: .15 }, 'storm', 'Reactions like Steam Burst and Swamp Pop deal triple damage.'], ['One True Element', { dmg: .1 }, 'onetrue', 'If all your skills share one element, deal 60% more damage.']] },
    { id: 'kin', name: 'Friends', col: '#ffc76b', small: ['minion', .12, 'totem', .12, 'dur', .06, 'rate', .03],
      n: [['Extra Chair', { minions: 1 }, 'One more puppet.'], ['Spare Bobbin', { totems: 1 }, 'One more bobbin.'], ['Team Spirit', { minion: .2, totem: .2 }, 'Everyone tries harder.']],
      fork: [['Sheepdogs', { minion: .25 }, 'sheepdog', 'Puppets work together to tie small Knots around monsters.'], ['Cat\'s Cradle', { totem: .25 }, 'cradle', 'Bobbin Knots happen twice as often, and only need two bobbins.']] },
    { id: 'cloth', name: 'Stuffing', col: '#9df04d', small: ['life', 8, 'armor', 6, 'regen', .3, 'curse', .12],
      n: [['Thick Quilt', { lifep: .12 }, 'More life.'], ['Second Lining', { armor: 18 }, 'More armour.'], ['Nice Cup of Tea', { regen: 1.2 }, 'Heal over time.']],
      fork: [['Come Back Swinging', { life: 20 }, 'revive', 'Once per run, come back from defeat with half life and a very big bang.'], ['Bad Manners', { curse: .4 }, 'manners', 'Hex explosions can Hex you a snack: each one heals 1 life.']] }
  ];
  D.TREE = (function () {
    const nodes = [{ id: 0, x: 0, y: 0, kind: 'root', name: 'You', stats: {}, links: [] }];
    const add = (x, y, o) => { const n = Object.assign({ id: nodes.length, x, y, links: [] }, o); nodes.push(n); return n; };
    const link = (a, b) => { a.links.push(b.id); b.links.push(a.id); };
    const outer = [];
    D.ARMS.forEach((A, i) => {
      const ang = -Math.PI / 2 + i * Math.PI * 2 / 5, at = (r, o) => [Math.cos(ang + o) * r, Math.sin(ang + o) * r];
      let si = 0; const sm = (r, o, m) => { const p = at(r, o), k = (si++ % 4) * 2, s = {}; s[A.small[k]] = +(A.small[k + 1] * (m || 1)).toFixed(3); return add(p[0], p[1], { kind: 'small', arm: i, name: A.name, stats: s }); };
      const nt = (r, o, d) => { const p = at(r, o); return add(p[0], p[1], { kind: 'notable', arm: i, name: d[0], stats: d[1], desc: d[2] }); };
      const s1 = sm(70, 0); link(nodes[0], s1); const s2 = sm(115, 0); link(s1, s2); const hub = nt(165, 0, A.n[0]); link(s2, hub);
      const ends = [];
      [-1, 1].forEach((sd, j) => {
        const a = sm(205, sd * .2), b = sm(240, sd * .32), n = nt(285, sd * .36, A.n[1 + j]), c = sm(330, sd * .3), d = sm(372, sd * .24);
        link(hub, a); link(a, b); link(b, n); link(n, c); link(c, d);
        const p = at(425, sd * .16), F = A.fork[j]; const f = add(p[0], p[1], { kind: 'fork', arm: i, name: F[0], stats: F[1], flag: F[2] === 'none' ? null : F[2], desc: F[3] }); link(d, f); ends.push(f);
        const o1 = sm(300, sd * .5, 1.2); link(n, o1); outer.push([i, sd, o1]);
      });
      ends[0].ex = ends[1].id; ends[1].ex = ends[0].id;
    });
    for (let i = 0; i < 5; i++) { const a = outer.find(o => o[0] === i && o[1] === 1)[2], b = outer.find(o => o[0] === (i + 1) % 5 && o[1] === -1)[2]; link(a, b); }
    return nodes;
  })();
})(globalThis.FH = globalThis.FH || {});
