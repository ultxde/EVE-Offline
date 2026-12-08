// ЭХО ПУСТОТЫ — отрисовка космоса и ввод
(function (E) {
'use strict';
const G = E.G, R = E.R;
const V = { W: 0, H: 0, dpr: 1, sc: 1, bg: null, tgtHits: [], hudHit: null };
E.V = V;
let cv, g;

V.init = function () {
  cv = document.getElementById('cv'); g = cv.getContext('2d', { alpha: false });
  V.resize(); window.addEventListener('resize', V.resize);
  V.input();
};
V.resize = function () {
  V.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  V.W = window.innerWidth; V.H = window.innerHeight;
  cv.width = Math.round(V.W * V.dpr); cv.height = Math.round(V.H * V.dpr);
  cv.style.width = V.W + 'px'; cv.style.height = V.H + 'px';
  V.sc = E.clamp(Math.min(V.W / 844, V.H / 390), 0.8, 1.6);
  G.bgDirty = true;
};
const w2s = (x, y) => [V.W / 2 + (x - G.p.x) / G.mpp, V.H / 2 + (y - G.p.y) / G.mpp];
V.w2s = w2s;

// ---------- Кадр ----------
V.draw = function () {
  if (!G.started || !G.p) return;
  const p = G.p, W = V.W, H = V.H, mpp = G.mpp;
  g.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  if (G.bgDirty || !V.bg) { V.bg = R.makeBackdrop(G.sys, Math.ceil(W * 1.3), Math.ceil(H * 1.3)); G.bgDirty = false; }
  // фон с лёгким параллаксом
  const bw = V.bg.width, bh = V.bg.height;
  const ox = ((-p.x / 4e5) % (bw - W) + (bw - W)) % (bw - W), oy = ((-p.y / 4e5) % (bh - H) + (bh - H)) % (bh - H);
  g.drawImage(V.bg, -ox, -oy);
  if (G.docked) { V.drawDockedBg(); return; }
  // звезда и планеты — фоновые диски по направлению
  for (const o of G.objs) {
    if (o.kind !== 'star' && o.kind !== 'planet') continue;
    const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(o.rad, d), rad = E.clamp(ang * 900, o.kind === 'star' ? 6 : 2, 520);
    const k = Math.min(d / mpp, Math.max(W, H) * 0.42 + rad * 0.5);
    const x = W / 2 + dx / d * k, y = H / 2 + dy / d * k;
    if (o.kind === 'star') { const gr = g.createRadialGradient(x, y, 0, x, y, rad * 6); gr.addColorStop(0, 'rgba(255,250,230,0.95)'); gr.addColorStop(0.15, 'rgba(255,220,150,0.35)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad * 6, 0, 7); g.fill(); }
    else if (rad > 3) { const gr = g.createRadialGradient(x - rad * 0.4, y - rad * 0.4, rad * 0.1, x, y, rad); gr.addColorStop(0, 'hsl(' + o.hue + ',35%,45%)'); gr.addColorStop(1, 'hsl(' + o.hue + ',40%,8%)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
  }
  // варп-эффект
  if (p.warp) {
    const f = p.warp.t / p.warp.T, a = p.rot, n = 40;
    g.strokeStyle = 'rgba(180,220,255,0.5)'; g.lineWidth = 1.5;
    const s = Math.sin(f * Math.PI);
    for (let i = 0; i < n; i++) { const r = (i * 97 % 360) / 360 * Math.max(W, H), b = (i * 53 % 100) / 100 * 6.283; const x = W / 2 + Math.cos(b) * r, y = H / 2 + Math.sin(b) * r, L = 40 + s * 260; g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(a) * L, y - Math.sin(a) * L); g.stroke(); }
  }
  const view = Math.max(W, H) * mpp;
  const minPx = 14 * V.sc;
  // объекты
  for (const o of G.objs) {
    if (o.kind === 'star' || o.kind === 'planet') continue;
    if (Math.abs(o.x - p.x) > view || Math.abs(o.y - p.y) > view) continue;
    const s = w2s(o.x, o.y);
    if (o.kind === 'roid') { const r = Math.max(o.rad / mpp, 3); const sp = R.roidSprite(o); g.drawImage(sp, s[0] - r, s[1] - r, r * 2, r * 2); }
    else if (o.kind === 'station') { const r = Math.max(o.rad / mpp, 26 * V.sc), sp = R.stationSprite(o); g.save(); g.translate(s[0], s[1]); g.rotate(G.time * 0.02); g.drawImage(sp, -r, -r, r * 2, r * 2); g.restore(); }
    else if (o.kind === 'gate') { const r = Math.max(o.rad / mpp, 18 * V.sc); g.strokeStyle = '#8fb8d8'; g.lineWidth = 3; g.beginPath(); g.arc(s[0], s[1], r, 0.3, 2.8); g.stroke(); g.beginPath(); g.arc(s[0], s[1], r, 3.4, 5.9); g.stroke(); const gr = g.createRadialGradient(s[0], s[1], 0, s[0], s[1], r); gr.addColorStop(0, 'rgba(120,200,255,0.5)'); gr.addColorStop(1, 'rgba(120,200,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(s[0], s[1], r, 0, 7); g.fill(); }
    else if (o.kind === 'wormhole') { const r = Math.max(o.rad / mpp, 20 * V.sc); for (let i = 0; i < 3; i++) { g.strokeStyle = 'rgba(200,120,255,' + (0.6 - i * 0.15) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(s[0], s[1], r * (1 - i * 0.22), G.time * (1 + i) % 6.28, G.time * (1 + i) % 6.28 + 4.4); g.stroke(); } g.fillStyle = 'rgba(30,0,50,0.8)'; g.beginPath(); g.arc(s[0], s[1], r * 0.45, 0, 7); g.fill(); }
    else if (o.kind === 'wreck') { g.fillStyle = '#9a9a9a'; for (let i = 0; i < 4; i++) g.fillRect(s[0] + Math.cos(i * 2.1 + o.id) * 5 - 2, s[1] + Math.sin(i * 2.1 + o.id) * 5 - 2, 4, 3); }
    else if (o.kind === 'beacon' || o.kind === 'site') { g.strokeStyle = o.kind === 'site' ? '#ff6060' : '#ffb040'; g.lineWidth = 2; g.beginPath(); g.moveTo(s[0], s[1] - 9); g.lineTo(s[0] + 7, s[1]); g.lineTo(s[0], s[1] + 9); g.lineTo(s[0] - 7, s[1]); g.closePath(); g.stroke(); }
    else if (o.kind === 'belt' || o.kind === 'hbelt') { g.strokeStyle = 'rgba(200,180,140,0.5)'; g.setLineDash([3, 5]); g.beginPath(); g.arc(s[0], s[1], Math.max(25000 / mpp, 10), 0, 7); g.stroke(); g.setLineDash([]); }
    if (o.kind !== 'roid' || G.sel === o || G.p.locks.indexOf(o) >= 0) V.label(o.n, s[0], s[1] + Math.max((o.rad || 0) / mpp, 12) + 11, o === G.sel ? '#fff' : 'rgba(210,225,240,0.75)');
  }
  // ракеты
  g.fillStyle = '#ffd890';
  for (const pr of G.proj) { const s = w2s(pr.x, pr.y); g.fillRect(s[0] - 1.5, s[1] - 1.5, 3, 3); }
  // корабли
  for (const e of G.ents) {
    if (e.dead) continue;
    if (Math.abs(e.x - p.x) > view || Math.abs(e.y - p.y) > view) continue;
    const s = w2s(e.x, e.y), sp = R.shipSprite(e.def, e.paint);
    const size = Math.max(e.def.size * 1.6 / mpp, minPx * (1 + e.def.cls * 0.22));
    g.save(); g.translate(s[0], s[1]); g.rotate(e.rot); g.drawImage(sp, -size, -size, size * 2, size * 2); g.restore();
    if (e !== p) {
      const col = G.standColor(e);
      g.strokeStyle = col; g.lineWidth = 1.2; const b = size * 0.9 + 4;
      g.beginPath(); g.moveTo(s[0] - b, s[1] - b + 4); g.lineTo(s[0] - b, s[1] - b); g.lineTo(s[0] - b + 4, s[1] - b); g.moveTo(s[0] + b - 4, s[1] + b); g.lineTo(s[0] + b, s[1] + b); g.lineTo(s[0] + b, s[1] + b - 4); g.stroke();
      if (G.sel === e || p.locks.indexOf(e) >= 0) V.label(e.name, s[0], s[1] + b + 11, col);
    }
  }
  // эффекты
  for (const f of G.fx) {
    if (f.k === 'beam') { if (f.a.dead && f.b.dead) continue; const a = w2s(f.a.x, f.a.y), b = w2s(f.b.x, f.b.y); g.globalAlpha = Math.min(1, f.t * 3); g.strokeStyle = f.c; g.lineWidth = [1.5, 2.5, 4][['S', 'M', 'L'].indexOf(f.sz)] || 2; let bx = b[0], by = b[1]; if (!f.hit) { bx += 18; by -= 12; } g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(bx, by); g.stroke(); g.globalAlpha = 1; }
    else if (f.k === 'boom') { const s = w2s(f.x, f.y); g.fillStyle = 'rgba(255,170,70,' + f.t + ')'; g.beginPath(); g.arc(s[0], s[1], 4 + (0.5 - f.t) * 20, 0, 7); g.fill(); }
    else if (f.k === 'explode') { const s = w2s(f.x, f.y), k = 1 - f.t / 1.2, r = 8 + k * Math.max(40, f.r / mpp); const gr = g.createRadialGradient(s[0], s[1], 0, s[0], s[1], r); gr.addColorStop(0, 'rgba(255,255,220,' + (1 - k) + ')'); gr.addColorStop(0.4, 'rgba(255,140,40,' + (1 - k) * 0.8 + ')'); gr.addColorStop(1, 'rgba(120,20,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(s[0], s[1], r, 0, 7); g.fill(); }
    else if (f.k === 'flash') { const s = w2s(f.x, f.y); g.strokeStyle = f.c; g.globalAlpha = f.t / 0.6; g.lineWidth = 2; g.beginPath(); g.moveTo(s[0] - 30, s[1]); g.lineTo(s[0] + 30, s[1]); g.stroke(); g.beginPath(); g.arc(s[0], s[1], 10 + (0.6 - f.t) * 30, 0, 7); g.stroke(); g.globalAlpha = 1; }
    else if (f.k === 'scram' || f.k === 'web') { if (f.a.dead || f.b.dead) continue; const a = w2s(f.a.x, f.a.y), b = w2s(f.b.x, f.b.y); g.strokeStyle = f.k === 'scram' ? 'rgba(255,80,200,0.6)' : 'rgba(120,200,255,0.6)'; g.setLineDash([4, 6]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]); }
  }
  // майнинг-лучи игрока/NPC
  for (const e of G.ents) for (const m of e.mods) if (m.on && m.d.t === 'miner' && m.tgt && !m.tgt.gone) { const a = w2s(e.x, e.y), b = w2s(m.tgt.x, m.tgt.y); g.strokeStyle = 'rgba(255,220,120,' + (0.35 + 0.25 * Math.sin(G.time * 8)) + ')'; g.lineWidth = 2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  // выделение и захваты
  if (G.sel && !G.sel.gone) { const s = w2s(G.sel.x, G.sel.y), r = 22 * V.sc + Math.sin(G.time * 4) * 2; g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(s[0], s[1], r, i * 1.571 + 0.25, i * 1.571 + 1.32); g.stroke(); } }
  for (const t of p.locks) { const s = w2s(t.x, t.y); g.strokeStyle = t === p.tgt ? '#ff5030' : '#ffb040'; g.lineWidth = 1.5; const r = 16 * V.sc; g.strokeRect(s[0] - r, s[1] - r, r * 2, r * 2); }
  for (const l of p.locking) { const s = w2s(l.t.x, l.t.y), f = 1 - l.left / l.total, r = (30 - f * 14) * V.sc; g.strokeStyle = '#ffb040'; g.setLineDash([5, 4]); g.lineWidth = 1.5; g.beginPath(); g.arc(s[0], s[1], r, G.time * 3, G.time * 3 + 6.28 * f + 0.3); g.stroke(); g.setLineDash([]); }
  // точка назначения
  if (p.order.t === 'goto') { const s = w2s(p.order.x, p.order.y); g.strokeStyle = 'rgba(120,220,255,0.7)'; g.beginPath(); g.arc(s[0], s[1], 6, 0, 7); g.stroke(); g.beginPath(); g.moveTo(W / 2, H / 2); g.lineTo(s[0], s[1]); g.setLineDash([2, 6]); g.stroke(); g.setLineDash([]); }
  V.drawOverlayHUD();
  if (G.fade > 0) { g.fillStyle = 'rgba(0,0,0,' + G.fade + ')'; g.fillRect(0, 0, W, H); }
};
V.label = function (t, x, y, c) { g.font = Math.round(10 * V.sc) + 'px sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillText(t, x + 1, y + 1); g.fillStyle = c; g.fillText(t, x, y); };
V.drawDockedBg = function () {
  const st = G.docked, W = V.W, H = V.H, sp = R.stationSprite(st), r = Math.min(W, H) * 0.42;
  g.save(); g.translate(W * 0.5, H * 0.55); g.rotate(G.time * 0.03); g.globalAlpha = 0.5; g.drawImage(sp, -r, -r, r * 2, r * 2); g.restore(); g.globalAlpha = 1;
};
V.drawOverlayHUD = function () {
  const p = G.p, extra = [];
  if (p.scram > 0) extra.push(['ВАРП ЗАГЛУШЁН', '#ff40c0']);
  if (p.web > 0) extra.push(['СТАЗИС-СЕТЬ', '#80c8ff']);
  if (p.warpPend) extra.push(['РАЗГОН ДЛЯ ВАРПА', '#9fd4ff']);
  if (G.P.crim > 0) extra.push(['ПРЕСТУПНИК ' + Math.ceil(G.P.crim) + 'с', '#ff6040']);
  if (G.auto) extra.push(['АВТОПИЛОТ', '#7dffa0']);
  V.hudHit = R.drawHUD(g, p, V.W, V.H, V.sc, extra);
  // захваченные цели — ряд сверху по центру
  V.tgtHits = [];
  const list = p.locks.concat(p.locking.map(l => l.t));
  const n = list.length, sz = 46 * V.sc, x0 = V.W / 2 - (n - 1) * sz * 0.65;
  list.forEach(function (t, i) {
    const x = x0 + i * sz * 1.3, y = 40 * V.sc, locking = p.locks.indexOf(t) < 0;
    g.fillStyle = 'rgba(6,12,20,0.7)'; g.beginPath(); g.arc(x, y, sz * 0.5, 0, 7); g.fill();
    if (t.kind === 'ship') { const sp = R.shipSprite(t.def, t.paint); g.save(); g.translate(x, y); g.rotate(-Math.PI / 2); g.drawImage(sp, -sz * 0.3, -sz * 0.3, sz * 0.6, sz * 0.6); g.restore(); R.miniRings(g, x, y, sz * 0.5 - 2, t); }
    else if (t.kind === 'roid') { const sp = R.roidSprite(t); g.drawImage(sp, x - sz * 0.3, y - sz * 0.3, sz * 0.6, sz * 0.6); }
    g.strokeStyle = t === p.tgt ? '#ff5030' : locking ? 'rgba(255,176,64,0.6)' : '#ffb040'; g.lineWidth = t === p.tgt ? 2.5 : 1.2;
    g.beginPath(); g.arc(x, y, sz * 0.5 + 2, 0, 7); g.stroke();
    if (locking) { const l = p.locking.find(q => q.t === t); g.fillStyle = '#ffb040'; g.font = 'bold ' + Math.round(11 * V.sc) + 'px sans-serif'; g.textAlign = 'center'; g.fillText(l.left.toFixed(1) + 'с', x, y + 4); }
    g.fillStyle = '#dfe9f5'; g.font = Math.round(9 * V.sc) + 'px sans-serif'; g.textAlign = 'center';
    g.fillText(E.fmtDist(E.dist(p, t)), x, y + sz * 0.5 + 11 * V.sc);
    V.tgtHits.push({ x: x, y: y, r: sz * 0.55, t: t });
  });
  // сообщения
  g.textAlign = 'center'; g.font = Math.round(11 * V.sc) + 'px sans-serif';
  G.msgs.forEach(function (m, i) { g.globalAlpha = Math.min(1, m.life); g.fillStyle = 'rgba(0,0,0,0.55)'; const y = V.H * 0.34 + i * 16 * V.sc; const w = g.measureText(m.t).width + 14; g.fillRect(V.W / 2 - w / 2, y - 11 * V.sc, w, 15 * V.sc); g.fillStyle = m.c; g.fillText(m.t, V.W / 2, y); });
  g.globalAlpha = 1;
};

// ---------- Ввод ----------
V.pick = function (sx, sy) {
  for (const h of V.tgtHits) if (Math.hypot(sx - h.x, sy - h.y) < h.r) return { tgt: h.t };
  const tol = 26 * V.sc; let best = null, bd = tol;
  for (const e of G.ents) { if (e === G.p || e.dead) continue; const s = w2s(e.x, e.y), d = Math.hypot(s[0] - sx, s[1] - sy) - 6; if (d < bd) { bd = d; best = e; } }
  if (best) return { obj: best };
  bd = tol;
  for (const o of G.objs) { if (o.kind === 'star' || o.kind === 'planet') continue; const s = w2s(o.x, o.y), r = Math.max((o.rad || 0) / G.mpp, 0); const d = Math.max(0, Math.hypot(s[0] - sx, s[1] - sy) - r); if (d < bd) { bd = d; best = o; } }
  return best ? { obj: best } : null;
};
V.input = function () {
  let touches = {}, pinch = null, lastTap = 0, lastXY = [0, 0], downT = 0, downXY = null, moved = false;
  const zoom = f => { G.mpp = E.clamp(G.mpp * f, 2, 4000); };
  V.zoom = zoom;
  cv.addEventListener('touchstart', function (ev) {
    ev.preventDefault();
    for (const t of ev.changedTouches) touches[t.identifier] = [t.clientX, t.clientY];
    const ids = Object.keys(touches);
    if (ids.length === 2) { const a = touches[ids[0]], b = touches[ids[1]]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: G.mpp }; moved = true; }
    else if (ids.length === 1) { downT = performance.now(); downXY = touches[ids[0]].slice(); moved = false; }
  }, { passive: false });
  cv.addEventListener('touchmove', function (ev) {
    ev.preventDefault();
    for (const t of ev.changedTouches) touches[t.identifier] = [t.clientX, t.clientY];
    const ids = Object.keys(touches);
    if (pinch && ids.length >= 2) { const a = touches[ids[0]], b = touches[ids[1]]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); G.mpp = E.clamp(pinch.m * pinch.d / Math.max(d, 10), 2, 4000); }
    else if (downXY && ids.length === 1) { const c = touches[ids[0]]; if (Math.hypot(c[0] - downXY[0], c[1] - downXY[1]) > 12) moved = true; }
  }, { passive: false });
  const end = function (ev) {
    ev.preventDefault();
    for (const t of ev.changedTouches) delete touches[t.identifier];
    if (Object.keys(touches).length < 2) pinch = null;
    if (Object.keys(touches).length === 0 && downXY && !moved && performance.now() - downT < 450) V.tap(downXY[0], downXY[1]);
    if (Object.keys(touches).length === 0) downXY = null;
  };
  cv.addEventListener('touchend', end, { passive: false });
  cv.addEventListener('touchcancel', end, { passive: false });
  cv.addEventListener('mousedown', function (ev) { downXY = [ev.clientX, ev.clientY]; downT = performance.now(); });
  cv.addEventListener('mouseup', function (ev) { if (downXY && Math.hypot(ev.clientX - downXY[0], ev.clientY - downXY[1]) < 8) V.tap(ev.clientX, ev.clientY); downXY = null; });
  cv.addEventListener('wheel', function (ev) { ev.preventDefault(); zoom(ev.deltaY > 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  V.tap = function (x, y) {
    if (!G.started || G.docked || !G.p) return;
    const now = performance.now();
    const h = V.hudHit;
    if (h && Math.hypot(x - h.cx, y - h.cy) < h.r * 0.5) { G.p.order = { t: 'stop' }; G.p.warpPend = null; G.msg('Стоп'); return; }
    const r = V.pick(x, y);
    if (r && r.tgt) { G.p.tgt = r.tgt; G.sel = r.tgt; E.UI.selChanged(); return; }
    if (r && r.obj) {
      G.sel = r.obj;
      // корабли захватываются по тапу (как в оригинале — клик по врагу начинает захват)
      if (r.obj.kind === 'ship' && G.p.locks.indexOf(r.obj) < 0 && !G.p.locking.some(l => l.t === r.obj)) { if (E.dist(G.p, r.obj) <= G.p.st.lr) E.startLock(G.p, r.obj); else G.msg('Цель вне дальности захвата (' + E.fmtDist(G.p.st.lr) + ')'); }
      else if (r.obj.kind === 'ship' && G.p.locks.indexOf(r.obj) >= 0) G.p.tgt = r.obj;
      E.UI.selChanged(); lastTap = 0; return;
    }
    // двойной тап по пустому месту — лететь в точку
    if (now - lastTap < 380 && Math.hypot(x - lastXY[0], y - lastXY[1]) < 40) {
      const wx = G.p.x + (x - V.W / 2) * G.mpp, wy = G.p.y + (y - V.H / 2) * G.mpp;
      G.p.order = { t: 'goto', x: wx, y: wy }; G.p.warpPend = null; lastTap = 0;
    } else { lastTap = now; lastXY = [x, y]; }
  };
};

})(EO);
