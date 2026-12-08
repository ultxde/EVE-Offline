// ЭХО ПУСТОТЫ — экономика: станции, производство, агенты (шахтёры, грузчики, перекупщики, армия, население), события
(function (E) {
'use strict';
const NG = E.NG, GI = E.GI;
const G = id => GI[id];
E.ECO_TICK = 5; // секунд игрового времени на тик

// Какие рецепты запускают цеха конкретных типов станций
const FACT_BY_TYPE = {
  capital: ['c_core', 'c_thr', 'c_elec', 'c_cons'], plant: ['c_plate', 'c_elec', 'c_cons', 'c_thr', 'c_fuel'],
  military: ['c_msl', 'c_crys', 'c_fuel'], outpost: ['c_plate', 'c_msl', 'c_crys', 'c_fuel'], gyard: ['c_plate', 'c_elec', 'c_core', 'c_thr'],
  den: ['c_msl', 'c_crys', 'c_cons'], yard: ['c_plate', 'c_thr', 'c_core']
};
const YARD_BY_TYPE = { capital: ['s_hs', 's_hm', 's_hl'], yard: ['s_hs', 's_hm', 's_hl'], gyard: ['s_hs', 's_hm', 's_kit'] };
const CAP_K = { refinery: 6, factory: 2, agri: 2.2, shipyard: 1.4 }; // цена входа (кр) обрабатываемая на 1 ед. населения за тик ×10
const POP_FOOD = 0.3, POP_CONS = 0.06;

function recVal(r, side, st) { let v = 0; const o = side ? r[4] : r[3]; for (const k in o) v += o[k] * (st ? E.price(st, G(k)) : E.gBase(k)); return v; }

E.workforce = st => st.popMax * (0.45 + 0.55 * st.pop / st.popMax);
E.price = function (st, g) {
  const T = st.tgt[g], S = st.stock[g];
  return E.GOODS[g][2] * E.clamp(Math.pow(T / (S + T * 0.05), 0.7), 0.2, 5);
};
E.ask = (st, g) => E.price(st, g) * 1.05; // игрок покупает
E.bid = (st, g) => E.price(st, g) * 0.95; // игрок продаёт
// Цена партии с учётом сдвига стока (интеграл по частям)
E.quote = function (st, g, q, buy) {
  let sum = 0, s0 = st.stock[g]; const n = Math.min(20, Math.max(1, Math.ceil(q))), dq = q / n;
  for (let i = 0; i < n; i++) { sum += (buy ? E.ask(st, g) : E.bid(st, g)) * dq; st.stock[g] += buy ? -dq : dq; }
  st.stock[g] = s0; return sum;
};
E.trade = function (eco, st, g, q, buy) { // q > 0
  if (buy) q = Math.min(q, Math.floor(st.stock[g]));
  if (q <= 0) return { q: 0, cost: 0 };
  const cost = E.quote(st, g, q, buy); st.stock[g] += buy ? -q : q; st.vol[g] += q;
  return { q: q, cost: cost };
};

E.initEco = function (W, seed) {
  const R = E.rng((seed || 1) * 7919 + 13);
  const eco = { W: W, R: R, tick: 0, ships: [], spec: [], news: [], ev: [], war: [0.45, 0.45], warSys: {}, miners: [], minerDep: [], rich: [], stats: { lost: 0, trades: 0, prod: 0 } };
  W.eco = eco;
  W.stations.forEach(function (st) {
    st.stock = new Float32Array(NG); st.tgt = new Float32Array(NG); st.vol = new Float32Array(NG); st.ma = new Float32Array(NG);
    st.hist = []; for (let g = 0; g < NG; g++) st.hist.push([]);
    st.recs = []; st.strike = 0; st.popCap = st.popMax * 1.8;
    st.kinds.forEach(function (k) {
      let ids = [];
      if (k === 'refinery') ids = ['r_fer', 'r_qua', 'r_iri', 'r_nox'];
      if (k === 'factory') ids = FACT_BY_TYPE[st.type] || ['c_plate'];
      if (k === 'agri') ids = ['a_food'];
      if (k === 'shipyard') ids = YARD_BY_TYPE[st.type] || ['s_hs'];
      ids.forEach(id => { if (st.recs.indexOf(E.RI[id]) < 0) st.recs.push(E.RI[id]); });
    });
    E.calcTargets(st);
    for (let g = 0; g < NG; g++) { st.stock[g] = st.tgt[g] * (0.6 + R() * 0.8); st.ma[g] = E.price(st, g); }
  });
  // Шахтёры по системам и куда они сдают руду
  W.systems.forEach(function (s) {
    eco.miners[s.id] = s.wh ? 0 : (s.fac === 2 ? 14 : s.sec >= 0.5 ? 7 : s.sec > 0 ? 4 : 2) * s.belts.length / 2;
    eco.rich[s.id] = 1;
    let best = null, bd = 9;
    W.stations.forEach(st => { if (st.kinds.indexOf('refinery') >= 0) { const d = W.jumps[s.id][st.sys]; if (d < bd) { bd = d; best = st; } } });
    eco.minerDep[s.id] = bd <= 2 ? best : null;
  });
  eco.sysList = W.systems.filter(s => !s.wh);
  for (let i = 0; i < 30; i++) E.ecoTick(eco, true);
  eco.news.length = 0;
  E.addNews(eco, 'Торговые сети Гильдии Ортекс сообщают о стабильных поставках руды.');
  return eco;
};

E.calcTargets = function (st) {
  const t = st.tgt; t.fill(0);
  const pop = st.pop;
  st.recs.forEach(function (ri) {
    const r = E.RECIPES[ri], kind = r[2], inV = recVal(r, 0), bmax = E.workforce(st) * CAP_K[kind] * 10 / inV;
    for (const k in r[3]) t[G(k)] += r[3][k] * bmax * 10;
    for (const k in r[4]) t[G(k)] += r[4][k] * bmax * 6;
  });
  t[G('food')] += pop * POP_FOOD * 25; t[G('cons')] += pop * POP_CONS * 25;
  if (st.kinds.indexOf('military') >= 0) { t[G('msl')] += 400; t[G('crys')] += 160; t[G('fuel')] += 60; t[G('hull_s')] += 3; t[G('hull_m')] += 1; t[G('hull_l')] += 0.3; }
  const hub = st.kinds.indexOf('hub') >= 0 ? 3 : 1;
  for (let g = 0; g < NG; g++) t[g] += hub * 900 / E.GOODS[g][2] + (g === G('kit') ? 1 : 0);
};

E.addNews = function (eco, txt) { eco.news.unshift({ t: eco.tick, txt: txt }); if (eco.news.length > 30) eco.news.pop(); };

// ---------- Один экономический тик ----------
E.ecoTick = function (eco, warm) {
  const W = eco.W, R = eco.R; eco.tick++;
  const sts = W.stations;
  // 1. Шахтёры
  for (const s of eco.sysList) {
    const dep = eco.minerDep[s.id]; if (!dep || !s.belts.length) continue;
    // шахтёры выбирают руду, которая сейчас дороже (вес = доля в поясе × (цена/база)^1.5)
    const mix = s.belts[0].mix, wv = {}; let tw = 0;
    for (const k in mix) { const g = G(k); wv[k] = mix[k] * Math.pow(E.price(dep, g) / E.GOODS[g][2], 1.5); tw += wv[k]; }
    const amt = eco.miners[s.id] * 6 * eco.rich[s.id];
    let pr = 0;
    for (const k in mix) { const g = G(k), q = amt * wv[k] / tw; dep.stock[g] += q; pr += (E.price(dep, g) / E.GOODS[g][2]) * wv[k] / tw; }
    // численность шахтёров следует за прибыльностью, пираты в опасных секторах уменьшают её
    const base = s.fac === 2 ? 14 : s.sec >= 0.5 ? 7 : 4;
    let m = eco.miners[s.id] * (1 + 0.02 * (pr - 1));
    if (s.pir > 0.3 && R() < s.pir * 0.03) m *= 0.9;
    eco.miners[s.id] = E.clamp(m, base * 0.5 * s.belts.length / 2, base * 3 * s.belts.length / 2);
    if (eco.rich[s.id] > 1) eco.rich[s.id] = Math.max(1, eco.rich[s.id] - 0.02);
  }
  // 2. Производство
  for (const st of sts) {
    if (st.strike > 0) { st.strike--; continue; }
    for (const ri of st.recs) {
      const r = E.RECIPES[ri], kind = r[2], inV = recVal(r, 0, st), outV = recVal(r, 1, st);
      const bmax = E.workforce(st) * CAP_K[kind] * 10 / recVal(r, 0);
      let f = E.clamp((outV / Math.max(1, inV) - 0.95) / 0.3, 0, 1) * bmax;
      for (const k in r[3]) f = Math.min(f, st.stock[G(k)] * 0.5 / r[3][k]);
      for (const k in r[4]) if (st.stock[G(k)] > st.tgt[G(k)] * 3) f = 0;
      if (f <= 0.001) continue;
      for (const k in r[3]) st.stock[G(k)] -= r[3][k] * f;
      for (const k in r[4]) st.stock[G(k)] += r[4][k] * f;
      eco.stats.prod += outV * f;
    }
  }
  // 3. Потребление: население, армия, расширение станций
  const gF = G('food'), gC = G('cons'), gK = G('kit');
  for (const st of sts) {
    const nf = st.pop * POP_FOOD, nc = st.pop * POP_CONS;
    const ef = Math.min(nf, st.stock[gF]), ec = Math.min(nc, st.stock[gC]);
    st.stock[gF] -= ef; st.stock[gC] -= ec;
    const sat = ef / nf * 0.7 + ec / nc * 0.3;
    if (sat > 0.95) st.pop = Math.min(st.popMax, st.pop * (1.0006 + 0.006 * Math.max(0, 1 - st.pop / st.popMax))); // после кризиса жители возвращаются быстрее
    else if (sat < 0.6) { st.pop = Math.max(3, st.pop * (0.996 - (0.6 - sat) * 0.01)); if (!warm && sat < 0.2 && R() < 0.01) E.addNews(eco, 'Голод на станции ' + st.n + ': жители покидают станцию.'); }
    if (st.pop > st.popMax * 0.92 && st.stock[gK] >= 1 && R() < 0.05) { st.stock[gK] -= 1; st.popMax = Math.min(st.popMax * 1.08, st.popCap); if (!warm) E.addNews(eco, 'Станция ' + st.n + ' расширена новым каркасом.'); }
    if (st.kinds.indexOf('military') >= 0) {
      const war = st.fac >= 0 && st.fac < 2 ? eco.war[st.fac] : 0.2;
      const need = { msl: 14, crys: 6, fuel: 3, hull_s: 0.05, hull_m: 0.015, hull_l: 0.004 };
      for (const k in need) { const g = G(k); st.stock[g] = Math.max(0, st.stock[g] - need[k] * (0.3 + war * 1.6)); }
    }
    if (eco.tick % 20 === 0) E.calcTargets(st);
  }
  // 4. Грузчики и торговцы: выборка маршрутов, арбитраж
  const N = sts.length;
  for (let i = 0; i < 40; i++) {
    const g = Math.floor(R() * NG), B = sts[Math.floor(R() * N)];
    const pb = E.price(B, g) * 0.97;
    if (B.stock[g] > B.tgt[g] * 1.2) continue;
    // торговец ищет лучший источник товара в пределах 6 прыжков (знает не все рынки)
    let A = null, best = 0, j = 0, pa = 0;
    for (let k = 0; k < N; k++) {
      const C = sts[k]; if (C === B || R() < 0.35 || C.stock[g] < C.tgt[g] * 0.3 + 1) continue;
      const jj = W.jumps[C.sys][B.sys]; if (jj > 6) continue;
      const pc = E.price(C, g) * 1.03;
      const tariff = (C.fac !== B.fac && C.fac >= 0 && B.fac >= 0 && C.fac < 2 && B.fac < 2) ? 0.15 : 0.02;
      const cost = pc * (1 + tariff) + E.GOODS[g][3] * 1.5 * (jj + 1) + E.GOODS[g][2] * 0.01 * jj;
      const m = pb / cost; if (m > 1.08 && m > best) { best = m; A = C; j = jj; pa = pc; }
    }
    if (!A) continue;
    const cap = Math.min(3000 / E.GOODS[g][3], 400000 / pa);
    const q = Math.min(cap, A.stock[g] - A.tgt[g] * 0.3, B.tgt[g] * 1.5 - B.stock[g]);
    if (q < 0.5 || (g >= G('hull_s') && q < 1)) continue;
    const qq = g >= G('hull_s') ? Math.floor(q) : q;
    A.stock[g] -= qq;
    const route = E.route(W, A.sys, B.sys) || [];
    let risk = 0; for (const s of route) risk += W.systems[s].pir * 0.04 * (eco.blockade && eco.blockade.sys === s ? 4 : 1);
    eco.ships.push({ g: g, q: qq, to: B, arr: eco.tick + 1 + j * 3, from: A.sys, route: route, fac: A.fac, lost: R() < risk, val: qq * pa });
    eco.stats.trades++;
  }
  for (let i = eco.ships.length - 1; i >= 0; i--) {
    const h = eco.ships[i]; if (h.arr > eco.tick) continue;
    eco.ships.splice(i, 1);
    if (h.lost) {
      eco.stats.lost++;
      const den = sts.find(s => s.type === 'den'); if (den) den.stock[h.g] += h.q * 0.5;
      if (!warm && h.val > 30000 && R() < 0.3) E.addNews(eco, 'Ржавые Вороны перехватили конвой с грузом «' + E.GOODS[h.g][1] + '» на сумму ' + E.fmt(h.val) + ' кр.');
    } else h.to.stock[h.g] += h.q;
  }
  // 5. Перекупщики: покупают ниже скользящего среднего, продают выше
  for (let i = 0; i < 6; i++) {
    const st = sts[Math.floor(R() * N)], g = Math.floor(R() * NG), p = E.price(st, g);
    if (p < st.ma[g] * 0.82 && st.stock[g] > 2 && eco.spec.length < 40) { const q = st.stock[g] * 0.25; st.stock[g] -= q; eco.spec.push({ st: st, g: g, q: q, p: p }); }
  }
  for (let i = eco.spec.length - 1; i >= 0; i--) {
    const s = eco.spec[i], p = E.price(s.st, s.g);
    if (p > s.p * 1.18 || R() < 0.01) { s.st.stock[s.g] += s.q; eco.spec.splice(i, 1); }
  }
  // 6. Война и пиратство: случайное блуждание интенсивности
  for (let f = 0; f < 2; f++) eco.war[f] = E.clamp(eco.war[f] + (R() - 0.5) * 0.04 + (0.45 - eco.war[f]) * 0.01, 0.05, 1);
  // 7. События
  if (!warm && R() < 1 / 70) E.ecoEvent(eco);
  if (eco.blockade && eco.tick > eco.blockade.end) eco.blockade = null;
  // 8. Скользящие средние и история цен
  if (eco.tick % 6 === 0) for (const st of sts) for (let g = 0; g < NG; g++) {
    const p = E.price(st, g); st.ma[g] = st.ma[g] * 0.9 + p * 0.1;
    const h = st.hist[g]; h.push(p); if (h.length > 60) h.shift();
  }
  // длинная история для графика: точка раз в 2 минуты, 90 точек (3 часа)
  if (eco.tick % 24 === 0) for (const st of sts) { if (!st.histL) st.histL = []; for (let g = 0; g < NG; g++) { const L = st.histL[g] || (st.histL[g] = []); L.push(Math.round(E.price(st, g) * 10) / 10); if (L.length > 90) L.shift(); } }
};

E.ecoEvent = function (eco) {
  const R = eco.R, W = eco.W, sts = W.stations, x = R();
  const st = sts[Math.floor(R() * sts.length)];
  if (x < 0.2) { st.strike = 25 + Math.floor(R() * 30); E.addNews(eco, 'Забастовка на станции ' + st.n + ': производство остановлено.'); }
  else if (x < 0.4) { const f = R() < 0.5 ? 0 : 1; eco.war[f] = Math.min(1, eco.war[f] + 0.35); E.addNews(eco, E.FACTIONS[f].n + ' начинает наступление на спорных территориях. Армия скупает боеприпасы и корпуса.'); }
  else if (x < 0.55) { const s = eco.sysList[Math.floor(R() * eco.sysList.length)]; eco.rich[s.id] = 2.5; E.addNews(eco, 'В секторе ' + s.n + ' обнаружены богатые залежи. Шахтёры стягиваются к поясам.'); }
  else if (x < 0.7) { const c = W.systems.filter(s => s.pir > 0.4); const s = c[Math.floor(R() * c.length)]; eco.blockade = { sys: s.id, end: eco.tick + 40 }; s.pir = Math.min(1, s.pir + 0.1); E.addNews(eco, 'Ржавые Вороны блокируют сектор ' + s.n + '. Грузоперевозки под угрозой.'); }
  else if (x < 0.82) { const g = G(['fe', 'si', 'ir', 'plate', 'elec'][Math.floor(R() * 5)]); st.stock[g] *= 0.2; E.addNews(eco, 'Авария на складе станции ' + st.n + ': уничтожены запасы «' + E.GOODS[g][1] + '».'); }
  else if (x < 0.92) { const g = G(['hull_s', 'hull_m', 'core', 'thr'][Math.floor(R() * 4)]); const mil = sts.filter(s => s.kinds.indexOf('military') >= 0); const m = mil[Math.floor(R() * mil.length)]; m.tgt[g] *= 4; E.addNews(eco, 'Военный контракт: ' + m.n + ' закупает «' + E.GOODS[g][1] + '» в больших объёмах.'); }
  else { const f = R() < 0.5 ? 0 : 1; eco.war[f] = Math.max(0.05, eco.war[f] - 0.3); E.addNews(eco, 'Перемирие на фронте: ' + E.FACTIONS[f].n + ' отводит флот на ремонт.'); }
};

// Цена корабля на станции = цена корпуса × коэффициент; модули — по стоимости материалов с учётом местных цен
E.shipPrice = function (st, def) { const g = G(def.hull); return Math.round(E.ask(st, g) * def.hullQ); };
E.modPrice = function (st, m) { let c = 0; for (const k in m.cost) c += m.cost[k] * E.price(st, G(k)); return Math.max(25, Math.round(c * 1.35)); };

// ---------- Невидимая отладочная функция: прогон экономики ----------
E.simulateEco = function (nTicks, o) {
  o = o || {};
  const W = E.buildWorld(o.seed || 777), eco = E.initEco(W, o.seed || 3);
  const S = []; for (let g = 0; g < NG; g++) S.push({ sum: 0, sq: 0, n: 0, min: 1e9, max: 0, out: 0, cnt: 0, ch: 0 });
  const prev = W.stations.map(st => Array.from({ length: NG }, (_, g) => E.price(st, g)));
  let pop0 = W.stations.reduce((a, s) => a + s.pop, 0);
  for (let t = 0; t < nTicks; t++) {
    E.ecoTick(eco, false);
    if (t % 5) continue;
    W.stations.forEach(function (st, si) {
      for (let g = 0; g < NG; g++) {
        const r = E.price(st, g) / E.GOODS[g][2], s = S[g];
        s.sum += r; s.sq += r * r; s.n++; s.min = Math.min(s.min, r); s.max = Math.max(s.max, r);
        s.cnt++; if (st.stock[g] < st.tgt[g] * 0.05) s.out++;
        const p = E.price(st, g); s.ch += Math.abs(p / prev[si][g] - 1); prev[si][g] = p;
      }
    });
  }
  const pop1 = W.stations.reduce((a, s) => a + s.pop, 0);
  const rep = { goods: S.map((s, g) => { const m = s.sum / s.n; return { g: E.GOODS[g][1], mean: m, sd: Math.sqrt(Math.max(0, s.sq / s.n - m * m)), min: s.min, max: s.max, out: s.out / s.cnt, vol: s.ch / s.n }; }), pop0: pop0, pop1: pop1, stats: eco.stats, news: eco.news.slice(0, 8), war: eco.war, miners: eco.miners.reduce((a, b) => a + b, 0) };
  return rep;
};

})(EO);
if (typeof module !== 'undefined') module.exports = EO;
