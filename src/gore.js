// gore: 벽 틈의 촉수 · 해골병 칼날 촉수(바디호러) · 피 튀김 · 잘린 실루엣 · 찌부러짐 (docs/wp/HORROR/spec2.md, D-33·D-34)
'use strict';
const BLOOD = ['#5a0a0a', '#6e0c0c', '#8a1010'];
const goreOn = () => DATA.gore.on;
function GS() { return G.goreS || (G.goreS = { blood: [], stains: [], slices: [], swallows: [], blades: [], peek: null, lastSplat: -9 }); }
function clearGore() { const S = GS(); S.blood = []; S.stains = []; S.slices = []; S.blades = []; }

// ---------- 피 ----------
function bloodBurst(x, y, dirX, n, floor, spread = 50, up = 0.3, spdMul = 1) {
  if (!goreOn() || n <= 0) return;
  const S = GS(), base = dirX >= 0 ? 0 : Math.PI;
  for (let i = 0; i < n; i++) {
    const a = base + (dirX === 0 ? (Math.random() * 2 - 1) * Math.PI : (Math.random() * 2 - 1) * spread * Math.PI / 180) - up * (dirX >= 0 ? 1 : -1) * (dirX === 0 ? 0 : 1);
    const v = (80 + Math.random() * 180) * spdMul;
    S.blood.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (dirX === 0 ? 120 : 60), r: 1.5 + Math.random() * 2, c: BLOOD[i % 3], floor });
  }
  if (S.blood.length > 220) S.blood.splice(0, S.blood.length - 220);
  if (n >= 14 && G.time - S.lastSplat > 0.25) { S.lastSplat = G.time; sfx('blood_splat'); }
}
function addStain(x, y, r, life = 4, big) {
  const S = GS(); S.stains.push({ x, y, r, t: 0, life, big });
  if (S.stains.length > 120) S.stains.shift();
}
// 맞았을 때(처치 아님) 피 몇 알
const HIT_N = { slice: 6, crush: 4, tentacle: 4, bone: 3, spike: 3 };
function goreOnHit(h, fx) {
  if (!goreOn() || !fx || !fx.kind) return;
  const n = HIT_N[fx.kind] || 0; if (!n) return;
  const d = DATA.heroes[h.type];
  bloodBurst(h.x, h.y - d.h * 0.5, fx.kx ? Math.sign(fx.kx) : -h.dir, n, h.floor);
}
// 처치: true를 돌려주면 기본 시체 연출을 쓰지 않는다
const KILL_N = { slice: 26, crush: 26, bone: 14, spike: 14, arrow: 8, eye: 8 };
function goreOnKill(h, fx, d) {
  const kind = fx && fx.kind;
  if (d.boss) { if (goreOn()) { bloodBurst(h.x, h.y - d.h * 0.5, 0, 40, h.floor); addStain(h.x, h.y, 22, 8, true); } return false; }
  if (kind === 'tentacle' && fx.crack) { startSwallow(h, d, fx.crack); return true; }
  if (!goreOn()) return false;
  const away = fx && fx.kx ? Math.sign(fx.kx) : -h.dir;
  if (kind === 'slice') { sliceCorpse(h, d, away, fx.cutAng != null ? fx.cutAng : 0.49); return true; }
  if (kind === 'crush') {
    G.corpses.push({ type: h.type, x: h.x, y: h.y, dir: h.dir, h: d.h, t: 0, crush: true });
    bloodBurst(h.x, h.y - 10, 0, 26, h.floor); addStain(h.x, h.y, 26, 6, true); sfx('flesh_rip'); return true;
  }
  const n = KILL_N[kind] || 0;
  if (n) bloodBurst(h.x, h.y - d.h * 0.5, kind === 'spike' ? 0 : away, n, h.floor, kind === 'spike' ? 25 : 50);
  return false;
}

// ---------- 잘린 실루엣 ----------
function spriteCanvas(key, h, flip) {
  const im = IMG[key]; if (!im || !im.ok) return null;
  const w = Math.ceil(h * im.width / im.height), c = document.createElement('canvas'); c.width = w; c.height = Math.ceil(h);
  const x = c.getContext('2d'); if (flip) { x.translate(w, 0); x.scale(-1, 1); } x.drawImage(im, 0, 0, w, h); return c;
}
function sliceCorpse(h, d, away, ang) {
  if (typeof document.createElement !== 'function') return;
  const cvs = spriteCanvas(h.type, d.h, h.dir < 0); if (!cvs) return;
  const cutY = d.h * 0.55; ang += (Math.random() * 2 - 1) * 0.1;
  { // 잘린 면 붉은 선: 실루엣 안쪽에만 (source-atop)
    const x = cvs.getContext('2d'); x.save(); x.globalCompositeOperation = 'source-atop'; x.translate(cvs.width / 2, cutY); x.rotate(ang);
    x.strokeStyle = 'rgba(138,16,16,0.95)'; x.lineWidth = 3; x.beginPath(); x.moveTo(-cvs.width, 0); x.lineTo(cvs.width, 0); x.stroke(); x.restore(); }
  const px = h.x, py = h.y - cutY;
  GS().slices.push({ cvs, cutY, ang, t: 0, floor: h.floor, flashT: 0.05, px0: px, py0: py,
    pieces: [
      { top: true, x: px, y: py, vx: away * (120 + Math.random() * 60), vy: -(220 + Math.random() * 60), rot: 0, vr: away * (6 + Math.random() * 3), spurt: 0.4 },
      { top: false, x: px, y: py, vx: away * 20, vy: -40, rot: 0, vr: away * 1.5 },
    ] });
  sfx('flesh_rip');
  bloodBurst(px, py, away, 26, h.floor);
}

// ---------- 벽 틈의 촉수 ----------
// 흡혈: 벽 틈으로 끌고 가서 피를 빤다. 끌려가는 정도(pull)·말라 가는 정도(dry) 0~1
function drainState(g) {
  if (!g || !g.drain) return null;
  const R = DATA.monsterRules.tentacleDrain, pull = Math.min(1, g.t / R.pull), e = 1 - (1 - pull) ** 3;
  return { e, dry: Math.max(0, Math.min(1, (g.t - R.pull) / R.time)) };
}
function updateTentacle(s, u, st, hs, dt) {
  if (u.grab) {
    const g = u.grab, h = g.h; g.t += dt;
    if (h.dead) { u.grab = null; u.retract = 0.25; return; }
    h.stunT = Math.max(h.stunT || 0, 0.05);
    if (g.drain) {
      const R = DATA.monsterRules.tentacleDrain;
      if (g.t >= R.pull && g.t - g.lastTick >= 0.4 && g.t < g.hold) {
        g.lastTick = g.t; g.pulse = 0.16; sfx(Math.random() < 0.5 ? 'flesh_rip' : 'tentacle_slither');
        if (goreOn()) { const ds = drainState(g); const d = DATA.heroes[h.type]; bloodBurst(h.x + (s.x - h.x) * ds.e * 0.7, h.y - d.h * 0.5 + (s.y - h.y) * ds.e * 0.4, s.x > h.x ? 1 : -1, 3, h.floor, 20, 0.2, 0.4); }
        damageHero(h, st.dmg * 0.3, 'tentacle', { kind: 'tentacle', crack: s, hs: 1 });
      }
      if (g.pulse > 0) g.pulse -= dt;
      if (g.t >= g.hold && !h.dead) { h.grabbedBy = null; damageHero(h, h.hp + 9999, 'tentacle', { kind: 'tentacle', crack: s, hs: 6, tr: 0.3 }); u.grab = null; u.retract = 0.4; }
      return;
    }
    if (g.t >= 0.3 && g.t - g.lastTick >= 0.45 && g.t < g.hold) { g.lastTick = g.t; g.pulse = 0.12; damageHero(h, st.dmg * 0.5, 'tentacle', { kind: 'tentacle', crack: s, hs: 2 }); }
    if (g.pulse > 0) g.pulse -= dt;
    if (g.t >= g.hold) { u.grab = null; u.retract = 0.25; h.stunT = 0; h.grabbedBy = null; sfx('tentacle_slither'); }
    return;
  }
  if (u.retract > 0) u.retract -= dt;
  if (u.cd > 0) return;
  const tg = hs.filter(h => !h.dead && !h.grabbedBy && Math.abs(h.x - s.x) <= st.range).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
  if (!tg) return;
  const boss = DATA.heroes[tg.type].boss;
  u.cd = st.cd; u.grab = { h: tg, t: 0, hold: boss ? st.bossHold : st.hold, lastTick: 0.3, pulse: 0 };
  if (st.lash) { const o = hs.find(h => h !== tg && !h.dead && !h.grabbedBy && Math.abs(h.x - s.x) <= st.range);   // 3강: 두 번째 가닥이 옆 용사를 후려친다
    if (o) { damageHero(o, st.dmg * 0.8, 'tentacle', { kind: 'tentacle', crack: s, hs: 2, kx: 10 * Math.sign(o.x - s.x || 1), kf: 6 }); o.stunT = Math.max(o.stunT || 0, 0.5); u.lash = { x: o.x, y: o.y - 40, t: 0.3 }; } }
  const R = DATA.monsterRules.tentacleDrain;
  if (!boss && Math.random() < R.chance) {   // 잡아간다
    Object.assign(u.grab, { drain: true, hold: R.pull + R.time, lastTick: R.pull });
    u.cd = st.cd + R.pull + R.time;
    G.texts.push({ x: s.x, y: s.y - 70, msg: '…끌려간다!', color: '#ff7070', t: 1.6 });
    if (typeof playVoice === 'function') playVoice('die_' + (1 + Math.floor(Math.random() * 3)));
  }
  tg.stunT = u.grab.hold; tg.grabbedBy = s.id;
  fxHit(tg, 4, 0, -12, 18);
  damageHero(tg, st.dmg, 'tentacle', { kind: 'tentacle', crack: s, hs: 3, tr: 0.12 });
  sfx('tentacle_slither');
}
function startSwallow(h, d, crack) {
  GS().swallows.push({ type: h.type, x0: h.x, y0: h.y, h: d.h, dir: h.dir, sx: crack.x, sy: crack.y, t: 0, floor: h.floor });
  sfx('flesh_rip');
}

// ---------- 바디호러: 해골병의 두 번째 죽음 ----------
function maybeSplitBlade(slot, u) {
  const R = DATA.monsterRules.splitBlade;
  if (u.type !== 'skeleton' || !u.revived || Math.random() >= R.chance) return false;
  GS().blades.push({ slot, lv: u.lv, t: 0, facing: -FLOOR_DIR[slot.floor], hit: false });
  u.splitting = true;
  return true;
}

// ---------- 갱신 (시뮬 시간) ----------
function updateGore(dt) {
  const S = GS();
  for (const b of S.blood) {
    b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    const fy = b.floor >= 0 ? FLOOR_Y[b.floor] : 600;
    if (b.y >= fy) { addStain(b.x, fy - 1, b.r * 1.6); b.dead = true; }
    else if (b.floor >= 0 && b.y < fy - CEIL) { addStain(b.x, b.y, b.r * 0.8); b.dead = true; }
  }
  S.blood = S.blood.filter(b => !b.dead);
  for (const st of S.stains) st.t += dt;
  S.stains = S.stains.filter(st => st.t < st.life + 1);
  for (const sl of S.slices) {
    sl.t += dt; sl.flashT -= dt;
    const fy = FLOOR_Y[sl.floor] ?? 600;
    for (const p of sl.pieces) {
      p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const ground = fy - (p.top ? 8 : sl.cutY * Math.abs(Math.cos(p.rot)));
      if (p.y > ground) { p.y = ground; p.vy *= -0.25; p.vx *= 0.6; p.vr *= 0.6; }
      if (!p.top && sl.t > 0.25) p.vr = Math.sign(p.vr || 1) * Math.max(Math.abs(p.vr), 2.2) * (p.rot * Math.sign(p.vr) < 1.4 ? 1 : 0);
      if (p.spurt > 0) { p.spurt -= dt; if (Math.random() < dt * 20) bloodBurst(p.x, p.y, Math.sign(p.vx) || 1, 1, sl.floor, 60, 0.6, 0.6); }
    }
  }
  S.slices = S.slices.filter(sl => sl.t < 1.8);
  for (const w of S.swallows) {
    const before = w.t; w.t += dt;
    if (before < 0.55 && w.t >= 0.55) { bloodBurst(w.sx, w.sy + 10, 0, goreOn() ? 14 : 0, w.floor); if (goreOn()) w.drip = 0; }
    if (w.drip != null) w.drip += dt;
  }
  S.swallows = S.swallows.filter(w => w.t < (w.drip != null ? 8.55 : 0.6));
  for (const b of S.blades) {
    const before = b.t; b.t += dt; const s = b.slot;
    if (before < 0.45 && b.t >= 0.45) sfx('flesh_rip');
    if (before < 0.95 && b.t >= 0.95) {
      const R = DATA.monsterRules.splitBlade, m = [1, 1.5, 2.0, 2.4, 2.8][b.lv - 1] || 2.8;
      for (const h of G.heroes) if (!h.dead && h.floor === s.floor && !h.possessed) {
        const ahead = (h.x - s.x) * b.facing;
        if (ahead >= -10 && ahead <= R.reach) damageHero(h, R.dmg * m * (DATA.heroes[h.type].boss ? R.bossMul : 1), null, { kind: 'slice', cutAng: -0.35 * b.facing, hs: 6, kx: R.kx * b.facing, kf: 6, tr: 0.35 });
      }
      sfx('hit_bone');
    }
  }
  S.blades = S.blades.filter(b => { if (b.t < 2.0) return true; if (b.slot.unit) b.slot.unit.splitting = false; return false; });
  // 밤의 엿보기 (4·6일째 밤)
  if (G.phase === 'night' && DATA.horror.on && (G.day === 4 || G.day === 6) && !S.peekDone && G.nightT >= 6) {
    S.peekDone = true; S.peek = { t: 0 }; sfx('tentacle_slither');
  }
  for (const w of S.swallows) if (w.drip != null && goreOn()) {
    const len = Math.min(40, w.drip / 3 * 40), a = w.drip < 7 ? 0.8 : 0.8 * Math.max(0, 1 - (w.drip - 7));
    ctx.fillStyle = 'rgba(90,10,10,' + a + ')'; ctx.fillRect(w.sx - 1.5, w.sy + 18, 3, len);
  }
  if (S.peek) { S.peek.t += dt; if (S.peek.t > 1.0) { S.peek = null; if (G.day === 6) G.lordBubble = { text: '…저건 내가 산 거 아니다.', t: 3 }; } }
  if (G.phase === 'day') S.peekDone = false;
}

// ---------- 그리기 ----------
function drawTentacle(x0, y0, x1, y1, w0, A, seed) {
  const N = 14, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const P = [];
  for (let i = 0; i <= N; i++) { const s = i / N, wob = A * Math.sin(2 * Math.PI * 1.3 * G.time - 6 * s + seed) * s; P.push([x0 + dx * s + nx * wob, y0 + dy * s + ny * wob, w0 * Math.pow(1 - s, 0.8) + 1]); }
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const [x, y, w] = P[i]; i ? ctx.lineTo(x + nx * w / 2, y + ny * w / 2) : ctx.moveTo(x + nx * w / 2, y + ny * w / 2); }
  for (let i = N; i >= 0; i--) { const [x, y, w] = P[i]; ctx.lineTo(x - nx * w / 2, y - ny * w / 2); }
  ctx.closePath(); ctx.fillStyle = '#000'; ctx.fill();
  ctx.strokeStyle = 'rgba(120,18,24,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); P.forEach(([x, y, w], i) => { const xx = x + nx * w * 0.2, yy = y + ny * w * 0.2; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }); ctx.stroke();
  ctx.fillStyle = '#1a0508'; for (let i = 1; i < N; i += 2) { const [x, y, w] = P[i]; ctx.beginPath(); ctx.arc(x - nx * w * 0.5, y - ny * w * 0.5, 1.5, 0, 7); ctx.fill(); }
  const [ex, ey] = P[N]; ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.quadraticCurveTo(ex + nx * 6, ey + ny * 6, ex + dx / L * 3 + nx * 4, ey + dy / L * 3 + ny * 4); ctx.stroke();
}
function crackShape(x, y, wid, t) {
  const w = wid * (1 + 0.15 * Math.sin(t * 1.6));
  ctx.beginPath(); ctx.moveTo(x, y - 19); ctx.quadraticCurveTo(x + w, y, x, y + 19); ctx.quadraticCurveTo(x - w, y, x, y - 19); ctx.closePath();
  ctx.fillStyle = '#000'; ctx.fill(); ctx.strokeStyle = 'rgba(138,16,16,0.7)'; ctx.lineWidth = 1; ctx.stroke();
}
function drawTentacleUnit(s, u) {
  const sw = GS().swallows.find(w => w.sx === s.x && w.sy === s.y && w.t < 0.85);
  const wid = sw ? 5 + 6 * Math.min(1, sw.t / 0.3) * (sw.t > 0.55 ? Math.max(0, 1 - (sw.t - 0.55) / 0.3) : 1) : 5;
  crackShape(s.x, s.y, wid, u.anim);
  if (!u.grab) {
    const k = u.retract > 0 ? 1 - u.retract / 0.25 : 1;
    for (let i = 0; i < (u.lv >= 3 ? 3 : 2); i++) { const a = (i ? Math.PI / 2 : -Math.PI / 2) + Math.sin(u.anim * 2.1 + i * 1.7) * 0.55 + (i ? -0.6 : 0.6), L = 34 * k;   /* mise-c2 #5 */ drawTentacle(s.x, s.y + (i ? 16 : -16), s.x + Math.cos(a) * L, s.y + (i ? 16 : -16) + Math.sin(a) * L, 4, 3, i * 2); }
    if (u.lash) { const k = u.lash.t / 0.3; drawTentacle(s.x, s.y, s.x + (u.lash.x - s.x) * Math.min(1, (1 - k) * 3), s.y + (u.lash.y - s.y) * Math.min(1, (1 - k) * 3), 7, 8, 2); }   // 3강: 두 번째 가닥
    if (G.phase === 'night' && ((G.time + s.x * 0.01) % 5) > 0.15) { ctx.save(); ctx.fillStyle = 'rgba(255,48,48,0.8)'; ctx.shadowColor = '#ff3030'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(s.x, s.y, 3.5, 0, 7); ctx.fill(); ctx.restore(); }   // 밤엔 균열 속 붉은 눈 (가끔 깜빡)
  }
}
function drawGoreBack() {
  const S = GS();
  for (const st of S.stains) {
    const a = st.t < st.life ? 0.85 : 0.85 * (1 - (st.t - st.life));
    ctx.fillStyle = 'rgba(70,6,8,' + a + ')'; ctx.beginPath(); ctx.ellipse(st.x, st.y, st.r, Math.max(1, st.r * (st.big ? 0.2 : 0.3)), 0, 0, 7); ctx.fill();
  }
  if (S.peek) {
    const t = S.peek.t, L = t < 0.8 ? 70 * (1 - (1 - t / 0.8) ** 3) : 70 * Math.max(0, 1 - (t - 0.8) / 0.2);
    crackShape(1060, 596, 4, t); drawTentacle(1060, 598, 1060 + Math.sin(t * 6) * 10 + (t > 0.6 ? 12 : 0), 598 - L, 8, 6, 1);
  }
}
function drawGoreFront() {
  const S = GS();
  // 촉수가 잡은 용사
  for (const s of G.slots) {
    const u = s.unit; if (!u || u.type !== 'tentacle' || !u.grab) continue;
    const g = u.grab, h = g.h, d = DATA.heroes[h.type], ds = drainState(g);
    const wx = h.x + (ds ? (s.x - h.x) * ds.e * 0.7 : 0), wy = h.y - d.h * 0.5 - 12 + (ds ? (s.y - h.y) * ds.e * 0.4 - 10 * ds.e : 0);
    if (ds && ds.dry > 0) {   // 촉수를 타고 흐르는 피 (고어 끄면 어두운 맥동만)
      ctx.save(); ctx.lineCap = 'round'; ctx.setLineDash([6, 10]); ctx.lineDashOffset = G.time * 60;
      ctx.strokeStyle = goreOn() ? 'rgba(150,8,14,0.9)' : 'rgba(40,20,30,0.7)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo((wx + s.x) / 2, (wy + s.y) / 2 - 14, s.x, s.y); ctx.stroke(); ctx.restore();
    }
    const reach = Math.min(1, g.t / 0.18), e = 1 - (1 - reach) ** 3;
    const A = g.t > 0.3 ? 4 : 10;
    [[9, 0, -6], [7, 1.7, 0], [6, 3.1, 6]].forEach(([w0, seed, oy]) => drawTentacle(s.x, s.y, s.x + (wx - s.x) * e, s.y + (wy + oy - s.y) * e, w0 + (g.pulse > 0 ? 2 : 0), A, seed));
    if (g.t > 0.18) { ctx.strokeStyle = '#000'; ctx.lineWidth = 2.5; for (const oy of [-6, 6]) { ctx.beginPath(); ctx.ellipse(wx, wy + oy, d.h * 0.25, 4, 0, 0, 7); ctx.stroke(); } }
  }
  // 삼켜지는 용사
  for (const w of S.swallows) {
    if (w.t < 0.55) {
      const k = (w.t / 0.55) ** 2, x = w.x0 + (w.sx - w.x0) * k, y = w.y0 + (w.sy + w.h * 0.3 - w.y0) * k;
      drawTentacle(w.sx, w.sy, x, y - w.h * 0.5, 8, 3, 0);
      drawSprite(w.type, x, y, w.h * (1 - 0.65 * k), w.dir < 0, { rot: (w.dir > 0 ? 1 : -1) * 1.4 * k, alpha: w.t < 0.45 ? 1 : 1 - (w.t - 0.45) / 0.1 });
    }
  }
  // 해골의 칼날 촉수
  for (const b of S.blades) drawBlade(b);
  // 잘린 조각
  for (const sl of S.slices) {
    const a = sl.t < 1.2 ? 1 : Math.max(0, 1 - (sl.t - 1.2) / 0.6);
    for (const p of sl.pieces) {
      ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.save(); ctx.rotate(sl.ang); ctx.beginPath(); p.top ? ctx.rect(-400, -400, 800, 400) : ctx.rect(-400, 0, 800, 400); ctx.rotate(-sl.ang); ctx.clip();
      ctx.drawImage(sl.cvs, -sl.cvs.width / 2, -sl.cutY);
      ctx.restore();
      ctx.restore();
    }
    if (sl.flashT > 0) { ctx.save(); ctx.translate(sl.px0, sl.py0); ctx.rotate(sl.ang); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-45, 0); ctx.lineTo(45, 0); ctx.stroke(); ctx.restore(); }
  }
  // 날아가는 피
  for (const b of S.blood) { const ang = Math.atan2(b.vy, b.vx); ctx.fillStyle = b.c; ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r * 1.6, b.r, ang, 0, 7); ctx.fill(); }
}
function drawBlade(b) {
  const s = b.slot, t = b.t, f = b.facing, h = 72, fy = s.y;
  const cvs = b.cvs || (b.cvs = spriteCanvas('skeleton', h, f * FACE.skeleton < 0));
  const fade = t < 1.6 ? 1 : Math.max(0, 1 - (t - 1.6) / 0.4);
  ctx.save(); ctx.globalAlpha = fade;
  ctx.beginPath(); ctx.rect(0, FLOOR_Y[s.floor] - CEIL, W, CEIL + 2); ctx.clip();   // 층 밖으로 안 나가게
  // 경련 + 부푸는 검은 살
  const jit = t < 0.45 ? Math.sin(t * 190) * 2 : 0;
  const open = t < 0.45 ? 0 : Math.min(1, (t - 0.45) / 0.3), oe = 1 - (1 - open) ** 2;
  const fall = t < 0.97 ? 0 : Math.min(1, (t - 0.97) / 0.4);
  if (cvs) for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(s.x + jit + side * 16 * oe, fy + fall * 6); ctx.rotate(side * (0.35 * oe + 1.05 * fall) + (t < 0.45 ? Math.sin(t * 22) * 0.08 : 0));
    ctx.beginPath(); side < 0 ? ctx.rect(-200, -200, 200, 260) : ctx.rect(0, -200, 200, 260); ctx.clip();
    ctx.drawImage(cvs, -cvs.width / 2, -h); ctx.restore();
    if (open > 0) { ctx.strokeStyle = goreOn() ? '#8a1010' : '#000'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(s.x + side * 16 * oe, fy - 52); ctx.lineTo(s.x + side * 16 * oe, fy); ctx.stroke(); }
  }
  if (t > 0.25 && t < 0.75) { const k = Math.min(1, (t - 0.25) / 0.2); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(s.x, fy - 30, 4 + 8 * k, 6 + 10 * k, 0, 0, 7); ctx.fill(); }
  if (t >= 0.45) {
    const grow = Math.min(1, (t - 0.45) / 0.3), wither = t < 0.97 ? 1 : Math.max(0, 1 - (t - 0.97) / 0.63);
    const L = 150 * grow * wither, bx = s.x, by = fy - 34;
    const sw = t < 0.75 ? 0 : Math.min(1, (t - 0.75) / 0.22) ** 2;
    const ang = (-80 + 88 * sw) * Math.PI / 180;
    const ex = bx + Math.cos(ang) * L * f, ey = by + Math.sin(ang) * L;
    drawTentacle(bx, by, bx - 14 * f, by - 40 * grow * wither, 5, 6, 1);
    drawTentacle(bx, by, bx + 18 * f, by - 36 * grow * wither, 5, 6, 2.4);
    drawTentacle(bx, by, ex, ey, 10 * (wither > 0.5 ? 1 : 0.5 + wither), 6, 0);
    if (L > 20) { // 낫 칼날
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang + (f < 0 ? Math.PI : 0)); ctx.scale(f, 1);
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(16, -10, 26, 4); ctx.quadraticCurveTo(14, -3, 0, 7); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,200,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(16, -10, 26, 4); ctx.stroke(); ctx.restore();
    }
    if (t > 0.75 && t < 1.12) { const a = 0.5 * (1 - (t - 0.75) / 0.37); ctx.strokeStyle = 'rgba(230,220,220,' + a + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bx, by, L * 0.95, f > 0 ? -100 * Math.PI / 180 : Math.PI + 100 * Math.PI / 180, f > 0 ? ang : Math.PI - ang, f < 0); ctx.stroke(); }
  }
  ctx.restore();
}
