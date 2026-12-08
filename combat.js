// ЭХО ПУСТОТЫ — боевой движок: фиттинг, захват, оружие, урон, движение, ИИ, simulateFight
(function (E) {
'use strict';
const SC = { S: 1, M: 4, L: 12, '': 1 };
const MASS = [1, 1.6, 4, 8, 14], MASS_IND = [1, 6, 8, 6, 30];
let UID = 1;
E.newId = () => UID++;

// ---------- Фиттинг: считает итоговые характеристики корабля ----------
// Штраф стакинга одинаковых модулей (как в оригинале: 100%, 87%, 57%, 28%...)
const stackPen = n => Math.exp(-Math.pow(n / 2.67, 2));
function applyStacked(list) { list.sort((a, b) => Math.abs(b) - Math.abs(a)); let m = 1; list.forEach((v, i) => { m *= 1 + v * stackPen(i); }); return m; }

E.fit = function (def, ids) {
  const b = def.b || {};
  const st = {
    def: def, sh: def.sh, ar: def.ar, hu: def.hu, cap: def.cap, ct: def.ct, stt: def.st, v: def.v, al: def.al, sig: def.sig,
    lr: def.lr, sr: def.sr, cg: def.cg, cpu: def.cpu, pg: def.pg, cpuU: 0, pgU: 0,
    res: { sh: E.BASE_RES.sh.slice(), ar: E.BASE_RES.ar.slice(), hu: E.BASE_RES.hu.slice() },
    lasDmg: 1 + (b.lasDmg || 0), mslDmg: 1 + (b.mslDmg || 0), lasRof: 1, mslRof: 1,
    lasRng: 1 + (b.lasRng || 0), mslRng: 1 + (b.mslRng || 0), mine: 1 + (b.mine || 0),
    shBoost: 1 + (b.shBoost || 0), arRep: 1 + (b.arRep || 0), scan: 1 + (b.scan || 0),
    massF: (def.ind ? MASS_IND : MASS)[def.cls], maxLocks: [3, 4, 5, 6, 7][def.cls], mods: [], err: []
  };
  const used = { h: 0, m: 0, l: 0, r: 0 }, slotN = { h: def.sl[0], m: def.sl[1], l: def.sl[2], r: def.sl[3] };
  const stk = { spd: [], shp: [], arp: [], cap: [], dmgL: [], dmgM: [], rofL: [], rofM: [], mine: [], cargo: [], shr: [], arres: [], lr: [], sr: [], sig: [], hu: [] };
  let shAdd = 0, arAdd = 0, capAdd = 0, sigAdd = 0, scanAdd = 0, dcRes = null;
  (ids || []).forEach(function (id) {
    if (!id) return; const m = E.mod(id); if (!m) return;
    used[m.s]++; st.cpuU += m.cpu; st.pgU += m.pg;
    switch (m.t) {
      case 'she': shAdd += m.hp; sigAdd += m.sig; break;
      case 'arp': arAdd += m.hp; stk.spd.push(m.spd); break;
      case 'sh%': stk.shp.push(m.f); stk.sig.push(m.sig); break;
      case 'ar%': stk.arp.push(m.f); stk.spd.push(m.spd); break;
      case 'spd': stk.spd.push(m.spd); if (m.hu) stk.hu.push(m.hu); break;
      case 'capR': stk.cap.push(m.f); break;
      case 'capb': capAdd += m.cap; break;
      case 'dmgL': stk.dmgL.push(m.f); if (m.rof) stk.rofL.push(m.rof); break;
      case 'dmgM': stk.dmgM.push(m.f); if (m.rof) stk.rofM.push(m.rof); break;
      case 'mineU': stk.mine.push(m.f); break;
      case 'cargoX': stk.cargo.push(m.f); if (m.hu) stk.hu.push(m.hu); break;
      case 'shr': stk.shr.push(m.r); break;
      case 'arres': stk.arres.push(m.r); break;
      case 'sbst': stk.lr.push(m.lr); stk.sr.push(m.sr); break;
      case 'scan': scanAdd += m.str; break;
      case 'dc': dcRes = m.r; break;
    }
    st.mods.push(m);
  });
  for (const k in used) if (used[k] > slotN[k]) st.err.push('Слоты ' + k);
  if (st.cpuU > st.cpu + 0.01) st.err.push('ЦП');
  if (st.pgU > st.pg + 0.01) st.err.push('Энергосеть');
  st.sh = (st.sh + shAdd) * applyStacked(stk.shp);
  st.ar = (st.ar + arAdd) * applyStacked(stk.arp);
  st.hu = st.hu * applyStacked(stk.hu);
  st.v = st.v * (1 + (b.speed || 0)) * applyStacked(stk.spd);
  st.cap = st.cap + capAdd; st.ct = st.ct / applyStacked(stk.cap);
  st.lasDmg *= applyStacked(stk.dmgL); st.mslDmg *= applyStacked(stk.dmgM);
  st.lasRof /= applyStacked(stk.rofL); st.mslRof /= applyStacked(stk.rofM);
  st.mine *= applyStacked(stk.mine);
  st.cg = st.cg * (1 + (b.cargo || 0)) * applyStacked(stk.cargo);
  st.lr *= applyStacked(stk.lr); st.sr *= applyStacked(stk.sr);
  st.sig = (st.sig + sigAdd) * applyStacked(stk.sig);
  st.scan = st.scan + scanAdd;
  const resUp = (arr, v) => { for (let i = 0; i < 4; i++) arr[i] = 1 - (1 - arr[i]) * (1 - v); };
  // Фракционные черты: Конклав — сопротивления щита, Доминион — лазерные контуры (быстрее цикл)
  if (def.fac === 0 && !def.ind) resUp(st.res.sh, 0.12);
  if (b.shRes) resUp(st.res.sh, b.shRes);
  if (b.arRes) resUp(st.res.ar, b.arRes);
  if (stk.shr.length) resUp(st.res.sh, applyStacked(stk.shr) - 1);
  if (stk.arres.length) resUp(st.res.ar, applyStacked(stk.arres) - 1);
  if (dcRes) { resUp(st.res.sh, dcRes[0]); resUp(st.res.ar, dcRes[1]); resUp(st.res.hu, dcRes[2]); }
  st.ok = st.err.length === 0;
  return st;
};

// Сводные показатели для экрана фиттинга и балансировки
E.fitSummary = function (st) {
  let dps = 0, rng = 0, mine = 0, capUse = 0, rep = 0;
  st.mods.forEach(function (m) {
    if (m.t === 'laser') { const c = m.cyc * st.lasRof; dps += m.dmg * st.lasDmg / c; rng = Math.max(rng, (m.opt + m.fal * 0.5) * st.lasRng); capUse += m.cap / c; }
    else if (m.t === 'missile') { const c = m.cyc * st.mslRof; dps += m.dmg * st.mslDmg / c; rng = Math.max(rng, m.mv * m.ft * st.mslRng); }
    else if (m.t === 'miner') { mine += m.yld * st.mine / m.cyc; capUse += m.cap / m.cyc; }
    else if (m.t === 'shb') { rep += m.amt * st.shBoost / m.cyc / (1 - avg(st.res.sh)); capUse += m.cap / m.cyc; }
    else if (m.t === 'arr') { rep += m.amt * st.arRep / m.cyc / (1 - avg(st.res.ar)); capUse += m.cap / m.cyc; }
    else if (m.act && m.cap) capUse += m.cap / m.cyc;
  });
  const ehp = st.sh / (1 - avg(st.res.sh)) + st.ar / (1 - avg(st.res.ar)) + st.hu / (1 - avg(st.res.hu));
  const capRegen = 2.5 * st.cap / st.ct; // пиковая регенерация
  return { dps: dps, rng: rng, mine: mine, ehp: ehp, rep: rep, capUse: capUse, capRegen: capRegen, capStable: capUse <= capRegen, lockT: E.lockTime(st.sr, 40) };
};
function avg(a) { return (a[0] + a[1] + a[2] + a[3]) / 4; }

E.lockTime = function (sr, sig) { const a = Math.asinh(sig); return E.clamp(40000 / (sr * a * a), 1, 25); };

// ---------- Автофиттинг для NPC и стартовых кораблей ----------
E.autoFit = function (def, opt) {
  opt = opt || {};
  const f = E.FACTIONS[def.fac], z = def.wsz, style = opt.style || f.style;
  const H = [], Mm = [], L = [], R = [];
  const nh = def.sl[0], nm = def.sl[1], nl = def.sl[2], nr = def.sl[3];
  let weap = opt.weap || def.pf;
  if (def.ind && def.pf) { for (let i = 0; i < nh; i++) H.push(def.pf); }
  else if (weap) { for (let i = 0; i < nh; i++) H.push(weap + (weap.indexOf('mine') === 0 ? '' : z)); }
  let mids, lows, rigs;
  const prop = (opt.mwd ? 'mwd' : 'ab') + z;
  if (def.ind) {
    mids = def.pf ? ['surv', 'she' + z, 'shb' + z, 'ab' + z, 'shrd', 'she' + z] : ['she' + z, 'shb' + z, 'shrd', 'ab' + z, 'scan', 'she' + z];
    lows = def.pf ? ['mupg', 'mupg', 'dc', 'cexp'] : ['cexp', 'cexp', 'dc', 'cexp'];
    rigs = def.pf ? ['rg_mn', 'rg_mn', 'rg_sh'] : ['rg_cg', 'rg_cg', 'rg_sh'];
  } else if (style === 'shield') {
    mids = [prop, 'she' + z, 'shb' + z, 'scram', 'shrd', 'she' + z, 'web'];
    lows = ['bcu', 'dc', 'bcu', 'nano', 'bcu', 'cpr', 'bcu'];
    rigs = ['rg_sh', 'rg_sh', 'rg_dm'];
  } else {
    mids = [prop, 'scram', 'web', 'capb', 'sbst'];
    lows = ['arp' + z, 'arr' + z, 'hs', 'eanm', 'dc', 'hs', 'arp' + z];
    rigs = ['rg_ar', 'rg_dl', 'rg_ar'];
  }
  if (style === 'armor' && def.ind === false && opt.weap && opt.weap.indexOf('msl') === 0) lows = lows.map(x => x === 'hs' ? 'bcu' : x);
  if (style === 'shield' && opt.weap && opt.weap.indexOf('las') === 0) lows = lows.map(x => x === 'bcu' ? 'hs' : x);
  for (let i = 0; i < nm; i++) Mm.push(mids[i % mids.length]);
  for (let i = 0; i < nl; i++) L.push(lows[i % lows.length]);
  for (let i = 0; i < nr; i++) R.push(rigs[i % rigs.length]);
  let ids = H.concat(Mm, L, R);
  // Подгонка под ЦП/энергосеть: уменьшаем или убираем модули с конца
  let guard = 40;
  while (guard-- > 0) {
    const st = E.fit(def, ids);
    if (st.ok) break;
    // ищем модуль, который можно убрать (не оружие/бур), с конца
    let idx = -1;
    for (let i = ids.length - 1; i >= 0; i--) { const m = ids[i] && E.mod(ids[i]); if (m && m.s !== 'h' && m.s !== 'r') { idx = i; break; } }
    if (idx < 0) { for (let i = ids.length - 1; i >= 0; i--) if (ids[i] && E.mod(ids[i]).s === 'h') { idx = i; break; } }
    if (idx < 0) break;
    ids[idx] = null;
  }
  return ids.filter(Boolean);
};

// ---------- Сущность корабля ----------
E.makeShip = function (def, ids, o) {
  o = o || {};
  const st = E.fit(def, ids);
  const e = {
    id: E.newId(), kind: 'ship', def: def, ids: ids.slice(), st: st, side: o.side != null ? o.side : def.fac, paint: o.paint || E.FACTIONS[def.fac],
    name: o.name || def.n, x: o.x || 0, y: o.y || 0, vx: 0, vy: 0, rot: o.rot || 0,
    sh: st.sh, ar: st.ar, hu: st.hu, cap: st.cap, spdF: 1,
    mods: st.mods.map(m => ({ d: m, on: false, t: 0, shots: 0 })),
    tgt: null, locks: [], locking: [], order: { t: 'stop' }, cargo: {}, npc: !!o.npc, ai: o.ai || null,
    scram: 0, web: 0, webF: 0, dead: false, bounty: o.bounty || 0, agent: o.agent || null, role: o.role || '', aggro: [], lastHit: 0, warp: null
  };
  return e;
};
E.refit = function (e, ids) { // при смене фиттинга в доке
  const keep = { sh: e.sh / e.st.sh, ar: e.ar / e.st.ar, hu: e.hu / e.st.hu };
  e.ids = ids.slice(); e.st = E.fit(e.def, ids);
  e.sh = e.st.sh * keep.sh; e.ar = e.st.ar * keep.ar; e.hu = e.st.hu * keep.hu; e.cap = e.st.cap;
  e.mods = e.st.mods.map(m => ({ d: m, on: false, t: 0, shots: 0 }));
};
E.cargoVol = function (c) { let v = 0; for (const k in c) v += c[k] * (E.GI[k] != null ? E.gVol(k) : 0.5); return v; };

E.curSpeed = function (e) {
  let v = e.st.v;
  for (const m of e.mods) if (m.on && m.d.t === 'ab' && !(e.scram > 0 && m.d.sigm)) v *= 1 + m.d.spd * E.clamp(SC[m.d.sz] / e.st.massF, 0.15, 1.2);
  if (e.web > 0) v *= (1 - e.webF);
  return v;
};
E.curSig = function (e) {
  let s = e.st.sig;
  for (const m of e.mods) if (m.on && m.d.sigm && !(e.scram > 0)) s *= 1 + m.d.sigm;
  return s;
};

// ---------- Урон ----------
const LAYERS = ['sh', 'ar', 'hu'];
E.applyDamage = function (t, raw, dt, src, W) {
  if (t.dead) return 0;
  let rem = raw, dealt = 0;
  for (let li = 0; li < 3 && rem > 0.0001; li++) {
    const L = LAYERS[li], hp = t[L]; if (hp <= 0) continue;
    const r = t.st.res[L];
    const eff = rem * (dt[0] * (1 - r[0]) + dt[1] * (1 - r[1]) + dt[2] * (1 - r[2]) + dt[3] * (1 - r[3]));
    if (eff <= hp) { t[L] = hp - eff; dealt += eff; rem = 0; }
    else { t[L] = 0; dealt += hp; rem = rem * (eff - hp) / eff; }
  }
  t.lastHit = W.time;
  if (src && t.aggro.indexOf(src) < 0) { t.aggro.push(src); if (t.aggro.length > 6) t.aggro.shift(); }
  if (t.hu <= 0 && !t.dead) { t.dead = true; if (W.onKill) W.onKill(t, src); }
  return dealt;
};

E.dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function turretChance(m, st, e, t, d) {
  const rx = t.x - e.x, ry = t.y - e.y;
  const rvx = t.vx - e.vx, rvy = t.vy - e.vy;
  const trans = Math.abs((rvx * ry - rvy * rx) / (d || 1));
  const ang = trans / Math.max(d, 1);
  const opt = m.opt * st.lasRng, fal = m.fal * st.lasRng;
  const a = (ang / m.trk) * (m.res / E.curSig(t));
  const b = Math.max(0, d - opt) / fal;
  return Math.pow(0.5, a * a + b * b);
}
E.turretChance = turretChance;
E.missileFactor = function (m, t) {
  const S = E.curSig(t), v = Math.hypot(t.vx, t.vy);
  return Math.min(1, S / m.er, v > 1 ? Math.pow((S / m.er) * (m.ev / v), 0.68) : 1);
};

// ---------- Захват целей ----------
E.startLock = function (e, t) {
  if (!t || t.dead || e.locks.indexOf(t) >= 0) return false;
  if (e.locking.some(l => l.t === t)) return false;
  if (e.locks.length + e.locking.length >= e.st.maxLocks) return false;
  const sig = t.kind === 'ship' ? E.curSig(t) : (t.sig || 500);
  e.locking.push({ t: t, left: E.lockTime(e.st.sr, sig), total: E.lockTime(e.st.sr, sig) });
  return true;
};
E.unlock = function (e, t) {
  e.locks = e.locks.filter(x => x !== t); e.locking = e.locking.filter(l => l.t !== t);
  if (e.tgt === t) e.tgt = e.locks[0] || null;
  for (const m of e.mods) if (m.on && m.tgt === t) { m.on = false; m.tgt = null; }
};

// ---------- Модули ----------
function needsTarget(t) { return t === 'laser' || t === 'missile' || t === 'miner' || t === 'scram' || t === 'web'; }
E.needsTarget = needsTarget;
E.toggleMod = function (e, i, W) {
  const m = e.mods[i]; if (!m || !m.d.act) return false;
  if (m.on) { m.on = false; return true; }
  if (needsTarget(m.d.t)) {
    const t = e.tgt; if (!t || e.locks.indexOf(t) < 0) { if (W && W.msg && e === W.player) W.msg('Нужна захваченная цель'); return false; }
    if (m.d.t === 'miner' && t.kind !== 'roid') { if (W && W.msg && e === W.player) W.msg('Бур работает только по астероидам'); return false; }
    if (m.d.t !== 'miner' && t.kind !== 'ship') return false;
    m.tgt = t;
  }
  m.on = true; return true;
};

function cycleMod(e, m, W) {
  const d = m.d, st = e.st;
  if (d.cap > e.cap) { m.on = false; if (e === W.player) W.msg('Недостаточно энергии: ' + d.n); return; }
  const t = m.tgt;
  if (needsTarget(d.t)) {
    if (!t || t.dead || e.locks.indexOf(t) < 0) { m.on = false; m.tgt = null; return; }
  }
  let cyc = d.cyc;
  if (d.t === 'laser') {
    const dist = E.dist(e, t);
    if (dist > (d.opt + d.fal * 3) * st.lasRng || dist > st.lr) { m.t = 0.5; return; }
    if (!e.npc && d.ammo) { if (m.shots % d.per === 0) { if (!(e.cargo[d.ammo] > 0)) { m.on = false; if (e === W.player) W.msg('Нет боеприпаса: ' + E.gName(d.ammo)); return; } e.cargo[d.ammo]--; if (e.cargo[d.ammo] <= 0) delete e.cargo[d.ammo]; } }
    m.shots++;
    e.cap -= d.cap;
    if (W.onFire) W.onFire(e, 'laser');
    const ch = turretChance(d, st, e, t, dist), r = W.rand();
    let dealt = 0;
    if (r < ch) { const mult = r < 0.01 ? 3 : r + 0.49; dealt = E.applyDamage(t, d.dmg * st.lasDmg * mult, d.dt, e, W); }
    if (W.fx) W.fx.push({ k: 'beam', a: e, b: t, t: 0.35, c: e.paint.c2, hit: r < ch, sz: d.sz });
    if (W.onShot) W.onShot(e, t, dealt, r < ch);
    cyc = d.cyc * st.lasRof;
  } else if (d.t === 'missile') {
    const dist = E.dist(e, t), rng = d.mv * d.ft * st.mslRng;
    if (dist > rng || dist > st.lr) { m.t = 0.5; return; }
    if (!e.npc) { if (!(e.cargo[d.ammo] > 0)) { m.on = false; if (e === W.player) W.msg('Нет ракет'); return; } e.cargo[d.ammo]--; if (e.cargo[d.ammo] <= 0) delete e.cargo[d.ammo]; }
    e.cap -= d.cap;
    W.proj.push({ x: e.x, y: e.y, vx: 0, vy: 0, tgt: t, src: e, m: d, dmg: d.dmg * st.mslDmg, life: d.ft * st.mslRng + 0.5, c: e.paint.c1 }); if (W.onFire) W.onFire(e, 'msl');
    cyc = d.cyc * st.mslRof;
  } else if (d.t === 'miner') {
    const dist = E.dist(e, t);
    if (dist > d.rng) { m.t = 0.5; return; }
    e.cap -= d.cap;
    if (W.onMine) W.onMine(e, t, d.yld * st.mine);
    if (t.amt <= 0) { m.on = false; }
  } else if (d.t === 'shb') { e.cap -= d.cap; e.sh = Math.min(e.st.sh, e.sh + d.amt * st.shBoost); if (e.sh >= e.st.sh && e.npc) m.on = false; }
  else if (d.t === 'arr') { e.cap -= d.cap; e.ar = Math.min(e.st.ar, e.ar + d.amt * st.arRep); if (e.ar >= e.st.ar && e.npc) m.on = false; }
  else if (d.t === 'ab') { e.cap -= d.cap; }
  else if (d.t === 'surv') { e.cap -= d.cap; m.on = false; if (W.onSurvey) W.onSurvey(e, d.rng); }
  else if (d.t === 'scram' || d.t === 'web') {
    const dist = E.dist(e, t);
    if (dist > d.rng) { m.t = 0.5; return; }
    e.cap -= d.cap;
    if (d.t === 'scram') { t.scram = d.cyc + 0.2; } else { t.web = d.cyc + 0.2; t.webF = Math.max(t.webF, d.f); }
    if (W.fx) W.fx.push({ k: d.t, a: e, b: t, t: d.cyc });
    if (t.aggro.indexOf(e) < 0) t.aggro.push(e);
  }
  m.t = cyc;
}

// ---------- Шаг корабля ----------
E.stepShip = function (e, dt, W) {
  if (e.dead) return;
  const st = e.st;
  // энергия: формула пиковой регенерации на 25%
  const capR = E.clamp(e.cap / st.cap, 0.01, 1);
  e.cap = Math.min(st.cap, e.cap + (10 * st.cap / st.ct) * (Math.sqrt(capR) - capR) * dt + 0.002 * st.cap * dt);
  const shR = E.clamp(e.sh / st.sh, 0.01, 1);
  if (shR < 1) e.sh = Math.min(st.sh, e.sh + (10 * st.sh / st.stt) * (Math.sqrt(shR) - shR) * dt);
  if (e.scram > 0) e.scram -= dt;
  if (e.web > 0) { e.web -= dt; if (e.web <= 0) e.webF = 0; }
  // захват
  for (let i = e.locking.length - 1; i >= 0; i--) {
    const l = e.locking[i];
    if (l.t.dead || E.dist(e, l.t) > st.lr) { e.locking.splice(i, 1); continue; }
    l.left -= dt;
    if (l.left <= 0) { e.locking.splice(i, 1); e.locks.push(l.t); if (!e.tgt) e.tgt = l.t; if (W.onLock) W.onLock(e, l.t); }
  }
  for (let i = e.locks.length - 1; i >= 0; i--) { const t = e.locks[i]; if (t.dead || t.gone || E.dist(e, t) > st.lr * 1.05) E.unlock(e, t); }
  if (e.tgt && (e.tgt.dead || e.locks.indexOf(e.tgt) < 0)) e.tgt = e.locks[0] || null;
  // модули
  if (!e.warp) for (const m of e.mods) {
    if (m.t > 0) m.t -= dt;
    if (m.on && m.t <= 0) cycleMod(e, m, W);
  }
  // движение
  if (e.warp) return; // варп обрабатывается игровым слоем
  stepMove(e, dt);
};

function stepMove(e, dt) {
  const o = e.order; let dx = 0, dy = 0, want = 0;
  const vmax = E.curSpeed(e);
  if (o.t === 'goto' || o.t === 'align') {
    dx = o.x - e.x; dy = o.y - e.y; const d = Math.hypot(dx, dy);
    if (o.t === 'goto' && d < 150) { o.t = 'stop'; } else { want = 1; dx /= d; dy /= d; if (o.t === 'goto') want = Math.min(1, d / (vmax * e.st.al * 0.6 + 1)); }
  } else if (o.tg && !o.tg.dead && !o.tg.gone) {
    const t = o.tg; const rx = e.x - t.x, ry = e.y - t.y; const d = Math.hypot(rx, ry) || 1; const ux = rx / d, uy = ry / d;
    if (o.t === 'approach') { dx = -ux; dy = -uy; want = d > (t.rad || 50) + 30 ? 1 : 0; }
    else if (o.t === 'orbit') {
      const r = o.r || 2500; const k = E.clamp((r - d) / r * 2.2, -2, 2);
      dx = -uy * (o.dir || 1) + ux * k; dy = ux * (o.dir || 1) + uy * k; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; want = 1;
    } else if (o.t === 'keep') {
      const r = o.r || 5000;
      if (d > r * 1.05) { dx = -ux; dy = -uy; want = 1; } else if (d < r * 0.92) { dx = ux; dy = uy; want = 1; } else want = 0;
    }
  } else if (o.t !== 'stop') { o.t = 'stop'; }
  const sp = vmax * want * e.spdF;
  const tvx = dx * sp, tvy = dy * sp;
  const k = 1 - Math.exp(-dt * 1.386 / e.st.al);
  e.vx += (tvx - e.vx) * k; e.vy += (tvy - e.vy) * k;
  e.x += e.vx * dt; e.y += e.vy * dt;
  const v = Math.hypot(e.vx, e.vy);
  if (v > 2) { const tr = Math.atan2(e.vy, e.vx); let da = tr - e.rot; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; e.rot += da * Math.min(1, dt * 4); }
}

// ---------- Ракеты в полёте ----------
E.stepProj = function (W, dt) {
  const P = W.proj;
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.life -= dt;
    const t = p.tgt;
    if (!t || t.dead || t.gone || p.life <= 0) { P.splice(i, 1); continue; }
    const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy);
    const step = p.m.mv * dt;
    if (d <= step + 30) {
      const f = E.missileFactor(p.m, t);
      const dealt = E.applyDamage(t, p.dmg * f, p.m.dt, p.src, W);
      if (W.fx) W.fx.push({ k: 'boom', x: t.x, y: t.y, t: 0.5, r: p.m.er, c: '#ffb347' });
      if (W.onShot) W.onShot(p.src, t, dealt, true);
      P.splice(i, 1); continue;
    }
    p.vx = dx / d * p.m.mv; p.vy = dy / d * p.m.mv; p.x += p.vx * dt; p.y += p.vy * dt;
  }
};

// ---------- ИИ боя ----------
E.prefRange = function (e) {
  let r = 0, n = 0;
  for (const m of e.mods) {
    if (m.d.t === 'laser') { r += (m.d.opt + m.d.fal * 0.15) * e.st.lasRng; n++; }
    else if (m.d.t === 'missile') { r += m.d.mv * m.d.ft * e.st.mslRng * 0.72; n++; }
  }
  r = n ? r / n : 5000;
  return E.clamp(Math.min(r, e.st.lr * 0.9), 1200, 60000);
};
E.aiCombat = function (e, W, hostile) {
  // hostile: функция выбора врага
  let t = e.tgt;
  if (!t || t.dead || t.gone) {
    t = hostile(e);
    if (t && e.locks.indexOf(t) < 0) E.startLock(e, t);
    if (!t) { for (const m of e.mods) if (m.on && needsTarget(m.d.t)) m.on = false; return false; }
  }
  if (e.locks.indexOf(t) < 0) { if (!e.locking.some(l => l.t === t)) E.startLock(e, t); }
  const d = E.dist(e, t), pr = e.aiRange || (e.aiRange = E.prefRange(e));
  if (e.order.tg !== t || e.order.t !== 'orbit') e.order = { t: 'orbit', tg: t, r: pr * 0.85, dir: e.id % 2 ? 1 : -1 };
  if (e.locks.indexOf(t) >= 0) {
    e.tgt = t;
    e.mods.forEach(function (m, i) {
      const tt = m.d.t;
      if ((tt === 'laser' || tt === 'missile') && !m.on) { E.toggleMod(e, i, W); }
      if ((tt === 'scram' || tt === 'web') && !m.on && d < m.d.rng) E.toggleMod(e, i, W);
    });
  }
  const capF = e.cap / e.st.cap;
  e.mods.forEach(function (m, i) {
    const tt = m.d.t;
    if (tt === 'ab') {
      const isMwd = !!m.d.sigm;
      const want = isMwd ? (d > pr * 1.4 && capF > 0.35 && !(e.scram > 0)) : capF > 0.2;
      if (want !== m.on) { if (want) E.toggleMod(e, i, W); else m.on = false; }
    } else if (tt === 'shb') { const want = e.sh < e.st.sh * 0.8 && capF > 0.12; if (want && !m.on) E.toggleMod(e, i, W); if (!want && m.on && e.sh > e.st.sh * 0.95) m.on = false; }
    else if (tt === 'arr') { const want = e.ar < e.st.ar * 0.85 && capF > 0.12; if (want && !m.on) E.toggleMod(e, i, W); if (!want && m.on && e.ar > e.st.ar * 0.97) m.on = false; }
  });
  return true;
};
E.curSpeedBase = t => t.kind === 'ship' ? t.st.v : 0;

// ---------- simulateFight: невидимая функция балансировки ----------
// Сравнивает два корабля (ключи 'f.c.i') с автофитом, N раундов. Возвращает статистику.
E.simulateFight = function (aKey, bKey, opts) {
  opts = opts || {};
  const N = opts.n || 6, res = { a: aKey, b: bKey, aWins: 0, bWins: 0, draws: 0, avgT: 0, aLeft: 0, bLeft: 0 };
  let seed = opts.seed || 1234;
  for (let r = 0; r < N; r++) {
    const rand = E.rng(seed + r * 7919);
    const W = { time: 0, proj: [], fx: null, rand: rand, msg: function () { } };
    const da = E.ship(aKey), db = E.ship(bKey);
    const A = E.makeShip(da, opts.fitA || E.autoFit(da, opts.optA), { side: 'A', npc: true, x: 0, y: 0 });
    const B = E.makeShip(db, opts.fitB || E.autoFit(db, opts.optB), { side: 'B', npc: true, x: opts.dist || 25000, y: (rand() - 0.5) * 4000 });
    A.rot = 0; B.rot = Math.PI;
    const hostile = e => e === A ? B : A;
    const dt = 0.1, maxT = opts.maxT || 400;
    while (W.time < maxT && !A.dead && !B.dead) {
      E.aiCombat(A, W, hostile); E.aiCombat(B, W, hostile);
      E.stepShip(A, dt, W); E.stepShip(B, dt, W); E.stepProj(W, dt);
      W.time += dt;
    }
    const left = s => s.dead ? 0 : (s.sh + s.ar + s.hu) / (s.st.sh + s.st.ar + s.st.hu);
    if (A.dead && !B.dead) res.bWins++; else if (B.dead && !A.dead) res.aWins++; else res.draws++;
    res.avgT += W.time / N; res.aLeft += left(A) / N; res.bLeft += left(B) / N;
  }
  return res;
};

// Отчёт по балансу: таблица характеристик + матрица дуэлей одинаковых классов
E.balanceReport = function (opts) {
  opts = opts || {};
  const out = { ships: [], duels: [] };
  E.SHIPS.forEach(function (s) {
    const ids = E.autoFit(s), st = E.fit(s, ids), su = E.fitSummary(st);
    out.ships.push({ key: s.key, n: s.n, fac: s.fac, cls: s.cls, ind: s.ind, dps: +su.dps.toFixed(1), ehp: Math.round(su.ehp), v: Math.round(st.v), rng: Math.round(su.rng), cap: su.capStable, ok: st.ok, cpu: Math.round(st.cpuU) + '/' + st.cpu, pg: Math.round(st.pgU) + '/' + st.pg, mods: ids.length, mine: +su.mine.toFixed(1) });
  });
  for (let c = 0; c < 5; c++) {
    const A = E.FACTIONS[0].tree[c], B = E.FACTIONS[1].tree[c];
    A.forEach(a => B.forEach(b => { out.duels.push(E.simulateFight(a.key, b.key, { n: opts.n || 4 })); }));
  }
  return out;
};

})(EO);
if (typeof module !== 'undefined') module.exports = EO;
