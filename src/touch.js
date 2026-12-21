// ── 모바일 터치 (D-44·D-46): 가상 조이패드 없이, 화면을 직접 만지는 조작 ──
// 탭 = 고르기 / 같은 곳 한 번 더 탭 = 확정(설치·판매·카드) / 상점 카드에서 칸으로 끌어 놓기 = 바로 설치
// 길게 누르기 = 정보 / 발구르기 버튼 → 층 탭. 마우스·키보드·패드는 그대로 둔다.
const TOUCH = { on: false, down: null, lpT: null, lastT: 0, pendSlot: -1, sellArm: -1, drag: null, pickOpts: null, fsTried: false };
function touchMode(on) {
  if (TOUCH.on === on) return; TOUCH.on = on; G.touch = on; try { touchUI(); } catch (e) {}
  document.documentElement.classList.toggle('touch', on);
}
try { if (matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches) touchMode(true); } catch (e) {}

// 캔버스 글씨: 터치 기기에선 작은 글씨를 키운다 (폰 가로 화면에서 캔버스가 약 0.46배로 줄어든다 → 12px이 5.5px)
(function () {
  const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font'); if (!d || !d.set) return;
  Object.defineProperty(ctx, 'font', {
    configurable: true, get() { return d.get.call(this); },
    set(v) {
      if (TOUCH.on && typeof v === 'string') v = v.replace(/(\d+(?:\.\d+)?)px/, (m, n) => { n = +n; return Math.round(n < 12 ? n * 1.6 : n < 16 ? n * 1.45 : n < 20 ? n * 1.25 : n) + 'px'; });
      d.set.call(this, v);
    }
  });
})();

const floorAtY = y => y < FLOOR_Y[0] + 8 ? 0 : y < FLOOR_Y[1] + 8 ? 1 : 2;
function shopIndexAt(x, y) { for (let i = 0; i < DATA.shop.length; i++) if (inRect(x, y, { x: UI.cardX(i), y: UI.shopY, w: UI.cardW, h: UI.cardH })) return i; return -1; }
function slotNear(x, y, r) {   // 손가락은 넓다: 정확히 안 맞아도 가장 가까운 칸 (벽 칸 지름 64px → 폰에선 손가락보다 작다)
  const hit = slotAt(x, y); if (hit) return hit;
  let best = null, bd = r;
  for (const s of G.slots) { const d = Math.hypot(x - s.x, y - (s.kind === 'floor' ? s.y - 35 : s.y)); if (d < bd) { bd = d; best = s; } }
  return best;
}

function firstTapExtras() {
  try { const ac = audInit(); if (ac && ac.state !== 'running') ac.resume(); } catch (e) {}
  if (TOUCH.fsTried) return; TOUCH.fsTried = true;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const el = document.documentElement;
  if (!ios && !document.fullscreenElement && el.requestFullscreen) {   // 안드로이드: 첫 탭에 전체 화면 + 가로 고정 (아이폰 사파리는 캔버스 전체 화면이 안 된다)
    el.requestFullscreen({ navigationUI: 'hide' }).then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }).catch(() => {});
  }
}

function touchInfo(x, y) {   // 길게 누르기 = 정보
  if (G.screen !== 'play') return;
  const si = (() => { const U = uiXY(x, y); return shopIndexAt(U.x, U.y); })(); if (si >= 0) { const it = DATA.shop[si]; toast(it.name + ' · ' + it.cost + 'G — ' + (it.desc || ''), 3); return; }
  const WP = camXY(x, y), h = G.heroes.find(o => !o.dead && Math.abs(o.x - WP.x) < 34 && WP.y < o.y + 10 && WP.y > o.y - 120);
  if (h) { const d = DATA.heroes[h.type]; toast((h.elite ? '정예 「' + h.elite.name + '」 ' : '') + d.name + ' — ' + (d.trait || '') + '  HP ' + Math.ceil(h.hp) + '/' + Math.ceil(h.maxHp), 3); return; }
  const s = slotNear(x, y, 70);
  if (s) { G.cursor = s.id; G.cardFocus = -1; if (s.unit) { const it = shopItem(s.unit.type); toast(it.name + ' Lv ' + s.unit.lv + ' — ' + (it.desc || ''), 3); } }
  if (navigator.vibrate) navigator.vibrate(12);
}

function touchTap(x, y) {
  firstTapExtras();
  if (G.screen === 'boon') {   // 카드: 탭 = 크게 보기, 같은 카드 한 번 더 = 고르기 (손가락 실수 방지)
    if (TOUCH.pickOpts !== G.boonOpts) { TOUCH.pickOpts = G.boonOpts; G.touchPick = -1; }
    boonRects().forEach((r, i) => { if (!inRect(x, y, r)) return;
      if (G.touchPick === i) { pickBoon(i); G.touchPick = -1; }
      else { G.boonSel = i; G.touchPick = i; sfx('click'); toast('한 번 더 누르면 이 카드를 골라요', 1.4); } });
    return;
  }
  if (liteClick(x, y)) return;
  if (G.screen === 'title' && G.recOpen) { recClick(x, y); return; }
  if (G.screen === 'title' && inRect(x, y, REC_BTN)) { toggleRecords(true); return; }
  if (G.screen === 'title' && (G.titleT || 0) >= 3 && ckptGet() && inRect(x, y, CONT_BTN)) { ckptLoad(); return; }
  if (G.screen === 'title' && typeof LANG_BTN !== 'undefined' && inRect(x, y, LANG_BTN)) { cycleLang(1); return; }
  if (G.screen !== 'play') { confirmAction(); return; }
  const U = uiXY(x, y);   // 레이아웃: HUD 좌표로
  if (inRect(U.x, U.y, UI.goreBtn)) { toggleGore(); return; }
  const si = shopIndexAt(U.x, U.y);
  if (si >= 0) { G.shopSel = si; G.cardFocus = G.cursor; TOUCH.pendSlot = -1; sfx('click'); return; }
  if (G.phase === 'night' && inRect(U.x, U.y, UI.btn)) { if (!(G.startLock > 0)) startDay(); return; }
  if (typeof prisonerClick === 'function' && prisonerClick(x, y)) return;
  if (typeof canHurry === 'function' && canHurry() && inRect(U.x, U.y, HURRY_BTN)) { hurryWave(); return; }
  if (G.phase === 'day' && G.time - (G.dayStartT || 0) < 0.5 && inRect(U.x, U.y, UI.stompBtn)) return;   /* FUN-c1 버그 a */
  if (G.phase === 'day' && inRect(U.x, U.y, UI.stompBtn)) { if (G.stompReady) { G.stompArmed = !G.stompArmed; G.stompFloor = G.slots[G.cursor].floor; if (G.stompArmed) toast('발구를 층을 누르세요'); } else toast('발구르기는 하루에 한 번!'); return; }
  if (G.phase === 'day' && inRect(U.x, U.y, UI.speedBtn)) { toggleSpeed(); return; }
  for (const b of infoBtns) if (inRect(U.x, U.y, b)) {
    if (b.sell) { if (TOUCH.sellArm === G.cursor) { TOUCH.sellArm = -1; b.fn(); } else { TOUCH.sellArm = G.cursor; sfx('click'); toast('판매하려면 한 번 더 누르세요', 1.4); } return; }
    b.fn(); return;
  }
  { const wy = camXY(x, y).y; if (G.stompArmed && wy > SKY_H && wy < 610) { stomp(floorAtY(wy)); return; } }
  if (G.phase === 'day' && U.y < 44) { G.paused = !G.paused; toast(G.paused ? '⏸ 멈춤 — 위쪽을 다시 누르면 계속' : '▶ 계속', 1.2); return; }
  const s = slotNear(x, y, 70);
  TOUCH.sellArm = -1;
  if (!s) { TOUCH.pendSlot = -1; return; }
  G.cursor = s.id; G.cardFocus = -1;
  if (s.unit || G.phase !== 'night') { TOUCH.pendSlot = -1; return; }
  const it = DATA.shop[G.shopSel];
  if (it.slot !== s.kind) { TOUCH.pendSlot = -1; toast(s.kind === 'wall' ? '벽 칸엔 함정·터렛(벽용)만 놓을 수 있어요' : '바닥 칸엔 바닥 함정·몬스터만 놓을 수 있어요', 1.6); return; }
  if (TOUCH.pendSlot === s.id) { TOUCH.pendSlot = -1; place(s, it); }   // 같은 칸 두 번째 탭 = 설치
  else { TOUCH.pendSlot = s.id; sfx('click'); }
}

cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') return;
  touchMode(true); e.preventDefault(); TOUCH.lastT = performance.now();
  const p = toCanvas(e);
  TOUCH.down = { x: p.x, y: p.y, moved: false, long: false, shop: G.screen === 'play' && G.phase === 'night' ? (() => { const U = uiXY(p.x, p.y); return shopIndexAt(U.x, U.y); })() : -1 };   // FABLE r1 게임감독: 폰 채우기 모드에선 HUD 좌표로 바꿔서 판정 (1번을 누르면 2번이 잡히던 문제)
  clearTimeout(TOUCH.lpT);
  TOUCH.lpT = setTimeout(() => { const d = TOUCH.down; if (d && !d.moved) { d.long = true; touchInfo(d.x, d.y); } }, 450);
  try { cv.setPointerCapture(e.pointerId); } catch (_) {}
}, { passive: false });
cv.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' || !TOUCH.down) return;
  const p = toCanvas(e), d = TOUCH.down;
  if (Math.hypot(p.x - d.x, p.y - d.y) > 24) d.moved = true;
  if (d.shop >= 0 && d.moved) {   // 상점 카드를 끌고 있다
    G.shopSel = d.shop; TOUCH.drag = { i: d.shop, x: p.x, y: p.y };
    const s = slotNear(p.x, p.y, 80); G.hover = s && !s.unit && s.kind === DATA.shop[d.shop].slot ? s.id : -1;
  }
  { const wy = camXY(p.x, p.y).y; if (G.stompArmed && wy > SKY_H && wy < 610) G.stompFloor = floorAtY(wy); }
}, { passive: false });
cv.addEventListener('pointerup', e => {
  if (e.pointerType === 'mouse' || !TOUCH.down) return;
  e.preventDefault(); clearTimeout(TOUCH.lpT); TOUCH.lastT = performance.now();
  const d = TOUCH.down; TOUCH.down = null; const p = toCanvas(e);
  if (TOUCH.drag) {   // 끌어 놓기: 맞는 빈 칸이면 바로 설치, 상점 띠로 돌아가면 취소
    const it = DATA.shop[TOUCH.drag.i]; TOUCH.drag = null; G.hover = -1; TOUCH.pendSlot = -1;
    const s = slotNear(p.x, p.y, 80);
    if (p.y < UI.shopY - 6 && s && !s.unit && s.kind === it.slot && G.phase === 'night') { G.cursor = s.id; place(s, it); }
    return;
  }
  if (d.long || d.moved) return;
  touchTap(p.x, p.y);
}, { passive: false });
cv.addEventListener('pointercancel', () => { clearTimeout(TOUCH.lpT); TOUCH.down = null; TOUCH.drag = null; G.hover = -1; });
['touchstart', 'touchmove'].forEach(n => cv.addEventListener(n, e => e.preventDefault(), { passive: false }));   // 확대·당겨서 새로 고침·스크롤 막기

// 앱을 내리면 멈춤 + 소리 쉼
document.addEventListener('visibilitychange', () => {
  try { const ac = AUD.ac; if (ac) { if (document.hidden) ac.suspend(); else { try { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} audWake(false); } } } catch (e) {}   // 음악도 같은 엔진이라 함께 쉬고 함께 깨어난다
  if (document.hidden && G.screen === 'play' && G.phase === 'day') G.paused = true;
});

// 화면 위 그리기: 설치 미리보기, 끄는 카드, 세로 화면 안내
function drawTouchOverlay() {
  if (!TOUCH.on) return;
  if (G.screen === 'play' && G.phase === 'night') {
    const ps = TOUCH.pendSlot >= 0 ? G.slots[TOUCH.pendSlot] : null;
    if (ps && !ps.unit) {
      const it = DATA.shop[G.shopSel], gy = ps.kind === 'floor' ? ps.y - 40 : ps.y;
      ctx.save(); ctx.globalAlpha = 0.5 + 0.15 * Math.sin(G.time * 6);
      drawSprite(it.id, ps.x, ps.kind === 'floor' ? ps.y : ps.y + 30, ps.kind === 'floor' ? 70 : 60, false, { maxW: 90 });
      ctx.restore();
      const ok = G.gold >= it.cost, msg = ok ? '✓ 한 번 더 눌러 설치 · ' + it.cost + 'G' : '골드 부족 (' + it.cost + 'G)';
      ctx.save(); ctx.font = 'bold 16px ' + FONT; const w = ctx.measureText(msg).width + 24, bx = Math.max(8, Math.min(W - w - 8, ps.x - w / 2)), by = gy - 96;
      ctx.fillStyle = ok ? 'rgba(20,40,16,0.9)' : 'rgba(50,12,12,0.9)'; roundRect(bx, by, w, 36, 10); ctx.fill();
      ctx.strokeStyle = ok ? '#9fe08a' : '#ff7a6a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(msg, bx + w / 2, by + 18); ctx.restore();
    }
    if (TOUCH.drag) {
      const it = DATA.shop[TOUCH.drag.i], im = IMG['ui_icon_' + it.id];
      ctx.save(); ctx.globalAlpha = 0.85;
      if (im && im.ok) ctx.drawImage(im, TOUCH.drag.x - 44, TOUCH.drag.y - 110, 88, 88);
      ctx.restore();
    }
  }
  if (innerHeight > innerWidth) {   // 세로: 가로로 돌려 달라고
    ctx.save(); ctx.setTransform(RES, 0, 0, RES, 0, 0); ctx.fillStyle = 'rgba(4,2,10,0.92)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffe2a0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 44px ' + FONT;
    ctx.fillText('📱 ↻  가로로 돌려 주세요', W / 2, H / 2 - 20);
    ctx.font = '26px ' + FONT; ctx.fillStyle = '#d8cfe8'; ctx.fillText('던전은 옆으로 넓어요 · Rotate to landscape', W / 2, H / 2 + 40); ctx.restore();
    if (G.screen === 'play' && G.phase === 'day') G.paused = true;
  }
}
