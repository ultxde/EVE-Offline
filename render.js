// ЭХО ПУСТОТЫ — отрисовка: процедурные спрайты кораблей и станций, космос, эффекты, HUD-полукруг
(function (E) {
'use strict';
const R = {};
E.R = R;
const SPR = {};

function hexA(h, a) { const n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
R.hexA = hexA;
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// ---------- Спрайт корабля: форма зависит от фракции-конструктора, краска — от владельца ----------
R.shipSprite = function (def, paint) {
  const key = def.key + '|' + paint.c1;
  if (SPR[key]) return SPR[key];
  const S = 128, c = mk(S, S), g = c.getContext('2d'), rnd = E.rng(def.fac * 1000 + def.cls * 37 + def.idx * 7 + 1);
  g.translate(S / 2, S / 2);
  const L = 54, c1 = paint.c1, c2 = paint.c2, c3 = paint.c3;
  g.lineJoin = 'round';
  const poly = (pts, fill, stroke, lw) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 2; g.stroke(); } };
  const mirror = pts => pts.concat(pts.slice().reverse().map(p => [p[0], -p[1]]));
  const eng = (x, y, r) => { const gr = g.createRadialGradient(x, y, 0, x, y, r * 2.2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, def.fac === 1 ? '#ffb060' : def.fac === 2 ? '#ffe070' : '#8fd0ff'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 2.2, 0, 7); g.fill(); };
  const cls = def.cls, ind = def.ind;
  if (def.fac === 0) { // Конклав: угловатые симметричные клинья, белые панели
    const wl = 0.45 + cls * 0.08 + rnd() * 0.1, wb = -0.2 - rnd() * 0.3;
    const hull = mirror([[L, 0], [L * 0.35, L * 0.12], [L * 0.1, L * wl], [-L * 0.15, L * (wl + 0.05)], [-L * 0.35, L * 0.2], [-L * 0.7, L * 0.22], [-L * 0.8, L * 0.08]]);
    poly(hull, c1, c3, 3);
    poly(mirror([[L * 0.7, 0], [L * 0.2, L * 0.08], [-L * 0.5, L * 0.1], [-L * 0.6, 0.01]]), c2, null);
    poly(mirror([[L * 0.05, L * 0.18], [-L * 0.1, L * (wl - 0.05)], [-L * 0.25, L * 0.2]]), c2, null);
    if (cls >= 2) for (let k = 0; k < cls - 1; k++) poly(mirror([[L * (0.1 - k * 0.25), L * 0.26], [L * (-0.05 - k * 0.25), L * (0.5 + wb * 0.2)], [L * (-0.15 - k * 0.25), L * 0.26]]), c3, c2, 1);
    g.fillStyle = '#bfe6ff'; g.beginPath(); g.ellipse(L * 0.35, 0, L * 0.12, L * 0.05, 0, 0, 7); g.fill();
    eng(-L * 0.8, L * 0.12, 4 + cls); eng(-L * 0.8, -L * 0.12, 4 + cls);
  } else if (def.fac === 1) { // Доминион: длинные хищные полумесяцы, бронзовые полосы
    const sw = 0.3 + rnd() * 0.25 + cls * 0.05;
    const hull = mirror([[L * 1.05, 0], [L * 0.5, L * 0.07], [L * 0.0, L * 0.12], [-L * 0.4, L * (0.2 + sw)], [-L * 0.55, L * (0.25 + sw)], [-L * 0.45, L * 0.12], [-L * 0.85, L * 0.1]]);
    poly(hull, c1, c3, 3);
    g.strokeStyle = c2; g.lineWidth = 3; g.beginPath(); g.moveTo(L * 0.9, 0); g.lineTo(-L * 0.6, 0); g.stroke();
    g.lineWidth = 2; for (const s of [1, -1]) { g.beginPath(); g.moveTo(L * 0.3, s * L * 0.06); g.quadraticCurveTo(-L * 0.1, s * L * 0.2, -L * 0.42, s * L * (0.18 + sw)); g.stroke(); }
    if (cls >= 2) for (let k = 0; k < cls; k++) { g.fillStyle = c2; g.fillRect(-L * 0.3 - k * L * 0.12, -L * 0.04, L * 0.06, L * 0.08); }
    g.fillStyle = '#ffd9a0'; g.beginPath(); g.ellipse(L * 0.55, 0, L * 0.1, L * 0.035, 0, 0, 7); g.fill();
    eng(-L * 0.85, 0, 5 + cls);
  } else { // Гильдия: массивные блоки, жёлто-чёрная разметка
    const bw = 0.32 + cls * 0.04 + (ind && cls >= 3 ? 0.1 : 0);
    poly([[L * 0.7, -L * bw * 0.7], [L * 0.85, 0], [L * 0.7, L * bw * 0.7], [-L * 0.75, L * bw], [-L * 0.85, 0], [-L * 0.75, -L * bw]], c1, c2, 3);
    g.save(); g.beginPath(); g.rect(-L * 0.6, -L * bw, L * 0.35, L * bw * 2); g.clip();
    g.fillStyle = c2; for (let k = -6; k < 6; k++) { g.beginPath(); g.moveTo(-L * 0.6 + k * 10, -L); g.lineTo(-L * 0.6 + k * 10 + 5, -L); g.lineTo(-L * 0.6 + k * 10 + 25, L); g.lineTo(-L * 0.6 + k * 10 + 20, L); g.fill(); }
    g.restore();
    g.fillStyle = c3; g.fillRect(-L * 0.1, -L * bw * 0.55, L * 0.6, L * bw * 1.1);
    g.fillStyle = c1; for (let k = 0; k < 2 + cls; k++) g.fillRect(-L * 0.05 + k * L * 0.13, -L * bw * 0.4, L * 0.08, L * bw * 0.8);
    if (!ind || cls < 3) { g.fillStyle = '#ff9a2a'; g.beginPath(); g.arc(L * 0.75, 0, 4, 0, 7); g.fill(); }
    eng(-L * 0.85, L * bw * 0.5, 5); eng(-L * 0.85, -L * bw * 0.5, 5);
  }
  SPR[key] = c;
  return c;
};

R.stationSprite = function (st) {
  const key = 'st' + st.id;
  if (SPR[key]) return SPR[key];
  const S = 256, c = mk(S, S), g = c.getContext('2d'), f = st.fac >= 0 ? E.FACTIONS[st.fac] : E.PIRATE, rnd = E.rng(st.id * 97 + 5);
  g.translate(S / 2, S / 2);
  const arms = 3 + Math.floor(rnd() * 4);
  g.strokeStyle = f.c3; g.lineWidth = 10;
  for (let i = 0; i < arms; i++) { const a = i / arms * 6.283; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 110, Math.sin(a) * 110); g.stroke(); }
  g.lineWidth = 5; g.strokeStyle = f.c1;
  for (let i = 0; i < arms; i++) { const a = i / arms * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); g.lineTo(Math.cos(a) * 108, Math.sin(a) * 108); g.stroke(); g.fillStyle = f.c2; g.fillRect(Math.cos(a) * 100 - 10, Math.sin(a) * 100 - 10, 20, 20); }
  g.beginPath(); g.arc(0, 0, 78, 0, 7); g.strokeStyle = f.c1; g.lineWidth = 8; g.stroke();
  g.beginPath(); g.arc(0, 0, 78, 0, 7); g.strokeStyle = f.c3; g.lineWidth = 2; g.setLineDash([6, 8]); g.stroke(); g.setLineDash([]);
  const gr = g.createRadialGradient(0, 0, 4, 0, 0, 40); gr.addColorStop(0, f.c2); gr.addColorStop(1, f.c3);
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill();
  g.strokeStyle = f.c1; g.lineWidth = 3; g.stroke();
  for (let i = 0; i < 14; i++) { const a = rnd() * 6.283, r = 50 + rnd() * 50; g.fillStyle = rnd() < 0.5 ? '#fff6c0' : '#a8e0ff'; g.fillRect(Math.cos(a) * r, Math.sin(a) * r, 2, 2); }
  SPR[key] = c; return c;
};

R.roidSprite = function (r) {
  const key = 'r' + r.ore + (r.seed % 6);
  if (SPR[key]) return SPR[key];
  const S = 64, c = mk(S, S), g = c.getContext('2d'), rnd = E.rng(r.seed % 6 + r.ore.length * 13);
  const col = { ore_fer: ['#7a6a5a', '#a08c74'], ore_qua: ['#8c9aa8', '#c8d4e0'], ore_iri: ['#5a6a9a', '#90a8ff'], ore_nox: ['#6a3a7a', '#d070ff'] }[r.ore];
  g.translate(S / 2, S / 2); g.beginPath();
  const n = 9; for (let i = 0; i < n; i++) { const a = i / n * 6.283, rr = 20 + rnd() * 10; i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  g.closePath(); const gr = g.createLinearGradient(-20, -20, 20, 20); gr.addColorStop(0, col[1]); gr.addColorStop(1, col[0]); g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2; g.stroke();
  for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc((rnd() - 0.5) * 24, (rnd() - 0.5) * 24, 2 + rnd() * 4, 0, 7); g.fill(); }
  if (r.ore === 'ore_nox' || r.ore === 'ore_iri') for (let i = 0; i < 5; i++) { g.fillStyle = col[1]; g.fillRect((rnd() - 0.5) * 26, (rnd() - 0.5) * 26, 3, 3); }
  SPR[key] = c; return c;
};

// ---------- Фон: звёзды (кэшируются слоями) и туманность ----------
R.makeBackdrop = function (sys, w, h) {
  const c = mk(w, h), g = c.getContext('2d'), rnd = E.rng(sys.id * 131 + 7);
  const hue = sys.wh ? 280 : sys.fac === 0 ? 210 : sys.fac === 1 ? 10 : sys.fac === 2 ? 45 : sys.fac === -2 ? 340 : 25;
  g.fillStyle = '#03050a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) {
    const x = rnd() * w, y = rnd() * h, r = (0.3 + rnd() * 0.6) * Math.max(w, h);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'hsla(' + (hue + (rnd() - 0.5) * 60) + ',60%,' + (18 + rnd() * 10) + '%,0.35)'); gr.addColorStop(1, 'hsla(' + hue + ',60%,10%,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  for (let i = 0; i < w * h / 1800; i++) { const b = rnd(); g.fillStyle = 'rgba(255,255,255,' + (0.15 + b * 0.6) + ')'; g.fillRect(rnd() * w, rnd() * h, b > 0.92 ? 2 : 1, b > 0.92 ? 2 : 1); }
  return c;
};

// Кэш спрайтов звезды и планет
const BGS = {};
R.starSprite = function () {
  if (BGS.star) return BGS.star;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,250,230,0.95)'); gr.addColorStop(0.15, 'rgba(255,220,150,0.35)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return (BGS.star = c);
};
R.planetSprite = function (hue) {
  const k = 'p' + hue; if (BGS[k]) return BGS[k];
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(38, 38, 6, 64, 64, 64); gr.addColorStop(0, 'hsl(' + hue + ',35%,45%)'); gr.addColorStop(1, 'hsl(' + hue + ',40%,8%)');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, 7); g.fill(); return (BGS[k] = c);
};

// ---------- HUD: полукруг щит/броня/корпус + конденсатор ----------
R.drawHUD = function (g, p, W, H, sc, extra) {
  const cx = W / 2, cy = H - 4 * sc, Rr = 74 * sc;
  g.save();
  g.fillStyle = 'rgba(6,12,20,0.72)';
  g.beginPath(); g.arc(cx, cy, Rr + 10 * sc, Math.PI, 0); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(120,170,220,0.35)'; g.lineWidth = 1; g.stroke();
  const layers = [['sh', p.sh / p.st.sh, '#4fb4ff', Rr], ['ar', p.ar / p.st.ar, '#e8e0c8', Rr - 10 * sc], ['hu', p.hu / p.st.hu, '#e86040', Rr - 20 * sc]];
  g.lineCap = 'butt';
  for (const L of layers) {
    g.lineWidth = 7 * sc; g.strokeStyle = 'rgba(255,255,255,0.08)';
    g.beginPath(); g.arc(cx, cy, L[3], Math.PI, 0); g.stroke();
    const f = E.clamp(L[1], 0, 1);
    g.strokeStyle = f < 0.25 ? '#ff3030' : L[2];
    if (f > 0) { g.beginPath(); g.arc(cx, cy, L[3], Math.PI, Math.PI + Math.PI * f); g.stroke(); }
  }
  // конденсатор: 3 ряда по 14 ячеек; рисуется двумя путями (заполненные/пустые) вместо 42 отдельных
  const capF = p.cap / p.st.cap, N = 14, rows = 3;
  const filled = Math.round(capF * N * rows);
  g.lineWidth = 4.5 * sc;
  for (let pass = 0; pass < 2; pass++) {
    g.strokeStyle = pass ? (capF < 0.2 ? '#ff9a20' : '#f5d442') : 'rgba(245,212,66,0.13)';
    g.beginPath(); let k = 0;
    for (let r = 0; r < rows; r++) {
      const rad = Rr - 34 * sc - r * 7 * sc;
      for (let i = 0; i < N; i++, k++) {
        if ((k < filled) !== !!pass) continue;
        const a0 = Math.PI + (i / N) * Math.PI + 0.03, a1 = Math.PI + ((i + 1) / N) * Math.PI - 0.03;
        g.moveTo(cx + Math.cos(a0) * rad, cy + Math.sin(a0) * rad); g.arc(cx, cy, rad, a0, a1);
      }
    }
    g.stroke();
  }
  // скорость
  const v = Math.hypot(p.vx, p.vy), vm = E.curSpeed(p);
  g.fillStyle = '#e8f2ff'; g.font = 'bold ' + Math.round(13 * sc) + 'px sans-serif'; g.textAlign = 'center';
  g.fillText(p.warp ? 'ВАРП' : Math.round(v) + ' м/с', cx, cy - 6 * sc);
  g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(cx - 24 * sc, cy - 2 * sc, 48 * sc, 3 * sc);
  g.fillStyle = '#9fd4ff'; g.fillRect(cx - 24 * sc, cy - 2 * sc, 48 * sc * E.clamp(v / Math.max(vm, 1), 0, 1), 3 * sc);
  // проценты
  g.font = Math.round(9 * sc) + 'px sans-serif';
  g.textAlign = 'right'; g.fillStyle = '#4fb4ff'; g.fillText(Math.round(p.sh / p.st.sh * 100) + '%', cx - Rr - 13 * sc, cy - 26 * sc);
  g.fillStyle = '#e8e0c8'; g.fillText(Math.round(p.ar / p.st.ar * 100) + '%', cx - Rr - 13 * sc, cy - 15 * sc);
  g.fillStyle = '#e86040'; g.fillText(Math.round(p.hu / p.st.hu * 100) + '%', cx - Rr - 13 * sc, cy - 4 * sc);
  g.textAlign = 'left'; g.fillStyle = '#f5d442'; g.fillText(Math.round(capF * 100) + '% ⚡', cx + Rr + 13 * sc, cy - 4 * sc);
  if (extra) { g.textAlign = 'center'; g.font = 'bold ' + Math.round(11 * sc) + 'px sans-serif'; extra.forEach((t, i) => { g.fillStyle = t[1]; g.fillText(t[0], cx, cy - Rr - 16 * sc - i * 14 * sc); }); }
  g.restore();
  return { cx: cx, cy: cy, r: Rr };
};

// Мини-полукруг для захваченных целей
R.miniRings = function (g, x, y, r, t) {
  const L = [[t.sh / t.st.sh, '#4fb4ff', r], [t.ar / t.st.ar, '#e8e0c8', r - 4], [t.hu / t.st.hu, '#e86040', r - 8]];
  g.lineWidth = 3;
  for (const l of L) { g.strokeStyle = 'rgba(255,255,255,0.1)'; g.beginPath(); g.arc(x, y, l[2], Math.PI * 0.75, Math.PI * 2.25); g.stroke(); g.strokeStyle = l[1]; g.beginPath(); g.arc(x, y, l[2], Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * E.clamp(l[0], 0, 1)); g.stroke(); }
};

})(EO);
