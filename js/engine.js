// THE ENGINE. Runs headless (bots, tests) or with a renderer listening to emit().
// All run state lives in this.G, which is plain JSON, so a run can be frozen and thawed exactly.
(function (FH) {
  const D = FH.D, TAU = Math.PI * 2, hyp = Math.hypot, min = Math.min, max = Math.max;
  const CELL = 48, GW = 46, GH = 46, HALF = GW >> 1;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const adiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  FH.util = { clamp, adiff, TAU };
  const CAP = { proj: 420, zone: 60, boom: 26, cast: 36, queue: 260, gem: 260, enemy: 560, eb: 160 };

  class Sim {
    constructor(opt, saved) {
      this.emit = () => { };
      this.view = { w: 400, h: 1025 };
      this.input = { x: 0, y: 0 };
      this.grid = new Int32Array(GW * GH); this.next = new Int32Array(1200); this.bigs = [];
      this.cell = new Uint8Array(GW * GH); // thread presence
      if (saved) { this.G = saved; this.compile(); return; }
      const H = D.HEROES[opt.hero], R = D.REGIONS[opt.region];
      const G = this.G = {
        v: 2, seed: (opt.seed || Math.floor(Math.random() * 1e9)) >>> 0 || 1, t: 0, st: 0, hero: opt.hero, region: opt.region, tier: opt.tier || 0, mods: opt.mods || [], len: opt.len || 600,
        baseStats: opt.stats || [], baseFlags: opt.flags || [], runStats: [], runFlags: [], world: { hp: 0, spd: 0, dmg: 0, dens: 0 },
        x: 0, y: 0, vx: 0, vy: 0, fx: 1, fy: 0, hp: 1, inv: 0, still: 0, zoom: 0, tr: [], trL: 0, spA: 0, cut: 0, dig: 0, boost: 0,
        lvl: 1, xp: 0, need: D.XP(1), pend: 0, sk: [], keys: [], keyAt: [8, 18, 30], rr: 3, ban: 3, banned: {}, lock: null, ch: null, owed: { runes: 0, keystone: 0 },
        weave: 0, weaveT: 0, sig: 0, fort: null, lava: 0, nid: 1, kills: 0, knots: 0, best: 0, caught: 0, lint: 0, loot: [], hurtBy: '', revived: 0,
        e: [], p: [], z: [], n: [], j: [], o: [], c: [], w: [], to: [], mi: [], g: [], eb: [], hz: [], q: [], props: [],
        beat: 0, beats: D.BEATS.map(b => b.pick[0]), hazT: 0, hazK: 0, boss: 0, arena: null, over: 0, msg: '', dealt: 0, dps: 0, dpsA: 0, spawnAcc: 0, bknot: 0, mknot: 0, slip: 0, seen: {}, dyn: 1, taken: {}
      };
      G.beats = D.BEATS.map(b => b.pick[Math.floor(this.rnd() * b.pick.length)]);
      (G.mods || []).forEach(m => { const M = D.MAPMODS[m]; if (M.stats) G.runStats.push(M.stats); if (M.world) for (const k in M.world) G.world[k] = (G.world[k] || 0) + M.world[k]; });
      this.allowSkills = opt.skills; G.allowSkills = opt.skills || null; G.allowRunes = opt.runes || null; G.allowKeys = opt.keys !== false;
      this.addSkill(H.start);
      if (opt.extra) opt.extra.forEach(s => { this.addSkill(s[0], s[1]); });
      this.compile();
      if (this.F.oddsock) { const c = D.BASE_SKILLS.filter(k => k !== H.start && (!opt.skills || opt.skills.includes(k))); this.addSkill(c[Math.floor(this.rnd() * c.length)], 4); this.compile(); }
      G.hp = this.life; G.rr += this.st.reroll || 0;
      const first = Object.keys(D.REGIONS[opt.region].waves[0][1])[0]; [[0, -215, 9], [-150, 330, 6]].forEach(h => { for (let k = 0; k < h[2]; k++) this.spawn(first, h[0] + (this.rnd() - .5) * 90, h[1] + (this.rnd() - .5) * 70); });
      if (H.passiveFlag === 'jasper') G.ted = { x: -60, y: 0, vx: 0, vy: 0 };
    }
    rnd() { let s = this.G.seed; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.G.seed = s >>> 0 || 1; return (s >>> 0) / 4294967296; }
    ri(n) { return Math.floor(this.rnd() * n); }

    // ---------- BUILD COMPILER ----------
    addSkill(id, lv) { this.G.sk.push({ id, lv: lv || 1, r: [], t: .3, kills: 0, dealt: 0, batn: 0, off: 0 }); }
    sockets(sl) { const f = D.SKILLS[sl.id].fused; return (f ? 4 : sl.lv >= 5 ? 3 : sl.lv >= 3 ? 2 : 1) + (this.F && this.F.emperor ? 1 : 0); }
    maxLv(sl) { return 5; }
    slots() { return max(1, (this.F.separate ? 3 : 5) + (this.st.slots || 0)); }
    fits(rid, sl) { const R = D.RUNES[rid], s = D.SKILLS[sl.id]; if (sl.r.includes(rid)) return false; if (R.need && !R.need.includes(s.shape)) return false; if (R.needNot && R.needNot.includes(s.shape)) return false; if (R.conv && sl.r.some(q => D.RUNES[q].conv)) return false; return true; }
    open(rid) { return this.G.sk.map((s, i) => i).filter(i => this.G.sk[i].r.length < this.sockets(this.G.sk[i]) && this.fits(rid, this.G.sk[i])); }
    compile() {
      const G = this.G, H = D.HEROES[G.hero], st = {}, F = { [H.passiveFlag]: 1 };
      const mult = { more: 1, lifemore: 1, xpmore: 1, ratemore: 1, healmore: 1 };
      const add = o => { for (const k in o) if (k in mult) mult[k] *= 1 + o[k]; else st[k] = (st[k] || 0) + o[k]; };
      add(H.stats); G.baseStats.forEach(add); G.runStats.forEach(add);
      G.baseFlags.concat(G.runFlags).forEach(f => F[f] = 1);
      G.keys.forEach(k => { const K = D.KEYSTONES[k]; if (K.stats) add(K.stats); (K.flags || []).forEach(f => F[f] = 1); });
      this.st = st; this.F = F; this.mult = mult;
      const g = k => st[k] || 0;
      this.life = max(1, Math.round((H.life + g('life') + G.lvl * 1.5) * (1 + g('lifep')) * mult.lifemore));
      if (G.hp > this.life) G.hp = this.life;
      this.speed = H.speed * (1 + g('move')) * (F.statue ? .7 : 1);
      this.threadL = max(200, (800 + G.lvl * 5) * (1 + g('thread'))); this.snapR = 66 * (1 + g('thread') * .3);
      this.weaveMax = 10 + g('weave');
      this.knotM = max(.2, 1 + g('knot'));
      this.pick = 72 * (1 + g('pickup'));
      const els = new Set(); let one = null, oneOk = true;
      G.sk.forEach(sl => { let el = D.SKILLS[sl.id].el; sl.r.forEach(r => { if (D.RUNES[r].conv) el = D.RUNES[r].conv; }); els.add(el); if (one === null) one = el; else if (one !== el) oneOk = false; });
      let glob = mult.more;
      if (F.mixed) glob *= 1 + .22 * els.size;
      if (F.onetrue && oneOk) glob *= 1.6;
      const empties = F.separate ? max(0, this.slots() - G.sk.length) + 2 : 0;
      if (F.separate) glob *= 1.35;
      if (F.tape) glob *= 1 + this.threadL / 16 / 100;
      this.S = G.sk.map((sl, i) => {
        const d = D.SKILLS[sl.id], S = { i, id: sl.id, d, shape: d.shape, el: d.el, dmg: d.dmg * (1 + .3 * (sl.lv - 1)), cd: d.cd, count: d.count || 1, area: d.area || 0, speed: d.speed || 300, dur: d.dur || 1, pierce: d.pierce || 0, chain: d.chain || 0, fork: 0, crit: .05 + (d.crit || 0) + g('crit'), critm: 1 + g('critm'), echo: g('echo'), leech: g('leech'), range: d.range || 300, limit: d.limit || 0, f: {}, tags: {}, rate: 1 };
        d.tags.forEach(t => S.tags[t] = 1);
        const L = d.lv || {}; for (const l in L) if (sl.lv >= +l) for (const k in L[l]) S[k] += L[l][k];
        if (d.fused) { S.area *= 1 + .06 * (sl.lv - 1); if (sl.lv >= 3) S.count++; }
        let ra = 1, du = 1, ar = 1;
        sl.r.forEach(r => { const R = D.RUNES[r]; if (R.conv) { S.el = R.conv; ['Physical', 'Fire', 'Cold', 'Lightning', 'Poison'].forEach(t => delete S.tags[t]); } if (R.tag) S.tags[R.tag] = 1; if (R.a) for (const k in R.a) S[k] += R.a[k]; if (R.m) for (const k in R.m) { if (k === 'rate') ra *= R.m[k]; else if (k === 'dur') du *= R.m[k]; else if (k === 'area') ar *= R.m[k]; else S[k] *= R.m[k]; } if (R.f) Object.assign(S.f, R.f); });
        S.count += g('count') - (F.single ? 1 : 0); S.count = max(1, S.count);
        let inc = 1 + g('dmg') + (S.el === 'hex' ? g('curse') * .5 : g(S.el));
        if (S.tags.Projectile) inc += g('proj'); if (S.tags.Area) inc += g('aoe'); if (S.tags.Orbit || S.tags.Melee) inc += g('melee');
        S.dmg *= max(.1, inc) * glob;
        S.rate = (1 + g('rate')) * ra * mult.ratemore * (1 + .25 * empties);
        S.area *= ar * (1 + g('area')); S.dur *= du * (1 + g('dur'));
        if (F.bleach) S.crit = 1; if (F.mixed) S.crit = 0;
        S.icd = S.cd / S.rate;
        if (S.shape === 'totem') S.limit += g('totems'); if (S.shape === 'minion') S.limit = d.big ? min(5, (S.count + g('minions')) * (F.holding ? 2 : 1)) : (S.limit + g('minions') + S.count - 1) * (F.holding ? 2 : 1);
        if (S.shape === 'theatre') S.limit = (S.limit + g('minions') + g('totems') * 2) * (F.holding ? 2 : 1);
        return S;
      });
      this.regen = g('regen') + .35; this.healM = mult.healmore;
      const by = { self: F.handwash ? .35 : 1, totem: (1 + g('totem')) * (F.handwash ? 2.3 : 1), minion: (1 + g('minion')) * (F.handwash ? 2.3 : 1) }; this.by = by;
    }
    tier() { const t = this.G.tier; return 1 + t * .8 + t * t * .16; }
    hpScale() { const m = this.G.t / 60; return (1.6 + m * .75 + m * m * .45 + Math.pow(max(0, m - 4), 3) * 1.15) * this.tier() * (D.REGIONS[this.G.region].hard || 1) * (1 + this.G.world.hp); }
    dmgScale() { return (1 + this.G.t / 60 * .09 + max(0, this.G.t / 60 - 5) * .15) * (1 + this.G.tier * .17) * (1 + this.G.world.dmg); }

    // ---------- FREEZE / THAW ----------
    freeze() { return JSON.stringify(this.G, (k, v) => typeof v === 'number' && v % 1 ? Math.round(v * 1000) / 1000 : v); }

    // ---------- SPACE ----------
    buildGrid() {
      const G = this.G, g = this.grid, nx = this.next, E = G.e; g.fill(-1); this.bigs.length = 0; this.ox = Math.floor(G.x / CELL) - HALF; this.oy = Math.floor(G.y / CELL) - HALF;
      for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.r > 26) { this.bigs.push(e); continue; } const cx = Math.floor(e.x / CELL) - this.ox, cy = Math.floor(e.y / CELL) - this.oy; if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) continue; const c = cy * GW + cx; nx[i] = g[c]; g[c] = i; }
    }
    near(x, y, r, fn) { // calls fn(e) for monsters whose body overlaps the circle. fn returns true to stop
      const E = this.G.e, x0 = clamp(Math.floor((x - r - 24) / CELL) - this.ox, 0, GW - 1), x1 = clamp(Math.floor((x + r + 24) / CELL) - this.ox, 0, GW - 1), y0 = clamp(Math.floor((y - r - 24) / CELL) - this.oy, 0, GH - 1), y1 = clamp(Math.floor((y + r + 24) / CELL) - this.oy, 0, GH - 1);
      for (const e of this.bigs) if (e.hp > 0 && !e.hid) { const dx = e.x - x, dy = e.y - y, q = r + e.r; if (dx * dx + dy * dy < q * q && fn(e)) return; }
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let i = this.grid[cy * GW + cx]; i >= 0; i = this.next[i]) { const e = E[i]; if (!e || e.hp <= 0) continue; const dx = e.x - x, dy = e.y - y, q = r + e.r; if (dx * dx + dy * dy < q * q && fn(e)) return; }
    }
    onScreen(e, pad) { return Math.abs(e.x - this.G.x) < this.view.w / 2 + (pad || 0) && Math.abs(e.y - this.G.y) < this.view.h / 2 + (pad || 0); }
    targets(x, y, range, n, skip) { // n nearest visible monsters
      const out = [], ds = [], E = this.G.e, r2 = range * range;
      for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.hp <= 0 || e.hid || e.chT > 0 || (skip && skip.includes(e.id))) continue; const dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy; if (d > r2 || (out.length === n && d >= ds[n - 1])) continue; let k = min(out.length, n - 1); while (k > 0 && ds[k - 1] > d) { ds[k] = ds[k - 1]; out[k] = out[k - 1]; k--; } ds[k] = d; out[k] = e; }
      return out;
    }
    crowd(x, y, range) { // a monster in the thickest bit of the crowd
      const E = this.G.e; let best = null, bs = -1; if (!E.length) return null;
      for (let k = 0; k < 14; k++) { const e = E[this.ri(E.length)]; if (e.hp <= 0 || e.hid || e.chT > 0) continue; const d = hyp(e.x - x, e.y - y); if (d > range) continue; let c = e.r > 26 ? 6 : 0; const cx = Math.floor(e.x / CELL) - this.ox, cy = Math.floor(e.y / CELL) - this.oy; if (cx > 0 && cy > 0 && cx < GW - 1 && cy < GH - 1) for (let i = this.grid[cy * GW + cx]; i >= 0; i = this.next[i]) c++; c += this.rnd() * .5; if (c > bs) { bs = c; best = e; } }
      return best || this.targets(x, y, range, 1)[0] || null;
    }

    // ---------- DAMAGE ----------
    hit(e, amt, S, by, dep, o) {
      if (e.hp <= 0 || e.hid || e.chT > 0) return 0; const G = this.G, F = this.F; o = o || 0;
      let el = o.el || (S ? S.el : 'phys'), crit = false;
      if (!o.raw) {
        amt *= G.dyn * (this.by[by] || 1);
        if (S && this.rnd() < S.crit && !o.dot) { crit = true; amt *= 1 + S.critm; if (S.crit > 1) amt *= 1 + (S.crit - 1) * .5; }
      }
      if (e.hxT > 0) amt *= 1.2; else if (F.expire) amt *= .55;
      if (e.shT > 0) amt *= 1 + .2 * (1 + (this.st.ail || 0)); if (e.frT > 0) amt *= 1.25; if (e.knT > 0) amt *= 1.15;
      if (e.boss && e.age > 40) amt *= 1 + (e.age - 40) * .05; if (e.arm) amt *= .3; else if (e.ai === 'shield' && !(e.knT > 0) && !(e.stT > 0) && !o.dot) { const a = Math.atan2(e.vy, e.vx); if (Math.abs(adiff(Math.atan2(G.y - e.y, G.x - e.x), a)) < 1 && by === 'self') amt *= .45; }
      if (S && S.f.snowball) amt *= 1 + min(2, G.sk[S.i] ? G.sk[S.i].kills / 300 : 0);
      if (!(amt > 0)) return 0;
      const was = e.hp; if (e.boss) { const fl = this.act(e); if (e.hp - amt < fl) amt = max(0, e.hp - fl); } e.hp -= amt; e.fl = .1; const real = min(was, amt); G.dealt += real; G.dpsA += real; if (S && G.sk[S.i]) G.sk[S.i].dealt += real;
      e.na += real; if (crit) e.nc = 1; e.nel = el;
      if (S && !o.raw) {
        const k = S.leech; if (k && !o.dot) this.heal(min(3, real * k), 1);
        if (!o.dot || o.zone) {
          let a = el; if (F.mixed) a = ['fire', 'cold', 'light', 'poison'][this.ri(4)];
          const ail = 1 + (this.st.ail || 0), q = o.dot ? .4 : 1;
          if (a === 'fire') {
            if (e.frT > 0 && dep < 3) { e.frT = 0; this.react('steam', e); this.boom(e.x, e.y, 66, amt * 1.2 * (F.storm ? 3 : 1), S, by, dep + 1, { el: 'fire', k: 'steam' }); }
            if (e.pD > amt * .8 && e.pD > 4 && dep < 3) { const pd = e.pD * 2.2; e.pD = 0; this.react('pop', e); this.boom(e.x, e.y, 74, pd * (F.storm ? 3 : 1), S, by, dep + 1, { el: 'poison', k: 'pop', raw: 1 }); }
            const b = amt * .3 * ail * q * (F.kettlehat ? 4 : 1); if (b > e.bD || e.bT <= 0) { e.bD = b; e.dS = S.i; } e.bT = 3;
          } else if (a === 'poison') { e.pD += amt * .3 * ail * q; e.pT = 4; e.dS = S.i; }
          else if (a === 'cold') {
            e.cT = 2.2; const big = e.boss || e.mini; e.fz += (amt / e.mhp * 1.6 + .09) * q * (F.beanie ? 2 : 1) * (big ? .12 : 1);
            if (e.fz >= 1) { e.fz = big ? -1 : 0; e.frT = big ? .8 : 1.7 * (1 + (this.st.dur || 0) * .5); this.emit('freeze', e.x, e.y, e.r); }
          } else if (a === 'light') {
            if (this.rnd() < .35 * q) e.shT = 3.5;
            if (e.cT > 0 && dep < 2 && !o.cond && !o.dot) { const t = this.targets(e.x, e.y, 110, 4, [e.id]).find(q => q.cT > 0); if (t) { this.react('conduct', e); this.emit('arc', e.x, e.y, t.x, t.y); this.hit(t, amt * .5 * (F.storm ? 3 : 1), S, by, dep + 1, { cond: 1 }); } }
          }
          if (el === 'hex' && !o.dot && S.shape !== 'curse') this.hexit(e, S, 5);
          if (crit && e.frT > 0 && el === 'phys' && dep < 3 && !e.boss) { e.frT = 0; this.react('shatter', e); this.boom(e.x, e.y, 78, (amt * .6 + e.mhp * .1) * (F.storm ? 3 : 1), S, by, dep + 1, { el: 'cold', k: 'shatter', raw: 1 }); }
        }
        const f = S.f;
        if (!o.dot) {
          if (f.hexed && this.rnd() < .25) this.hexit(e, S, 5);
          if (f.sticky && this.rnd() < .22) this.zone(e.x, e.y, 34, 2.4, amt * .5, S, by, 'sticky');
          if (f.vacuum && !e.boss) this.pull(e.x, e.y, 90, 110);
          if (crit && f.eureka && dep < 2 && G.t - (G.sk[S.i].eu || 0) > .3) { G.sk[S.i].eu = G.t; const c = this.S.filter(q => q.i !== S.i); if (c.length) { this.emit('trigger', e.x, e.y); this.cast(c[this.ri(c.length)], e.x, e.y, { by, mul: .6, dep: dep + 1 }); } }
        }
        if (f.cull && e.hp > 0 && e.hp < e.mhp * (e.boss ? .05 : f.cull)) { this.emit('cull', e.x, e.y); e.hp = 0; }
      }
      if (e.hp <= 0) this.kill(e, S, by, dep);
      return amt;
    }
    act(e) { const a = e.age || 0; return e.mhp * (a < 6 ? .67 : a < 13 ? .34 : 0); } // a boss always gets to perform all three acts
    react(id, e) { if (!this.G.seen[id]) { this.G.seen[id] = 1; this.emit('discover', e.x, e.y, id); } }
    hexit(e, S, dur, strong) { if (e.hp <= 0) return; e.hxT = this.F.expire ? 999 : max(e.hxT, dur * (1 + (this.st.dur || 0))); e.hxS = S ? S.i : -1; e.hxP = max(e.hxP || 0, (S ? S.dmg : 10) * (strong ? 2 : 1)); }
    hexpop(e, S, by, dep) {
      const x3 = this.F.expire ? 2.5 : 1, P = (e.hxP * 1.7 + e.mhp * (e.boss ? .002 : e.mini ? .01 : .065)) * (1 + (this.st.curse || 0)) * x3; e.hxT = 0; const R = 72 * (this.F.expire ? 1.5 : 1) * (1 + (this.st.area || 0));
      const hs = this.S[e.hxS] || S; this.boom(e.x, e.y, R, P, hs, by, dep + 1, { el: 'hex', k: 'hex', raw: 1, hx: 1 });
      if (this.F.manners) this.heal(1);
      if (hs && hs.d.hatch && this.G.p.length < 300) this.moth(hs, e.x, e.y, by, dep + 1, .5, 1);
    }
    kill(e, S, by, dep) {
      if (e.dead) return; e.dead = 1; e.hp = 0; const G = this.G, F = this.F; G.kills++; const sl = S && G.sk[S.i];
      this.emit('die', e.x, e.y, e.t, e.r, e.fx, e.el);
      if (e.boss || e.mini || e.el) this.bigKill(e);
      if (sl) { sl.kills++; if (S.f.baton && dep < 2 && ++sl.batn >= 8) { sl.batn = 0; const n = this.S[(S.i + 1) % this.S.length]; if (n && n !== S) { this.emit('trigger', e.x, e.y); this.cast(n, e.x, e.y, { by, mul: .8, dep: dep + 1 }); } } if (S.f.popcorn) this.boom(e.x, e.y, 58, e.mhp * .15 + S.dmg * .3, S, by, dep + 1, { raw: 1, k: 'pop2', el: S.el, bf: .3 }); }
      if (e.hxT > 0) this.hexpop(e, S, by, dep);
      if (F.kettlehat && e.bT > 0) { this.near(e.x, e.y, 80, q => { if (q !== e) { q.bT = 3; q.bD = max(q.bD, e.bD * .8); q.dS = e.dS; } }); this.emit('burnspread', e.x, e.y); }
      if (F.cardigan && e.pD > 0 && G.p.length < 260) this.moth(S || this.S[0], e.x, e.y, by, dep + 1, .6);
      if (F.beanie && e.frT > 0 && G.p.length < 260) for (let k = 0; k < 6; k++) this.shot({ k: 'ice', s: S ? S.i : 0, x: e.x, y: e.y, a: k * TAU / 6, v: 300, r: 7, d: (S ? S.dmg : 10) * .6, t: .5, p: 1, by, dep: dep + 1, el: 'cold' });
      const T = D.MONSTERS[e.t]; G.sig = min(100, G.sig + .32 * (1 + (this.st.sig || 0)));
      if (T.split && !e.el) for (let k = 0; k < 2; k++) this.spawn(T.split, e.x + (k ? 9 : -9), e.y, 0, 1);
      if (G.world.pops && this.rnd() < .07) this.haz({ k: 'circ', x: e.x, y: e.y, r: 46, t: 1.1, d: 14 });
      this.gem(e.x, e.y, T.xp * (e.el ? 6 : 1) * (e.knT > 0 ? 1.5 : 1));
      if (this.rnd() < .002) this.drop(e.x, e.y, 'lint', 1 + this.ri(3)); if (this.rnd() < .0016) this.drop(e.x, e.y, 'cake', 1);
      if (this.rnd() < .00012 * (1 + (this.st.luck || 0))) this.lootDrop(e.x, e.y, 0);
    }
    bigKill(e) {
      const G = this.G; const L = this.st.luck || 0;
      if (e.el || e.mini) { this.emit('bigdie', e.x, e.y, e.r); this.lootDrop(e.x, e.y, L + (e.mini ? .8 : .1), e.mini ? 'magic' : null); if (e.mini) { this.drop(e.x + 20, e.y, 'cake', 1); this.drop(e.x - 20, e.y, 'chest', 1); } for (let k = 0; k < 2; k++) this.drop(e.x + this.rnd() * 60 - 30, e.y + this.rnd() * 60 - 30, 'lint', 2); }
      if (e.t === 'gold') { this.emit('bigdie', e.x, e.y, 30); this.lootDrop(e.x, e.y, L + 1.6, 'magic'); for (let k = 0; k < 10; k++) this.drop(e.x + this.rnd() * 90 - 45, e.y + this.rnd() * 90 - 45, 'lint', 3); }
      if (e.boss) {
        const n = G.world.boss ? 6 : 3, il = this.ilvl() + 1; for (let k = 0; k < n; k++) G.loot.push(FH.Items.roll(L + 1.6, il, () => this.rnd(), k ? 'magic' : 'rare', G.owned));
        G.loot.slice(-n).forEach(i => { if (i.rar === 'unique') this.emit('unique', e.x, e.y, i.u); }); G.lint += (30 + G.tier * 8) * (G.world.boss ? 2 : 1);
        G.over = 1; G.won = 1; G.overT = 0; G.eb.length = 0; G.hz.length = 0; this.emit('win', e.x, e.y, e.t); G.e.forEach(q => { if (q !== e && q.hp > 0) this.boom(q.x, q.y, 10, 1e9, null, 'self', 9, { raw: 1, k: 'pop2', el: 'phys', d: hyp(q.x - e.x, q.y - e.y) / 500 }); });
      }
    }
    ilvl() { return min(14, Math.floor(this.G.tier * 1.05 + this.G.t / 240) + ({ picnic: 0, denim: 1, wardrobe: 2, seam: 4 })[this.G.region]); }
    boom(x, y, r, d, S, by, dep, o) { // queued so chains ripple outward instead of locking up a frame
      const q = this.G.q; if (q.length > CAP.queue) return; o = o || {}; q.push({ k: 'boom', t: o.d !== undefined ? o.d : .05 + this.rnd() * .06, x, y, r, d, s: S ? S.i : -1, by, dep, el: o.el || (S ? S.el : 'phys'), fk: o.k || 'boom', raw: o.raw ? 1 : 0, hx: o.hx ? 1 : 0, st: o.st || 0, bf: o.bf || 1 });
    }
    doBoom(b) { const S = this.S[b.s] || null; this.emit('boom', b.x, b.y, b.r, b.fk, b.el); let sp = this.F.expire ? 7 : 3; this.near(b.x, b.y, b.r, e => { if (b.hx && sp > 0 && !(e.hxT > 0) && e.hp > 0) { sp--; this.hexit(e, S, 5); e.hxP *= .85; } if (b.st) e.stT = max(e.stT, b.st); this.hit(e, b.d * (e.boss || e.mini ? b.bf || 1 : 1), S, b.by, b.dep, { raw: b.raw, el: b.el }); }); }
    pull(x, y, r, f) { this.near(x, y, r, e => { if (e.boss || e.mini) return; const dx = x - e.x, dy = y - e.y, d = hyp(dx, dy) || 1; e.kx += dx / d * f * .5; e.ky += dy / d * f * .5; }); }
    heal(v, small) { const G = this.G; if (v <= 0 || G.over) return; v *= this.healM; if (this.F.dryclean) { G.dry = (G.dry || 0) + v; return; } if (G.hp < this.life) { G.hp = min(this.life, G.hp + v); if (!small) this.emit('heal', G.x, G.y, v); } }
    hurt(d, src) {
      const G = this.G, F = this.F; if (G.inv > 0 || G.over || this.god) return; if (G.fort && hyp(G.x - G.fort.x, G.y - G.fort.y) < G.fort.r) return;
      if (this.rnd() < min(.6, this.st.dodge || 0)) { G.inv = .3; this.emit('dodge', G.x, G.y); return; }
      const ar = max(0, this.st.armor || 0); d *= 100 / (100 + ar) * (1 + max(-.6, this.st.taken || 0)); if (G.dig) d *= .65; if (F.bigbody) d *= 1;
      d = min(d, this.life * .45); // nothing takes you from healthy to beaten in one hit
      G.hp -= d; G.inv = .8; G.hurtBy = src || 'something woolly'; G.taken[G.hurtBy] = (G.taken[G.hurtBy] || 0) + d; this.emit('hurt', G.x, G.y, d);
      this.near(G.x, G.y, 96, e => { if (e.boss || e.mini) return; const q = hyp(e.x - G.x, e.y - G.y) || 1; e.kx += (e.x - G.x) / q * 420; e.ky += (e.y - G.y) / q * 420; e.stT = max(e.stT, .25); });
      if (F.thorns && G.t - (G.th || -9) > .5) { G.th = G.t; this.S.forEach(S => this.cast(S, G.x, G.y, { by: 'self', mul: 1.3, dep: 1 })); }
      this.S.forEach(S => { if (S.f.ouch) for (let k = 0; k < 4; k++) G.q.push({ k: 'cast', t: k * .1, i: S.i, x: G.x, y: G.y, o: { by: 'self', mul: 1, dep: 1 } }); });
      if (G.hp <= 0) { if (F.revive && !G.revived) { G.revived = 1; G.hp = this.life * .5; G.inv = 3; this.emit('revive', G.x, G.y); this.boom(G.x, G.y, 420, 400 * this.hpScale(), null, 'self', 1, { raw: 1, k: 'big' }); } else { G.hp = 0; G.over = 1; G.won = 0; G.overT = 0; this.emit('lose', G.x, G.y); } }
    }

    // ---------- CASTING ----------
    cast(S, x, y, o) { // o: by, mul, dep, fo(llow id), K (knot)
      if (!S) return; const G = this.G; o = o || {}; o.by = o.by || 'self'; o.mul = o.mul || 1; o.dep = o.dep || 0;
      if (this.budget <= 0) { if (G.q.length < CAP.queue) G.q.push({ k: 'cast', t: .05, i: S.i, x, y, o }); return; } this.budget--;
      if (o.K) this.knotCast(S, o.K, o); else this['c_' + S.shape](S, x, y, o);
      const canEcho = o.dep === 0 || (o.K && o.dep === 1) || (this.F.reecho && o.dep < 4); if (S.echo > 0 && canEcho && this.rnd() < S.echo) G.q.push({ k: 'cast', t: .22, i: S.i, x, y, echo: 1, o: Object.assign({}, o, { mul: o.mul * .85, dep: o.dep + 1 }) });
    }
    shot(o) { const P = this.G.p; if (P.length >= CAP.proj) return; P.push({ k: o.k, s: o.s, x: o.x, y: o.y, vx: Math.cos(o.a) * o.v, vy: Math.sin(o.a) * o.v, r: o.r, d: o.d, t: o.t, T: o.t, p: o.p || 0, c: o.c || 0, f: o.f || 0, ret: o.ret || 0, hm: o.hm || 0, by: o.by, dep: o.dep || 0, el: o.el, h: [], z: o.z || 0, bm: o.bm || 0, hx: o.hx || 0, bn: this.F.yarnball && !o.nb ? 2 : 0, sk: o.sk || 0, sv: o.sv || 0 }); }
    pshot(S, x, y, a, o, ex) { this.shot(Object.assign({ k: S.d.icon, s: S.i, x, y, a, v: S.speed, r: S.area, d: S.dmg * o.mul, t: S.dur, p: S.pierce, c: S.chain, f: S.fork, ret: S.f.ret, hm: S.f.home ? 1 : 0, by: o.by, dep: o.dep, el: S.el, z: S.d.zap || 0, sk: S.f.skewer ? 1 : 0 }, ex)); }
    c_proj(S, x, y, o) {
      const T = this.targets(x, y, S.range, S.count); if (!T.length) return; this.emit('cast', x, y, S.id);
      for (let k = 0; k < S.count; k++) { const e = T[k % T.length], sp = k >= T.length ? (k - T.length + 1) * .14 * (k % 2 ? 1 : -1) : 0; this.pshot(S, x, y, Math.atan2(e.y - y, e.x - x) + sp, o); }
    }
    c_spiral(S, x, y, o) { this.emit('cast', x, y, S.id); const n = 8 + S.count * 2, a0 = this.rnd() * TAU; for (let k = 0; k < n; k++) this.G.q.push({ k: 'shot', t: k * .045, i: S.i, x: o.fix || o.fo === -1 || o.dep || o.by !== 'self' ? x : null, y, a: a0 + k * 2.1, o: { by: o.by, mul: o.mul, dep: o.dep } }); }
    c_slam(S, x, y, o) { for (let k = 0; k < S.count; k++) { const e = this.crowd(x, y, S.range); if (!e) return; this.slam(S, e.x + e.vx * .25, e.y + e.vy * .25, S.area, .3 + k * .1, o, 1); } }
    slam(S, x, y, r, t, o, m) { this.emit('iron', x, y, r, t); this.G.q.push({ k: 'boom', t, x, y, r, d: S.dmg * o.mul * m, s: S.i, by: o.by, dep: o.dep, el: S.el, fk: 'iron', raw: 0, hx: 0, st: .15, zone: S.id === 'iron' ? S.dur : 0 }); }
    c_zap(S, x, y, o) { const T = this.targets(x, y, S.range, S.count); T.forEach(e => this.zap(S, x, y, e, S.chain, S.dmg * o.mul, o)); if (T.length) this.emit('cast', x, y, S.id); }
    zap(S, x, y, e, n, d, o) { const done = []; let px = x, py = y, k = 0; while (e && k++ <= n) { this.emit('arc', px, py, e.x, e.y, S.el); done.push(e.id); px = e.x; py = e.y; this.hit(e, d, S, o.by, o.dep); e = this.targets(px, py, S.d.zap ? 120 : S.area, 1, done)[0]; } }
    c_nova(S, x, y, o) {
      this.emit('cast', x, y, S.id); const nv = (X, Y, m, el) => { if (this.G.n.length < 40) this.G.n.push({ x: X, y: Y, r: 4, R: S.area * m, v: S.area * m / .42, d: S.dmg * o.mul, s: S.i, by: o.by, dep: o.dep, fz: o.fz || 0, el: el || S.el }); };
      if (S.d.mixed) { const T = this.targets(x, y, 380, 16); for (let k = 0; k < S.count; k++) { const e = T.length ? T[this.ri(T.length)] : { x, y }; nv(e.x, e.y, 1, this.G.sk[S.i].r.some(r => D.RUNES[r].conv) ? S.el : k % 2 ? 'cold' : 'fire'); } return; }
      nv(x, y, 1); if (S.count > 1) this.targets(x, y, 260, 8).slice(-S.count + 1).forEach(e => nv(e.x, e.y, .7));
    }
    c_orbit(S, x, y, o) { this.emit('cast', x, y, S.id); const O = this.G.o; if (O.length > 14) O.shift(); O.push({ x, y, fo: o.fo === undefined ? (o.dep || o.by !== 'self' ? -1 : 0) : o.fo, n: S.count, R: o.R || S.area * (1 + .28 * (o.dep || 0)), a: this.rnd() * TAU, t: S.dur, d: S.dmg * o.mul, s: S.i, by: o.by, dep: o.dep, w: S.speed * (o.dep % 2 ? -1 : 1) }); }
    c_totem(S, x, y, o) { this.plant(S, x, y, o, 0, 1); }
    plant(S, x, y, o, car, oc) {
      const G = this.G, lim = car ? 2 + (this.st.totems || 0) : S.limit; for (let k = 0; k < (car ? 1 : S.count); k++) {
        const mine = G.to.filter(t => t.s === S.i && t.car === car && t.k === 'bob'); if (mine.length >= lim) { const old = mine[0]; if (this.F.everlast) this.boom(old.x, old.y, 90, S.dmg * 6 * o.mul, S, 'totem', 1, { k: 'big' }); G.to.splice(G.to.indexOf(old), 1); }
        const a = this.rnd() * TAU, d = k || mine.length ? 34 + this.rnd() * 40 : 14; G.to.push({ k: 'bob', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, s: S.i, car, t: this.F.everlast ? 1e9 : max(car ? 9 : 0, S.dur) * (this.F.baron ? 2 : 1), tk: .2, oc, mul: o.mul, id: G.nid++, b: 0 }); this.emit('plant', x, y);
      }
    }
    c_theatre(S, x, y, o) { const G = this.G, mine = G.to.filter(t => t.s === S.i && t.k === 'stage'); if (mine.length >= S.d.stages + S.count - 1) { if (o.dep) return; G.to.splice(G.to.indexOf(mine[0]), 1); } const a = this.rnd() * TAU; G.to.push({ k: 'stage', x: x + Math.cos(a) * 40, y: y + Math.sin(a) * 40, s: S.i, car: 0, t: this.F.everlast ? 1e9 : S.dur, tk: .1, oc: 1, mul: o.mul, id: G.nid++, b: 0 }); this.emit('plant', x, y); }
    c_minion(S, x, y, o) { this.puppet(S, x, y, o.mul, S.dur); }
    puppet(S, x, y, mul, dur, over) { const M = this.G.mi, n = M.filter(m => m.s === S.i).length; if (n >= S.limit + (over || 0) || M.length > 44) { const m = M.find(m => m.s === S.i); if (m) m.t = max(m.t, dur); return; } const big = S.d.big; M.push({ x: x + this.rnd() * 30 - 15, y: y + this.rnd() * 30 - 15, vx: 0, vy: 0, s: S.i, t: dur, tk: .2, tg: 0, b: 0, big: big ? 1 : 0, mul, hv: this.rnd(), ct: this.rnd() }); this.emit('puppet', x, y); }
    moth(S, x, y, by, dep, mul, hx) { this.shot({ k: S.id === 'flame' ? 'fmoth' : 'moth', s: S.i, x, y, a: this.rnd() * TAU, v: S.shape === 'moth' ? S.speed : 200, r: 10, d: S.dmg * mul, t: 3.6, p: 1, by, dep, el: 'poison', hm: 2, hx, nb: 1 }); }
    c_moth(S, x, y, o) { this.emit('cast', x, y, S.id); for (let k = 0; k < S.count; k++) this.pshot(S, x, y, this.rnd() * TAU, o, { k: S.d.boom ? 'fmoth' : 'moth', hm: 2, bm: S.d.boom || 0, nb: 1 }); }
    c_curse(S, x, y, o) { for (let k = 0; k < S.count; k++) { const e = this.crowd(x, y, S.range); if (!e) return; this.hexArea(S, e.x, e.y, S.area, o); } }
    hexArea(S, x, y, r, o, strong) { this.emit('hex', x, y, r); this.near(x, y, r, e => { this.hexit(e, S, S.dur, strong); this.hit(e, S.dmg * o.mul, S, o.by, o.dep); }); }
    c_jet(S, x, y, o) { const T = this.targets(x, y, S.range, 1)[0]; const a = T ? Math.atan2(T.y - y, T.x - x) : Math.atan2(this.G.fy, this.G.fx); this.emit('cast', x, y, S.id); for (let k = 0; k < S.count; k++) if (this.G.j.length < 24) this.G.j.push({ x, y, fo: o.dep || o.by !== 'self' ? -1 : 0, a: a + k * TAU / S.count, t: S.dur, tk: 0, R: S.area, d: S.dmg * o.mul, s: S.i, by: o.by, dep: o.dep }); }
    c_snip(S, x, y, o) { const T = this.targets(x, y, S.range, S.count); T.forEach((e, k) => this.snip(S, e.x, e.y, S.area, S.dmg * o.mul, o, Math.atan2(e.y - y, e.x - x))); }
    snip(S, x, y, r, d, o, a) { this.emit('snip', x, y, r, a); this.near(x, y, r, e => { this.hit(e, d, S, o.by, o.dep); }); }
    c_cloud(S, x, y, o) { const C = this.G.c, mine = C.filter(c => c.s === S.i && !c.pk); for (let k = 0; k < S.count; k++) { if (!o.pk && mine.length + k >= S.limit + this.S[S.i].count - 1) { if (mine[0]) mine[0].t = S.dur; continue; } if (C.length > 9) C.shift(); C.push({ x: x + k * 40, y: y - 30, t: S.dur, tk: .2, R: S.d.storm ? 9999 : S.area, d: S.dmg * o.mul, s: S.i, by: o.by, dep: o.dep, st: S.d.storm || 0, pk: o.pk || 0, ph: this.rnd() * TAU }); } this.emit('cast', x, y, S.id); }
    c_train(S, x, y, o) { for (let k = 0; k < S.count; k++) { const e = this.crowd(x, y, 380) || { x: x + 1, y }; const a = Math.atan2(e.y - y, e.x - x) + k * 1.3, off = 460; this.shot({ k: 'train', s: S.i, x: e.x - Math.cos(a) * off, y: e.y - Math.sin(a) * off, a, v: S.speed, r: S.area, d: S.dmg * o.mul, t: S.dur * .6, p: 999, by: o.by, dep: o.dep, el: S.el, nb: 1 }); } this.emit('train', x, y); }
    c_vortex(S, x, y, o, r) { for (let k = 0; k < S.count; k++) { const e = r ? { x, y } : this.crowd(x, y, S.range) || { x, y }; if (this.G.w.length < 8) this.G.w.push({ k: 'spin', x: e.x, y: e.y, R: r || S.area, t: S.dur, T: S.dur, tk: 0, d: S.dmg * o.mul, s: S.i, by: o.by, dep: o.dep, n: 0 }); } this.emit('cast', x, y, S.id); }
    c_hole(S, x, y, o, r) { const e = r ? { x, y } : this.crowd(x, y, S.range) || { x, y }; if (this.G.w.filter(w => w.k === 'hole').length < 3) this.G.w.push({ k: 'hole', x: e.x, y: e.y, R: max(r || 0, S.area), t: S.dur, T: S.dur, tk: 0, d: S.dmg * o.mul * (1 + .4 * (S.count - 1)), s: S.i, by: o.by, dep: o.dep, n: 0 }); this.emit('hole', e.x, e.y); }
    c_saw(S, x, y, o) { const live = this.G.p.filter(p => p.k === 'saw').length; for (let k = 0; k < S.count && live + k < 12; k++) this.shot({ k: 'saw', s: S.i, x, y, a: this.rnd() * TAU, v: S.speed, r: S.area, d: S.dmg * o.mul, t: S.dur, p: 9999, by: o.by, dep: o.dep, el: S.el, hm: S.f.home ? .4 : 0, nb: 1, sv: 1 }); this.emit('cast', x, y, S.id); }
    c_fate(S, x, y, o) { let any = 0; for (const e of this.G.e) { if (e.hp <= 0 || !this.onScreen(e, 20)) continue; if (e.hxT > 0) { any = 1; this.emit('snip', e.x, e.y, 34, this.rnd() * 3); if (!e.boss && e.hp < e.mhp * .4) { e.hp = 0; this.kill(e, S, o.by, o.dep); } else this.hit(e, S.dmg * o.mul * 1.6, S, o.by, o.dep); } } const T = this.targets(x, y, 320, 5 + S.count * 2); T.forEach(e => { if (!(e.hxT > 0)) { this.hexit(e, S, 6); this.hit(e, S.dmg * o.mul * .4, S, o.by, o.dep); } }); if (any) this.emit('fate', x, y); }
    zone(x, y, r, t, d, S, by, k) { const Z = this.G.z; if (Z.length >= CAP.zone) Z.shift(); Z.push({ x, y, r, t, T: t, d, s: S ? S.i : -1, by, k, tk: this.rnd() * .25 }); }

    // ---------- THE KNOT ----------
    knotCast(S, K, o) {
      const G = this.G, cs = K.ids.map(i => this.byId(i)).filter(Boolean), q = { by: o.by, mul: o.mul, dep: max(1, o.dep), fo: -1 };
      switch (S.shape) {
        case 'proj': case 'spiral': { if (S.shape === 'spiral') { this.c_spiral(S, K.x, K.y, Object.assign({ fix: 1 }, q)); } const n = min(26, 6 + S.count * 2 + (S.d.zap ? cs.length : 0)); for (let k = 0; k < n; k++) { const a = k / n * TAU; this.pshot(S, K.x + Math.cos(a) * (K.r + 26), K.y + Math.sin(a) * (K.r + 26), a + Math.PI + (this.rnd() - .5) * .3, q, { t: .5, p: S.pierce + 2 }); } break; }
        case 'slam': this.slam(S, K.x, K.y, max(S.area, K.r * 1.15), .22, q, 1.7); break;
        case 'zap': if (cs[0]) { const o2 = Object.assign({}, q); this.zap(S, K.x, K.y, cs[0], S.chain + min(24, cs.length), S.dmg * q.mul * 1.3, o2); } break;
        case 'nova': cs.forEach(e => { if (!e.boss) e.frT = max(e.frT, e.mini ? .6 : 1.5); }); { const i0 = G.n.length; this.c_nova(S, K.x, K.y, q); if (G.n[i0]) { G.n[i0].x = K.x; G.n[i0].y = K.y; G.n[i0].R = max(S.area, K.r * 1.3); } } break;
        case 'orbit': this.c_orbit(S, K.x, K.y, Object.assign({ R: max(34, K.r * .75) }, q)); break;
        case 'totem': this.plant(S, K.x, K.y, q, 0, 2); break;
        case 'theatre': this.c_theatre(S, K.x, K.y, { by: q.by, mul: q.mul, dep: 0 }); break;
        case 'minion': if (S.d.big) { const m = G.mi.find(m => m.s === S.i); if (m) { m.x = K.x; m.y = K.y; this.emit('chomp', K.x, K.y, K.r); cs.forEach(e => this.hit(e, S.dmg * q.mul * 1.5, S, 'minion', 1)); } else this.puppet(S, K.x, K.y, q.mul, S.dur); } else for (let k = 0; k < min(5, Math.ceil(cs.length / 4)); k++) this.puppet(S, K.x, K.y, q.mul, 9, 5); break;
        case 'moth': cs.slice(0, 8 + S.count).forEach(e => this.pshot(S, e.x, e.y, this.rnd() * TAU, q, { k: S.d.boom ? 'fmoth' : 'moth', hm: 2, bm: S.d.boom || 0, nb: 1 })); break;
        case 'curse': cs.forEach(e => this.hexit(e, S, S.dur, 1)); this.hexArea(S, K.x, K.y, max(S.area * .8, K.r), q, 1); break;
        case 'jet': for (let k = 0; k < 2 + S.count; k++) this.slamK(S, K, k, q); break;
        case 'snip': this.snip(S, K.x, K.y, max(S.area, K.r * 1.1), S.dmg * q.mul * 1.7, q, this.rnd() * 3); break;
        case 'cloud': this.c_cloud(S, K.x, K.y, Object.assign({ pk: 1 }, q)); break;
        case 'train': this.c_train(S, K.x, K.y, q); break;
        case 'vortex': this.c_vortex(S, K.x, K.y, q, max(S.area * .8, K.r)); break;
        case 'hole': this.c_hole(S, K.x, K.y, q, K.r); break;
        case 'saw': this.c_saw(S, K.x, K.y, q); break;
        case 'fate': cs.forEach(e => { this.hexit(e, S, 6); this.emit('snip', e.x, e.y, 34, this.rnd() * 3); this.hit(e, S.dmg * q.mul * 1.5, S, q.by, 1); }); break;
      }
    }
    slamK(S, K, k, q) { const a = this.rnd() * TAU, d = K.r * .4; this.emit('geyser', K.x + Math.cos(a) * d, K.y + Math.sin(a) * d, max(48, K.r * .8), .2 + k * .28); this.G.q.push({ k: 'boom', t: .2 + k * .28, x: K.x + Math.cos(a) * d, y: K.y + Math.sin(a) * d, r: max(48, K.r * .8), d: S.dmg * q.mul * 3.2, s: S.i, by: q.by, dep: 1, el: S.el, fk: 'steam', raw: 0, hx: 0, st: 0 }); }
    byId(id) { if (this._idT !== this.G.st) { this._idT = this.G.st; this._ids = new Map(); for (const e of this.G.e) this._ids.set(e.id, e); } const e = this._ids.get(id); return e && e.hp > 0 ? e : null; }
    // Which monsters does this outline hold? Counts anything inside it and anything stuck to or touching the line.
    inLoop(pts) {
      const G = this.G, n = pts.length / 2; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const x = pts[i * 2], y = pts[i * 2 + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const inside = (x, y) => { let c = false; for (let i = 0, j = n - 1; i < n; j = i++) { const yi = pts[i * 2 + 1], yj = pts[j * 2 + 1]; if ((yi > y) !== (yj > y) && x < (pts[j * 2] - pts[i * 2]) * (y - yi) / (yj - yi) + pts[i * 2]) c = !c; } return c; };
      const touch = e => { const q = (e.r + 9) * (e.r + 9); for (let i = 0; i < n; i++) { const dx = pts[i * 2] - e.x, dy = pts[i * 2 + 1] - e.y; if (dx * dx + dy * dy < q) return true; } return false; };
      const cs = []; for (const e of G.e) if (e.hp > 0 && !e.hid && e.chT <= 0 && e.x > x0 - e.r - 9 && e.x < x1 + e.r + 9 && e.y > y0 - e.r - 9 && e.y < y1 + e.r + 9 && (inside(e.x, e.y) || touch(e))) cs.push(e); return { cs, inside, x0, x1, y0, y1 };
    }
    knot(pts, o) { // pts flat [x,y,...]
      const G = this.G, n = pts.length / 2; o = o || {}; let A = 0, cx = 0, cy = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, c = pts[i * 2] * pts[j * 2 + 1] - pts[j * 2] * pts[i * 2 + 1]; A += c; cx += (pts[i * 2] + pts[j * 2]) * c; cy += (pts[i * 2 + 1] + pts[j * 2 + 1]) * c; x0 = min(x0, pts[i * 2]); x1 = max(x1, pts[i * 2]); y0 = min(y0, pts[i * 2 + 1]); y1 = max(y1, pts[i * 2 + 1]); }
      A /= 2; if (Math.abs(A) < 700) return false; cx /= 6 * A; cy /= 6 * A; if (cx < x0 || cx > x1 || cy < y0 || cy > y1) { cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; } const r = Math.sqrt(Math.abs(A) / Math.PI);
      const { cs, inside } = this.inLoop(pts);
      let prop = 0; for (const p of G.props) if (!p.done && p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1 && inside(p.x, p.y)) { prop = 1; this.useProp(p); }
      for (const g of G.g) if (g.x > x0 && g.x < x1 && g.y > y0 && g.y < y1 && inside(g.x, g.y)) g.pull = 1;
      if (!cs.length && !prop) return false;
      const own = !o.auto; const bow = own && G.t - (G.lastK || -9) < 1.5; if (own) G.lastK = G.t;
      let mul = o.mul || 1; const tight = clamp(95 / r, .75, 1.7); if (bow) { mul *= 2; this.react('bow', { x: cx, y: cy }); }
      if (cs.length >= 8 && r < 85) { mul *= 1.25; this.react('tight', { x: cx, y: cy }); }
      if (own && cs.length >= 20) this.react(cs.length >= 35 ? 'grand' : 'good', { x: cx, y: cy });
      G.knots++; G.caught += cs.length; G.best = max(G.best, cs.length); if (own || this.rnd() < .5) { G.weave = min(this.weaveMax, G.weave + 1); } G.weaveT = 5.5;
      this.emit('knot', cx, cy, r, cs.length, pts, own ? (bow ? 2 : 1) : 0);
      G.sig = min(100, G.sig + min(24, 2 + cs.length * .9) * (own ? 1 : .35) * (1 + (this.st.sig || 0)));
      const kd = (34 + G.lvl * 9 + G.lvl * G.lvl * .8) * this.knotM * tight * mul * G.dyn * this.mult.more * (1 + (this.st.dmg || 0)) * (1 + cs.length * .02);
      const F = this.F, ids = cs.map(e => e.id);
      for (const e of cs) { if (!e.nosnag) { e.stT = max(e.stT, e.boss ? .35 : e.mini ? .5 : .85); e.knT = 2.2; } if (e.arm) { e.arm = 0; e.open = 4; this.emit('armor', e.x, e.y); } if (F.rod && !e.boss && !e.mini) { const d = hyp(G.x - e.x, G.y - e.y) || 1; e.kx += (G.x - e.x) / d * min(620, d * 5); e.ky += (G.y - e.y) / d * min(620, d * 5); } }
      if (F.fuse) this.boom(cx, cy, r * 1.35, kd * 2.2, this.S[0], 'self', 1, { el: 'fire', k: 'big', raw: 1, d: .12 });
      if (F.hexagon || F.hexabel) cs.forEach(e => { if (e.hxT > 0) this.hexpop(e, this.S[e.hxS], 'self', 0); });
      cs.forEach(e => this.hit(e, kd, null, 'self', 1, { raw: 1, el: 'phys' }));
      const K = { x: cx, y: cy, r, ids }, km = mul * (1.25 + .075 * min(cs.length, 26)) * (.5 + .5 * this.knotM);
      if (cs.length) this.S.forEach(S => { const sl = G.sk[S.i]; if (sl.off > 0) return; let times = 1 + (S.f.knotwork ? 1 : 0) + (F.rod && own ? 1 : 0) + (F.granny && cs.length >= 10 ? 1 : 0) + (own ? cs.length >= 35 ? 2 : cs.length >= 20 ? 1 : 0 : 0); if (G.fort) times++; if (o.auto && G.t - (sl.ak || -9) < .8) return; sl.ak = G.t; for (let k = 0; k < times; k++) G.q.push({ k: 'cast', t: .06 + k * .16, i: S.i, x: cx, y: cy, o: { by: o.by || 'self', mul: km, dep: 1, K } }); });
      if (F.nettie && cs.length >= 4) { G.boost = 2; if (own) this.heal(4, 1); }
      if (own && cs.length) { G.inv = max(G.inv, .35); this.near(G.x, G.y, 78, e => { if (!e.boss && !e.mini && !(e.knT > 0)) { const d = hyp(e.x - G.x, e.y - G.y) || 1; e.kx += (e.x - G.x) / d * 260; e.ky += (e.y - G.y) / d * 260; } }); if (cs.length >= 3) this.heal(1 + cs.length * .35, 1); }
      return true;
    }
    laythread(dt) {
      const G = this.G, tr = G.tr; if (G.cut > 0) { G.cut -= dt; return; }
      let hx = G.x, hy = G.y;
      if (this.F.flat) {
        if (G.still < .25) { if (G.still === 0) { tr.length = 0; G.spA = 0; } return; }
        const R = 88 * (1 + (this.st.thread || 0) * .6) * (1 + (this.st.area || 0) * .5), w = TAU / 1.35 * (1 + (this.st.rate || 0) * .6); G.spA += w * dt; hx = G.x + Math.cos(G.spA) * R; hy = G.y + Math.sin(G.spA) * R;
        if (G.spA >= TAU) { const c = []; for (let k = 0; k < 22; k++) c.push(G.x + Math.cos(k / 22 * TAU) * R, G.y + Math.sin(k / 22 * TAU) * R); G.spA = 0; tr.length = 0; this.knot(c, {}); return; }
        const n = tr.length; if (!n || hyp(hx - tr[n - 2], hy - tr[n - 1]) > 9) tr.push(hx, hy); return;
      }
      const n = tr.length; if (n && hyp(hx - tr[n - 2], hy - tr[n - 1]) < 9) return;
      tr.push(hx, hy); let L = 0, i = tr.length - 2; for (; i > 1; i -= 2) { L += hyp(tr[i] - tr[i - 2], tr[i + 1] - tr[i - 1]); if (L > this.threadL) break; } if (i > 2) tr.splice(0, i - 2);
      // Close the loop if the newest stitch crosses an old one. Otherwise, if we pass near old thread with monsters held, snap the gap shut.
      const m = tr.length; this.pv = null; if (m < 20) return; const ax = tr[m - 4], ay = tr[m - 3], bx = tr[m - 2], by = tr[m - 1], snap = this.snapR; let per = 0, bk = -1, bd = 1e9;
      const tie = k => { const loop = tr.slice(k); if (!this.knot(loop, {}) && !(this.inLoop(loop).cs.length && this.knot(this.hull(loop), {}))) return false; tr.length = k; tr.push(bx, by); G.snK = 0; this.pv = null; return true; };
      for (let k = m - 6; k >= 2; k -= 2) {
        const cx = tr[k], cy = tr[k + 1], dx = tr[k - 2], dy = tr[k - 1]; per += hyp(tr[k + 2] - cx, tr[k + 3] - cy); if (per < 90) continue;
        const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax), d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx), d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
        if (d1 * d2 < 0 && d3 * d4 < 0) { if (tie(k)) return; if (G.t - (G.fzT || -9) > .9) { G.fzT = G.t; this.emit('fizz', bx, by, 26); } }
        const d = hyp(bx - cx, by - cy); if (per > 190 && per > d * 2.6 && d < bd) { bd = d; bk = k; }
      }
      if (bk < 0 || bd > snap * 2.1) { G.snK = 0; return; }
      const held = this.inLoop(tr.slice(bk)).cs; let w = 0; for (const e of held) w += e.boss || e.mini || e.el || e.spc ? 4 : 1; const need = G.knots < 6 ? 1 : 3; this.pv = { x: tr[bk], y: tr[bk + 1], k: bk, d: bd, n: held.length, on: w >= need };
      if (w >= need && (bd < snap || G.snK)) { if (bd < 24 || (G.snK && bd > G.snK + .5)) { tie(bk); return; } G.snK = bd; } else G.snK = 0;
    }
    signature() {
      const G = this.G; if (G.sig < 100 || G.over) return false; const s = D.HEROES[G.hero].sig.id;
      if (s === 'cinch') { if (this.F.flat || G.tr.length < 30) { const c = [], R = 130; for (let k = 0; k < 24; k++) c.push(G.x + Math.cos(k / 24 * TAU) * R, G.y + Math.sin(k / 24 * TAU) * R); if (!this.knot(c, { mul: 3 })) return false; } else { const t = G.tr.slice(); G.tr.length = 0; if (!this.knot(this.hull(t), { mul: 3 })) { G.tr = t; return false; } } }
      if (s === 'fort') G.fort = { x: G.x, y: G.y, r: 105, t: 6 };
      if (s === 'charm') { let n = 0; for (const e of G.e) if (e.hxT > 0 && !e.boss && !e.mini && this.onScreen(e, 30)) { e.chT = 7; n++; } if (!n) { this.near(G.x, G.y, 220, e => { if (!e.boss && !e.mini) e.chT = 7; }); } }
      if (s === 'lava') G.lava = 5.5;
      if (s === 'toot') { G.dash = .65; G.inv = 1.1; const a = Math.atan2(this.input.y || G.fy, this.input.x || G.fx); G.da = a; }
      G.sig = 0; this.emit('sig', G.x, G.y, s); return true;
    }
    hull(t) { const p = []; for (let i = 0; i < t.length; i += 4) p.push([t[i], t[i + 1]]); p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = s => { const r = []; for (const q of s) { while (r.length > 1 && cr(r[r.length - 2], r[r.length - 1], q) <= 0) r.pop(); r.push(q); } r.pop(); return r; }; return h(p).concat(h(p.reverse())).flat(); }

    // ---------- SPAWNING ----------
    spawn(t, x, y, el, small) {
      const G = this.G, T = D.MONSTERS[t]; if (G.e.length >= CAP.enemy) return null; const E = el ? D.ELITES[el] : null, hs = this.hpScale();
      let hp = T.hp * hs * (E ? 7 * (E.hp || 1) : 1); if (T.boss) hp = T.hp * this.tier() * (1 + G.world.hp) * (1 + (G.world.boss || 0)); if (T.mini) hp = T.hp * hs * .62; if (t === 'gold') hp = T.hp * (1 + G.t / 60 * .8) * this.tier();
      const e = { id: G.nid++, t, ai: T.ai, x, y, vx: 0, vy: 0, kx: 0, ky: 0, hp, mhp: hp, r: T.r * (E ? 1.45 * (E.size || 1) : 1), sp: T.spd * (E ? (E.spd || 1) * .95 : 1) * (.9 + this.rnd() * .2) * (1 + G.world.spd) * (T.boss || T.mini ? 1 : 1 + G.t / 60 * .018), d: T.dmg * (E ? 1.35 * (E.dmg || 1) : 1), el: el || 0, fx: 1, a: this.rnd() * 3, b: 0, m: 0, ph: this.rnd() * TAU, fl: 0, stT: 0, knT: 0, frT: 0, cT: 0, fz: 0, bT: 0, bD: 0, pT: 0, pD: 0, dS: 0, shT: 0, hxT: 0, hxS: -1, hxP: 0, chT: 0, na: 0, nc: 0, nel: 'phys', nt: 0, oc: 0, born: small ? 0 : .35 };
      if (T.boss) { e.boss = 1; e.hpS = 0; if (T.armor) e.arm = 1; } if (T.mini) e.mini = 1; if (E && E.nosnag) e.nosnag = 1; if (T.special) { e.spc = 1; e.life = 20; }
      G.e.push(e); return e;
    }
    rim(pad) { const G = this.G, w = this.view.w / 2 + pad, h = this.view.h / 2 + pad; let x, y; // just outside the view, biased to where you are heading
      G.front = (G.front === undefined ? -Math.PI / 2 : G.front) + (this.rnd() - .5) * .16; if (this.rnd() < .74 && !G.boss) { const a = G.front + (this.rnd() - .5) * 1.7, k = min(w / Math.abs(Math.cos(a) || 1e-6), h / Math.abs(Math.sin(a) || 1e-6)); return [G.x + Math.cos(a) * k, G.y + Math.sin(a) * k]; }
      const per = this.rnd() * (w + h); if (per < w) { x = (this.rnd() * 2 - 1) * w; y = (this.rnd() < .5 + G.vy / 500 ? 1 : -1) * h; } else { y = (this.rnd() * 2 - 1) * h; x = (this.rnd() < .5 + G.vx / 500 ? 1 : -1) * w; }
      x += G.x; y += G.y; if (G.arena) { const d = hyp(x - G.arena.x, y - G.arena.y), m = G.arena.r - 20; if (d > m) { x = G.arena.x + (x - G.arena.x) / d * m; y = G.arena.y + (y - G.arena.y) / d * m; } } return [x, y]; }
    density() { const m = this.G.t / 60; return min(520, (30 + m * 19 + m * m * 4.2) * (1 + this.G.world.dens) * (1 + this.G.tier * .02)); }
    pickWave() { const W = D.REGIONS[this.G.region].waves; let w = W[0][1], s = this.G.t * 600 / this.G.len; for (const q of W) if (s >= q[0]) w = q[1]; return FH.Items.wpick(Object.entries(w), () => this.rnd()); }
    director(dt) {
      const G = this.G; if (G.over) return; const hostile = G.e.length; let want = this.density(); if (G.boss) want *= .3; if (G.stamp > 0) { G.stamp -= dt; want *= 1.7; }
      const cap = (7 + G.t * .18) * (1 + G.world.dens) * (G.boss ? .35 : 1) * (G.stamp > 0 ? 2 : 1); G.spawnAcc += min(cap, max(0, want - hostile) * .8) * dt; let k = 0;
      while (G.spawnAcc >= 1 && k++ < 12) { G.spawnAcc -= 1; const t = this.pickWave(), xp = D.MONSTERS[t].xp, pack = this.rnd() < .55 ? (xp < 2 ? 4 + this.ri(4 + min(5, Math.floor(G.t / 90))) : 2 + this.ri(2)) : 1, p = this.rim(34 + pack * 4), sp = 8 + pack * 5; for (let q = 0; q < pack; q++) { this.spawn(t, p[0] + (q ? (this.rnd() * 2 - 1) * sp : 0), p[1] + (q ? (this.rnd() * 2 - 1) * sp : 0)); if (q) G.spawnAcc -= 1; } }
      if (G.world.elites && !G.boss && G.t > 40 && (G.elT = (G.elT || 25) - dt) < 0) { G.elT = 26; this.elite(1); }
      while (G.beat < D.BEATS.length && G.t >= D.BEATS[G.beat].t * G.len / 600) { this.fire(G.beats[G.beat]); G.beat++; }
      if (G.hazT > 0 || (G.world.hazard && G.t > 30 && !G.boss)) { G.hazT -= dt; this.regionHazard(dt); } else G.dark = 0;
      if (G.hoops > 0) { G.hoops -= dt; if (G.hoops <= 0) G.props = G.props.filter(p => p.k !== 'hoop'); }
    }
    elite(n) { const G = this.G, ks = Object.keys(D.ELITES); for (let i = 0; i < n; i++) { let t = this.pickWave(), k = 0; while (D.MONSTERS[t].ai === 'swarm' && k++ < 6) t = this.pickWave(); if (D.MONSTERS[t].ai === 'boom') t = Object.keys(D.REGIONS[G.region].waves[1][1])[0]; const p = this.rim(30); const e = this.spawn(t, p[0], p[1], ks[this.ri(ks.length)]); if (e) this.emit('elite', e.x, e.y, e.el, e.t); } }
    fire(b) {
      const G = this.G, R = D.REGIONS[G.region];
      if (b === 'elite') { this.elite(1); this.say('A champion approaches', 'Beat it for loot'); }
      if (b === 'elites') { this.elite(3); this.say('Champions, plural', 'They all drop loot'); }
      if (b === 'bargain') { G.wait = 'bargain'; G.barg = this.rollBargains(); this.emit('bargain', G.x, G.y); }
      if (b === 'mini0' || b === 'mini1') { const id = R.minis[+b[4]]; for (let k = 0; k < (G.world.twin ? 2 : 1); k++) { const p = this.rim(20); this.spawn(id, p[0], p[1]); } this.emit('mini', G.x, G.y, id); this.say(D.MONSTERS[id].name, '“' + D.MONSTERS[id].line + '”', 1); }
      if (b === 'hazard') { G.hazT = 26; this.say(R.hazardName, { yarn: 'Mind the rolling yarn', drain: 'Something pulled the plug', dark: 'Stay close to your own light' }[R.hazard]); }
      if (b === 'hazard2') { G.hazT = 38; this.say(R.hazardName, 'Again. Worse, this time.'); }
      if (b === 'goldmoth') { const p = this.rim(-60); this.spawn('gold', p[0], p[1]); this.emit('gold', p[0], p[1]); this.say('A Golden Moth!', 'Knot it before it gets away'); }
      if (b === 'jackpot') { const a = this.rnd() * TAU; G.props.push({ k: 'jackpot', x: G.x + Math.cos(a) * 230, y: G.y + Math.sin(a) * 230, r: 22 }); this.say('A lost lunchbox', 'Draw a loop around it to open it'); }
      if (b === 'hoops') { G.hoops = 28; G.hoopN = 0; for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + this.rnd(); G.props.push({ k: 'hoop', x: G.x + Math.cos(a) * 170, y: G.y + Math.sin(a) * 210, r: 26 }); } this.say('Three embroidery hoops', 'Loop all three for a free rune'); }
      if (b === 'stampede') { G.stamp = 22; this.say('STAMPEDE', 'Bigger herd, bigger Knots'); }
      if (b === 'rain') { for (let k = 0; k < 46; k++) { const a = this.rnd() * TAU, d = 60 + this.rnd() * 240; this.gem(G.x + Math.cos(a) * d, G.y + Math.sin(a) * d, 6); } this.say('Button rain', 'Free experience'); }
      if (b === 'boss') this.startBoss();
    }
    startBoss() { const G = this.G, R = D.REGIONS[G.region]; G.boss = 1; G.hazT = 0; G.stamp = 0; G.arena = { x: G.x, y: G.y, r: 380, t: 0 }; G.e = G.e.filter(e => hyp(e.x - G.x, e.y - G.y) < 360); G.props.length = 0; G.g.forEach(g => g.pull = g.pull || .8); const b = this.spawn(R.boss, G.x, G.y - 165); b.born = 2.2; b.stT = 2.2; b.cd = 3.2; b.mv = 0; this.heal(this.life * .35, 1); this.emit('boss', G.x, G.y, R.boss); }
    say(a, b, big) { this.emit('say', a, b, big || 0); }
    useProp(p) {
      const G = this.G; p.done = 1; this.emit('prop', p.x, p.y, p.k);
      if (p.k === 'jackpot') { this.lootDrop(p.x, p.y, 1 + (this.st.luck || 0), 'magic'); this.lootDrop(p.x + 24, p.y, .3); for (let k = 0; k < 8; k++) this.drop(p.x + this.rnd() * 70 - 35, p.y + this.rnd() * 70 - 35, 'lint', 3); this.drop(p.x, p.y + 20, 'cake', 1); }
      if (p.k === 'hoop') { G.hoopN++; if (G.hoopN >= 3) { G.owed.runes++; G.hoops = .01; this.say('All three!', 'Choose a rune'); } }
    }
    regionHazard(dt) {
      const G = this.G, k = D.REGIONS[G.region].hazard; G.hazK -= dt;
      if (k === 'yarn' && G.hazK <= 0) { G.hazK = 2.1; const a = this.rnd() * TAU, L = 620; const ox = (this.rnd() - .5) * 240, oy = (this.rnd() - .5) * 240; const cx = G.x + ox, cy = G.y + oy; this.haz({ k: 'line', x: cx - Math.cos(a) * L, y: cy - Math.sin(a) * L, x2: cx + Math.cos(a) * L, y2: cy + Math.sin(a) * L, r: 30, t: 1.25, d: 16, ek: 'yarn', src: 'a runaway ball of yarn', foe: 60 }); }
      if (k === 'drain' && G.hazK <= 0) { G.hazK = 6.5; const a = this.rnd() * TAU; G.w.push({ k: 'drain', x: G.x + Math.cos(a) * 150, y: G.y + Math.sin(a) * 150, R: 190, t: 6, T: 6, tk: 0, d: 10, s: -1, by: 'foe', dep: 0, n: 0 }); }
      if (k === 'dark') { G.dark = min(1, (G.dark || 0) + dt); if (G.hazT < 1 && !G.world.hazard) G.dark = max(0, G.hazT); if (G.hazK <= 0) { G.hazK = 1.7; for (let q = 0; q < 2; q++) this.haz({ k: 'circ', x: G.x + (this.rnd() - .5) * 300, y: G.y + (this.rnd() - .5) * 340, r: 44, t: 1.2, d: 15, ek: 'hanger', src: 'a falling coat hanger', foe: 60 }); } }
    }
    haz(h) { if (this.G.hz.length > 40) return; h.T = h.t; h.d *= this.dmgScale(); this.G.hz.push(h); }
    bullet(x, y, a, v, d, k, o) { if (this.G.eb.length < CAP.eb) this.G.eb.push(Object.assign({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 9, d: d * this.dmgScale(), t: 5, k }, o)); }

    // ---------- PICKUPS ----------
    gem(x, y, v) { const g = this.G.g; for (let i = g.length - 1, n = 0; i >= 0 && n < 40; i--, n++) { const q = g[i]; if (q.k === 'xp' && !q.pull && Math.abs(q.x - x) < 42 && Math.abs(q.y - y) < 42) { q.v += v; return; } } if (g.length > CAP.gem) { const q = g[this.ri(g.length)]; if (q.k === 'xp') { q.v += v; return; } } g.push({ k: 'xp', x, y, v, pull: 0, a: 0 }); }
    drop(x, y, k, v) { this.G.g.push({ k, x, y, v, pull: 0, a: 0 }); }
    lootDrop(x, y, luck, floor) { const G = this.G; if (G.loot.length + G.g.filter(g => g.k === 'item').length >= 40) return; const it = FH.Items.roll(luck + G.tier * .06 + (this.rew || 0) * .3, this.ilvl(), () => this.rnd(), floor, G.owned); G.g.push({ k: 'item', x, y, v: 1, it, pull: 0, a: 0 }); this.emit('loot', x, y, it.rar, it.u || ''); }
    pickups(dt) {
      const G = this.G, A = G.g, pr = this.pick; for (let i = A.length - 1; i >= 0; i--) {
        const g = A[i], dx = G.x - g.x, dy = G.y - g.y, d2 = dx * dx + dy * dy; g.a += dt; const R = g.k === 'item' ? 60 : pr; if (!g.pull && g.a > (g.k === 'item' ? 9 : g.k === 'cake' ? 1e9 : 16)) g.pull = .6;
        if (g.pull || d2 < R * R) { g.pull = (g.pull || 1) + dt * 9; const d = Math.sqrt(d2) || 1, v = min(1100, 130 * g.pull) * dt; if (d <= v + 13) { this.take(g); A[i] = A[A.length - 1]; A.pop(); continue; } g.x += dx / d * v; g.y += dy / d * v; }
        else if (d2 > 1.4e6 && g.k === 'xp') { const a = this.rnd() * TAU; g.x = G.x + Math.cos(a) * 420; g.y = G.y + Math.sin(a) * 420; }
      }
    }
    take(g) {
      const G = this.G; if (g.k === 'xp') { this.gain(g.v); this.emit('xp', G.x, G.y, g.v); }
      if (g.k === 'lint') { G.lint += Math.round(g.v * (1 + (this.st.lint || 0))) || 1; this.emit('lint', G.x, G.y); }
      if (g.k === 'cake') { this.heal(this.life * .25); this.emit('cake', G.x, G.y); }
      if (g.k === 'item') { G.loot.push(g.it); this.emit('got', G.x, G.y, g.it.rar, g.it); }
      if (g.k === 'chest') { G.owed.runes++; this.emit('chest', G.x, G.y); }
    }
    gain(v) { const G = this.G; G.xp += v * (1 + (this.st.xp || 0)) * this.mult.xpmore; while (G.xp >= G.need) { G.xp -= G.need; G.lvl++; G.need = D.XP(G.lvl); G.pend++; this.compile(); this.heal(this.life * .04, 1); this.emit('level', G.x, G.y, G.lvl); } }

    // ---------- CHOICES ----------
    waiting() { const G = this.G; if (G.over) return null; if (G.wait) return G.wait; if (G.owed.keystone > 0) return 'keystone'; if (G.pend > 0) return 'level'; if (G.owed.runes > 0) return 'rune'; return null; }
    fuseLv() { return this.F.beads ? 3 : 5; }
    fusions() { const m = this.fuseLv(), s = this.G.sk; return D.FUSIONS.filter(f => !this.G.banned[f.id] && !s.some(q => q.id === f.id) && s.some(q => q.id === f.a && q.lv >= m) && s.some(q => q.id === f.b && q.lv >= m)); }
    rollBargains() { const L = D.BARGAINS.slice(), o = []; while (o.length < 3) o.push(L.splice(this.ri(L.length), 1)[0].id); return o; }
    offers(kind) { // -> array of {k,id}
      const G = this.G, out = [], n = max(1, 3 + (G.world.choice || 0)); const has = c => out.some(o => o.k === c.k && o.id === c.id);
      if (kind === 'keystone' || (kind === 'level' && G.keyAt.length && G.lvl - G.pend + 1 >= G.keyAt[0] && G.allowKeys)) { const L = Object.keys(D.KEYSTONES).filter(k => !G.keys.includes(k) && !(k === 'mixed' && G.keys.includes('bleach')) && !(k === 'bleach' && G.keys.includes('mixed')) && !(k === 'separate' && G.sk.length > 3) && !(k === 'flat' && this.F.tumble) && !(k === 'tumble' && this.F.flat)); while (out.length < 3 && L.length) out.push({ k: 'key', id: L.splice(this.ri(L.length), 1)[0] }); return out; }
      if (G.lock && kind === 'level' && !G.banned[G.lock.id] && this.valid(G.lock)) out.push(G.lock);
      const pool = []; const rune = kind === 'rune';
      const tags = {}; this.S.forEach(S => { for (const t in S.tags) tags[t] = (tags[t] || 0) + 1; });
      if (!rune) {
        this.fusions().forEach(f => { if (out.length < n) out.push({ k: 'fuse', id: f.id }); });
        G.sk.forEach((s, i) => { if (s.lv < this.maxLv(s)) pool.push([{ k: 'up', id: s.id }, 13 + s.lv * 2.5]); });
        if (G.sk.length < this.slots()) D.BASE_SKILLS.forEach(k => { if (!G.sk.some(s => s.id === k) && !G.banned[k] && (!G.allowSkills || G.allowSkills.includes(k)) && !G.sk.some(s => D.FUSIONS.some(f => f.id === s.id && (f.a === k || f.b === k)) && 0)) { let w = G.sk.length < 2 ? 9 : G.sk.length < 4 ? 5.5 : 3; if (D.SKILLS[k].tags.some(t => tags[t])) w *= 1.35; if (D.FUSIONS.some(f => (f.a === k && G.sk.some(s => s.id === f.b)) || (f.b === k && G.sk.some(s => s.id === f.a)))) w *= 1.5; pool.push([{ k: 'skill', id: k }, w]); } });
      }
      Object.keys(D.RUNES).forEach(r => { if (G.banned[r] || (G.allowRunes && !G.allowRunes.includes(r))) return; if (this.open(r).length) pool.push([{ k: 'rune', id: r }, rune ? 4 : 2.6]); });
      while (out.length < n) { const P = pool.filter(p => !has(p[0])); if (!P.length) break; out.push(FH.Items.wpick(P, () => this.rnd())); }
      const fill = ['stuff', 'sharpen', 'lint']; let k = 0; while (out.length < n) out.push({ k: 'fill', id: fill[k++] }); return out;
    }
    valid(c) { const G = this.G; if (c.k === 'up') return G.sk.some(s => s.id === c.id && s.lv < 5); if (c.k === 'skill') return G.sk.length < this.slots() && !G.sk.some(s => s.id === c.id); if (c.k === 'rune') return this.open(c.id).length > 0; return c.k === 'fuse' ? this.fusions().some(f => f.id === c.id) : true; }
    pay(kind) { const G = this.G; if (kind === 'level') { if (G.ch && G.ch.some(c => c.k === 'key')) G.keyAt.shift(); G.pend--; } else if (kind === 'rune') G.owed.runes--; else if (kind === 'keystone') G.owed.keystone--; G.ch = null; }
    choices() { const G = this.G, k = this.waiting(); if (!G.ch) G.ch = this.offers(k); return G.ch; }
    reroll() { const G = this.G; if (G.rr <= 0) return; G.rr--; G.ch = this.offers(this.waiting()); }
    banish(i) { const G = this.G, c = G.ch[i]; if (G.ban <= 0 || !['skill', 'rune', 'fuse'].includes(c.k)) return false; G.ban--; G.banned[c.id] = 1; if (G.lock && G.lock.id === c.id) G.lock = null; const o = this.offers(this.waiting()).filter(q => !G.ch.some((z, j) => j !== i && z.k === q.k && z.id === q.id)); G.ch[i] = o[0] || { k: 'fill', id: 'stuff' }; return true; }
    take_(c, slot) {
      const G = this.G, kind = this.waiting(); if (G.lock && G.lock.k === c.k && G.lock.id === c.id) G.lock = null;
      this.pay(kind); this.apply(c, slot); this.compile();
    }
    apply(c, slot) {
      const G = this.G; if (c.k === 'skill') this.addSkill(c.id); if (c.k === 'up') G.sk.find(s => s.id === c.id).lv++;
      if (c.k === 'rune') { const o = this.open(c.id); if (!o.length) return; const i = slot !== undefined && o.includes(slot) ? slot : o[0]; G.sk[i].r.push(c.id); }
      if (c.k === 'key') { G.keys.push(c.id); const old = this.life; this.compile(); if (this.life > old) G.hp += this.life - old; this.emit('keystone', G.x, G.y, c.id); }
      if (c.k === 'fuse') this.fuse(c.id);
      if (c.k === 'fill') { if (c.id === 'stuff') { G.runStats.push({ life: 15, regen: .3 }); this.compile(); this.heal(this.life * .3); } if (c.id === 'sharpen') G.runStats.push({ dmg: .08 }); if (c.id === 'lint') { G.lint += 25; G.runStats.push({ luck: .1 }); } }
    }
    fuse(id) {
      const G = this.G, f = D.FUSIONS.find(q => q.id === id), a = G.sk.findIndex(s => s.id === f.a), b = G.sk.findIndex(s => s.id === f.b), A = G.sk[a], B = G.sk[b]; const ns = { id, lv: 1, r: [], t: .2, kills: A.kills + B.kills, dealt: A.dealt + B.dealt, batn: 0, off: 0 };
      G.sk[min(a, b)] = ns; G.sk.splice(max(a, b), 1); A.r.concat(B.r).forEach(r => { if (ns.r.length < 8 && this.fits(r, ns)) ns.r.push(r); });
      ['p', 'z', 'n', 'j', 'o', 'c', 'to', 'mi'].forEach(k => G[k].length = 0); G.w = G.w.filter(w => w.k === 'drain'); G.q = G.q.filter(q => q.k === 'x'); G.e.forEach(e => { e.dS = 0; e.hxS = 0; }); this.compile(); this.emit('fuse', G.x, G.y, id);
    }
    bargain(i) { // -1 = decline
      const G = this.G; G.wait = null; if (i < 0) { G.lint += 8; return; } const b = D.BARGAINS.find(q => q.id === G.barg[i]); if (b.stats) G.runStats.push(b.stats); (b.flags || []).forEach(f => G.runFlags.push(f)); if (b.world) for (const k in b.world) G.world[k] = (G.world[k] || 0) + b.world[k]; const g = b.give || {};
      if (g.runes) G.owed.runes += g.runes; if (g.elites) this.elite(g.elites); if (g.skillup) G.sk.forEach(s => { if (s.lv < 5) s.lv++; }); if (g.keystone) G.owed.keystone++; if (g.hurt) G.hp *= g.hurt; if (g.levels) for (let k = 0; k < g.levels; k++) { G.lvl++; G.pend++; G.need = D.XP(G.lvl); } G.bargs = (G.bargs || []).concat(b.id); this.compile();
    }

    // ---------- THE STEP ----------
    step(dt) {
      const G = this.G, F = this.F, st = this.st; G.t += dt; G.st++; this.budget = CAP.cast;
      if (G.over) { G.overT += dt; }
      // hero
      let ix = this.input.x, iy = this.input.y; const il = hyp(ix, iy); if (il > 1) { ix /= il; iy /= il; } if (G.over && !G.won) ix = iy = 0;
      let sp = this.speed; if (G.boost > 0) { G.boost -= dt; sp *= 1.25; }
      const moving = il > .12; if (moving) { G.still = 0; if (F.felix) G.zoom = min(1, G.zoom + dt / 3.5); } else { G.still += dt; if (F.felix) G.zoom = max(0, G.zoom - dt * 2.5); }
      if (F.felix) sp *= 1 + .45 * G.zoom; if (G.wade > 0) { G.wade -= dt; sp *= .72; }
      G.dig = F.bunting && G.still > 1 ? 1 : 0;
      const ac = F.felix ? 9 : F.jasper ? 7 : 14; G.vx += (ix * sp - G.vx) * min(1, ac * dt); G.vy += (iy * sp - G.vy) * min(1, ac * dt);
      if (G.dash > 0) { G.dash -= dt; G.vx = Math.cos(G.da) * 720; G.vy = Math.sin(G.da) * 720; if ((G.dz = (G.dz || 0) - dt) <= 0) { G.dz = .05; const S0 = this.S[0]; this.zone(G.x, G.y, 58, 6, (16 + G.lvl * 5 + G.lvl * G.lvl * .8) * this.mult.more, S0, 'self', 'toot'); } this.near(G.x, G.y, 40, e => { this.hit(e, 20 + G.lvl * 6, this.S[0], 'self', 1); const d = hyp(e.x - G.x, e.y - G.y) || 1; e.kx += (e.x - G.x) / d * 300; e.ky += (e.y - G.y) / d * 300; }); }
      G.x += G.vx * dt; G.y += G.vy * dt; if (moving) { G.fx = ix / (il > 1 ? 1 : il); G.fy = iy / (il > 1 ? 1 : il); }
      if (G.arena) { const a = G.arena; a.t += dt; const d = hyp(G.x - a.x, G.y - a.y), m = a.r - 16; if (d > m) { G.x = a.x + (G.x - a.x) / d * m; G.y = a.y + (G.y - a.y) / d * m; } }
      if (G.inv > 0) G.inv -= dt; if (this.regen && !G.over) this.heal(this.regen * dt, 1);
      if (F.dryclean && G.dry > .5 && (G.dryT = (G.dryT || 0) - dt) <= 0) { G.dryT = .6; const p = G.dry; G.dry = 0; this.boom(G.x, G.y, 170, p * 90 * (1 + G.lvl * .16) * this.mult.more, this.S[0], 'self', 2, { raw: 1, k: 'steam' }); }
      if (G.weave > 0 && !F.straw) { G.weaveT -= dt; if (G.weaveT <= 0) { G.weave--; G.weaveT = .7; } }
      G.sig = min(100, G.sig + dt * 1.1 * (1 + (st.sig || 0)));
      let dyn = 1 + G.weave * (F.straw ? .08 : .04); if (F.tumble) dyn *= moving ? 1 + 1.1 * min(1, (G.mv_ = min(1.5, (G.mv_ || 0) + dt)) / 1.5) : .5; if (!moving) G.mv_ = 0; if (F.felix) dyn *= 1 + .45 * G.zoom; if (F.golden) dyn *= 1 + min(1.5, G.lint / 400); G.dyn = dyn;
      this.buildGrid(); if (!G.over) { this.laythread(dt); this.threadTouch(dt); this.casting(dt); }
      this.queue(dt); this.projectiles(dt); this.fields(dt); this.friends(dt); this.monsters(dt); this.foeStuff(dt); this.pickups(dt); if (!G.over) this.director(dt);
      if (G.lava > 0) { G.lava -= dt; if ((G.lvT = (G.lvT || 0) - dt) <= 0) { G.lvT = .4; const S0 = this.S[0]; G.e.forEach(e => { if (e.hp > 0 && this.onScreen(e, 60)) this.hit(e, (9 + G.lvl * 2.6 + G.lvl * G.lvl * .5) * this.mult.more, S0, 'self', 1, { el: 'fire', dot: 1, zone: 1 }); }); } }
      if (G.fort) { G.fort.t -= dt; const f = G.fort; for (const e of G.e) { const dx = e.x - f.x, dy = e.y - f.y, d = hyp(dx, dy); if (d < f.r + e.r && !e.boss) { e.x = f.x + dx / d * (f.r + e.r); e.y = f.y + dy / d * (f.r + e.r); } } if (f.t <= 0) { G.fort = null; this.boom(f.x, f.y, 170, 40 * this.hpScale(), this.S[0], 'self', 1, { raw: 1, k: 'big' }); } }
      const E = G.e; for (let i = E.length - 1; i >= 0; i--) if (E[i].hp <= 0) { if (!E[i].dead) this.kill(E[i], null, 'self', 1); if (E[i].hp <= 0) { E[i] = E[E.length - 1]; E.pop(); } }
      G.dps += (G.dpsA / dt - G.dps) * min(1, dt * .8); G.dpsA = 0;
    }
    threadTouch(dt) { // the thread is flypaper: whoever runs into it is stuck for a moment, harmless, and counts as caught
      const G = this.G, tr = G.tr, c = this.cell; c.fill(0); this.trOn = tr.length > 4; if (!this.trOn) return;
      for (let i = 0; i < tr.length; i += 2) { const cx = Math.floor(tr[i] / CELL) - this.ox, cy = Math.floor(tr[i + 1] / CELL) - this.oy; if (cx > 0 && cy > 0 && cx < GW - 1 && cy < GH - 1) c[cy * GW + cx] = 1; }
      const F = this.F, hold = 1.5 * (F.fence ? 1.7 : 1), act = F.fence || F.fuse || F.hexabel; this.thT = (this.thT || 0) - dt; const tick = this.thT <= 0; if (tick) this.thT = .25;
      for (const e of G.e) {
        if (e.snC > 0) e.snC -= dt; if (e.stk > 0) e.stk -= dt; if (e.boss || (e.snC > 0 && !tick)) continue; const cx = Math.floor(e.x / CELL) - this.ox, cy = Math.floor(e.y / CELL) - this.oy; if (cx < 1 || cy < 1 || cx >= GW - 1 || cy >= GH - 1 || !(c[cy * GW + cx] | c[cy * GW + cx + 1] | c[cy * GW + cx - 1] | c[(cy + 1) * GW + cx] | c[(cy - 1) * GW + cx])) continue;
        const q = (e.r + 5) * (e.r + 5); let on = 0; for (let i = 0; i < tr.length; i += 2) { const dx = tr[i] - e.x, dy = tr[i + 1] - e.y; if (dx * dx + dy * dy < q) { on = 1; break; } } if (!on) continue;
        if (!(e.snC > 0) && !e.nosnag && !e.spc) { const h = e.mini ? .3 : e.el ? .7 : hold; e.stk = h; e.snC = h + 1.6; e.vx = e.vy = 0; if (e.ai === 'charge') { e.m = 0; e.a = 1; } this.emit('stick', e.x, e.y); }
        if (act && tick) { const S = this.S[0]; if (F.hexabel) { const hs = this.S.find(s => s.shape === 'curse') || S; if (!(e.hxT > 0)) this.hexit(e, hs, 5); } if (F.fence) this.hit(e, (6 + G.lvl * 2.2 + G.lvl * G.lvl * .5) * this.knotM * this.mult.more, S, 'self', 2, { dot: 1, zone: 1 }); if (F.fuse) this.hit(e, (9 + G.lvl * 3.2 + G.lvl * G.lvl * .7) * this.knotM * this.mult.more, S, 'self', 2, { dot: 1, zone: 1, el: 'fire' }); }
      }
    }
    casting(dt) {
      const G = this.G, F = this.F; let rate = 1; if (G.dig) rate *= 1.3; if (F.statue) rate *= 1 + 1.2 * min(1, G.still / 5);
      for (const S of this.S) {
        const sl = G.sk[S.i]; if (sl.off > 0) { sl.off -= dt; continue; } let r = rate; if (S.f.knotwork) r *= .5; if (F.baron) r *= .4; sl.t -= dt * r; if (sl.t > 0) continue; if (!G.e.length && S.shape !== 'totem' && S.shape !== 'minion') { sl.t = .1; continue; }
        sl.t = S.icd * (.95 + this.rnd() * .1); const tw = G.fort ? 2 : 1;
        if (S.f.bound) this.plant(S, G.x, G.y, { by: 'totem', mul: 1 }, 1, 1);
        else for (let k = 0; k < tw; k++) this.cast(S, G.x, G.y, { by: 'self', mul: .8, dep: 0 });
        if (S.f.slip && G.tr.length > 20) this.cast(S, G.tr[0], G.tr[1], { by: 'self', mul: .65, dep: 0, fo: -1 });
        if (F.baron && S.shape !== 'totem' && !S.f.bound) { sl.bt = (sl.bt || 0) + 1; if (sl.bt % 2) this.plant(S, G.x, G.y, { by: 'totem', mul: .7 }, 1, 1); }
      }
      if (F.slippers) { G.slip += hyp(G.vx, G.vy) * dt; if (G.slip > 230) { G.slip = 0; const S = this.S.find(s => s.el === 'light') || this.S[0]; const e = this.targets(G.x, G.y, 260, 1)[0]; if (e) this.zap({ i: S.i, el: 'light', dmg: S.dmg, crit: S.crit, critm: S.critm, leech: 0, f: {}, d: {}, area: 130, tags: {}, shape: 'zap' }, G.x, G.y, e, 6, (16 + G.lvl * 5 + G.lvl * G.lvl * .6) * (1 + (this.st.light || 0) + (this.st.dmg || 0)) * this.mult.more, { by: 'self', dep: 1 }); } }
      if (F.jasper && G.ted) { // Mister Biscuits: a teddy on a rope
        const t = G.ted, L = 104, s = 20 + G.lvl * .55; t.x += t.vx * dt; t.y += t.vy * dt; t.vx *= 1 - .7 * dt; t.vy *= 1 - .7 * dt; let dx = t.x - G.x, dy = t.y - G.y, d = hyp(dx, dy) || 1; if (d > L) { const nx = dx / d, ny = dy / d; t.x = G.x + nx * L; t.y = G.y + ny * L; const rv = (t.vx - G.vx) * nx + (t.vy - G.vy) * ny; if (rv > 0) { t.vx -= rv * nx * 1.0; t.vy -= rv * ny * 1.0; } t.vx += (G.vx * .9 - t.vx) * dt * .8; t.vy += (G.vy * .9 - t.vy) * dt * .8; } const v = hyp(t.vx, t.vy); if (v > 50) this.near(t.x, t.y, s, e => { if (G.t - (e.tc || -9) < .35) return; e.tc = G.t; this.hit(e, (18 + G.lvl * 7 + G.lvl * G.lvl * 1.1) * min(2.2, v / 140) * this.mult.more * (1 + (this.st.dmg || 0) + (this.st.melee || 0)), null, 'self', 1, { raw: 1 }); const q = hyp(e.x - t.x, e.y - t.y) || 1; if (!e.boss) { e.kx += t.vx * .7; e.ky += t.vy * .7; } this.emit('thump', e.x, e.y); });
      }
    }
    queue(dt) {
      const Q = this.G.q; let booms = CAP.boom; const n = Q.length; let w = 0; const later = [];
      for (let i = 0; i < n; i++) { const q = Q[i]; q.t -= dt; if (q.t > 0 || (q.k === 'boom' && booms <= 0)) { Q[w++] = q; continue; } later.push(q); if (q.k === 'boom') booms--; } Q.length = w;
      for (const q of later) { if (q.k === 'boom') { this.doBoom(q); if (q.zone) this.zone(q.x, q.y, q.r * .8, q.zone, q.d * .35, this.S[q.s], q.by, 'scorch'); } else if (q.k === 'cast') { if (q.echo) this.emit('echo', q.x, q.y); this.cast(this.S[q.i], q.x, q.y, q.o); } else if (q.k === 'shot') { const S = this.S[q.i]; if (S) this.pshot(S, q.x === null ? this.G.x : q.x, q.x === null ? this.G.y : q.y, q.a, q.o, { k: 'buttons' }); } }
    }
    projectiles(dt) {
      const G = this.G, P = G.p, vw = this.view.w / 2 + 30, vh = this.view.h / 2 + 30;
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i], S = this.S[p.s]; p.t -= dt; let dead = p.t <= 0 || !S;
        if (dead && p.ret === 1 && S) { p.ret = 2; p.t = 1.4; p.h.length = 0; p.p = max(p.p, 3); dead = false; }
        if (p.ret === 2) { const a = Math.atan2(G.y - p.y, G.x - p.x), v = hyp(p.vx, p.vy); p.vx += (Math.cos(a) * v - p.vx) * min(1, 9 * dt); p.vy += (Math.sin(a) * v - p.vy) * min(1, 9 * dt); if (hyp(G.x - p.x, G.y - p.y) < 20) dead = true; }
        else if (p.hm) { p.tk = (p.tk || 0) - dt; let e = p.tg && this.byId(p.tg); if ((!e || p.h.includes(e.id)) && p.tk <= 0) { p.tk = .15; e = this.targets(p.x, p.y, p.hm === 2 ? 300 : 200, 1, p.h.slice(-6))[0]; p.tg = e ? e.id : 0; } const v = hyp(p.vx, p.vy) || 1; if (e) { const a = Math.atan2(p.vy, p.vx), b = Math.atan2(e.y - p.y, e.x - p.x), q = a + clamp(adiff(b, a), -1, 1) * min(1, 7 * p.hm * dt); p.vx = Math.cos(q) * v; p.vy = Math.sin(q) * v; } else if (p.hm === 2) { const q = Math.atan2(p.vy, p.vx) + Math.sin(G.t * 5 + i) * dt * 3; p.vx = Math.cos(q) * v; p.vy = Math.sin(q) * v; } }
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.bn > 0 || p.k === 'saw') { const dx = p.x - G.x, dy = p.y - G.y; let b = 0; if (Math.abs(dx) > vw - 30 && dx * p.vx > 0) { p.vx *= -1; b = 1; } if (Math.abs(dy) > vh - 30 && dy * p.vy > 0) { p.vy *= -1; b = 1; } if (b && p.k !== 'saw') { p.bn--; p.d *= 1.4; p.t += .7; p.h.length = 0; } }
        if (p.k === 'saw' || p.k === 'train') { p.hc = (p.hc || 0) - dt; if (p.hc <= 0) { p.hc = p.k === 'saw' ? .3 : 9; p.h.length = 0; } if (p.k === 'train' && (p.zt = (p.zt || 0) - dt) <= 0 && S) { p.zt = .12; this.zone(p.x, p.y, 40, 2.2, p.d * .3, S, p.by, 'scorch'); } }
        if (!dead) this.near(p.x, p.y, p.r, e => {
          if (e.chT > 0 || p.h.includes(e.id)) return; p.h.push(e.id); if (p.h.length > 60) p.h.shift(); this.emit('ph', e.x, e.y, p.el);
          if (p.hx) this.hexit(e, S, 5); this.hit(e, p.d, S, p.by, p.dep, { el: p.el }); const v = hyp(p.vx, p.vy) || 1; if (!e.boss) { const kb = p.k === 'train' ? 240 : 34; e.kx += p.vx / v * kb; e.ky += p.vy / v * kb; }
          if (p.sk) p.d *= 1.15; if (p.bm) this.boom(e.x, e.y, p.bm * (1 + (this.st.area || 0)), p.d * .9, S, p.by, p.dep + 1, { k: 'fire', el: p.el });
          if (p.z && p.dep < 3) { const ts = this.targets(e.x, e.y, 130, p.z, [e.id]); ts.forEach(t => { this.emit('arc', e.x, e.y, t.x, t.y, S.el); this.hit(t, p.d * .55, S, p.by, p.dep + 1); }); }
          if (p.f > 0) { const n = p.f; p.f = 0; const a = Math.atan2(p.vy, p.vx); for (let k = 0; k < n; k++) this.shot({ k: p.k, s: p.s, x: p.x, y: p.y, a: a + (k - (n - 1) / 2) * .8 + (n === 1 ? .5 : 0), v, r: p.r, d: p.d * .7, t: min(p.T, .8), p: p.p, c: p.c, by: p.by, dep: p.dep + 1, el: p.el, hm: p.hm, z: p.z, bm: p.bm, sk: p.sk, hx: p.hx, nb: 1 }); const np = P[P.length - 1]; if (np !== p) { for (let k = 0; k < n; k++) { const q = P[P.length - 1 - k]; if (q && q !== p) q.h.push(e.id); } } }
          if (p.c > 0) { const t = this.targets(e.x, e.y, 170, 1, p.h)[0]; if (t) { p.c--; const a = Math.atan2(t.y - p.y, t.x - p.x); p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; p.t = max(p.t, .5); return true; } }
          if (p.p-- <= 0) { if (p.ret === 1) { p.ret = 2; p.t = 1.4; p.h.length = 0; p.p = 3; } else dead = true; return true; }
        });
        if (dead) { P[i] = P[P.length - 1]; P.pop(); }
      }
    }
    follow(o) { if (o.fo === 0) { o.x = this.G.x; o.y = this.G.y; } }
    fields(dt) {
      const G = this.G; let A = G.n; for (let i = A.length - 1; i >= 0; i--) { const n = A[i], r0 = n.r, S = this.S[n.s]; n.r += n.v * dt; if (S) this.near(n.x, n.y, min(n.r, n.R), e => { const d = hyp(e.x - n.x, e.y - n.y); if (d + e.r >= r0 && d - e.r < n.r && (d >= r0 || r0 < 6)) { this.hit(e, n.d, S, n.by, n.dep, { el: n.el }); if (!e.boss && d > 1) { e.kx += (e.x - n.x) / d * 60; e.ky += (e.y - n.y) / d * 60; } } }); if (n.r >= n.R) A.splice(i, 1); }
      A = G.o; for (let i = A.length - 1; i >= 0; i--) { const o = A[i], S = this.S[o.s]; this.follow(o); o.t -= dt; o.a += o.w * dt; if (o.t <= 0 || !S) { A.splice(i, 1); continue; } const gr = this.F.doom ? 1 + min(2, G.sk[S.i].kills / 350) : 1; o.sz = 13 * gr * (1 + (this.st.area || 0)); const R = o.R * (gr > 1 ? 1 + (gr - 1) * .4 : 1); o.RR = R; for (let k = 0; k < o.n; k++) { const a = o.a + k * TAU / o.n, x = o.x + Math.cos(a) * R, y = o.y + Math.sin(a) * R; this.near(x, y, o.sz, e => { if (G.t - e.oc < .22) return; e.oc = G.t; this.hit(e, o.d, S, o.by, o.dep); this.emit('ph', e.x, e.y, S.el); if (!e.boss) { const d = hyp(e.x - o.x, e.y - o.y) || 1; e.kx += (e.x - o.x) / d * 55; e.ky += (e.y - o.y) / d * 55; } }); } }
      A = G.j; for (let i = A.length - 1; i >= 0; i--) { const j = A[i], S = this.S[j.s]; this.follow(j); j.t -= dt; j.tk -= dt; if (j.t <= 0 || !S) { A.splice(i, 1); continue; } if (j.fo === 0) { const T = this.targets(j.x, j.y, S.range, 1)[0]; if (T && S.count === 1) j.a += clamp(adiff(Math.atan2(T.y - j.y, T.x - j.x), j.a), -2 * dt, 2 * dt); } if (j.tk <= 0) { j.tk = .16; this.near(j.x, j.y, j.R, e => { const d = hyp(e.x - j.x, e.y - j.y); if (d < 30 || Math.abs(adiff(Math.atan2(e.y - j.y, e.x - j.x), j.a)) < .5 + e.r / max(40, d)) { this.hit(e, j.d, S, j.by, j.dep); if (!e.boss) { e.kx += Math.cos(j.a) * 30; e.ky += Math.sin(j.a) * 30; } } }); } }
      A = G.c; for (let i = A.length - 1; i >= 0; i--) { const c = A[i], S = this.S[c.s]; c.t -= dt; c.tk -= dt; if (c.t <= 0 || !S) { A.splice(i, 1); continue; } if (!c.pk) { const T = c.st ? null : this.targets(c.x, c.y, 260, 1)[0], tx = T ? (T.x + G.x) / 2 : G.x + Math.cos(G.t + c.ph) * 60, ty = T ? (T.y + G.y) / 2 : G.y - 60; c.x += (tx - c.x) * dt * 1.6; c.y += (ty - c.y) * dt * 1.6; } if (c.tk <= 0) { c.tk = (c.st ? .16 : .4) / (c.pk ? 2 : 1) / S.rate; const e = c.st ? (c.pk ? (q => q[this.ri(q.length || 1)])(this.targets(c.x, c.y, 220, 6)) : this.crowd(G.x, G.y, 520)) : (q => q[this.ri(q.length || 1)])(this.targets(c.x, c.y, c.R, 5)); if (e) { this.emit('bolt', e.x, e.y, c.x, c.y, c.st, S.el); if (c.st) this.near(e.x, e.y, 46 * S.area / S.d.area, q => { this.hit(q, c.d, S, c.by, c.dep); }); else { const ex = this.G.st % 3 === 0 && !this.G.sk[S.i].r.some(r => D.RUNES[r].conv); this.hit(e, c.d, S, c.by, c.dep, ex ? { el: 'light' } : 0); } } } }
      A = G.w; for (let i = A.length - 1; i >= 0; i--) {
        const w = A[i], S = this.S[w.s]; w.t -= dt; w.tk -= dt; const foe = w.k === 'drain'; const gr = min(1, (w.T - w.t) * 3) * min(1, w.t * 3 + .3), R = w.R * gr;
        if (w.t <= 0 || (!foe && !S)) { if (w.k === 'hole' && S) { this.boom(w.x, w.y, w.R * 1.25, w.d * (3 + w.n * .35), S, w.by, w.dep + 1, { k: 'big' }); this.emit('holepop', w.x, w.y, w.n); } A.splice(i, 1); continue; }
        const tick = w.tk <= 0; if (tick) w.tk = .25;
        this.near(w.x, w.y, R, e => { const dx = w.x - e.x, dy = w.y - e.y, d = hyp(dx, dy) || 1, k = e.boss ? .05 : e.mini ? .3 : 1; const pu = w.k === 'spin' ? 150 : w.k === 'hole' ? 260 : 60, ta = w.k === 'spin' ? 230 : w.k === 'hole' ? 120 : 60; e.x += (dx / d * pu - dy / d * ta) * dt * k; e.y += (dy / d * pu + dx / d * ta) * dt * k; if (tick && !foe) { if (w.k === 'hole' && d < 46 && !e.boss && !e.mini && !e.el) { w.n++; this.emit('gulp', e.x, e.y); e.hp = 0; this.kill(e, S, w.by, 2); } else this.hit(e, w.d * .34, S, w.by, w.dep, { dot: w.k === 'spin' ? 0 : 1, zone: 1 }); } });
        if (foe) { const dx = w.x - G.x, dy = w.y - G.y, d = hyp(dx, dy); if (d < R && !G.over) { const f = 76 * (1 - d / R * .5); G.x += dx / d * f * dt; G.y += dy / d * f * dt; if (d < 26) this.hurt(w.d * this.dmgScale(), 'a very big plughole'); } }
      }
      A = G.z; for (let i = A.length - 1; i >= 0; i--) { const z = A[i]; z.t -= dt; z.tk -= dt; if (z.t <= 0) { A[i] = A[A.length - 1]; A.pop(); continue; } if (z.tk <= 0) { z.tk = .3; const S = this.S[z.s]; if (z.k === 'foe') { if (hyp(G.x - z.x, G.y - z.y) < z.r + 6) this.hurt(z.d, 'a hot patch'); } else if (S) { let pop = false; if (z.k === 'toot') { for (const q of G.z) if (q.k === 'scorch' && hyp(q.x - z.x, q.y - z.y) < q.r + z.r) { pop = true; break; } if (!pop) for (const j of G.j) if (this.S[j.s] && this.S[j.s].el === 'fire' && hyp(j.x - z.x, j.y - z.y) < 90) { pop = true; break; } if (G.lava > 0) pop = true; } if (pop) { z.t = 0; this.react('pop', z); this.boom(z.x, z.y, 105, z.d * 5 * (this.F.storm ? 3 : 1), S, z.by, 1, { k: 'pop', el: 'fire', raw: 1 }); } else this.near(z.x, z.y, z.r, e => { this.hit(e, z.d * .3, S, z.by, 2, { dot: 1, zone: 1, el: z.k === 'toot' ? 'poison' : S.el }); }); } } }
    }
    friends(dt) {
      const G = this.G; let A = G.to;
      for (let i = A.length - 1; i >= 0; i--) {
        const t = A[i], S = this.S[t.s]; t.t -= dt; t.tk -= dt * (G.dig ? 1.3 : 1) * (G.fort ? 2 : 1); t.b = max(0, t.b - dt * 4); if (t.t <= 0 || !S) { A.splice(i, 1); this.emit('unplant', t.x, t.y); continue; } if (t.tk > 0) continue;
        if (t.k === 'stage') { t.tk = 1.5 / S.rate; this.puppet(S, t.x, t.y, t.mul, 7); t.b = 1; continue; }
        if (t.car) { t.tk = S.icd * 1.1; t.b = 1; this.cast(S, t.x, t.y, { by: 'totem', mul: t.mul * .85, dep: 0, fo: -1 }); continue; }
        const n = S.count, T = this.targets(t.x, t.y, S.range, n); if (!T.length) { t.tk = .12; continue; } t.tk = .62 / S.rate / t.oc; t.b = 1; for (let k = 0; k < n; k++) { const e = T[k % T.length]; this.pshot(S, t.x, t.y, Math.atan2(e.y - t.y, e.x - t.x) + (k >= T.length ? .18 * k : 0), { by: 'totem', mul: t.mul, dep: 1 }, { k: 'spool' }); } if (S.echo && this.rnd() < S.echo) t.tk *= .4;
      }
      // the loom: fences between bobbins
      const bobs = A.filter(t => t.k === 'bob' || t.k === 'stage'); const ts = this.S.find(S => S.d.fence); this.fences = null;
      if (ts && bobs.length > 1) { this.fences = []; for (let i = 0; i < bobs.length && this.fences.length < 9; i++) for (let j = i + 1; j < bobs.length && this.fences.length < 9; j++) if (hyp(bobs[i].x - bobs[j].x, bobs[i].y - bobs[j].y) < 330) this.fences.push([bobs[i], bobs[j]]); if ((G.fnT = (G.fnT || 0) - dt) <= 0) { G.fnT = .3; for (const [a, b] of this.fences) { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, L = hyp(a.x - b.x, a.y - b.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L; this.near(mx, my, L / 2, e => { if (Math.abs((e.x - a.x) * uy - (e.y - a.y) * ux) < e.r + 12) this.hit(e, ts.dmg * .55, ts, 'totem', 1); }); } } }
      const need = this.F.cradle ? 2 : 3; if (bobs.length >= need && !G.over) { G.bknot -= dt; if (G.bknot <= 0) { G.bknot = this.F.cradle ? 1.7 : 3.4; const near = bobs.filter(b => hyp(b.x - G.x, b.y - G.y) < 520).slice(-7); if (near.length >= need) { const cx = near.reduce((s, b) => s + b.x, 0) / near.length, cy = near.reduce((s, b) => s + b.y, 0) / near.length; let c = []; if (near.length === 2) { const r = clamp(hyp(near[0].x - near[1].x, near[0].y - near[1].y) / 2, 50, 130); for (let k = 0; k < 16; k++) c.push(cx + Math.cos(k / 16 * TAU) * r, cy + Math.sin(k / 16 * TAU) * r); } else near.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx)).forEach(b => { const d = hyp(b.x - cx, b.y - cy) || 1, q = max(d + 26, 62); c.push(cx + (b.x - cx) / d * q, cy + (b.y - cy) / d * q); }); this.knot(c, { auto: 1, by: 'totem', mul: .7 }); } } }
      A = G.mi; const hold = this.F.holding ? .8 : 1; const hm = this.S.filter(S => S.f.handme);
      if (hm.length && !this.S.some(S => S.shape === 'minion' || S.shape === 'theatre')) { const want = 1 + (this.st.minions || 0); if (A.length < want && (G.hmT = (G.hmT || 0) - dt) <= 0) { G.hmT = 2; const S = hm[0]; A.push({ x: G.x, y: G.y, vx: 0, vy: 0, s: S.i, t: 30, tk: .2, tg: 0, b: 0, big: 0, mul: .5, hv: this.rnd(), ct: .5, fr: 1 }); this.emit('puppet', G.x, G.y); } }
      for (let i = A.length - 1; i >= 0; i--) {
        const m = A[i], S = this.S[m.s]; m.t -= dt; m.tk -= dt; m.b = max(0, m.b - dt * 5); if (m.t <= 0 || !S) { A.splice(i, 1); this.emit('unplant', m.x, m.y); continue; }
        let e = m.tg && this.byId(m.tg); if (!e || e.chT > 0) { const T = this.targets(m.x, m.y, 340, 4); e = T.length ? T[Math.floor(m.hv * 3.99) % T.length] : null; m.tg = e ? e.id : 0; }
        const hx = G.x + Math.cos(m.hv * TAU + G.t * .5) * 46, hy = G.y + Math.sin(m.hv * TAU + G.t * .5) * 46; let tx = e ? e.x : hx, ty = e ? e.y : hy; if (hyp(m.x - G.x, m.y - G.y) > 420) { m.x = hx; m.y = hy; m.tg = 0; } const d = hyp(tx - m.x, ty - m.y) || 1, reach = (m.big ? 58 : 20) + (e ? e.r : 0), v = m.big ? 175 : 215; if (d > reach * .7) { m.vx += ((tx - m.x) / d * v - m.vx) * min(1, 8 * dt); m.vy += ((ty - m.y) / d * v - m.vy) * min(1, 8 * dt); } else { m.vx *= 1 - 6 * dt; m.vy *= 1 - 6 * dt; } m.x += m.vx * dt; m.y += m.vy * dt;
        if (e && d < reach && m.tk <= 0) { m.tk = (m.big ? .75 : .55) / S.rate; m.b = 1; const base = m.fr ? 14 + G.lvl * 2 : S.dmg * m.mul * hold; if (m.big) { this.emit('chomp', e.x, e.y, 62); let sw = 0; this.near(e.x, e.y, S.area, q => { if (!q.boss && !q.mini && !q.el && sw < 5 && q.hp < base * 2.5) { sw++; q.hp = 0; this.kill(q, S, 'minion', 1); } else this.hit(q, base, S, 'minion', 0); }); if (sw) for (let k = 0; k < min(3, sw); k++) this.moth(S, m.x, m.y, 'minion', 2, .35); } else { this.emit('bite', e.x, e.y); this.near(e.x, e.y, S.shape === 'minion' ? S.area * .6 : 16, q => { this.hit(q, base, S, 'minion', 0); }); if (S.echo && this.rnd() < S.echo) m.tk = .12; } }
        if (hm.length) { m.ct -= dt; if (m.ct <= 0 && e) { const q = hm[this.ri(hm.length)]; m.ct = q.icd * 1.25 * max(1, A.length / 6); this.cast(q, m.x, m.y, { by: 'minion', mul: .5, dep: 0, fo: -1 }); } }
      }
      if (this.F.sheepdog && A.length && !G.over) { G.mknot -= dt; if (G.mknot <= 0) { G.mknot = max(.7, 2.6 - A.length * .12); const m = A[this.ri(A.length)], r = m.big ? 90 : 62, c = []; for (let k = 0; k < 14; k++) c.push(m.x + Math.cos(k / 14 * TAU) * r, m.y + Math.sin(k / 14 * TAU) * r); this.knot(c, { auto: 1, by: 'minion', mul: .55 }); } }
    }
    monsters(dt) {
      const G = this.G, E = G.e, ds = this.dmgScale(), far = max(this.view.w, this.view.h) * .5 + 230, body = this.F.bigbody ? 18 : 12, odd = G.st & 1, fast = this.F.cardigan ? 2 : 1;
      for (let i = 0; i < E.length; i++) {
        const e = E[i]; if (e.hp <= 0) continue; if (e.fl > 0) e.fl -= dt; if (e.born > 0) e.born -= dt; if (e.nt > 0) e.nt -= dt; else if (e.na >= 1 + G.lvl * .7) { this.emit('num', e.x, e.y - e.r, e.na, e.nel, e.nc); e.na = 0; e.nc = 0; e.nt = .22; }
        if (e.bT > 0) { e.bT -= dt; const S = this.S[e.dS]; e.hp -= e.bD * dt; if (e.boss) e.hp = max(e.hp, this.act(e)); G.dealt += e.bD * dt; G.dpsA += e.bD * dt; if (S) G.sk[S.i].dealt += e.bD * dt; e.na += e.bD * dt; if (e.hp <= 0) { this.kill(e, S, 'self', 1); continue; } }
        if (e.pD > .01) { const q = e.pD * dt * fast; e.hp -= q; if (e.boss) e.hp = max(e.hp, this.act(e)); e.pD *= 1 - .3 * dt * fast; const S = this.S[e.dS]; G.dealt += q; G.dpsA += q; if (S) G.sk[S.i].dealt += q; e.na += q; if (e.hp <= 0) { this.kill(e, S, 'self', 1); continue; } }
        if (e.shT > 0) e.shT -= dt; if (e.hxT > 0) e.hxT -= dt; if (e.knT > 0) e.knT -= dt; if (e.cT > 0) e.cT -= dt; else if (e.fz > 0) e.fz -= dt * .2;
        const kf = Math.exp(-7 * dt), hv = e.boss ? 0 : e.mini ? .25 : e.el ? .5 : 1; e.x += e.kx * dt * hv; e.y += e.ky * dt * hv; e.kx *= kf; e.ky *= kf; if (e.kx > 900) e.kx = 900; if (e.kx < -900) e.kx = -900; if (e.ky > 900) e.ky = 900; if (e.ky < -900) e.ky = -900;
        if (e.frT > 0) { e.frT -= dt; continue; } if (e.stT > 0) { e.stT -= dt; if (!e.boss) continue; } if (e.stk > 0) continue;
        if (e.chT > 0) { this.charmed(e, dt); continue; }
        let tx = G.x - e.x, ty = G.y - e.y; const d = hyp(tx, ty) || 1; tx /= d; ty /= d;
        if (d > far && !e.boss) { const p = this.rim(30); e.x = p[0]; e.y = p[1]; continue; }
        let sp = e.sp * (e.cT > 0 ? (e.boss ? .85 : .62) : 1); if (G.lava > 0 && !e.boss) { tx = -tx * .6 + Math.sin(G.t * 9 + e.ph) * .8; ty = -ty * .6 + Math.cos(G.t * 8 + e.ph) * .8; sp *= 1.3; }
        let mx = tx, my = ty; const A = e.ai;
        if (A === 'zig') { const s = Math.sin(G.t * 3.4 + e.ph) * .85; mx = tx - ty * s; my = ty + tx * s; }
        else if (A === 'charge') { e.a -= dt; if (e.m === 0) { if (d < 230 && e.a <= 0 && G.hz.reduce((n, h) => n + (h.soft ? 1 : 0), 0) < 3) { e.m = 1; e.a = .75; e.b = Math.atan2(ty, tx); this.haz({ k: 'line', x: e.x, y: e.y, x2: e.x + Math.cos(e.b) * 250, y2: e.y + Math.sin(e.b) * 250, r: e.r * .8, t: .75, d: 0, soft: 1 }); } } else if (e.m === 1) { mx = my = 0; if (e.a <= 0) { e.m = 2; e.a = .62; } } else { mx = Math.cos(e.b); my = Math.sin(e.b); sp = 345 * (e.cT > 0 ? .7 : 1); if (e.a <= 0) { e.m = 0; e.a = 2.4 + this.rnd() * 1.5; } } }
        else if (A === 'shoot') { e.a -= dt; if (d < 210) { mx = -ty * (e.id & 1 ? 1 : -1) * .7; my = tx * (e.id & 1 ? 1 : -1) * .7; if (d < 130) { mx -= tx * .7; my -= ty * .7; } } if (e.a <= 0 && d < 330 && this.onScreen(e)) { e.a = 3.9 + this.rnd() * 1.9; e.m = .3; this.bullet(e.x, e.y, Math.atan2(ty, tx), 118, e.d * .9, e.t === 'squid' ? 'ink' : 'sting', { src: D.MONSTERS[e.t].name }); this.emit('spit', e.x, e.y); } if (e.m > 0) e.m -= dt; }
        else if (A === 'boom') { if (e.m === 0 && d < 74) { e.m = 1; e.a = .95; this.haz({ k: 'circ', x: e.x, y: e.y, r: 70, t: .95, d: e.d, src: D.MONSTERS[e.t].name, own: e.id }); } if (e.m === 1) { mx = my = 0; e.a -= dt; if (e.a <= 0) { this.near(e.x, e.y, 70, q => { if (q !== e) this.hit(q, e.mhp * .8, null, 'self', 3, { raw: 1 }); }); e.hp = 0; this.kill(e, null, 'self', 3); continue; } } }
        else if (A === 'hop') { e.a -= dt; if (e.a <= 0) { e.m = e.m ? 0 : 1; e.a = e.m ? .42 : .55; } if (!e.m) mx = my = 0; else sp *= 3.1; }
        else if (A === 'ghost') { e.hid = Math.sin(G.t * 1.5 + e.ph) > .55 && !(e.knT > 0) && !e.el ? 1 : 0; }
        else if (A === 'flee') { e.life -= dt; const q = G.t * .9 + e.ph; mx = -tx * (d < 170 ? .9 : -.35) + Math.cos(q * 1.7) * .9; my = -ty * (d < 170 ? .9 : -.35) + Math.sin(q * 2.1) * .9; if (e.life <= 0) { e.hp = 0; e.dead = 1; this.emit('unplant', e.x, e.y); continue; } }
        else if (A === 'mini' || A === 'boss') { const r = this.bossAI(e, dt, d, tx, ty); if (r) { mx = r[0]; my = r[1]; sp *= r[2]; } else mx = my = 0; }
        if (e.el === 'fiery' && (e.tr_ = (e.tr_ || 0) - dt) <= 0) { e.tr_ = .5; if (G.z.length < 50) G.z.push({ x: e.x, y: e.y, r: 24, t: 2.6, T: 2.6, d: 7 * ds, s: -1, by: 'foe', k: 'foe', tk: .4 }); } if (e.el === 'linked' && (e.tr_ = (e.tr_ || 0) - dt) <= 0) { e.tr_ = 1; this.near(e.x, e.y, 150, q => { if (q !== e && !q.boss && !q.mini && q.hp < q.mhp) q.hp = min(q.mhp, q.hp + q.mhp * .12); }); }
        e.vx += (mx * sp - e.vx) * min(1, 7 * dt); e.vy += (my * sp - e.vy) * min(1, 7 * dt); e.x += e.vx * dt; e.y += e.vy * dt; if (e.vx > 6) e.fx = 1; else if (e.vx < -6) e.fx = -1;
        if (((i & 1) === odd) && e.r <= 26) { const cx = Math.floor(e.x / CELL) - this.ox, cy = Math.floor(e.y / CELL) - this.oy; if (cx >= 0 && cy >= 0 && cx < GW && cy < GH) { let k = 0; for (let j = this.grid[cy * GW + cx]; j >= 0 && k < 9; j = this.next[j], k++) { const q = E[j]; if (!q || q === e || q.hp <= 0) continue; const dx = e.x - q.x, dy = e.y - q.y, m = (e.r + q.r) * .82, dd = dx * dx + dy * dy; if (dd < m * m && dd > .01) { const D_ = Math.sqrt(dd), f = (m - D_) * .32; e.x += dx / D_ * f; e.y += dy / D_ * f; q.x -= dx / D_ * f; q.y -= dy / D_ * f; } } } }
        if (G.arena && !e.boss) { const a = G.arena, q = hyp(e.x - a.x, e.y - a.y); if (q > a.r - 8) { e.x = a.x + (e.x - a.x) / q * (a.r - 8); e.y = a.y + (e.y - a.y) / q * (a.r - 8); } }
        if (d < e.r * .74 + body - 3 && e.born <= 0 && !e.hid && e.d > 0 && !(G.lava > 0)) this.hurt(e.d * ds, D.MONSTERS[e.t].name);
      }
    }
    charmed(e, dt) { e.chT -= dt; if (e.chT <= 0) { this.boom(e.x, e.y, 95, e.mhp * .7 + 20 * this.G.lvl, this.S[0], 'self', 1, { raw: 1, k: 'hex', el: 'hex', bf: .03 }); e.hp = 0; this.kill(e, null, 'self', 3); return; } e.a -= dt; if (e.a <= 0) { e.a = .4; const t = this.targets(e.x, e.y, 260, 1, [e.id])[0]; e.tg = t ? t.id : 0; } const t = e.tg && this.byId(e.tg); const tx = t ? t.x : this.G.x, ty = t ? t.y : this.G.y, d = hyp(tx - e.x, ty - e.y) || 1; if (d > 20) { e.x += (tx - e.x) / d * e.sp * 1.5 * dt; e.y += (ty - e.y) / d * e.sp * 1.5 * dt; } if (t && d < e.r + t.r + 8) this.hit(t, (e.mhp * .6 + 5 * this.G.lvl) * (t.boss || t.mini ? .03 : 1) * dt * 3, this.S[0], 'self', 3, { raw: 1, el: 'hex' }); }

    // ---------- BOSS BRAINS ----------
    bossAI(e, dt, d, tx, ty) {
      const G = this.G, T = D.MONSTERS[e.t], rage = (e.boss && (e.age = (e.age || 0) + dt), 0) || e.boss ? (e.hp < e.mhp * .34 ? 2 : e.hp < e.mhp * .67 ? 1 : 0) : 0; const dm = e.d;
      if (e.boss && rage > (e.hpS || 0)) { e.hpS = rage; this.emit('taunt', e.x, e.y, T.taunts[rage]); this.emit('rage', e.x, e.y, e.r); e.cd = .8; G.eb.length = 0; }
      if (e.open > 0) { e.open -= dt; if (e.open <= 0 && T.armor) { e.arm = 1; this.emit('zipup', e.x, e.y); } }
      e.cd = (e.cd === undefined ? 2 : e.cd) - dt;
      if (e.act) { // running a move
        e.at -= dt; const a = e.act;
        if (a === 'charge') { if (e.at > .7) return null; if (!e.go) { e.go = 1; this.emit('dash', e.x, e.y); } if (e.at <= 0) { e.act = 0; e.go = 0; return null; } return [Math.cos(e.b), Math.sin(e.b), (e.boss ? 560 : 430) / e.sp]; }
        if (a === 'dive') { e.hid = 1; if (e.at > .85) { e.x += (G.x - e.x) * min(1, 3.2 * dt); e.y += (G.y - e.y) * min(1, 3.2 * dt); } else if (!e.go) { e.go = 1; this.haz({ k: 'circ', x: e.x, y: e.y, r: 98, t: .85, d: dm * 1.25, ek: 'slam', src: T.name }); } if (e.at <= 0) { e.act = 0; e.go = 0; e.hid = 0; this.emit('quake', e.x, e.y); if (rage) for (let k = 0; k < 10; k++) this.bullet(e.x, e.y, k / 10 * TAU, 130, dm * .7, 'note', { src: T.name }); } return null; }
        if (e.at <= 0) e.act = 0; if (a === 'aria' || a === 'cutlery' || a === 'spray') { e.sh = (e.sh || 0) - dt; if (e.sh <= 0) this.bossShoot(e, a, dm, rage, T); return a === 'spray' ? [tx, ty, .5] : [0, 0, 0]; } return [tx, ty, .35];
      }
      if (e.cd <= 0) {
        const mv = T.moves[(e.mv = (e.mv === undefined ? this.ri(T.moves.length) : e.mv + 1)) % T.moves.length]; e.cd = (e.boss ? 2.5 - rage * .55 : 3.4) + 1.1; e.act = mv; e.at = 1; e.go = 0; e.sh = 0;
        if (this.rnd() < .3 && T.taunts) this.emit('taunt', e.x, e.y, T.taunts[this.ri(T.taunts.length)]);
        if (mv === 'charge') { e.at = .8 + .7; e.b = Math.atan2(ty, tx); const L = e.boss ? 420 : 330; this.haz({ k: 'line', x: e.x, y: e.y, x2: e.x + Math.cos(e.b) * L, y2: e.y + Math.sin(e.b) * L, r: e.r * .8, t: .8, d: 0, soft: 1 }); }
        if (mv === 'stomp') { e.at = .9; this.haz({ k: 'circ', x: e.x, y: e.y, r: 108, t: .9, d: dm * 1.1, ek: 'slam', src: T.name }); }
        if (mv === 'summon' || mv === 'guests') { e.at = .6; const n = mv === 'guests' ? 9 + rage * 4 : 6; for (let k = 0; k < n; k++) this.spawn(T.pet, e.x + Math.cos(k / n * TAU) * 70, e.y + Math.sin(k / n * TAU) * 70); this.emit('summon', e.x, e.y); }
        if (mv === 'lob') { e.at = 1; const n = 4 + rage * 2; for (let k = 0; k < n; k++) { const a = this.rnd() * TAU, r = k ? 50 + this.rnd() * 130 : 0; this.haz({ k: 'circ', x: G.x + G.vx * .5 + Math.cos(a) * r, y: G.y + G.vy * .5 + Math.sin(a) * r, r: 54, t: 1.05 + k * .13, d: dm, ek: 'food', src: 'an airborne sandwich' }); } this.emit('lob', e.x, e.y); }
        if (mv === 'zipline') { e.at = 1.2; const n = 2 + rage; for (let k = 0; k < n; k++) { const a = this.rnd() * Math.PI, ox = k ? (this.rnd() - .5) * 200 : 0, oy = k ? (this.rnd() - .5) * 200 : 0; this.haz({ k: 'line', x: G.x + ox - Math.cos(a) * 700, y: G.y + oy - Math.sin(a) * 700, x2: G.x + ox + Math.cos(a) * 700, y2: G.y + oy + Math.sin(a) * 700, r: 25, t: 1.15 + k * .28, d: dm, ek: 'zip', src: T.name }); } if (T.armor) { e.arm = 0; e.open = 5; } }
        if (mv === 'dive') { e.at = 2.1; this.emit('dive', e.x, e.y); if (T.armor) { e.arm = 0; e.open = 6; } }
        if (mv === 'bubbles') { e.at = .5; const n = 7 + rage * 3; for (let k = 0; k < n; k++) this.bullet(e.x, e.y, k / n * TAU + G.t, 70 + (k % 2) * 34, dm * .8, 'bubble', { r: 13, t: 7, hm: .5, src: 'a rude bubble' }); }
        if (mv === 'spotlight') { e.at = 1.4; for (let k = 0; k < 3 + rage; k++) this.haz({ k: 'circ', x: G.x, y: G.y, r: 62, t: 1 + k * .55, d: dm, trk: 1, ek: 'spot', src: 'the spotlight' }); }
        if (mv === 'cutlery') { e.at = 1.5; e.n = 0; } if (mv === 'aria') { e.at = 2; e.n = 0; } if (mv === 'spray') { e.at = 1.3; e.n = 0; }
        if (mv === 'snipthread') { e.at = .9; this.haz({ k: 'line', x: e.x, y: e.y, x2: e.x + tx * 620, y2: e.y + ty * 620, r: 34, t: .95, d: dm, ek: 'snip', cut: 1, src: T.name }); }
        if (mv === 'unpick') { e.at = .8; const c = G.sk.filter(s => !(s.off > 0)); if (c.length > 1) { const s = c[this.ri(c.length)]; s.off = 7; this.emit('unpicked', e.x, e.y, s.id); } }
      }
      return [tx, ty, d < e.r + 8 ? .2 : 1 + rage * .15];
    }
    bossShoot(e, a, dm, rage, T) { const G = this.G, an = Math.atan2(G.y - e.y, G.x - e.x); if (a === 'cutlery') { e.sh = .42 - rage * .06; const n = 3 + rage * 2; for (let k = 0; k < n; k++) this.bullet(e.x, e.y, an + (k - (n - 1) / 2) * .24, 215, dm * .75, 'fork', { src: 'flying cutlery' }); } if (a === 'spray') { e.sh = .5; for (let k = 0; k < 5; k++) this.bullet(e.x, e.y, an + (k - 2) * .3, 160, dm * .7, 'sting', { src: T.name }); } if (a === 'aria') { e.sh = .75 - rage * .1; const n = 26, g = an + (this.rnd() - .5) * 2.2; for (let k = 0; k < n; k++) { const q = k / n * TAU; if (Math.abs(adiff(q, g)) < .46) continue; this.bullet(e.x, e.y, q, 118 + rage * 14, dm * .75, 'note', { src: T.name, t: 6 }); } this.emit('sing', e.x, e.y); } }
    foeStuff(dt) {
      const G = this.G; let A = G.eb; for (let i = A.length - 1; i >= 0; i--) { const b = A[i]; b.t -= dt; if (b.hm) { const a = Math.atan2(G.y - b.y, G.x - b.x), v = hyp(b.vx, b.vy); b.vx += (Math.cos(a) * v - b.vx) * dt * b.hm; b.vy += (Math.sin(a) * v - b.vy) * dt * b.hm; } b.x += b.vx * dt; b.y += b.vy * dt; let dead = b.t <= 0; if (G.fort && hyp(b.x - G.fort.x, b.y - G.fort.y) < G.fort.r) dead = true; if (!dead && hyp(b.x - G.x, b.y - G.y) < b.r * .75 + 9) { this.hurt(b.d, b.src); dead = true; } if (dead) { A[i] = A[A.length - 1]; A.pop(); } }
      A = G.hz; for (let i = A.length - 1; i >= 0; i--) { const h = A[i]; h.t -= dt; if (h.own && !this.byId(h.own)) { A.splice(i, 1); continue; } if (h.trk && h.t > .45) { h.x += (G.x - h.x) * min(1, 4 * dt); h.y += (G.y - h.y) * min(1, 4 * dt); } if (h.t > 0) continue; A.splice(i, 1); if (h.soft) continue; let on; if (h.k === 'circ') on = hyp(G.x - h.x, G.y - h.y) < h.r + 5; else { on = this.dLine(G.x, G.y, h) < h.r + 5; } this.emit('haz', h.x, h.y, h); if (on) this.hurt(h.d, h.src); if (h.cut) { G.tr.length = 0; G.cut = 1.4; } if (h.foe) { const S = null; if (h.k === 'circ') this.near(h.x, h.y, h.r, q => { this.hit(q, h.foe * this.hpScale(), S, 'self', 3, { raw: 1 }); }); else for (const q of G.e) if (!q.boss && this.dLine(q.x, q.y, h) < h.r + q.r) this.hit(q, h.foe * this.hpScale(), S, 'self', 3, { raw: 1 }); } }
    }
    dLine(px, py, h) { const dx = h.x2 - h.x, dy = h.y2 - h.y, L = dx * dx + dy * dy, t = clamp(((px - h.x) * dx + (py - h.y) * dy) / L, 0, 1); return hyp(px - h.x - dx * t, py - h.y - dy * t); }
  }
  FH.Sim = Sim;
})(globalThis.FH);
