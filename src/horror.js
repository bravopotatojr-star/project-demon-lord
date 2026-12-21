// horror: 포로 우리·공포 연출(나선·벽 무늬·벽 속 눈·보면 안 될 것)
'use strict';
const CAGE = { x0: 918, x1: 1050, y0: 500, y1: 600, seats: [945, 983, 1021], scale: 0.95 };   // QA: 포로가 점처럼 보이지 않게
function updatePrison(dt) {
  for (const c of G.captures) c.t += dt;
  for (const c of G.captures.filter(c => c.t >= 2.35)) {
    const pr = { type: c.type, seat: G.prisoners.length, state: G.prisoners.length + 1, stT: 0, stDur: 6 + Math.random() * 3, land: 0.3, t: 0, en: DATA.prison.energy };
    G.prisoners.push(pr); runStat().cap++; G.cageShake = 0.3; sfx('cage_slam', { x: 984 }); if (!G.capSaid) { G.capSaid = true; playVoice('nar_capture'); }
    floatText(CAGE.seats[pr.seat], 470, '포로 +1 (몸값 +' + DATA.prison.ransom + 'G/밤)', '#ffd36b');
    if (Math.random() < 0.5) G.texts.push({ x: CAGE.seats[pr.seat], y: 530, msg: pick(DATA.lines.prisonCaught), color: '#fff', t: 2.2, bubble: true });
  }
  G.captures = G.captures.filter(c => c.t < 2.35);
  G.cageShake = Math.max(0, (G.cageShake || 0) - dt);
  updateFeed(dt);
  let tickling = G.prisoners.some(p => p.state === 4);
  for (const p of G.prisoners) {
    p.t += dt; p.stT += dt; p.land = Math.max(0, p.land - dt);
    if (G.phase === 'day') { p.stT = 0; if (p.state === 4) p.state = 1; continue; }
    if (p.stT > p.stDur) {
      p.stT = 0; p.stDur = 6 + Math.random() * 3;
      let n = p.state % 4 + 1; if (n === 4 && tickling) n = 1;
      if (p.state === 2 && Math.random() < 0.5) G.texts.push({ x: CAGE.seats[p.seat], y: 540, msg: pick(DATA.lines.prisonWake), color: '#fff', t: 1.8, bubble: true });
      p.state = n; if (n === 4) tickling = true;
      if (n === 3 && Math.random() < 0.35) G.texts.push({ x: CAGE.seats[p.seat], y: 540, msg: pick(DATA.lines.prisonSweep), color: '#fff', t: 2, bubble: true });
      if (n === 4 && Math.random() < 0.5) G.texts.push({ x: CAGE.seats[p.seat], y: 540, msg: pick(DATA.lines.prisonTickle), color: '#fff', t: 2, bubble: true });
    }
  }
}
// ── 마왕의 식사: 낮 동안 drainEvery초마다 생기가 가장 많은 포로 하나를 빤다 (붉은 생기 줄기 → 마왕 HP +1) ──
function updateFeed(dt) {
  const P = DATA.prison;
  if (G.feed) {
    const f = G.feed; f.t += dt;
    const p = G.prisoners.find(q => q === f.p);
    if (!p) { G.feed = null; return; }
    if (Math.random() < dt * 40) { const sx = CAGE.seats[p.seat], sy = 598 - DATA.heroes[p.type].h * CAGE.scale * 0.6; G.feedFx.push({ x: sx, y: sy, t: 0, k: Math.random() }); }
    if (f.t >= P.drainTime && !f.done) {
      f.done = true; p.en--; p.hit = 0.4;
      const up = G.up ? G.up.lordMax : DATA.lordHp; const hp0 = G.lordHp; G.lordHp = Math.min(up, G.lordHp + P.drainHp);
      floatText(1080, 380, G.lordHp > hp0 ? '생기 흡수! 마왕 HP +' + (G.lordHp - hp0) : '생기 흡수!', '#ff6a6a'); sfx('flesh_rip');
      if (p.en <= 0) prisonerRise(p);
      else if (Math.random() < 0.6) G.texts.push({ x: CAGE.seats[p.seat], y: 520, msg: pick(['으아아… 힘이…', '살려…', '몸이 차가워…', '뼈가… 보여…']), color: '#fff', t: 1.8, bubble: true });
    }
    if (f.t >= P.drainTime + 0.4) G.feed = null;
  } else if (G.phase === 'day' && G.screen === 'play' && G.prisoners.length) {
    G.feedT = (G.feedT || 0) + dt;
    if (G.feedT >= P.drainEvery) {
      G.feedT = 0; const p = G.prisoners.slice().sort((a, b) => b.en - a.en)[0];
      G.feed = { p, t: 0 }; G.feedFx = G.feedFx || [];
      G.lordBubble = { text: pick(['음… 배가 고프군.', '네 생기, 잠시 빌리마.', '후후… 달콤하다.', '버티는 건 내가 아니라 너희다.']), t: 2.4 }; sfx('organ_sting');
    }
  }
  if (G.feedFx) { for (const e of G.feedFx) e.t += dt * 1.3; G.feedFx = G.feedFx.filter(e => e.t < 1); }
}
// FUN-c1 #5: 밤에 포로를 두 번 누르면 몸값을 받고 풀어 준다 (+25G 지금) — 낮의 흡수·해골병을 포기하는 선택
function prisonerClick(x, y) {
  if (G.phase !== 'night' || G.screen !== 'play' || !G.prisoners.length || x < CAGE.x0 - 10 || x > CAGE.x1 + 10 || y < CAGE.y0 - 20 || y > CAGE.y1 + 10) return false;
  const p = G.prisoners.slice().sort((a, b) => Math.abs(CAGE.seats[a.seat] - x) - Math.abs(CAGE.seats[b.seat] - x))[0];
  if (G.ransomPick !== p) { G.ransomPick = p; toast('한 번 더 누르면 몸값 +' + (35 + 15 * (G.week || 1)) + 'G 받고 풀어 준다 (흡수·해골병 포기)', 2.4); sfx('click'); return true; }
  G.ransomPick = null; G.prisoners = G.prisoners.filter(q => q !== p); G.prisoners.forEach((q, i) => { q.seat = i; });
  const rv = 35 + 15 * (G.week || 1); G.gold += rv; floatText(CAGE.seats[0] + 30, 470, '몸값 +' + rv + 'G — 포로를 풀어 줬다', '#ffd36b');   /* fun-c1v #5: 25G는 지키는 것보다 못했다 */ sfx('coin'); G.cageShake = 0.3;
  G.lordBubble = { text: pick(['돈은 생기보다 오래 가지.', '가라. 가서 소문이나 내라.', '…다음엔 더 비싸게 받겠다.']), t: 2.6 };
  return true;
}
// 다 빨린 포로는 우리 안에서 무너져 해골병으로 일어나, 가장 가까운 빈 바닥 칸에 공짜로 선다
function prisonerRise(p) {
  const sx = CAGE.seats[p.seat];
  G.prisoners = G.prisoners.filter(q => q !== p); G.prisoners.forEach((q, i) => { q.seat = i; });
  burst(sx, 560, '#d8d8d8', 18, 140); G.cageShake = 0.4; sfx('mon_die');
  (G.cageRise = G.cageRise || []).push({ x: sx, type: p.type, h: p.h || 60, t: 0, n: 0 });   // FABLE r3 공포: 우리 안에서 포로가 해골로 바뀌는 0.9초
  const slot = G.slots.filter(s => s.kind === 'floor' && !s.unit).sort((a, b) => Math.hypot(a.x - sx, a.y - 600) - Math.hypot(b.x - sx, b.y - 600))[0];
  G.thrallWk = G.thrallWk && G.thrallWk.w === (G.week || 1) ? G.thrallWk : { w: G.week || 1, n: 0 };
  if (slot && G.thrallWk.n < 2) { G.thrallWk.n++;   // QA3: 공짜 해골은 주당 2까지 (1주차가 너무 쉬웠다)
    runStat().risen++; G.later.push({ t: 0.9, fn: () => { if (slot.unit) { G.gold += 30; return; } const st = DATA.stat('skeleton', 1); slot.unit = { type: 'skeleton', lv: 1, invested: 0, cd: 0, anim: 0, pop: 0, hp: st.hp, maxHp: st.hp, dead: false, rise: 0.5, thrall: true };
    G.raiseFx = { x0: sx, y0: 560, x1: slot.x, y1: slot.y - 40, t: 0 };
    floatText(slot.x, slot.y - 100, '포로가 해골병으로 일어섰다!', '#e8e8e8'); } });   /* FABLE r5 공포: 우리 안에서 먼저 일어선 뒤(0.9초) 칸에 선다 */
  } else { G.gold += 30; floatText(sx, 470, '빈 칸이 없다… 뼈를 팔아 +30G', '#ffd36b'); }
  G.lordBubble = { text: '일어나라. 이제 너는 내 것이다.', t: 3 };
}
function drawFeed() {
  const f = G.feed, lx = 1150, ly = 520;
  if (f) { const p = f.p, sx = CAGE.seats[p.seat], sy = 598 - DATA.heroes[p.type].h * CAGE.scale * 0.6, a = Math.min(1, f.t / 0.3) * (f.done ? Math.max(0, 1 - (f.t - DATA.prison.drainTime) / 0.4) : 1);
    const path = () => { ctx.beginPath(); ctx.moveTo(sx, sy); ctx.bezierCurveTo(sx + 40, sy - 70 + Math.sin(G.time * 7) * 12, lx - 60, ly - 80, lx, ly); };
    ctx.save(); ctx.lineCap = 'round'; ctx.globalAlpha = a; ctx.strokeStyle = '#4a0006'; ctx.lineWidth = 7 + Math.sin(G.time * 18) * 1.5; path(); ctx.stroke();   // QA: 레이저가 아니라 굵은 피 줄기
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,40,40,' + 0.5 * a + ')'; ctx.lineWidth = 2.5; ctx.shadowColor = '#ff2020'; ctx.shadowBlur = 16; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -G.time * 90; path(); ctx.stroke(); ctx.restore(); }
  if (G.feedFx) for (const e of G.feedFx) {   // 생기 알갱이가 곡선을 따라 마왕에게 흘러간다
    const f2 = G.feed; if (!f2) break; const p = f2.p, sx = CAGE.seats[p.seat], sy = 598 - DATA.heroes[p.type].h * CAGE.scale * 0.6, t = e.t, u = 1 - t;
    const cx1 = sx + 40, cy1 = sy - 70, cx2 = lx - 60, cy2 = ly - 80;
    const x = u * u * u * sx + 3 * u * u * t * cx1 + 3 * u * t * t * cx2 + t * t * t * lx, y = u * u * u * sy + 3 * u * u * t * cy1 + 3 * u * t * t * cy2 + t * t * t * ly + (e.k - 0.5) * 10;
    ctx.fillStyle = 'rgba(255,' + (60 + 120 * e.k | 0) + ',60,' + (0.9 - 0.5 * t) + ')'; ctx.beginPath(); ctx.arc(x, y, 2 + 2 * e.k, 0, 7); ctx.fill();
  }
  if (f && typeof glowAt === 'function') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowAt('warm', 1150, 510, 120, 90, 0.3); ctx.restore(); ctx.fillStyle = '#ff3030'; ctx.beginPath(); ctx.arc(1146, 506, 3, 0, 7); ctx.fill(); }   // mise-c3 #10: 흡수 중 마왕 눈
  if (G.raiseFx) { const r = G.raiseFx; r.t += G.realDt || 1 / 60; const k = Math.min(1, r.t / 0.6);
    if (r.t < 0.5 && typeof glowAt === 'function') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowAt('cold', r.x1, r.y1 - 50, 40, 140, 0.5 * (1 - r.t / 0.5)); ctx.restore(); }   // 해골 기상 기둥
    ctx.fillStyle = 'rgba(200,255,210,' + (1 - k) * 0.8 + ')'; for (let i = 0; i < 6; i++) { const t = Math.max(0, Math.min(1, k * 1.3 - i * 0.05)); ctx.beginPath(); ctx.arc(r.x0 + (r.x1 - r.x0) * t, r.y0 + (r.y1 - r.y0) * t - Math.sin(Math.PI * t) * 60, 4 - i * 0.5, 0, 7); ctx.fill(); }
    if (r.t > 0.8) G.raiseFx = null; }
}
function prisonerState(p) {
  if (G.lectureT > 0) return 2;
  if (G.phase === 'day' || (G.glimpseScare || 0) > 0) return 1;
  return p.state;
}
function spawnEyes(turrets, delay) {
  if (!DATA.horror.on) return;
  const n = Math.min(2 + (G.day - 2), 6);
  for (const t of turrets) {
    let seed = t.id * 97 + G.day * 13;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const top = FLOOR_Y[t.floor] - CEIL + 10;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r = 52 + rnd() * 40;   // QA5: 터렛 구슬 위에 앉지 않게
      const x = t.x + Math.cos(a) * r; let y = Math.max(top + 25, Math.min(FLOOR_Y[t.floor] - 40, t.y + Math.sin(a) * r * 0.5 + (rnd() - 0.5) * 40));   // QA4: 천장에 한 줄로 서던 것
      for (const o of G.eyeFx) if (Math.hypot(o.x - x, o.y - y) < 14) y = Math.min(FLOOR_Y[t.floor] - 40, y + 16);
      G.eyeFx.push({ x, y, t: -delay - i * 0.04, stay: G.day >= 6 && i === 0 });
    }
  }
  sfx('click');
}
// AAA-c1 #8: 공포 곡선 — 4일째부터 낮에 벽 속 두드림·층이 잠깐 꺼짐이 점점 잦아진다. 7일째 아침은 3초 완전한 정적 뒤 충격
function dreadLevel() { return G.phase === 'day' ? (G.day === 2 ? 0.08 : G.day === 3 ? 0.15 : Math.max(0, Math.min(1, (G.day - 3) / 4))) : 0; }   // FABLE r6 공포: 2~3일에도 벽 두드림만 드물게
function updateDread(dt) {
  if (G.hush != null) { G.hush -= dt; if (G.hush <= 0) { G.hush = null; sfx('organ_sting'); sfx('impact_low'); fxTrauma(0.5, true); G.whiteF = 2; G.lordBubble = { text: '…왔구나.', t: 2.5 }; } }
  G.gutter = G.gutter && G.gutter.t > 0 ? (G.gutter.t -= dt, G.gutter) : null; if (G.knock) { G.knock.t -= dt; if (G.knock.t <= 0) G.knock = null; }
  const d = dreadLevel(); if (d <= 0 || G.paused) return;
  G.dreadT = (G.dreadT == null ? 6 : G.dreadT) - dt;
  if (G.dreadT > 0) return;
  G.dreadT = d < 0.1 ? 30 + Math.random() * 6 : d < 0.2 ? 22 + Math.random() * 5 : 15 - 8 * d + Math.random() * 5;
  const f = Math.floor(Math.random() * 3), x = 160 + Math.random() * 900;
  if (d < 0.2 || Math.random() < 0.55) { SFX_POS = { x, f }; sfx('hit_stone'); setTimeout(() => { SFX_POS = { x: x + 40, f }; sfx('hit_stone'); SFX_POS = null; }, 260 + Math.random() * 200); SFX_POS = null; G.knock = { x, y: FLOOR_Y[f] - 90, t: 0.9 }; }
  else G.gutter = { f, t: 0.5 + 0.5 * d };
}
function drawDread() {
  if (G.gutter) { const f = G.gutter.f, a = Math.min(1, G.gutter.t * 3) * 0.55; ctx.fillStyle = 'rgba(0,0,0,' + a + ')'; ctx.fillRect(0, FLOOR_Y[f] - 150, W, 160); }
  if (G.knock && G.knock.t > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, G.knock.t) * 0.35; ctx.strokeStyle = '#1a0a0a'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(G.knock.x, G.knock.y, 10 + i * 9 + (0.9 - G.knock.t) * 30, 0, Math.PI * 2); ctx.stroke(); } ctx.restore(); }
}
function updateHorror(dt) {
  updateDread(dt);
  for (const e of G.eyeFx) e.t += dt;
  G.eyeFx = G.eyeFx.filter(e => e.stay ? G.phase === 'night' : e.t < 6.6);
  if (G.phase === 'night' && G.eyesNightAt != null && G.nightT >= G.eyesNightAt) {
    G.eyesNightAt = null;
    const eyes = G.slots.filter(s => s.unit && s.unit.type === 'eye');
    spawnEyes(eyes.length ? eyes : [{ id: 99, floor: 2, x: 760, y: 520 }], 0);
    if (!G.saidEyes) { G.saidEyes = true; G.pendingLine = { at: G.nightT + 2.2, text: DATA.lines.lordEyes }; }
  }
  if (G.glimpseT != null) {
    const before = G.glimpseT; G.glimpseT += dt;
    if (before < 0 && G.glimpseT >= 0) sfx('impact_low');
    if (G.glimpseT > 3.4) {
      const L = DATA.lines.glimpse[G.day];
      if (L) { if (L[0] === 'both') { if (G.prisoners.length) G.texts.push({ x: 965, y: 540, msg: L[1], color: '#fff', t: 2.5, bubble: true }); G.lordBubble = { text: L[2], t: 3 }; G.glimpseScare = 10; } else G.lordBubble = { text: L[1], t: 3 }; }
      G.glimpseT = null;
    }
  }
  G.glimpseScare = Math.max(0, (G.glimpseScare || 0) - dt);
  if (G.pendingLine && G.nightT >= G.pendingLine.at) { G.lordBubble = { text: G.pendingLine.text, t: 3 }; G.pendingLine = null; }
}
// B2: 날마다 번지는 벽 무늬 — 밤 시작에 한 번만 그려 캐시
function buildCreep() {
  const cd = (G.day || 1) + 7 * ((G.week || 1) - 1);   // QA(공포): 주가 바뀌어도 이어서 번진다
  if (!DATA.horror.on || cd < 2 || typeof document.createElement !== 'function') { G.creepOld = G.creep = null; return; }
  const R = Math.min(1400, 180 * (cd - 1)), cx = 1172, cy = 540;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.beginPath();
  for (let f = 0; f < 3; f++) x.rect(40, FLOOR_Y[f] - CEIL, 1200, CEIL);
  x.rect(40, SKY_H, 62, FLOOR_Y[0] - SKY_H); x.rect(1176, FLOOR_Y[0] - CEIL, 62, FLOOR_Y[1] - FLOOR_Y[0] + CEIL); x.rect(44, FLOOR_Y[1] - CEIL, 62, FLOOR_Y[2] - FLOOR_Y[1] + CEIL);
  x.clip(); x.lineWidth = 2.2;
  const mob = (typeof innerWidth === "number" && Math.min(innerWidth, innerHeight || 999) < 700) ? 0.6 : 1;   // 사용자: 모바일(작은 화면)에선 물결을 더 약하게
  const base = Math.min(0.24, 0.08 + 0.025 * (cd - 1)) * mob;   // 사용자: 물결무늬 약하게
  // QA4: 동심 물결(나뭇결처럼 보였다) → 한 줄로 감기는 진짜 나선, 한 바퀴 간격 24px, 앞 가장자리는 들쭉날쭉
  const turns = Math.floor((R - 14) / 24);
  for (let k = 0; k < turns; k++) {
    const r0 = 14 + 24 * k, a = base * Math.pow(Math.max(0, 1 - r0 / R), 0.4); if (a < 0.004) continue;
    for (const [col, dr] of [['rgba(6,3,14,' + a + ')', 0], ['rgba(190,160,240,' + Math.min(0.13, a * 0.6) + ')', 1.6]]) {
      x.strokeStyle = col; x.beginPath();
      for (let s = 0; s <= 1.001; s += 0.006) {
        const th = (k + s) * Math.PI * 2, r = 14 + 24 * (k + s) + dr + 3 * Math.sin(5 * th + 0.7 * k) + 1.5 * Math.sin(11 * th);
        const px = cx + Math.cos(th) * r, py = cy + Math.sin(th) * r;
        s === 0 ? x.moveTo(px, py) : x.lineTo(px, py);
      }
      if (r0 > R * 0.8) x.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(k * 2.3)); x.stroke(); x.globalAlpha = 1;
    }
  }
  // 벽 칸·횃불 자리는 비켜 자람
  x.globalCompositeOperation = 'destination-out';
  for (const sl of G.slots) if (sl.kind === 'wall') { x.beginPath(); x.arc(sl.x, sl.y, 30, 0, 7); x.fill(); }
  for (let f = 0; f < 3; f++) for (const tx of TORCH_X[f]) { x.beginPath(); x.arc(tx, FLOOR_Y[f] - 112, 26, 0, 7); x.fill(); }
  G.creepOld = G.creep; G.creep = c; G.creepFade = 0;
}
function drawHorrorBack() {
  if (G.glimpseStain && IMG.glimpse_stain && IMG.glimpse_stain.ok) for (const k in G.glimpseStain) { const p = G.glimpseStain[k]; ctx.save(); ctx.globalAlpha = 0.8; ctx.drawImage(IMG.glimpse_stain, p.x - 60, p.fy - 130, 120, 120); ctx.restore(); }   // 서 있던 자리에 남는 소용돌이 얼룩
  if (!DATA.horror.on) return;
  const k = (G.day - 1) / 6;
  // B2
  if (k <= 0) return;
  // B1: 왕좌 벽 로그 나선 + 입구 나선 끈
  const spin = (G.phase === 'night' ? 0.2 : 0.12) * (G.lordHp <= 5 ? 2 : 1);
  const phi = -G.time * spin, thMax = 6 * Math.PI * (0.4 + 0.6 * k);
  for (const [col, off] of [['rgba(10,6,20,' + (0.10 + 0.18 * k) + ')', 0], ['rgba(170,140,220,' + (0.08 + 0.22 * k) + ')', 0.05]]) {
    ctx.strokeStyle = col; ctx.lineWidth = off ? 1.5 : 1.2; ctx.beginPath();
    for (let th = 0; th <= thMax; th += 0.08) { const r = 4 * Math.exp(0.16 * th); const px = 1150 + Math.cos(th + phi + off) * r, py = 520 + Math.sin(th + phi + off) * r; th === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(40,30,70,' + (0.05 + 0.12 * k) + ')'; ctx.lineWidth = 1;
  for (const cy of [200, 240, 280]) { ctx.beginPath(); for (let th = 0; th <= 4 * Math.PI; th += 0.12) { const r = 1.6 * th; const px = 71 + Math.cos(th + G.time * 0.3) * r, py = cy + Math.sin(th + G.time * 0.3) * r; th === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); } ctx.stroke(); }
}
function glimpseFloor() { return { 3: 0, 5: 1, 7: 2 }[G.day]; }
function drawGlimpse() {
  const t = G.glimpseT; if (t == null || t < 0 || t > 0.4 || G.screen !== 'play') return;
  const pos = { 3: [1150, 300], 5: [330, 450], 7: [890, 600] }[G.day]; if (!pos) return;
  const [x, fy] = pos;
  if (IMG.glimpse && IMG.glimpse.ok) { const a2 = t < 0.3 ? 0.95 : 0.12; ctx.save(); ctx.globalAlpha = a2; drawSprite('glimpse', x, fy, 128, false, { rot: 0.04 * Math.sin(t * 90), light: { k: 0.8, side: (glimpseTorch() || x) >= x ? 1 : -1 } }); ctx.restore(); G.glimpseStain = G.glimpseStain || {}; G.glimpseStain[G.day] = { x, fy }; return; }   // QA: 그림 에셋
  ctx.save(); ctx.globalAlpha = t < 0.3 ? 0.92 : 0.12; ctx.fillStyle = '#000'; ctx.strokeStyle = '#000';
  const top = fy - 136;
  ctx.save(); ctx.translate(x, top + 15); ctx.rotate(0.26); ctx.beginPath(); ctx.ellipse(0, 0, 11, 15, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(235,235,255,0.95)'; ctx.beginPath(); ctx.arc(-3, -1, 1.4, 0, 7); ctx.arc(3, -1, 1.4, 0, 7); ctx.fill(); ctx.restore();
  ctx.fillRect(x - 2, top + 28, 4, 6);
  ctx.beginPath(); ctx.moveTo(x - 22, top + 34); ctx.lineTo(x + 22, top + 34); ctx.lineTo(x + 9, fy); ctx.lineTo(x - 9, fy); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 22, top + 36); ctx.quadraticCurveTo(x - 30, fy - 30, x - 24, fy - 6); ctx.moveTo(x + 22, top + 36); ctx.quadraticCurveTo(x + 30, fy - 30, x + 24, fy - 6); ctx.stroke();
  ctx.restore();
}
function drawEyes() {
  const cs = G.slots[G.cursor] || G.slots[0], tx = mouse.x >= 0 ? mouse.x : cs.x, ty = mouse.y >= 0 ? mouse.y : cs.y;
  for (const e of G.eyeFx) {
    if (e.t < 0) continue;
    let open; const T = e.t;
    if (e.stay && T > 1.45) open = (Math.floor(T / 8) !== Math.floor((T - 0.1) / 8)) ? 0 : 0.35;
    else open = T < 0.25 ? 1 - (1 - T / 0.25) ** 2 : T < 1.45 ? 1 : T < 1.57 ? 1 - (T - 1.45) / 0.12 : 0;
    const a = e.stay && T > 1.45 ? 0.35 : 1;
    if (open <= 0) { const sc = T < 6.6 ? 0.25 * (1 - (T - 1.57) / 5) : 0; if (sc > 0) { ctx.strokeStyle = 'rgba(20,10,30,' + sc + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(e.x - 6, e.y); ctx.lineTo(e.x + 6, e.y); ctx.stroke(); } continue; }
    const hgt = 5 * open;
    { const g = ctx.createRadialGradient(e.x, e.y, 2, e.x, e.y, 13); g.addColorStop(0, 'rgba(8,2,10,' + 0.85 * a * open + ')'); g.addColorStop(1, 'rgba(8,2,10,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(e.x, e.y, 13, 9, 0, 0, 7); ctx.fill(); }   // QA(공포): 스티커가 아니라 벽에 파인 눈구멍
    ctx.save(); ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(e.x - 6, e.y); ctx.quadraticCurveTo(e.x, e.y - hgt * 0.9, e.x + 6, e.y); ctx.quadraticCurveTo(e.x, e.y + hgt * 0.9, e.x - 6, e.y); ctx.closePath();
    { const sg = ctx.createRadialGradient(e.x, e.y, 1, e.x, e.y, 7); sg.addColorStop(0, 'rgba(214,196,160,0.9)'); sg.addColorStop(1, 'rgba(120,70,60,0.9)'); ctx.fillStyle = sg; } ctx.fill(); ctx.clip();   // QA3: 흰 진주알 X → 누렇고 가장자리가 충혈된 눈알
    ctx.strokeStyle = 'rgba(170,20,30,0.7)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let v = 0; v < 4; v++) { const sd = v < 2 ? -1 : 1, yy = e.y + (v % 2 ? 1.2 : -1); ctx.moveTo(e.x + 6 * sd, yy); ctx.quadraticCurveTo(e.x + 4 * sd, yy + (v % 2 ? 1 : -1), e.x + 2.5 * sd, yy + 0.4); } ctx.stroke();   // 핏발
    const ang = Math.atan2(ty - e.y, tx - e.x), ix = e.x + Math.cos(ang) * 2.5, iy = e.y + Math.sin(ang) * 1.2;
    ctx.fillStyle = '#c070ff'; ctx.beginPath(); ctx.arc(ix, iy, 1.8, 0, 7); ctx.fill(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(ix, iy, 0.8, 0, 7); ctx.fill();
    ctx.restore();
  }
}
function drawCage() {
  const C = CAGE, sh = (G.cageShake || 0) > 0 ? Math.sin(G.time * 190) * 3 * (G.cageShake / 0.3) : 0;
  ctx.save(); ctx.translate(sh, 0);
  // 사슬
  const cx = (C.x0 + C.x1) / 2;
  // 포로 실루엣이 벽에 묻히지 않게 우리 안쪽에 따뜻한 역광
  if (G.prisoners.length || G.captures.length) { const gr = ctx.createRadialGradient(cx, 560, 8, cx, 560, 80); gr.addColorStop(0, 'rgba(255,160,90,0.32)'); gr.addColorStop(1, 'rgba(255,160,90,0)'); ctx.fillStyle = gr; ctx.fillRect(C.x0 - 20, C.y0 - 20, C.x1 - C.x0 + 40, 140); }
  ctx.strokeStyle = '#120e16'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, 460); ctx.lineTo(cx, C.y0); ctx.stroke();
  for (let y = 464; y < C.y0; y += 8) { ctx.beginPath(); ctx.ellipse(cx, y, 2, 3, 0, 0, 7); ctx.stroke(); }
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(cx, 600, 70, 5, 0, 0, 7); ctx.fill();
  // 포로
  G.prisoners.forEach(p => drawPrisoner(p));
  if (G.cageRise && G.cageRise.length) { const dt = G.realDt || 1 / 60; G.cageRise = G.cageRise.filter(r => (r.t += dt) < 0.9);
    for (const r of G.cageRise) { const t = r.t, H = r.h * CAGE.scale;
      if (r.n < 3 && t > 0.3 + r.n * 0.1) { r.n++; try { sfx('hit_bone'); } catch (e) {} if (r.n === 1) G.cageShake = Math.max(G.cageShake || 0, 0.3); }   // 뼈 소리 세 번
      if (t < 0.3 && r.type && IMG[r.type]) { ctx.save(); ctx.translate(r.x, 600); ctx.scale(1 - t, 1); drawSprite(r.type, 0, 0, H, true, { alpha: 1 - t / 0.3 }); ctx.restore(); }   // 몸이 무너진다
      const cold = t < 0.3 ? t / 0.3 : t < 0.6 ? 1 : 1 - (t - 0.6) / 0.3, gr = ctx.createRadialGradient(r.x, 570, 4, r.x, 570, 84); gr.addColorStop(0, 'rgba(160,210,255,' + 0.8 * cold + ')'); gr.addColorStop(1, 'rgba(160,210,255,0)'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(r.x - 84, 500, 168, 102); ctx.restore();
      const up = t < 0.6 ? 0.6 : 0.6 + 0.4 * ((t - 0.6) / 0.3); drawSprite('skeleton', r.x, 600, H * 1.05 * up, true, { alpha: Math.min(1, t / 0.3), eye: '#9fd8ff' }); } }   // 그 자리에 해골이 일어선다
  // 떨어지는 중인 포로
  for (const c of G.captures) if (c.t >= 2.0) { const k = (c.t - 2) / 0.35; drawSprite(c.type, C.seats[c.seat], 460 + (598 - 460) * k * k, c.h * CAGE.scale, true, {}); }
  // 창살 (V2R2 미술: 고딕 철장 그림)
  if (IMG.ui_cage_front && IMG.ui_cage_front.ok) { ctx.drawImage(IMG.ui_cage_front, 918, 492, 132, 110); ctx.restore(); return; }
  ctx.fillStyle = '#120e16'; ctx.fillRect(C.x0, C.y0, C.x1 - C.x0, 4); ctx.fillRect(C.x0, C.y1 - 4, C.x1 - C.x0, 4);
  for (let k = 0; k < 8; k++) { const x = 926 + 16 * k; ctx.fillStyle = '#120e16'; ctx.fillRect(x, C.y0, 2, C.y1 - C.y0); ctx.fillStyle = 'rgba(255,170,90,0.35)'; ctx.fillRect(x + 2, C.y0, 1, C.y1 - C.y0); }
  ctx.fillStyle = '#120e16'; ctx.fillRect(C.x0, C.y0, 2, C.y1 - C.y0); ctx.fillRect(C.x1 - 2, C.y0, 2, C.y1 - C.y0);
  ctx.strokeStyle = '#3a3040'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(1041, 556, 4, 0, 7); ctx.stroke();
  ctx.restore();
}
function drawPrisoner(p) {
  const d = DATA.heroes[p.type], x0 = CAGE.seats[p.seat], h = d.h * CAGE.scale, st = prisonerState(p), t = p.t;
  let x = x0, y = 598, rot = 0, sq = p.land > 0 ? 0.8 + 0.2 * (1 - p.land / 0.3) : 1, bob = 0;
  ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'center';
  if (st === 1) { x += Math.sin(t * 40) * 1.5; sq *= 0.97; const dp = (t % 2) / 0.5; if (dp < 1) { ctx.fillStyle = 'rgba(255,255,255,' + (1 - dp) + ')'; ctx.beginPath(); ctx.arc(x0 + 6, y - h + 8 + dp * 10, 1.5, 0, 7); ctx.fill(); } }
  else if (st === 2) { const lt = G.lectureT > 0 ? 4 - G.lectureT : p.stT; rot = lt > 6 && lt < 6.1 ? 0 : Math.min(0.25, lt / 2 * 0.25); const zt = (lt % 1.2) / 1.2; ctx.fillStyle = 'rgba(230,230,255,' + (1 - zt) + ')'; ctx.fillText('z', x0 + 8, y - h - 4 - zt * 18); }
  else if (st === 3) { rot = Math.sin(t * 4) * 0.10; const bx = x0 - 8 + Math.sin(t * 4) * 10; ctx.strokeStyle = '#4a3a50'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x0 - 4, y - 26); ctx.lineTo(bx, y); ctx.moveTo(bx - 4, y); ctx.lineTo(bx + 4, y); ctx.stroke(); }
  else if (st === 4) { bob = Math.abs(Math.sin(t * 14)) * 5; rot = Math.sin(t * 14) * 0.12; const fx = x0 + 10 + Math.sin(t * 10) * 8, fy = y - h * 0.55; ctx.strokeStyle = '#120e16'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0 + 14, CAGE.y0); ctx.lineTo(fx, fy - 14); ctx.quadraticCurveTo(fx + 6, fy - 6, fx, fy + 2); ctx.stroke(); if ((t % 0.6) < 0.4) { ctx.fillStyle = '#ffe9a8'; ctx.fillText('ㅋㅋ', x0, y - h - 6); } }
  if (G.lordHit > 0) bob += 6 * (G.lordHit / 0.5);
  const dry = (DATA.prison.energy - (p.en != null ? p.en : DATA.prison.energy)) / DATA.prison.energy, fed = G.feed && G.feed.p === p;
  if (fed) { x += Math.sin(t * 55) * 2.5; rot += Math.sin(t * 23) * 0.12; sq *= 1 - 0.05 * Math.abs(Math.sin(t * 9)); }
  p.hit = Math.max(0, (p.hit || 0) - (G.realDt || 1 / 60));
  const pfl = fed ? 0.25 + 0.2 * Math.sin(t * 30) : p.hit > 0 ? p.hit * 2 : 0;
  if (!drawStillRig(p.type, x, y - bob, h * (1 - 0.12 * dry), true, { rot, flash: pfl, flashCol: fed ? '#ff3030' : null, shadow: false }, P => {
    P.squash = sq; const sh = st === 1 ? Math.sin(t * 40) * 0.08 : 0;
    P.shF = 0.5 + sh; P.elF = 1.6; P.shB = 0.4 - sh; P.elB = 1.7; P.head = 0.25 + 0.5 * dry; P.torso = 0.15 + 0.35 * dry;   // 묶인 손·숙인 고개, 마를수록 더 꺾인다
    if (st === 2) { P.head = 0.6; P.torso = 0.25; }
    if (st === 4) { P.shF = -2.2 + 0.3 * Math.sin(t * 14); P.elF = 0.4; P.head = -0.3; }   // 쇠창살을 잡고 흔든다
    if (fed) { P.head = -0.5 + 0.2 * Math.sin(t * 23); P.torso = -0.2; P.shF = -0.6 + 0.5 * Math.sin(t * 31); P.shB = -0.4 - 0.5 * Math.sin(t * 29); P.elF = 0.3; P.elB = 0.3; }   // 경련: 고개를 젖히고 팔을 떤다
    P.kneeF = 0.15 + 0.3 * dry; P.kneeB = 0.15 + 0.3 * dry; }, p.rg || (p.rg = { capeA: 0, capeV: 0 })))
  drawSprite(p.type, x, y - bob, h * (1 - 0.12 * dry), true, { rot, squash: sq, sx: 1 - 0.3 * dry, flash: pfl });
}
function drawCaptures() {
  for (const c of G.captures) {
    const t = c.t; if (t >= 2.0) continue;
    if (t < 0.35 && typeof glowAt === 'function') glowAt('dark', c.x, c.y - 40, 360, 220, 0.5 * (1 - t / 0.35));   // mise-c3 #10: 주변을 눌러 스포트
    if (t >= 0.5 && t < 1.6 && typeof glowAt === 'function') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowAt('cold', c.x - c.dir * 28, c.y - 30, 80, 80, 0.35); ctx.restore(); }
    const fy = c.y; const lie = Math.min(1, t / 0.3), ease = 1 - (1 - lie) ** 2;
    const drag = t < 0.8 ? 0 : Math.min(1, (t - 0.8) / 0.8) * 40 * -c.dir;
    const sink = t < 1.6 ? 0 : Math.min(1, (t - 1.6) / 0.4) * 60;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, fy + 1); ctx.clip();
    if (!drawStillRig(c.type, c.x + drag, fy + sink, c.h, c.dir < 0, { rot: -c.dir * 1.2 * ease, flash: t < 0.08 ? 0.9 : 0 }, P => { const k = ease; P.head = 0.5 * k; P.shF = -1.6 * k + 0.2 * Math.sin(G.time * 18) * (t > 0.8 ? 1 : 0); P.shB = -1.3 * k; P.kneeF = 0.6 * k; P.kneeB = 0.3 * k; P.hipF = -0.3 * k; }))   // 끌려가며 팔을 허우적
      drawSprite(c.type, c.x + drag, fy + sink, c.h, c.dir < 0, { rot: -c.dir * 1.2 * ease, flash: t < 0.08 ? 0.9 : 0 });
    if (t < 1.6) { ctx.fillStyle = '#ffe080'; ctx.font = 'bold 14px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('✦ ✦', c.x + drag + Math.sin(G.time * 12) * 5, fy - 30); }
    if (t >= 0.5) {
      const rise = t < 0.8 ? (1 - (t - 0.5) / 0.3) * 52 : 0; const sk = Math.sin(G.time * 25) * 0.08 * (t > 0.8 && t < 1.6 ? 1 : 0);
      if (!drawStillRig('skeleton', c.x - c.dir * 28 + drag, fy + rise + sink, 52 / RIG_SCALE * 1.25, c.dir > 0, { rot: sk }, P => { P.shF = -1.4; P.elF = 0.3; P.shB = -1.2; P.torso = 0.35; P.hipF = -0.4; P.kneeF = 0.5; P.kneeB = 0.4; }))   // 해골이 두 팔로 잡아끈다
        drawSprite('skeleton', c.x - c.dir * 28 + drag, fy + rise + sink, 52, c.dir > 0, { rot: sk });
    }
    ctx.restore();
    if (t >= 1.6) { ctx.fillStyle = '#000'; ctx.fillRect(c.x + drag - 30, fy, 60, 4); ctx.fillStyle = 'rgba(255,200,120,0.5)'; ctx.fillRect(c.x + drag - 30, fy - 1, 60, 1); }
  }
}

function drawCreep() {   // QA3: 어둠·안개 층 위에 그려야 보인다 (전엔 아래 깔려 묻혔다)
  if (!DATA.horror.on) return;
  if (G.creepOld) { ctx.globalAlpha = 1 - G.creepFade; ctx.drawImage(G.creepOld, 0, 0); }
  if (G.creep) { ctx.globalAlpha = G.creepFade; ctx.drawImage(G.creep, 0, 0); }
  { const t = G.glimpseT, gf = typeof glimpseFloor === 'function' ? glimpseFloor() : null; if (G.creep && t != null && t >= 0 && t < 0.3 && gf != null && G.screen === 'play') {   // mise-c3 #6: 그 층의 나선이 0.3초 번쩍
    ctx.save(); ctx.beginPath(); ctx.rect(40, FLOOR_Y[gf] - CEIL, 1200, CEIL); ctx.clip(); ctx.globalAlpha = Math.min(0.5, 0.5 * (1 - t / 0.3)); ctx.drawImage(G.creep, 0, 0); ctx.drawImage(G.creep, 0, 0); ctx.restore(); } }
  ctx.globalAlpha = 1;
}
