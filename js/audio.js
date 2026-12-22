// MUSIC AND SOUND, all synthesised. The band grows with danger and with how strong your build is.
(function (FH) {
  const A = FH.Audio = { on: false, vol: { music: .7, sfx: .9 }, mute: false, level: 0, power: 0, song: -1 }; let ac, master, mus, sfx, dly, noiseB, timer, step = 0, next = 0; const last = {};
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  // degrees per 16th step; null = rest. Each song: 4 chords of one bar each.
  const _ = null;
  const SONGS = [
    { bpm: 112, root: 53, scale: [0, 2, 4, 5, 7, 9, 11], len: 16, swing: .14, chords: [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]], bass: [0, _, _, 0, _, _, 4, _, 0, _, _, 2, _, 4, _, _], tune: [[4, _, 5, 7, _, 5, 4, _, 2, _, _, _, 4, _, _, _], [2, _, 4, 5, _, 4, 2, _, 0, _, _, _, -1, _, 0, _], [3, _, 5, 7, _, 9, 7, _, 5, _, 3, _, 5, _, _, _], [4, _, 6, 8, _, 6, 4, _, 6, _, 4, _, 1, _, 2, _]], lead: 'toy', pad: 'warm' },
    { bpm: 96, root: 50, scale: [0, 2, 3, 5, 7, 9, 10], len: 16, swing: 0, chords: [[0, 2, 4], [3, 5, 7], [6, 8, 10], [4, 6, 8]], bass: [0, _, _, _, 0, _, _, 4, _, _, 0, _, 6, _, 4, _], tune: [[_, _, 7, _, _, 6, _, 4, _, _, _, 2, _, _, 4, _], [_, _, 5, _, _, 7, _, 5, _, _, 3, _, _, _, _, _], [_, _, 8, _, _, 6, _, 8, _, _, 10, _, _, 8, _, _], [_, _, 6, _, 4, _, _, 1, _, _, 2, _, _, _, _, _]], lead: 'bub', pad: 'deep' },
    { bpm: 138, root: 57, scale: [0, 2, 3, 5, 7, 8, 11], len: 12, swing: 0, chords: [[0, 2, 4], [3, 5, 7], [5, 7, 9], [4, 6, 8]], bass: [0, _, _, _, 4, _, _, _, 4, _, _, _], tune: [[7, _, _, _, 6, _, 7, _, 4, _, _, _], [5, _, _, _, 7, _, 5, _, 3, _, _, _], [9, _, _, _, 7, _, 5, _, 7, _, _, _], [6, _, 8, _, 6, _, 4, _, _, _, 3, _]], lead: 'toy', pad: 'warm', waltz: 1 },
    { bpm: 126, root: 48, scale: [0, 2, 3, 5, 7, 8, 10], len: 16, swing: 0, chords: [[0, 2, 4], [5, 7, 9], [2, 4, 6], [4, 6, 8]], bass: [0, _, 0, _, _, 0, _, 0, _, 0, _, _, 6, _, 4, _], tune: [[7, _, 7, 8, _, 7, _, 4, _, _, 2, _, 4, _, _, _], [9, _, 9, 10, _, 9, _, 7, _, _, 5, _, 7, _, _, _], [6, _, 6, 7, _, 6, _, 4, _, _, 2, _, 1, _, _, _], [8, _, 6, _, 4, _, 6, _, 8, _, 10, _, 11, _, _, _]], lead: 'saw', pad: 'deep' }
  ];
  const note = (s, d) => { const n = s.scale.length, o = Math.floor(d / n); return s.root + s.scale[((d % n) + n) % n] + 12 * o; };
  function env(g, t, a, v, d, s) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(Math.max(.0001, s || .0001), t + a + d); }
  function osc(type, f, t, d, v, o) { o = o || {}; const x = ac.createOscillator(), g = ac.createGain(); x.type = type; x.frequency.setValueAtTime(f, t); if (o.to) x.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.tt || d)); if (o.det) x.detune.value = o.det; env(g, t, o.a || .004, v, d); let n = x; if (o.lp) { const l = ac.createBiquadFilter(); l.type = o.ft || 'lowpass'; l.frequency.setValueAtTime(o.lp, t); if (o.lpt) l.frequency.exponentialRampToValueAtTime(o.lpt, t + d); l.Q.value = o.q || 1; x.connect(l); n = l; } n.connect(g); g.connect(o.out || sfx); if (o.send) { const s = ac.createGain(); s.gain.value = o.send; g.connect(s); s.connect(dly); } x.start(t); x.stop(t + d + (o.a || 0) + .05); return x; }
  function noise(t, d, v, f, o) { o = o || {}; const n = ac.createBufferSource(), g = ac.createGain(), l = ac.createBiquadFilter(); n.buffer = noiseB; n.loop = true; l.type = o.ft || 'bandpass'; l.frequency.setValueAtTime(f, t); if (o.to) l.frequency.exponentialRampToValueAtTime(o.to, t + d); l.Q.value = o.q || .8; env(g, t, o.a || .002, v, d); n.connect(l); l.connect(g); g.connect(o.out || sfx); n.start(t, Math.random()); n.stop(t + d + .1); }
  A.init = () => {
    if (ac) { if (ac.state !== 'running') ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ac = new C({ latencyHint: 'interactive' }); } catch (e) { return; } A.ac = ac;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .16; master = ac.createGain(); master.connect(comp); comp.connect(ac.destination); A.out = comp; mus = ac.createGain(); sfx = ac.createGain(); mus.connect(master); sfx.connect(master); dly = ac.createDelay(1); dly.delayTime.value = .27; const fb = ac.createGain(); fb.gain.value = .32; const lp = ac.createBiquadFilter(); lp.frequency.value = 2400; dly.connect(lp); lp.connect(fb); fb.connect(dly); lp.connect(mus);
    noiseB = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; A.on = true; A.apply(); timer = setInterval(tick, 40); next = ac.currentTime + .1;
  };
  A.apply = () => { if (!ac) return; const t = ac.currentTime; master.gain.setTargetAtTime(A.mute ? 0 : .8, t, .03); mus.gain.setTargetAtTime(A.vol.music * 1.5 * (A.duck || 1), t, .08); sfx.gain.setTargetAtTime(A.vol.sfx * 1.05, t, .03); };
  A.pause = p => { if (!ac) return; if (p) ac.suspend(); else ac.resume(); };
  A.setDuck = v => { A.duck = v; A.apply(); };
  A.play = (i, boss) => { if (A.song !== i) { A.song = i; step = 0; } A.boss = !!boss; };
  function tick() { if (!ac || ac.state !== 'running' || A.song < 0) return; if (next < ac.currentTime - .3) next = ac.currentTime + .05; while (next < ac.currentTime + .16) { const s = SONGS[A.song] || SONGS[0], sp = 60 / (s.bpm * (A.menu ? .82 : A.boss ? 1.12 : 1)) / 4; beat(s, step, next + (step % 2 ? s.swing * sp : 0), sp); next += sp; step++; } }
  function beat(s, n, t, sp) {
    const L = A.menu ? .8 : A.level + (A.boss ? 1.4 : 0), P = A.power, bar = Math.floor(n / s.len) % 4, i = n % s.len, sec = Math.floor(n / s.len / 4) % 4, ch = s.chords[bar], q = s.len === 12 ? 4 : 4; const M = { out: mus };
    // plucked bed
    const arp = s.waltz ? [0, _, 1, _, 2, _, 1, _, 2, _, 1, _] : [0, _, 1, 2, _, 1, _, 2, 0, _, 2, 1, _, 2, _, 1]; const a = arp[i]; if (a !== _ && (L > .3 || i % 4 === 0)) osc('triangle', hz(note(s, ch[a]) + 12), t, .26, .13, { out: mus, lp: 2600, send: .3 });
    if (i === 0) { const deep = s.pad === 'deep'; ch.forEach((c, k) => osc(deep ? 'sawtooth' : 'triangle', hz(note(s, c)), t, sp * s.len * .98, deep ? .035 : .055, { a: .18, out: mus, lp: deep ? 520 + P * 900 : 1400, det: k * 5 - 5 })); }
    if (L > .5) { const b = s.bass[i]; if (b !== _) osc(A.boss ? 'sawtooth' : 'triangle', hz(note(s, ch[0] + b) - 12), t, sp * 1.7, A.boss ? .16 : .3, { out: mus, lp: A.boss ? 700 : 900, lpt: 200, q: 3 }); }
    const kick = s.waltz ? i === 0 : (i % 8 === 0 || (L > 2.4 && i % 4 === 0) || (L > 1.6 && i === 11)); if (L > 1 && kick) { osc('sine', 130, t, .16, .55, { to: 42, tt: .1, out: mus }); }
    if (L > 1.4 && (s.waltz ? (i === 4 || i === 8) : i % 8 === 4)) { noise(t, .13, .2, 1900, { out: mus, q: .6 }); osc('triangle', 210, t, .08, .16, { to: 150, out: mus }); }
    if (L > 1.2 && (i % 2 === 0 || L > 2.6)) noise(t, i % 4 === 2 ? .06 : .025, i % 4 === 2 ? .07 : .045, 8800, { ft: 'highpass', out: mus });
    if (L > .9 || A.menu) { const m = s.tune[bar][i]; if (m !== _ && (sec !== 0 || A.menu || A.boss)) { const f = hz(note(s, m + (sec === 3 ? 2 : 0)) + 12); if (s.lead === 'toy') { osc('sine', f, t, .5, .13, { out: mus, send: .35 }); osc('sine', f * 3.01, t, .12, .05, { out: mus }); } else if (s.lead === 'bub') { osc('sine', f, t, .34, .15, { out: mus, to: f * 1.02, send: .5 }); osc('square', f / 2, t, .1, .02, { out: mus, lp: 900 }); } else { osc('sawtooth', f, t, .22, .06, { out: mus, lp: 2600, lpt: 700, send: .3 }); osc('sawtooth', f, t, .22, .05, { det: 9, out: mus, lp: 2600, lpt: 700 }); } } }
    if (P > .45 && L > 1.5) { const m = s.tune[bar][i]; if (m !== _) osc('square', hz(note(s, m + 2) + 12), t, .16, .022 + P * .02, { out: mus, lp: 3200, send: .2 }); } if (P > .7 && i % 2 === 0) osc('triangle', hz(note(s, ch[(i / 2) % 3] + 7) + 12), t, .1, .05, { out: mus, send: .4 });
    if (A.boss && i % 4 === 2) osc('square', hz(note(s, ch[0]) + 12), t, .07, .03, { out: mus, lp: 1500 });
  }
  // --- sound effects, rate-limited so chaos stays musical
  const gate = (k, ms) => { const t = ac.currentTime * 1000; if (t - (last[k] || -1e9) < ms) return false; last[k] = t; return true; }; const PEN = [0, 2, 4, 7, 9]; let xpn = 0, xpt = 0;
  A.sfx = (k, a, b) => {
    if (!ac || A.mute || ac.state !== 'running') return; const t = ac.currentTime + .001, R = Math.random();
    switch (k) {
      case 'die': if (gate(k, 45)) { noise(t, .09, .13, 500 + R * 500, { to: 200 }); osc('triangle', 260 + R * 160, t, .08, .07, { to: 110 }); } break;
      case 'ph': if (gate(k, 55)) osc('triangle', 640 + R * 260, t, .04, .05, { to: 300 }); break;
      case 'cast': if (gate(k, 70)) noise(t, .07, .05, 2600 + R * 900, { to: 900 }); break;
      case 'arc': if (gate(k, 65)) { osc('sawtooth', 1500 + R * 900, t, .07, .04, { to: 260, lp: 4200 }); noise(t, .05, .05, 5200, { ft: 'highpass' }); } break;
      case 'boom': if (gate(k, 60)) { osc('sine', 150 + R * 40, t, .2, .24, { to: 45 }); noise(t, .16, .13, 700, { to: 160, ft: 'lowpass' }); } break;
      case 'big': osc('sine', 130, t, .55, .6, { to: 28 }); noise(t, .5, .34, 1500, { to: 110, ft: 'lowpass' }); break;
      case 'snip': if (gate(k, 90)) { osc('square', 2300, t, .03, .05, { lp: 6000 }); noise(t, .05, .12, 5200, { q: 3 }); noise(t + .05, .05, .12, 3800, { q: 3 }); } break;
      case 'freeze': if (gate(k, 110)) [0, 1].forEach(i => osc('sine', 1900 + R * 500 + i * 700, t + i * .03, .14, .045)); break;
      case 'hex': if (gate(k, 160)) osc('sine', 420, t, .26, .08, { to: 180, a: .03 }); break;
      case 'knot': { const n = Math.min(24, a), base = 57 + Math.min(12, b || 0); noise(t, .13, .14, 700, { to: 4200, a: .05 }); osc('sine', 170, t + .1, .26, .34 + n * .012, { to: 48 }); const c = Math.min(7, 2 + Math.floor(n / 3)); for (let i = 0; i < c; i++) osc('triangle', hz(base + PEN[i % 5] + 12 * Math.floor(i / 5) + 12), t + .08 + i * .042, .3, .13, { send: .2 }); if (n >= 12) A.sfx('big'); break; }
      case 'stick': if (gate(k, 50)) osc('triangle', 300 + R * 160, t, .05, .05, { to: 520 }); break;
      case 'fizz': if (gate(k, 300)) osc('triangle', 330, t, .12, .06, { to: 170 }); break;
      case 'xp': if (gate(k, 32)) { const w = ac.currentTime; xpn = w - xpt < .5 ? xpn + 1 : 0; xpt = w; const i = Math.min(19, xpn); osc('sine', hz(74 + PEN[i % 5] + 12 * Math.floor(i / 5)), t, .09, .065); } break;
      case 'lint': if (gate(k, 60)) { osc('sine', 1240, t, .06, .07); osc('sine', 1860, t + .04, .09, .06); } break;
      case 'hurt': osc('sawtooth', 210, t, .2, .2, { to: 70, lp: 900 }); noise(t, .12, .22, 420); break;
      case 'level': [0, 4, 7, 12, 16].forEach((d, i) => osc('triangle', hz(65 + d), t + i * .055, .34, .16, { send: .3 })); break;
      case 'pick': osc('triangle', 520, t, .07, .15); osc('triangle', 780, t + .05, .12, .14); break;
      case 'tap': osc('triangle', 430 + R * 40, t, .04, .1); break;
      case 'no': osc('square', 160, t, .12, .07, { to: 110, lp: 800 }); break;
      case 'fuse': [0, 3, 7, 10, 14, 19, 24].forEach((d, i) => osc('sawtooth', hz(53 + d), t + i * .06, .8, .08, { lp: 3400, lpt: 600, send: .5 })); setTimeout(() => ac && A.sfx('big'), 380); break;
      case 'elite': osc('sawtooth', 98, t, .5, .13, { to: 78, lp: 600 }); osc('sawtooth', 147, t + .16, .5, .11, { to: 117, lp: 700 }); break;
      case 'boss': [0, 1, 2].forEach(i => { osc('sawtooth', [73, 69, 58][i], t + i * .34, .6, .24, { lp: 700, to: [71, 67, 55][i] }); osc('sine', 60, t + i * .34, .5, .5, { to: 32 }); noise(t + i * .34, .3, .2, 300, { ft: 'lowpass' }); }); break;
      case 'item': osc('triangle', { normal: 520, magic: 660, rare: 880 }[a] || 660, t, .2, .13, { send: .4 }); if (a !== 'normal') osc('triangle', a === 'rare' ? 1320 : 990, t + .08, .34, .13, { send: .5 }); if (a === 'rare') osc('triangle', 1760, t + .17, .5, .12, { send: .5 }); break;
      case 'unique': [41, 53, 57, 60, 65, 69, 72].forEach((m, i) => { osc('sawtooth', hz(m), t + .1, 2.6, .055, { a: .5, lp: 900, lpt: 3600, det: i % 2 ? 7 : -7, send: .4 }); }); [0, 4, 7, 12, 16, 19, 24, 28].forEach((d, i) => osc('sine', hz(77 + d), t + .55 + i * .09, 1.3, .1, { send: .6 })); osc('sine', 88, t, 1, .6, { to: 34 }); noise(t, 1.1, .2, 300, { to: 6000, a: .9 }); break;
      case 'win': [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((d, i) => osc('triangle', hz(65 + d), t + i * .1, .6, .18, { send: .4 })); A.sfx('big'); break;
      case 'lose': [12, 10, 7, 3, 0].forEach((d, i) => osc('triangle', hz(53 + d), t + i * .17, .5, .17, { send: .3 })); break;
      case 'sig': osc('sawtooth', 110, t, .5, .16, { to: 880, lp: 2400 }); A.sfx('big'); break;
      case 'toot': osc('sawtooth', 118, t, .75, .32, { to: 62, lp: 620, q: 6 }); osc('square', 93, t + .02, .7, .16, { to: 54, lp: 420 }); noise(t, .6, .1, 260, { ft: 'lowpass' }); [.76, .86, .93].forEach((q, i) => osc('sawtooth', 96 - i * 9, t + q, .06, .22, { lp: 500 })); break;
      case 'warn': if (gate(k, 240)) { osc('square', 620, t, .07, .05, { lp: 1800 }); osc('square', 620, t + .11, .07, .05, { lp: 1800 }); } break;
      case 'quake': osc('sine', 100, t, .4, .5, { to: 30 }); noise(t, .3, .25, 500, { ft: 'lowpass', to: 90 }); break;
      case 'taunt': if (gate(k, 400)) for (let i = 0; i < 6; i++) osc('square', 150 + Math.random() * 130, t + i * .085, .07, .07, { lp: 900, to: 130 + Math.random() * 130 }); break;
      case 'chomp': if (gate(k, 160)) { osc('sine', 190, t, .1, .22, { to: 70 }); noise(t, .06, .12, 900); } break;
      case 'heal': [0, 7, 12].forEach((d, i) => osc('sine', hz(72 + d), t + i * .06, .24, .1)); break;
    }
  };
  A.event = (t, a, b, c, sim) => { const S = A.sfx; switch (t) { case 'die': case 'ph': case 'cast': case 'arc': case 'snip': case 'freeze': case 'hex': case 'fizz': case 'stick': case 'xp': case 'lint': case 'hurt': case 'level': case 'elite': case 'boss': case 'quake': case 'taunt': case 'chomp': case 'fuse': case 'win': case 'lose': S(t); break; case 'bolt': S('arc'); break; case 'boom': S(b === 'big' ? 'big' : 'boom'); break; case 'geyser': S('cast'); break; case 'knot': S('knot', b, sim.G.weave); break; case 'cake': case 'heal': S('heal'); break; case 'got': S('item', a); break; case 'mini': case 'rage': S('elite'); break; case 'chest': case 'prop': case 'discover': S('item', 'rare'); break; case 'keystone': S('level'); S('big'); break; case 'sig': S(a === 'toot' ? 'toot' : 'sig'); break; case 'holepop': case 'revive': S('big'); break; case 'haz': S('boom'); break; case 'zipup': S('snip'); break; case 'unique': S('unique'); break; } };
})(globalThis.FH);
