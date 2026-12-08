// ЭХО ПУСТОТЫ — DOM-интерфейс: верхняя панель, обзор, приказы, модули, станция, карта, скан
(function (E) {
'use strict';
const G = E.G;
const UI = {};
E.UI = UI;
const $ = id => document.getElementById(id);
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const KIND_ICON = { ship: '▲', station: '⬢', gate: '◎', belt: '⁘', hbelt: '⁘', roid: '◆', wreck: '✕', beacon: '◇', site: '☠', wormhole: '◉', planet: '●', star: '✦' };
const KIND_NAME = { station: 'Станция', gate: 'Звёздные врата', belt: 'Пояс астероидов', hbelt: 'Скрытый пояс', roid: 'Астероид', wreck: 'Обломки', beacon: 'Маяк', site: 'Пиратское логово', wormhole: 'Вормхол', planet: 'Планета', star: 'Звезда' };
const MOD_ICON = { surv: 'СР', 'sh%': 'Щ%', 'ar%': 'Б%', laser: 'ЛЗ', missile: 'РК', miner: 'БУР', shb: 'Щ+', arr: 'Б+', ab: 'УСК', scram: 'ГЛШ', web: 'СЕТЬ', she: 'Щ', arp: 'Пл', sbst: 'Сен', shr: 'Рз', capb: 'Нк', scan: 'Скн', dc: 'КП', arres: 'Пк', dmgL: 'Тп', dmgM: 'БК', spd: 'Нв', mineU: 'Бу', cargoX: 'Тр', capR: 'Эн' };

UI.init = function () {
  UI.buildHUD();
  G.onDock = st => UI.openStation(st);
  G.onUndock = () => { $('station').classList.add('hide'); UI.rebuildMods(); UI.showHUD(true); };
  G.onSystem = () => { UI.selChanged(); };
  G.onArrive = () => {};
  setInterval(UI.slow, 400);
};

// ---------- HUD (в космосе) ----------
UI.buildHUD = function () {
  $('btnMap').onclick = () => UI.openMap();
  $('btnScan').onclick = () => UI.openScan();
  $('btnOv').onclick = () => $('ov').classList.toggle('hide');
  $('btnMenu').onclick = () => UI.openMenu();
  $('zIn').onclick = () => E.V.zoom(1 / 1.6);
  $('zOut').onclick = () => E.V.zoom(1.6);
  $('btnFire').onclick = () => UI.fireAll(false);
  document.querySelectorAll('#ovTabs b').forEach(b => b.onclick = () => { UI.ovFilter = b.dataset.f; document.querySelectorAll('#ovTabs b').forEach(x => x.classList.toggle('on', x === b)); UI.slow(); });
  UI.ovFilter = 'all';
  $('ovList').onclick = ev => { const r = ev.target.closest('.ovr'); if (!r) return; const o = UI.ovItems[+r.dataset.i]; if (o) { G.sel = o; UI.selChanged(); UI.slow(); } };
  G.onSurveyed = () => { UI.ovHtml = ''; UI.slow(); UI.updSel(true); };
};
// «Огонь»: включает все орудия/буры по активной цели; если захват ещё идёт — включит по его завершении
UI.fireAll = function (auto) {
  const p = G.p; const ws = p.mods.map((m, i) => i).filter(i => ['laser', 'missile', 'miner'].indexOf(p.mods[i].d.t) >= 0);
  if (!ws.length) return;
  const anyOff = ws.some(i => !p.mods[i].on);
  if (!auto && !anyOff) { ws.forEach(i => p.mods[i].on = false); G.fireQ = false; return; }
  if (!p.tgt) { if (p.locking.length) { G.fireQ = true; G.msg('Огонь откроется после захвата'); } else G.msg('Нужна захваченная цель'); return; }
  const isRoid = p.tgt.kind === 'roid';
  ws.forEach(i => { const m = p.mods[i]; if (m.on) return; if ((m.d.t === 'miner') !== isRoid) return; E.toggleMod(p, i, G); });
  G.fireQ = false;
};
UI.showHUD = function (on) { ['top', 'ov', 'sel', 'mods', 'lb'].forEach(id => $(id).style.visibility = on ? 'visible' : 'hidden'); };
UI.slow = function () {
  if (!G.started || !G.p) return;
  const P = G.P, s = G.sys, p = G.p;
  $('sysN').innerHTML = '<span style="color:' + E.secColor(s.sec) + '">' + s.sec.toFixed(1) + '</span> ' + esc(s.n) + (G.route.length ? ' <small>→ ' + esc(G.W.systems[G.routeDest].n) + ' (' + G.route.length + ')</small>' : '');
  $('cr').textContent = E.fmt(Math.floor(P.cr)) + ' кр';
  $('cg').textContent = 'Трюм ' + Math.round(E.cargoVol(p.cargo)) + '/' + Math.round(p.st.cg) + ' м³';
  if (G.docked) return;
  // обзор
  if (!$('ov').classList.contains('hide')) {
    const f = UI.ovFilter;
    let list = G.ents.filter(e => e !== p && !e.dead).concat(G.objs.filter(o => o.kind !== 'star' && o.kind !== 'planet' && ((o.kind !== 'roid' && o.kind !== 'wreck') || E.dist(p, o) < 300000)));
    if (f === 'ship') list = list.filter(o => o.kind === 'ship' || o.kind === 'wreck');
    else if (f === 'nav') list = list.filter(o => o.kind !== 'ship' && o.kind !== 'roid' && o.kind !== 'wreck');
    else if (f === 'roid') list = list.filter(o => o.kind === 'roid');
    list = list.map(o => [o, E.dist(p, o)]).sort((a, b) => a[1] - b[1]).slice(0, 40);
    // одной строкой HTML + делегирование кликов: меньше DOM-операций на слабом телефоне
    UI.ovItems = list.map(x => x[0]);
    let html = '';
    list.forEach(([o, d], i) => {
      const col = o.kind === 'ship' ? G.standColor(o) : o.kind === 'roid' ? '#c8b890' : '#9fb8d0';
      let nm = esc(o.name || o.n);
      if (o.kind === 'roid' && o.sv) nm += ' <small>' + E.fmt(Math.round(o.amt)) + ' · ~' + E.fmt(Math.round(o.amt * G.oreBid(o.ore))) + ' кр</small>';
      html += '<div class="ovr' + (o === G.sel ? ' sel' : '') + (p.locks.indexOf(o) >= 0 ? ' lk' : '') + '" data-i="' + i + '"><i style="color:' + col + '">' + (KIND_ICON[o.kind] || '•') + '</i><span>' + nm + '</span><em>' + E.fmtDist(d) + '</em></div>';
    });
    const box = $('ovList');
    if (html !== UI.ovHtml) { box.innerHTML = html; UI.ovHtml = html; }
  }
  UI.updSel();
};

// ---------- Панель выбранного объекта ----------
UI.selChanged = function () { UI.selSub = null; UI.updSel(true); };
UI.updSel = function (rebuild) {
  const box = $('sel'), o = G.sel, p = G.p;
  if (!o || o.gone || o.dead || G.docked) { box.classList.add('hide'); return; }
  box.classList.remove('hide');
  const d = E.dist(p, o);
  let info = '';
  if (o.kind === 'ship') info = esc(E.clsName(o.def)) + ' · ' + Math.round(Math.hypot(o.vx, o.vy)) + ' м/с' + (o.bounty ? ' · награда ' + E.fmt(o.bounty) : '') + (G.hostile(p, o) ? ' · <b style="color:#ff6050">враг</b>' : '');
  else if (o.kind === 'roid') info = 'Астероид · руда «' + esc(E.gName(o.ore)) + '»' + (o.sv ? ' · запас ' + E.fmt(Math.round(o.amt)) + ' ед · ~' + E.fmt(Math.round(o.amt * G.oreBid(o.ore))) + ' кр' : ' · запас неизвестен (нужен сканер руды)');
  else info = KIND_NAME[o.kind] || '';
  $('selN').innerHTML = '<b>' + esc(o.name || o.n) + '</b> <em>' + E.fmtDist(d) + '</em><br><small>' + info + '</small>';
  const key = o.id + '|' + (p.locks.indexOf(o) >= 0) + '|' + UI.selSub + '|' + (d > 150000);
  if (!rebuild && UI.selKey === key) return;
  UI.selKey = key;
  const B = $('selB'); B.innerHTML = '';
  const btn = (t, fn, cls) => { const b = h('button', cls || '', t); b.onclick = () => { fn(); UI.updSel(true); }; B.appendChild(b); };
  if (UI.selSub) {
    const dists = [500, 1000, 2500, 5000, 10000, 20000, 30000];
    dists.forEach(r => btn(E.fmtDist(r), () => { p.order = { t: UI.selSub, tg: o, r: r + (o.rad || 0), dir: 1 }; p.warpPend = null; UI.selSub = null; }));
    btn('✕', () => { UI.selSub = null; });
    return;
  }
  const far = d > 150000;
  if (far) btn('Варп', () => G.warpTo(o), 'hi');
  btn('Подлететь', () => { p.order = { t: 'approach', tg: o }; p.warpPend = null; });
  if (o.kind === 'ship' || o.kind === 'roid' || o.kind === 'station' || o.kind === 'gate') { btn('Орбита', () => { UI.selSub = 'orbit'; }); }
  if (o.kind === 'ship') btn('Дистанция', () => { UI.selSub = 'keep'; });
  if (o.kind === 'ship' || o.kind === 'roid') {
    if (p.locks.indexOf(o) >= 0) btn('Снять захват', () => E.unlock(p, o));
    else btn('Захват', () => { if (d > p.st.lr) G.msg('Вне дальности захвата'); else E.startLock(p, o); }, 'hi');
  }
  if (o.kind === 'station') btn('Док', () => G.dock(o), 'hi');
  if (o.kind === 'gate') btn('Прыжок', () => G.jump(o), 'hi');
  if (o.kind === 'wormhole') btn('Войти', () => G.jumpWH(o), 'hi');
  if (o.kind === 'wreck') btn('Забрать', () => G.loot(o), 'hi');
  btn('Инфо', () => UI.info(o));
};

// ---------- Модули ----------
UI.rebuildMods = function () {
  const box = $('mods'); box.innerHTML = ''; UI.modEls = [];
  const p = G.p;
  const rows = { h: h('div', 'mrow'), m: h('div', 'mrow'), l: h('div', 'mrow') }, rig = h('div', 'mrow rig');
  p.mods.forEach(function (m, i) {
    if (m.d.s === 'r') { const r = h('span', 'rigm', MOD_ICON[m.d.t] || 'R'); r.title = m.d.n; rig.appendChild(r); return; }
    const b = h('button', 'mod' + (m.d.act ? '' : ' pas'), '<span>' + (MOD_ICON[m.d.t] || '?') + '</span><small>' + (m.d.sz || '') + '</small>');
    if (m.d.act) b.onclick = () => { E.toggleMod(p, i, G); };
    else b.onclick = () => G.msg(m.d.n + ' (пассивный)');
    rows[m.d.s].appendChild(b); UI.modEls.push([b, m]);
  });
  box.appendChild(rig); box.appendChild(rows.h); box.appendChild(rows.m); box.appendChild(rows.l);
};
UI.fast = function () {
  if (!UI.modEls || G.docked) return;
  for (const [b, m] of UI.modEls) {
    if (!m.d.act) continue;
    const deg = m.on ? Math.round((1 - E.clamp(m.t / (m.d.cyc || 1), 0, 1)) * 36) * 10 : -1;
    if (b._deg === deg) continue;
    b._deg = deg;
    b.style.background = deg >= 0 ? 'conic-gradient(rgba(120,220,140,.75) ' + deg + 'deg, rgba(40,80,60,.85) 0)' : '';
    b.classList.toggle('on', m.on);
  }
};

// ---------- Инфо ----------
UI.info = function (o) {
  let html = '<h3>' + esc(o.name || o.n) + '</h3>';
  if (o.kind === 'ship') {
    const st = o.st, su = E.fitSummary(st), def = o.def;
    html += '<p>' + esc(E.FACTIONS[def.fac].n) + ' · ' + esc(E.clsName(def)) + '</p><p>' + esc(def.d || '') + '</p>' + UI.statTable(st, su);
    html += '<p><small>Модули: ' + o.ids.map(id => esc(E.mod(id).n)).join(', ') + '</small></p>';
  } else if (o.kind === 'station') {
    html += '<p>' + esc(E.STATION_TYPES[o.type].n) + '. Население: ' + Math.round(o.pop) + ' тыс.</p><p>Цеха: ' + o.kinds.map(k => ({ refinery: 'переработка', factory: 'завод', shipyard: 'верфь', agri: 'агро', hub: 'торговля', military: 'военный', outpost: 'аванпост' }[k])).join(', ') + '</p>';
  } else if (o.kind === 'roid') html += '<p>Руда: ' + E.gName(o.ore) + '<br>Запас: ' + E.fmt(o.amt) + ' ед.</p>';
  else if (o.kind === 'wreck') html += '<p>' + Object.keys(o.loot).map(k => esc(UI.itemName(k)) + ' ×' + o.loot[k]).join('<br>') + '</p>';
  else if (o.kind === 'gate') { const s = G.W.systems[o.to]; html += '<p>Ведут в ' + esc(s.n) + ' (безопасность <span style="color:' + E.secColor(s.sec) + '">' + s.sec.toFixed(1) + '</span>)</p>'; }
  else html += '<p>' + (KIND_NAME[o.kind] || '') + '</p>';
  UI.modal(html);
};
UI.statTable = function (st, su) {
  const r = a => a.map(x => Math.round(x * 100)).join('/');
  return '<table class="stt"><tr><td>Щит</td><td>' + E.fmt(Math.round(st.sh)) + ' (' + r(st.res.sh) + ')</td></tr><tr><td>Броня</td><td>' + E.fmt(Math.round(st.ar)) + ' (' + r(st.res.ar) + ')</td></tr><tr><td>Корпус</td><td>' + E.fmt(Math.round(st.hu)) + '</td></tr>' +
    '<tr><td>Эфф. HP</td><td>' + E.fmt(Math.round(su.ehp)) + '</td></tr><tr><td>Урон/с</td><td>' + su.dps.toFixed(0) + '</td></tr><tr><td>Дальность</td><td>' + E.fmtDist(su.rng) + '</td></tr><tr><td>Скорость</td><td>' + Math.round(st.v) + ' м/с</td></tr>' +
    '<tr><td>Энергия</td><td>' + Math.round(st.cap) + (su.capStable ? ' (стабильна)' : ' (не стабильна)') + '</td></tr><tr><td>Захват</td><td>' + E.fmtDist(st.lr) + ', ' + su.lockT.toFixed(1) + 'с</td></tr><tr><td>Сигнатура</td><td>' + Math.round(st.sig) + ' м</td></tr>' +
    (su.mine ? '<tr><td>Добыча</td><td>' + su.mine.toFixed(1) + ' м³/с</td></tr>' : '') + '<tr><td>Трюм</td><td>' + Math.round(st.cg) + ' м³</td></tr></table>';
};
UI.modal = function (html, btns) {
  const m = $('modal'); m.classList.remove('hide');
  $('modalC').innerHTML = html;
  const b = $('modalB'); b.innerHTML = '';
  (btns || []).concat([['Закрыть', () => {}]]).forEach(([t, fn]) => { const x = h('button', '', t); x.onclick = () => { m.classList.add('hide'); fn(); }; b.appendChild(x); });
};
UI.itemName = k => k.indexOf('m:') === 0 ? E.mod(k.slice(2)).n : E.gName(k);

// ---------- Меню ----------
UI.openMenu = function () {
  const P = G.P;
  const st = ['Конклав', 'Доминион', 'Гильдия'].map((n, i) => n + ': ' + P.stand[i].toFixed(2)).join('<br>');
  UI.modal('<h3>Пилот</h3><p>' + esc(E.FACTIONS[P.fac].n) + '<br>Убито: ' + P.kills + '</p><p>Репутация:<br>' + st + '</p><p>Война: Конклав ' + Math.round(G.eco.war[0] * 100) + '% · Доминион ' + Math.round(G.eco.war[1] * 100) + '%</p>' +
    '<h3>Новости</h3><div class="news">' + G.eco.news.slice(0, 8).map(n => '<p>' + esc(n.txt) + '</p>').join('') + '</div>' + (G.canSave() ? '<p><small>Игра сохраняется автоматически.</small></p>' : '<p><small>В веб-версии прогресс не сохраняется — в APK сохраняется.</small></p>'),
    [['Помощь', () => UI.help()]].concat(G.canSave() ? [['Сохранить', () => { G.save(); G.msg('Сохранено'); }]] : []));
};
UI.help = function () {
  UI.modal('<h3>Управление</h3><p>Двойной тап по пустому месту — лететь туда. Тап по кораблю — выбрать и начать захват. Тап по иконке цели сверху — сделать её активной.</p><p>Панель справа сверху — приказы: подлететь, орбита, дистанция, варп, док, прыжок.</p><p>Кнопки модулей справа снизу: верхний ряд — орудия/буры, средний — щиты, ускорители, глушители, нижний — броня. Кнопка «Огонь» включает все орудия разом.</p><p>Центр полукруга HUD — стоп. Щипок или +/− — зум.</p><p>Варп — только к объектам дальше 150 км, нужно разогнаться до 75% скорости. Глушитель блокирует варп.</p><p>Карта — маршрут и автопилот. Скан — поиск сигнатур: вормхолов, скрытых поясов и пиратских логов.</p><p>На станции: рынок, корабли, фиттинг, ангар, производство, ремонт.</p>');
};

// ---------- Станция ----------
UI.openStation = function (st) {
  UI.showHUD(false); $('top').style.visibility = 'visible';
  $('station').classList.remove('hide');
  $('stN').innerHTML = esc(st.n) + ' <small>' + esc(G.sys.n) + '</small>';
  UI.stTab = UI.stTab || 'market';
  UI.renderStation();
};
UI.renderStation = function () {
  const st = G.docked; if (!st) return;
  document.querySelectorAll('#stTabs b').forEach(b => { b.classList.toggle('on', b.dataset.t === UI.stTab); b.onclick = () => { UI.stTab = b.dataset.t; UI.mSel = null; UI.renderStation(); }; });
  $('undock').onclick = () => G.undock();
  const c = $('stC'); c.innerHTML = '';
  ({ market: UI.tMarket, ships: UI.tShips, fit: UI.tFit, hangar: UI.tHangar, ind: UI.tInd, repair: UI.tRepair, news: UI.tNews })[UI.stTab](c, st);
};
const have = (k) => (G.p.cargo[k] || 0) + (G.hangar(G.docked.id).items[k] || 0);
function take(k, q) { const c = G.p.cargo, hi = G.hangar(G.docked.id).items; let a = Math.min(q, c[k] || 0); c[k] = (c[k] || 0) - a; if (c[k] <= 0) delete c[k]; let b = q - a; if (b > 0) { hi[k] -= b; if (hi[k] <= 0) delete hi[k]; } }
function give(k, q) { const vol = k.indexOf('m:') === 0 ? 2 : E.gVol(k), free = G.p.st.cg - E.cargoVol(G.p.cargo); const toC = Math.min(q, Math.max(0, Math.floor(free / vol))); if (toC > 0) G.p.cargo[k] = (G.p.cargo[k] || 0) + toC; if (q - toC > 0) { const hi = G.hangar(G.docked.id).items; hi[k] = (hi[k] || 0) + q - toC; } }
UI.take = take; UI.give = give;

UI.tMarket = function (c, st) {
  const list = h('div', 'mlist'), det = h('div', 'mdet');
  c.appendChild(list); c.appendChild(det);
  let cat = '';
  E.GOODS.forEach(function (gd, gi) {
    if (gd[4] !== cat) { cat = gd[4]; list.appendChild(h('div', 'mcat', cat)); }
    const p = E.price(st, gi), r = p / gd[2];
    const row = h('div', 'mrow2' + (UI.mSel === gi ? ' sel' : ''), '<span>' + esc(gd[1]) + '</span><em style="color:' + (r > 1.15 ? '#ff9a70' : r < 0.87 ? '#7dffa0' : '#cfe0f0') + '">' + E.fmt(Math.round(E.ask(st, gi) * 10) / 10) + '</em><small>' + E.fmt(Math.floor(st.stock[gi])) + (have(gd[0]) ? ' · у вас ' + E.fmt(Math.floor(have(gd[0]))) : '') + '</small>');
    row.onclick = () => { UI.mSel = gi; UI.renderStation(); };
    list.appendChild(row);
  });
  list.appendChild(h('div', 'mcat', 'Модули'));
  E.MODS.forEach(function (m) {
    const id = m.id, pr = E.modPrice(st, m), key = 'm:' + id;
    const row = h('div', 'mrow2' + (UI.mSel === key ? ' sel' : ''), '<span>' + esc(m.n) + '</span><em>' + E.fmt(pr) + '</em><small>' + (have(key) ? 'у вас ' + have(key) : '') + '</small>');
    row.onclick = () => { UI.mSel = key; UI.renderStation(); };
    list.appendChild(row);
  });
  if (UI.mSel == null) { det.innerHTML = '<p class="dim">Выберите товар слева. Цены зависят от запасов станции: их меняют шахтёры, грузчики, заводы, армия и население.</p>'; return; }
  if (typeof UI.mSel === 'string') {
    const id = UI.mSel.slice(2), m = E.mod(id), pr = E.modPrice(st, m);
    det.innerHTML = '<h3>' + esc(m.n) + '</h3><p class="dim">ЦП ' + m.cpu + ' · Энергосеть ' + m.pg + (m.cap ? ' · энергия ' + (Math.round(m.cap * 10) / 10) + '/цикл' : '') + '</p><p>Цена: ' + E.fmt(pr) + ' кр<br>Материалы: ' + Object.keys(m.cost).map(k => E.gName(k) + ' ' + (Math.round(m.cost[k] * 10) / 10)).join(', ') + '</p>';
    const bb = h('div', 'brow');
    const okMat = () => Object.keys(m.cost).every(k => st.stock[E.GI[k]] >= m.cost[k]);
    const buy = h('button', 'hi', 'Купить'); buy.onclick = () => { if (G.P.cr < pr) return G.msg('Не хватает кредитов'); if (!okMat()) return G.msg('На складе нет материалов для сборки'); G.P.cr -= pr; for (const k in m.cost) st.stock[E.GI[k]] -= m.cost[k]; give('m:' + id, 1); G.msg('Куплено: ' + m.n); UI.renderStation(); };
    const sell = h('button', '', 'Продать (' + E.fmt(Math.round(pr * 0.6)) + ')'); sell.onclick = () => { if (!have('m:' + id)) return; take('m:' + id, 1); G.P.cr += Math.round(pr * 0.6); for (const k in m.cost) st.stock[E.GI[k]] += m.cost[k] * 0.5; UI.renderStation(); };
    bb.appendChild(buy); bb.appendChild(sell); det.appendChild(bb);
    return;
  }
  const gi = UI.mSel, gd = E.GOODS[gi], gid = gd[0];
  det.innerHTML = '<h3>' + esc(gd[1]) + '</h3><p class="dim">База ' + gd[2] + ' кр · объём ' + gd[3] + ' м³ · на складе ' + E.fmt(Math.floor(st.stock[gi])) + '</p><p>Купить: <b>' + (Math.round(E.ask(st, gi) * 10) / 10) + '</b> · Продать: <b>' + (Math.round(E.bid(st, gi) * 10) / 10) + '</b> · у вас ' + E.fmt(Math.floor(have(gid))) + '</p>';
  const spark = h('canvas', 'spark'); spark.width = 300; spark.height = 60; det.appendChild(spark); UI.spark(spark, st.hist[gi], gd[2]);
  const cb = h('button', '', 'График цены'); cb.onclick = () => E.MENU.chart(st, gi); det.appendChild(cb); spark.onclick = cb.onclick;
  const bb = h('div', 'brow');
  const buyN = q => { const r = E.quote(st, gi, Math.min(q, Math.floor(st.stock[gi])), true); return r; };
  [1, 10, 100, 1000].forEach(q => { const b = h('button', '', 'Купить ' + q); b.onclick = () => { q = Math.min(q, Math.floor(st.stock[gi])); if (q <= 0) return G.msg('Нет на складе'); const cost = buyN(q); if (cost > G.P.cr) return G.msg('Не хватает кредитов'); E.trade(G.eco, st, gi, q, true); G.P.cr -= cost; give(gid, q); UI.renderStation(); }; bb.appendChild(b); });
  det.appendChild(bb);
  const sb = h('div', 'brow');
  [1, 10, 100].forEach(q => { const b = h('button', '', 'Продать ' + q); b.onclick = () => { q = Math.min(q, Math.floor(have(gid))); if (q <= 0) return; const r = E.trade(G.eco, st, gi, q, false); G.P.cr += r.cost; take(gid, q); UI.renderStation(); }; sb.appendChild(b); });
  const all = h('button', 'hi', 'Продать всё'); all.onclick = () => { const q = Math.floor(have(gid)); if (q <= 0) return; const r = E.trade(G.eco, st, gi, q, false); G.P.cr += r.cost; take(gid, q); G.msg('Продано ' + q + ' за ' + E.fmt(Math.round(r.cost)) + ' кр'); UI.renderStation(); }; sb.appendChild(all);
  det.appendChild(sb);
  // региональные цены
  const rows = G.W.stations.filter(s => s !== st && G.W.jumps[G.sys.id][s.sys] <= 8).map(s => ({ s: s, j: G.W.jumps[G.sys.id][s.sys], b: E.bid(s, gi), a: E.ask(s, gi), q: s.stock[gi] }));
  const best = rows.slice().sort((a, b) => b.b - a.b).slice(0, 4), cheap = rows.filter(r => r.q >= 1).sort((a, b) => a.a - b.a).slice(0, 4);
  det.appendChild(h('div', 'reg', '<b>Где дороже продать:</b><br>' + best.map(r => esc(r.s.short) + ' — ' + esc(G.W.systems[r.s.sys].n) + ' (' + r.j + ' пр.): ' + (Math.round(r.b * 10) / 10)).join('<br>') + '<br><b>Где дешевле купить:</b><br>' + cheap.map(r => esc(r.s.short) + ' — ' + esc(G.W.systems[r.s.sys].n) + ' (' + r.j + ' пр.): ' + (Math.round(r.a * 10) / 10)).join('<br>')));
};
UI.spark = function (cv, hist, base) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, W, H);
  if (!hist || hist.length < 2) { g.fillStyle = '#789'; g.fillText('история копится…', 8, 30); return; }
  const mx = Math.max(base * 1.2, ...hist), mn = Math.min(base * 0.8, ...hist);
  const y = v => H - 4 - (v - mn) / (mx - mn) * (H - 8);
  g.strokeStyle = 'rgba(255,255,255,.2)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(0, y(base)); g.lineTo(W, y(base)); g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#7fd0ff'; g.lineWidth = 2; g.beginPath(); hist.forEach((v, i) => { const x = i / (hist.length - 1) * W; i ? g.lineTo(x, y(v)) : g.moveTo(x, y(v)); }); g.stroke();
};

UI.shipsFor = function (st) {
  const out = [];
  if (st.fac === 0 || st.fac === 1) E.FACTIONS[st.fac].tree.forEach(l => l.forEach(s => out.push(s)));
  if (st.fac === 2) E.FACTIONS[2].tree.forEach(l => l.forEach(s => out.push(s)));
  if (st.fac !== 2) out.push(E.ship('2.0.0'), E.ship('2.3.0'));
  if (st.fac === -2) { out.length = 0; [0, 1].forEach(f => E.FACTIONS[f].tree.slice(0, 3).forEach(l => l.forEach(s => out.push(s)))); }
  return out;
};
UI.tShips = function (c, st) {
  const list = h('div', 'mlist'), det = h('div', 'mdet'); c.appendChild(list); c.appendChild(det);
  const ships = UI.shipsFor(st);
  let cls = -1;
  ships.forEach(function (def) {
    if (def.cls !== cls || def.fac === 2 && cls === -1) { cls = def.cls; }
    const gi = E.GI[def.hull], fitIds = E.autoFit(def), modsCost = fitIds.reduce((a, id) => a + E.modPrice(st, E.mod(id)), 0);
    const price = Math.round(E.ask(st, gi) * def.hullQ * def.k + modsCost);
    const f = E.FACTIONS[def.fac];
    const row = h('div', 'mrow2' + (UI.mSel === def.key ? ' sel' : ''), '<span><i style="color:' + f.c1 + '">▲</i> ' + esc(def.n) + ' <small>' + esc(E.clsName(def)) + '</small></span><em>' + E.fmt(price) + '</em><small>корпусов на складе: ' + Math.floor(st.stock[gi]) + ' · нужно ' + def.hullQ + '</small>');
    row.onclick = () => { UI.mSel = def.key; UI.renderStation(); };
    list.appendChild(row);
    if (UI.mSel === def.key) {
      const fst = E.fit(def, fitIds), su = E.fitSummary(fst);
      det.innerHTML = '<h3>' + esc(def.n) + '</h3><p class="dim">' + esc(f.n) + ' · ' + esc(E.clsName(def)) + ' · слоты ' + def.sl.join('/') + '</p><p>' + esc(def.d) + '</p>' + UI.statTable(fst, su) + '<p class="dim">Корпус: ' + E.gName(def.hull) + ' ×' + def.hullQ + (def.k !== 1 ? ' (наценка ×' + def.k + ')' : '') + ' по местной цене + базовые модули ' + E.fmt(modsCost) + ' кр</p>';
      const b = h('button', 'hi', 'Купить за ' + E.fmt(price)); b.onclick = () => {
        if (st.stock[gi] < def.hullQ) return G.msg('Не хватает корпусов на складе (нужно ' + def.hullQ + ') — их привозят с верфей');
        if (G.P.cr < price) return G.msg('Не хватает кредитов');
        G.P.cr -= price; st.stock[gi] -= def.hullQ; st.vol[gi] += def.hullQ;
        G.hangar(st.id).ships.push({ key: def.key, ids: fitIds, cargo: {} }); G.msg('Корабль ' + def.n + ' в ангаре'); UI.stTab = 'hangar'; UI.renderStation();
      };
      det.appendChild(b);
      const own = Math.floor(have(def.hull));
      det.appendChild(h('p', 'dim', 'Своих корпусов «' + E.gName(def.hull) + '»: ' + own + ' из ' + def.hullQ + '. Корпус собирается без модулей — фит ставится во вкладке «Фиттинг».'));
      if (own >= def.hullQ) { const b2 = h('button', '', 'Собрать из своих корпусов (' + def.hullQ + ')'); b2.onclick = () => { take(def.hull, def.hullQ); G.hangar(st.id).ships.push({ key: def.key, ids: [], cargo: {} }); G.msg('Корпус собран (без модулей)'); UI.renderStation(); }; det.appendChild(b2); }
    }
  });
  if (!UI.mSel) det.innerHTML = '<p class="dim">Цена корабля = местная цена корпуса × коэффициент + базовый фит. Корпуса производят верфи и развозят грузчики, поэтому цены и наличие отличаются по станциям.</p>';
};
UI.tFit = function (c, st) {
  const p = G.p, def = p.def, fst = p.st, su = E.fitSummary(fst);
  const box = h('div', 'mlist'), det = h('div', 'mdet'); c.appendChild(box); c.appendChild(det);
  const bar = (n, u, t) => '<div class="bar"><span style="width:' + Math.min(100, u / Math.max(t, 1) * 100) + '%;background:' + (u > t ? '#e04030' : '#4fa0e0') + '"></span><b>' + n + ' ' + Math.round(u) + '/' + Math.round(t) + '</b></div>';
  box.innerHTML = '<h3>' + esc(def.n) + '</h3>' + bar('ЦП', fst.cpuU, fst.cpu) + bar('Энергосеть', fst.pgU, fst.pg);
  const slots = { h: 'Верхние', m: 'Средние', l: 'Нижние', r: 'Риги' };
  ['h', 'm', 'l', 'r'].forEach(function (s, si) {
    box.appendChild(h('div', 'mcat', slots[s] + ' (' + def.sl[si] + ')'));
    const mine = p.ids.map((id, i) => [id, i]).filter(([id]) => E.mod(id).s === s);
    for (let k = 0; k < def.sl[si]; k++) {
      const it = mine[k];
      const row = h('div', 'mrow2', it ? '<span>' + esc(E.mod(it[0]).n) + '</span><em>снять</em>' : '<span class="dim">— пусто —</span>');
      if (it) row.onclick = () => { const ids = p.ids.slice(); ids.splice(it[1], 1); const hi = G.hangar(st.id).items; hi['m:' + it[0]] = (hi['m:' + it[0]] || 0) + 1; E.refit(p, ids); G.syncShip(); UI.renderStation(); };
      box.appendChild(row);
    }
  });
  det.innerHTML = '<h3>Характеристики</h3>' + UI.statTable(fst, su);
  det.appendChild(h('div', 'mcat', 'Модули в ангаре и трюме'));
  const items = {}; const hi = G.hangar(st.id).items;
  for (const k in hi) if (k.indexOf('m:') === 0) items[k] = (items[k] || 0) + hi[k];
  for (const k in p.cargo) if (k.indexOf('m:') === 0) items[k] = (items[k] || 0) + p.cargo[k];
  const keys = Object.keys(items);
  if (!keys.length) det.appendChild(h('p', 'dim', 'Нет модулей. Купите их на рынке (раздел «Модули»).'));
  keys.forEach(function (k) {
    const id = k.slice(2), m = E.mod(id);
    const row = h('div', 'mrow2', '<span>' + esc(m.n) + ' ×' + items[k] + '</span><em>установить</em>');
    row.onclick = () => {
      const si = 'hmlr'.indexOf(m.s), used = p.ids.filter(x => E.mod(x).s === m.s).length;
      if (used >= def.sl[si]) return G.msg('Нет свободного слота');
      const ids = p.ids.concat([id]), t = E.fit(def, ids);
      if (!t.ok) return G.msg('Не хватает: ' + t.err.join(', '));
      take(k, 1); E.refit(p, ids); G.syncShip(); UI.renderStation();
    };
    det.appendChild(row);
  });
  const af = h('button', '', 'Автофит (купить недостающее)'); af.onclick = () => {
    const ids = E.autoFit(def); let cost = 0; const need = ids.slice(); const cur = p.ids.slice();
    cur.forEach(id => { const i = need.indexOf(id); if (i >= 0) need.splice(i, 1); });
    need.forEach(id => cost += E.modPrice(st, E.mod(id)));
    UI.modal('<p>Снять текущие модули в ангар и установить базовый фит? Докупить: ' + need.length + ' модулей за ' + E.fmt(cost) + ' кр.</p>', [['Да', () => { if (G.P.cr < cost) return G.msg('Не хватает кредитов'); G.P.cr -= cost; const hi2 = G.hangar(st.id).items; cur.forEach(id => { if (ids.indexOf(id) < 0) hi2['m:' + id] = (hi2['m:' + id] || 0) + 1; }); E.refit(p, ids); G.syncShip(); UI.renderStation(); }]]);
  };
  det.appendChild(af);
};
UI.tHangar = function (c, st) {
  const hg = G.hangar(st.id), p = G.p;
  const a = h('div', 'mlist'), b = h('div', 'mdet'); c.appendChild(a); c.appendChild(b);
  a.innerHTML = '<h3>Ангар станции</h3>';
  const ks = Object.keys(hg.items);
  if (!ks.length) a.appendChild(h('p', 'dim', 'Пусто'));
  ks.forEach(k => { const r = h('div', 'mrow2', '<span>' + esc(UI.itemName(k)) + '</span><em>' + E.fmt(Math.floor(hg.items[k])) + '</em><small>в трюм</small>'); r.onclick = () => { const q = hg.items[k]; delete hg.items[k]; give(k, q); UI.renderStation(); }; a.appendChild(r); });
  a.appendChild(h('div', 'mcat', 'Корабли'));
  hg.ships.forEach(function (s, i) { const d = E.ship(s.key); const r = h('div', 'mrow2', '<span><i style="color:' + E.FACTIONS[d.fac].c1 + '">▲</i> ' + esc(d.n) + '</span><em>пересесть</em><small>' + esc(E.clsName(d)) + '</small>'); r.onclick = () => { G.syncShip(); const cur = G.P.ship; hg.ships.splice(i, 1); hg.ships.push(cur); G.P.ship = { key: s.key, ids: s.ids, cargo: s.cargo || {}, hp: s.hp }; G.buildPlayer(); G.ents[0] = G.p; G.msg('Вы пересели на ' + d.n); UI.renderStation(); }; a.appendChild(r); });
  if (!hg.ships.length) a.appendChild(h('p', 'dim', 'Других кораблей здесь нет'));
  b.innerHTML = '<h3>Трюм: ' + esc(p.def.n) + ' (' + Math.round(E.cargoVol(p.cargo)) + '/' + Math.round(p.st.cg) + ' м³)</h3>';
  const ck = Object.keys(p.cargo);
  if (!ck.length) b.appendChild(h('p', 'dim', 'Пусто'));
  ck.forEach(k => { const r = h('div', 'mrow2', '<span>' + esc(UI.itemName(k)) + '</span><em>' + E.fmt(Math.floor(p.cargo[k])) + '</em><small>в ангар</small>'); r.onclick = () => { hg.items[k] = (hg.items[k] || 0) + p.cargo[k]; delete p.cargo[k]; UI.renderStation(); }; b.appendChild(r); });
  const all = h('button', '', 'Выгрузить всё'); all.onclick = () => { for (const k in p.cargo) { hg.items[k] = (hg.items[k] || 0) + p.cargo[k]; delete p.cargo[k]; } UI.renderStation(); }; b.appendChild(all);
  if (G.P.home !== st.id) { const hb = h('button', '', 'Сделать домашней станцией'); hb.onclick = () => { G.P.home = st.id; G.msg('Домашняя станция изменена'); }; b.appendChild(hb); }
};
UI.tInd = function (c, st) {
  const a = h('div', 'mlist'), b = h('div', 'mdet'); c.appendChild(a); c.appendChild(b);
  const recs = E.RECIPES.map((r, i) => [r, i]).filter(([r]) => st.kinds.indexOf(r[2]) >= 0);
  if (!recs.length) a.appendChild(h('p', 'dim', 'На этой станции нет цехов'));
  recs.forEach(function ([r, ri]) {
    const maxN = Math.floor(Math.min(...Object.keys(r[3]).map(k => have(k) / r[3][k])));
    const row = h('div', 'mrow2' + (UI.mSel === ri ? ' sel' : ''), '<span>' + esc(r[1]) + '</span><em>' + (maxN > 0 ? '×' + maxN : '') + '</em><small>' + Object.keys(r[3]).map(k => E.gName(k) + ' ' + r[3][k]).join(', ') + ' → ' + Object.keys(r[4]).map(k => E.gName(k) + ' ' + r[4][k]).join(', ') + '</small>');
    row.onclick = () => { UI.mSel = ri; UI.renderStation(); };
    a.appendChild(row);
  });
  if (typeof UI.mSel === 'number' && E.RECIPES[UI.mSel] && st.kinds.indexOf(E.RECIPES[UI.mSel][2]) >= 0) {
    const r = E.RECIPES[UI.mSel], ri = UI.mSel;
    const maxN = Math.floor(Math.min(...Object.keys(r[3]).map(k => have(k) / r[3][k])));
    let outV = 0; for (const k in r[4]) outV += r[4][k] * E.gBase(k);
    b.innerHTML = '<h3>' + esc(r[1]) + '</h3><p>Время: ' + (r[5] * 0.5) + ' с за партию · пошлина 3% от стоимости продукции</p><p>Можно запустить: ' + maxN + '</p>';
    const row = h('div', 'brow');
    [1, 10, 100, 'max'].forEach(n => { const bt = h('button', n === 'max' ? 'hi' : '', n === 'max' ? 'Максимум' : '×' + n); bt.onclick = () => { const q = n === 'max' ? maxN : Math.min(n, maxN); if (q <= 0) return G.msg('Не хватает сырья'); const fee = Math.round(outV * q * 0.03); if (G.P.cr < fee) return G.msg('Не хватает на пошлину'); G.P.cr -= fee; for (const k in r[3]) take(k, r[3][k] * q); G.jobs.push({ st: st.id, ri: ri, n: q, end: G.time + r[5] * 0.5 * Math.min(q, 40) }); G.msg('Запущено: ' + r[1] + ' ×' + q); UI.renderStation(); }; row.appendChild(bt); });
    b.appendChild(row);
  } else b.innerHTML = '<p class="dim">Выберите рецепт. Переработка: руда → минералы. Завод: минералы → компоненты. Верфь: компоненты → корпуса кораблей и станционные каркасы.</p>';
  const jobs = G.jobs.filter(j => j.st === st.id);
  b.appendChild(h('div', 'mcat', 'Задания (' + G.jobs.length + ' всего)'));
  jobs.forEach(j => b.appendChild(h('p', '', esc(E.RECIPES[j.ri][1]) + ' ×' + j.n + ' — ' + Math.max(0, Math.ceil(j.end - G.time)) + ' с')));
};
UI.tRepair = function (c, st) {
  const p = G.p, cost = Math.round(((p.st.ar - p.ar) * 1.2 + (p.st.hu - p.hu) * 2.5) * (1 + p.def.cls * 0.3));
  c.appendChild(h('div', 'mdet', '<h3>Ремонт</h3><p>Щит ' + Math.round(p.sh / p.st.sh * 100) + '% · броня ' + Math.round(p.ar / p.st.ar * 100) + '% · корпус ' + Math.round(p.hu / p.st.hu * 100) + '%</p><p>Стоимость: ' + E.fmt(cost) + ' кр</p>'));
  const b = h('button', 'hi', 'Отремонтировать'); b.onclick = () => { if (G.P.cr < cost) return G.msg('Не хватает кредитов'); G.P.cr -= cost; p.sh = p.st.sh; p.ar = p.st.ar; p.hu = p.st.hu; p.cap = p.st.cap; G.syncShip(); UI.renderStation(); };
  c.firstChild.appendChild(b);
  p.sh = p.st.sh; p.cap = p.st.cap;
};
UI.tNews = function (c) {
  const d = h('div', 'mdet wide', '<h3>Новости сектора</h3>' + G.eco.news.map(n => '<p>' + esc(n.txt) + '</p>').join(''));
  d.innerHTML += '<p class="dim">Война: Конклав ' + Math.round(G.eco.war[0] * 100) + '% · Доминион ' + Math.round(G.eco.war[1] * 100) + '%. Чем выше интенсивность, тем больше армия скупает ракет, кристаллов и корпусов.</p>';
  c.appendChild(d);
};

// ---------- Карта ----------
UI.openMap = function () {
  const m = $('map'); m.classList.remove('hide');
  const cv = $('mapCv'), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const W = m.clientWidth, H = m.clientHeight - m.querySelector('.ph').offsetHeight - 30;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sys = G.W.systems.filter(s => !s.wh || G.P.visited[s.id]);
  const minX = 30, maxX = 970, minY = 10, maxY = 580;
  const sx = x => 20 + (x - minX) / (maxX - minX) * (W - 40), sy = y => 50 + (y - minY) / (maxY - minY) * (H - 110);
  UI.mapSel = UI.mapSel != null ? UI.mapSel : G.sys.id;
  const draw = () => {
    g.fillStyle = '#04070d'; g.fillRect(0, 0, W, H);
    // территории
    for (const s of sys) { if (s.fac < 0 && s.fac !== -1) continue; const col = s.fac === -1 ? 'rgba(255,120,40,.07)' : R2(s.fac); g.fillStyle = col; g.beginPath(); g.arc(sx(s.mx), sy(s.my), 46, 0, 7); g.fill(); }
    g.lineWidth = 1.5;
    for (const s of sys) for (const j of s.links) if (j > s.id) { const t = G.W.systems[j]; const onR = (G.route.indexOf(j) >= 0 || j === G.sys.id) && (G.route.indexOf(s.id) >= 0 || s.id === G.sys.id); g.strokeStyle = onR ? '#f5d442' : 'rgba(140,170,200,.35)'; g.beginPath(); g.moveTo(sx(s.mx), sy(s.my)); g.lineTo(sx(t.mx), sy(t.my)); g.stroke(); }
    for (const s of sys) {
      const x = sx(s.mx), y = sy(s.my);
      g.fillStyle = E.secColor(s.sec); g.beginPath(); g.arc(x, y, s.id === G.sys.id ? 7 : 5, 0, 7); g.fill();
      if (s.id === G.sys.id) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 11, 0, 7); g.stroke(); }
      if (s.id === UI.mapSel) { g.strokeStyle = '#f5d442'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 14, 0, 7); g.stroke(); }
      g.fillStyle = '#cfe0f0'; g.font = '11px sans-serif'; g.textAlign = 'center'; g.fillText(s.n, x, y - 10);
      if (s.stations.length) { g.fillStyle = '#8fa8c0'; g.font = '9px sans-serif'; g.fillText('⬢'.repeat(s.stations.length), x, y + 16); }
    }
    g.textAlign = 'left'; g.font = '10px sans-serif';
    [['Конклав', '#5aa0e8'], ['Доминион', '#d8452f'], ['Гильдия', '#f2c230'], ['Фронт', '#f09030'], ['Пираты', '#c02020']].forEach((l, i) => { g.fillStyle = l[1]; g.fillRect(12, H - 18 - i * 14, 8, 8); g.fillStyle = '#aab'; g.fillText(l[0], 24, H - 10 - i * 14); });
    const s = G.W.systems[UI.mapSel];
    const st = s.stations.map(x => x.short).join(', ') || 'нет станций';
    const fac = s.fac >= 0 ? E.FACTIONS[s.fac].n : s.fac === -1 ? 'Спорная зона (война)' : s.fac === -2 ? 'Ржавые Вороны' : 'Неизвестно';
    $('mapInfo').innerHTML = '<b>' + esc(s.n) + '</b> <span style="color:' + E.secColor(s.sec) + '">' + s.sec.toFixed(1) + '</span> · ' + esc(fac) + ' · ' + esc(st) + (s.id !== G.sys.id && !s.wh ? ' · ' + G.W.jumps[G.sys.id][s.id] + ' пр.' : '');
  };
  draw();
  cv.onclick = ev => { const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top; let best = null, bd = 30; for (const s of sys) { const d = Math.hypot(sx(s.mx) - x, sy(s.my) - y); if (d < bd) { bd = d; best = s; } } if (best) { UI.mapSel = best.id; draw(); } };
  $('mapRoute').onclick = () => { if (UI.mapSel === G.sys.id) return; if (G.setRoute(UI.mapSel)) { G.msg('Маршрут: ' + G.route.length + ' прыжков'); draw(); } };
  $('mapAuto').onclick = () => { if (!G.route.length) return G.msg('Сначала проложите маршрут'); G.auto = true; m.classList.add('hide'); if (G.docked) G.undock(); };
  $('mapClr').onclick = () => { G.route = []; G.auto = false; draw(); };
  $('mapX').onclick = () => m.classList.add('hide');
};
function R2(f) { return ['rgba(90,160,232,.10)', 'rgba(216,69,47,.10)', 'rgba(242,194,48,.10)'][f]; }

// ---------- Скан ----------
UI.openScan = function () {
  const m = $('scan'); m.classList.remove('hide');
  const render = () => {
    const sigs = G.W.sigs.filter(s => s.sys === G.sys.id);
    const box = $('scanL'); box.innerHTML = '';
    if (!sigs.length) box.appendChild(h('p', 'dim', 'Сигнатур в секторе не обнаружено. Они появляются со временем — вормхолы живут ограниченное время.'));
    sigs.forEach(s => {
      const known = s.str >= 25, done = s.str >= 100;
      const r = h('div', 'mrow2', '<span>' + s.code + ' · ' + (known ? E.SIG_NAMES[s.kind] : 'Неизвестно') + '</span><em style="color:' + (done ? '#7dffa0' : '#f5d442') + '">' + Math.floor(s.str) + '%</em><small>' + (done ? 'тап — варп' : 'сканируйте') + '</small>');
      if (done) r.onclick = () => { const o = G.objs.find(x => x.sigId === s.id); if (o) { G.sel = o; UI.selChanged(); m.classList.add('hide'); G.warpTo(o); } };
      box.appendChild(r);
    });
    $('scanS').textContent = 'Сила сканера: ' + Math.round(G.p.st.scan * 100) + '%' + (UI.scanning ? ' · идёт скан…' : '');
  };
  render();
  $('scanGo').onclick = () => { if (UI.scanning || G.docked) return; UI.scanning = true; render(); setTimeout(() => { UI.scanning = false; const n = G.scanTick(); if (!n) G.msg('Нечего сканировать'); if (!m.classList.contains('hide')) render(); }, 4000); };
  $('scanX').onclick = () => m.classList.add('hide');
};

// ---------- Стартовый экран ----------
UI.start = function () {
  const s = $('start'); s.classList.remove('hide');
  const box = $('facs'); box.innerHTML = '';
  E.FACTIONS.forEach(function (f, i) {
    const d = h('div', 'fac', '<canvas width="96" height="96"></canvas><b style="color:' + f.c1 + '">' + esc(f.n) + '</b><p>' + esc(f.d) + '</p><small>Старт: ' + esc(E.ship(['0.0.0', '1.0.0', '2.0.0'][i]).n) + (i === 2 ? ' + больше кредитов' : '') + '</small>');
    const g = d.querySelector('canvas').getContext('2d'); g.translate(48, 48); g.rotate(-Math.PI / 2); g.drawImage(E.R.shipSprite(f.tree[i === 2 ? 3 : 2][0], f), -44, -44, 88, 88);
    d.onclick = () => { s.classList.add('hide'); G.newGame(i); UI.rebuildMods(); };
    box.appendChild(d);
  });
  if (G.hasSave()) { const b = $('cont'); b.classList.remove('hide'); b.onclick = () => { s.classList.add('hide'); G.load(); UI.rebuildMods(); if (!G.docked) UI.showHUD(true); }; }
};

})(EO);
