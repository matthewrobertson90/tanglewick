// CONTENT: skills, runes, keystones, fusions. Pure data. The engine reads these and never names them.
(function (FH) {
  const D = FH.D = FH.D || {};
  // Elements: colour is used by art, numbers and UI alike.
  D.ELEMENTS = {
    phys:   { name: 'Physical',  col: '#fff3d6', rgb: [1, .95, .82] },
    fire:   { name: 'Fire',      col: '#ffa02e', rgb: [1, .62, .16] },
    cold:   { name: 'Cold',      col: '#7fe3ff', rgb: [.48, .9, 1] },
    light:  { name: 'Lightning', col: '#ffe94a', rgb: [1, .92, .3] },
    poison: { name: 'Poison',    col: '#9df04d', rgb: [.6, .95, .3] },
    hex:    { name: 'Hex',       col: '#d98bff', rgb: [.85, .52, 1] }
  };
  D.TAGS = {
    Projectile: 'Flies through the air. Can fork, chain, pierce and return.',
    Area: 'Hits everything in a space. Grows with area bonuses.',
    Chain: 'Jumps from monster to monster.',
    Orbit: 'Circles around you.',
    Totem: 'Cast by bobbins you leave behind.',
    Minion: 'Done by friends who fight for you.',
    Curse: 'Hexed monsters take 20% more damage and explode when beaten, spreading the Hex.',
    Melee: 'Close range and heavy hitting.',
    Physical: 'Plain honest damage. Critical hits shatter frozen monsters.',
    Fire: 'Can set monsters Burning.',
    Cold: 'Chills to slow, then Freezes solid.',
    Lightning: 'Shocks, so monsters take more damage from everything.',
    Poison: 'Stacks up, and up, and up.'
  };
  // cd seconds, dmg per hit, area = radius in world units.
  D.SKILLS = {
    pins:   { name: 'Pin Volley', icon: 'pins', el: 'phys', tags: ['Projectile', 'Physical'], shape: 'proj', cd: .8, dmg: 20, count: 2, area: 9, speed: 430, dur: 1.1, pierce: 0, range: 330,
              desc: 'Throws sharp pins at the nearest monsters.', knot: 'Pins stab inward from all around the loop.', lv: { 3: { count: 1 }, 5: { count: 1, pierce: 1 } } },
    iron:   { name: 'Hot Iron', icon: 'iron', el: 'fire', tags: ['Area', 'Fire'], shape: 'slam', cd: 2, dmg: 46, count: 1, area: 60, dur: 2.5, range: 270,
              desc: 'Drops a hot iron on the thickest crowd. Leaves a scorch.', knot: 'Irons the whole loop flat.', lv: { 3: { area: 10 }, 5: { count: 1 } } },
    static: { name: 'Static Cling', icon: 'static', el: 'light', tags: ['Chain', 'Lightning'], shape: 'zap', cd: 1.15, dmg: 20, count: 1, chain: 3, area: 125, range: 240,
              desc: 'Zaps a monster and jumps to three more.', knot: 'Arcs through everything you caught.', lv: { 3: { chain: 2 }, 5: { count: 1 } } },
    wash:   { name: 'Cold Wash', icon: 'wash', el: 'cold', tags: ['Area', 'Cold'], shape: 'nova', cd: 2.5, dmg: 25, count: 1, area: 125, dur: 1,
              desc: 'A freezing wave ripples out from you.', knot: 'Freezes everything in the loop solid.', lv: { 3: { area: 20 }, 5: { area: 25 } } },
    buttons:{ name: 'Button Blades', icon: 'buttons', el: 'phys', tags: ['Orbit', 'Physical'], shape: 'orbit', cd: 4.6, dmg: 36, count: 3, area: 80, speed: 3.6, dur: 3.9,
              desc: 'Razor-edged buttons whirl around you.', knot: 'A ring of buttons grinds the loop.', lv: { 3: { count: 1 }, 5: { count: 2 } } },
    bobbin: { name: 'Bobbin Turret', icon: 'bobbin', el: 'phys', tags: ['Totem', 'Projectile', 'Physical'], shape: 'totem', cd: 3.4, dmg: 13, count: 1, area: 8, speed: 400, dur: 9, pierce: 1, range: 260, limit: 3,
              desc: 'Plants a bobbin that shoots all by itself. Three bobbins tie a Knot between them.', knot: 'Plants an overwound bobbin that fires twice as fast.', lv: { 3: { limit: 1 }, 5: { pierce: 1, limit: 1 } } },
    puppets:{ name: 'Sock Puppets', icon: 'puppets', el: 'phys', tags: ['Minion', 'Physical'], shape: 'minion', cd: 2.4, dmg: 38, count: 1, area: 26, dur: 22, limit: 3,
              desc: 'Calls sock puppets who bite things on your behalf.', knot: 'Every four monsters caught become a puppet for a while.', lv: { 3: { limit: 1 }, 5: { limit: 2 } } },
    moths:  { name: 'Moth Jar', icon: 'moths', el: 'poison', tags: ['Projectile', 'Poison'], shape: 'moth', cd: 1.9, dmg: 24, count: 3, area: 10, speed: 190, dur: 3.6, pierce: 1, range: 400,
              desc: 'Releases hungry moths that hunt down monsters and poison them.', knot: 'Moths hatch out of everything caught.', lv: { 3: { count: 1 }, 5: { count: 2 } } },
    hex:    { name: 'Hex Stitch', icon: 'hex', el: 'hex', tags: ['Curse', 'Area'], shape: 'curse', cd: 2.6, dmg: 9, count: 1, area: 84, dur: 7, range: 290,
              desc: 'Hexes a crowd. Hexed monsters explode and pass it on.', knot: 'Hexes the loop, and the Hex is twice as strong.', lv: { 3: { area: 16 }, 5: { count: 1 } } },
    kettle: { name: 'Angry Kettle', icon: 'kettle', el: 'fire', tags: ['Area', 'Fire'], shape: 'jet', cd: 2.2, dmg: 11, count: 1, area: 150, dur: 1.1, range: 200,
              desc: 'A blast of boiling steam at the nearest monsters.', knot: 'Three geysers erupt inside the loop.', lv: { 3: { area: 20 }, 5: { count: 1 } } },
    snips:  { name: 'Snip-Snips', icon: 'snips', el: 'phys', tags: ['Melee', 'Area', 'Physical'], shape: 'snip', cd: 1.35, dmg: 46, count: 1, area: 66, range: 130, crit: .15,
              desc: 'Giant scissors snip whatever is closest. Loves a critical hit.', knot: 'One enormous snip across the whole loop.', lv: { 3: { area: 10 }, 5: { count: 1 } } },
    cloud:  { name: 'Rain Check', icon: 'cloud', el: 'cold', tags: ['Area', 'Cold', 'Lightning'], shape: 'cloud', cd: 5, dmg: 30, count: 1, area: 105, dur: 7.5, limit: 2,
              desc: 'A grumpy little cloud follows you and rains on monsters.', knot: 'The cloud parks over the loop and pours.', lv: { 3: { limit: 1 }, 5: { area: 25 } } },

    // FUSIONS. Fused skills keep every rune from both parents and only use one slot.
    volt:   { fused: 1, name: 'Acupuncture Storm', icon: 'pins', el: 'light', tags: ['Projectile', 'Chain', 'Lightning'], shape: 'proj', cd: .5, dmg: 30, count: 5, area: 10, speed: 520, dur: 1.1, pierce: 2, range: 380, zap: 3, chain: 0,
              desc: 'Every pin is a lightning rod. Each hit arcs to three more monsters.', knot: 'A pin for every monster, and a storm for every pin.' },
    train:  { fused: 1, name: 'The Iron Express', icon: 'iron', el: 'fire', tags: ['Area', 'Fire', 'Projectile'], shape: 'train', cd: 3.4, dmg: 150, count: 1, area: 58, speed: 620, dur: 3,
              desc: 'A steam iron the size of a locomotive. Mind the gap.', knot: 'The Express makes an unscheduled stop at your loop.' },
    spin:   { fused: 1, name: 'Spin Cycle', icon: 'wash', el: 'cold', tags: ['Area', 'Cold'], shape: 'vortex', cd: 4.2, dmg: 21, count: 1, area: 165, dur: 3.6, range: 260,
              desc: 'A whirlpool that tumbles monsters round and round until they freeze.', knot: 'The loop becomes the drum.' },
    saw:    { fused: 1, name: 'Haberdashery Massacre', icon: 'buttons', el: 'phys', tags: ['Orbit', 'Projectile', 'Melee', 'Physical'], shape: 'saw', cd: 3.6, dmg: 40, count: 2, area: 30, speed: 330, dur: 6.5,
              desc: 'Buzzsaw buttons ricochet around the screen.', knot: 'A saw bursts from the middle of the loop.' },
    tesla:  { fused: 1, name: 'The Tesla Loom', icon: 'bobbin', el: 'light', tags: ['Totem', 'Chain', 'Lightning'], shape: 'totem', cd: 2.6, dmg: 30, count: 1, area: 9, speed: 420, dur: 12, pierce: 2, range: 280, limit: 5, fence: 1,
              desc: 'Bobbins weave crackling fences between each other.', knot: 'An overwound bobbin joins the loom.' },
    bigsock:{ fused: 1, name: 'Big Sock', icon: 'puppets', el: 'poison', tags: ['Minion', 'Poison'], shape: 'minion', cd: 3, dmg: 300, count: 1, area: 62, dur: 40, limit: 1, big: 1,
              desc: 'One colossal puppet. It swallows monsters whole and burps moths.', knot: 'Big Sock leaps into the loop, mouth first.' },
    plague: { fused: 1, name: 'The Plague Quilt', icon: 'hex', el: 'hex', tags: ['Curse', 'Poison', 'Area'], shape: 'curse', cd: 2, dmg: 22, count: 2, area: 135, dur: 9, range: 320, hatch: 1,
              desc: 'Every hexed monster that pops releases a moth, and that moth carries the Hex.', knot: 'Hexes the loop twice over.' },
    gatling:{ fused: 1, name: 'Button-Fly Gatling', icon: 'buttons', el: 'phys', tags: ['Projectile', 'Orbit', 'Physical'], shape: 'spiral', cd: 1.7, dmg: 34, count: 3, area: 13, speed: 360, dur: 1.3, pierce: 2,
              desc: 'Spits an endless pinwheel of buttons.', knot: 'The pinwheel spins in the middle of the loop.' },
    thunder:{ fused: 1, name: 'Laundry Day', icon: 'cloud', el: 'light', tags: ['Area', 'Lightning', 'Cold'], shape: 'cloud', cd: 5, dmg: 41, count: 1, area: 420, dur: 9, limit: 2, storm: 1,
              desc: 'The storm that always arrives when the washing is out. Strikes the whole screen.', knot: 'The storm focuses on your loop.' },
    tempest:{ fused: 1, name: 'Tempest in a Teapot', icon: 'kettle', el: 'fire', tags: ['Area', 'Fire', 'Cold'], shape: 'nova', cd: 1.9, dmg: 42, count: 4, area: 120, dur: 1, mixed: 1,
              desc: 'Scalding and freezing waves burst out of monsters all around you.', knot: 'The loop boils and freezes at once.' },
    hole:   { fused: 1, secret: 1, name: 'Where The Odd Socks Go', icon: 'hole', el: 'cold', tags: ['Area', 'Minion', 'Cold'], shape: 'hole', cd: 5.2, dmg: 175, count: 1, area: 210, dur: 3.2, range: 220,
              desc: 'So that is where they go. Swallows everything, then gives it all back at once.', knot: 'Your loop collapses into the hole.' },
    fate:   { fused: 1, secret: 1, name: 'The Final Cut', icon: 'snips', el: 'hex', tags: ['Curse', 'Melee', 'Physical'], shape: 'fate', cd: 2.6, dmg: 60, count: 1, area: 600, range: 600, crit: .2,
              desc: 'Snips every hexed monster on screen. Anything under 40% life is simply finished.', knot: 'Everything in the loop gets the full treatment.' },
    theatre:{ fused: 1, secret: 1, name: 'Puppet Theatre', icon: 'puppets', el: 'phys', tags: ['Totem', 'Minion', 'Physical'], shape: 'theatre', cd: 5, dmg: 34, count: 1, area: 30, dur: 18, limit: 9, stages: 3,
              desc: 'Sets up little stages. The show must go on, and on, and on.', knot: 'A matinee opens inside the loop.' },
    flame:  { fused: 1, secret: 1, name: 'Moths To The Flame', icon: 'moths', el: 'fire', tags: ['Projectile', 'Fire', 'Poison', 'Area'], shape: 'moth', cd: 1.3, dmg: 24, count: 6, area: 10, speed: 230, dur: 3.6, pierce: 2, range: 460, boom: 52,
              desc: 'Flaming moths explode on everything they love.', knot: 'Everything caught hatches a flaming moth.' }
  };
  D.BASE_SKILLS = Object.keys(D.SKILLS).filter(k => !D.SKILLS[k].fused);
  D.FUSIONS = [
    { id: 'volt', a: 'pins', b: 'static', hint: 'Something sharp, and something shocking.' },
    { id: 'train', a: 'iron', b: 'kettle', hint: 'Heat, plus steam. All aboard.' },
    { id: 'spin', a: 'wash', b: 'cloud', hint: 'Twice the water.' },
    { id: 'saw', a: 'buttons', b: 'snips', hint: 'Round things that cut.' },
    { id: 'tesla', a: 'bobbin', b: 'static', hint: 'Wire up your turrets.' },
    { id: 'bigsock', a: 'puppets', b: 'moths', hint: 'What do moths like to eat?' },
    { id: 'plague', a: 'hex', b: 'moths', hint: 'A curse with wings.' },
    { id: 'gatling', a: 'pins', b: 'buttons', hint: 'Fasteners of the world, unite.' },
    { id: 'thunder', a: 'cloud', b: 'static', hint: 'Do not hang the washing out.' },
    { id: 'tempest', a: 'kettle', b: 'wash', hint: 'Hot tap. Cold tap. Both taps.' },
    { id: 'hole', a: 'puppets', b: 'wash', secret: 1, hint: 'Two socks went into the wash. One came out.' },
    { id: 'fate', a: 'hex', b: 'snips', secret: 1, hint: 'A cursed blade ends every thread.' },
    { id: 'theatre', a: 'bobbin', b: 'puppets', secret: 1, hint: 'Every puppet dreams of a stage.' },
    { id: 'flame', a: 'moths', b: 'iron', secret: 1, hint: 'They just cannot help themselves.' }
  ];
  D.REACTIONS = {
    steam:   { name: 'Steam Burst', desc: 'Fire hitting a frozen monster bursts into scalding steam.' },
    shatter: { name: 'Shatter', desc: 'A physical critical hit on a frozen monster shatters it over its friends.' },
    pop:     { name: 'Swamp Pop', desc: 'Fire on a heavily poisoned monster sets off all the poison at once.' },
    conduct: { name: 'Wet Hands', desc: 'Lightning jumps between chilled monsters for free.' },
    bow:     { name: 'The Bow', desc: 'Two Knots within a second and a half make a Bow, which hits twice as hard.' },
    tight:   { name: 'Tight Squeeze', desc: 'Catching eight or more in a small loop makes the Knot 25% stronger.' },
    good:    { name: 'Good Knot', desc: 'Catch 20 at once and every skill fires one extra time inside.' },
    grand:   { name: 'The Grand Tangle', desc: 'Catch 35 at once and every skill fires two extra times inside. Greed is good.' }
  };

  // RUNES. `m` multiplies, `a` adds, `f` sets behaviour flags on the skill they are sewn to. `need`: only fits these shapes.
  const P = ['proj', 'moth', 'totem', 'spiral'];
  D.RUNES = {
    splinter: { name: 'Splinter', icon: 'fork', need: P, a: { fork: 2 }, desc: 'Projectiles split in two on their first hit.' },
    ricochet: { name: 'Ricochet', icon: 'chain', need: P.concat(['zap']), a: { chain: 3 }, desc: 'Bounces to 3 more monsters.' },
    skewer:   { name: 'Skewer', icon: 'pierce', need: P, a: { pierce: 3 }, f: { skewer: 1 }, desc: 'Pierces 3 more monsters and hits 15% harder after each one.' },
    multi:    { name: 'Two More', icon: 'multi', a: { count: 2 }, m: { dmg: .78 }, desc: 'Does it two more times at once. 22% less damage each.', needNot: ['theatre'] },
    boomerang:{ name: 'Boomerang', icon: 'boom', need: ['proj', 'spiral', 'totem'], f: { ret: 1 }, desc: 'Projectiles fly back to you, hitting everything again.' },
    magnet:   { name: 'Magnetic', icon: 'magnet', need: ['proj', 'spiral', 'totem', 'saw'], f: { home: 1 }, m: { dur: 1.5, dmg: 1.1 }, desc: 'Projectiles curve towards monsters. 10% more damage.' },
    echo:     { name: 'Echo', icon: 'echo', a: { echo: .4 }, desc: '40% chance to happen again a moment later.' },
    quick:    { name: 'Quickstitch', icon: 'quick', m: { rate: 1.4, dmg: .9 }, desc: '40% faster, 10% less damage.' },
    heavy:    { name: 'Heavy Hand', icon: 'heavy', m: { dmg: 1.75, rate: .78 }, desc: '75% more damage, 22% slower.' },
    big:      { name: 'Oversized', icon: 'big', needNot: ['fate', 'theatre'], m: { area: 1.4, dmg: 1.08 }, desc: '40% bigger. 8% more damage.' },
    bound:    { name: 'Bobbin-Bound', icon: 'bobbin', needNot: ['totem', 'theatre'], f: { bound: 1 }, tag: 'Totem', desc: 'You stop casting this. Two bobbins cast it instead, wherever you leave them.' },
    handme:   { name: 'Hand-Me-Down', icon: 'puppets', needNot: ['minion', 'theatre'], f: { handme: 1 }, tag: 'Minion', desc: 'Your puppets cast this too, at half strength. Comes with a free puppet.' },
    knotwork: { name: 'Knotwork', icon: 'knot', f: { knotwork: 1 }, desc: 'Fires twice from every Knot, but half as often by itself.' },
    slipknot: { name: 'Slipknot', icon: 'slip', needNot: ['minion'], f: { slip: 1 }, desc: 'Also casts from the far end of your thread, at 65% strength.' },
    popcorn:  { name: 'Popcorn', icon: 'pop', f: { popcorn: 1 }, desc: 'Monsters beaten by this explode for 15% of their life.' },
    eureka:   { name: 'Eureka', icon: 'eureka', f: { eureka: 1 }, a: { crit: .08 }, desc: 'Critical hits set off another of your skills. +8% critical chance.' },
    ouch:     { name: 'Ouch', icon: 'ouch', f: { ouch: 1 }, desc: 'When something hurts you, this fires four times.' },
    baton:    { name: 'Baton Pass', icon: 'baton', f: { baton: 1 }, desc: 'Every 8 monsters beaten by this casts the next skill along.' },
    lineFire: { name: 'Fire Lining', icon: 'fire', conv: 'fire', m: { dmg: 1.15 }, tag: 'Fire', desc: 'Turns its damage to Fire, 15% more damage. Sets things Burning.' },
    lineCold: { name: 'Frost Lining', icon: 'cold', conv: 'cold', m: { dmg: 1.1 }, tag: 'Cold', desc: 'Turns its damage to Cold, 10% more damage. Chills and Freezes.' },
    lineVolt: { name: 'Volt Lining', icon: 'light', conv: 'light', m: { dmg: 1.12 }, tag: 'Lightning', desc: 'Turns its damage to Lightning, 12% more damage. Shocks.' },
    lineTox:  { name: 'Moth-Eaten', icon: 'poison', conv: 'poison', m: { dmg: 1.05 }, tag: 'Poison', desc: 'Turns its damage to Poison, 5% more damage. Stacks.' },
    sharp:    { name: 'Extra Sharp', icon: 'sharp', a: { crit: .2, critm: .5 }, desc: '+20% critical chance and +50% critical damage.' },
    sticky:   { name: 'Sticky Residue', icon: 'sticky', f: { sticky: 1 }, desc: 'Hits leave a patch on the ground that keeps hurting.' },
    hexed:    { name: 'Jinxed', icon: 'hex', needNot: ['curse', 'fate'], f: { hexed: 1 }, tag: 'Curse', desc: 'One hit in four Hexes. Hexed monsters explode and pass it on.' },
    leech:    { name: 'Thirsty Wick', icon: 'leech', a: { leech: .012 }, desc: 'Heals you for a sliver of the damage it does.' },
    cull:     { name: 'Loose Ends', icon: 'cull', f: { cull: .16 }, desc: 'Finishes off monsters below 16% life (bosses below 5%).' },
    snowball: { name: 'Snowball', icon: 'snow', f: { snowball: 1 }, desc: 'Gains 1% damage for every 3 monsters it beats this run, up to 200%.' },
    lasting:  { name: 'Long Lasting', icon: 'time', needNot: ['nova', 'zap', 'snip', 'fate'], m: { dur: 1.7, dmg: 1.12 }, desc: 'Lasts 70% longer. 12% more damage.' },
    vacuum:   { name: 'Vacuum', icon: 'vac', f: { vacuum: 1 }, m: { area: 1.1 }, desc: 'Pulls monsters towards whatever it hits. 10% bigger.' }
  };

  // KEYSTONES are laundry care labels. Big upside, real cost.
  D.KEYSTONES = {
    delicate: { name: 'Delicates Only', icon: 'k_delicate', up: 'Deal 90% more damage.', down: 'Your maximum life is halved.', stats: { more: .9, lifemore: -.5 } },
    tumble:   { name: 'Do Not Stop Tumbling', icon: 'k_tumble', up: 'Up to 110% more damage while moving.', down: 'Deal 50% less damage while standing still.', flags: ['tumble'] },
    flat:     { name: 'Dry Flat', icon: 'k_flat', up: 'Stand still and your thread ties Knots around you by itself. 40% more damage.', down: 'Moving leaves no thread at all.', stats: { more: .4 }, flags: ['flat'] },
    wring:    { name: 'Wring Thoroughly', icon: 'k_wring', up: 'Knots are 150% stronger.', down: 'Your thread is 40% shorter and skills cast 20% slower.', stats: { knot: 1.5, thread: -.4, ratemore: -.2 } },
    hand:     { name: 'Hand Wash Only', icon: 'k_hand', up: 'Puppets and bobbins deal 130% more damage, and you get 2 more of each.', down: 'Everything you do yourself deals 65% less.', stats: { minions: 2, totems: 2 }, flags: ['handwash'] },
    separate: { name: 'Wash Separately', icon: 'k_separate', up: 'Skills cast 25% more often for every empty skill slot, and deal 35% more.', down: 'You can only ever hold three skills.', flags: ['separate'] },
    mixed:    { name: 'Mixed Colours', icon: 'k_mixed', up: '22% more damage for each different element you use. Every hit can cause any ailment.', down: 'Critical hits never happen.', flags: ['mixed'] },
    bleach:   { name: 'Bleach Freely', icon: 'k_bleach', up: 'Every hit is a critical hit.', down: 'You take 75% more damage.', flags: ['bleach'], stats: { taken: .75 } },
    dry:      { name: 'Dry Clean Only', icon: 'k_dry', up: 'All healing becomes exploding damage around you instead, 90 times over.', down: 'You cannot be healed by anything.', flags: ['dryclean'], stats: { regen: 3 } },
    baron:    { name: 'Hang To Dry', icon: 'k_baron', up: 'Every skill is cast by bobbins as well, and all your bobbins last twice as long.', down: 'Your own casts are 60% slower.', flags: ['baron'] },
    expire:   { name: 'Hex-piry Date', icon: 'k_expire', up: 'Hex never expires, spreads twice as far and explodes more than twice as hard.', down: 'Unhexed monsters take 45% less damage.', flags: ['expire'] },
    rinse:    { name: 'Extra Rinse', icon: 'k_rinse', up: 'Everything has a 60% chance to echo, and echoes can echo.', down: 'Skills cast 30% slower.', stats: { echo: .6, ratemore: -.3 }, flags: ['reecho'] }
  };
})(globalThis.FH = globalThis.FH || {});
