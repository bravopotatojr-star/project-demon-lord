// input: 키보드·마우스·게임패드
'use strict';
// ---------- 입력 ----------
const keys = {};
// 줄 순서(위→아래): 0층 벽, 0층 바닥, 1층 벽, 1층 바닥, 2층 벽, 2층 바닥. 좌우는 같은 줄 안에서만.
const rowOf = s => s.floor * 2 + (s.kind === 'floor' ? 1 : 0);
function rowSlots(r) { return G.slots.filter(s => rowOf(s) === r).sort((a, b) => a.x - b.x); }
function moveCursor(dx, dy) {
  if (G.screen === 'boon') { if (dx) { G.boonSel = (G.boonSel + dx + G.boonOpts.length) % G.boonOpts.length; sfx('click'); } return; }
  const cur = G.slots[G.cursor];
  if (dx) {
    const row = rowSlots(rowOf(cur)); const i = row.indexOf(cur);
    G.cardFocus = -1; G.cursor = row[Math.max(0, Math.min(row.length - 1, i + dx))].id;
  }
  if (dy) {
    const r = Math.max(0, Math.min(5, rowOf(cur) + dy)); if (r === rowOf(cur)) return;
    let best = null; for (const s of rowSlots(r)) if (!best || Math.abs(s.x - cur.x) < Math.abs(best.x - cur.x)) best = s;
    G.cardFocus = -1; G.cursor = best.id;
  }
  sfx('click');
}
function confirmAction() {
  if (G.screen === 'boon') { pickBoon(G.boonSel); return; }
  if (G.screen === 'title' && G.recOpen) { toggleRecords(false); return; }
  if (G.screen === 'title') { if ((G.titleT || 0) < 3.0) { G.titleT = 3.0; return; }   // TRANS: 연출 중 누르면 건너뛰기
    if (typeof ckptGet === 'function' && ckptGet() && !(G.newArm && performance.now() - G.newArm < 2500)) { G.newArm = performance.now(); sfx('click'); return; }   // FABLE r3 감독: 이어하기 옆 오탭으로 새 판이 시작되던 것
    G.screen = 'play'; G.irisT = 0; G.nightT = 0; sfx('night_start'); return; }
  if (G.screen !== 'play') { if (G.endLock > 0) return; newGame(); G.screen = 'play'; return; }
  const s = G.slots[G.cursor];
  if (s.unit) { upgrade(s); return; }
  place(s, DATA.shop[G.shopSel]);
}
// 규칙 비틀기: 마왕 발구르기 — 낮에 한 번, 한 층의 용사 모두 기절 + 피해, 대신 마왕 HP -1
function stomp(floor) {
  if (G.screen !== 'play' || G.phase !== 'day') return;
  if (!G.stompReady) { toast('발구르기 충전 중 — 용사 ' + (12 - (G.stompK || 0)) + '명 더'); return; }
  G.stompCh = Math.max(0, (G.stompCh || 0) - 1); G.stompReady = G.stompCh > 0; G.stompArmed = false; G.toast = null;   /* FUN-c1 #4: 충전식, HP 비용 없음 */
  G.stompWind = { floor, t: 0.2 }; G.lordStomp = 0.45;   // 12프레임 예비동작(마왕이 발을 든다) → 쾅
}
function stompImpact(floor) {
  /* FUN-c1 #4: HP 비용 없앰 */
  for (const h of G.heroes) if (!h.dead && h.floor === floor) { h.stunT = 3.0; damageHero(h, Math.min(h.maxHp * 0.3, 150)); fxHit(h, 6, 0, -10, 10); }
  fxGlobal(6); fxTrauma(0.6, true); sfx('stomp_boom'); sfx('hit_heavy'); if (!G.stompSaid) { G.stompSaid = true; setTimeout(() => playVoice('nar_stomp'), 600); } fxZoom(1.06, 640, FLOOR_Y[floor] - 60, 0.5);
  for (let x = 80; x < 1220; x += 40) G.parts.push({ x, y: FLOOR_Y[floor] - 135, vx: (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 120, t: 0.9, color: '#6a5a50', r: 3 + Math.random() * 4 });
  G.stompFx = { floor, t: 0.5 };
  setTimeout(() => { G.lordBubble = { text: '…쿵. 계획대로다.', t: 2.5 }; playVoice('lord_stomp', { force: true }); }, 500);
}
function armOrStomp() {
  if (G.phase !== 'day') return;
  if (!G.stompReady) { toast('발구르기 충전 중 — 용사 ' + (12 - (G.stompK || 0)) + '명 더'); return; }
  if (!G.stompArmed) { G.stompArmed = true; G.stompFloor = G.slots[G.cursor].floor; toast('↑↓로 층 고르고 다시 T / B로 쾅!'); return; }
  stomp(G.stompFloor);
}
function cycleShop(d) { G.shopSel = (G.shopSel + d + DATA.shop.length) % DATA.shop.length; sfx('click'); autoCursorForItem(); }
function autoCursorForItem() {
  // 고른 아이템이 들어갈 수 없는 칸에 커서가 있으면 가까운 맞는 칸으로
  const it = DATA.shop[G.shopSel]; const cur = G.slots[G.cursor]; G.cardFocus = G.cursor;
  if (cur.kind === it.slot) return;
  let best = null; for (const s of G.slots) if (s.floor === cur.floor && s.kind === it.slot && (!best || Math.abs(s.x - cur.x) < Math.abs(best.x - cur.x))) best = s;
  if (best) G.cursor = best.id;
}
function toggleSpeed() { G.crisisBack = null; G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 4 : 1; toast('배속 ×' + G.speed, 1); }

addEventListener('keydown', e => {
  if (keys[e.code]) return; keys[e.code] = true;
  const k = e.code;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(k)) e.preventDefault();
  if (G.screen === 'title' && (G.recOpen || k === 'KeyR')) {   // 사용자: 기록 보기
    if (k === 'KeyR' || k === 'Escape' || k === 'Backspace' || k === 'Enter' || k === 'Space') toggleRecords(k === 'KeyR' ? undefined : false);
    else if (k === 'ArrowUp' || k === 'KeyW') recMove(-1); else if (k === 'ArrowDown' || k === 'KeyS') recMove(1); return; }
  if (G.screen === 'title' && k === 'KeyC' && (G.titleT || 0) >= 3 && ckptGet()) { ckptLoad(); return; }   // 이어하기 [C]
  if (G.screen === 'title' && k === 'KeyV' && !G.recOpen) { setLite(!LITE, true); sfx('click'); return; }   /* FABLE r8 감독: 타이틀의 V 키가 아래 가지에 못 닿던 것 */
  if (G.screen === 'title' && k === 'KeyL' && typeof cycleLang === 'function') { cycleLang(e.shiftKey ? -1 : 1); return; }   // D-54: 타이틀에서 L = 언어
  if (G.screen === 'boon') {
    if (k === 'ArrowLeft' || k === 'KeyA') moveCursor(-1, 0); else if (k === 'ArrowRight' || k === 'KeyD') moveCursor(1, 0);
    else if (/^Digit[1-4]$/.test(k) && +k.slice(5) <= G.boonOpts.length) { G.boonSel = +k.slice(5) - 1; pickBoon(G.boonSel); }
    else if (k === 'Enter' || (k === 'Space' && G.choiceKind !== 'cross')) confirmAction(); return; }   /* fun-c1v: 갈림길이 열린 직후의 Space가 1번 카드를 집던 것 */
  if (G.screen !== 'play') { if (k === 'Enter' || k === 'Space') confirmAction(); return; }
  if (G.stompArmed && (k === 'ArrowUp' || k === 'KeyW' || k === 'ArrowDown' || k === 'KeyS')) { G.stompFloor = Math.max(0, Math.min(2, (G.stompFloor ?? 0) + (k === 'ArrowUp' || k === 'KeyW' ? -1 : 1))); G.kbStomp = true; return; }
  if (G.stompArmed && k === 'Enter') { stomp(G.stompFloor); return; }
  if (k === 'Escape') { G.stompArmed = false; return; }
  if (k === 'ArrowLeft' || k === 'KeyA') moveCursor(-1, 0);
  else if (k === 'ArrowRight' || k === 'KeyD') moveCursor(1, 0);
  else if (k === 'ArrowUp' || k === 'KeyW') moveCursor(0, -1);
  else if (k === 'ArrowDown' || k === 'KeyS') moveCursor(0, 1);
  else if (k === 'Enter') confirmAction();
  else if (k === 'KeyH' && typeof hurryWave === 'function') hurryWave();
  else if (k === 'Space') { if (G.phase === 'night') { if (!(G.startLock > 0)) startDay(); } else G.paused = !G.paused; }
  else if (G.screen === 'boon' && /^Digit[1-4]$/.test(k) && +k.slice(5) <= G.boonOpts.length) { G.boonSel = +k.slice(5) - 1; pickBoon(G.boonSel); }
  else if (/^Digit[1-7]$/.test(k)) { G.shopSel = +k.slice(5) - 1; sfx('click'); autoCursorForItem(); }
  else if (k === 'KeyQ') cycleShop(-1);
  else if (k === 'KeyE') cycleShop(1);
  else if (k === 'KeyU') upgrade(G.slots[G.cursor]);
  else if (k === 'KeyX' || k === 'Delete' || k === 'Backspace') sell(G.slots[G.cursor]);
  else if (k === 'KeyF') toggleSpeed();
  else if (k === 'KeyV' && (G.screen === 'title' || (G.paused && G.phase === 'day'))) { setLite(!LITE, true); sfx('click'); }   /* 가벼운 모드 켬/끔 */
  else if (k === 'KeyP') { if (G.phase === 'day') G.paused = !G.paused; }
  else if (k === 'KeyT' || k === 'KeyB') armOrStomp();
  else if (k === 'KeyG') toggleGore();
  else if (k === 'KeyM') { muted = !muted; toast(muted ? '소리 끔' : '소리 켬', 1); }
});
addEventListener('keyup', e => { keys[e.code] = false; });

// 마우스
let mouse = { x: -1, y: -1 };
function toCanvas(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
function slotAt(x, y) {
  for (const s of G.slots) if (s.kind === 'wall' && Math.hypot(x - s.x, y - s.y) < (G.touch ? 40 : 30)) return s;   // FABLE r2: 폰에선 벽 칸 누르는 판을 넓게
  for (const s of G.slots) if (s.kind === 'floor' && Math.abs(x - s.x) < 50 && y > s.y - 75 && y < s.y + 6) return s;
  return null;
}
const UI = { shopY: 628, cardW: 114, cardH: 84, cardX: i => 16 + i * 120,
  info: { x: 866, y: 628, w: 236, h: 84 }, btn: { x: 1112, y: 628, w: 156, h: 84 },
  stompBtn: { x: 1108, y: 628, w: 84, h: 84 }, speedBtn: { x: 1206, y: 628, w: 62, h: 84 }, goreBtn: { x: 878, y: 8, w: 104, h: 26 } };
if (typeof touchUI === 'function') touchUI();   // final2 #4: 처음 맞춘 화면 크기에 맞게
// 고어 켜기/끄기 (D-33). 브라우저에 기억해 둔다
try { const v = localStorage.getItem('pdl_gore2'); if (v != null) DATA.gore.on = v === '1'; } catch (e) {}   /* 사용자: 고어는 켜는 게 기본 — 예전 키(pdl_gore)에 남은 「끔」은 무시 */
function toggleGore() {
  DATA.gore.on = !DATA.gore.on;
  try { localStorage.setItem('pdl_gore2', DATA.gore.on ? '1' : '0'); } catch (e) {}
  if (!DATA.gore.on && typeof clearGore === 'function') clearGore();
  sfx('click'); toast(DATA.gore.on ? '🩸 고어 켬' : '고어 끔 (피·절단 연출 없음)', 1.4);
}
const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
let infoBtns = [];
cv.addEventListener('mousemove', e => { mouse = toCanvas(e); { const wy = camXY(mouse.x, mouse.y).y; if (G.stompArmed && wy > SKY_H && wy < 610) G.stompFloor = wy < FLOOR_Y[0] + 8 ? 0 : wy < FLOOR_Y[1] + 8 ? 1 : 2; } const s = slotAt(mouse.x, mouse.y); G.hover = s ? s.id : -1; });
cv.addEventListener('mousedown', e => {
  if (typeof TOUCH !== 'undefined' && performance.now() - TOUCH.lastT < 900) return;   // 터치 뒤에 따라오는 가짜 마우스 클릭은 무시
  const { x, y } = toCanvas(e);
  if (G.screen === 'boon') { boonRects().forEach((r, i) => { if (inRect(x, y, r)) { G.boonSel = i; pickBoon(i); } }); return; }
  if (liteClick(x, y)) return;
  if (G.screen === 'title' && G.recOpen) { recClick(x, y); return; }
  if (G.screen === 'title' && inRect(x, y, REC_BTN)) { toggleRecords(true); return; }
  if (G.screen === 'title' && (G.titleT || 0) >= 3 && ckptGet() && inRect(x, y, CONT_BTN)) { ckptLoad(); return; }
  if (G.screen === 'title' && typeof LANG_BTN !== 'undefined' && inRect(x, y, LANG_BTN)) { cycleLang(x < LANG_BTN.x + LANG_BTN.w * 0.75 ? 1 : 1); return; }
  if (G.screen !== 'play') { confirmAction(); return; }
  const U = uiXY(x, y);   // 레이아웃: HUD는 안전 영역으로 옮겨 그리므로 누르기도 같은 좌표로
  if (inRect(U.x, U.y, UI.goreBtn)) { toggleGore(); return; }
  for (let i = 0; i < DATA.shop.length; i++) if (inRect(U.x, U.y, { x: UI.cardX(i), y: UI.shopY, w: UI.cardW, h: UI.cardH })) { G.shopSel = i; sfx('click'); return; }
  if (G.phase === 'night' && inRect(U.x, U.y, UI.btn)) { if (!(G.startLock > 0)) startDay(); return; }
  if (typeof prisonerClick === 'function' && prisonerClick(x, y)) return;
  if (typeof canHurry === 'function' && canHurry() && inRect(U.x, U.y, HURRY_BTN)) { hurryWave(); return; }
  if (G.phase === 'day' && G.time - (G.dayStartT || 0) < 0.5 && inRect(U.x, U.y, UI.stompBtn)) return;   /* FUN-c1 버그 a: 「해 뜨게 하기」 두 번 탭이 발구르기를 장전 */
  if (G.phase === 'day' && inRect(U.x, U.y, UI.stompBtn)) { if (G.stompReady) { G.stompArmed = !G.stompArmed; G.stompFloor = G.slots[G.cursor].floor; if (G.stompArmed) toast('발구를 층을 클릭하세요'); } else toast('발구르기는 하루에 한 번!'); return; }
  if (G.phase === 'day' && inRect(U.x, U.y, UI.speedBtn)) { toggleSpeed(); return; }
  for (const b of infoBtns) if (inRect(U.x, U.y, b)) { b.fn(); return; }
  { const wy = camXY(x, y).y; if (G.stompArmed && wy > SKY_H && wy < 610) { const f = wy < FLOOR_Y[0] + 8 ? 0 : wy < FLOOR_Y[1] + 8 ? 1 : 2; stomp(f); return; } }
  const s = slotAt(x, y);
  if (s) { G.cursor = s.id; G.cardFocus = -1;   /* 카드를 고른 뒤 그때 커서가 있던 칸을 누르면 강화 버튼이 안 뜨던 것 */ if (!s.unit && G.phase === 'night') place(s, DATA.shop[G.shopSel]); }
});
cv.addEventListener('contextmenu', e => e.preventDefault());

// 게임패드
let padPrev = {}; let padRepeat = 0;
function pollPad(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const p = [...pads].find(x => x); if (!p) return;
  const b = i => !!(p.buttons[i] && p.buttons[i].pressed);
  const now = {}; for (let i = 0; i < 17; i++) now[i] = b(i);
  const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
  now.L = ax < -0.5; now.R = ax > 0.5; now.U = ay < -0.5; now.D = ay > 0.5;
  const pressed = i => now[i] && !padPrev[i];
  if (G.stompArmed && G.screen === 'play') { if (pressed(12)) G.stompFloor = Math.max(0, (G.stompFloor ?? 0) - 1); if (pressed(13)) G.stompFloor = Math.min(2, (G.stompFloor ?? 0) + 1); }   // QA: 장전 중 십자키 위아래 = 발구를 층
  if (G.screen === 'boon') { if (pressed(14) || (now.L && !padPrev.L)) moveCursor(-1, 0); if (pressed(15) || (now.R && !padPrev.R)) moveCursor(1, 0); }   // 레벨업 카드: 패드 좌우
  if (G.screen === 'title' && (G.recOpen || pressed(3))) { if (pressed(3) || pressed(1) || pressed(0)) toggleRecords(pressed(3) ? undefined : false); if (pressed(12)) recMove(-1); if (pressed(13)) recMove(1); padPrev = now; return; }   // 패드 Y = 기록
  if (G.screen === 'title' && pressed(2) && (G.titleT || 0) >= 3 && ckptGet()) { ckptLoad(); padPrev = now; return; }   // 이어하기 (X)
  if (G.screen !== 'play') { if (pressed(0) || pressed(9)) confirmAction(); padPrev = now; return; }
  // 방향: 처음 누를 때 + 길게 누르면 반복
  const dirs = [[14, 'L', -1, 0], [15, 'R', 1, 0], [12, 'U', 0, -1], [13, 'D', 0, 1]];
  let held = false;
  for (const [btn, ax2, dx, dy] of dirs) {
    const on = now[btn] || now[ax2]; const was = padPrev[btn] || padPrev[ax2];
    if (on) { held = true; if (!was) { moveCursor(dx, dy); padRepeat = 0.35; } else { padRepeat -= dt; if (padRepeat <= 0) { moveCursor(dx, dy); padRepeat = 0.12; } } }
  }
  if (pressed(0)) confirmAction();
  if (pressed(2)) upgrade(G.slots[G.cursor]);
  if (pressed(3)) sell(G.slots[G.cursor]);
  if (pressed(4)) cycleShop(-1);
  if (pressed(5)) cycleShop(1);
  if (pressed(9)) { if (G.phase === 'night') { if (!(G.startLock > 0)) startDay(); } else G.paused = !G.paused; }
  if (pressed(1)) armOrStomp();
  if (pressed(8) || pressed(7)) toggleSpeed();
  padPrev = now;
}

