// Главное меню, настройки, обучение, древо кораблей, график цен
(function (E) {
'use strict';
const G = E.G, UI = E.UI, M = E.MENU = {};
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const h = (t, c, html) => { const e = document.createElement(t); if (c) e.className = c; if (html != null) e.innerHTML = html; return e; };

// ---------- Настройки ----------
E.CFG = { mus: 0.6, sfx: 0.8, q: 1, tut: 1 };
const NS = () => window.NativeSys && typeof window.NativeSys.saveCfg === 'function' ? window.NativeSys : null;
try { const n = NS(); const t = n && n.loadCfg(); if (t) Object.assign(E.CFG, JSON.parse(t)); } catch (e) {}
M.saveCfg = function () { try { const n = NS(); if (n) n.saveCfg(JSON.stringify(E.CFG)); } catch (e) {} };
M.applyQuality = function () { E.V.resize(); };
M.settings = function (back) {
  const C = E.CFG;
  UI.modal('<h3>Настройки</h3>' +
    '<div class="set"><span>Музыка</span><input type="range" id="sMus" min="0" max="100" value="' + Math.round(C.mus * 100) + '"></div>' +
    '<div class="set"><span>Звуки</span><input type="range" id="sSfx" min="0" max="100" value="' + Math.round(C.sfx * 100) + '"></div>' +
    '<div class="set"><span>Графика</span><div class="tabs" id="sQ"><b data-q="0">Экономичная</b><b data-q="1">Чёткая</b></div></div>' +
    '<div class="set"><span>Обучение</span><div class="tabs" id="sT"><b data-t="1">Предлагать</b><b data-t="0">Не предлагать</b></div></div>' +
    '<p class="dim"><small>Экономичная графика рисует в родном разрешении экрана — меньше нагрузка и нагрев.</small></p>',
    back ? [['Назад', back]] : []);
  const mark = () => {
    document.querySelectorAll('#sQ b').forEach(b => b.classList.toggle('on', +b.dataset.q === C.q));
    document.querySelectorAll('#sT b').forEach(b => b.classList.toggle('on', +b.dataset.t === C.tut));
  };
  mark();
  $('sMus').oninput = e => { C.mus = e.target.value / 100; if (E.AU) E.AU.vol(); };
  $('sSfx').oninput = e => { C.sfx = e.target.value / 100; if (E.AU) { E.AU.vol(); E.AU.sfx('click'); } };
  $('sMus').onchange = $('sSfx').onchange = M.saveCfg;
  document.querySelectorAll('#sQ b').forEach(b => b.onclick = () => { C.q = +b.dataset.q; mark(); M.applyQuality(); M.saveCfg(); });
  document.querySelectorAll('#sT b').forEach(b => b.onclick = () => { C.tut = +b.dataset.t; mark(); M.saveCfg(); });
};

// ---------- Фон главного меню (дешёвый: один фон + 3 слоя звёзд) ----------
let mcv, mg, mbg, stars, mOn = false, mt = 0, mLast = 0;
function menuBg() {
  mcv = $('menuCv'); const W = window.innerWidth, H = window.innerHeight;
  mcv.width = W; mcv.height = H; mg = mcv.getContext('2d', { alpha: false });
  mbg = E.R.makeBackdrop({ id: 11, fac: 0, wh: false }, W, H);
  const rnd = E.rng(99); stars = [];
  for (let i = 0; i < 120; i++) stars.push([rnd() * W, rnd() * H, 1 + Math.floor(rnd() * 3), 0.3 + rnd() * 0.7]);
}
function menuFrame(now) {
  if (!mOn) return;
  requestAnimationFrame(menuFrame);
  if (now - mLast < 33) return; // ~30 кадров/с хватает
  const dt = Math.min(0.1, (now - mLast) / 1000); mLast = now; mt += dt;
  const W = mcv.width, H = mcv.height;
  mg.drawImage(mbg, 0, 0);
  // планета на горизонте
  const pr = Math.max(W, H) * 0.9;
  mg.drawImage(E.R.planetSprite(205), W * 0.62 - pr, H * 1.05 - pr * 0.25, pr * 2, pr * 2);
  mg.strokeStyle = 'rgba(140,200,255,0.35)'; mg.lineWidth = 2;
  mg.beginPath(); mg.arc(W * 0.62, H * 1.05 + pr * 0.75, pr, Math.PI * 1.1, Math.PI * 1.9); mg.stroke();
  for (const s of stars) {
    s[0] -= s[2] * dt * 4; if (s[0] < 0) s[0] += W;
    mg.fillStyle = 'rgba(255,255,255,' + (s[3] * (0.75 + 0.25 * Math.sin(mt * 1.3 + s[1]))) + ')';
    mg.fillRect(s[0], s[1], s[2] > 2 ? 2 : 1, s[2] > 2 ? 2 : 1);
  }
  // медленно проходящий корабль
  const k = (mt * 0.025) % 1, sx = -60 + k * (W + 120), sy = H * 0.32 + Math.sin(k * 3) * 20;
  mg.save(); mg.translate(sx, sy); mg.drawImage(E.R.shipSprite(E.ship('0.3.0'), E.FACTIONS[0]), -18, -18, 36, 36); mg.restore();
}
M.show = function () {
  const s = $('start'); s.classList.remove('hide');
  $('menuM').classList.remove('hide'); $('menuF').classList.add('hide');
  UI.showHUD(false); $('top').style.visibility = 'hidden';
  $('station').classList.add('hide');
  menuBg(); mOn = true; requestAnimationFrame(menuFrame);
  const canCont = G.started || G.hasSave();
  $('mCont').classList.toggle('hide', !canCont);
  if (E.AU) E.AU.state('menu');
};
M.hide = function () { $('start').classList.add('hide'); mOn = false; $('top').style.visibility = 'visible'; };

M.factions = function () {
  $('menuM').classList.add('hide'); $('menuF').classList.remove('hide');
  const box = $('facs'); box.innerHTML = '';
  E.FACTIONS.forEach(function (f, i) {
    const d = h('div', 'fac', '<canvas width="96" height="96"></canvas><b style="color:' + f.c1 + '">' + esc(f.n) + '</b><p>' + esc(f.d) + '</p><small>Старт: ' + esc(E.ship(['0.0.0', '1.0.0', '2.0.0'][i]).n) + (i === 2 ? ' + больше кредитов' : '') + '</small>');
    const g = d.querySelector('canvas').getContext('2d'); g.translate(48, 48); g.rotate(-Math.PI / 2); g.drawImage(E.R.shipSprite(f.tree[i === 2 ? 3 : 2][0], f), -44, -44, 88, 88);
    d.onclick = () => {
      const go = () => { M.hide(); G.newGame(i); UI.rebuildMods(); if (E.CFG.tut) M.tutorial(0, true); };
      if (G.started || G.hasSave()) UI.modal('<h3>Новая капсула</h3><p>Текущий прогресс будет заменён новой игрой. Продолжить?</p>', [['Начать заново', go]]);
      else go();
    };
    box.appendChild(d);
  });
};

M.init = function () {
  M.applyQuality();
  $('mNew').onclick = M.factions;
  $('mBack').onclick = () => { $('menuF').classList.add('hide'); $('menuM').classList.remove('hide'); };
  $('mSet').onclick = () => M.settings();
  $('mTut').onclick = () => M.tutorial(0, false);
  $('mExit').onclick = () => {
    try { if (G.started) G.save(); } catch (e) {}
    const n = NS(); if (n && n.exit) n.exit();
    else UI.modal('<h3>Выход</h3><p>В браузере просто закройте вкладку.</p>');
  };
  $('mCont').onclick = () => {
    if (!G.started) { G.load(); UI.rebuildMods(); }
    M.hide();
    if (G.docked) UI.openStation(G.docked); else UI.showHUD(true);
  };
  $('btnTree').onclick = () => M.tree(G.P ? G.P.fac : 0);
  $('treeX').onclick = () => $('tree').classList.add('hide');
  $('chartX').onclick = () => $('chart').classList.add('hide');
  // В игровое меню: настройки, обучение, выход в главное меню
  const om = UI.openMenu;
  UI.openMenu = function () {
    om();
    const b = $('modalB'), close = b.lastChild;
    [['Настройки', () => M.settings()], ['Обучение', () => M.tutorial(0, false)], ['Главное меню', () => { try { G.save(); } catch (e) {} M.show(); }]].forEach(([t, fn]) => {
      const x = h('button', '', t); x.onclick = () => { $('modal').classList.add('hide'); fn(); }; b.insertBefore(x, close);
    });
  };
  M.show();
};

// ---------- Обучение ----------
const TUT = [
  ['Добро пожаловать, капсулёр', '<p>Это одиночная песочница: живая экономика, две воюющие фракции и нейтральная шахтёрская гильдия. Всё, что продаётся на рынках, кто-то добыл, переработал и привёз.</p><p>Обучение короткое — 9 страниц. Его всегда можно открыть снова в меню <b>☰</b> или в главном меню.</p>'],
  ['Управление', '<p><b>Тап</b> по объекту — выбрать. Корабли и астероиды при тапе сразу начинают захватываться (пару секунд).</p><p><b>Двойной тап</b> по пустому месту — лететь туда.</p><p><b>Щипок</b> или кнопки <b>+ / −</b> — масштаб. <b>Тап в центр полукруга HUD</b> — стоп.</p><p>Кнопка <b>Обзор</b> — список объектов в системе с вкладками: корабли, навигация, астероиды.</p>'],
  ['HUD и энергия', '<p>Полукруг внизу — три слоя защиты: <b>щит</b> (внешняя дуга), <b>броня</b>, <b>корпус</b>. Корпус на нуле — корабль потерян.</p><p>Жёлтые ячейки внутри — <b>конденсатор</b>. Его тратят модули, лазеры, варп. Если энергия кончится, модули выключатся.</p><p>Справа — <b>модули</b>: верхний ряд (high) — орудия и буры, средний (mid) — щиты, ускорители, сканеры, нижний (low) — броня и усилители. Зелёная заливка — цикл модуля.</p>'],
  ['Бой', '<p>Захватите цель, сделайте её активной (иконки целей сверху), выберите приказ: <b>подлететь</b>, <b>орбита</b> или <b>держать дистанцию</b>.</p><p><b>Огонь</b> включает все орудия. Ракеты Конклава бьют далеко, лазеры Доминиона — быстро и точно вблизи. Малый корабль на быстрой орбите получает меньше урона от крупных.</p><p>Красные в обзоре — враги. В опасных системах (безопасность ниже 0.5) пираты нападают сами.</p>'],
  ['Добыча руды', '<p>1. Прилетите в астероидный пояс (варп из обзора, вкладка навигации).</p><p>2. Включите <b>Сканер руды (СР)</b> в среднем ряду — он покажет запас и примерную стоимость астероидов в радиусе 30 км.</p><p>3. Тапните выгодный астероид — он захватится, как корабль. Название показывает тип руды.</p><p>4. <b>Подлетите</b> на дистанцию бура и нажмите <b>Огонь</b> — буры работают по активной цели.</p><p>5. Трюм полон — док на станции и <b>Продать всё</b>. Дороже всего руду берут перерабатывающие комплексы.</p>'],
  ['Перелёты', '<p><b>Варп</b> — к объектам дальше 150 км. Корабль сначала разгоняется. Глушитель врага блокирует варп.</p><p><b>Врата</b> — прыжок в соседнюю систему. <b>Карта</b> — маршрут и автопилот: выберите систему и нажмите «Автопилот».</p><p>Цвет числа безопасности: зелёный — патрули защищают, жёлтый — пираты, красный — фронт и беззаконие.</p><p><b>Скан</b> находит скрытые сигнатуры: вормхолы, скрытые пояса, пиратские тайники.</p>'],
  ['Станция', '<p><b>Рынок</b> — цены зависят от запасов. Кнопка <b>График</b> показывает историю цены за 3 часа и где выгоднее продать.</p><p><b>Корабли</b> — купить готовый или собрать из своих корпусов (корпус без модулей). <b>Фиттинг</b> — поставить модули.</p><p><b>Производство</b> — переработка руды и сборка, если на станции есть нужный цех. <b>Ремонт</b> и <b>Новости</b> — события, которые двигают цены.</p><p>Кнопка <b>Древо</b> сверху — все корабли всех фракций по классам.</p>'],
  ['Смерть и риск', '<p>Потеряв корабль, вы очнётесь в капсуле на ближайшей станции своей фракции со стартовым кораблём. Груз и корабль останутся в обломках.</p><p>Не возите в опасные системы больше, чем готовы потерять. Сохранение — автоматическое.</p>'],
  ['Карьерная лестница', '<p><b>Шахтёр.</b> Кирка → баржа (Пласт, Жила) → эксгуматор Магма. Ищите дорогую руду сканером, продавайте на переработку. Скрытые пояса из скана богаче.</p><p><b>Торговец.</b> Следите за графиками и новостями: война, неурожай, забастовки поднимают цены. Покупайте дёшево, везите туда, где дорого. Грузовые корабли Гильдии — ваш путь.</p><p><b>Охотник за наградами.</b> Пираты в жёлтых системах дают кредиты за убийство и лут.</p><p><b>Военный.</b> Сражайтесь на фронте за свою фракцию — растёт репутация и доступ к крупным кораблям.</p><p><b>Исследователь.</b> Вормхолы ведут в опасные карманы с ценной добычей и стражами.</p><p><b>Промышленник.</b> Перерабатывайте руду, производите корпуса и модули, собирайте корабли сами — дешевле, чем покупать.</p><p>Цель — от фрегата до линкора. Удачи в пустоте.</p>'],
];
M.tutorial = function (i, first) {
  const t = TUT[i], btns = [];
  if (i > 0) btns.push(['Назад', () => M.tutorial(i - 1, first)]);
  if (i < TUT.length - 1) btns.push(['Далее', () => M.tutorial(i + 1, first)]);
  UI.modal('<div class="tut"><h3>' + t[0] + ' <small class="dim">' + (i + 1) + '/' + TUT.length + '</small></h3>' + t[1] + '</div>', btns);
  const b = $('modalB'); b.lastChild.textContent = i === TUT.length - 1 ? 'Готово' : (first ? 'Пропустить' : 'Закрыть');
  if (i < TUT.length - 1) b.children[b.children.length - 2].classList.add('hi');
};

// ---------- Древо кораблей ----------
M.tree = function (fi) {
  $('tree').classList.remove('hide');
  const tabs = $('treeF'); tabs.innerHTML = '';
  E.FACTIONS.forEach((f, i) => { const b = h('b', i === fi ? 'on' : '', esc(f.n)); b.style.color = f.c1; b.onclick = () => M.tree(i); tabs.appendChild(b); });
  const f = E.FACTIONS[fi], L = $('treeL'); L.innerHTML = '';
  f.tree.forEach(function (list) {
    const row = h('div', 'trow'); row.appendChild(h('h4', '', esc(E.clsName(list[0]))));
    const cells = h('div', 'tcells');
    list.forEach(function (def) {
      const c = h('div', 'tc', '<canvas width="64" height="64"></canvas><div><b>' + esc(def.n) + '</b><span class="dim">щит ' + def.sh + ' · броня ' + def.ar + '<br>' + def.v + ' м/с</span></div>');
      const g = c.querySelector('canvas').getContext('2d'); g.translate(32, 32); g.rotate(-Math.PI / 2); g.drawImage(E.R.shipSprite(def, f), -30, -30, 60, 60);
      c.onclick = () => M.shipCard(def);
      cells.appendChild(c);
    });
    row.appendChild(cells); L.appendChild(row);
  });
};
M.shipCard = function (def) {
  const f = E.FACTIONS[def.fac], ids = E.autoFit(def), st = E.fit(def, ids), su = E.fitSummary(st);
  const where = G.W ? G.W.stations.filter(s => UI.shipsFor(s).indexOf(def) >= 0) : [];
  const near = G.sys ? where.map(s => ({ s, j: G.W.jumps[G.sys.id][s.sys] })).sort((a, b) => a.j - b.j).slice(0, 4) : [];
  UI.modal('<h3 style="color:' + f.c1 + '">' + esc(def.n) + '</h3><p class="dim">' + esc(f.n) + ' · ' + esc(E.clsName(def)) + ' · слоты ' + def.sl.join('/') + '</p><p>' + esc(def.d) + '</p>' +
    UI.statTable(st, su) + '<p class="dim">С базовым фитом. Корпус: ' + esc(E.gName(def.hull)) + ' ×' + def.hullQ + '</p>' +
    (near.length ? '<p><small>Продаётся: ' + near.map(r => esc(r.s.short) + ' — ' + esc(G.W.systems[r.s.sys].n) + ' (' + r.j + ' пр.)').join(', ') + '</small></p>' : ''));
};

// ---------- График цен ----------
M.chart = function (st, gi, range) {
  range = range || 'L';
  $('chart').classList.remove('hide');
  const gd = E.GOODS[gi];
  $('chartN').textContent = gd[1] + ' — ' + G.W.systems[st.sys].n;
  document.querySelectorAll('#chartT b').forEach(b => { b.classList.toggle('on', b.dataset.r === range); b.onclick = () => M.chart(st, gi, b.dataset.r); });
  const data = (range === 'L' ? (st.histL && st.histL[gi]) : st.hist[gi]) || [];
  const cv = $('chartCv'), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const W = cv.clientWidth || 600, H = cv.clientHeight || 220;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#060c16'; g.fillRect(0, 0, W, H);
  const base = gd[2], pad = 40;
  if (data.length < 2) { g.fillStyle = '#8aa0b6'; g.font = '13px sans-serif'; g.fillText('История ещё копится — загляните позже', 20, H / 2); $('chartI').innerHTML = ''; return; }
  let mn = Math.min(base, ...data), mx = Math.max(base, ...data); if (mx - mn < base * 0.05) { mx += base * 0.03; mn -= base * 0.03; }
  const X = i => pad + i / (data.length - 1) * (W - pad - 8), Y = v => 8 + (1 - (v - mn) / (mx - mn)) * (H - 28);
  g.strokeStyle = 'rgba(255,255,255,0.07)'; g.fillStyle = '#8aa0b6'; g.font = '10px sans-serif'; g.lineWidth = 1;
  g.beginPath();
  for (let k = 0; k <= 4; k++) { const v = mn + (mx - mn) * k / 4, y = Y(v); g.moveTo(pad, y); g.lineTo(W - 8, y); g.fillText(v < 10 ? v.toFixed(1) : Math.round(v), 2, y + 3); }
  g.stroke();
  g.setLineDash([5, 4]); g.strokeStyle = 'rgba(245,212,66,0.6)'; g.beginPath(); g.moveTo(pad, Y(base)); g.lineTo(W - 8, Y(base)); g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#6ec8ff'; g.lineWidth = 2; g.beginPath(); data.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke();
  const span = range === 'L' ? '3 ч' : '30 мин';
  g.fillStyle = '#8aa0b6'; g.fillText('−' + span, pad, H - 4); g.fillText('сейчас', W - 44, H - 4);
  const avg = data.reduce((a, b) => a + b, 0) / data.length, cur = data[data.length - 1], first = data[0];
  const ch = (cur - first) / first * 100;
  const r1 = v => Math.round(v * 10) / 10;
  let html = 'Сейчас <b>' + r1(cur) + '</b> · мин ' + r1(Math.min(...data)) + ' · макс ' + r1(Math.max(...data)) + ' · среднее ' + r1(avg) + ' · база ' + base + ' (жёлтый пунктир) · за ' + span + ': <b style="color:' + (ch >= 0 ? '#7dffa0' : '#ff7060') + '">' + (ch >= 0 ? '+' : '') + ch.toFixed(1) + '%</b>';
  if (G.W && G.sys) {
    const rows = G.W.stations.filter(s => s !== st && G.W.jumps[G.sys.id][s.sys] <= 10).map(s => ({ s, j: G.W.jumps[G.sys.id][s.sys], p: E.price(s, gi) })).sort((a, b) => b.p - a.p);
    if (rows.length) html += '<br>Дороже всего: ' + rows.slice(0, 3).map(r => esc(G.W.systems[r.s.sys].n) + ' (' + esc(r.s.short) + ') ' + r1(r.p) + ', ' + r.j + ' пр.').join('; ') + '<br>Дешевле всего: ' + rows.slice(-3).reverse().map(r => esc(G.W.systems[r.s.sys].n) + ' (' + esc(r.s.short) + ') ' + r1(r.p) + ', ' + r.j + ' пр.').join('; ');
  }
  $('chartI').innerHTML = html;
};

})(EO);
