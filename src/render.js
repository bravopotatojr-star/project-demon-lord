// render: 그리기 전부
'use strict';
// ---------- 그리기 ----------
let rockPat = null, brickPat = null;
// rock.png의 깨끗한 왼쪽 위 1/4만 잘라 거울 반복 → 이음새·겹침 자국 없는 타일
function cleanRock() {
  const im = IMG.rock, n = Math.floor(Math.min(im.width, im.height) / 2);
  const c = document.createElement('canvas'); c.width = c.height = n * 2; const x = c.getContext('2d');
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { x.save(); x.translate(sx < 0 ? n * 2 : 0, sy < 0 ? n * 2 : 0); x.scale(sx, sy); x.drawImage(im, 0, 0, n, n, 0, 0, n, n); x.restore(); }
  return c;
}
// 피격 번쩍임용: 실루엣 모양 그대로 칠한 캐시 캔버스
// D-47 성능: 다 만든 캐시 그림은 ImageBitmap(GPU 텍스처)으로 바꿔 둔다 — 캔버스 수백 장이 GPU 한도를 넘어 매 프레임 다시 올라가던 것
function toBmp(set, c) { set(c); if (typeof createImageBitmap === 'function') createImageBitmap(c).then(b => { set(b); c.width = 0; c.height = 0; }).catch(() => {}); return c; }   /* 메모리: 비트맵으로 바꾼 뒤 원래 캔버스는 바로 비운다 (아이폰은 늦게 치운다) */
const TINT = {};
function tintOf(key, im) {
  if (TINT[key]) return TINT[key];
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffe2d0'; x.fillRect(0, 0, c.width, c.height);
  return toBmp(v => TINT[key] = v, c);
}
// 횃불 빛 (사용자: 횃불 근처에선 실루엣만 보이면 안 된다)
// 가장 가까운 횃불까지 거리로 세기 k(0~1)와 빛이 오는 쪽 side(+1 = 오른쪽)
const BRAZIER = { x: 790, y: 410 };
let DARKM = null;   // mise-c3 #1: 층마다 어둠을 깔고 빛 자리만 뚫은 마스크 한 장 (한 번만 그림)
function darkMask() {
  if (DARKM) return DARKM; const gw = IMG.glow_warm; if (!gw || !gw.ok) return null;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = 'rgba(6,4,16,0.46)'; for (let f = 0; f < 3; f++) x.fillRect(40, FLOOR_Y[f] - CEIL, 1200, CEIL + 8);   // 사용자: 배경이 살게 0.55 → 0.46
  x.globalCompositeOperation = 'destination-out';
  for (let f = 0; f < 3; f++) for (const tx of TORCH_X[f]) x.drawImage(gw, tx - 180, FLOOR_Y[f] - 82 - 150, 360, 300);
  x.drawImage(gw, BRAZIER.x - 130, BRAZIER.y - 130, 260, 260); x.drawImage(gw, 1150 - 200, FLOOR_Y[2] - 20 - 150, 400, 300);
  x.drawImage(gw, 70 - 160, 160 - 160, 320, 320);   // 입구 달빛
  return toBmp(b => { DARKM = b; }, c);
}
function glowAt(key, x, y, w, h, a) { const im = IMG['glow_' + key]; if (!im || !im.ok || a <= 0.005) return false; const ga = ctx.globalAlpha; ctx.globalAlpha = ga * Math.min(1, a); ctx.drawImage(im, x - w / 2, y - h / 2, w, h); ctx.globalAlpha = ga; return true; }
function lightAt(x, floor) {
  const xs = TORCH_X[floor]; if (!xs) return null;
  let best = 1e9, tx = x; for (const t of xs) if (Math.abs(t - x) < best) { best = Math.abs(t - x); tx = t; }
  const R = 175; let out = null;
  if (best < R) { const fl = 0.9 + 0.1 * Math.sin(AMB() * 11 + tx * 0.07) * Math.sin(AMB() * 7.3 + tx);   /* 사용자: 횃불은 ×4에서도 1배속 */ out = { k: Math.pow(1 - best / R, 1.3) * fl, side: tx >= x ? 1 : -1 }; }
  if (floor === 1) { const d = Math.abs(x - BRAZIER.x); if (d < 150) { const k = 0.6 * (1 - d / 150); if (!out || k > out.k) out = { k, side: BRAZIER.x >= x ? 1 : -1 }; } }   // mise-c3 #2: 2층 화로
  for (const m of torchCarriers(floor)) { const d = Math.abs(m.x - x); if (d < 1 || d >= 90) continue; const k = 0.3 * (1 - d / 90); if (!out || k > out.k) out = { k, side: m.x >= x ? 1 : -1 }; }   // mise-c1v #8: 횃불잡이가 들고 다니는 빛
  return out;
}
function torchCarriers(floor) { return G.heroes.filter(h => h.type === 'torchbearer' && h.floor === floor && !h.dead).slice(0, 4).map(h => ({ x: h.x + (h.dir || 1) * 10, y: h.y - 104, a: h.dead ? Math.max(0, 1 - (h.deadT || 0) / 0.4) : 1 })); }
function drawDayVignette() {   // mise-c2 #8: 낮도 안전하지 않다
  if (G.phase !== 'day' || G.screen !== 'play') return;
  const v = ctx.createRadialGradient(W / 2, H / 2, W * 0.45, W / 2, H / 2, W * 0.85); v.addColorStop(0, 'rgba(10,6,20,0)'); v.addColorStop(1, 'rgba(10,6,20,' + (G.day >= 4 ? 0.36 : 0.28) + ')'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
function drawCarriedLight() {
  if (!G.heroes.some(h => h.type === 'torchbearer')) return;
  const night = G.phase === 'night'; ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let f = 0; f < 3; f++) for (const m of torchCarriers(f)) {
    const fl = 0.85 + Math.sin(AMB() * 9 + m.x) * 0.08 + Math.sin(AMB() * 23 + m.x * 3) * 0.05;   /* 사용자: 횃불은 ×4에서도 1배속 (횃불잡이도) */
    const g = ctx.createRadialGradient(m.x, m.y, 4, m.x, m.y, 110 * fl); g.addColorStop(0, 'rgba(255,168,72,' + (night ? 0.38 : 0.22) * fl * m.a + ')'); g.addColorStop(1, 'rgba(255,168,72,0)');
    ctx.fillStyle = g; ctx.fillRect(m.x - 115, m.y - 115, 230, 230);
    const c = ctx.createRadialGradient(m.x, m.y, 1, m.x, m.y, 24); c.addColorStop(0, 'rgba(255,225,160,' + 0.45 * fl * m.a + ')'); c.addColorStop(1, 'rgba(255,190,100,0)'); ctx.fillStyle = c; ctx.fillRect(m.x - 26, m.y - 26, 52, 52);
  }
  ctx.restore();
}
const WARM = {};
function warmOf(key, im) {
  if (WARM[key]) return WARM[key];
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffb060'; x.fillRect(0, 0, c.width, c.height);
  return toBmp(v => WARM[key] = v, c);
}
function drawSprite(key, x, footY, h, flip, opts = {}) {
  const im = IMG[key];
  if (im && im.ok) {
    let w = h * im.width / im.height;
    if (opts.maxW && w > opts.maxW) { h *= opts.maxW / w; w = opts.maxW; }
    ctx.save(); ctx.translate(x, footY);
    if (opts.rot) ctx.rotate(opts.rot);
    if (flip) ctx.scale(-1, 1);
    if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
    if (opts.squash) ctx.scale(1, opts.squash);
    if (opts.sx) ctx.scale(opts.sx, 1);
    // 걷기 4박자: 디딤 → 지나감 → 반대 디딤 → 지나감. 박자 끝 30%는 다음 그림으로 겹쳐 넘어간다(뚝뚝 끊기지 않게)
    const has = k => IMG[k] && IMG[k].ok ? k : null;
    let wkey = null, nkey = null, nw = 0;
    if (opts.cycle != null && has(key + '_walk')) {
      const seq = [key + '_walk', has(key + '_walk_pass') || key, has(key + '_walk2') || key, has(key + '_walk_pass') || key];
      const b = Math.floor(opts.cycle), f = opts.cycle - b;
      wkey = seq[((b % 4) + 4) % 4]; nkey = seq[(((b + 1) % 4) + 4) % 4];
      const t = Math.max(0, (f - 0.7) / 0.3); nw = nkey !== wkey ? t * t * (3 - 2 * t) : 0;
      if (wkey === key) wkey = '__base';
    }
    const body = (img, dx = 0, dy = 0) => {
      if (wkey) ctx.drawImage(img, -w / 2 + dx, -h + dy, w, h);   // 걷기 그림(미술 감독)
      else if (opts.stride) {
        // 다리 흔들기: 허리선(cut)을 축으로 아랫부분만 기울인다(전단). 허리에서 이어진 채 앞뒤로 흔들림
        const cut = 0.66, sh = img.height * cut, k = opts.stride * 0.32;
        ctx.drawImage(img, 0, 0, img.width, sh + 1, -w / 2 + dx, -h + dy, w, h * cut + h / img.height);
        ctx.save(); ctx.translate(dx, dy - h * (1 - cut)); ctx.transform(1, 0, -k, 1, 0, 0);
        ctx.drawImage(img, 0, sh, img.width, img.height - sh, -w / 2, 0, w, h * (1 - cut));
        ctx.restore();
      } else ctx.drawImage(img, -w / 2 + dx, -h + dy, w, h);
    };
    const bkey = wkey && wkey !== '__base' ? wkey : key, base = IMG[bkey], L = opts.light;
    if (L && L.k > 0.02) {   // 1) 빛 쪽 가장자리: 따뜻한 윤곽선(림 라이트)
      const ga = ctx.globalAlpha, off = Math.max(1.2, h * 0.022) * L.side * (flip ? -1 : 1);
      ctx.globalAlpha = ga * Math.min(1, L.k * 1.25); body(warmOf(bkey, base), off, -0.6); ctx.globalAlpha = ga;
    }
    body(base);
    if (nw > 0.01) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * nw; body(IMG[nkey]); ctx.globalAlpha = ga; }
    if (L && L.k > 0.02) {   // 2) 빛 받은 형태: _lit 그림이 있으면 겹쳐서 갑옷·천·얼굴이 드러나게
      const lit = IMG[bkey + '_lit'];
      const ga = ctx.globalAlpha;
      if (lit && lit.ok) { ctx.globalAlpha = ga * Math.min(0.92, L.k * 1.1); body(lit); }
      else { ctx.globalAlpha = ga * L.k * 0.22; body(warmOf(bkey, base)); }   // 아직 없으면 은은한 주황 빛만
      ctx.globalAlpha = ga;
    }
    if (opts.flash) { ctx.globalAlpha = Math.min(1, opts.flash) * (opts.alpha ?? 1); ctx.drawImage(tintOf(key, im), -w / 2, -h, w, h); }
    ctx.restore();
    return w;
  }
  // 그림이 아직 없을 때 임시 실루엣
  ctx.save(); ctx.translate(x, footY); if (flip) ctx.scale(-1, 1);
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.45, h * 0.22, h * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -h * 0.92, h * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = opts.eye || '#ff4040'; ctx.fillRect(h * 0.03, -h * 0.95, 4, 3);
  ctx.restore();
  return h * 0.5;
}
function corridorRect(x, y, w, h) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#221c3a'); g.addColorStop(0.5, '#5a4060'); g.addColorStop(1, '#8a6060');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  // 뒷벽 벽돌 결 (곱하기로 음영만 입힘)
  if (brickPat) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.5; ctx.fillStyle = brickPat; ctx.fillRect(x, y, w, h); ctx.restore(); }
}
function corridorShade(x, y, w, h) {
  // 천장 쪽 그림자, 양 끝 어둠 → 굴 같은 깊이
  const t = ctx.createLinearGradient(0, y, 0, y + 40); t.addColorStop(0, 'rgba(5,4,12,0.75)'); t.addColorStop(1, 'rgba(5,4,12,0)');
  ctx.fillStyle = t; ctx.fillRect(x, y, w, 40);
  const fl = ctx.createLinearGradient(0, y + h - 10, 0, y + h); fl.addColorStop(0, 'rgba(0,0,0,0)'); fl.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = fl; ctx.fillRect(x, y + h - 10, w, 10);
}
// ART2 (미술 감독 spec): 층마다 그린 배경 → 흑백 보정 → 빛 웅덩이(더하기) → 횃불. 앞쪽은 drawWorldFront
const ok = k => IMG[k] && IMG[k].ok;
function glimpseTorch() { const pos = { 3: [1150, 0], 5: [330, 1], 7: [890, 2] }[G.day]; if (!pos) return null; let b = null, bd = 1e9; for (const t of TORCH_X[pos[1]]) { const d = Math.abs(t - pos[0]); if (d < bd) { bd = d; b = t; } } return b; }
let TORCH_ORDER = null;
function torchOut(x, f) {   // mise-c3 #5: 패배 — 왕좌에서 먼 횃불부터 0.08초 간격으로 꺼진다 (각 0.15초)
  if (!TORCH_ORDER) { TORCH_ORDER = []; for (let ff = 0; ff < 3; ff++) for (const tx of TORCH_X[ff]) TORCH_ORDER.push({ k: ff + ':' + tx, d: Math.hypot(tx - 1172, FLOOR_Y[ff] - 600) }); TORCH_ORDER.sort((a, b) => b.d - a.d); }
  const i = TORCH_ORDER.findIndex(o => o.k === f + ':' + x); return Math.max(0, 1 - Math.max(0, G.endT - i * 0.08) / 0.15);
}
function torchIn(x, f) { torchOut(x, f); const i = TORCH_ORDER.length - 1 - TORCH_ORDER.findIndex(o => o.k === f + ':' + x); return Math.max(0.15, Math.min(1, ((G.nightT || 0) - i * 0.08) / 0.15)); }
// 성능(사용자: 아름다움은 그대로): 큰 배경 그림을 매 프레임 줄여 그리지 않고, 지금 화면 배율로 한 번 고품질로 줄여 둔다 (픽셀 1:1)
const FIT_SEEN = [];
function fitPrewarm() {   // 낮 배율(×1.08) 배경을 밤 동안 한 프레임에 한 장씩 미리 만든다 (첫 낮이 시작될 때 큰 그림 9장을 한꺼번에 만들던 끊김)
  if (G.phase !== 'night' || G.screen !== 'play' || (G.nightT || 0) < 0.8 || VIEW.fill) return;
  for (const im of FIT_SEEN) { const F = im.__fit2; if (F && F[1] && F[1].res === RES) continue; ctx.save(); ctx.setTransform(RES * 1.08, 0, 0, RES * 1.08, 0, 0); const r = fitImg(im, im.__fitWH[0], im.__fitWH[1]); ctx.restore(); if (r !== im) return; }
}
/* 가벼운 모드: 배경 전체(하늘·층·빛)를 따로 구워 초당 15번만 다시 그리고, 그 사이 프레임은 한 장으로 붙인다. 전환·피격·엿보기처럼 매 프레임 바뀌는 순간에는 그대로 그린다 */
const LB = { w: null, f: null };
function liteDrop() { for (const k of ['w', 'f']) if (LB[k]) { LB[k].c.width = 0; LB[k].c.height = 0; LB[k] = null; } }
function liteLayer(k, S, every, clear, fn) {
  const w = Math.ceil(W * S), h = Math.ceil(H * S), now = performance.now(); let L = LB[k];
  if (!L || L.c.width !== w || L.c.height !== h) { if (L) { L.c.width = 0; L.c.height = 0; } const c = document.createElement('canvas'); c.width = w; c.height = h; L = LB[k] = { c, x: c.getContext('2d'), t: -1e9, key: '' }; }
  const key = G.phase + '|' + G.day + '|' + G.screen;
  if (now - L.t >= every || L.key !== key) { L.t = now; L.key = key; const main = ctx; ctx = L.x; try { ctx.setTransform(S, 0, 0, S, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; if (clear) ctx.clearRect(0, 0, W, H); fn(); } finally { ctx = main; } }
  { const T = ctx.getTransform(); if (Math.abs(T.a - S) < 0.002 && Math.abs(T.d - S) < 0.002 && !T.b && !T.c) { ctx.save(); ctx.setTransform(1, 0, 0, 1, Math.round(T.e), Math.round(T.f)); ctx.drawImage(L.c, 0, 0); ctx.restore(); } else ctx.drawImage(L.c, 0, 0, w / S, h / S); }   /* FABLE r7 미술: 정수 픽셀에 1:1로 붙인다 (낮에 0.2~0.4px 어긋나 한 번 더 뭉개지던 것) */
}
function liteBusy() {
  return LB.moved || G.screen !== 'play' || G.phaseT < 1 || G.lordHit > 0 || (G.glimpseT != null && G.glimpseT > -0.2 && G.glimpseT < 0.5) || G.gutter || G.knock || G.stompFx || G.stompArmed || G.freeze > 0 || (G.moonShadow && G.moonShadow.at != null && AMB() - G.moonShadow.at < 2.5) || G.hush != null || (G.phase === 'night' && (G.nightT || 0) < 1.6) || (G.nightOdd && G.phase === 'night' && Math.abs((G.nightT || 0) - G.nightOdd.at - 0.45) < 0.6) || (G.dawnAmb != null && AMB() - G.dawnAmb < 1.2);
}
function drawWorldL() { { const k = camK(); LB.moved = LB.k !== k; LB.k = k; } if (!LITE || liteBusy()) return drawWorld(); liteLayer('w', RES * camK(), Math.max(50, Math.min(133, DYN.ema * 3)), false, drawWorld);   /* 60fps 기기는 초당 20번, 느린 기기는 세 프레임에 한 번 */ }
function drawWorldFrontL() { if ((!LITE && G.touch) || G.screen !== 'play' || LB.moved) return drawWorldFront();   /* 틀·가장자리 어둠은 거의 안 변하니 PC 일반 모드에서도 한 장으로 (폰 일반 모드는 메모리를 아껴 그대로) */ liteLayer('f', RES * camK(), 400, true, drawWorldFront); }
function fitImg(im, w, h) {   // 화면 확대(처치 줌·상점 내려가기) 중에는 새로 만들지 않는다: 밤 배율(RES)과 낮 배율(RES×1.08) 두 장만 두고, 그 사이는 있는 것을 쓴다 (전엔 줌 0.8초 동안 135번 다시 만들어 화면이 깨졌다)
  if (!im || !im.width || typeof document === 'undefined') return im;
  const s = ctx.getTransform().a, s2 = RES * 1.08, slot = Math.abs(s - RES) < 0.004 ? 0 : Math.abs(s - s2) < 0.004 ? 1 : -1;
  const F = im.__fit2 || (im.__fit2 = [null, null]); if (!im.__fitWH) { im.__fitWH = [w, h]; FIT_SEEN.push(im); }
  for (let i = 0; i < 2; i++) if (F[i] && F[i].res !== RES) { F[i].width = 0; F[i].height = 0; F[i] = null; }   // 해상도가 바뀌면 버린다 (아이폰 메모리)
  if (slot < 0) return F[1] || F[0] || im;
  if (F[slot]) return F[slot];
  const sc = slot ? s2 : RES, W2 = Math.round(w * sc), H2 = Math.round(h * sc);
  if (im.width <= W2 + 1) return im;
  const d = document.createElement('canvas'); d.width = W2; d.height = H2; d.res = RES; const x = d.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, W2, H2); F[slot] = d; return d;
}
function drawWorld() {
  const night = G.phase === 'night';
  ctx.fillStyle = '#0a0a12'; ctx.fillRect(0, SKY_H, W, H - SKY_H);
  if (ok('rock') && !ok('frame')) {
    if (!rockPat) { const t = cleanRock(); rockPat = ctx.createPattern(t, 'repeat'); brickPat = rockPat; }
    ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = rockPat; ctx.translate(0, SKY_H); ctx.fillRect(0, 0, W, H - SKY_H); ctx.restore();
    ctx.fillStyle = 'rgba(5,5,12,0.45)'; ctx.fillRect(0, SKY_H, W, H - SKY_H);
  }
  // 하늘
  const sky = night ? IMG.sky_night : IMG.sky_day;
  if (sky && sky.ok) { const sh = 128 * sky.width / 1024, sy = sky.height - sh - sky.height * 0.06, off = (AMB() * 4) % W;   // 소용돌이 하늘이 천천히 왼쪽으로 흐른다 (사용자: 배속과 상관없이)
    drawSkyStrip(sky, sy, sh, off, night);
    if (!night && G.day >= DATA.days && G.screen === 'play') { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(150,30,16,0.55)'; ctx.fillRect(0, 0, W, SKY_H); ctx.restore(); }
    else if (!night && G.day >= 4 && G.screen === 'play') { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(150,70,60,' + 0.12 * (G.day - 3) + ')'; ctx.fillRect(0, 0, W, SKY_H); ctx.restore(); }   // mise-c3 #3: 날마다 붉고 어둡게
    if (night) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(60,60,110,0.25)'; ctx.fillRect(0, 0, W, SKY_H); ctx.restore(); } }   // mise-c3 #1: 밤하늘이 던전보다 밝지 않게   // mise-c1 #4: 보스 날은 피 노을   // QA: 이음새 없는 하늘이라 뒤집지 않고 이어 그린다
  else { const g = ctx.createLinearGradient(0, 0, 0, SKY_H); g.addColorStop(0, night ? '#0b1a4a' : '#e8b860'); g.addColorStop(1, night ? '#24306b' : '#f0d79a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, SKY_H); }
  // 세로 통로: 단순한 세로 그러데이션 (테두리 그림이 가장자리를 덮음)
  const shaft = (x, y, w, h) => { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#2a2338'); g.addColorStop(1, '#4a3a44'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); };
  shaft(40, SKY_H - 2, 62, FLOOR_Y[0] - SKY_H + 2); shaft(1176, FLOOR_Y[0] - CEIL, 62, FLOOR_Y[1] - FLOOR_Y[0] + CEIL); shaft(44, FLOOR_Y[1] - CEIL, 62, FLOOR_Y[2] - FLOOR_Y[1] + CEIL);
  // 층 배경 (1200x140, 1:1). 없으면 예전 통로
  for (let f = 0; f < 3; f++) {
    const k = 'floor' + (f + 1), y = FLOOR_Y[f] - CEIL;
    if (ok(k)) ctx.drawImage(fitImg(IMG[k], 1200, 140), 40, y, 1200, 140); else { corridorRect(40, y, 1200, CEIL); corridorShade(40, y, 1200, CEIL); }
    if (f === 1 && ok(k)) drawGearTurn(IMG[k], y);
    if (ok(k)) { const Rf = reliefFor(f, IMG[k]); if (Rf) { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = night ? 1 : 0.75; ctx.drawImage(fitImg(Rf, 1200, 140), 40, y, 1200, 140); ctx.restore(); } }   // 사용자: 음영으로 3D처럼
  }
  drawHorrorBack();
  // 흑백 영화 보정 (세상만, UI는 아님). 3층 장미창은 보정에서 뺀다
  ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = 'rgba(128,128,128,' + (0.10 + (!night && G.day >= 4 && G.screen === 'play' ? 0.06 * (Math.min(G.day, 7) - 3) : 0)) + ')'; ctx.fillRect(0, SKY_H, W, 618 - SKY_H); ctx.restore();   // V2R1 미술: 크림슨·금·군청이 살아남게
  drawBrazierFlame();   // 사용자: 2층 배경 화롯불이 움직이게
  // 대기 안개: 배경 무늬의 대비를 낮춰 검은 실루엣이 앞으로 나오게 (값 30~55% 구간 유지)
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(58,58,98,0.12)'; for (let f = 0; f < 3; f++) ctx.fillRect(40, FLOOR_Y[f] - CEIL, 1200, CEIL); ctx.restore();   // 사용자: 배경이 살게 0.20 → 0.12   // 짙은 군청 곱하기
  // 캐릭터가 다니는 띠(바닥 위 0~130px): 밝고 평평한 안개로 무늬를 눌러 실루엣 뒤를 비운다
  for (let f = 0; f < 3; f++) { const y = FLOOR_Y[f], g = ctx.createLinearGradient(0, y - 132, 0, y);
    g.addColorStop(0, 'rgba(120,135,170,0)'); g.addColorStop(0.35, 'rgba(120,135,170,' + (night ? 0.05 : 0.12) + ')'); g.addColorStop(1, 'rgba(120,135,170,' + (night ? 0.08 : 0.19) + ')'); ctx.fillStyle = g; ctx.fillRect(40, y - 132, 1200, 132); }
  if (ok('floor3')) { const q = IMG.floor3.width / 1200; ctx.drawImage(IMG.floor3, 1055 * q, 0, 145 * q, 140 * q, 1095, FLOOR_Y[2] - CEIL, 145, 140); }   // 2배 그림도 같은 자리
  for (let f = 0; f < 3; f++) { const k = 'floor' + (f + 1) + '_mid'; if (!ok(k)) continue; if (f === 1 && drawCageSwing(IMG[k], FLOOR_Y[f] - CEIL)) continue; ctx.drawImage(fitImg(IMG[k], 1200, 140), 40, FLOOR_Y[f] - CEIL, 1200, 140); }   // 중간 깊이 소품 (보정 뒤)
  // QA(공포·미술): 밤은 확실히 어둡게, 2층은 낮에도 한 톤 눌러서 세 층 명암을 맞춘다
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  if (night) { ctx.fillStyle = 'rgb(40,44,96)'; ctx.globalAlpha = 0.52; ctx.fillRect(0, SKY_H, W, 460); ctx.globalAlpha = 0.28; ctx.fillRect(40, FLOOR_Y[2] - CEIL, 1200, CEIL); }   // QA3: 3층도 밤엔 한 번 더
  ctx.globalAlpha = 0.16; ctx.fillStyle = 'rgb(60,60,100)'; ctx.fillRect(40, FLOOR_Y[1] - CEIL, 1200, CEIL); ctx.fillRect(40, FLOOR_Y[0] - CEIL, 1200, CEIL);
  ctx.restore();
  { const g = ctx.createLinearGradient(0, 0, 0, 40); g.addColorStop(0, 'rgba(6,4,14,0.55)'); g.addColorStop(1, 'rgba(6,4,14,0)'); ctx.fillStyle = g; for (let f = 0; f < 3; f++) { ctx.save(); ctx.translate(0, FLOOR_Y[f] - CEIL); ctx.fillRect(40, 0, 1200, 40); ctx.restore(); } }   // 천장 어둠
  drawCreep(); if (typeof drawDread === 'function') drawDread(); { const M = darkMask(), a = night ? 1 : G.screen === 'play' && G.day >= 4 ? [0.10, 0.16, 0.22, 0.30][Math.min(G.day, 7) - 4] / 0.46 : 0; if (M && a > 0) { ctx.globalAlpha = a; ctx.drawImage(M, 0, 0); ctx.globalAlpha = 1; } }   // mise-c3 #1·#3
  drawCarriedLight(); drawDayVignette();
  // 빛 웅덩이 (더하기 합성: 색이 보정에 묻히지 않음)
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let f = 0; f < 3; f++) {
    const y0 = FLOOR_Y[f] - CEIL; ctx.save(); ctx.beginPath(); ctx.rect(40, y0, 1200, CEIL); ctx.clip();
    for (const x of TORCH_X[f]) {
      const y = FLOOR_Y[f] - 112, fl = 0.85 + Math.sin(AMB() * 9 + x) * 0.08 + Math.sin(AMB() * 23 + x * 3) * 0.05;
      let dim = G.glimpseT != null && G.glimpseT >= 0 && G.glimpseT < 0.3 && glimpseFloor() === f ? (x === glimpseTorch() ? 1.0 : 0.15) : 1;   // mise-c3 #6: 가장 가까운 횃불만 → 형체가 역광
      if (G.screen === 'defeat') dim *= torchOut(x, f);
      dim *= 0.9;   // 사용자: 횃불 밝기 −10%
      if (night && G.nightOdd && TORCH_ORDER && TORCH_ORDER[G.nightOdd.i] && G.screen === 'play') { const u = (G.nightT || 0) - G.nightOdd.at; if (u > 0 && u < 0.9 && TORCH_ORDER[G.nightOdd.i].k === f + ':' + x) dim *= u < 0.12 ? 1 - 0.85 * u / 0.12 : u < 0.55 ? 0.15 : 0.15 + 0.85 * (u - 0.55) / 0.35; }
      if (night && G.screen === 'play' && (G.nightT || 0) < 1.5) dim *= torchIn(x, f);   // TRANS: 밤이 되면 왕좌 쪽부터 다시 켜진다
      const R = (night ? 175 : 210) * fl;   // mise-c1 #3: 밤엔 작고 진한 빛 웅덩이 — mise-c3: 미리 그린 빛 이미지로
      if (!glowAt('warm', x, y, R * 2, R * 2, (night ? 0.62 : 0.40) * fl * dim)) { const g = ctx.createRadialGradient(x, y, 6, x, y, R); g.addColorStop(0, 'rgba(255,168,72,' + (night ? 0.62 : 0.40) * fl * dim + ')'); g.addColorStop(1, 'rgba(255,168,72,0)'); ctx.fillStyle = g; ctx.fillRect(x - 310, y - 310, 620, 620); }
      glowAt('core', x, y, 80 * fl, 80 * fl, (night ? 0.55 : 0.35) * fl * dim);   // 뜨거운 심지
      if (night) { const fy = FLOOR_Y[f] - 8; ctx.save(); ctx.translate(x, fy); ctx.scale(1, 14 / 120); const eg = ctx.createRadialGradient(0, 0, 0, 0, 0, 120); eg.addColorStop(0, 'rgba(255,170,90,' + 0.28 * fl * dim + ')'); eg.addColorStop(1, 'rgba(255,170,90,0)'); ctx.fillStyle = eg; ctx.fillRect(-120, -120, 240, 240); ctx.restore(); }   /* mise-c2v: 단색 접시 → 부드러운 빛 */   // mise-c2 #6: 발밑 빛
    }
    ctx.restore();
  }
  { const fl = 1 + Math.sin(AMB() * 9) * 0.08; glowAt('warm', BRAZIER.x, BRAZIER.y, 240 * fl, 200 * fl, (night ? 0.45 : 0.25) * fl); }   // mise-c3 #2: 2층 화로
  if (night) { const br = 0.20 * (1 + 0.3 * Math.sin(AMB() * Math.PI / 3)); const g = ctx.createRadialGradient(70, 160, 4, 70, 160, 260); g.addColorStop(0, 'rgba(110,150,235,' + br + ')'); g.addColorStop(1, 'rgba(110,150,235,0)'); ctx.fillStyle = g; ctx.fillRect(0, 140, 330, 260); }
  { const g = ctx.createRadialGradient(1150, 520, 8, 1150, 520, 240); g.addColorStop(0, 'rgba(255,70,40,' + (0.22 + G.lordHit * 0.5) + ')'); g.addColorStop(1, 'rgba(255,70,40,0)'); ctx.fillStyle = g; ctx.fillRect(910, 460, 330, 150); }
  { const g = ctx.createLinearGradient(1240, 0, 1000, 0); g.addColorStop(0, 'rgba(255,215,130,0.18)'); g.addColorStop(1, 'rgba(255,215,130,0)'); ctx.fillStyle = g; ctx.fillRect(1000, 585, 240, 15); }   // 장미창 빛이 바닥에 닿는다
  { const g = ctx.createRadialGradient(1165, 505, 6, 1165, 505, 150); g.addColorStop(0, 'rgba(255,215,130,0.15)'); g.addColorStop(1, 'rgba(255,215,130,0)'); ctx.fillStyle = g; ctx.fillRect(1015, 460, 225, 145); }
  ctx.restore();
  // 횃불 그림
  for (let f = 0; f < 3; f++) for (const x of TORCH_X[f]) {
    const y = FLOOR_Y[f] - 112, fl = 0.85 + Math.sin(G.time * 9 + x) * 0.08;
    if (IMG.torch.ok) drawSprite('torch', x, y + 22, 44, false);
    else { ctx.fillStyle = '#000'; ctx.fillRect(x - 3, y, 6, 22); ctx.fillStyle = '#ffb040'; ctx.beginPath(); ctx.arc(x, y - 4, 7 * fl, 0, 7); ctx.fill(); }
  }
  for (let f = 0; f < 3; f++) for (const x of TORCH_OUT[f]) {   // 꺼진 횃불: 검은 받침과 가는 연기
    const y = FLOOR_Y[f] - 112;
    ctx.fillStyle = '#0c080a'; ctx.fillRect(x - 3, y + 2, 6, 22); ctx.fillRect(x - 7, y + 2, 14, 4); ctx.fillStyle = '#2a1a14'; ctx.beginPath(); ctx.ellipse(x, y + 1, 6, 3, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 4; i++) { const t = (AMB() * 0.35 + i / 4 + x * 0.001) % 1; ctx.fillStyle = 'rgba(150,150,170,' + 0.16 * (1 - t) + ')'; ctx.beginPath(); ctx.arc(x + Math.sin(t * 6 + i) * 5 * t, y - 4 - t * 40, 2 + t * 6, 0, 7); ctx.fill(); }
  }
  ctx.save();   // FABLE r2: 유령은 꺼진 횃불 받침 앞에 떠 있다 (칸 사이 틈에 둘 수 있게)
  if (night) { if (G.screen === 'play' && G.moonShadow && G.moonShadow.at == null && G.nightAmb0 != null && AMB() - G.nightAmb0 > G.moonShadow.wait) G.moonShadow.at = AMB(); drawMoonlight(Math.min(1, G.phaseT * 1.25)); }   // 사용자: 밤에도 달빛 — 밤이 열리며 스며든다
  else if (G.screen === 'play' && G.dawnAmb != null && AMB() - G.dawnAmb >= 1) drawMoonlight(0.8);   // 사용자: 유령은 낮에도 떠돈다 (빙의)
  else if (G.screen === 'play' && G.dawnAmb != null && AMB() - G.dawnAmb < 1) { const u = (AMB() - G.dawnAmb) / 1; drawMoonlight((1 - u) * (1 - u), u * u); }   // 새벽: 실시간 1초 동안 천장으로 빨려 올라가며 걷힌다 (배속과 무관)
  ctx.restore();
  // 바닥선
  ctx.fillStyle = '#120c10';
  ctx.fillRect(40, FLOOR_Y[0], 1136, 8);
  ctx.fillRect(106, FLOOR_Y[1], 1134, 8);
  ctx.fillRect(40, FLOOR_Y[2], 1200, 8);
  // 계단 구멍 가장자리 표시
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(1176, FLOOR_Y[0], 4, FLOOR_Y[1] - FLOOR_Y[0]); ctx.fillRect(102, FLOOR_Y[1], 4, FLOOR_Y[2] - FLOOR_Y[1]);
  // 화살표(길 안내) 밤에만
  ctx.fillStyle = 'rgba(255,230,190,0.25)'; ctx.font = 'bold 20px ' + FONT; ctx.textAlign = 'center';
  if (night) for (let f = 0; f < 3; f++) for (let x = 160; x < 1180; x += 250) if (f < 2 || x < 950) ctx.fillText(FLOOR_DIR[f] > 0 ? '›››' : '‹‹‹', x, FLOOR_Y[f] - 6);
  ctx.font = 'bold 13px ' + FONT; ctx.fillStyle = 'rgba(255,230,190,0.75)';
  if (night || G.day <= 1) ctx.fillText('입구 ▼', 71, SKY_H + 18 + (VIEW.fill && night ? 44 : 0));   /* FABLE r6 미술: 낮에는 용사 밑에 깔린 얼룩이 된다 */   // 사용자: 마왕 뒤 「왕좌」 글씨는 지움
  // 낮/밤 전환: 색을 0.8초 동안 섞는다
  const k = 1 - G.phaseT;
  if (k > 0) { ctx.fillStyle = night ? 'rgba(255,200,120,' + (0.35 * k) + ')' : 'rgba(10,20,60,' + (0.5 * k) + ')'; ctx.fillRect(0, 0, W, H); }
  if (G.freeze > 0) { const a = Math.min(1, G.freeze * 1.5); const gg = ctx.createLinearGradient(40, 0, 104, 0); gg.addColorStop(0, 'rgba(255,220,120,0)'); gg.addColorStop(0.5, 'rgba(255,230,150,' + 0.8 * a + ')'); gg.addColorStop(1, 'rgba(255,220,120,0)'); ctx.fillStyle = gg; ctx.fillRect(30, 0, 84, FLOOR_Y[0]); }
  // 발구르기 연출
  if (G.stompFx) { const f = G.stompFx.floor; ctx.fillStyle = 'rgba(255,60,40,' + (G.stompFx.t * 0.5) + ')'; ctx.fillRect(40, FLOOR_Y[f] - CEIL, 1200, CEIL); }
  if (G.stompArmed) { const f = G.stompFloor ?? 0;   // QA3: 느린 시간이 보이게 — 다른 층은 어둡고 고른 층만 붉게 숨 쉰다
    ctx.fillStyle = 'rgba(10,0,6,0.38)'; for (let k = 0; k < 3; k++) if (k !== f) ctx.fillRect(40, FLOOR_Y[k] - CEIL, 1200, CEIL);
    const g = ctx.createLinearGradient(0, FLOOR_Y[f] - CEIL, 0, FLOOR_Y[f]); g.addColorStop(0, 'rgba(255,60,40,0)'); g.addColorStop(1, 'rgba(255,60,40,' + (0.16 + 0.06 * Math.sin(G.time * 6)) + ')'); ctx.fillStyle = g; ctx.fillRect(40, FLOOR_Y[f] - CEIL, 1200, CEIL);
    ctx.strokeStyle = 'rgba(255,80,60,' + (0.5 + Math.sin(G.time * 10) * 0.3) + ')'; ctx.lineWidth = 3; ctx.strokeRect(42, FLOOR_Y[f] - CEIL + 2, 1196, CEIL - 4); }
}
function drawSlots() {
  const night = G.phase === 'night';
  const item = DATA.shop[G.shopSel];
  for (const s of G.slots) {
    if (s.id === G.hover && s.id !== G.cursor) { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; if (s.kind === 'wall') { ctx.beginPath(); ctx.arc(s.x, s.y, 27, 0, 7); ctx.stroke(); } else ctx.strokeRect(s.x - 47, s.y - 69, 94, 68); ctx.restore(); }
    const cur = (s.id === G.cursor) && G.screen === 'play';
    if (!s.unit && night) {
      const ok = item.slot === s.kind;
      ctx.save();
      ctx.strokeStyle = ok ? 'rgba(220,180,255,0.55)' : s.kind === 'wall' ? 'rgba(200,190,255,0.42)' : 'rgba(255,255,255,0.22)';   /* QA2: 벽 칸은 늘 보이게 (점선은 오래전부터 꺼져 있었고 지금 모습이 기준) */
      if (s.kind === 'wall') { const ss = ctx.strokeStyle, ld = ctx.getLineDash(); ctx.save(); ctx.setLineDash([]); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(s.x, s.y, 22, 0, 7); ctx.stroke(); ctx.restore(); ctx.strokeStyle = ss; ctx.setLineDash(ld); ctx.beginPath(); ctx.arc(s.x, s.y, 22, 0, 7); ctx.stroke(); }   /* 검수: 장막 위에서도 칸이 읽히게 밑선 */
      else { ctx.setLineDash([]); ctx.strokeStyle = ok ? 'rgba(230,190,140,0.7)' : 'rgba(230,190,140,0.45)'; const x0 = s.x - 44, y0 = s.y - 64, x1 = s.x + 44, y1 = s.y - 2, L = 12; ctx.beginPath(); for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L); } ctx.stroke(); }   // mise-c2 #7: 보라 격자 대신 모서리
      ctx.restore();
    }
    if (cur) {
      ctx.save(); const a = 0.6 + Math.sin(G.time * 6) * 0.3;
      ctx.strokeStyle = 'rgba(255,210,100,' + a + ')'; ctx.lineWidth = 3; ctx.shadowColor = '#ffb040'; ctx.shadowBlur = 12;
      if (s.kind === 'wall') { ctx.beginPath(); ctx.arc(s.x, s.y, 28, 0, 7); ctx.stroke(); }
      else ctx.strokeRect(s.x - 48, s.y - 70, 96, 70);
      ctx.restore();
      // 배치 미리보기
      if (!s.unit && night && item.slot === s.kind) drawUnit(s, { type: item.id, lv: 1, anim: G.time, pop: 0 }, 0.4);
      // 사거리 표시
      const u = s.unit || (night && item.slot === s.kind ? { type: item.id, lv: 1 } : null);
      if (u && night) { const st = DATA.stat(u.type, u.lv); if (st.range) { const top = (u.type === 'crossbow' || u.type === 'eye') ? FLOOR_Y[s.floor] - CEIL + 8 : FLOOR_Y[s.floor] - 50; const rg = ctx.createLinearGradient(s.x - st.range, 0, s.x + st.range, 0); rg.addColorStop(0, 'rgba(180,120,255,0)'); rg.addColorStop(0.12, 'rgba(180,120,255,0.26)'); rg.addColorStop(0.88, 'rgba(180,120,255,0.26)'); rg.addColorStop(1, 'rgba(180,120,255,0)'); ctx.fillStyle = rg; ctx.fillRect(s.x - st.range, top, st.range * 2, FLOOR_Y[s.floor] - top); }
        if (u.type === 'skeleton' || u.type === 'golem') { const bx = s.x - 40 * FLOOR_DIR[s.floor]; ctx.strokeStyle = 'rgba(255,120,90,0.7)'; ctx.setLineDash([6, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx, FLOOR_Y[s.floor] - CEIL + 10); ctx.lineTo(bx, FLOOR_Y[s.floor]); ctx.stroke(); ctx.setLineDash([]); } }
    }
  }
  for (const s of G.slots) if (s.unit && s.kind === 'wall') drawUnit(s, s.unit, 1);   /* 사용자: 벽 장치가 그 앞에 선 해골 얼굴을 가리던 것 (3층 205·335 벽 칸이 바닥 칸 바로 위) — 벽 장치를 먼저, 바닥 유닛을 그 앞에 */
  for (const s of G.slots) if (s.unit && s.kind !== 'wall') drawUnit(s, s.unit, 1);
  if (G.risen) for (const s of G.risen) {   // 닥터가 일으킨 해골병: 초록 안개를 두르고 있음
    const a = 0.35 + 0.15 * Math.sin(G.time * 5), g = ctx.createRadialGradient(s.x, s.y - 30, 4, s.x, s.y - 30, 50);
    g.addColorStop(0, 'rgba(170,255,200,' + a + ')'); g.addColorStop(1, 'rgba(170,255,200,0)'); ctx.fillStyle = g; ctx.fillRect(s.x - 50, s.y - 80, 100, 90);
    drawUnit(s, s.unit, 1);
  }
}
let WALL_MOUNT_D = null;   // 돌 받침은 달처럼 밝아서 한 번 어둡게 구워 둔다 (iOS 사파리는 ctx.filter가 없다)
function wallMountDark() { if (WALL_MOUNT_D) return WALL_MOUNT_D; const im = IMG.fx_wall_mount, d = document.createElement('canvas'); d.width = im.width; d.height = im.height; const x = d.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(14,10,26,0.62)'; x.fillRect(0, 0, d.width, d.height); return (WALL_MOUNT_D = d); }
function drawUnit(s, u, alpha) {
  const fy = s.floor; const facing = -FLOOR_DIR[fy]; // 몬스터는 다가오는 용사 쪽을 본다
  ctx.save(); ctx.globalAlpha = alpha * (u.disarmT > 0 ? 0.4 : 1);   // 해체된 함정은 흐리게
  if (s.kind === 'wall' && u.type !== 'eye' && IMG.fx_wall_mount && IMG.fx_wall_mount.ok) { const R2 = (u.type === 'crossbow' && u.lv >= 3 ? 36 : 30) + (G.touch ? 4 : 0); ctx.save(); ctx.globalAlpha *= 0.95; ctx.drawImage(wallMountDark(), s.x - R2, s.y - R2, R2 * 2, R2 * 2); ctx.restore(); }   // FABLE r3 미술: 석궁·촉수 뒤 돌 받침 (밤·폰에서 읽히게)
  switch (u.type) {
    case 'spike': { const up = u.pop > 0 ? 1 : 0.72;   /* mise-c1 #6: 쉴 때도 이빨이 보이게 (0.45 → 0.72) */
      if (G.phase === 'night') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,176,112,' + (0.55 + 0.25 * Math.sin(G.time * 3 + s.x)) + ')'; for (const dx of [-14, -4, 6, 16]) { ctx.beginPath(); ctx.arc(s.x + dx, s.y - 30 * up, 1.6, 0, 7); ctx.fill(); } ctx.restore(); } { const gl = ctx.createRadialGradient(s.x, s.y - 4, 2, s.x, s.y - 4, 50); gl.addColorStop(0, 'rgba(255,190,120,0.22)'); gl.addColorStop(1, 'rgba(255,190,120,0)'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gl; ctx.fillRect(s.x - 50, s.y - 40, 100, 44); ctx.restore(); } drawSprite('spike', s.x, s.y + 2, 42, false, { squash: up, maxW: 100, light: { k: 0.6, side: -1 }, flash: u.pop > 0.31 ? 0.8 : 0 });
      if (u.lv >= 3) { const cy = s.y - CEIL + 6, dn = u.pop > 0 ? 1 : 0.6; ctx.save(); ctx.translate(s.x, cy); ctx.scale(1, -1); drawSprite('spike', 0, 0, 38, true, { squash: dn, maxW: 92, light: { k: 0.5, side: 1 }, flash: u.pop > 0.31 ? 0.8 : 0 }); ctx.restore(); }   // 사용자: 3강 천장 가시
      break; }   /* QA6: 줄 선 다리에 가리던 가시 */   // QA2: 밤에 안 보이던 가시 — 발치에 빛, 끝에 테두리 빛
    case 'fire': {
      const act = u.active ? 1 : 0.7; const fl = 1 + Math.sin(u.anim * 14) * 0.08;
      if (u.active) { const g = ctx.createRadialGradient(s.x, s.y - 20, 4, s.x, s.y - 20, 90); g.addColorStop(0, 'rgba(255,150,40,0.45)'); g.addColorStop(1, 'rgba(255,100,20,0)'); ctx.fillStyle = g; ctx.fillRect(s.x - 90, s.y - 110, 180, 110); }
      if (u.lv >= 3) { const fl2 = 1 + Math.sin(u.anim * 13 + 1.7) * 0.08; drawSprite('fire', s.x - 20, s.y + 2, 76 * act * fl, false, { maxW: 80, rot: -0.22 }); drawSprite('fire', s.x + 20, s.y + 2, 76 * act * fl2, true, { maxW: 80, rot: 0.22 }); break; }   // 사용자: 3강 두 갈래 불길
      drawSprite('fire', s.x, s.y + 2, 84 * act * fl, false, { maxW: 90 }); break;
    }
    case 'crossbow': { const aim = u.aim || FLOOR_DIR[fy]; const rc = (u.recoil || 0) / 0.16, kick = rc > 0.75 ? 1 : rc / 0.75; if (u.lv >= 3) { const rc2 = (u.recoil2 || 0) / 0.16, k2 = rc2 > 0.75 ? 1 : rc2 / 0.75;   // 사용자: 3강 석궁 2개 (위·아래, 번갈아 쏨)
        drawSprite('crossbow', s.x - aim * 8 * kick, s.y + 8, 46, aim < 0, { maxW: 66, rot: -aim * 0.12 * kick }); drawSprite('crossbow', s.x - aim * 8 * k2, s.y + 38, 46, aim < 0, { maxW: 66, rot: -aim * 0.12 * k2 }); break; }
      drawSprite('crossbow', s.x - aim * 8 * kick, s.y + 24, 52, aim < 0, { maxW: 74, rot: -aim * 0.12 * kick }); break; }
    case 'eye': { const b = Math.sin(u.anim * 2.5) * 4; const g = ctx.createRadialGradient(s.x, s.y + b, 2, s.x, s.y + b, 40); g.addColorStop(0, 'rgba(190,90,255,0.4)'); g.addColorStop(1, 'rgba(190,90,255,0)'); ctx.fillStyle = g; ctx.fillRect(s.x - 40, s.y - 40 + b, 80, 80); const fl2 = (u.flare || 0) / 0.22; if (fl2 > 0) { const g2 = ctx.createRadialGradient(s.x, s.y + b, 2, s.x, s.y + b, 60); g2.addColorStop(0, 'rgba(230,170,255,' + 0.7 * fl2 + ')'); g2.addColorStop(1, 'rgba(190,90,255,0)'); ctx.fillStyle = g2; ctx.fillRect(s.x - 60, s.y - 60 + b, 120, 120); }
      drawSprite('eye', s.x, s.y + 22 + b, 44 * (1 + 0.18 * fl2), false, { eye: '#c070ff', squash: 1 - 0.1 * fl2 });
      if (u.lv >= 3) { const f3 = (u.flare2 || 0) / 0.22; for (const sd of [-1, 1]) { const bb = Math.sin(u.anim * 3.1 + sd * 1.3) * 3; glowAt('cold', s.x + sd * 26 - 18, s.y - 34 + bb, 36, 36, 0.35 + f3 * 0.5); drawSprite('eye', s.x + sd * 26, s.y - 6 + bb, 22 * (1 + 0.2 * f3), sd > 0, { eye: '#c070ff' }); } }   // 사용자: 3강 작은 눈 2개
      break; }
    case 'tentacle': drawTentacleUnit(s, u); break;
    case 'skeleton': case 'golem': {
      if (u.splitting) break;
      const king = u.type === 'skeleton' && u.lv >= 5;   // 사용자: 5강 「뼈의 집행자」
      const h = u.type === 'golem' ? 96 : king ? 84 : 72;
      const flipM = (king && u.cast ? u.cast.dir : facing) * FACE[u.type] < 0;
      if (king && !u.dead) boneKingBack(s, u);
      if (rigReady(u.type)) {   // 관절 실루엣 (D-36)
        const mk = kbOff(u), mj = u.hs > 0 ? (Math.random() * 2 - 1) * 2 : 0;
        if (u.dead) ctx.globalAlpha = alpha * (1 - Math.min(1, (u.deadT || 1) / 0.45) * 0.55);
        if (u.strike > 0.2 && 0.28 - u.strike < 0.08) { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,' + (u.type === 'golem' ? 0.35 : 0.6) + ')'; ctx.lineWidth = u.type === 'golem' ? 5 : 3; ctx.beginPath(); ctx.arc(s.x + facing * 14, s.y - h * 0.55, h * 0.45, facing > 0 ? -1.2 : Math.PI + 1.2, facing > 0 ? 0.9 : Math.PI - 0.9, facing < 0); ctx.stroke(); ctx.restore(); }
        drawMonsterRig(s, u, h, flipM, { dx: mk.x + mj, light: lightAt(s.x, fy), flash: u.hurt ? 0.7 * Math.pow(Math.min(1, u.hurt / 0.15), 2) : 0 });
        break;
      }
      if (u.dead) {
        const k = Math.min(1, (u.deadT || 1) / 0.45);
        ctx.globalAlpha = alpha * (1 - k * 0.65);
        drawSprite(u.type, s.x, s.y, h, flipM, { squash: 1 - k * 0.7, sx: 1 + k * 0.25, rot: -facing * k * 0.3, eye: '#555' });
        break;
      }
      const breathe = Math.sin(u.anim * (u.type === 'golem' ? 1.6 : 3) + s.x);
      const G2 = u.type === 'golem';
      // 예비동작(뒤로 젖힘·일어섬) → 타격(앞으로 확 내지름·눌림) → 여운(천천히 복귀)
      let ax = 0, ar = 0, asq = 1;
      if (u.wind != null) { const k = Math.min(1, u.wind / u.windDur), e = k * k; ax = -8 * e * facing; ar = -(G2 ? 0.22 : 0.3) * e * facing; asq = G2 ? 1 + 0.14 * e : 1 + 0.05 * e; }
      else if (u.strike > 0) { const t = 0.28 - u.strike; if (t < 0.05) { ax = (G2 ? 16 : 22) * facing; ar = (G2 ? 0.18 : 0.42) * facing; asq = G2 ? 0.84 : 0.96; } else { const k = 1 - (t - 0.05) / 0.23, e = k * k; ax = (G2 ? 16 : 22) * facing * e; ar = (G2 ? 0.18 : 0.42) * facing * e; asq = 1 - (G2 ? 0.16 : 0.04) * e; } }
      const mk = kbOff(u); const mj = u.hs > 0 ? (Math.random() * 2 - 1) * 2 : 0;
      if (u.strike > 0.2 && 0.28 - u.strike < 0.08) { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,' + (G2 ? 0.35 : 0.6) + ')'; ctx.lineWidth = G2 ? 5 : 3; ctx.beginPath(); ctx.arc(s.x + facing * 14, s.y - h * 0.55, h * 0.45, facing > 0 ? -1.2 : Math.PI + 1.2, facing > 0 ? 0.9 : Math.PI - 0.9, facing < 0); ctx.stroke(); ctx.restore(); }
      drawSprite(u.type, s.x + ax + mk.x + mj, s.y, h, flipM, { light: lightAt(s.x, fy), squash: asq * (1 + breathe * 0.02) * (u.rise > 0 ? 1 - (u.rise / 0.5) * 0.7 : 1), rot: ar + breathe * 0.01, flash: u.hurt ? 0.6 : 0, eye: u.type === 'golem' ? '#ff9a30' : king ? '#c070ff' : '#50ff80' });
      break;
    }
  }
  ctx.restore();
  if (u.type === 'skeleton' && u.lv >= 5 && !u.dead) boneKingFront(s, u);
  // 레벨 별 & 체력
  if (alpha === 1) {
    if (u.lv > 1) { ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 14px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('★'.repeat(u.lv - 1), s.x, s.kind === 'wall' ? s.y - 30 : s.y - (u.type === 'golem' ? 138 : u.maxHp ? 116 : 40)); }
    if (u.maxHp && !u.dead && u.hp < u.maxHp) bar(s.x, s.y - (u.type === 'golem' ? 128 : 106), 44, u.hp / u.maxHp, '#7cff9a');
  }
}
/* ---- 뼈의 집행자 연출 ---- */
/* 달빛: 천장 틈으로 비스듬히 내려오는 차가운 빛줄기 + 바닥에 닿은 웅덩이. 구름이 지나가듯 천천히 밝아졌다 어두워진다. */
// 사용자: 달빛이 안 예쁘다 → 오로라 느낌 (미술 감독 MOON/art.md + 공포 연출 MOON/horror.md): 천장에서 늘어진 빛의 장막이 일렁이며 흘러내린다
function AMB() { return G.ambT != null ? G.ambT : G.time; }   // 배속과 상관없이 1배속으로 가는 시계
function drawSkyStrip(sky, sy, sh, off, night) {   // 사용자: 상단 그림도 아주 작게 움직이게 — 붓결이 1px 남짓 일렁이고 별이 가끔 반짝인다
  const t = AMB(), N = 80, rh = SKY_H / N, sr = sh / N;   /* 검수: 띠를 촘촘히 (계단 없앰) */
  for (let i = 0; i < N; i++) { const hz = Math.max(0, Math.min(1, (i * rh - (SKY_H - 20)) / 20)), dx = (Math.sin(t * 0.45 + i * 0.165) * 2.4 + Math.sin(t * 0.17 - i * 0.27) * 1.1 + Math.sin(t * 0.83 + i * 0.51) * 0.5) * (1 - hz * hz * (3 - 2 * hz));   /* 사용자: 조금만 더 — 붓결 일렁임 약 2배 */
    for (const bx of [-off, W - off]) ctx.drawImage(sky, 0, sy + i * sr, sky.width, sr + 0.5, bx + dx, i * rh, W + 0.5, rh + 0.6); }
  drawUfo(t, night);   // 사용자: UFO 같은 것도 살짝
  if (!night) return;
  const ST = skyStars(sky, sy, sh); ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const s of ST) { const p = Math.pow(Math.max(0, Math.sin(t * s.r + s.p)), 4); if (p < 0.02) continue;
    let x = s.u * W - off; if (x < -8) x += W;
    const g = ctx.createRadialGradient(x, s.v * SKY_H, 0, x, s.v * SKY_H, 5 + 3 * p); g.addColorStop(0, 'rgba(255,244,200,' + 0.55 * p + ')'); g.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 9, s.v * SKY_H - 9, 18, 18); }
  ctx.restore();
}
let UFO = { next: 25 + Math.random() * 30, run: null };
function drawUfo(t, night) {   // 아주 가끔(40~90초마다) 작은 비행 물체가 소용돌이 사이로 스르륵 지나간다 — 실루엣 + 희미한 빛
  if (!UFO.run) { if (t < UFO.next) return; UFO.run = { t0: t, dir: Math.random() < 0.5 ? 1 : -1, y: 58 + Math.random() * 60, dur: 9 + Math.random() * 5, ph: Math.random() * 6 }; }
  const R = UFO.run, u = (t - R.t0) / R.dur; if (u > 1) { UFO.run = null; UFO.next = t + 40 + Math.random() * 50; return; }
  const e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u), x = R.dir > 0 ? -30 + e * 1340 : 1310 - e * 1340;
  const y = R.y + Math.sin(t * 1.3 + R.ph) * 4 + Math.sin(t * 3.1) * 1.2, tilt = Math.sin(t * 1.3 + R.ph + 1) * 0.08, al = Math.min(1, u * 6, (1 - u) * 6) * 0.85;
  ctx.save(); ctx.globalAlpha = al; ctx.translate(x, y); ctx.rotate(tilt);
  if (night) { const g = ctx.createRadialGradient(0, 6, 0, 0, 6, 26); g.addColorStop(0, 'rgba(170,255,210,0.28)'); g.addColorStop(1, 'rgba(170,255,210,0)'); ctx.fillStyle = g; ctx.fillRect(-26, -20, 52, 52);
    ctx.fillStyle = 'rgba(160,255,200,0.10)'; ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(5, 4); ctx.lineTo(13, 34); ctx.lineTo(-13, 34); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = night ? '#0b0d16' : '#2a2430'; ctx.beginPath(); ctx.ellipse(0, 0, 13, 3.6, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, -2.5, 5.5, 4, 0, Math.PI, 0); ctx.fill();
  for (let i = 0; i < 3; i++) { if (Math.sin(t * 5 + i * 2.1) <= 0.3) continue; ctx.fillStyle = night ? 'rgba(200,255,220,0.9)' : 'rgba(255,240,200,0.8)'; ctx.fillRect(-8 + i * 7, 0.6, 1.6, 1.4); }
  ctx.restore();
}
let SKY_STARS = null;
function skyStars(sky, sy, sh) {   // 하늘 그림에서 밝은 점(별)을 한 번 찾아 둔다
  if (SKY_STARS) return SKY_STARS; SKY_STARS = [];
  try { const cw = 320, chh = Math.max(8, Math.round(cw * SKY_H / W)), c = document.createElement('canvas'); c.width = cw; c.height = chh; const x = c.getContext('2d'); x.drawImage(sky, 0, sy, sky.width, sh, 0, 0, cw, chh);
    const d = x.getImageData(0, 0, cw, chh).data, L = (i, j) => { const o = (j * cw + i) * 4; return d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11; }, cand = [];
    for (let j = 1; j < chh - 1; j++) for (let i = 1; i < cw - 1; i++) { const v = L(i, j); if (v < 200) continue; let mx = true; for (let a = -1; a <= 1 && mx; a++) for (let b = -1; b <= 1; b++) if ((a || b) && L(i + a, j + b) > v) { mx = false; break; } if (mx) cand.push({ u: i / cw, v: j / chh, l: v }); }
    cand.sort((a, b) => b.l - a.l); for (const c2 of cand.filter(c3 => c3.v * SKY_H >= 46).slice(0, 36)) SKY_STARS.push({ u: c2.u, v: c2.v, r: 0.5 + Math.random() * 0.6,   /* 맨 위 막대 밑에 숨은 별은 빼고 */ p: Math.random() * 6.28 }); } catch (e) {}
  return SKY_STARS;
}
// 달빛 = 오로라 장막 (사용자 결정). 검수(MOON/review_*): 늘 켜진 6장 → 가끔 찾아오는 1~2장, 칸을 피한 자리, 아래는 가닥으로 녹고 보라로 식는다, 새벽엔 천장으로 빨려 올라간다
const MOON_VEILS = [[0, 455, 'c', 60], [0, 755, 'b', 72], [1, 525, 'b', 72], [1, 825, 'c', 60], [2, 405, 'c', 64], [2, 275, 'b', 56]];   // FABLE r2 미술: 칸 사이 틈 (꺼진 받침보다 앞에 그린다)
let VEIL_CV = null; const VEIL_ST = MOON_VEILS.map(() => ({ on: false, t0: 0, hold: 0, cloud: null, next: 6 + Math.random() * 20 }));   // 사용자: 「저건 유령 같아 — 유령이라고 하고 수를 줄이자」 → 이제 이건 유령: 한 번에 하나, 25~50초에 한 번
function veilEnv(i, t) {   // 한 장의 일생: 4초 피어남 → 10~16초 머묾(중간에 구름이 2초 만에 ×0.25로 가렸다 5~9초 뒤 걷힘) → 3초 사라짐 → 8~20초 쉼
  const S = VEIL_ST[i];
  if (!S.on) { if (t < S.next) { if (S.next - t > 60) S.next = t + 2; return 0; } if (VEIL_ST.filter(o => o.on).length >= 1 || VEIL_ST.some((o, j) => o.on && MOON_VEILS[j][0] === MOON_VEILS[i][0])) { S.next = t + 3 + Math.random() * 6; return 0; }
    S.on = true; S.t0 = t; S.hold = 7 + Math.random() * 5; S.cloud = Math.random() < 0.6 ? { at: 4 + Math.random() * (S.hold - 4), back: 5 + Math.random() * 4 } : null; }
  const u = t - S.t0, end = 4 + S.hold + 3; if (u < 0) { S.on = false; S.next = t + 2; return 0; }   // 시계가 되돌아가면(새 판) 처음부터
  if (u > end) { S.on = false; const nx = t + (25 + Math.random() * 25) / (G.screen === 'play' && G.phase === 'day' && G.speed > 1 ? G.speed : 1);   /* FABLE r5 손맛: 배속을 올려도 하루에 보는 유령 수는 같게 */ VEIL_ST.forEach(o => { if (!o.on) o.next = Math.max(o.next, nx + Math.random() * 8); }); return 0; }   // 사용자: 유령 수를 줄인다 — 다음 유령은 어느 자리든 25~50초 뒤
  let e = u < 4 ? (u / 4) * (u / 4) * (3 - 2 * u / 4) : u > 4 + S.hold ? 1 - (u - 4 - S.hold) / 3 : 1;
  if (S.cloud) { const c = u - S.cloud.at; if (c > 0) { const d = c < 2 ? c / 2 : c < 2 + S.cloud.back ? 1 : Math.max(0, 1 - (c - 2 - S.cloud.back) / 2); e *= 1 - 0.75 * d; } }
  return Math.max(0, Math.min(1, e));
}
function moonShadow(t, x) {   // 드문 사건: 그림자가 달을 가로지른다 — 왼쪽부터 0.15초 간격으로 꺼졌다가 0.6초 뒤 같은 순서로 다시
  const M = G.moonShadow; if (!M || M.at == null) return 1; const d = t - M.at - (x / 1280) * 0.9; if (d < 0 || d > 1.5) return 1;
  return d < 0.25 ? 1 - 0.95 * d / 0.25 : d < 0.85 ? 0.05 : 0.05 + 0.95 * Math.min(1, (d - 0.85) / 0.6);
}
function drawMoonlight(k = 1, lift = 0) {
  if (k <= 0.01) return;
  const t = AMB(), vb = IMG.fx_moon_veil_b, vc = IMG.fx_moon_veil_c, st = IMG.fx_moon_flow;
  if (!(vb && vb.ok && vc && vc.ok)) return;
  if (!VEIL_CV) { VEIL_CV = document.createElement('canvas'); VEIL_CV.width = 200; VEIL_CV.height = 200; }
  const oc = VEIL_CV.getContext('2d');
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  MOON_VEILS.forEach(([f, x0, kind, w], vi) => {
    const env = lift > 0 ? (VEIL_ST[vi].lastEnv || 0) : (VEIL_ST[vi].lastEnv = veilEnv(vi, t)); if (env <= 0.01) return;
    const ph = x0 * 0.013 + f * 1.7, y0 = FLOOR_Y[f] - CEIL, hh = CEIL + 4, tex = kind === 'b' ? vb : vc; w = 72;   /* FABLE r1 미술: 유령 폭 72 고정 */
    const x = x0 + Math.sin(t * 0.157 + ph) * 6;   // 칸 사이 틈(62px)을 넘지 않게 ±6px
    const near = Math.min(...TORCH_X[f].map(tx => Math.abs(tx - x)), f === 1 ? Math.abs(BRAZIER.x - x) : 999), torchK = near < 90 ? 0.4 : 1;   /* 횃불·화로 가까이에선 옅게 */
    oc.setTransform(1, 0, 0, 1, 0, 0); oc.globalCompositeOperation = 'source-over'; oc.globalAlpha = 1; oc.clearRect(0, 0, 200, 200);
    const ox = (200 - w) / 2, S2 = Math.floor(hh * 0.8 / 2), sh = tex.height / S2;   // 검수: 2px 정수 행, 겹침 없이 (겹친 곳 알파가 두 번 쌓여 생기던 가로 줄무늬 제거)
    for (let i = 0; i < S2; i++) { const v = i / S2, A = 5 * v;
      const dx = A * Math.sin(t * 0.6 + v * 5 + ph) + 0.4 * A * Math.sin(t * 1.3 - v * 9 + ph);
      oc.drawImage(tex, 0, i * sh, tex.width, sh, ox + dx, i * 2, w, 2); }
    const GHOST = true;   // FABLE r1: 유령 그림은 검은 바탕(screen 합성) — 빛살·색 덧칠을 얹으면 네모 테두리가 드러나서 끈다
    if (!GHOST && st && st.ok) { oc.globalCompositeOperation = 'source-atop'; oc.globalAlpha = 0.2; const oy = 208 - (t * 12) % 208; for (let yy = -208 + oy; yy < hh; yy += 208) oc.drawImage(st, ox - 10, yy, w + 20, 208); }   /* 빛살은 위로 솟는다 */
    if (!GHOST) { oc.globalCompositeOperation = 'source-atop'; oc.globalAlpha = 0.10; const tg = oc.createLinearGradient(0, 0, 0, hh);   // 위 청록 → 녹(채도 낮춤) → 아래 40%는 식어 가는 보라
      tg.addColorStop(0, '#7fe8ff'); tg.addColorStop(0.35, '#86e2bf'); tg.addColorStop(0.6, '#7fdcb4'); tg.addColorStop(1, '#9a6cff'); oc.fillStyle = tg; oc.fillRect(0, 0, 200, 200); if (f === 2) { oc.globalAlpha = 0.35; oc.fillStyle = '#9a6cff'; oc.fillRect(0, hh * 0.5, 200, hh); } }
    { oc.globalCompositeOperation = 'destination-out'; oc.globalAlpha = 1; const fg = oc.createLinearGradient(0, hh * 0.6, 0, hh);   // 아래 끝은 덩어리 없이 가닥으로 녹는다
      fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,0)'); oc.fillStyle = fg; oc.fillRect(0, hh * 0.6, 200, hh * 0.4 + 2); }   /* 검수: 새 텍스처는 아랫단이 주인공 — 지우지 않는다 */
    const a = k * env * torchK * moonShadow(t, x);
    ctx.save(); ctx.beginPath(); ctx.rect(40, y0, 1200, CEIL + 2); ctx.clip();
    const ly = -lift * 140;   // 새벽: 장막이 천장으로 빨려 올라간다
    ctx.globalAlpha = a * (G.touch || VIEW.fill ? 0.75 : 0.55); ctx.drawImage(VEIL_CV, 0, 0, 200, hh, x - 100, y0 + ly, 200, hh);
    if (lift <= 0) { const g = ctx.createRadialGradient(x, y0 + hh * 0.4, 10, x, y0 + hh * 0.4, 160); g.addColorStop(0, 'rgba(70,110,170,0.06)'); g.addColorStop(1, 'rgba(70,110,170,0)'); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(x - 160, y0, 320, CEIL);   // 장막 둘레만 아주 옅게 밝힌다
      for (let i = 0; i < 4; i++) { const up = i === 3, q = (t * (up ? 0.04 : 0.07) + i / 4 + x0 * 0.0037) % 1, u = up ? 1 - q : q;
        ctx.fillStyle = 'rgba(216,244,255,' + 0.5 * Math.sin(Math.PI * q) + ')'; ctx.fillRect(x - w * 0.3 + (i * 0.27 % 1) * w * 0.6 + Math.sin(t * 0.8 + i * 2 + x0) * 6, y0 + 8 + u * (CEIL * 0.6), 1.5, 1.5); } }
    ctx.restore();
  });
  ctx.restore();
}
/* 사용자: 배경 기물 한두 개만 살짝 움직인다 — 2층 큰 톱니(삐걱이며 조금 돌았다 돌아옴), 그 옆 매달린 새장(바람에 흔들림). 위치는 floor2 그림 좌표(1200×140 기준). */
const GEAR = { x: 1102.5, y: 102.5, r: 61 }, SWCAGE = { x0: 992, x1: 1046, y0: 12, y1: 115, px: 1017.5, py: 14 };
function drawGearTurn(im, y0) {
  const a = 0.05 * Math.sin(AMB() * 0.55) + 0.012 * Math.sin(AMB() * 2.3), cx = 40 + GEAR.x, cy = y0 + GEAR.y;
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, GEAR.r, 0, 7); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(a); ctx.translate(-cx, -cy); { const q = im.width / 1200, m = GEAR.r + 4; ctx.drawImage(im, (GEAR.x - m) * q, (GEAR.y - m) * q, 2 * m * q, 2 * m * q, 40 + GEAR.x - m, y0 + GEAR.y - m, 2 * m, 2 * m); } ctx.restore();   // 성능: 톱니 둘레만 돌려 그린다
}
let CAGEC = null;
// 사용자: 2층 배경의 화롯불이 움직이게 — 그림 속 불꽃만 떼어(밝은 주황·노랑) 자리는 주변 색으로 메우고, 불꽃을 위로 갈수록 크게 일렁이며 다시 그린다
const FLAME = { x0: 754, x1: 822, y0: 360, y1: 434, cx: 787, base: 428 };
let FLAMEC = null;
function bakeFlame(im) {
  const q = im.width / 1200, w = FLAME.x1 - FLAME.x0, h = FLAME.y1 - FLAME.y0, W2 = Math.round(w * q), H2 = Math.round(h * q), y0 = FLOOR_Y[1] - CEIL;
  const src = document.createElement('canvas'); src.width = W2; src.height = H2; const sx = src.getContext('2d'); sx.drawImage(im, (FLAME.x0 - 40) * q, (FLAME.y0 - y0) * q, W2, H2, 0, 0, W2, H2);
  const id = sx.getImageData(0, 0, W2, H2), d = id.data, m = new Float32Array(W2 * H2);
  const cl = v => Math.max(0, Math.min(1, v));
  for (let i = 0; i < W2 * H2; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], lum = r * 0.3 + g * 0.59 + b * 0.11;
    m[i] = Math.max(cl((r - 130) / 60) * cl((r - b - 40) / 60), cl((lum - 190) / 40) * cl((r - b + 10) / 50)); }   // 주황·빨강 불꽃 + 하얀 속불
  const fl = document.createElement('canvas'); fl.width = W2; fl.height = H2; const fx = fl.getContext('2d'), fd = fx.createImageData(W2, H2);
  for (let i = 0; i < W2 * H2; i++) { fd.data[i * 4] = d[i * 4]; fd.data[i * 4 + 1] = d[i * 4 + 1]; fd.data[i * 4 + 2] = d[i * 4 + 2]; fd.data[i * 4 + 3] = m[i] < 0.18 ? 0 : Math.round(255 * cl((m[i] - 0.18) * 2.2)); }   /* 불꽃 픽셀만 움직인다 (주변 벽은 그대로) */
  fx.putImageData(fd, 0, 0);
  const R2 = Math.max(1, Math.round(1 * q)), M = new Uint8Array(W2 * H2);   // 메울 자리: 불꽃을 조금 넓힌 것
  for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) { if (m[j * W2 + i] < 0.04) continue; for (let y = Math.max(0, j - R2); y <= Math.min(H2 - 1, j + R2); y++) for (let x = Math.max(0, i - R2); x <= Math.min(W2 - 1, i + R2); x++) M[y * W2 + x] = 1; }
  const pd = new Uint8ClampedArray(d);
  for (let j = 0; j < H2; j++) { let i = 0; while (i < W2) { if (!M[j * W2 + i]) { i++; continue; } let e = i; while (e < W2 && M[j * W2 + e]) e++;
      const L = i - 1, Rr = e < W2 ? e : -1;
      for (let x = i; x < e; x++) { const t = L >= 0 && Rr >= 0 ? (x - L) / (Rr - L) : 0, ka = j * W2 + (L >= 0 ? L : Rr), kb = j * W2 + (Rr >= 0 ? Rr : L);
        if (ka < j * W2) continue; for (let c = 0; c < 3; c++) pd[(j * W2 + x) * 4 + c] = pd[ka * 4 + c] * (1 - t) + pd[kb * 4 + c] * t; }
      i = e; } }
  const pc = document.createElement('canvas'); pc.width = W2; pc.height = H2; pc.getContext('2d').putImageData(new ImageData(pd, W2, H2), 0, 0);
  const bl = document.createElement('canvas'); bl.width = W2; bl.height = H2; const bx = bl.getContext('2d'); bx.filter = 'blur(' + (4 * q) + 'px)'; bx.drawImage(pc, 0, 0); bx.filter = 'none';
  const bd = bx.getImageData(0, 0, W2, H2).data, od = new Uint8ClampedArray(d);
  for (let i = 0; i < W2 * H2; i++) if (M[i]) { const a2 = cl(m[i] * 4); for (let c = 0; c < 3; c++) od[i * 4 + c] = d[i * 4 + c] * (1 - a2) + bd[i * 4 + c] * a2; }   /* 메운 자리만 부드럽게, 둘레는 원래 그림 */   // 불꽃 뒤 벽은 살짝 어둡게 (불꽃이 덮는다)
  const patch = document.createElement('canvas'); patch.width = W2; patch.height = H2; patch.getContext('2d').putImageData(new ImageData(od, W2, H2), 0, 0);
  FLAMEC = { patch, flame: fl, w, h };
}
function drawBrazierFlame() {
  const im = IMG.floor2; if (!im || !im.ok) return; if (!FLAMEC) { try { bakeFlame(im); } catch (e) { FLAMEC = { bad: true }; } } if (FLAMEC.bad) return;
  const t = AMB(), { patch, flame, w, h } = FLAMEC, N = 28, sh = flame.height / N, dh = h / N;
  ctx.drawImage(patch, FLAME.x0, FLAME.y0, w, h);
  const sy = 1 + 0.06 * Math.sin(t * 8.1) + 0.035 * Math.sin(t * 13.3 + 1), lean = 0.6 * Math.sin(t * 1.7);   // 위아래로 숨쉬고, 천천히 한쪽으로 기운다
  for (let i = 0; i < N; i++) { const v = 1 - i / N, dx = (1.7 * v * v) * Math.sin(t * 6.3 - v * 5.5) + 0.7 * v * Math.sin(t * 11.7 + v * 3) + lean * v * 1.5;
    const yy = FLAME.base - (FLAME.base - (FLAME.y0 + i * dh)) * sy;
    ctx.drawImage(flame, 0, i * sh, flame.width, sh + 0.5, FLAME.x0 + dx, yy, w, dh * sy + 0.6); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const fk = 0.12 + 0.05 * Math.sin(t * 9.3) + 0.03 * Math.sin(t * 17.1), g = ctx.createRadialGradient(FLAME.cx, FLAME.base - 18, 2, FLAME.cx, FLAME.base - 18, 34);
  g.addColorStop(0, 'rgba(255,200,110,' + fk + ')'); g.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = g; ctx.fillRect(FLAME.cx - 36, FLAME.base - 54, 72, 72);
  for (let i = 0; i < 7; i++) { const q = (t * (0.32 + i * 0.03) + i / 7) % 1, x = FLAME.cx + (i - 3) * 4 + Math.sin(t * 2.3 + i * 1.9) * 7 * q, y = FLAME.base - 30 - q * 70;   // 튀어 오르는 불티
    ctx.fillStyle = 'rgba(255,' + (190 - q * 90 | 0) + ',80,' + 0.75 * (1 - q) + ')'; ctx.fillRect(x, y, 1.6, 1.6); }
  ctx.restore();
}
function drawCageSwing(im, y0) {
  if (!CAGEC) { const q = im.width / 1200, c = document.createElement('canvas'), d = document.createElement('canvas');
    c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const sx = SWCAGE.x0 * q, sy = SWCAGE.y0 * q, sw = (SWCAGE.x1 - SWCAGE.x0) * q, sh = (SWCAGE.y1 - SWCAGE.y0) * q;
    d.width = Math.ceil(sw); d.height = Math.ceil(sh); d.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
    x.clearRect(sx, sy, sw, sh); CAGEC = { base: c, cage: d }; }
  ctx.drawImage(fitImg(CAGEC.base, 1200, 140), 40, y0, 1200, 140);
  const a = 0.045 * Math.sin(AMB() * 1.1) + 0.015 * Math.sin(AMB() * 2.7 + 1), px = 40 + SWCAGE.px, py = y0 + SWCAGE.py;
  ctx.save(); ctx.translate(px, py); ctx.rotate(a); ctx.drawImage(CAGEC.cage, 40 + SWCAGE.x0 - px, y0 + SWCAGE.y0 - py, SWCAGE.x1 - SWCAGE.x0, SWCAGE.y1 - SWCAGE.y0); ctx.restore();
  return true;
}
/* 사용자: 배경을 음영으로 3D처럼 — 그림의 밝기를 높낮이로 읽어 면의 방향(법선)을 만들고,
   횃불·화로(가까이 있을 때 세게)와 위에서 오는 달빛으로 비춘 명암을 한 번 구워 둔다. 매 프레임은 soft-light로 한 장만 덧그린다. */
const RELIEF = {}; let RELIEF_BUSY = false;
function reliefFor(f, im) {
  if (RELIEF[f] !== undefined) return RELIEF[f];
  if (RELIEF_BUSY || typeof document === 'undefined' || !document.createElement) return null;
  RELIEF_BUSY = true; RELIEF[f] = null;
  setTimeout(() => { try { RELIEF[f] = bakeRelief(f, im); } catch (e) { RELIEF[f] = null; } RELIEF_BUSY = false; }, 30 + f * 60);
  return null;
}
function bakeRelief(f, im) {
  const w = im.width, h = im.height, q = w / 1200, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  const src = x.getImageData(0, 0, w, h).data, N = w * h; let L = new Float32Array(N);
  for (let i = 0; i < N; i++) L[i] = (0.3 * src[i * 4] + 0.59 * src[i * 4 + 1] + 0.11 * src[i * 4 + 2]) / 255;
  const blur = (A, r) => { const B = new Float32Array(N);   // 가로·세로 상자 흐림 (붓 자국 잔떨림 대신 큰 형태)
    for (let yy = 0; yy < h; yy++) { let s = 0; const o = yy * w; for (let xx = -r; xx <= r; xx++) s += A[o + Math.min(w - 1, Math.max(0, xx))]; for (let xx = 0; xx < w; xx++) { B[o + xx] = s / (2 * r + 1); s += A[o + Math.min(w - 1, xx + r + 1)] - A[o + Math.max(0, xx - r)]; } }
    const C = new Float32Array(N); for (let xx = 0; xx < w; xx++) { let s = 0; for (let yy = -r; yy <= r; yy++) s += B[Math.min(h - 1, Math.max(0, yy)) * w + xx]; for (let yy = 0; yy < h; yy++) { C[yy * w + xx] = s / (2 * r + 1); s += B[Math.min(h - 1, yy + r + 1) * w + xx] - B[Math.max(0, yy - r) * w + xx]; } }
    return C; };
  L = blur(L, Math.max(1, Math.round(2.5 * q)));
  const y0 = FLOOR_Y[f] - CEIL, lights = TORCH_X[f].map(tx => ({ x: (tx - 40) * q, y: (FLOOR_Y[f] - 112 - y0) * q, r: 260 * q, k: 1 }));
  if (f === 1) lights.push({ x: (BRAZIER.x - 40) * q, y: (BRAZIER.y - y0) * q, r: 230 * q, k: 0.9 });
  if (f === 2) lights.push({ x: (1150 - 40) * q, y: (FLOOR_Y[2] - 40 - y0) * q, r: 260 * q, k: 0.6 });   // 왕좌 붉은 빛
  const LZ = 70 * q, S = 9, mx = 0.3, my = -1, mz = 0.8, mn = Math.hypot(mx, my, mz), M = [mx / mn, my / mn, mz / mn];
  const out = x.createImageData(w, h), o = out.data;
  for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
    const i = yy * w + xx, gx = (L[i + 1] - L[i - 1]) * S, gy = (L[i + w] - L[i - w]) * S, nl = Math.hypot(gx, gy, 1), nx = -gx / nl, ny = -gy / nl, nz = 1 / nl;
    let s = 0.55 * ((nx * M[0] + ny * M[1] + nz * M[2]) - M[2]);   // 위에서 오는 달빛
    for (const l of lights) { const dx = l.x - xx, dy = l.y - yy, d = Math.hypot(dx, dy); if (d >= l.r) continue; const fa = (1 - d / l.r) ** 2 * l.k, ln = Math.hypot(dx, dy, LZ); s += fa * 1.6 * ((nx * dx + ny * dy + nz * LZ) / ln - LZ / ln); }
    const v = Math.max(0, Math.min(255, 128 + s * 230)), j = i * 4; o[j] = o[j + 1] = o[j + 2] = v; o[j + 3] = 255;
  }
  for (let i = 0; i < N; i++) if (o[i * 4 + 3] === 0) { o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = 128; o[i * 4 + 3] = 255; }   // 가장자리 = 그대로
  x.putImageData(out, 0, 0); return c;
}
function gravLift(h) {   // 중력 손짓: 0.3초 동안 떠올라 버티다가 내리꽂힌다
  if (h.gravAt == null) return 0; const k = (G.time - h.gravAt) / (h.gravDur || 0.5);
  if (k >= 1 || k < 0) { if (k >= 1.5) h.gravAt = null; return 0; }
  return 64 * smooth(Math.min(1, k / 0.55)) + Math.sin(G.time * 30) * 1.5 * (k > 0.55 ? 1 : 0);
}
function bkEye(s, u) { const d = u.cast ? u.cast.dir : -FLOOR_DIR[s.floor]; return { x: s.x + d * 8, y: s.y - 104, d }; }
function boneKingBack(s, u) {
  const p = 0.5 + 0.5 * Math.sin(G.time * 2.2 + s.x);
  glowAt('cold', s.x - 70, s.y - 150, 140, 160, 0.35 + 0.15 * p);   // 보랏빛 기운
  if (u.evolveT > 0) { u.evolveT -= G.realDt || 1 / 60; const k = u.evolveT / 1.2; glowAt('core', s.x - 110, s.y - 200, 220, 230, k); }
  const c = u.cast;
  if (c && c.kind === 'grav' && !c.done) {   // 손짓: 띄운 용사들 발밑에 고리
    for (const h of c.hs) if (!h.dead) { ctx.save(); ctx.strokeStyle = 'rgba(190,110,255,' + (0.6 * (1 - c.t / 0.5) + 0.3) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(h.x, h.y + 2, 26, 6, 0, 0, 7); ctx.stroke(); ctx.restore(); }
  }
}
function boneKingFront(s, u) {
  const e = bkEye(s, u), c = u.cast, fl = 0.6 + 0.4 * Math.sin(G.time * 17 + s.x);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(176,96,255,' + (0.55 * fl) + ')'; ctx.beginPath(); ctx.ellipse(e.x, e.y - 4, 3.5, 7 + 3 * fl, 0, 0, 7); ctx.fill();   // 한쪽 눈구멍의 불꽃
  if (c && c.kind === 'beam') {
    const R = DATA.monsterRules.boneKing.beam;
    if (c.t < R.charge) { const k = c.t / R.charge; glowAt('cold', e.x - 30 * k, e.y - 30 * k, 60 * k, 60 * k, 0.9); ctx.fillStyle = 'rgba(230,200,255,' + k + ')'; ctx.beginPath(); ctx.arc(e.x, e.y, 3 + 7 * k, 0, 7); ctx.fill(); }
    else { const k = 1 - (c.t - R.charge) / R.fire, len = R.len, th = 22 * k + 2;
      const x2 = Math.max(44, Math.min(1236, e.x + c.dir * len));
      ctx.fillStyle = 'rgba(150,70,255,' + 0.45 * k + ')'; ctx.fillRect(Math.min(e.x, x2), e.y + 20 - th, Math.abs(x2 - e.x), th * 2);
      ctx.fillStyle = 'rgba(240,225,255,' + 0.9 * k + ')'; ctx.fillRect(Math.min(e.x, x2), e.y + 20 - th * 0.3, Math.abs(x2 - e.x), th * 0.6); }
  }
  if (c && c.kind === 'grav' && !c.done) { const k = Math.min(1, c.t / 0.2); glowAt('cold', s.x + c.dir * 30 - 34, s.y - 104, 68, 68, k); }   // 휘두르는 손
  if (c && c.kind === 'point') glowAt('cold', s.x + c.dir * 30 - 24, s.y - 90, 48, 48, 1 - c.t / 0.3);
  ctx.restore();
}
function drawBonePrison(b) {   // 바닥에서 뼈가 솟아 용사를 가둔다
  const x = b.h && !b.h.dead ? b.h.x : b.x, y = b.y, up = smooth(Math.min(1, b.t / 0.15)) * (b.t > b.dur ? Math.max(0, 1 - (b.t - b.dur) / 0.25) : 1);
  const im = IMG.fx_bone_spike, ok2 = im && im.ok;
  for (const [dx, hh, r] of [[-24, 70, -0.28], [-10, 92, -0.1], [10, 88, 0.12], [24, 66, 0.3]]) {
    const H = hh * up; if (H < 2) continue;
    ctx.save(); ctx.translate(x + dx, y + 2); ctx.rotate(r);
    if (ok2) ctx.drawImage(im, -H * 0.2, -H, H * 0.4, H);
    else { ctx.fillStyle = '#e8e0d0'; ctx.strokeStyle = '#1a1414'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(0, -H); ctx.lineTo(6, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
}
function bar(x, y, w, r, col) {
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 5);
  ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * Math.max(0, r), 3);
}
function drawCorpses() {
  // 쓰러진 용사: 뒤로 넘어지며(0.35초) 가라앉고 사라짐(1.1초)
  for (const c of G.corpses) {
    const fall = Math.min(1, c.t / 0.35), ease = 1 - (1 - fall) * (1 - fall);
    const alpha = c.t < 2.0 ? 1 : Math.max(0, 1 - (c.t - 2.0) / 0.6);   // 시체 실루엣 2초 유지
    const ck = kbOff(c); const cs = c.hs > 0 ? (Math.random() * 2 - 1) * 2 : 0;
    if (c.crush) { const k = Math.min(1, c.t / 0.08);
      if (!drawStillRig(c.type, c.x, c.y, c.h, c.dir < 0, { alpha, shadow: false }, P => { P.squash = 1 - 0.65 * k; P.shF = -1.2 * k; P.shB = 1.0 * k; P.kneeF = 1.6 * k; P.kneeB = 1.4 * k; P.hipF = -0.8 * k; P.hipB = 0.6 * k; P.head = 0.5 * k; }))   // QA2: 깔려도 관절 인형이 납작해진다
        drawSprite(c.type, c.x, c.y, c.h, c.dir < 0, { squash: 1 - 0.65 * k, sx: 1 + 0.25 * k, alpha }); continue; }
    if (drawCorpseRig(c, { dx: (c.kbT > 0 ? c.kbx * (1 - c.kbT / c.kbF) : c.kbx || 0) + cs, alpha, light: lightAt(c.x, c.floor != null ? c.floor : 0) })) continue;
    drawSprite(c.type, c.x + (c.kbT > 0 ? c.kbx * (1 - c.kbT / c.kbF) : c.kbx || 0) + cs, c.y + ease * 4, c.h, c.dir < 0, { rot: -c.dir * ease * 1.45, alpha, flash: c.t < 0.05 ? 0.5 : 0 });
  }
}
function drawBossBar() {   // 사용자: 새벽의 용사 HP가 가려져 안 보였다 → 낮엔 비는 아래쪽에 큰 보스 막대
  const b = G.phase === 'day' && G.screen === 'play' && G.heroes.find(h => !h.dead && DATA.heroes[h.type].boss); if (!b) return;
  const a = Math.min(1, G.dockK || 0); if (a <= 0.05) return; const x = 340, y = 664, w = 600;
  ctx.save(); ctx.globalAlpha = a;
  if (!draw9('ui_plaque', x - 14, y - 6, w + 28, 58)) { ctx.fillStyle = 'rgba(10,6,18,0.85)'; roundRect(x - 10, y, w + 20, 48, 8); ctx.fill(); }
  ctx.textAlign = 'center'; ctx.font = 'bold 17px ' + FONT; ctx.fillStyle = '#ffd36b'; ctx.fillText('☠ ' + DATA.heroes[b.type].name, 640, y + 20, w - 20);
  ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(x, y + 28, w, 12); const r = Math.max(0, b.hp / b.maxHp);
  ctx.fillStyle = '#ffcf5a'; ctx.fillRect(x, y + 28, w * r, 12); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, y + 28, w * r, 3);
  ctx.restore(); ctx.textAlign = 'left';
}
function drawLordBubble() { if (G.lordBubble && G.lordBubblePos) speech(G.lordBubblePos.x, G.lordBubblePos.y, G.lordBubble.text); }
function drawHeroFx() {   // AAA-c2 #6: 음유시인 노래·공병 해체가 보이게
  for (const h of G.heroes) if (h.climbT > 0 && h.climbFrom && !h.dead) { const k = 1 - h.climbT / 1.1; ctx.save(); ctx.strokeStyle = 'rgba(200,170,120,0.8)'; ctx.lineWidth = 2; const ex = h.x + 10, y0 = h.climbFrom.y - 4; ctx.beginPath(); ctx.moveTo(ex, y0); ctx.lineTo(ex, y0 + (h.y - y0) * k); ctx.stroke(); ctx.restore(); }   // 바깥벽 밧줄
  for (const h of G.heroes) {
    if (h.dead || h.floor < 0) continue;
    if (h.type === 'bard') { const R = DATA.heroes.bard.aura.r; ctx.save(); ctx.strokeStyle = 'rgba(255,214,140,0.34)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -G.time * 20; ctx.beginPath(); ctx.ellipse(h.x, h.y, R, 14, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = 'bold 18px ' + FONT; ctx.textAlign = 'center'; for (let i = 0; i < 3; i++) { const p = (G.time * 0.6 + i / 3) % 1; ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9; ctx.fillStyle = '#ffe2a0'; ctx.fillText(i % 2 ? '♫' : '♪', h.x + Math.sin((p + i) * 6) * 14 + (i - 1) * 12, h.y - 80 - p * 40); } ctx.restore();
      for (const o of G.heroes) if (o !== h && !o.dead && o.floor === h.floor && Math.abs(o.x - h.x) < R) { ctx.save(); ctx.globalAlpha = 0.7 + 0.3 * Math.sin(G.time * 6 + o.x); ctx.fillStyle = '#ffd88a'; ctx.font = 'bold 14px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('♪', o.x, o.y - (DATA.heroes[o.type].h || 70) - 16); ctx.restore(); } }
    if (h.purgeFx > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const R = DATA.heroes.exorcist.purge.r * (1.1 - h.purgeFx); ctx.strokeStyle = 'rgba(207,232,255,' + h.purgeFx * 0.8 + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(h.x, h.y - 4, R, 16, 0, 0, 7); ctx.stroke(); ctx.restore(); }   // 퇴마사 정화 물결
    if (h.workT > 0) { const k = 1 - h.workT / 1.4, y = h.y - (DATA.heroes[h.type].h || 67) - 34; ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.arc(h.x, y, 11, 0, 7); ctx.stroke(); ctx.strokeStyle = '#ffb040'; ctx.beginPath(); ctx.arc(h.x, y, 11, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke(); ctx.restore(); }
  }
}
// 사용자: 「처음 시작하는 사람들이 뭘 어떻게 해야 하는지 모르더라」 → 1주차 첫 이틀 길잡이 (한 번 끝까지 하면 다시 안 나온다)
// FABLE r1 감독: 폰 채우기 모드에서도 보이게 배너는 위 HUD 묶음에서 그리고, 발구르기·배속·강화까지 짚는다
function coachOn() { if (G.screen !== 'play' || (G.week || 1) !== 1 || G.day > 2) return false; if (G.coachOff) return false; try { if (localStorage.getItem('pdl_coach') === 'done') return false; } catch (e) {} return true; }
function coachStep() {
  const night = G.phase === 'night', t = night ? (G.phaseT || 0) : (G.dayClock || 0);   // FABLE r2 감독: 낮은 dayClock (phaseT는 1에서 멈춘다)
  if (G.day === 1 && night) { if (slotsUsed() === 0) return 0; const wallFree = !G.slots.some(s => s.unit && s.kind === 'wall'); return wallFree && G.gold >= 65 ? 6 : 1; }
  if (G.day === 1) return t < 9 ? 2 : t < 16 ? 3 : t < 23 ? 4 : -2;
  if (G.day === 2 && night) return 5;
  return -1;
}
function coachDone() { G.coachOff = true; try { localStorage.setItem('pdl_coach', 'done'); } catch (e) {} }
function coachPulse() { return 0.55 + 0.45 * Math.sin(G.time * 5); }
function coachLines(st) {
  const T = G.touch;
  return st === 0 ? [T ? '① 아래 카드를 빛나는 칸으로 끌어 놓으세요' : '① 아래에서 카드를 고르고 (클릭 · 숫자 1~7)', T ? '칸을 두 번 눌러도 설치돼요' : '② 금빛으로 빛나는 칸을 눌러 설치하세요']
    : st === 6 ? ['동그라미 = 벽 칸: 석궁·저주의 눈·촉수를 놓아요', T ? '준비되면 ③ 「해 뜨게 하기」를 누르세요' : '준비되면 ③ 「해 뜨게 하기」 (Space)']
    : st === 1 ? ['좋아요! 골드가 남으면 더 놓아도 돼요', T ? '준비되면 ③ 「해 뜨게 하기」를 누르세요' : '준비되면 ③ 「해 뜨게 하기」 (Space)']
    : st === 2 ? ['☀ 용사들이 입구(왼쪽 위)에서 길을 따라 내려와요', '마왕(오른쪽 아래)에게 닿으면 HP가 깎여요 — 함정이 막아 줘요']
    : st === 3 ? ['위기엔 발구르기! 그 층 용사들이 잠깐 기절해요', T ? '발구르기 버튼 → 층을 누르세요' : 'T 또는 발구르기 버튼 → 층 고르기']
    : st === 4 ? ['너무 느리면 배속을 올려요', T ? '오른쪽 아래 ×1 버튼' : 'F 또는 ×1 버튼']
    : ['설치한 칸을 누르면 강화·판매할 수 있어요', '강화하면 더 세지고 3강부터 모양이 바뀌어요'];
}
function drawCoachWorld() {
  if (G.nudge && G.nudge.t > 0 && G.phase === 'night' && G.nudge.slot.unit) { const s = G.nudge.slot, u = (AMB() / 1.2) % 1, yy = s.kind === 'wall' ? s.y : s.y - 34; ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,' + (0.5 * (1 - u)) + ')'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(s.x, yy, 30 + 26 * u, 0, 7); ctx.stroke(); ctx.strokeStyle = 'rgba(170,255,175,' + (1 - u * 0.8) + ')'; ctx.lineWidth = 4; ctx.stroke(); ctx.font = 'bold 14px ' + FONT; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText('▲ 강화', s.x, yy - 44); ctx.fillStyle = '#aaffaf'; ctx.fillText('▲ 강화', s.x, yy - 44); ctx.restore(); }   /* FABLE r5: 강화 길잡이 고리 */   // 세계 좌표: 놓을 칸 빛내기, 입구·마왕 화살표
  if (!coachOn()) return; const st = coachStep(); if (st === -1) { coachDone(); return; } if (st < 0) return;
  const p = coachPulse(), it = DATA.shop[G.shopSel], night = G.phase === 'night';
  if (night && (st === 0 || st === 1 || st === 6) && G.gold >= DATA.price(it, G.slots)) {   // 첫 설치 뒤에도 골드가 있으면 옅게 계속 빛난다
    const k = st === 0 ? 1 : 0.5;
    ctx.save(); ctx.strokeStyle = 'rgba(255,214,110,' + (0.3 + 0.55 * p) * k + ')'; ctx.lineWidth = 3; ctx.shadowColor = '#ffb040'; ctx.shadowBlur = 12 * p * k;
    for (const s of G.slots) { if (s.unit || s.kind !== it.slot) continue; ctx.beginPath(); if (s.kind === 'wall') { ctx.arc(s.x, s.y, 26 + 3 * p, 0, 7); ctx.stroke(); continue; }   // FABLE r1 미술: 네모 대신 모서리 꺾쇠 + 옅은 채움
      const x0 = s.x - 46 - 2 * p, y0 = s.y - 68 - 2 * p, x1 = s.x + 46 + 2 * p, y1 = s.y + 2 * p, L = 14; ctx.save(); ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,214,110,' + 0.08 * k * (0.6 + 0.4 * p) + ')'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); ctx.restore();
      for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L); } ctx.stroke(); }
    ctx.restore();
  }
  if (st === 6 && it.slot !== 'wall') { ctx.save(); ctx.strokeStyle = 'rgba(160,220,255,' + (0.3 + 0.5 * p) + ')'; ctx.lineWidth = 3; for (const s of G.slots) { if (s.unit || s.kind !== 'wall') continue; ctx.beginPath(); ctx.arc(s.x, s.y, 27 + 3 * p, 0, 7); ctx.stroke(); } ctx.restore(); }
  if (st === 2) { const ar = (x, y) => { ctx.fillStyle = 'rgba(255,214,110,' + p + ')'; ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.lineTo(x - 11, y); ctx.lineTo(x + 11, y); ctx.fill(); }; ar(70, 150 + 6 * p + (VIEW.fill ? VIEW.T * 0.3 : 0)); ar(1180, 440 + 6 * p); }
}
function cardStatLine(type, lv) {
  const s = DATA.stat(type, lv), r = n => Math.round(n), f = n => (+n).toFixed(1).replace(/\.0$/, '');
  if (s.hp) return '체력 ' + r(s.hp) + ' · 피해 ' + r(s.dmg) + ' · ' + f(s.cd) + '초';
  if (s.dps) return '초당 피해 ' + r(s.dps) + ' · 범위 ' + r(s.range);
  if (s.hold) return '피해 ' + r(s.dmg) + ' · 붙잡기 ' + f(s.hold) + '초 · ' + f(s.cd) + '초';
  return '피해 ' + r(s.dmg) + ' · ' + f(s.cd) + '초 · 범위 ' + r(s.range);
}
function drawCoachBanner() {   // 위 HUD 묶음 좌표에서 그린다 (폰 채우기 모드에서도 화면 안)
  if (!coachOn() || HUD_PASS) return; const st = coachStep(); if (st < 0) return;
  const lines = coachLines(st), p = coachPulse(), night = G.phase === 'night', big = G.touch || VIEW.fill;
  const one = VIEW.fill && st === 6;   // 폰: 벽 칸 안내는 한 줄 (1층 벽 칸을 안 가리게)
  const tst = G.toast && G.toast.t > 0;
  if (tst && night) return;   // 알림과 겹치지 않게 (밤)
  const bw = big ? 560 : 470, bh = one ? 38 : VIEW.fill ? 62 : big ? 64 : 52, bx = night ? 470 : 640 - bw / 2, by = night ? 98 : tst ? 206 : 150;   // FABLE r3 감독: 폰 글씨가 커져 줄이 겹치던 것 / 낮엔 알림 아래로 내려 그린다
  const fa = st === 2 && (G.dayClock || 0) < 0.6 ? (G.dayClock || 0) / 0.6 : 1;
  ctx.save(); ctx.globalAlpha = fa;
  ctx.fillStyle = 'rgba(14,8,22,0.88)'; roundRect(bx, by, bw, bh, 10); ctx.fill(); ctx.strokeStyle = 'rgba(255,214,110,' + (0.5 + 0.4 * p) + ')'; ctx.lineWidth = 2; roundRect(bx, by, bw, bh, 10); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffe2a0'; ctx.font = 'bold ' + (VIEW.fill ? 18 : big ? 20 : 16) + 'px ' + FONT; ctx.fillText(lines[0], bx + bw / 2, by + (one ? 27 : VIEW.fill ? 26 : big ? 27 : 22), bw - 24);
  if (!one) { ctx.fillStyle = '#e8dcff'; ctx.font = (VIEW.fill ? 15 : big ? 17 : 14) + 'px ' + FONT; ctx.fillText(lines[1], bx + bw / 2, by + (VIEW.fill ? 52 : big ? 52 : 42), bw - 24); }
  ctx.restore();
}
function drawCoachDock() {   // 카드·버튼을 짚어 준다 (아래 독 좌표)
  if (!coachOn()) return; const st = coachStep(), p = coachPulse(); if (st < 0) return;
  const ring = (x, y, w, h) => { roundRect(x - 3 - 2 * p, y - 3 - 2 * p, w + 6 + 4 * p, h + 6 + 4 * p, 12); ctx.stroke(); ctx.fillStyle = 'rgba(255,214,110,' + p + ')'; const ax = x + w / 2, ay = y - 10 - 6 * p; ctx.beginPath(); ctx.moveTo(ax, ay + 10); ctx.lineTo(ax - 10, ay - 4); ctx.lineTo(ax + 10, ay - 4); ctx.fill(); };
  ctx.save(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,214,110,' + (0.4 + 0.6 * p) + ')'; ctx.shadowColor = '#ffb040'; ctx.shadowBlur = 14 * p;
  if (st === 0) { const x = UI.cardX(G.shopSel); roundRect(x - 3, UI.shopY - 3, UI.cardW + 6, UI.cardH + 6, 9); ctx.stroke(); }
  else if (st === 6) { DATA.shop.forEach((it, i) => { if (it.slot === 'wall') { roundRect(UI.cardX(i) - 3, UI.shopY - 3, UI.cardW + 6, UI.cardH + 6, 9); ctx.stroke(); } }); ring(UI.btn.x, UI.btn.y, UI.btn.w, UI.btn.h); }
  else if (st === 1) ring(UI.btn.x, UI.btn.y, UI.btn.w, UI.btn.h);
  else if (st === 3) ring(UI.stompBtn.x, UI.stompBtn.y, UI.stompBtn.w, UI.stompBtn.h);
  else if (st === 4) ring(UI.speedBtn.x, UI.speedBtn.y, UI.speedBtn.w, UI.speedBtn.h);
  else if (st === 5) { const s = G.slots[G.cursor]; if (s && s.unit) ring(UI.info.x + 8, UI.info.y + (G.touch ? 28 : 36), 116, G.touch ? 52 : 40); }
  ctx.restore();
}
function drawKillMarks() {   // FABLE r1 손맛: 처치한 칸 위에 해골 +1 (6프레임에 1.25배 → 10프레임에 1배), 밤엔 「어제 처치 N」
  const dt = G.realDt || 1 / 60;
  if (G.killMarks && G.killMarks.length) { G.killMarks = G.killMarks.filter(m => (m.t += dt) < (m.tier === 3 ? 1.4 : 0.9));   /* FABLE r5 게임: 정예 처치 표시는 1.4초 */
    for (const m of G.killMarks) { const f = m.t * 60, sc = f < 6 ? 1 + 0.25 * f / 6 : f < 10 ? 1.25 - 0.25 * (f - 6) / 4 : 1, L3 = m.tier === 3 ? 0.5 : 0, a = m.t < 0.6 + L3 ? 1 : 1 - (m.t - 0.6 - L3) / 0.3;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(m.x, m.y - 14 * m.t); ctx.scale(sc, sc); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const tr3 = m.tier || 1, km = tr3 === 3 ? '☠ +1 ★' : '☠ +1'; ctx.font = 'bold ' + [18, 22, 28][tr3 - 1] + 'px ' + FONT; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; { const fs = [18, 22, 28][tr3 - 1], ic = !!(IMG.hud_skull && IMG.hud_skull.ok), kt = ic ? km.slice(2) : km, kx = ic ? (fs + 4) / 2 : 0; if (ic) hudIcon('skull', -(ctx.measureText(kt).width + fs + 4) / 2, 0, fs); ctx.strokeText(kt, kx, 0); ctx.fillStyle = ['#fff2d0', '#ffc070', '#ff7a5a'][tr3 - 1]; ctx.fillText(kt, kx, 0); } ctx.restore(); } }
  if (G.phase === 'night' && G.screen === 'play' && G.day > 1) { const big = G.touch || VIEW.fill;
    for (const s of G.slots) { const u = s.unit; if (!u || !u.dayKills) continue; const y = s.kind === 'wall' ? s.y + (VIEW.fill && s.floor === 0 ? 34 : 44) : Math.max(SKY_H + 26, s.y - 76);   /* FABLE r5: 맨 위층 꼬리표가 위 막대에 잘리던 것 */
      ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = 'bold ' + (big ? 15 : 13) + 'px ' + FONT; const isz = big ? 15 : 13, ic = !!(IMG.hud_skull && IMG.hud_skull.ok), tx = (ic ? '' : '☠ ') + u.dayKills, w = (ic ? isz + 3 : 0) + ctx.measureText(tx).width + 10;
      ctx.fillStyle = 'rgba(10,6,16,0.75)'; roundRect(s.x - w / 2, y - 10 - (big ? 1 : 0), w, big ? 22 : 20, 6); ctx.fill(); if (ic) hudIcon('skull', s.x - w / 2 + 5, y, isz); ctx.fillStyle = '#ffe2a0'; ctx.fillText(tx, s.x - w / 2 + 5 + (ic ? isz + 3 : 0), y + 1); ctx.restore(); } }
}
function drawPossessFx() {   // UX: 빙의된 용사를 한눈에 — 유령 눈, 머리 위를 맴도는 혼, 남은 시간 고리, 동료를 치는 유령빛 궤적
  if (G.ashes && G.ashes.length) {   // FABLE r1 공포: 타 버린 혼 — 0.5초 동안 위로 타오르고, 검은 재 실루엣이 4초 남는다
    const dt = G.realDt || 1 / 60; G.ashes = G.ashes.filter(a => (a.t += dt) < 7.2);   // FABLE r2: 0.8초 서 있다가 0.4초에 주저앉고 6초 남는다
    for (const a of G.ashes) { const hh = a.h * (typeof RIG_SCALE === 'number' ? RIG_SCALE : 1);
      const sq = a.t < 0.8 ? 1 : Math.max(0.15, 1 - (a.t - 0.8) / 0.4 * 0.85); ctx.save(); ctx.globalAlpha = a.t < 0.8 ? 0.9 : a.t < 1.2 ? 0.8 : 0.7 * Math.max(0, 1 - (a.t - 1.2) / 6); ctx.filter = 'brightness(0)'; ctx.translate(a.x, a.y); ctx.scale(1 + (1 - sq) * 0.6, sq); drawSprite(a.type, 0, 0, hh, a.dir < 0, { eye: '#000' }); ctx.restore();
      if (a.t < 0.5) { const u = a.t / 0.5; ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(0, a.y - hh - 18 * u, 0, a.y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, 'rgba(230,255,245,' + 0.8 * (1 - u) + ')'); g.addColorStop(1, 'rgba(120,255,200,' + 0.5 * (1 - u) + ')'); ctx.fillStyle = g; ctx.fillRect(a.x - 16, a.y - hh - 18 * u, 32, hh + 18 * u); ctx.restore(); } } }
  if (G.possFlash > 0) { G.possFlash -= (G.fxTk == null ? 1 : G.fxTk); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(140,255,210,0.22)'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  const small = parseFloat(cv.style.width) < 900, Z = small ? 1.7 : 1;   // FABLE r1: 폰에선 빙의 표시를 키운다
  for (const h of G.heroes) { const P = h.possessed; if (!P || h.dead) continue;
    const d = DATA.heroes[h.type], hh = d.h * (typeof RIG_SCALE === 'number' ? RIG_SCALE : 1), hx = h.x, hy = h.y - hh * 0.88, t = G.time;
    { const ty = h.y - hh - 44 * Z - 4 * Math.sin(t * Math.PI / 0.3); ctx.save(); ctx.fillStyle = '#9fffd8'; ctx.shadowColor = '#4fffc0'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(hx, ty + 10 * Z); ctx.lineTo(hx - 7 * Z, ty); ctx.lineTo(hx + 7 * Z, ty); ctx.fill(); ctx.restore(); }   // 머리 위 민트 삼각형 (무리 속에서도 찾게)
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 16); g.addColorStop(0, 'rgba(160,255,215,0.55)'); g.addColorStop(1, 'rgba(160,255,215,0)'); ctx.fillStyle = g; ctx.fillRect(hx - 16, hy - 16, 32, 32);
    ctx.fillStyle = '#d8fff0'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(hx + h.dir * 2 + s * 3, hy, small ? 3 : 2.2, 0, 7); ctx.fill(); }   // 유령 눈
    for (let k = 0; k < 6; k++) { const a = t * 3.2 - k * 0.32, r = 15 + Math.sin(t * 2 + k) * 2; ctx.globalAlpha = 0.55 * (1 - k / 6); ctx.beginPath(); ctx.arc(hx + Math.cos(a) * r, hy - 6 + Math.sin(a) * r * 0.45, 3.2 - k * 0.4, 0, 7); ctx.fill(); }   // 맴도는 혼
    ctx.globalAlpha = 1; ctx.restore();
    const left = Math.max(0, 1 - P.t / POSSESS.t), ry = hy - 4;   /* 말풍선과 겹치지 않게 머리 옆에 */   // 남은 시간 고리
    const RR = small ? 14 : 11, RX = hx - h.dir * (small ? 34 : 24); ctx.save(); ctx.lineWidth = small ? 5 : 3; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(RX, ry, RR, 0, 7); ctx.stroke();
    ctx.strokeStyle = left < 0.25 && Math.sin(t * 18) > 0 ? '#ffffff' : '#9fffd8'; ctx.beginPath(); ctx.arc(RX, ry, RR, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); ctx.stroke();
    { const q = RR / 11; ctx.fillStyle = '#d8fff0'; ctx.beginPath(); ctx.moveTo(RX, ry - 6 * q); ctx.quadraticCurveTo(RX + 6 * q, ry - 6 * q, RX + 5 * q, ry + 6 * q); ctx.lineTo(RX - 5 * q, ry + 6 * q); ctx.quadraticCurveTo(RX - 6 * q, ry - 6 * q, RX, ry - 6 * q); ctx.fill(); ctx.fillStyle = '#0a1612'; for (const e of [-1, 1]) { ctx.beginPath(); ctx.arc(RX + e * 2 * q, ry - 0.5 * q, 1.3 * q, 0, 7); ctx.fill(); } }   /* FABLE r1 미술: OS 이모지 대신 그린 두건 문양 */ ctx.restore();
    if (P.swing && P.swing.t > 0) { const k = P.swing.t / 0.2; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(160,255,215,' + 0.8 * k + ')'; ctx.lineWidth = 3 + 3 * k;   // 동료를 베는 유령빛 궤적
      const ac = -Math.PI / 2 + (h.dir > 0 ? -1 : 1) * (Math.PI / 3) * (2 * (1 - k) - 1); ctx.beginPath(); ctx.arc(P.swing.x, P.swing.y - hh * 0.55, 22, ac - 0.45, ac + 0.45);   /* FABLE r2: 0.2초 동안 −60°→+60°로 쓸고 지나간다 */ ctx.stroke(); ctx.restore(); P.swing.t -= G.realDt || 1 / 60; }
  }
}
function drawHeroes() {
  drawCorpses();
  const list = [...G.heroes].sort((a, b) => a.s - b.s);
  { const prev = {}; for (const h of [...G.heroes].sort((a, b) => a.x - b.x)) { if (h.dead) continue; const f = h.floor, q = prev[f], slip = h.slipT > 0;   // FABLE r4 게임감독: 비집는 용사는 뒷줄, 줄은 30프레임 유지
    const want = slip ? 1 : q && Math.abs(h.x - q.x) < (h.row ? 30 : 20) && !h.possessed ? 1 - (q.row || 0) : 0;
    h.rowHold = (h.rowHold || 0) - 1; if (want !== (h.row || 0) && (h.rowHold <= 0 || slip)) { h.row = want; h.rowHold = 30; }
    if (!slip) prev[f] = h; } }   // FABLE r2 게임감독: 겹친 용사는 한 명씩 뒷줄로 (y −5) — 한 덩어리로 안 보이게
  for (const h of list) {
    const d = DATA.heroes[h.type];
    // 걷기: 발 디딜 때마다 몸이 흔들리고 눌렸다 펴짐 (속도에 맞춘 걸음 주기)
    const ph = (h.walkS || 0) / 22 * Math.PI + h.bob;   // 걸음 = 걸은 거리에 맞춤 (발 미끄러짐 없음)
    const beat = (h.walkS || 0) / 11 + h.bob;          // 걷기 4박자 (한 걸음 = 2박)
    const stopped = h.hs > 0;
    const walking = h.moving && G.screen === 'play' && !G.paused && !stopped && !h.inShaft;
    // 걷기↔멈춤을 0.15초에 걸쳐 섞는다 (갑자기 굳거나 튀지 않게)
    if (!G.paused && !stopped) h.wb = (h.wb || 0) + ((walking ? 1 : 0) - (h.wb || 0)) * Math.min(1, (G.realDt || 1 / 60) * 7);
    const wb = h.wb || 0, idle = 1 - wb;
    // 몸 흔들림: 디딜 때 낮고 지나갈 때 높음, 앞으로 살짝 기울고 좌우로 흔들림. 숨쉬기는 멈춰 있을 때
    let bob = wb * Math.pow(Math.sin(Math.PI * beat / 2), 2) * 4.5;
    let rot = wb * (Math.sin(Math.PI * beat / 2) * 0.035 + 0.045 * h.dir) + idle * Math.sin(G.time * 2 + h.bob) * 0.015;
    let sq = 1 - wb * Math.pow(Math.cos(Math.PI * beat / 2), 2) * 0.035 + idle * Math.sin(G.time * 2.5 + h.bob) * 0.012;
    // 공격: 직전 0.12초 동안 앞으로 찌르듯 기울었다 돌아옴
    const ap = heroAttackPose(h); const swing = ap.x; rot += ap.r;
    if (h.stunT > 0) rot = Math.sin(G.time * 7) * 0.16;
    if (h.cheer != null) { bob = Math.abs(Math.sin(G.time * 7 + h.cheer)) * 12; rot = Math.sin(G.time * 7 + h.cheer) * 0.1; }
    if (d.boss) { const g = ctx.createRadialGradient(h.x, h.y - 50, 5, h.x, h.y - 50, 90); g.addColorStop(0, 'rgba(255,220,120,0.35)'); g.addColorStop(1, 'rgba(255,220,120,0)'); ctx.fillStyle = g; ctx.fillRect(h.x - 90, h.y - 140, 180, 160); }
    const jump = h.jumpT > 0 ? Math.sin(Math.PI * (1 - h.jumpT / 0.3)) * 18 : 0;
    const fade = d.boss && G.freeze > 0 ? 1 - G.freeze : 1;
    const kb0 = kbOff(h), kbm = h.moving ? 0.35 : 1, kb = { x: kb0.x * kbm, y: kb0.y }; const jit = stopped ? (Math.random() * 2 - 1) * 2 : 0;
    const pin = stopped && !h.moving;
    const gu = h.grabbedBy != null ? G.slots[h.grabbedBy] && G.slots[h.grabbedBy].unit : null, gr = gu && gu.grab && gu.grab.h === h ? gu.grab : null;
    const lift = gr ? 12 * Math.min(1, gr.t / 0.18) : 0; let pinch = gr && gr.pulse > 0 ? 0.9 : 1;
    { const k = Math.min(1, (G.realDt || 1 / 60) * 7.5 * Math.max(1, Math.min(2, G.speed || 1))); h.rowS = (h.rowS || 0) + ((h.row || 0) - (h.rowS || 0)) * Math.min(1, k * 2); }   // FABLE r3 게임감독: 줄 바꿈은 8프레임에 걸쳐 (5px 순간 튐 없이)
    const rowY = (h.rowS || 0) * -12; let bx = (pin ? h.holdX : h.x) + kb.x + jit, by = rowY + (pin ? h.holdY : h.y) + kb.y - lift - gravLift(h);
    if (h.possessed && h.possessed.t > POSSESS.t - 1.5 && Math.sin(G.time * Math.PI * 12) < 0) ctx.globalAlpha *= 0.55;   // FABLE r2: 끝나기 1.5초 전 깜빡임
  if (h.possessed) { bx += Math.sin(G.time * 39) * 1.6; rot = Math.sin(G.time * 23) * 0.05; const pk = 0.55 + 0.25 * Math.sin(G.time * 7);   // 빙의: 떨리고 유령빛이 감돈다
      ctx.save(); ctx.globalCompositeOperation = 'screen'; const gg = ctx.createRadialGradient(bx, by - 45, 4, bx, by - 45, 60); gg.addColorStop(0, 'rgba(140,255,210,' + 0.35 * pk + ')'); gg.addColorStop(1, 'rgba(140,255,210,0)'); ctx.fillStyle = gg; ctx.fillRect(bx - 60, by - 105, 120, 120); ctx.restore(); }
    if (h.mad) {   // 미침: 머리를 쥐어뜯듯 떨림 → 녹아내림
      const C = DATA.cameo.doctor, m = h.mad, mk = Math.min(1, m.t / C.madT), k = m.meltStart ? Math.min(1, (m.t - C.madT) / C.meltT) : 0;
      bx = m.x + Math.sin(G.time * 47) * 3 * (1 - k); by = m.y;
      rot = Math.sin(G.time * 31) * 0.08 * mk * (1 - k); h.madPose = { mk, k };   // 관절이 미친다 (V2R1 게임감독 4순위) sq *= 1 - 0.88 * k * k; pinch *= 1 + 0.7 * k;
      if (h.hurt <= 0 && Math.sin(G.time * 22) > 0.4 && k < 0.6) h.hurt = 0.03;
    }
    const ds = gr ? drainState(gr) : null; h.drainPose = null;
    if (ds) {   // 벽 틈으로 끌려가 말라 쪼그라든다
      const cs = G.slots[h.grabbedBy];
      bx += (cs.x - h.x) * ds.e * 0.7; by += (cs.y - h.y) * ds.e * 0.4 + d.h * 0.25 * ds.e - 10 * ds.e;
      pinch *= 1 - 0.42 * ds.dry; sq *= 1 - 0.18 * ds.dry; h.drainPose = ds; rot = (cs.x > h.x ? 1 : -1) * (0.5 * ds.e) + Math.sin(G.time * 25) * 0.05 * ds.dry;
    }
    // 관절 실루엣이 있으면 그걸로 (D-36: 몸 전체 기울이기 없음. 미침·흡혈 같은 특수 상태만 통째로 움직임)
    const special = !!(h.mad || ds);
    { const tg = h.dir < 0 ? -1 : 1; if (h.faceS == null) h.faceS = tg; const st = (G.realDt || 1 / 60) * 15 * Math.max(1, Math.min(2, G.speed || 1)); h.faceS = Math.abs(tg - h.faceS) <= st ? tg : h.faceS + Math.sign(tg - h.faceS) * st; }   // FABLE r3 게임감독: 돌아서기는 8프레임 (뒤집기 대신 몸을 돌린다)
    const turnK = Math.max(0.3, Math.abs(h.faceS)), flipF = h.faceS < 0;   /* FABLE r4: 접힌 뒤에 뒤집는다 */ if (turnK < 1) { ctx.save(); ctx.translate(bx + swing, 0); ctx.scale(turnK, 1); ctx.translate(-(bx + swing), 0); }
    if (!drawHeroRig(h, d, bx + swing, by - jump - (h.slipT > 0 ? 8 * Math.sin(Math.PI * Math.min(1, h.slipT / 2.2)) : 0), flipF, walking, { light: h.floor >= 0 ? lightAt(bx, h.floor) : null, flash: h.hurt > 0 ? 0.7 * Math.pow(Math.min(1, h.hurt / 0.12), 2) : 0, alpha: fade * (h.slipT > 0 ? 0.8 : 1), rot: special ? rot : 0, squash: special ? sq : 1, sx: pinch }))
    drawSprite(h.type, bx + swing, by - bob - jump, d.h, flipF, { light: h.floor >= 0 ? lightAt(bx, h.floor) : null, flash: h.hurt > 0 ? 0.7 : 0, eye: '#e0f0ff', alpha: fade, rot, squash: sq, sx: pinch, stride: wb > 0.5 ? Math.sin(ph) * wb : 0, cycle: wb > 0.5 ? beat : null });
    if (turnK < 1) ctx.restore();
    if (h.stunT > 0 && !h.mad) { ctx.fillStyle = '#ffe080'; ctx.font = 'bold 16px ' + FONT; ctx.textAlign = 'center'; ctx.fillText('✦ ✦', h.x + Math.sin(G.time * 12) * 6, h.y - headH(h, d) - 2); }
    if (h.slowT > 0 && !d.noSlow) { ctx.fillStyle = 'rgba(190,90,255,0.5)'; ctx.beginPath(); ctx.arc(h.x, h.y - headH(h, d) - 6, 4, 0, 7); ctx.fill(); }
    if (h.hp < h.maxHp && (d.boss || h.elite || G.time - (h.hitAt || -9) < 2.5)) { ctx.globalAlpha = 0.75; bar(h.x, h.y - headH(h, d) - 10, d.boss ? 80 : 40, h.hp / h.maxHp, d.boss ? '#ffd36b' : '#ff6b6b'); ctx.globalAlpha = 1; }   // mise-c3 #8: 혼전 정리
    if (h.floor < 0) continue;   // mise-c2 #9: 입구에선 이름표·말풍선 끄기
    if (h.elite && !h.bubble) { ctx.font = 'bold 12px ' + FONT; ctx.textAlign = 'center'; ctx.fillStyle = h.elite.col; { const ey = h.y - d.h * 1.35 - 22, up = G.texts.some(t => Math.abs(t.x - h.x) < 60 && (t.bubble || Math.abs(t.y - ey) < 26)) || G.heroes.some(o => o.bubble && o.floor === h.floor && Math.abs(o.x - h.x) < 70) ? 18 : 0, tw = ctx.measureText(typeof tr === 'function' ? tr(h.elite.name) : h.elite.name).width; if (hudIcon('skull', h.x - tw / 2 - 8, ey - up - 4, 13)) ctx.fillText(h.elite.name, h.x + 7, ey - up); else ctx.fillText('☠ ' + h.elite.name, h.x, ey - up); } }   /* final2v #11 */
    if (h.bubble) speech(h.x, h.y - headH(h, d) - 20, h.bubble.text);
  }
}
let SPEECH = [];   // final #8: 한 프레임에 그린 말풍선 자리 — 겹치면 위로 쌓고, 셋째 이상은 숨긴다
function speech(x, y, text) {
  ctx.font = '14px ' + FONT; const w = ctx.measureText(text).width + 16;
  const m = ctx.getTransform(), k = (m.a / RES) || 1, L = (40 - m.e / RES) / k, R = (1230 - m.e / RES) / k, T = (0 - m.f / RES) / k;   // i18n-c1v #6: 돌 테두리(x≈1240) 안쪽까지   // i18n-c1 #6: 줌·흔들림 뒤 화면 기준으로 맞춘다
  x = Math.max(L + w / 2 + 4, Math.min(R - w / 2 - 4, x)); y = Math.max(T + 28, y);
  { const hit = (yy) => SPEECH.some(r => Math.abs(r.x - x) < (r.w + w) / 2 + 4 && Math.abs(r.y - yy) < 26); let n = 0; while (hit(y) && n < 3) { y -= 26; n++; } if (hit(y)) return; SPEECH.push({ x, y, w }); }
  ctx.fillStyle = 'rgba(245,240,230,0.92)'; roundRect(x - w / 2, y - 22, w, 24, 8); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 5, y + 2); ctx.lineTo(x + 5, y + 2); ctx.lineTo(x, y + 8); ctx.fill();
  ctx.fillStyle = '#1a1420'; ctx.textAlign = 'center'; ctx.fillText(text, x, y - 5); I18N.free = false;
}
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawLord() {
  const x = 1172, y = 600;
  const breathe = Math.sin(AMB() * 1.6) * 2;
  const sq = G.lordStomp > 0 ? (G.stompWind ? -0.5 * (1 - G.stompWind.t / 0.2) : Math.sin(Math.PI * Math.min(1, G.lordStomp / 0.25))) : 0;   // 예비동작: 몸을 들어 올렸다가 내려찍기
  const shudder = G.lordHit > 0 ? Math.sin(G.time * 60) * 0.03 * G.lordHit : 0;
  const slump = G.screen === 'defeat' ? Math.min(1, G.endT / 1.2) : 0;
  if (!drawLordRig(x, y + sq * 6 + slump * 12, 166 - sq * 9, { light: { k: 0.55 + 0.08 * Math.sin(AMB() * 9), side: -1 }, flash: G.lordHit > 0 ? Math.min(0.35, G.lordHit * 1.2) : 0, flashCol: '#ff2a2a' }))
  drawSprite('lord', x, y + sq * 6, 166 + breathe - sq * 9 - slump * 20, true, { light: { k: 0.55 + 0.08 * Math.sin(AMB() * 9), side: -1 }, flash: G.lordHit > 0 ? G.lordHit : 0, eye: '#ff2020', rot: shudder + slump * 0.12 });
  G.lordBubblePos = G.lordBubble && G.screen !== 'boon' ? { x: 1080, y: FLOOR_Y[1] + 34 } : null;   // mise-c3 #4: 3층 안   // final #14: 말풍선은 용사 위에 (drawHeroFx 뒤에 그림)
}
function drawShots() {
  if (G.boneFx) for (const b of G.boneFx) drawBonePrison(b);
  for (const sh of G.shots) {
    if (sh.delay > 0) continue;
    if (sh.kind === 'scalpel') { ctx.save(); ctx.translate(sh.x, sh.y); ctx.rotate(G.time * 30); ctx.strokeStyle = '#d8fff0'; ctx.lineWidth = 2; ctx.shadowColor = '#b0ffc8'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke(); ctx.restore(); }
    else if (sh.kind === 'arrow') { ctx.save(); ctx.translate(sh.x, sh.y); ctx.rotate(sh.ang || 0); ctx.strokeStyle = '#e6e6f0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(4, 0); ctx.stroke(); ctx.restore(); }
    else if (sh.kind === 'beam') { const a = 1 - sh.t / sh.dur; ctx.strokeStyle = 'rgba(200,110,255,' + a + ')'; ctx.lineWidth = (sh.small ? 2.5 : 5) * a + 1; ctx.shadowColor = '#b060ff'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(sh.tx, sh.ty); ctx.stroke(); ctx.shadowBlur = 0; }
    else { const t = Math.min(1, sh.t / sh.dur); const x = sh.x + (sh.tx - sh.x) * t, y = sh.y + (sh.ty - sh.y) * t; ctx.fillStyle = sh.kind === 'bolt' ? '#8fd0ff' : '#ddd'; ctx.beginPath(); ctx.arc(x, y, sh.kind === 'bolt' ? 5 : 2.5, 0, 7); ctx.fill(); }
  }
  // QA(미술): 네모 점 대신 — 밝은 색은 속도 방향으로 빛나는 불꽃 줄기, 회색·흙색은 커지며 흩어지는 연기 뭉치, 빨강은 둥근 핏방울
  for (const p of G.parts) {
    const kind = p.kind || (p.kind = partKind(p.color)), a = Math.min(1, p.t * 2);
    if (kind === 'spark') { const sp = Math.hypot(p.vx || 0, p.vy || 0) || 1, L = Math.min(14, 2 + sp * 0.035); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, p.r * 0.6); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - (p.vx || 0) / sp * L, p.y - (p.vy || 0) / sp * L); ctx.stroke(); ctx.restore(); }
    else if (kind === 'dust') { const age = 1 - Math.min(1, p.t / 0.9); ctx.globalAlpha = a * 0.35; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.5 + age * 3.5), 0, 7); ctx.fill(); }
    else { ctx.globalAlpha = a; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.7, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  for (const t of G.texts) {
    if (t.bubble) { ctx.globalAlpha = Math.min(1, t.t * 2); speech(t.x, t.y, t.msg); ctx.globalAlpha = 1; continue; }
    ctx.globalAlpha = Math.min(1, t.t * 1.5); ctx.font = 'bold 18px ' + FONT; ctx.textAlign = 'center';
    ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.strokeText(t.msg, t.x, t.y); ctx.fillStyle = t.color; ctx.fillText(t.msg, t.x, t.y); ctx.globalAlpha = 1;
  }
}
let HUD_PASS = 0;   // 폰 채우기 모드에선 drawHud를 두 번 부른다 — 시간 줄이기는 한 번만
function drawHud() {
  drawCoachBanner();
  if (G.legacyNote && G.legacyNote.t > 0 && G.screen === 'play' && G.phase === 'night') { if (!HUD_PASS) G.legacyNote.t -= G.realDt || 1 / 60; const a = Math.min(1, G.legacyNote.t);
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(10,6,16,0.78)'; roundRect(390, 156, 500, 54 + (G.touch ? 26 : 20) * G.legacyOn.length, 10); ctx.fill();
    ctx.font = 'bold 15px ' + FONT; ctx.fillStyle = '#c9a0ff'; ctx.fillText('마왕의 유산 — 이번 판에 적용됨', 640, 178);
    ctx.font = '14px ' + FONT; ctx.fillStyle = '#eee'; freeText(() => G.legacyOn.forEach((n, i) => ctx.fillText('· ' + n, 640, 200 + i * (G.touch ? 26 : 20), 480)));   /* i18n-c1 #10: 줄마다 크기 같게 */ ctx.restore(); }
  // 위 막대
  if (!draw9('ui_bar', -8, -6, W + 16, 52, 0.95)) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, 40); }   // 레이아웃: 고딕 철 막대
  ctx.font = 'bold 20px ' + FONT; ctx.textAlign = 'left'; ctx.fillStyle = '#f2e6ff';
  const mI = hudIcon(G.phase === 'night' ? 'moon' : 'sun', 14, 20, G.touch ? 24 : 20);
  ctx.fillText((mI ? '' : G.phase === 'night' ? '🌙 ' : '☀ ') + (G.week || 1) + '주차 ' + G.day + '일째 ' + (G.phase === 'night' ? '밤' : '낮') + '  (' + G.day + '/' + DATA.days + ')', mI ? 16 + (G.touch ? 28 : 24) : 16, 27);
  ctx.font = 'bold 18px ' + FONT; ctx.fillStyle = '#ffe9c0'; ctx.textAlign = 'left'; { const sx = Math.max(700, 640 + ctx.measureText('💰 ' + G.gold + ' G').width * 0.6 + 24); ctx.fillText('SCORE ' + (G.score || 0), sx, 27, Math.max(60, 866 - sx)); }   /* fun-c1v 버그 c: 고어 버튼(x850)과 겹치지 않게 */ ctx.font = 'bold 20px ' + FONT;
  ctx.fillStyle = '#ffd36b'; ctx.textAlign = 'center'; { const gs = G.touch ? 28 : 24, gt = G.gold + ' G', gw = ctx.measureText(gt).width; if (hudIcon('gold', 640 + gs / 2 - gw / 2 - gs - 4 + 2, 20, gs)) ctx.fillText(gt, 640 + gs / 2, 27); else ctx.fillText('💰 ' + gt, 640, 27); }
  if (G.phase === 'day' && !G.bellRung && typeof bellAt === 'function' && G.screen === 'play') {   // FUN-c1 #3: 새벽 막대 — 낮 내내 종까지 남은 시간
    const k = Math.min(1, (G.dayClock || 0) / bellAt()); ctx.fillStyle = 'rgba(10,6,18,0.7)'; ctx.fillRect(440, 44, 400, 6); ctx.fillStyle = k > 0.85 ? '#ffcf70' : '#a88a60'; ctx.fillRect(440, 44, 400 * k, 6);
    ctx.save(); ctx.fillStyle = 'rgba(10,6,18,0.7)'; ctx.beginPath(); ctx.arc(425, 47, 13, 0, 7); ctx.fill(); ctx.restore(); if (!hudIcon('bell', 414, 47, 22)) { ctx.font = '12px ' + FONT; ctx.fillStyle = '#d8c8a0'; ctx.textAlign = 'right'; ctx.fillText('🔔', 438, 51); }   // FABLE r3: 그린 종 아이콘
  }
  if (typeof canHurry === 'function' && canHurry()) { const B = HURRY_BTN, pul = 0.5 + 0.5 * Math.sin(G.time * 3);
    ctx.save(); if (!draw9('ui_button', B.x - 4, B.y - 4, B.w + 8, B.h + 8, 1 + 0.25 * pul)) { ctx.fillStyle = 'rgba(10,6,18,0.8)'; roundRect(B.x, B.y, B.w, B.h, 8); ctx.fill(); } ctx.strokeStyle = 'rgba(255,180,90,' + (0.3 + 0.4 * pul) + ')'; ctx.lineWidth = 1.5; roundRect(B.x, B.y, B.w, B.h, 8); ctx.stroke();
    ctx.fillStyle = '#ffd08a'; ctx.textAlign = 'center'; ctx.font = 'bold 14px ' + FONT; { const lb = '몰아오기 +15%' + (G.touch ? '' : ' [H]'), tw = ctx.measureText(tr(lb)).width, isz = G.touch ? 26 : 18, ty = G.touch ? B.y + B.h / 2 + 6 : B.y + 18; if (hudIcon('hurry', B.x + B.w / 2 - (tw + isz + 4) / 2, ty - 5, isz)) { ctx.textAlign = 'left'; ctx.fillText(lb, B.x + B.w / 2 - (tw + isz + 4) / 2 + isz + 4, ty, B.w - isz - 10); } else ctx.fillText('⏩ ' + lb, B.x + B.w / 2, ty); }   /* FABLE r4 미술: 그린 아이콘, 폰은 판 가운데 */ ctx.restore(); }
  if (G.phase === 'day' && G.bellWarn && !G.bellRung && G.screen === 'play') {   // QA7v: 새벽 종 카운트다운 (깜빡임)
    const left = Math.max(0, Math.ceil(bellAt() - G.dayClock)), on = Math.sin(G.time * 10) > -0.2;
    ctx.save(); ctx.textAlign = 'center'; ctx.font = 'bold 26px ' + FONT; if (!draw9('ui_plaque', 640 - 100, 46, 200, 48, on ? 1.2 : 0.9)) { ctx.fillStyle = 'rgba(10,6,18,0.85)'; roundRect(640 - 92, 50, 184, 40, 10); ctx.fill(); }
    ctx.strokeStyle = on ? '#ffcf70' : '#7a5a30'; ctx.lineWidth = 2; roundRect(640 - 92, 50, 184, 40, 10); ctx.stroke();
    ctx.fillStyle = on ? '#ffd98a' : '#b89060'; { const lb = '새벽 종 ' + left, tw = ctx.measureText(tr(lb)).width, isz = G.touch ? 30 : 26; if (hudIcon('bell', 640 - tw / 2 - isz / 2 - 18, 70, isz)) ctx.fillText(lb, 640 + isz / 2 - 4, 79); else ctx.fillText('🔔 ' + lb, 640, 79); } ctx.restore();   // FABLE r3 미술: 그린 종
  }
  if (G.phase === 'night' && typeof slotCap === 'function') { const u = slotsUsed(), c = slotCap(); ctx.font = 'bold 15px ' + FONT; ctx.fillStyle = u >= c ? '#ff9a7a' : '#cbb8e8'; ctx.textAlign = 'right'; const gw = (ctx.font = 'bold 18px ' + FONT, ctx.measureText('💰 ' + G.gold + ' G').width); ctx.font = 'bold 15px ' + FONT; ctx.fillText('설치 ' + u + ' / ' + c, 640 - gw / 2 - 18, 27); }
  ctx.textAlign = 'right'; ctx.fillStyle = '#ff8080'; if (!G.touch) ctx.fillText('마왕 HP', 1090, 27, 100);
  const LM = G.up ? G.up.lordMax : DATA.lordHp; ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(1099, 10, 162, 18); ctx.fillStyle = '#ff4848'; ctx.fillRect(1100, 11, 160 * Math.max(0, G.lordHp / LM), 16);
  ctx.font = 'bold 13px ' + FONT; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(G.lordHp + ' / ' + LM, 1180, 24); ctx.font = '14px ' + FONT;
  if (G.phase === 'day') { ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(8,5,16,0.7)'; roundRect(332, 10, 210, 24, 8); ctx.fill(); ctx.fillStyle = '#f0e6d0'; ctx.fillText('×' + G.speed + (G.paused ? '  ⏸ 일시정지' : '') + '   남은 용사 ' + (G.spawnList.length + G.heroes.length), 340, 27, 196); }   /* i18n-c1 #11 */

  { const B0 = UI.goreBtn, B = B0.h > 34 ? { x: B0.x, y: 5, w: B0.w, h: 30 } : B0, on = DATA.gore.on; if (!draw9('ui_button', B.x - 2, B.y - 3, B.w + 4, B.h + 6, on ? 1.1 : 0.75)) { ctx.fillStyle = on ? 'rgba(120,10,16,0.75)' : 'rgba(60,60,60,0.6)'; roundRect(B.x, B.y, B.w, B.h, 6); ctx.fill();
    ctx.strokeStyle = on ? '#ff6a6a' : '#999'; ctx.lineWidth = 1; ctx.stroke(); } else if (on) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#d05050'; roundRect(B.x + 3, B.y + 2, B.w - 6, B.h - 4, 5); ctx.fill(); ctx.restore(); }
    ctx.font = 'bold 13px ' + FONT; ctx.textAlign = 'center'; ctx.fillStyle = on ? '#ffd0d0' : '#ccc'; { const lb = (on ? '고어 켬' : '고어 끔') + (G.touch ? '' : ' [G]'), tw = Math.min(B.w - 26, ctx.measureText(tr(lb)).width), isz = 14; if (on && hudIcon('blood', B.x + B.w / 2 - (tw + isz + 4) / 2, B.y + B.h / 2, isz)) { ctx.textAlign = 'left'; ctx.fillText(lb, B.x + B.w / 2 - (tw + isz + 4) / 2 + isz + 4, B.y + B.h / 2 + 5, B.w - 26); } else ctx.fillText((on ? '🩸 ' : '') + lb, B.x + B.w / 2, B.y + B.h / 2 + 5, B.w - 6); } }   /* FABLE r4 미술: 그린 핏방울 */   /* final #6 */
  drawBossBar();
  // 아래 상점 (ART2: 고딕 철 프레임) — 사용자: 낮엔 자동으로 내려가 숨는다
  const night = G.phase === 'night';
  const DK = G.dockK || 0; ctx.save(); ctx.translate(0, 120 * DK);
  if (DK < 0.99) {
  ctx.fillStyle = '#0c0a10'; ctx.fillRect(0, 618, W, 102);
  if (!draw9('ui_bar', -8, 614, W + 16, 128)) { ctx.fillStyle = 'rgba(201,162,74,0.5)'; ctx.fillRect(0, 618, W, 2); }
  DATA.shop.forEach((it, i) => {
    const x = UI.cardX(i), y = UI.shopY, sel = i === G.shopSel, ix = x + 24;
    if (!draw9('ui_card', x, y, UI.cardW, UI.cardH, sel ? 1.35 : 1)) { ctx.fillStyle = sel ? '#3b2758' : '#17121f'; roundRect(x, y, UI.cardW, UI.cardH, 8); ctx.fill(); }
    if (sel) { ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2; roundRect(x + 1, y + 1, UI.cardW - 2, UI.cardH - 2, 8); ctx.stroke(); }
    const icon = IMG['ui_icon_' + it.id];
    if (icon && icon.ok) { ctx.drawImage(icon, ix - 22, y + 20, 44, 44); }   /* AAA-c1 #6: 새 실루엣 아이콘은 제 색이 있다 — 덧칠 없앰 */ else {   // QA2: 함정=붉은, 벽=보라, 몬스터=초록 원 (일곱 개가 다 같은 파랑이었다)
    // 아이콘 (실루엣이 보이도록 밝은 원 위에)
    ctx.fillStyle = 'rgba(190,170,220,0.35)'; ctx.beginPath(); ctx.arc(ix, y + 42, 20, 0, 7); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(ix, y + 42, 20, 0, 7); ctx.clip();
    const ih = { spike: 26, fire: 40, crossbow: 36, eye: 36, skeleton: 44, golem: 44, tentacle: 40 }[it.id];
    if (it.id === 'tentacle' && !(IMG.icon_tentacle && IMG.icon_tentacle.ok)) { ctx.save(); ctx.translate(ix, y + 42); ctx.scale(0.7, 0.7); ctx.translate(-ix, -(y + 42)); crackShape(ix, y + 42, 5, G.time); drawTentacle(ix, y + 30, ix + 16, y + 20, 4, 4, 0); drawTentacle(ix, y + 54, ix - 16, y + 62, 4, 4, 2); ctx.restore(); }
    drawSprite(it.id, ix, y + 42 + ih * 0.85 / 2, ih * 0.85, false, { eye: '#50ff80', maxW: 38 }); ctx.restore(); }
    ctx.textAlign = 'left'; ctx.fillStyle = '#e9dcc0'; ctx.font = (ctx.measureText(it.name).width > UI.cardW - 54 ? 'bold 11px ' : 'bold 12px ') + FONT; ctx.font = 'bold ' + (G.touch ? 13 : it.name.length > 5 ? 11 : 12) + 'px ' + FONT; if (G.touch) { ctx.textAlign = 'center'; ctx.fillText(it.name, x + UI.cardW / 2, y + 20, UI.cardW - 12); ctx.textAlign = 'left'; } else ctx.fillText(it.name, x + 46, y + 26, UI.cardW - 50);   /* final2 #6 */   /* final #5: touch.js가 한 번 더 키운다 */   /* 폰: 화면에서 9px 넘게 */
    const pr = DATA.price(it, G.slots);
    ctx.fillStyle = G.gold >= pr ? '#ffd36b' : '#a05050'; ctx.font = 'bold 15px ' + FONT; ctx.fillText(pr + ' G' + (pr > it.cost ? ' ▲' : ''), x + 48, y + (G.touch ? 50 : 48), UI.cardW - 50);
    ctx.fillStyle = '#a69eb4'; ctx.font = (G.touch ? 'bold 11px ' : '12px ') + FONT; ctx.fillText(G.touch ? (it.slot === 'wall' ? '벽' : '바닥') : '[' + (i + 1) + '] ' + (it.slot === 'wall' ? '벽 칸' : '바닥 칸'), x + 48, y + (G.touch ? 68 : 72), UI.cardW - 50);
  });
  if (G.phase === 'day') { ctx.fillStyle = 'rgba(6,4,12,0.55)'; ctx.fillRect(UI.cardX(0) - 4, UI.shopY - 4, UI.cardX(DATA.shop.length - 1) + UI.cardW - UI.cardX(0) + 8, UI.cardH + 8); }   // QA2: 낮엔 살 수 없으니 상점을 어둡게
  // 정보 패널
  const P = UI.info; infoBtns = []; ctx.save(); ctx.beginPath(); ctx.rect(P.x, P.y, P.w, P.h); ctx.clip();   // 큰 글씨(터치)에서도 패널 밖으로 넘치지 않게
  if (!draw9('ui_panel', P.x, P.y, P.w, P.h)) { ctx.fillStyle = '#120e19'; roundRect(P.x, P.y, P.w, P.h, 8); ctx.fill(); }
  const s = G.slots[G.cursor]; ctx.textAlign = 'left';
  if (s && s.unit && G.cardFocus !== G.cursor) {   // FABLE r2 감독: 카드를 막 골랐으면 카드 설명을 보여 준다
    const u = s.unit, it = shopItem(u.type);
    ctx.fillStyle = '#eee'; ctx.font = 'bold 15px ' + FONT; ctx.fillText(it.name + '  Lv ' + u.lv + (u.dead ? ' (쓰러짐)' : ''), P.x + 10, P.y + 22);
    if (night) {
      const canUp = u.lv < (( G.week || 1) < 2 ? 3 : DATA.maxLv); const c = canUp ? DATA.upgradeCost(it.cost, u.lv) : 0;
      const bt = G.touch ? { y: P.y + 28, h: 52 } : { y: P.y + 36, h: 40 };   // final2 #4
      const b1 = { x: P.x + 8, y: bt.y, w: G.touch ? 106 : 116, h: bt.h, fn: () => upgrade(s) };
      const b2 = { x: P.x + (G.touch ? 130 : 130), y: bt.y, w: G.touch ? 98 : 98, h: bt.h, fn: () => sell(s), sell: true };   // FABLE r2: 폰은 강화·판매 사이를 16px 띄워 잘못 팔기 방지
      if (canUp) { const a0 = DATA.stat(u.type, u.lv), a1 = DATA.stat(u.type, u.lv + 1), k = a0.hp ? 'hp' : a0.dps ? 'dps' : 'dmg', nm = { hp: '체력 ', dps: '초당 ', dmg: '피해 ' }[k];   // FABLE r4 감독: 강화로 무엇이 오르는지
        ctx.save(); ctx.font = 'bold 12px ' + FONT; ctx.fillStyle = '#9fe0a0'; ctx.textAlign = 'right'; var upPrev = (typeof tr === 'function' ? tr(nm) : nm) + Math.round(a0[k]) + '→' + Math.round(a1[k]); if (!G.touch) ctx.fillText(upPrev, P.x + P.w - 8, P.y + 22, 96); ctx.restore(); }
      btn(b1, canUp ? '강화 ' + c + 'G' : '최고 레벨', canUp && G.gold >= c, G.touch ? (canUp ? upPrev : '') : '[U / X버튼]');   /* FABLE r5: 폰은 오르는 값을 강화 버튼 둘째 줄에 */
      btn(b2, G.touch && typeof TOUCH !== 'undefined' && TOUCH.sellArm === G.cursor ? '정말 판매?' : '판매 +' + sellValue(u), true, G.touch ? '' : '[X키 / Y버튼]');
      infoBtns.push(b1, b2);
    } else { ctx.fillStyle = '#8a7fa0'; ctx.font = '13px ' + FONT; fillWrap(it.desc, P.x + 10, P.y + 46, 212, 15, 2); }
  } else {
    const it = DATA.shop[G.shopSel];
    ctx.fillStyle = '#eee'; ctx.font = 'bold 15px ' + FONT; ctx.fillText(it.name, P.x + 10, P.y + 22);
    ctx.fillStyle = '#b8aacc'; ctx.font = '13px ' + FONT; fillWrap(it.desc, P.x + 10, P.y + (G.touch ? 44 : 40), 212, G.touch ? 20 : 15, G.touch ? 1 : 2);   // FABLE r4 감독: 폰은 한 줄 (큰 글씨가 수치 줄과 겹치던 것)
    ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 13px ' + FONT; ctx.fillText(cardStatLine(it.id, 1), P.x + 10, P.y + P.h - 10, P.w - 20);   // FABLE r3 감독·게임: 카드에 수치
  }
  ctx.restore();
  }
  ctx.restore();
  // 낮 시작 버튼
  const B = UI.btn; const hover = inRect(mouse.x, mouse.y, B);
  if (night) {
    if (draw9('ui_panel', B.x, B.y, B.w, B.h, hover ? 1.5 : 1.15)) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = hover ? '#d89a3a' : '#a86a1a'; roundRect(B.x + 4, B.y + 4, B.w - 8, B.h - 8, 8); ctx.fill(); ctx.restore(); }
    else { ctx.fillStyle = hover ? '#c98a2a' : '#a86a1a'; roundRect(B.x, B.y, B.w, B.h, 10); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 18px ' + FONT; ctx.fillText('☀ 해 뜨게 하기', B.x + B.w / 2, B.y + (G.touch ? 50 : 38), B.w - 16);
    ctx.font = '12px ' + FONT; ctx.fillStyle = '#ffe9c0'; if (!G.touch) ctx.fillText('Space / Start', B.x + B.w / 2, B.y + 62);
    drawCoachDock();
  } else {
    drawCoachDock();
    const S = UI.stompBtn, P2 = UI.speedBtn;
    if (draw9('ui_panel', S.x, S.y, S.w, S.h, G.stompArmed ? 1.5 : G.stompReady ? 1.15 : 0.7)) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = G.stompArmed ? '#d04030' : G.stompReady ? '#9a3028' : '#5a5068'; roundRect(S.x + 4, S.y + 4, S.w - 8, S.h - 8, 8); ctx.fill(); ctx.restore(); } else { ctx.fillStyle = G.stompArmed ? '#c03020' : G.stompReady ? '#7a2018' : '#2a2238'; roundRect(S.x, S.y, S.w, S.h, 10); ctx.fill(); }
    ctx.fillStyle = G.stompReady ? '#fff' : '#777'; ctx.textAlign = 'center'; ctx.font = 'bold 15px ' + FONT; ctx.fillText('발구르기', S.x + S.w / 2, S.y + 30, S.w - 8);
    ctx.font = '12px ' + FONT; ctx.fillStyle = '#ffcfc0'; ctx.fillText(G.stompReady ? (G.touch ? '' : '층 기절 · ') + (G.stompCh || 0) + '/' + (G.stompMax || 2) : (G.touch ? '' : '충전 ') + (G.stompK || 0) + '/12', S.x + S.w / 2, S.y + 50, S.w - 8); if (!G.touch) ctx.fillText('T / B버튼', S.x + S.w / 2, S.y + 68);
    if (!draw9('ui_panel', P2.x, P2.y, P2.w, P2.h)) { ctx.fillStyle = '#2a2238'; roundRect(P2.x, P2.y, P2.w, P2.h, 10); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px ' + FONT; ctx.fillText('×' + G.speed, P2.x + P2.w / 2, P2.y + 40);
    ctx.font = '12px ' + FONT; ctx.fillStyle = '#ccc'; if (!G.touch) ctx.fillText('F 배속', P2.x + P2.w / 2, P2.y + 62);
  }
  // 밤: 내일의 용사 미리보기
  if (night && G.screen === 'play') {
    const PL = dayPlan(G.day, G.week), list = PL.list.slice(); if (G.day >= DATA.days) list.push('champion'); const cnt = {}; list.forEach(t => cnt[t] = (cnt[t] || 0) + 1);
    const types = Object.keys(cnt), cw = Math.min(210, Math.floor(876 / Math.max(1, types.length))); const pw = 24 + types.length * cw;   // i18n-c1 #8: 5종이면 칸을 좁힌다
    const FC = VIEW.fill, mini = FC && (G.nightT || 0) > 5, bh = mini ? 22 : FC ? 46 : 66;   // FABLE r2 미술: 폰은 5초 뒤 한 줄로 접혀 1층 벽 칸을 안 가린다   // 레이아웃: 폰 채우기 모드는 두 줄짜리 작은 예보판 (1층을 덜 가림)
    if (!draw9('ui_plaque', 8, 44, Math.min(pw, 900) + 8, bh + 4)) { ctx.fillStyle = 'rgba(8,6,14,0.6)'; roundRect(12, 46, Math.min(pw, 900), bh, 8); ctx.fill(); }   // 레이아웃: 예보판 틀
    ctx.textAlign = 'left'; ctx.font = 'bold 13px ' + FONT; ctx.fillStyle = '#ffcf9a'; ctx.fillText('내일 올 용사 — ' + PL.theme.name + (list.length > 1 ? '  (' + list.length + '명)' : ''), 22, 63);
    if (!mini) types.forEach((t, i) => {
      const x = 24 + i * cw, d = DATA.heroes[t];
      if (FC) { drawSprite(t, x + 10, 90, 22, false, { eye: '#e0f0ff' }); ctx.fillStyle = '#eee'; ctx.font = 'bold 13px ' + FONT; ctx.fillText(d.name + ' ×' + cnt[t], x + 24, 84, cw - 28); return; }
      ctx.fillStyle = 'rgba(220,210,240,0.35)'; ctx.beginPath(); ctx.arc(x + 14, 90, 15, 0, 7); ctx.fill();
      drawSprite(t, x + 14, 104, 30, false, { eye: '#e0f0ff' });
      ctx.fillStyle = '#eee'; ctx.font = 'bold 14px ' + FONT; ctx.fillText(d.name + ' ×' + cnt[t], x + 34, 86, cw - 40);
      ctx.fillStyle = '#a8c8ff'; ctx.font = '12px ' + FONT; if (!G.touch) ctx.fillText(d.trait || '', x + 34, 103, cw - 40);   /* i18n-c1v #8: 폰에선 특성 줄이 35%로 눌려 못 읽음 → 길게 눌러 보기 */
    });
    if (typeof affixOn === 'function') { const on = WEEK_AFFIX.filter(a => affixOn(a.id)); if (on.length) { const ax = 12 + Math.min(pw, 900) + 6, aw = on.length * 30 + 12;   // mise-c2 #1: 주 효과 아이콘
      if (!draw9('ui_plaque', ax - 2, 44, Math.max(aw, FC ? 40 : 70) + 4, bh + 4)) { ctx.fillStyle = 'rgba(8,6,14,0.6)'; roundRect(ax, 46, Math.max(aw, FC ? 40 : 70), bh, 8); ctx.fill(); }
      on.forEach((a, i) => { const im = IMG['affix_' + a.id]; if (im && im.ok) ctx.drawImage(im, ax + 7 + i * 30, FC ? 55 : 52, 28, 28); });
      if (!FC) { ctx.font = 'bold 12px ' + FONT; ctx.fillStyle = '#ffb0a0'; ctx.textAlign = 'left'; ctx.fillText('×' + on.length, ax + 7, 100, Math.max(aw, 70) - 10); } } }
  }

  if (G.toast && G.screen !== 'boon' && !(typeof cardShown === 'function' && cardShown())) {   /* AAA-c2v: 갈림길 제목과 겹치지 않게 */   // AAA-c1 #6: 해설 카드가 떠 있으면 알림은 기다렸다가
    ctx.globalAlpha = Math.min(1, G.toast.t * 2); ctx.font = 'bold 22px ' + FONT; let tmsg = typeof tr === 'function' ? tr(G.toast.msg) : G.toast.msg, tic = null; { const em = /^(👻|☠|🔔|⚔|☀|⚠|🌙|⏩|🩸)\uFE0F?\s*/u.exec(tmsg); if (em) { const nm = { '👻': 'ghost', '☠': 'skull', '🔔': 'bell', '⚔': 'swords', '☀': 'sun', '⚠': 'bell', '🌙': 'moon', '⏩': 'hurry', '🩸': 'blood' }[em[1]]; if (IMG['hud_' + nm] && IMG['hud_' + nm].ok) { tic = nm; tmsg = '      ' + tmsg.slice(em[0].length); } } }   /* FABLE r5 미술: 알림의 OS 이모지 → 그린 아이콘 */
    let w = ctx.measureText(tmsg).width + 40; if (w > 1240) { ctx.font = 'bold ' + Math.floor(22 * 1200 / (w - 40)) + 'px ' + FONT; w = 1240; }   /* final #10 */
    const ty = VIEW.fill ? 100 : 148;   // 레이아웃: 폰은 예보판 바로 밑
    if (!draw9('ui_plaque', 640 - w / 2 - 6, ty - 4, w + 12, 48)) { ctx.fillStyle = 'rgba(10,6,18,0.85)'; roundRect(640 - w / 2, ty, w, 40, 10); ctx.fill(); }
    ctx.fillStyle = '#ffe9c0'; ctx.textAlign = 'center'; freeText(() => ctx.fillText(tmsg, 640, ty + 28, W - 40)); if (tic) hudIcon(tic, 640 - Math.min(w, W) / 2 + 16, ty + 20, 28); ctx.globalAlpha = 1;
  }
}
function btn(b, label, on, hint) {
  ctx.fillStyle = on ? '#4a3270' : '#2a2238'; roundRect(b.x, b.y, b.w, b.h, 6); ctx.fill();
  ctx.fillStyle = on ? '#fff' : '#777'; ctx.textAlign = 'center'; ctx.font = 'bold 13px ' + FONT; ctx.fillText(label, b.x + b.w / 2, b.y + 18);
  if (hint && String(hint).includes('→')) { ctx.fillStyle = on ? '#9fe0a0' : '#6f8f70'; ctx.font = 'bold 12px ' + FONT; ctx.fillText(hint, b.x + b.w / 2, b.y + 38, b.w - 8); } else { ctx.fillStyle = '#9a8db0'; ctx.font = '10px ' + FONT; ctx.fillText(hint, b.x + b.w / 2, b.y + 33); }
}
function drawCover(im) {
  if (im && im.ok) { const s = Math.max(W / im.width, H / im.height); ctx.drawImage(im, (W - im.width * s) / 2, (H - im.height * s) / 2, im.width * s, im.height * s); }
  else { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1a4a'); g.addColorStop(1, '#000'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
}
function drawTitle() {
  if (window.GamjasIntro && GamjasIntro.active) G.titleT = 0;   // 감자스 인트로가 끝난 뒤부터 센다
  else if (!G.organDone) {   // 사용자: 처음 시작할 때 빰빰빰빰빰빠 오르간 — 소리가 준비될 때까지(최대 2초) 타이틀을 검정에서 기다린다
    try { const ac = audInit(); if (ac && ac.state !== 'running') ac.resume(); } catch (e) {}
    G.organWait = (G.organWait || 0) + (G.realDt || 1 / 60); G.titleT = 0;
    if ((AUD.ac && AUD.ac.state === 'running' && AUD.buf.opening_organ) || G.organWait > 2) { G.organDone = true; try { sfx('opening_organ'); } catch (e) {} }
  } else { G.titleT = (G.titleT || 0) + (G.realDt || 1 / 60); if (!G.laughDone && G.titleT >= 2.45) { G.laughDone = true; try { sfx('lord_laugh'); } catch (e) {} } }   // 사용자: 오르간 긴 화음 위로 마왕 웃음 (오리지널)
  for (let f = 0; f < 3; f++) if (IMG["floor" + (f + 1)] && IMG["floor" + (f + 1)].ok) reliefFor(f, IMG["floor" + (f + 1)]);   // 타이틀에서 미리 구워 둔다 (게임 중 멈칫 없게)
  drawCover(IMG.title);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const tk = Math.max(0, Math.min(1, (G.titleT - 0.4) / 0.5)); ctx.save(); ctx.globalAlpha = tk;
  ctx.font = 'bold 72px ' + FONT; ctx.fillStyle = '#000'; ctx.fillText('PROJECT DEMON LORD', 643, 203);
  ctx.fillStyle = '#ffe2a0'; ctx.shadowColor = '#ff8a30'; ctx.shadowBlur = 24 + 30 * Math.max(0, 1 - Math.abs(G.titleT - 2.05) / 0.5);   /* 긴 화음의 쿵(2.0초)에 제목이 한 번 타오른다 */ ctx.fillText('PROJECT DEMON LORD', 640, 200); ctx.shadowBlur = 0;
  ctx.font = '22px ' + FONT; ctx.fillStyle = '#e8dcff'; ctx.fillText('7일씩 끝없이 돌아오는 용사들로부터, 마왕의 왕좌를 지켜라', 640, 250);
  const bg = ctx.createLinearGradient(0, 500, 0, H); bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(0.3, 'rgba(0,0,0,0.78)'); bg.addColorStop(1, 'rgba(0,0,0,0.9)');
  ctx.fillStyle = bg; ctx.fillRect(0, 500, W, H - 500);
  ctx.restore();
  if (typeof bestScore === 'function' && (bestScore() || souls())) { ctx.font = 'bold 18px ' + FONT; ctx.fillStyle = '#ffe9a8'; ctx.fillText('BEST ' + bestScore() + '   ·   모은 영혼 ' + souls(), 640, 560); }
  drawBilling(Math.max(0, Math.min(1, (G.titleT - 3.0) / 0.8)));
  if (typeof drawContBtn === 'function') drawContBtn();
  { const al = (G.newArm && performance.now() - G.newArm < 2500 ? 0 : 1) * Math.max(0, Math.min(1, (G.titleT - 3.0) / 0.8)) * (0.55 + 0.45 * Math.sin(G.time * 3)); if (al > 0) { ctx.save(); ctx.globalAlpha = al; ctx.textAlign = 'center'; ctx.font = 'bold 17px ' + FONT; ctx.fillStyle = '#ffe2a0'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fillText(G.touch ? '▶ 화면을 눌러 시작' : '▶ 클릭하여 시작', 640, 526); ctx.restore(); } }   // 사용자: 처음 온 사람이 할 일을 알게 — 작게 시작 안내만   // 사용자: 키 안내 대신 영화 포스터 아래 크레딧처럼
}
function drawBilling(al) {   // 영화 포스터의 빌링 블록: 좁고 길쭉한 대문자, 크기를 섞어 촘촘하게 (이름은 모두 우리가 지은 것)
  if (al <= 0) return;
  const rows = [
    [[13, 'GAMJAS PRESENTS'], [13, '   A COUNCIL OF SIX PRODUCTION   '], [13, 'IN ASSOCIATION WITH THE THRONE BELOW']],
    [[11, 'A GAME BY '], [20, 'THE COUNCIL OF SIX'], [11, '   '], [20, 'PROJECT DEMON LORD']],
    [[11, 'ART DIRECTION '], [15, 'THE SWIRLING BRUSH'], [11, '   MUSIC & SOUND '], [15, 'THE ORGANIST BELOW'], [11, '   HORROR '], [15, 'THE SPIRAL'],
     [11, '   IMPACT '], [15, 'THE HAMMER'], [11, '   GAME DIRECTION '], [15, 'THE MARIONETTE'], [11, '   LEAD PLANNER '], [15, 'GAMJAS']],
    [[10, '© GAMJAS   ·   ALL SOULS RESERVED']]];
  const ys = [604, 626, 650, 674], SX = 0.58;
  ctx.save(); ctx.globalAlpha = al * 0.82; ctx.fillStyle = '#c9bcdc'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  rows.forEach((r, ri) => { let w = 0; for (const [sz, tx] of r) { ctx.font = 'bold ' + sz + 'px ' + FONT; w += P_fill.measure ? 0 : ctx.measureText(tx).width; }
    const fl = typeof VIEW !== 'undefined' && VIEW.fill, k = Math.min(SX, (fl ? 840 : 1100) / w); let x = (fl ? 560 : 640) - w * k / 2;   // FABLE r3 감독: 폰은 오른쪽 버튼을 비켜 간다
    for (const [sz, tx] of r) { ctx.font = 'bold ' + sz + 'px ' + FONT; const tw = ctx.measureText(tx).width; ctx.save(); ctx.translate(x, ys[ri]); ctx.scale(k, 1.25); ctx.fillText(tx, 0, 0); ctx.restore(); x += tw * k; } });
  ctx.restore();
}
function drawEnd() {
  const win = G.screen === 'victory';
  const a = Math.min(1, Math.max(0, (G.endT - (win ? 0.8 : 1.2)) / 1.2)); // 장면을 보여 준 뒤 천천히 어두워짐 (mise-c3 #5: 패배는 횃불이 다 꺼질 때까지)
  if (a <= 0) return;
  ctx.globalAlpha = a;
  { const im = IMG[win ? 'ui_end_week' : 'ui_end_defeat']; if (im && im.ok) { ctx.drawImage(im, 0, 0, W, H); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 200, W, 220); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 524, W, 34); }   /* mise-c1v: 「클릭/Enter」 줄 밑 띠 */ else { ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(0, 0, W, H); } }   // mise-c1 #2: 검은 막 대신 그림
  ctx.textAlign = 'center'; ctx.font = 'bold 64px ' + FONT;
  ctx.fillStyle = win ? '#ffd36b' : '#ff5a5a'; ctx.shadowColor = win ? '#ff9a30' : '#900'; ctx.shadowBlur = 24;
  ctx.fillText(win ? (G.week || 1) + '주를 버텼다!' : '왕좌가 무너졌다…', 640, 270); ctx.shadowBlur = 0;
  ctx.font = '24px ' + FONT; ctx.fillStyle = '#e8dcff';
  const why = win ? '「새벽의 용사」도 마왕의 던전을 넘지 못했다.'
    : G.endReason === 'boss' ? (G.week || 1) + '주차 7일째 낮, 「새벽의 용사」가 왕좌에 닿았다.'
    : (G.week || 1) + '주차 ' + G.day + '일째 낮, 용사들이 보물을 모두 가져갔다.' + leakLine();
  if (!win && (G.endT || 0) > 2.4) { ctx.save(); ctx.globalAlpha = a * Math.min(1, (G.endT - 2.4) / 0.6); ctx.font = 'italic 19px ' + FONT; ctx.fillStyle = '#c8bce0';   // FABLE r3 공포: 패배 해설 한 줄
    const vl = G.endVo && VOICE[G.endVo] ? VOICE[G.endVo][0] : '보물은 모두 나갔습니다. 마왕만 남았습니다. 그것도 잠시.'; ctx.fillText(vl, 640, 302, 1100); ctx.restore(); }   // FABLE r4 공포: 글 = 해설 음성
  ctx.fillText(why, 640, win ? 330 : 338, VIEW.fill ? 1040 : 1200);
  if (win) {
    const hp = G.lordHp, rank = hp >= 20 ? 'S' : hp >= 14 ? 'A' : hp >= 7 ? 'B' : 'C';
    ctx.font = 'bold 40px ' + FONT; ctx.fillStyle = '#ffe9a8'; ctx.fillText('등급 ' + rank, 640, 392);
    ctx.font = '20px ' + FONT; ctx.fillStyle = '#e8dcff'; ctx.fillText('마왕 HP ' + hp + ' / ' + (G.up ? G.up.lordMax : DATA.lordHp) + '   쓰러뜨린 용사 ' + G.kills + '명   남은 골드 ' + G.gold + 'G', 640, 432);
  } else {
    ctx.font = '20px ' + FONT; ctx.fillStyle = '#e8dcff'; ctx.fillText('버틴 날 ' + (((G.week || 1) - 1) * DATA.days + G.day - 1) + '일 (' + (G.week || 1) + '주차)   쓰러뜨린 용사 ' + G.kills + '명', 640, 372);
    if (G.runRec) { ctx.font = '17px ' + FONT; ctx.fillStyle = '#c8bce0'; ctx.fillText(recKills(G.runRec) + (G.runRec.reason === 'boss' ? '' : '   ·   ' + recWhy(G.runRec, false)), 640, 400, 1040); }   // 사용자: 상세 기록 요약
    ctx.font = 'bold 34px ' + FONT; ctx.fillStyle = '#ffe9a8'; ctx.fillText('SCORE ' + (G.score || 0), 640, 442);
    ctx.font = '18px ' + FONT; ctx.fillStyle = G.newBest || G.runRank ? '#ffd36b' : '#b0a8c0'; ctx.fillText(G.newBest ? '★ 새 최고 기록!' : G.runRank ? '★ 기록 ' + G.runRank + '위 (최고 5판)' : 'BEST ' + bestScore(), 640, 472);
    const nx = legacyNext(); ctx.fillStyle = '#c8b0ff'; ctx.fillText('영혼 +' + (G.soulsEarned || 0) + '  (모은 영혼 ' + souls() + ')' + (nx ? '   다음 유산: ' + nx.name + ' — ' + nx.at + '영혼' : '   모든 유산 해금!'), 640, 500);
  }
  if (G.endLock <= 0) { ctx.font = 'bold 24px ' + FONT; ctx.fillStyle = '#fff'; ctx.globalAlpha = a * (0.6 + Math.sin(G.time * 4) * 0.4); ctx.fillText(G.touch ? '화면을 눌러 다시 하기' : '클릭 / Enter / A 버튼으로 다시 하기', 640, 548, 1000); }
  ctx.globalAlpha = 1;
}
// 앞쪽 층: 바닥 안개 → 흙 단면 테두리 → 비네트 (ART2 7~9)
// 9-slice: 원본 모서리 40px → 화면 20px (ART2 UI 규칙)
function draw9(key, x, y, w, h, bright) {
  let im = IMG[key]; if (!im || !im.ok) return false;
  const s = 40, d = 20, iw = im.width, ih = im.height;
  if (bright && bright !== 1) im = brightOf(key, im, bright);   // 성능: 밝기 필터를 매 프레임 걸지 않고 한 번 구워 둔다 (필터가 프레임 시간의 절반을 넘게 먹었다)
  const xs = [[0, s, x, d], [s, iw - 2 * s, x + d, w - 2 * d], [iw - s, s, x + w - d, d]];
  const ys = [[0, s, y, d], [s, ih - 2 * s, y + d, h - 2 * d], [ih - s, s, y + h - d, d]];
  for (const [sx, sw, dx, dw] of xs) for (const [sy, sh, dy, dh] of ys) ctx.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh);
  return true;
}
const BRIGHT = {};
function brightOf(key, im, b) {   // 같은 모양: 필터가 있으면 필터로 굽고, 없으면(아이폰) 곱하기·더하기로 같은 밝기를 낸다
  b = Math.round(b * 20) / 20; if (b === 1 || typeof document === 'undefined') return im; const k = key + '|' + b; if (BRIGHT[k]) return BRIGHT[k];
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d');
  if ('filter' in x) { x.filter = 'brightness(' + b + ')'; x.drawImage(im, 0, 0); x.filter = 'none'; }
  else { x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-atop'; if (b < 1) { x.fillStyle = 'rgba(0,0,0,' + (1 - b) + ')'; x.fillRect(0, 0, c.width, c.height); } else { x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.min(1, b - 1); x.drawImage(im, 0, 0); } }
  return BRIGHT[k] = c;
}
function drawWorldFront() {
  for (let f = 0; f < 3; f++) {
    const y = FLOOR_Y[f], g = ctx.createLinearGradient(0, y - 28, 0, y);
    g.addColorStop(0, 'rgba(190,195,215,0)'); g.addColorStop(1, 'rgba(190,195,215,' + (0.12 + 0.03 * Math.sin(AMB() * 0.7 + f)) + ')');
    ctx.fillStyle = g; ctx.fillRect(40, y - 28, 1200, 28);
  }
  if (ok('frame')) ctx.drawImage(IMG.frame, 0, 0, W, H);
  const v = ctx.createRadialGradient(640, 380, 380, 640, 380, 820); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, 618);
}
function render() { try { if (G.screen === 'play' && G.phase === 'day' && matchMedia('(orientation: portrait) and (pointer: coarse)').matches) G.paused = true; } catch (e) {} renderMain(); drawTransOverlay(); }   // FABLE r2: 폰을 세로로 들면 낮을 멈춘다
function drawTransOverlay() {   // TRANS: 타이틀 검정 열림 + 첫 밤은 왕좌에서 둥글게 열린다 (처음 0.3초는 마왕 눈만)
  if (G.screen === 'title' && (G.titleT || 0) < 1.6) { ctx.setTransform(RES, 0, 0, RES, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(0,0,0,' + (1 - G.titleT / 1.6) + ')'; ctx.fillRect(0, 0, W, H); }
  if (G.irisT == null) return; G.irisT += G.realDt || 1 / 60; const t = G.irisT; if (t > 1.5) { G.irisT = null; return; }
  ctx.setTransform(RES, 0, 0, RES, 0, 0); ctx.globalAlpha = 1; const cx = 1180, cy = 500, u = Math.max(0, (t - 0.3) / 1.1), r = t < 0.3 ? 0 : 40 + 1500 * u * u * (3 - 2 * u);
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.rect(0, 0, W, H); if (r > 0) ctx.arc(cx, cy, r, 0, Math.PI * 2, true); ctx.fill('evenodd');
  if (t < 0.7) { const ea = 0.9 * Math.min(1, t / 0.12) * (t < 0.45 ? 1 : 1 - (t - 0.45) / 0.25); ctx.fillStyle = 'rgba(255,90,58,' + ea + ')'; ctx.shadowColor = '#ff3020'; ctx.shadowBlur = 12; for (const dx of [-7, 7]) { ctx.beginPath(); ctx.ellipse(1203 + dx, 489, 3.2, 1.6, 0, 0, 7); ctx.fill(); } ctx.shadowBlur = 0; }
}
function renderMain() {
  SPEECH = [];
  ctx.setTransform(RES, 0, 0, RES, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';   // QA: 앞 프레임이 중간에 멈춰도 확대가 굳지 않게
  if (G.zoomFx && !(isFinite(G.zoomFx.x) && isFinite(G.zoomFx.y) && isFinite(G.zoomFx.k))) G.zoomFx = null;
  ctx.save();
  { const k = camK(); if (k !== 1) { ctx.translate(640, 0); ctx.scale(k, k); ctx.translate(-640, 0); } }
  if (G.zoomFx) { const z = G.zoomFx, u = z.t / z.dur, k = 1 + (z.k - 1) * (u < 0.12 ? u / 0.12 : (1 - (u - 0.12) / 0.88) ** 2); ctx.translate(z.x, z.y); ctx.scale(k, k); ctx.translate(-z.x, -z.y); }
  const tr = Math.pow(G.trauma || 0, 1.5); if (tr > 0) ctx.translate((Math.random() * 2 - 1) * 20 * tr, (Math.random() * 2 - 1) * 20 * tr);   // FABLE r3 손맛: 처치 흔들림이 2px 아래로 안 보이던 것 (14·tr² → 20·tr^1.5)
  if (G.screen === 'title') { drawTitle(); ctx.restore(); if (typeof drawLangBtn === 'function') drawLangBtn(); drawRecBtn(); if (!G.recOpen) drawLiteBtn(LITE_BTN); if (G.recOpen) drawRecords(); if (typeof drawTouchOverlay === 'function') drawTouchOverlay(); return; }
  drawWorldL(); fitPrewarm(); if (typeof rigPrewarm === 'function') rigPrewarm(); drawGoreBack(); drawMeltPools(); drawEyes(); drawSlots(); drawCage(); drawLord(); drawFeed(); drawCaptures(); drawBossIntro(); drawHeroes(); drawHeroFx(); drawPossessFx(); drawKillMarks(); drawCoachWorld(); drawLordBubble(); drawCameos(); drawGoreFront(); drawGlimpse(); drawShots(); drawWorldFrontL();
  ctx.restore();
  if (VIEW.fill) {   // 레이아웃: 위 묶음(y<300)과 아래 독(y≥560)을 따로 안전 영역에 그린다
    ctx.save(); hudTop(); ctx.beginPath(); ctx.rect(-80, 0, W + 160, 300); ctx.clip(); HUD_PASS = 0; drawHud(); if (G.screen !== 'boon') drawCard(); ctx.restore();
    ctx.save(); hudBot(); ctx.beginPath(); ctx.rect(-80, 560, W + 160, 200); ctx.clip(); HUD_PASS = 1; drawHud(); ctx.restore(); HUD_PASS = 0;
    if (G.screen !== 'boon') drawSubtitle();
  } else { drawHud();
  if (G.screen !== 'boon') { drawCard(); drawSubtitle(); } }   // V2R2: 카드 화면 위로 자막이 겹치지 않게
  if (G.paused && G.phase === 'day') { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, 40, W, 578); ctx.fillStyle = '#fff'; ctx.font = 'bold 40px ' + FONT; ctx.textAlign = 'center'; ctx.fillText(G.touch ? '⏸ 일시정지' : '⏸ 일시정지 (P / Space)', 640, VIEW.fill ? (VIEW.T + H - VIEW.B) / 2 : 340); drawLiteBtn(litePauseRect()); }
  drawFilm();
  if (G.whiteF > 0) { const k = Math.min(1, G.whiteF / 6); const fx = G.bossKillAt ? G.bossKillAt.x : 640, fy2 = G.bossKillAt ? G.bossKillAt.y : 360; const g = ctx.createRadialGradient(fx, fy2, 40, fx, fy2, 760); g.addColorStop(0, 'rgba(255,248,225,' + 0.55 * k + ')'); g.addColorStop(1, 'rgba(255,230,190,' + 0.12 * k + ')'); ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(0, SKY_H, W, 618 - SKY_H); ctx.restore(); }   // QA: HUD까지 덮는 70% 흰 판 대신 세상에만 퍼지는 빛
  if (G.screen === 'victory' || G.screen === 'defeat') drawEnd();
  if (G.screen === 'boon') drawBoon();
  if (typeof drawTouchOverlay === 'function') drawTouchOverlay();
}


// QA: 정보 패널 글이 칸을 넘지 않게 두 줄로
function fillWrap(t, x, y, w, lh, maxLines) {   // D-54: 번역 먼저, 일본어·중국어는 글자 단위 + 금칙(숫자 덩어리, 닫는 부호는 앞줄)
  t = typeof tr === 'function' ? tr(String(t)) : String(t); const ML = maxLines || 3;
  if (typeof TOUCH !== 'undefined' && TOUCH.on) lh = Math.round(lh * 1.4);   // i18n-c1 #7: 큰 글씨에서 줄이 겹치던 것
  const cjk = /[\u3040-\u30ff\u4e00-\u9fff]/.test(t) || !/ /.test(t);
  const parts = cjk ? (t.match(/[+\-−]?[0-9][0-9.,%×/]*|[A-Za-z]+|./gu) || []) : t.split(' '), sep = cjk ? '' : ' ';
  const closeP = /^[。、，．,.!?！？）」』%]/;
  let line = '', n = 0;
  for (let i = 0; i < parts.length; i++) { const tryL = line ? line + sep + parts[i] : parts[i];
    if (ctx.measureText(tryL).width > w && line && !(cjk && closeP.test(parts[i]))) { if (n === ML - 1) { line = line + sep + parts.slice(i).join(sep); if (ctx.measureText(line).width > w * 1.15) { const cs = Array.from(line); while (cs.length > 1 && ctx.measureText(cs.join('') + '…').width > w) cs.pop(); line = cs.join('').replace(/\s+$/, '') + '…'; } break; }   /* FABLE r5 감독: 마지막 줄을 2배로 눌러 넣지 않고 「…」로 자른다 */ ctx.fillText(line, x, y + lh * n++, w); line = parts[i]; } else line = tryL; }
  ctx.fillText(line, x, y + lh * n, w); }

function headH(h, d) { return Math.min(d.boss ? 138 : 132, d.h * RIG_SCALE * (d.boss ? 1.06 : 1) * (h.vs || 1)); }   // QA: 리그 키와 같은 머리 높이

function partKind(c) {   // 색으로 알갱이 종류를 고른다
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c || ''); if (!m) return 'drop';
  let h = m[1]; if (h.length === 3) h = h.split('').map(x => x + x).join('');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16), mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (r > 150 && g < 90 && b < 90) return 'drop';             // 피
  if (mx > 200 && (r >= b || mx - mn < 40)) return 'spark';    // 흰·노랑·주황
  if (mx - mn < 50 || (r > g && g > b && mx < 170)) return 'dust';   // 회색·흙
  return 'spark';
}

// QA(공포): 보스가 25명 줄에 묻히지 않게 — 2.2초 동안 세상이 어두워지고 보스 자리에만 빛
function drawBossIntro() {
  const B = G.bossIntro; if (!B) return; if (B.wait) { if (B.h.floor == null || B.h.floor < 0) return; B.wait = false; fxZoom(1.18, B.h.x, B.h.y - 60, 1.2); fxTrauma(0.6, true); fxGlobal(6); sfx('boss_enter'); playVoice('nar_bossarrive', { force: true }); }   // 1층에 들어설 때 시작
  B.t -= G.paused ? 0 : (G.realDt || 1 / 60); if (B.t <= 0 || B.h.dead) { G.bossIntro = null; return; }
  const k = Math.min(1, (2.2 - B.t) / 0.25, B.t / 0.6), x = B.h.x, y = B.h.y - 60;
  const g = ctx.createRadialGradient(x, y, 50, x, y, 260); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,2,10,' + 0.62 * k + ')');
  ctx.fillStyle = g; ctx.fillRect(0, SKY_H, W, 618 - SKY_H);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g2 = ctx.createRadialGradient(x, y - 40, 4, x, y - 40, 120); g2.addColorStop(0, 'rgba(255,215,140,' + 0.35 * k + ')'); g2.addColorStop(1, 'rgba(255,215,140,0)'); ctx.fillStyle = g2; ctx.fillRect(x - 130, y - 170, 260, 260); ctx.restore();
}
