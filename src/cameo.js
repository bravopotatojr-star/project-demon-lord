// cameo: 카메오 아군(닥터 니에블라·로닌)·흑백 필름 효과
'use strict';
// ---------- 카메오 아군: 닥터 니에블라 · 로닌 ----------
function updateCameos(dt) {
  const C = DATA.cameo; if (!G.cameos) G.cameos = [];
  if (G.phase !== 'day') return;
  const alive = G.heroes.filter(h => !h.dead);
  if (!G.camDone.doctor && G.day >= C.doctor.fromDay && alive.some(h => h.floor === C.doctor.floor && h.x < C.doctor.x + 220)) {
    G.camDone.doctor = true; G.cameos.push({ who: 'doctor', t: 0, x: C.doctor.x, floor: C.doctor.floor, thrown: 0 });
    G.texts.push({ x: C.doctor.x, y: FLOOR_Y[C.doctor.floor] - 100, msg: C.doctor.line, color: '#c8f0d8', t: 2.6, bubble: true }); sfx('organ_sting'); playVoice('doctor_1', { force: true });
  }
  if (!G.camDone.ronin && G.day >= C.ronin.fromDay) {
    const lead = alive.filter(h => h.floor === C.ronin.floor).sort((a, b) => b.x - a.x)[0];
    if (lead && lead.x > 260) {   // 3인 1조: 조금씩 늦게, 한 칸씩 뒤에 내려앉아 줄지어 벤다
      G.camDone.ronin = true; const x0 = Math.min(860, lead.x + 110);
      for (let i = 0; i < (C.ronin.team || 1); i++) G.cameos.push({ who: 'ronin', t: -i * C.ronin.delay, x: Math.min(1100, x0 + i * C.ronin.gap), floor: C.ronin.floor, idx: i });
    }
  }
  for (const c of G.cameos) {
    const before = c.t; c.t += dt; const fy = FLOOR_Y[c.floor];
    const crossed = at => before < at && c.t >= at;
    if (c.who === 'doctor') {
      for (let k = 0; k < C.doctor.knives; k++) if (crossed(0.7 + k * 0.4)) {
        const tg = alive.filter(h => h.floor === c.floor && !h.dead).sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x))[0];
        c.atk = 0.22; c.face = tg ? Math.sign(tg.x - c.x) || 1 : 1;
        if (tg) G.shots.push({ kind: 'scalpel', x: c.x + c.face * 20, y: fy - 55, target: tg, dmg: C.doctor.knifeDmg, t: 0, spd: 760 });
        sfx('arrow');
      }
      if (crossed(2.0)) { G.fog = { floor: c.floor, t: C.doctor.fogT, max: C.doctor.fogT }; sfx('night_start'); }
    } else {
      if (crossed(0.25)) { sfx('impact_low'); fxTrauma(0.2); burst(c.x, fy - 4, '#8a8aa0', 10, 120); }
      if (crossed(0.62)) { c.glint = 0.15; sfx('click'); }
      if (crossed(0.8)) {
        c.x0 = c.x; c.x -= C.ronin.dash; c.slash = 0.45; fxGlobal(6); sfx('hit_bone');
        c.marked = alive.filter(h => h.floor === c.floor && h.x <= c.x0 + 20 && h.x >= c.x - 20);
        for (const h of c.marked) { h.stunT = Math.max(h.stunT || 0, 0.45); h.hurt = 0.1; }
      }
      if (crossed(1.25)) {
        for (const h of c.marked || []) if (!h.dead) damageHero(h, DATA.heroes[h.type].boss ? C.ronin.bossDmg : Math.max(C.ronin.dmg, h.maxHp * C.ronin.hpFrac), null, { kind: 'slice', cutAng: 0.49, hs: 6, kx: -10, kf: 6, tr: 0.3 });
        if ((c.marked || []).length) { sfx('kill_sting'); fxTrauma(0.35); }
        if (!c.idx) { G.texts.push({ x: c.x, y: fy - 100, msg: C.ronin.line, color: '#d0e4ff', t: 2.2, bubble: true }); playVoice(Math.random() < 0.5 ? 'ronin_1' : 'ronin_2', { force: true }); }
      }
    }
    if (c.atk) c.atk = Math.max(0, c.atk - dt);
    if (c.glint) c.glint = Math.max(0, c.glint - dt);
    if (c.slash) c.slash = Math.max(0, c.slash - dt);
  }
  G.cameos = G.cameos.filter(c => c.t < (c.who === 'doctor' ? 3.0 : 2.6));
  if (G.fog) { G.fog.t -= dt; if (G.fog.t <= 0) { G.fog = null; G.heroes.forEach(h => h.fogged = false); } }
}
// ---------- 닥터의 메스: 미침 → 녹음 → 해골병으로 부활(우리 편, 그날 낮까지) ----------
function startMadness(h) {
  if (h.mad || DATA.heroes[h.type].boss) return;
  const C = DATA.cameo.doctor;
  h.mad = { t: 0, x: h.x, y: h.y, floor: h.floor }; h.stunT = C.madT + C.meltT + 0.1; h.moving = false;
  floatText(h.x, h.y - DATA.heroes[h.type].h - 26, pick(['아아아악!', '머릿속에… 안개가!', '히히… 히히히…']), '#c8ffd8');
  sfx('organ_sting'); if (typeof playVoice === 'function') playVoice('die_' + (1 + Math.floor(Math.random() * 3)));
}
function updateMadness(dt) {
  const C = DATA.cameo.doctor;
  for (const h of G.heroes) {
    if (!h.mad || h.dead) continue;
    const m = h.mad; m.t += dt; h.stunT = Math.max(h.stunT, 0.05);
    if (m.t >= C.madT && !m.meltStart) { m.meltStart = true; sfx('flesh_rip'); }
    if (m.meltStart && Math.random() < dt * 14) G.parts.push({ x: m.x + (Math.random() - 0.5) * 30, y: m.y - 20 - Math.random() * 30, vx: (Math.random() - 0.5) * 20, vy: 40, t: 0.5, color: goreOn() ? '#5a0a10' : '#1a2a1e', r: 2 + Math.random() * 2 });
    if (m.t >= C.madT + C.meltT) {
      const d = DATA.heroes[h.type];
      h.dead = true; h.melted = true; G.kills++; onKill(h); addScore(10); G.gold += d.reward; if (d.reward) floatText(m.x, m.y - 60, '+' + d.reward + 'G', '#ffd36b'); sfx('coin');
      if (m.floor >= 0) {
        const st = DATA.stat('skeleton', 1);
        G.risen = G.risen || [];
        runStat().risen++; G.risen.push({ id: 'risen' + G.time.toFixed(3) + Math.random(), kind: 'floor', floor: m.floor, x: m.x, y: FLOOR_Y[m.floor], risen: true, unit: { type: 'skeleton', lv: 1, hp: st.hp, maxHp: st.hp, dead: false, cd: 0.6, anim: 0, revived: true, rise: C.riseT, x: m.x } });
        sfx('hit_bone'); burst(m.x, FLOOR_Y[m.floor] - 6, '#c8ffd8', 14, 110);
        floatText(m.x, FLOOR_Y[m.floor] - 110, '…일어나라.', '#c8f0d8');
      }
    }
  }
  if (G.risen) G.risen = G.risen.filter(s => !(s.unit.dead && (s.unit.deadT || 0) > 1.5));
}
// 녹은 자리의 웅덩이 (고어 끄면 어두운 녹색 점액)
function drawMeltPools() {
  const C = DATA.cameo.doctor;
  for (const h of G.heroes) {
    if (!h.mad || !h.mad.meltStart) continue;
    const k = Math.min(1, (h.mad.t - C.madT) / C.meltT);
    ctx.fillStyle = goreOn() ? 'rgba(70,6,10,0.85)' : 'rgba(20,40,28,0.8)';
    ctx.beginPath(); ctx.ellipse(h.mad.x, h.mad.y - 1, 10 + 30 * k, 3 + 4 * k, 0, 0, 7); ctx.fill();
  }
}
function drawCameos() {
  if (!G.cameos) return;
  // 안개
  if (G.fog) {
    const f = G.fog.floor, fy = FLOOR_Y[f], a = Math.min(1, (G.fog.max - G.fog.t) / 0.6, G.fog.t / 0.8) * 0.5;
    for (let k = 0; k < 14; k++) {
      const x = ((k * 97 + G.time * (18 + k % 4 * 6)) % 1260) + 10, y = fy - 20 - (k % 5) * 22;
      const g = ctx.createRadialGradient(x, y, 4, x, y, 70); g.addColorStop(0, 'rgba(200,225,210,' + a + ')'); g.addColorStop(1, 'rgba(200,225,210,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 70, y - 70, 140, 140);
    }
    // QA(미술): 연한 벽 위 연한 초록은 안 보인다 → 층을 병든 초록으로 곱해 어둡게 + 발치에 깔리는 짙은 안개 띠
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(70,120,90,' + a * 1.1 + ')'; ctx.fillRect(40, fy - CEIL, 1200, CEIL); ctx.restore();
    { const g2 = ctx.createLinearGradient(0, fy - 36, 0, fy); g2.addColorStop(0, 'rgba(150,210,170,0)'); g2.addColorStop(1, 'rgba(150,210,170,' + a * 1.2 + ')'); ctx.fillStyle = g2;
      for (let k = 0; k < 11; k++) { const sp = 14 + (k * 37) % 23, x = ((k * 211 + G.time * sp) % 1500) - 120, w = 70 + (k * 53) % 120, hh = 10 + (k * 17) % 16 + 5 * Math.sin(G.time * (0.7 + k * 0.13) + k); ctx.beginPath(); ctx.ellipse(x, fy - 4 - (k % 3) * 5, w, hh, 0.04 * Math.sin(k), 0, 7); ctx.fill(); } }   // QA3: 크기·속도가 제각각인 안개 덩어리 (줄지은 타원 X)
  }
  for (const c of G.cameos) {
    if (c.t < 0) continue;   // 아직 안 내려온 로닌
    const fy = FLOOR_Y[c.floor];
    if (c.who === 'doctor') {
      const inA = Math.min(1, c.t / 0.5), outA = c.t > 2.4 ? Math.max(0, 1 - (c.t - 2.4) / 0.6) : 1;
      const pf = Math.min(1, c.t / 0.5);
      const g = ctx.createRadialGradient(c.x, fy - 40, 4, c.x, fy - 40, 80); g.addColorStop(0, 'rgba(190,230,200,' + 0.45 * (1 - pf * 0.5) * outA + ')'); g.addColorStop(1, 'rgba(190,230,200,0)'); ctx.fillStyle = g; ctx.fillRect(c.x - 80, fy - 120, 160, 120);
      const atk = c.atk > 0; const face = c.face || 1;
      if (!drawCameoRig('doctor', c.x, fy, 84, face < 0, c, { alpha: inA * outA, light: lightAt(c.x, c.floor) }))
      drawSprite(atk ? 'doctor_atk' : 'doctor', c.x + (atk ? face * 6 : 0), fy, 84, face < 0, { alpha: inA * outA, eye: '#b0ffc8', squash: 1 + Math.sin(c.t * 3) * 0.015 });
    } else {
      const t = c.t; let y = fy, sq = 1, key = 'ronin';
      if (t < 0.25) { const k = t / 0.25; y = fy - 150 * (1 - k * k); }
      else if (t < 0.4) sq = 0.85 + 0.15 * ((t - 0.25) / 0.15);
      if (t >= 0.8 && t < 1.8) key = 'ronin_atk';
      const outA = t > 2.2 ? Math.max(0, 1 - (t - 2.2) / 0.4) : 1;
      if (c.slash > 0) { const a = c.slash / 0.45; ctx.save(); ctx.strokeStyle = 'rgba(220,235,255,' + a + ')'; ctx.lineWidth = 3 + 5 * a; ctx.shadowColor = '#9cc8ff'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.moveTo(c.x0 + 20, fy - 48); ctx.lineTo(c.x - 10, fy - 44); ctx.stroke(); ctx.restore();
        ctx.fillStyle = 'rgba(10,10,20,' + 0.5 * a + ')'; for (let k = 1; k <= 3; k++) { const gx = c.x0 - (c.x0 - c.x) * k / 4; ctx.globalAlpha = 0.25 * a; drawSprite('ronin_atk', gx, fy, 80, true, {}); ctx.globalAlpha = 1; } }
      if (!drawCameoRig('ronin', c.x, y, 80, true, c, { squash: sq, alpha: outA, light: lightAt(c.x, c.floor) }))
      drawSprite(key, c.x, y, 80, true, { squash: sq, alpha: outA, eye: '#9cc8ff' });
      if (c.glint > 0) { ctx.fillStyle = 'rgba(230,245,255,' + c.glint / 0.15 + ')'; ctx.beginPath(); ctx.arc(c.x - 10, fy - 42, 4, 0, 7); ctx.fill(); }
    }
  }
}
// ---------- 흑백 공포영화 필름 효과 ----------
function drawFilm(real) {
  const night = G.phase === 'night' || G.screen === 'title';
  // 상시: 아주 옅은 필름 입자·세로 긁힘
  ctx.save();
  ctx.globalAlpha = night ? 0.06 : 0.035; ctx.fillStyle = '#fff';
  for (let i = 0; i < 40; i++) ctx.fillRect(Math.random() * W, Math.random() * H, 1, 1);
  if (Math.random() < 0.06) { ctx.globalAlpha = 0.08; ctx.fillRect(Math.random() * W, 0, 1, H); }
  ctx.restore();
  // 낮↔밤 전환: 흑백으로 깜빡이는 필름
  if ((G.filmT || 0) > 0) {
    const k = G.filmT / 1.2;
    ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = 'rgba(0,0,0,' + k + ')'; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.fillStyle = 'rgba(255,245,220,' + (Math.random() < 0.5 ? 0.12 : 0.02) * k + ')'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,' + 0.35 * k + ')'; ctx.fillRect(0, 0, W, 18 * k); ctx.fillRect(0, H - 18 * k, W, 18 * k);
  }
}
