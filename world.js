// ЭХО ПУСТОТЫ — вселенная: сектора, небесные тела, станции, врата, маршруты, сигнатуры и вормхолы
(function (E) {
'use strict';
const AU = 1.496e11;
E.AU = AU;

// [имя, фракция (-1 спорная, -2 пираты), безопасность, x, y на карте]
E.SYS_DEF = [
  ['Аэтерис', 0, 1.0, 120, 260], ['Люмен', 0, 0.9, 210, 170], ['Сиринга', 0, 0.8, 200, 350], ['Каэлум', 0, 0.7, 310, 250], ['Вента', 0, 0.6, 300, 430], ['Тиара', 0, 0.9, 60, 140],
  ['Каррах-Прайм', 1, 1.0, 880, 260], ['Азгар', 1, 0.9, 790, 170], ['Ракхан', 1, 0.8, 800, 350], ['Тесса', 1, 0.7, 690, 250], ['Вархол', 1, 0.6, 700, 430], ['Дракен', 1, 0.9, 940, 140],
  ['Ортекс', 2, 1.0, 500, 90], ['Шахта-9', 2, 0.8, 400, 140], ['Глубина', 2, 0.7, 600, 140], ['Рудный Узел', 2, 0.6, 500, 190], ['Пыльник', 2, 0.5, 500, 30],
  ['Рубеж', -1, 0.4, 420, 310], ['Пепел', -1, 0.3, 580, 310], ['Разлом', -1, 0.2, 440, 420], ['Гарь', -1, 0.2, 560, 420],
  ['Бездна', -2, 0.0, 500, 510], ['Вихрь', -2, 0.0, 390, 540]
];
E.LINKS = [
  [0, 1], [0, 2], [0, 5], [1, 3], [2, 3], [2, 4], [1, 5], [3, 4],
  [6, 7], [6, 8], [6, 11], [7, 9], [8, 9], [8, 10], [7, 11], [9, 10],
  [12, 13], [12, 14], [12, 16], [13, 15], [14, 15], [1, 13], [7, 14],
  [3, 17], [9, 18], [15, 17], [15, 18], [17, 18], [17, 19], [18, 20], [19, 20], [4, 19], [10, 20],
  [19, 21], [20, 21], [21, 22], [19, 22]
];
E.WH_NAMES = ['J-1042', 'J-3317', 'J-7720'];

// Типы станций: какие цеха и население
// kinds: refinery, factory, shipyard, agri, hub, military, outpost
E.STATION_TYPES = {
  capital: { n: 'Столичный узел', kinds: ['hub', 'shipyard', 'factory', 'military'], pop: 60 },
  yard: { n: 'Верфь', kinds: ['shipyard', 'factory'], pop: 20 },
  plant: { n: 'Промзавод', kinds: ['factory', 'refinery'], pop: 18 },
  refinery: { n: 'Перерабатывающий комплекс', kinds: ['refinery'], pop: 10 },
  agri: { n: 'Агростанция', kinds: ['agri'], pop: 14 },
  military: { n: 'Военная база', kinds: ['military', 'factory'], pop: 25 },
  outpost: { n: 'Шахтёрский аванпост', kinds: ['refinery', 'factory'], pop: 12 },
  gyard: { n: 'Верфь Гильдии', kinds: ['shipyard', 'refinery', 'factory', 'hub'], pop: 35 },
  den: { n: 'Пиратский притон', kinds: ['hub', 'factory'], pop: 10 },
  trade: { n: 'Торговая палата', kinds: ['hub'], pop: 30 }
};
// Станции по системам: [индекс системы, тип, фракция-владелец]
E.STATION_DEF = [
  [0, 'capital', 0], [0, 'agri', 0], [1, 'plant', 0], [1, 'trade', 0], [2, 'refinery', 0], [2, 'yard', 0], [3, 'agri', 0], [3, 'plant', 0], [4, 'military', 0], [5, 'refinery', 0],
  [6, 'capital', 1], [6, 'agri', 1], [7, 'plant', 1], [7, 'trade', 1], [8, 'refinery', 1], [8, 'yard', 1], [9, 'agri', 1], [9, 'plant', 1], [10, 'military', 1], [11, 'refinery', 1],
  [12, 'gyard', 2], [12, 'agri', 2], [13, 'outpost', 2], [14, 'outpost', 2], [15, 'trade', 2], [15, 'outpost', 2], [16, 'refinery', 2],
  [17, 'military', 0], [18, 'military', 1], [19, 'outpost', 2], [21, 'den', -2]
];
// Руды в поясах по безопасности (вес): ферроит везде, ноксит — только в опасных зонах и вормхолах
E.oreMix = function (sec, wh) {
  if (wh) return { ore_fer: 1, ore_qua: 1, ore_iri: 2, ore_nox: 4 };
  if (sec >= 0.8) return { ore_fer: 5, ore_qua: 4, ore_iri: 1.5 };
  if (sec >= 0.5) return { ore_fer: 4, ore_qua: 4, ore_iri: 3 };
  if (sec > 0.1) return { ore_fer: 2, ore_qua: 3, ore_iri: 3, ore_nox: 1 };
  return { ore_fer: 1, ore_qua: 2, ore_iri: 3, ore_nox: 3 };
};

E.buildWorld = function (seed) {
  const R = E.rng(seed || 777);
  const W = { seed: seed, systems: [], stations: [], time: 0, sigs: [], whs: [] };
  E.SYS_DEF.forEach(function (d, i) {
    W.systems.push({ id: i, n: d[0], fac: d[1], sec: d[2], mx: d[3], my: d[4], links: [], obj: [], belts: [], gates: [], stations: [], wh: false, war: d[1] === -1 ? 0.5 : 0, pir: d[2] < 0.5 ? (1 - d[2]) : 0.05 });
  });
  E.WH_NAMES.forEach(function (n, k) {
    W.systems.push({ id: W.systems.length, n: n, fac: -3, sec: -1, mx: 120 + k * 60, my: 560, links: [], obj: [], belts: [], gates: [], stations: [], wh: true, war: 0, pir: 0 });
  });
  E.LINKS.forEach(l => { W.systems[l[0]].links.push(l[1]); W.systems[l[1]].links.push(l[0]); });
  // Небесные тела
  W.systems.forEach(function (s) {
    s.obj.push({ id: E.newId(), kind: 'star', n: s.n + ' — звезда', x: 0, y: 0, rad: 6e8 });
    const np = 3 + Math.floor(R() * 4);
    for (let p = 0; p < np; p++) {
      const a = R() * Math.PI * 2, r = (0.4 + p * 0.9 + R() * 0.4) * AU * (s.wh ? 0.5 : 1);
      s.obj.push({ id: E.newId(), kind: 'planet', n: s.n + ' ' + ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][p], x: Math.cos(a) * r, y: Math.sin(a) * r, rad: 4e6 + R() * 6e6, hue: Math.floor(R() * 360) });
    }
    const planets = s.obj.filter(o => o.kind === 'planet');
    const nb = s.wh ? 3 : (s.fac === 2 ? 3 : 2) + (s.sec < 0.5 ? 1 : 0);
    for (let b = 0; b < nb; b++) {
      const p = planets[b % planets.length], a = R() * Math.PI * 2;
      const belt = { id: E.newId(), kind: 'belt', n: 'Пояс ' + p.n.split(' ').pop() + '-' + (b + 1), x: p.x + Math.cos(a) * 2.5e7, y: p.y + Math.sin(a) * 2.5e7, sys: s.id, mix: E.oreMix(s.sec, s.wh), rich: 1, seed: Math.floor(R() * 1e9) };
      s.obj.push(belt); s.belts.push(belt);
    }
  });
  // Врата: располагаем по направлению к соседу на карте
  W.systems.forEach(function (s) {
    s.links.forEach(function (j) {
      const t = W.systems[j], a = Math.atan2(t.my - s.my, t.mx - s.mx), r = 5.5 * AU;
      const g = { id: E.newId(), kind: 'gate', n: 'Врата → ' + t.n, x: Math.cos(a) * r, y: Math.sin(a) * r, to: j, sys: s.id, rad: 2500 };
      s.obj.push(g); s.gates.push(g);
    });
  });
  // Станции
  E.STATION_DEF.forEach(function (d) {
    const s = W.systems[d[0]], T = E.STATION_TYPES[d[1]];
    const planets = s.obj.filter(o => o.kind === 'planet');
    const p = planets[(s.stations.length * 2 + 1) % planets.length], a = R() * Math.PI * 2;
    const ownerN = d[2] >= 0 ? E.FACTIONS[d[2]].short : (d[2] === -2 ? 'Вороны' : '');
    const st = {
      id: W.stations.length, eid: E.newId(), kind: 'station', type: d[1], n: p.n + ' — ' + T.n + (ownerN ? ' (' + ownerN + ')' : ''), short: T.n, x: p.x + Math.cos(a) * 1.5e5, y: p.y + Math.sin(a) * 1.5e5,
      sys: s.id, fac: d[2], kinds: T.kinds.slice(), pop: T.pop * (0.8 + R() * 0.4), popMax: T.pop * 1.6, rad: 3000, sig: 50000
    };
    W.stations.push(st); s.stations.push(st); s.obj.push(st);
  });
  // Таблица маршрутов (BFS) только по k-space
  const N = W.systems.length;
  W.next = []; W.jumps = [];
  for (let a = 0; a < N; a++) {
    const prev = new Array(N).fill(-1), dist = new Array(N).fill(99); dist[a] = 0; const q = [a];
    while (q.length) { const u = q.shift(); for (const v of W.systems[u].links) if (dist[v] === 99) { dist[v] = dist[u] + 1; prev[v] = u; q.push(v); } }
    const nx = new Array(N).fill(-1);
    for (let b = 0; b < N; b++) { if (b === a || dist[b] === 99) continue; let c = b; while (prev[c] !== a) c = prev[c]; nx[b] = c; }
    W.next.push(nx); W.jumps.push(dist);
  }
  return W;
};

E.route = function (W, a, b) { const r = []; let c = a, g = 0; while (c !== b && g++ < 60) { c = W.next[c][b]; if (c < 0) return null; r.push(c); } return r; };
E.secColor = function (sec) { if (sec < 0) return '#b04cff'; if (sec >= 0.9) return '#2fd0ff'; if (sec >= 0.7) return '#3fe0a0'; if (sec >= 0.5) return '#d8e040'; if (sec >= 0.3) return '#f09030'; if (sec > 0.05) return '#e04030'; return '#c02020'; };

// ---------- Сигнатуры: вормхолы, скрытые пояса, пиратские логова ----------
E.spawnSig = function (W, R, kind, sysId) {
  const s = W.systems[sysId];
  const a = R() * Math.PI * 2, r = (1 + R() * 4) * AU * (s.wh ? 0.5 : 1);
  const code = String.fromCharCode(65 + Math.floor(R() * 26), 65 + Math.floor(R() * 26), 65 + Math.floor(R() * 26)) + '-' + (100 + Math.floor(R() * 900));
  const sig = { id: E.newId(), code: code, kind: kind, sys: sysId, x: Math.cos(a) * r, y: Math.sin(a) * r, str: 0, life: 900 + R() * 900, diff: kind === 'wh' ? 1.3 : kind === 'den' ? 1 : 0.8 };
  W.sigs.push(sig);
  return sig;
};
E.spawnWormhole = function (W, R) {
  const ks = W.systems.filter(s => !s.wh);
  const from = ks[Math.floor(R() * ks.length)], whs = W.systems.filter(s => s.wh), to = whs[Math.floor(R() * whs.length)];
  const a = E.spawnSig(W, R, 'wh', from.id), b = E.spawnSig(W, R, 'wh', to.id);
  a.to = to.id; a.pair = b.id; b.to = from.id; b.pair = a.id; b.life = a.life;
  return a;
};
E.tickSigs = function (W, R, dt) {
  for (let i = W.sigs.length - 1; i >= 0; i--) { const s = W.sigs[i]; s.life -= dt; if (s.life <= 0) W.sigs.splice(i, 1); }
  const nWh = W.sigs.filter(s => s.kind === 'wh').length / 2;
  if (nWh < 3 && R() < dt / 120) E.spawnWormhole(W, R);
  const nOther = W.sigs.filter(s => s.kind !== 'wh').length;
  if (nOther < 14 && R() < dt / 40) {
    const ks = W.systems; const s = ks[Math.floor(R() * ks.length)];
    E.spawnSig(W, R, s.sec < 0.5 || s.wh ? (R() < 0.55 ? 'den' : 'ore') : (R() < 0.25 ? 'den' : 'ore'), s.id);
  }
};
E.SIG_NAMES = { wh: 'Вормхол', ore: 'Скрытый пояс', den: 'Пиратское логово' };

})(EO);
if (typeof module !== 'undefined') module.exports = EO;
