// Item rolling, naming, crafting rules. Pure functions over plain data.
(function (FH) {
  const D = FH.D, I = FH.Items = {};
  let uid = 1;
  I.newId = r => 'i' + Date.now().toString(36) + (uid++).toString(36) + Math.floor(r() * 1296).toString(36);
  const wpick = (list, r) => { let s = 0; for (const l of list) s += l[1]; let x = r() * s; for (const l of list) { x -= l[1]; if (x <= 0) return l[0]; } return list[list.length - 1][0]; };
  I.wpick = wpick;
  I.maxMods = rar => rar === 'magic' ? 2 : rar === 'rare' ? 5 : 0;
  I.affixPool = it => Object.keys(D.AFFIX).filter(k => { const a = D.AFFIX[k]; return (!a.s || a.s.includes(it.slot)) && (a.min || 0) <= it.il && !it.mods.some(m => m.k === k); }).map(k => [k, D.AFFIX[k].w]);
  I.rollVal = (k, il, r, boost) => {
    const a = D.AFFIX[k], q = Math.min(1, (il + 1) / 14); // item level widens the ceiling
    const lo = a.v[0], hi = a.v[0] + (a.v[1] - a.v[0]) * (.25 + .75 * q), x = Math.min(1, r() * (1 - (boost || 0)) + (boost || 0));
    let v = lo + (hi - lo) * x; return a.int || a.v[1] >= 5 ? Math.max(1, Math.round(v)) : +v.toFixed(a.v[1] < .02 ? 4 : 3);
  };
  I.addMod = (it, r, boost) => { const p = I.affixPool(it); if (!p.length) return null; const k = wpick(p, r); const m = { k, v: I.rollVal(k, it.il, r, boost) }; it.mods.push(m); return m; };
  I.rename = (it, r) => {
    if (it.rar === 'unique') { it.name = D.UNIQUES[it.u].name; return; }
    const pre = it.mods[0] ? D.AFFIX[it.mods[0].k].n + ' ' : '';
    if (it.rar === 'rare') { const A = ['Grumble', 'Biscuit', 'Moon', 'Tangle', 'Pudding', 'Thunder', 'Whisker', 'Crumpet', 'Bramble', 'Gravy', 'Wobble', 'Midnight'], B = ['snag', 'stitch', 'ravel', 'whisper', 'knuckle', 'tuft', 'song', 'bane', 'hug', 'patch', 'wick', 'fluff']; it.name = A[Math.floor(r() * A.length)] + B[Math.floor(r() * B.length)]; }
    else it.name = pre + it.base;
  };
  I.make = (rar, il, r, slot, u) => {
    if (rar === 'unique') { u = u || Object.keys(D.UNIQUES)[Math.floor(r() * Object.keys(D.UNIQUES).length)]; slot = D.UNIQUES[u].slot; }
    slot = slot || Object.keys(D.SLOTS)[Math.floor(r() * 6)];
    const B = D.SLOTS[slot].bases, it = { id: I.newId(r), slot, rar, il, base: B[Math.min(B.length - 1, Math.floor(il / 5))], mods: [] };
    if (u) it.u = u;
    const mm = D.RARITY[rar].mods, n = mm[0] + Math.floor(r() * (mm[1] - mm[0] + 1)); for (let i = 0; i < n; i++) I.addMod(it, r);
    I.rename(it, r); return it;
  };
  // luck 0 = baseline. floor: minimum rarity. seen: uniques already owned are less likely.
  I.roll = (luck, il, r, floor, seen) => {
    const w = [['normal', floor ? 0 : 38 / (1 + luck)], ['magic', floor === 'rare' ? 0 : 34], ['rare', 8 * (1 + luck)], ['unique', .7 * (1 + luck * 1.2)]];
    const rar = wpick(w, r); let u;
    if (rar === 'unique') { const all = Object.keys(D.UNIQUES).map(k => [k, seen && seen[k] ? 1 : 5]); u = wpick(all, r); }
    return I.make(rar, il, r, null, u);
  };
  I.uval = (it, k) => { const v = D.UNIQUES[it.u].stats[k]; return v * (v < 0 || k === 'taken' ? 1 : it.boost || 1); };
  I.stats = it => { const s = Object.assign({}, D.SLOTS[it.slot].imp); const add = (k, v) => s[k] = (s[k] || 0) + v; if (it.u) for (const k in D.UNIQUES[it.u].stats) add(k, I.uval(it, k)); it.mods.forEach(m => add(m.k, m.v)); if (it.imp2) add(it.imp2.k, it.imp2.v); return s; };
  I.fmt = (k, v) => { const S = D.STATS[k]; if (!S) return k + ' ' + v; const n = S.pct ? (v * 100) : v, t = S.dec ? (Math.round(n * 10) / 10) : Math.round(n); return (t >= 0 ? '+' : '−') + Math.abs(t) + (S.pct ? '% ' : ' ') + S.n; };
  I.power = it => { let p = it.rar === 'unique' ? 40 : 0; const W = { life: .35, armor: .5, regen: 8, weave: 5, count: 50, totems: 25, minions: 25, reroll: 8, leech: 2500, crit: 220, luck: 30, lint: 15, pickup: 20, sig: 40, xp: 80, rate: 170, area: 100, echo: 200, dodge: 220, lifep: 130 }; it.mods.concat(it.imp2 ? [it.imp2] : []).forEach(m => p += m.v * (W[m.k] || 90)); return Math.round(p + it.il); };
  I.cost = (op, it) => Math.round(D.CRAFT[op].cost * (1 + it.il * .12) * (it.rar === 'rare' ? 1.6 : 1) * (1 + (it.crafts || 0) * .12));
  // Returns {it, msg, gone}
  I.craft = (op, it, r) => {
    it = JSON.parse(JSON.stringify(it)); it.crafts = (it.crafts || 0) + 1; let msg = '';
    if (op === 'dye') { const n = it.rar === 'rare' ? 3 + Math.floor(r() * 3) : 1 + Math.floor(r() * 2), pin = it.mods.filter(m => m.pin); it.mods = pin; while (it.mods.length < n && I.addMod(it, r)); msg = 'Fresh colours.'; }
    if (op === 'embroider') { if (it.rar === 'normal') it.rar = 'magic'; else if (it.rar === 'magic' && it.mods.length >= 2) it.rar = 'rare'; if (it.mods.length >= I.maxMods(it.rar)) return { it, msg: 'No room left for another modifier.', full: 1 }; const m = I.addMod(it, r); msg = 'Added ' + I.fmt(m.k, m.v) + '.'; }
    if (op === 'unpick') { const c = it.mods.filter(m => !m.pin); if (!c.length) return { it, msg: 'Nothing left to unpick.', full: 1 }; const g = c[Math.floor(r() * c.length)]; it.mods.splice(it.mods.indexOf(g), 1); const m = I.addMod(it, r, .55); msg = 'Lost ' + I.fmt(g.k, g.v) + ', gained ' + I.fmt(m.k, m.v) + '.'; }
    if (op === 'press') { it.mods.forEach(m => { if (!m.pin) m.v = I.rollVal(m.k, it.il, r); }); msg = 'Numbers rerolled.'; }
    if (op === 'moth') {
      const x = r(); it.sealed = 1;
      if (x < .25) return { it: null, msg: 'Munch. The moths ate it. All of it.', gone: 1 };
      if (x < .5) msg = 'The moths were not hungry. Nothing changed, but it is sealed.';
      else if (x < .78) { const L = [['echo', .12], ['count', 1], ['more', .12], ['rate', .15], ['minions', 1], ['totems', 1], ['weave', 5], ['area', .15]]; const p = L[Math.floor(r() * L.length)]; it.imp2 = { k: p[0], v: p[1] }; msg = 'The moths left something behind: ' + I.fmt(p[0], p[1]) + '!'; }
      else { it.mods.forEach(m => m.v = D.AFFIX[m.k].int ? m.v + 1 : +(m.v * 1.4).toFixed(4)); if (it.u) it.boost = 1.5; msg = 'Magnificent! Every number went up by 40% or more.'; }
    }
    if (it.rar !== 'unique') { const nm = it.name; I.rename(it, r); if (it.rar === 'rare' && op !== 'embroider' && op !== 'dye') it.name = nm; }
    return { it, msg };
  };
})(globalThis.FH);
