// ЭХО ПУСТОТЫ — ядро игры: состояние, секторы, NPC, варп, прыжки, стыковка, ввод, цикл
(function (E) {
'use strict';
const AU = E.AU;
const G = {
  time: 0, proj: [], fx: [], ents: [], objs: [], sel: null, docked: null, mpp: 30, route: [], auto: false,
  rand: Math.random, msgs: [], jobs: [], beltState: {}, started: false
};
E.G = G;
const WARP_SPD = [5, 4.5, 3.5, 3, 2.5], WARP_SPD_IND = [4.5, 3, 2.5, 2.5, 1.5];
const HOME = [0, 10, 20];
const START_SHIP = ['0.0.0', '1.0.0', '2.0.0'];
const MAX_NPC = 26;
const DOCK_R = 2500;

G.msg = function (t, c) { G.msgs.unshift({ t: t, c: c || '#cfe6ff', life: 4 }); if (G.msgs.length > 4) G.msgs.pop(); };

// ---------- Новая игра / загрузка ----------
G.newGame = function (fac) {
  G.W = E.buildWorld(777); G.eco = E.initEco(G.W, 3);
  const home = G.W.stations[HOME[fac]];
  G.P = {
    fac: fac, cr: fac === 2 ? 30000 : 20000, stand: [fac === 0 ? 3 : fac === 1 ? -1 : 0.5, fac === 1 ? 3 : fac === 0 ? -1 : 0.5, fac === 2 ? 3 : 1], home: home.id,
    hang: {}, ship: { key: START_SHIP[fac], ids: E.autoFit(E.ship(START_SHIP[fac])), cargo: {} }, crim: 0, kills: 0, visited: {}
  };
  const c = G.P.ship.cargo;
  if (fac === 0) c.msl = 400; else if (fac === 1) c.crys = 40; else { c.msl = 100; }
  const h = G.hangar(home.id);
  if (fac !== 2) h.ships.push({ key: '2.0.0', ids: E.autoFit(E.ship('2.0.0')), cargo: {} });
  else h.ships.push({ key: '0.0.0', ids: E.autoFit(E.ship('0.0.0')), cargo: { msl: 200 } });
  G.jobs = []; G.beltState = {}; G.time = 0;
  G.buildPlayer();
  for (let i = 0; i < 300; i++) E.tickSigs(G.W, Math.random, 5);
  G.enterSystem(home.sys, { x: home.x, y: home.y });
  G.dock(home);
  E.addNews(G.eco, 'Новый пилот зарегистрирован: ' + E.FACTIONS[fac].n + '.');
  G.started = true; G.save();
};
G.hangar = function (sid) { return G.P.hang[sid] || (G.P.hang[sid] = { items: {}, ships: [] }); };
G.buildPlayer = function () {
  const s = G.P.ship, def = E.ship(s.key);
  const p = E.makeShip(def, s.ids, { side: 'pl', name: 'Вы', paint: E.FACTIONS[def.fac] });
  p.cargo = s.cargo; p.npc = false; G.p = p; G.player = p;
  if (s.hp) { p.sh = s.hp[0] * p.st.sh; p.ar = s.hp[1] * p.st.ar; p.hu = s.hp[2] * p.st.hu; }
  return p;
};

// ---------- Вход в сектор ----------
G.enterSystem = function (sid, at) {
  const W = G.W, sys = W.systems[sid];
  G.sys = sys; G.P.sys = sid; G.P.visited[sid] = 1;
  G.ents = [G.p]; G.proj = []; G.fx = []; G.sel = null;
  G.p.locks = []; G.p.locking = []; G.p.tgt = null; G.p.aggro = []; G.p.mods.forEach(m => { m.on = false; m.tgt = null; });
  G.objs = sys.obj.slice();
  if (sys.fac === -1) G.objs.push({ id: E.newId(), kind: 'beacon', n: 'Зона конфликта: ' + sys.n, x: sys.gates[0].x * 0.45 + 1.2 * AU, y: sys.gates[0].y * 0.45 - 0.8 * AU, rad: 500 });
  for (const b of sys.belts) G.genRoids(b);
  for (const s of W.sigs) if (s.sys === sid && s.str >= 100) G.addSigObj(s);
  G.locs = G.objs.filter(o => ['gate', 'station', 'belt', 'beacon', 'site', 'wormhole', 'hbelt'].indexOf(o.kind) >= 0).map(o => ({ o: o, t: -999 }));
  if (at) { G.p.x = at.x; G.p.y = at.y; } else { G.p.x = 0; G.p.y = 0; }
  G.p.vx = G.p.vy = 0; G.p.order = { t: 'stop' }; G.p.warp = null; G.p.warpPend = null;
  G.bgDirty = true; G.ambT = 8;
  if (sys.wh && !W.sigs.some(s => s.sys === sid && s.kind === 'wh')) { const a = E.spawnWormhole(W, Math.random); const b = W.sigs.find(s => s.id === a.pair); if (b.sys !== sid) { b.sys = sid; } }
  if (G.onSystem) G.onSystem(sys);
};
G.genRoids = function (b) {
  const R = E.rng(b.seed), st = G.beltState[b.id] || (G.beltState[b.id] = { mined: {}, t: G.time });
  if (G.time - st.t > 1800) { st.mined = {}; st.t = G.time; } // пояс восстанавливается
  const mix = b.mix, keys = Object.keys(mix); let tw = 0; keys.forEach(k => tw += mix[k]);
  const n = b.hidden ? 14 : 22;
  for (let i = 0; i < n; i++) {
    let x = R() * tw, ore = keys[0]; for (const k of keys) { x -= mix[k]; if (x <= 0) { ore = k; break; } }
    const a = R() * 6.283, r = 3000 + R() * 22000, amt0 = Math.round((800 + R() * 4000) * (b.rich || 1));
    const amt = st.mined[i] != null ? st.mined[i] : amt0;
    if (amt <= 0) continue;
    G.objs.push({ id: E.newId(), kind: 'roid', n: E.gName(ore), ore: ore, amt: amt, amt0: amt0, x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r, rad: 300 + Math.sqrt(amt) * 12, seed: Math.floor(R() * 1e6), belt: b, bi: i, sig: 2000 });
  }
};
G.addSigObj = function (s) {
  if (G.objs.some(o => o.sigId === s.id)) return;
  if (s.kind === 'wh') { const to = G.W.systems[s.to]; G.objs.push({ id: E.newId(), kind: 'wormhole', n: 'Вормхол ' + s.code + ' → ' + (to.wh ? 'неизвестно' : to.n), x: s.x, y: s.y, rad: 2000, sigId: s.id, sig: s }); }
  else if (s.kind === 'ore') { const b = { id: 'h' + s.id, kind: 'hbelt', n: 'Скрытый пояс ' + s.code, x: s.x, y: s.y, mix: { ore_iri: 3, ore_nox: 4, ore_qua: 1 }, rich: 1.5, seed: s.id * 31 + 7, hidden: true, sigId: s.id }; G.objs.push(b); G.genRoids(b); }
  else { G.objs.push({ id: E.newId(), kind: 'site', n: 'Логово Воронов ' + s.code, x: s.x, y: s.y, rad: 500, sigId: s.id, sig: s }); }
};

// ---------- Враждебность ----------
const FAC_SIDE = { f0: 0, f1: 1, f2: 2 };
G.hostile = function (a, b) {
  if (a === b || a.dead || b.dead) return false;
  if (a.side === 'pl') return G.npcHostilePl(b);
  if (b.side === 'pl') return G.npcHostilePl(a);
  if (a.side === b.side) return false;
  if (a.side === 'pir' || b.side === 'pir' || a.side === 'sent' || b.side === 'sent') return true;
  if ((a.side === 'f0' && b.side === 'f1') || (a.side === 'f1' && b.side === 'f0')) return G.sys.fac !== 2;
  return false;
};
G.npcHostilePl = function (n) {
  if (n.side === 'pir' || n.side === 'sent') return true;
  if (n.aggroPl) return true;
  if (n.role === 'miner' || n.role === 'hauler') return false;
  const f = FAC_SIDE[n.side];
  if (G.P.crim > 0 && n.role === 'patrol' && G.sys.sec >= 0.5) return true;
  if (f === 0 || f === 1) { if (G.P.fac === 1 - f && G.sys.fac !== 2) return true; if (G.P.stand[f] <= -5) return true; }
  return false;
};
G.standColor = function (e) {
  if (e === G.p) return '#ffffff';
  if (G.hostile(G.p, e)) return '#ff4a3a';
  const f = FAC_SIDE[e.side];
  if (f === G.P.fac) return '#4aa8ff';
  if (e.side === 'f2') return '#f2c230';
  return '#d6d6d6';
};

// ---------- Спавн NPC по агентам экономики ----------
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
G.spawnNPC = function (key, side, x, y, o) {
  o = o || {};
  if (G.ents.length > MAX_NPC) return null;
  const def = E.ship(key);
  const paint = side === 'pir' ? E.PIRATE : side === 'sent' ? E.SENTRY : E.FACTIONS[def.fac];
  const e = E.makeShip(def, E.autoFit(def), { side: side, npc: true, x: x, y: y, paint: paint, name: o.name || def.n, role: o.role || 'combat' });
  e.rot = Math.random() * 6.28; e.home = o.home || null; e.dest = o.dest || null;
  if (side === 'sent') { e.st = Object.assign({}, e.st); e.sh *= 1.4; e.st.sh *= 1.4; }
  if (o.bounty) e.bounty = o.bounty;
  if (o.cargo) e.cargo = o.cargo;
  e.aiT = Math.random() * 0.3;
  G.ents.push(e);
  if (o.warpIn) G.fx.push({ k: 'flash', x: x, y: y, t: 0.6, c: '#bfe6ff' });
  return e;
};
const COMBAT = f => E.FACTIONS[f].tree.slice(0, 4).map(l => l.map(s => s.key));
function combatKey(f, maxCls) { const t = E.FACTIONS[f].tree; const c = Math.floor(Math.random() * (maxCls + 1)); return pick(t[Math.min(c, t.length - 1)]).key; }
function pirKey(maxCls) { return combatKey(Math.random() < 0.5 ? 0 : 1, maxCls); }
function around(o, r0, r1) { const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0); return [o.x + Math.cos(a) * r, o.y + Math.sin(a) * r]; }
G.populate = function (L) {
  const o = L.o, sys = G.sys, eco = G.eco; L.t = G.time;
  const sec = sys.sec;
  const bounty = def => Math.round(E.gBase(def.hull) * def.hullQ * 0.25);
  const pir = (n, maxCls) => { for (let i = 0; i < n; i++) { const k = pirKey(maxCls), d = E.ship(k), p = around(o, 6000, 18000); G.spawnNPC(k, 'pir', p[0], p[1], { home: o, bounty: bounty(d), name: 'Ворон: ' + d.n }); } };
  if (o.kind === 'belt' || o.kind === 'hbelt') {
    if (sys.wh) { for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) { const p = around(o, 8000, 20000), k = combatKey(Math.random() < 0.5 ? 0 : 1, 2); G.spawnNPC(k, 'sent', p[0], p[1], { home: o, bounty: bounty(E.ship(k)) * 2, name: 'Безликий страж' }); } return; }
    const nm = Math.min(4, Math.round(eco.miners[sys.id] / 7 * (0.5 + Math.random())));
    for (let i = 0; i < nm; i++) { const p = around(o, 2000, 15000), k = pick(['2.0.0', '2.0.1', '2.1.0', '2.1.1', '2.2.0']); G.spawnNPC(k, 'f2', p[0], p[1], { home: o, role: 'miner', name: 'Шахтёр ' + E.ship(k).n }); }
    const pc = sec >= 0.5 ? 0.35 : sec > 0 ? 0.75 : 0.95;
    if (Math.random() < pc) pir(sec >= 0.5 ? 1 + Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 3), sec >= 0.8 ? 0 : sec >= 0.5 ? 1 : sec > 0 ? 2 : 3);
  } else if (o.kind === 'gate' || o.kind === 'station') {
    if (sys.fac >= 0 && sec >= 0.5) {
      const f = sys.fac === 2 ? (Math.random() < 0.5 ? 0 : 1) : sys.fac;
      const n = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) { const p = around(o, 4000, 9000); G.spawnNPC(combatKey(f, 2), 'f' + f, p[0], p[1], { home: o, role: 'patrol', name: 'Патруль ' + E.FACTIONS[f].short }); }
    }
    if (sec < 0.5 && Math.random() < sys.pir * 0.6) pir(1 + Math.floor(Math.random() * 3), sec > 0 ? 2 : 3);
  } else if (o.kind === 'beacon') {
    for (let f = 0; f < 2; f++) { const n = 2 + Math.round(eco.war[f] * 4); for (let i = 0; i < n; i++) { const a = f ? 0 : Math.PI, p = [o.x + Math.cos(a) * 18000 + (Math.random() - 0.5) * 8000, o.y + (Math.random() - 0.5) * 12000]; G.spawnNPC(combatKey(f, eco.war[f] > 0.7 ? 3 : 2), 'f' + f, p[0], p[1], { home: o, role: 'war', name: 'Флот ' + E.FACTIONS[f].short, bounty: 0 }); } }
  } else if (o.kind === 'site') {
    pir(3 + Math.floor(Math.random() * 3), sec > 0.3 ? 2 : 3);
    if (!o.looted) { o.looted = true; G.objs.push({ id: E.newId(), kind: 'wreck', n: 'Тайник Воронов', x: o.x + 1500, y: o.y, rad: 200, loot: G.lootCache(), life: 3600 }); }
  } else if (o.kind === 'wormhole') {
    if (sys.wh && Math.random() < 0.5) { const p = around(o, 6000, 15000); G.spawnNPC(combatKey(0, 2), 'sent', p[0], p[1], { home: o, name: 'Безликий страж', bounty: 8000 }); }
  }
};
G.lootCache = function () {
  const l = {}; l.core = 1 + Math.floor(Math.random() * 3); l.elec = 4 + Math.floor(Math.random() * 10); l.nx = 10 + Math.floor(Math.random() * 30);
  const mods = ['m:shrd', 'm:dc', 'm:capb', 'm:scan', 'm:web', 'm:mwdS', 'm:bcu', 'm:hs', 'm:sbst'];
  l[pick(mods)] = 1; return l;
};
// Фоновый трафик: грузовозы из потока экономики, проходящие через сектор
G.ambient = function () {
  const sys = G.sys; if (sys.wh) return;
  const near = G.locs.filter(L => (L.o.kind === 'gate' || L.o.kind === 'station') && E.dist(L.o, G.p) < 200000);
  if (!near.length) return;
  const through = G.eco.ships.filter(h => h.route.indexOf(sys.id) >= 0 || h.from === sys.id).length;
  if (Math.random() > Math.min(0.9, 0.25 + through * 0.03)) return;
  const L = pick(near), dests = G.objs.filter(o => (o.kind === 'gate' || o.kind === 'station') && o !== L.o);
  if (!dests.length) return;
  const h = G.eco.ships.length ? pick(G.eco.ships) : null;
  const p = around(L.o, 8000, 20000), k = pick(['2.3.0', '2.3.0', '2.3.1', '2.4.0']);
  const cargo = {}; if (h) cargo[E.GOODS[h.g][0]] = Math.max(1, Math.round(h.q * 0.2));
  G.spawnNPC(k, 'f2', p[0], p[1], { role: 'hauler', dest: L.o, name: 'Грузовоз ' + E.ship(k).n, cargo: cargo, warpIn: true });
};

// ---------- ИИ NPC ----------
G.nearestHostile = function (e, range) {
  let best = null, bd = range;
  for (const o of G.ents) { if (o.dead || o === e || o.warp) continue; const d = E.dist(e, o); if (d < bd && G.hostile(e, o)) { bd = d; best = o; } }
  return best;
};
G.npcLeave = function (e) { if (!e.leaving) { e.leaving = 3 + Math.random() * 2; const a = Math.random() * 6.283; e.order = { t: 'align', x: e.x + Math.cos(a) * 1e9, y: e.y + Math.sin(a) * 1e9 }; e.mods.forEach(m => m.on = false); } };
G.aiStep = function (e) {
  if (e.leaving) return;
  const role = e.role;
  if (role === 'miner') {
    const h = G.nearestHostile(e, 30000) || (e.aggro.length && e.lastHit > G.time - 5 ? e.aggro[0] : null);
    const hostileNear = G.ents.some(o => !o.dead && o !== e && (o.side === 'pir' || o.side === 'sent') && E.dist(o, e) < 40000);
    if (h || hostileNear) { G.npcLeave(e); return; }
    if (E.cargoVol(e.cargo) > e.st.cg * 0.95) { G.npcLeave(e); return; }
    let t = e.tgt;
    if (!t || t.gone || t.amt <= 0) {
      let bd = 1e9; t = null;
      for (const o of G.objs) if (o.kind === 'roid' && !o.gone && o.amt > 0) { const d = E.dist(o, e); if (d < bd) { bd = d; t = o; } }
      if (!t) { G.npcLeave(e); return; }
      if (e.locks.indexOf(t) < 0) { e.locks.slice().forEach(x => E.unlock(e, x)); E.startLock(e, t); }
      e.tgt = t;
    }
    const d = E.dist(e, t);
    if (d > 7000) e.order = { t: 'approach', tg: t }; else if (e.order.t !== 'orbit') e.order = { t: 'orbit', tg: t, r: Math.max(2500, t.rad + 1200), dir: 1 };
    if (e.locks.indexOf(t) >= 0) e.mods.forEach((m, i) => { if (m.d.t === 'miner' && !m.on) E.toggleMod(e, i, G); });
    else if (!e.locking.length) E.startLock(e, t);
    return;
  }
  if (role === 'hauler') {
    if (G.nearestHostile(e, 40000) || G.ents.some(o => !o.dead && o.side === 'pir' && E.dist(o, e) < 40000)) { G.npcLeave(e); return; }
    if (e.dest) { const d = E.dist(e, e.dest); if (d < 4000) { e.gone = true; G.fx.push({ k: 'flash', x: e.x, y: e.y, t: 0.6, c: '#ffe9a0' }); return; } e.order = { t: 'approach', tg: e.dest }; }
    return;
  }
  // боевые роли
  const range = Math.min(e.st.lr, role === 'war' ? 60000 : 40000);
  const hostileFn = x => { if (x.aggroPl && !G.p.dead && !G.p.warp && G.docked == null && E.dist(x, G.p) < range) return G.p; return G.nearestHostile(x, range); };
  if (e.tgt && (e.tgt.dead || e.tgt.gone || e.tgt.warp || !G.hostile(e, e.tgt) || (e.tgt === G.p && G.docked))) { E.unlock(e, e.tgt); e.tgt = null; }
  const fight = E.aiCombat(e, G, hostileFn);
  if (!fight) {
    // в патруле: орбита вокруг точки; бегство при низком корпусе у пиратов
    const h = e.home;
    if (h) { if (E.dist(e, h) > 30000) e.order = { t: 'approach', tg: h }; else if (e.order.t !== 'orbit' || e.order.tg !== h) e.order = { t: 'orbit', tg: h, r: role === 'war' ? 12000 : 7000, dir: e.id % 2 ? 1 : -1 }; }
    e.mods.forEach(m => { if (m.d.t === 'ab' && m.on && m.d.sigm) m.on = false; });
  }
  if (e.side === 'pir' && e.hu < e.st.hu * 0.3 && Math.random() < 0.05) G.npcLeave(e);
};

// ---------- Колбэки боя ----------
G.onShot = function (a, t, dealt) {
  if (a === G.p && t.npc) {
    if (!t.aggroPl && !G.npcHostilePl(t)) {
      // нападение на нейтрала
      if (G.sys.sec >= 0.5) { G.P.crim = 300; G.msg('Вы атаковали нейтрала! Статус преступника на 5 минут.', '#ff6040'); }
      const f = FAC_SIDE[t.side]; if (f != null) G.P.stand[f] -= 0.3;
    }
    t.aggroPl = true;
    if (t.role === 'patrol' || t.role === 'war') G.ents.forEach(o => { if (o.side === t.side && o.role === t.role && E.dist(o, t) < 60000) o.aggroPl = true; });
  }
  if (t === G.p && a && a.npc) a.aggroPl = true;
};
G.onFire = function () {}; // перехватывается звуком
G.onKill = function (t, src) {
  G.fx.push({ k: 'explode', x: t.x, y: t.y, t: 1.2, r: t.def.size * 3 });
  const loot = {};
  if (t !== G.p) {
    for (const id of t.ids) if (Math.random() < 0.25) loot['m:' + id] = (loot['m:' + id] || 0) + 1;
    for (const k in t.cargo) if (Math.random() < 0.6) loot[k] = Math.ceil(t.cargo[k] * 0.6);
    if (t.side === 'pir' || t.side === 'sent') { loot[pick(['plate', 'elec', 'msl', 'crys', 'fe', 'ir'])] = 5 + Math.floor(Math.random() * 30); if (Math.random() < 0.15) loot.core = 1; }
  } else { for (const k in t.cargo) if (Math.random() < 0.5) loot[k] = Math.ceil(t.cargo[k] * 0.5); }
  if (Object.keys(loot).length) G.objs.push({ id: E.newId(), kind: 'wreck', n: 'Обломки: ' + t.name, x: t.x, y: t.y, rad: 150, loot: loot, life: 1500 });
  if (src === G.p && t !== G.p) {
    G.P.kills++;
    if (t.bounty) { G.P.cr += t.bounty; G.msg('Награда за ' + t.name + ': ' + E.fmt(t.bounty) + ' кр', '#7dffa0'); }
    const f = FAC_SIDE[t.side];
    if (t.side === 'pir') { G.P.stand[2] += 0.02; if (G.sys.fac >= 0) G.P.stand[G.sys.fac] += 0.03; }
    else if (f === 0 || f === 1) { G.P.stand[f] -= 0.15; G.P.stand[1 - f] += 0.08; if (t.role === 'war') { G.eco.war[f] = Math.max(0.05, G.eco.war[f] - 0.01); G.P.cr += 3000; G.msg('Вклад в войну: +3000 кр', '#7dffa0'); } }
    else if (f === 2) G.P.stand[2] -= 0.5;
  }
  if (t === G.p) G.playerDied();
};
G.onMine = function (e, t, amt) {
  if (t.gone || t.amt <= 0) return;
  let q = Math.min(amt, t.amt);
  const free = e.st.cg - E.cargoVol(e.cargo);
  q = Math.min(q, Math.floor(free / E.gVol(t.ore)));
  if (q <= 0) { if (e === G.p) G.msg('Трюм полон'); e.mods.forEach(m => { if (m.d.t === 'miner') m.on = false; }); return; }
  e.cargo[t.ore] = (e.cargo[t.ore] || 0) + q; t.amt -= q;
  if (t.belt) G.beltState[t.belt.id].mined[t.bi] = t.amt;
  if (e === G.p) G.msg('+' + Math.round(q) + ' ' + E.gName(t.ore), '#e8d080');
  if (t.amt <= 0) { t.gone = true; G.fx.push({ k: 'flash', x: t.x, y: t.y, t: 0.5, c: '#aaaaaa' }); }
};
G.onLock = function (e, t) { if (e === G.p) { G.msg('Цель захвачена: ' + (t.name || t.n)); if (G.fireQ && E.UI) { e.tgt = t; E.UI.fireAll(true); } } };

// Сканер руды: раскрывает запас и примерную стоимость астероидов в радиусе
G.oreBid = function (ore) {
  const gi = E.GI[ore]; let b = 0;
  for (const st of G.W.stations) if (st.sys === G.sys.id) b = Math.max(b, E.bid(st, gi));
  if (!b) b = E.gBase(ore);
  return b;
};
G.onSurvey = function (e, rng) {
  if (e !== G.p) return;
  let n = 0, best = 0, tot = 0;
  for (const o of G.objs) if (o.kind === 'roid' && !o.gone && E.dist(o, e) <= rng) { o.sv = 1; n++; const v = o.amt * G.oreBid(o.ore); tot += v; best = Math.max(best, v); }
  G.msg(n ? 'Сканер руды: ' + n + ' астероидов, всего ~' + E.fmt(Math.round(tot)) + ' кр, лучший ~' + E.fmt(Math.round(best)) + ' кр' : 'Сканер руды: астероидов в радиусе ' + E.fmtDist(rng) + ' нет', '#e8d080');
  if (G.onSurveyed) G.onSurveyed();
};
G.playerDied = function () {
  const P = G.P, def = G.p.def;
  G.msg('Корабль уничтожен! Капсула возвращена на базу.', '#ff6040');
  E.addNews(G.eco, 'Пилот потерял корабль «' + def.n + '» в секторе ' + G.sys.n + '.');
  G.deadT = 2.5;
};
G.respawn = function () {
  const P = G.P, home = G.W.stations[P.home];
  P.ship = { key: START_SHIP[P.fac], ids: E.autoFit(E.ship(START_SHIP[P.fac])), cargo: P.fac === 1 ? { crys: 20 } : { msl: 200 } };
  P.crim = 0;
  G.buildPlayer(); G.enterSystem(home.sys, { x: home.x, y: home.y }); G.dock(home); G.deadT = 0; G.save();
};

// ---------- Действия игрока ----------
G.warpTo = function (o, land) {
  const p = G.p;
  if (G.docked || p.warp) return;
  if (p.scram > 0) { G.msg('Варп-двигатель заглушён!', '#ff6040'); return; }
  const d = E.dist(p, o);
  if (d < 150000) { G.msg('Слишком близко для варпа — подлетаю'); p.order = { t: 'approach', tg: o }; return; }
  const ang = Math.atan2(o.y - p.y, o.x - p.x), l = land != null ? land : (o.kind === 'station' || o.kind === 'gate' ? 2500 + (o.rad || 0) : o.kind === 'roid' ? 3000 : 1500);
  p.warpPend = { x: o.x - Math.cos(ang) * l, y: o.y - Math.sin(ang) * l, o: o };
  p.order = { t: 'align', x: o.x, y: o.y };
  p.mods.forEach(m => { if (m.d.t !== 'ab') m.on = false; });
  G.msg('Разгон для варпа: ' + (o.n || o.name));
};
G.startWarp = function () {
  const p = G.p, w = p.warpPend; p.warpPend = null;
  const d = Math.hypot(w.x - p.x, w.y - p.y), ws = (p.def.ind ? WARP_SPD_IND : WARP_SPD)[p.def.cls];
  p.warp = { sx: p.x, sy: p.y, tx: w.x, ty: w.y, t: 0, T: Math.max(3, 1.8 + (d / AU) / ws * 1.6), o: w.o };
  p.mods.forEach(m => m.on = false);
  E.unlock(p, null); p.locks.slice().forEach(t => E.unlock(p, t)); p.locking = [];
};
G.stepWarp = function (dt) {
  const p = G.p, w = p.warp; w.t += dt;
  const f = Math.min(1, w.t / w.T), s = f * f * f * (f * (f * 6 - 15) + 10);
  p.x = w.sx + (w.tx - w.sx) * s; p.y = w.sy + (w.ty - w.sy) * s;
  p.rot = Math.atan2(w.ty - w.sy, w.tx - w.sx);
  if (f >= 1) {
    p.warp = null; const v = E.curSpeed(p) * 0.3; p.vx = Math.cos(p.rot) * v; p.vy = Math.sin(p.rot) * v; p.order = { t: 'stop' };
    // NPC далеко от точки выхода больше не нужны
    G.ents = G.ents.filter(e => e === p || E.dist(e, p) < 400000);
    if (G.onArrive) G.onArrive(w.o);
  }
};
G.jump = function (gate) {
  const p = G.p; if (E.dist(p, gate) > DOCK_R + gate.rad) { G.msg('Слишком далеко до врат (нужно < 5 км)'); p.order = { t: 'approach', tg: gate }; return false; }
  if (p.scram > 0 && false) return false;
  const from = G.sys.id, to = gate.to;
  for (let i = 0; i < 3; i++) E.ecoTick(G.eco, false); // ~3 тика экономики за прыжок
  G.fade = 1;
  const back = G.W.systems[to].gates.find(g => g.to === from);
  const a = Math.random() * 6.283;
  G.enterSystem(to, { x: back.x + Math.cos(a) * 8000, y: back.y + Math.sin(a) * 8000 });
  G.msg('Прыжок: ' + G.sys.n + ' (' + G.sys.sec.toFixed(1) + ')', E.secColor(G.sys.sec));
  if (G.route.length && G.route[0] === to) G.route.shift();
  return true;
};
G.jumpWH = function (wo) {
  const p = G.p; if (E.dist(p, wo) > DOCK_R + wo.rad) { G.msg('Подлетите ближе к вормхолу'); p.order = { t: 'approach', tg: wo }; return; }
  const s = wo.sig, pair = G.W.sigs.find(x => x.id === s.pair);
  if (!pair) { G.msg('Вормхол схлопнулся'); return; }
  pair.str = 100; G.fade = 1;
  for (let i = 0; i < 3; i++) E.ecoTick(G.eco, false);
  G.enterSystem(s.to, { x: pair.x + 5000, y: pair.y });
  G.route = []; G.auto = false;
  G.msg('Вы прошли через вормхол: ' + G.sys.n, '#c890ff');
};
G.dock = function (st) {
  const p = G.p;
  if (!G.docked && E.dist(p, st) > DOCK_R + st.rad) { G.msg('Слишком далеко для стыковки'); p.order = { t: 'approach', tg: st }; return; }
  if (st.fac >= 0 && G.P.stand[st.fac] <= -5) { G.msg('Стыковка запрещена: низкая репутация', '#ff6040'); return; }
  if (G.P.crim > 0 && st.fac >= 0) { G.msg('Преступникам стыковка запрещена', '#ff6040'); return; }
  G.docked = st; p.vx = p.vy = 0; p.order = { t: 'stop' }; p.mods.forEach(m => m.on = false);
  p.locks.slice().forEach(t => E.unlock(p, t)); p.locking = [];
  G.ents.forEach(e => { if (e.npc) { e.aggroPl = false; if (e.tgt === p) { E.unlock(e, p); } } });
  G.syncShip(); G.save();
  if (G.onDock) G.onDock(st);
};
G.undock = function () {
  const st = G.docked; if (!st) return;
  G.docked = null; const p = G.p, a = Math.random() * 6.283;
  p.x = st.x + Math.cos(a) * (st.rad + 1500); p.y = st.y + Math.sin(a) * (st.rad + 1500);
  p.vx = Math.cos(a) * 80; p.vy = Math.sin(a) * 80; p.rot = a; p.order = { t: 'stop' };
  if (G.onUndock) G.onUndock();
};
G.syncShip = function () { const p = G.p; G.P.ship.ids = p.ids.slice(); G.P.ship.cargo = p.cargo; G.P.ship.hp = [p.sh / p.st.sh, p.ar / p.st.ar, p.hu / p.st.hu]; };
G.loot = function (w) {
  const p = G.p; if (E.dist(p, w) > DOCK_R) { p.order = { t: 'approach', tg: w }; G.msg('Подлетаю к обломкам'); return; }
  let got = 0;
  for (const k in w.loot) {
    const vol = k.indexOf('m:') === 0 ? 2 : E.gVol(k); const free = p.st.cg - E.cargoVol(p.cargo);
    const q = Math.min(w.loot[k], Math.floor(free / vol)); if (q <= 0) continue;
    p.cargo[k] = (p.cargo[k] || 0) + q; w.loot[k] -= q; got += q; if (w.loot[k] <= 0) delete w.loot[k];
  }
  G.msg(got ? 'Забрано предметов: ' + got : 'Трюм полон');
  if (!Object.keys(w.loot).length) w.gone = true;
};
G.scanTick = function () {
  const sigs = G.W.sigs.filter(s => s.sys === G.sys.id && s.str < 100);
  const st = G.p.st.scan;
  sigs.forEach(s => { s.str = Math.min(100, s.str + (18 + Math.random() * 16) * st / s.diff); if (s.str >= 100) { G.addSigObj(s); G.locs.push({ o: G.objs[G.objs.length - 1], t: -999 }); G.msg('Сигнатура ' + s.code + ' найдена: ' + E.SIG_NAMES[s.kind], '#c890ff'); } });
  return sigs.length;
};

// ---------- Сохранение (только мост APK; в веб-версии без сохранений) ----------
G.canSave = () => typeof window !== 'undefined' && window.NativeStore && typeof window.NativeStore.save === 'function';
G.save = function () {
  if (!G.canSave() || !G.P) return;
  try {
    if (!G.docked && G.p) G.syncShip();
    const eco = G.eco;
    const data = {
      v: 1, P: G.P, time: G.time, jobs: G.jobs.map(j => Object.assign({}, j)), beltState: G.beltState, docked: G.docked ? G.docked.id : null, px: G.p.x, py: G.p.y,
      eco: { tick: eco.tick, war: eco.war, miners: eco.miners, rich: eco.rich, news: eco.news, st: G.W.stations.map(s => ({ s: Array.from(s.stock, x => Math.round(x * 10) / 10), pop: s.pop, pm: s.popMax, h: s.hist.map(h => h.map(x => Math.round(x * 10) / 10)), hl: s.histL || [] })) },
      sigs: G.W.sigs
    };
    window.NativeStore.save(JSON.stringify(data));
  } catch (e) { console.log('save fail', e); }
};
G.hasSave = function () { try { return G.canSave() && !!window.NativeStore.load(); } catch (e) { return false; } };
G.load = function () {
  const raw = window.NativeStore.load(); if (!raw) return false;
  const d = JSON.parse(raw);
  G.W = E.buildWorld(777); G.eco = E.initEco(G.W, 3);
  G.P = d.P; G.time = d.time; G.jobs = d.jobs || []; G.beltState = d.beltState || {};
  const eco = G.eco; eco.tick = d.eco.tick; eco.war = d.eco.war; eco.miners = d.eco.miners; eco.rich = d.eco.rich; eco.news = d.eco.news;
  G.W.stations.forEach((s, i) => { const o = d.eco.st[i]; if (!o) return; s.stock.set(o.s); s.pop = o.pop; s.popMax = o.pm; s.hist = o.h; s.histL = o.hl || []; E.calcTargets(s); for (let g = 0; g < E.NG; g++) s.ma[g] = E.price(s, g); });
  G.W.sigs = d.sigs || [];
  G.buildPlayer();
  G.enterSystem(G.P.sys, { x: d.px, y: d.py });
  if (d.docked != null) { const st = G.W.stations[d.docked]; G.p.x = st.x; G.p.y = st.y; G.docked = null; G.dock(st); }
  G.started = true; return true;
};

// ---------- Главный шаг симуляции ----------
let ecoAcc = 0, aiAcc = 0, sigAcc = 0, saveAcc = 0;
G.step = function (dt) {
  if (!G.started) return;
  const p = G.p;
  G.time += dt;
  ecoAcc += dt; if (ecoAcc >= E.ECO_TICK) { ecoAcc -= E.ECO_TICK; E.ecoTick(G.eco, false); }
  sigAcc += dt; if (sigAcc >= 2) { E.tickSigs(G.W, Math.random, sigAcc); sigAcc = 0; G.objs = G.objs.filter(o => !o.sigId || G.W.sigs.some(s => s.id === o.sigId)); }
  saveAcc += dt; if (saveAcc > 45) { saveAcc = 0; G.save(); }
  if (G.P.crim > 0) G.P.crim -= dt;
  // производственные задания
  for (let i = G.jobs.length - 1; i >= 0; i--) { const j = G.jobs[i]; if (G.time >= j.end) { const h = G.hangar(j.st), r = E.RECIPES[j.ri]; for (const k in r[4]) h.items[k] = (h.items[k] || 0) + r[4][k] * j.n; G.jobs.splice(i, 1); G.msg('Готово: ' + r[1] + ' ×' + j.n + ' (' + G.W.stations[j.st].short + ')', '#7dffa0'); } }
  for (const m of G.msgs) m.life -= dt; G.msgs = G.msgs.filter(m => m.life > 0);
  if (G.fade > 0) G.fade = Math.max(0, G.fade - dt * 1.5);
  if (G.deadT > 0) { G.deadT -= dt; if (G.deadT <= 0) G.respawn(); return; }
  if (G.docked) { return; }
  // варп игрока
  if (p.warp) G.stepWarp(dt);
  else if (p.warpPend) {
    if (p.scram > 0) { p.warpPend = null; G.msg('Варп сорван глушителем!', '#ff6040'); }
    else { const w = p.warpPend, a = Math.atan2(w.y - p.y, w.x - p.x), va = Math.atan2(p.vy, p.vx), v = Math.hypot(p.vx, p.vy); let da = Math.abs(a - va); if (da > Math.PI) da = 2 * Math.PI - da; if (v >= E.curSpeed(p) * 0.75 && da < 0.18) G.startWarp(); }
  }
  // ИИ (5 Гц)
  aiAcc += dt;
  if (aiAcc > 0.2) { aiAcc = 0; for (const e of G.ents) if (e.npc && !e.dead) G.aiStep(e); G.checkPopulate(); G.autopilot(); }
  G.ambT -= dt; if (G.ambT <= 0) { G.ambT = 20 + Math.random() * 25; G.ambient(); }
  for (const e of G.ents) {
    if (e.dead) continue;
    if (e === p && p.warp) { E.stepShip(e, dt, G); continue; }
    E.stepShip(e, dt, G);
    if (e.leaving) { e.leaving -= dt; if (e.leaving <= 0) { e.gone = true; G.fx.push({ k: 'flash', x: e.x, y: e.y, t: 0.6, c: '#bfe6ff' }); } }
  }
  E.stepProj(G, dt);
  for (const f of G.fx) f.t -= dt; G.fx = G.fx.filter(f => f.t > 0);
  if (G.ents.some(e => e.dead || e.gone)) {
    for (const e of G.ents) if (e.dead || e.gone) { for (const o of G.ents) if (o.locks.indexOf(e) >= 0 || o.locking.some(l => l.t === e)) E.unlock(o, e); if (G.sel === e) G.sel = null; }
    G.ents = G.ents.filter(e => !(e.dead || e.gone) || e === p);
  }
  for (const o of G.objs) if (o.kind === 'wreck') { o.life -= dt; if (o.life <= 0) o.gone = true; }
  if (G.objs.some(o => o.gone)) { for (const o of G.objs) if (o.gone) { for (const e of G.ents) if (e.locks.indexOf(o) >= 0 || e.locking.some(l => l.t === o)) E.unlock(e, o); if (G.sel === o) G.sel = null; } G.objs = G.objs.filter(o => !o.gone); }
};
G.checkPopulate = function () {
  const p = G.p; if (p.warp) return;
  for (const L of G.locs) { if (G.time - L.t < 420) continue; if (E.dist(L.o, p) < 120000) G.populate(L); }
};
G.autopilot = function () {
  const p = G.p;
  if (!G.auto || G.docked || p.warp || p.warpPend || !G.route.length) { if (G.auto && !G.route.length) { G.auto = false; G.msg('Автопилот: пункт назначения достигнут'); } return; }
  const next = G.route[0], gate = G.sys.gates.find(g => g.to === next);
  if (!gate) { G.route = []; return; }
  const d = E.dist(p, gate);
  if (d > 150000) G.warpTo(gate);
  else if (d <= DOCK_R + gate.rad) G.jump(gate);
  else if (p.order.t !== 'approach') p.order = { t: 'approach', tg: gate };
};
G.setRoute = function (to) {
  const r = E.route(G.W, G.sys.id, to);
  if (!r) { G.msg('Маршрут не найден'); return false; }
  G.route = r; G.routeDest = to; return true;
};
G.DOCK_R = DOCK_R;

})(EO);
