// core: 화면·에셋·소리·던전 배치·상태·상점
'use strict';
// Project Demon Lord — 메인 게임
const W = 1280, H = 720;
const cv = document.getElementById('game');
/* 사용자(킨들): 설치하려는 순간 상점이 검게 되고 마왕이 사라졌다 — 그래픽 메모리가 모자라 브라우저가 구워 둔 그림(캔버스)들을 비운 경우. 캔버스가 비워진 것을 알아채면(이벤트 + 3초마다 표본 확인) 구운 그림을 모두 버리고 다시 만들며, 해상도 상한을 낮춰 기기에 기억한다 */
const CTXL = { lost: 0, seen: 0, at: 0, gen: 0, can: null, rd: null, t: 0, cap: 0 };
try { CTXL.cap = +localStorage.getItem('pdl_memcap') || 0; } catch (e) {}
(function () { try { const ce = document.createElement; document.createElement = function (t) { const el = ce.apply(document, arguments); if (typeof t === 'string' && t.toLowerCase() === 'canvas') el.addEventListener('contextlost', () => { CTXL.lost++; CTXL.at = performance.now(); }); return el; }; cv.addEventListener('contextlost', () => { CTXL.lost++; CTXL.at = performance.now(); }); cv.addEventListener('contextrestored', () => { CTXL.lost++; CTXL.at = performance.now() - 200; }); } catch (e) {} })();
function ctxWatch(now) {
  try { if (now - CTXL.t > 3000) { CTXL.t = now;   // 표본: 400px 캔버스를 한 번 칠해 두고, 그 한 점이 비었는지 본다 (이벤트를 안 주는 브라우저 대비)
      if (!CTXL.can) { const c = CTXL.can = document.createElement('canvas'); c.width = c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 400, 400); const r = CTXL.rd = document.createElement('canvas'); r.width = r.height = 1; CTXL.rx = r.getContext('2d', { willReadFrequently: true }); }
      else { CTXL.rx.clearRect(0, 0, 1, 1); CTXL.rx.drawImage(CTXL.can, 200, 200, 1, 1, 0, 0, 1, 1); if (CTXL.rx.getImageData(0, 0, 1, 1).data[3] < 200) { CTXL.lost++; CTXL.at = now - 300; } } }
    if (CTXL.lost !== CTXL.seen && now - CTXL.at > 250) { CTXL.seen = CTXL.lost; CTXL.can = null; if (typeof purgeCaches === 'function') purgeCaches();
      CTXL.cap = Math.max(0.75, Math.min(CTXL.cap || 9, RES * 0.8)); try { localStorage.setItem('pdl_memcap', CTXL.cap.toFixed(2)); } catch (e) {} if (!LITE) setLite(true, false); else fitRes();
      if (typeof toast === 'function' && G.screen === 'play') toast('그래픽 메모리가 모자라 그림을 다시 만들었어요', 3); } } catch (e) {}
}
let ctx = cv.getContext('2d');   // 가벼운 모드가 배경을 따로 구울 때 잠깐 바꿔 끼운다
const FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","Hiragino Sans","Yu Gothic","Meiryo","Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';   // D-54: 일본어·중국어 글꼴도
window.__lastError = null;
window.addEventListener('error', e => { window.__lastError = String(e.message || e); });

// ---------- 화면 맞추기 ----------
// 레이아웃(docs/wp/LAYOUT/layout.md): 폰 가로는 화면 폭을 꽉 채우고 하늘 위·독 아래만 잘라 좌우 검은 띠를 없앤다.
// 위 HUD 묶음과 아래 독 묶음은 안전 영역 안으로 따로 옮겨 그린다 (VIEW.k 배율, VIEW.T·B 잘린 만큼).
const VIEW = { fill: false, s: 1, T: 0, B: 0, k: 1 };
// 사용자: 해상도 — 보이는 크기 × 화면 밀도로 그린다 (QHD 2560 폭까지). 게임 좌표는 그대로 1280×720, 프레임 시작에 RES 배로 늘린다.
let RES = 1, RES_CAP = 2560 / 1280;   // 성능: 동적 해상도 — 기본은 최고 선명도, 실제로 끊기는 기기에서만 조금씩 낮춘다
/* 가벼운 모드 (저사양 태블릿): 그림은 그대로 두고 덧칠 횟수만 줄인다 — 거의 안 움직이는 배경과 앞 틀을 따로 구워 초당 15번만 다시 그리고, 캔버스는 화면 실제 픽셀 수까지만 */
let LITE = false, LITE_SET = false;
try { const v = localStorage.getItem('pdl_lite'); if (v != null) { LITE = v === '1'; LITE_SET = true; } else LITE = /\bSilk\b|\bKF[A-Z]{2,}\b/.test(navigator.userAgent) || localStorage.getItem('pdl_lite_auto') === '1'; } catch (e) {}
if (LITE) RES_CAP = LITE_SET ? 1.5 : 1.25;   /* 스스로 켜진 가벼운 모드(킨들)는 1.25배에서 시작 — 1080p 화면에서 구운 그림들이 그래픽 메모리를 넘기던 것 */
function setLite(on, save) {
  LITE = !!on; try { if (save) { LITE_SET = true; localStorage.setItem('pdl_lite', on ? '1' : '0'); localStorage.removeItem('pdl_lite_auto'); } else if (on) localStorage.setItem('pdl_lite_auto', '1'); } catch (e) {}
  RES_CAP = on ? (save ? 1.5 : Math.min(1.5, Math.max(1, RES))) : 2560 / 1280;   /* FABLE r7: 직접 켠 가벼운 모드는 1.5배까지 (고해상도 PC·폰에서 화면이 번지던 것). 스스로 켜진 경우는 지금 해상도를 넘지 않는다 */ DYN.low = false; DYN.slow = 0; DYN.fast = 0; DYN.ema = 16.7; DYN.lite = 0; DYN.t0 = performance.now() - 2500;
  if (typeof rigPurge === 'function') try { rigPurge(); } catch (e) {}
  if (typeof liteDrop === 'function') liteDrop(); fitRes();
}
function fitRes() {
  const cssW = parseFloat(cv.style && cv.style.width), dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  let r = Math.min(2560 / W, RES_CAP, cssW * dpr / W, CTXL.cap || 9); { const lo = LITE ? 0.75 : 1; if (!isFinite(r) || r < lo) r = lo; } r = Math.round(r * 100) / 100;   /* 가벼운 모드: 화면이 1280보다 좁으면 그 픽셀 수만큼만 그린다 */
  const nw = Math.round(W * r), nh = Math.round(H * r);
  if (cv.width !== nw || cv.height !== nh) { cv.width = nw; cv.height = nh; }
  if (RES !== r && typeof rigPurge === 'function') try { rigPurge(); } catch (e) {}
  RES = r;
}
const DYN = { ema: 16.7, slow: 0, fast: 0, t0: 0, low: false, need: 720, upAt: 0 };
function dynRes(ms) {   // 프레임 간격(ms)을 보고 1.5초 넘게 42fps 아래면 15% 낮추고, 12초 동안 매끄러우면 10% 올려 본다 (올린 뒤 바로 또 끊기면 다음엔 두 배 더 기다린다)
  if (typeof document !== 'undefined' && document.hidden) return; if (ms > 100 || ms <= 0) return;
  if (!DYN.t0) DYN.t0 = performance.now(); if (performance.now() - DYN.t0 < 4000) return;   // 처음 4초(불러오기)는 안 본다
  DYN.ema += (ms - DYN.ema) * 0.05;
  if (!LITE && !LITE_SET && RES <= 1.01 && DYN.ema > 30) { if ((DYN.lite = (DYN.lite || 0) + 1) > 240) { setLite(true, false); if (typeof toast === 'function' && G.screen === 'play') toast('가벼운 모드로 바꿨어요 — 멈춤 화면에서 끌 수 있어요', 3.5); } } else DYN.lite = 0;   /* 가장 낮은 해상도에서도 4초 넘게 33fps 아래면 스스로 가벼운 모드로 (직접 고른 적이 있으면 그대로 둔다) */
  /* 사용자(1080p 킨들): 낮마다 최고 해상도에서 시작해 다섯 번에 걸쳐 내려가며 그때마다 덜컥했다 → 낮에 내려간 해상도를 기억해 두고(기기에 저장) 다음 낮은 처음부터 그 해상도로. 하루를 매끄럽게 넘기면 10% 올려 본다. 밤에는 전처럼 올라갈 수 있다 */
  { const ph = typeof G !== 'undefined' && G && G.screen === 'play' ? G.phase : ''; if (DYN.dayCap == null) { DYN.dayCap = 0; try { DYN.dayCap = +localStorage.getItem('pdl_daycap') || 0; } catch (e) {} }
    if (ph !== DYN.ph) { if (DYN.ph === 'day' && DYN.dayCap && DYN.dayOk && DYN.ema < 20) { DYN.dayCap = Math.min(2, DYN.dayCap * 1.1); try { localStorage.setItem('pdl_daycap', DYN.dayCap.toFixed(3)); } catch (e) {} }
      if (ph === 'day' && DYN.dayCap && RES > DYN.dayCap + 0.01) { RES_CAP = Math.max(LITE ? 0.75 : 1, DYN.dayCap); DYN.low = true; DYN.slow = 0; DYN.fast = 0; DYN.ema = 16.7; fitRes(); } DYN.ph = ph; DYN.dayOk = true; } }
  if (DYN.ema > 24 && RES > (LITE ? 0.76 : 1.01)) { if (++DYN.slow > 90) { if (performance.now() - DYN.upAt < 10000) DYN.need = Math.min(14400, DYN.need * 2); RES_CAP = Math.max(LITE ? 0.75 : 1, RES * (DYN.ema > 38 ? 0.7 : 0.85)); if (DYN.ph === 'day') { DYN.dayCap = RES_CAP; DYN.dayOk = false; try { localStorage.setItem('pdl_daycap', RES_CAP.toFixed(3)); } catch (e) {} } DYN.low = true; DYN.slow = 0; DYN.fast = 0; DYN.ema = 16.7; fitRes(); } } else DYN.slow = 0;
  if (DYN.low && DYN.ema < 18.5 && !(typeof G !== 'undefined' && G && G.screen === 'play' && G.phase === 'day')) {   /* 낮 전투 중에는 해상도를 다시 올리지 않는다 (올렸다 내렸다 하며 화면이 출렁이던 것) */ if (++DYN.fast > DYN.need) { DYN.upAt = performance.now(); RES_CAP = Math.min(LITE ? 1.5 : 2560 / 1280, RES_CAP * 1.1); if (RES_CAP >= (LITE ? 1.5 : 2560 / 1280)) DYN.low = false; DYN.fast = 0; fitRes(); } } else DYN.fast = 0;
}
function fit() {
  const sab = (document.getElementById('sab') || {}).offsetHeight || 0;   // 아이폰 홈 막대 여백
  const touchDev = (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) || (typeof window !== 'undefined' && 'ontouchstart' in window);
  const sw = innerWidth / W, crop = H - (innerHeight - sab) / sw;
  if (touchDev && crop > 0 && crop <= 150) {
    const B = Math.min(8, crop), T = crop - B;
    Object.assign(VIEW, { fill: true, s: sw, T, B, k: 0.8875 });
    cv.style.width = innerWidth + 'px'; cv.style.height = (H * sw) + 'px'; cv.style.position = 'fixed'; cv.style.left = '0px'; cv.style.top = (-T * sw) + 'px'; cv.style.margin = '0';
  } else {
    const s = Math.min(innerWidth / W, (innerHeight - sab) / H);
    Object.assign(VIEW, { fill: false, s, T: 0, B: 0, k: 1 });
    cv.style.width = (W * s) + 'px'; cv.style.height = (H * s) + 'px'; cv.style.position = 'fixed'; cv.style.left = ((innerWidth - W * s) / 2) + 'px'; cv.style.top = Math.max(0, (innerHeight - sab - H * s) / 2) + 'px'; cv.style.margin = '0';   /* 사용자(킨들): 누르면 아래 상점이 화면 밖으로 밀려 사라졌다 — 몸통 가운데 정렬(100vh)에 기대지 않고 지금 보이는 높이(innerHeight)로 자리를 직접 정한다 */
  }
  FIT_WH = innerWidth + 'x' + innerHeight;
  try { fitRes(); } catch (e) {}
  try { if (typeof touchUI === 'function') touchUI(); } catch (e) {}   // 아직 안 불린 스크립트면 input.js 끝에서 다시 부른다
}
function hudTop() { if (VIEW.fill) { ctx.translate(640, VIEW.T); ctx.scale(VIEW.k, VIEW.k); ctx.translate(-640, 0); } }   // 위 묶음: 잘린 하늘 아래로, 노치 안쪽으로
function hudBot() { if (VIEW.fill) { ctx.translate(640, H - VIEW.B); ctx.scale(VIEW.k, VIEW.k); ctx.translate(-640, -H); } }   // 아래 묶음: 독 바닥이 화면 끝에
function camK() { return 1 + 0.08 * (G.dockK || 0); }   // 낮: 상점이 내려간 만큼 던전을 8% 키운다 (위 가운데 기준)
function camXY(x, y) { const k = camK(); return { x: 640 + (x - 640) / k, y: y / k }; }
function uiXY(x, y) {   // 화면 좌표 → HUD 배치 좌표 (누르기 판정용)
  if (!VIEW.fill) return { x, y };
  const k = VIEW.k, lx = 640 + (x - 640) / k;
  if (y >= H - VIEW.B - 170 * k) return { x: lx, y: H + (y - (H - VIEW.B)) / k };
  if (y <= VIEW.T + 300 * k) return { x: lx, y: (y - VIEW.T) / k };
  return { x, y };
}
let FIT_WH = '', FIT_N = 0; function fitWatch() { if (++FIT_N % 30 === 0 && FIT_WH !== innerWidth + 'x' + innerHeight) fit(); }   /* 전체 화면·주소 막대가 바뀌었는데 resize 가 안 오거나 먼저 오는 브라우저 대비: 반 초마다 보이는 크기를 다시 본다 */
['fullscreenchange', 'webkitfullscreenchange'].forEach(n => document.addEventListener(n, () => { fit(); setTimeout(fit, 200); setTimeout(fit, 700); }));
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 120)); if (window.visualViewport) visualViewport.addEventListener('resize', fit); fit();

// ---------- 에셋 ----------
const IMG = {};
const SPRITES = ['glimpse', 'glimpse_stain', 'lord', 'warrior', 'archer', 'mage', 'cleric', 'champion', 'skeleton', 'golem',
  'spike', 'fire', 'crossbow', 'eye', 'torch', 'doctor', 'doctor_atk', 'ronin', 'ronin_atk',
  'warrior_walk', 'archer_walk', 'mage_walk', 'cleric_walk', 'champion_walk',
  'villager', 'torchbearer', 'rogue', 'shieldbearer', 'villager_walk', 'torchbearer_walk', 'rogue_walk', 'shieldbearer_walk', 'sapper', 'bard', 'sapper_walk', 'bard_walk',   // D-50·D-52 새 적
  ];   // _lit 그림(옛 방식)은 없어서 404만 났다 — 리그가 대신한다
const BGS = ['sky_night', 'sky_day', 'rock', 'title', 'floor1', 'floor2', 'floor3', 'floor1_mid', 'floor2_mid', 'floor3_mid', 'frame'];
const UIS = ['bar', 'button', 'plaque', 'boon_card', 'cross_card', 'cage_front', 'card', 'panel', 'icon_spike', 'icon_fire', 'icon_crossbow', 'icon_eye', 'icon_tentacle', 'icon_skeleton', 'icon_golem'];
['gold', 'moon', 'trophy', 'bell', 'globe', 'hurry', 'blood', 'skull', 'ghost', 'sun', 'swords'].forEach(n => setTimeout(() => loadImg('hud_' + n, 'assets/ui/hud_' + n + '@2x.png'), 0));   // FABLE r2 미술: OS 이모지 대신 그린 HUD 아이콘
function hudIcon(n, x, cy, sz) { const im = IMG['hud_' + n]; if (!im || !im.ok) return false; ctx.drawImage(im, x, cy - sz / 2, sz, sz); return true; }
function loadImg(key, src) {
  const im = new Image();
  im.onload = () => { im.ok = true; if (key === 'rock') try { rockPat = null; } catch (e) {} };   /* FABLE r4 손맛: render.js가 읽히기 전에 그림이 먼저 오면 오류가 나던 것 */
  im.onerror = () => { im.ok = false; };
  im.src = src; IMG[key] = im;
}
SPRITES.forEach(k => loadImg(k, 'assets/sprites/' + k + '.png'));
BGS.forEach(k => loadImg(k, 'assets/bg/' + k + (k.startsWith('sky_') ? '.jpg' : '.png')));   // QHD 하늘은 jpg (png 7MB)
UIS.forEach(k => loadImg('ui_' + k, 'assets/ui/' + k + '.png'));
['end_defeat', 'end_week', 'cross_door'].forEach(k => loadImg('ui_' + k, 'assets/ui/' + k + '.jpg'));
loadImg('fx_bone_spike', 'assets/fx/bone_spike.png'); loadImg('fx_wall_mount', 'assets/fx/wall_mount.png');   // FABLE r3 미술: 벽 터렛 돌 받침
loadImg('fx_moon_veil_b', 'assets/fx/ghost_wraith_b.png'); loadImg('fx_moon_veil_c', 'assets/fx/ghost_wraith_c.png');   /* FABLE r1 미술: 유령으로 읽히게 — 두건 쓴 해골 유령 */ loadImg('fx_moon_flow', 'assets/fx/moon_flow_streak.png');   // 오로라 달빛
['warm', 'core', 'cold', 'dark'].forEach(k => loadImg('glow_' + k, 'assets/fx/glow_' + k + '.png'));   // mise-c3: 미리 그린 빛 (프레임마다 그라디언트 대신)
['torch', 'holy', 'iron', 'blood'].forEach(k => loadImg('affix_' + k, 'assets/ui/affix_' + k + '@2x.png'));   // mise-c2 #1   // mise-c1: 끝 화면 그림
// 스프라이트가 바라보는 방향(1 = 오른쪽). 다르면 여기서 고친다.
const FACE = { skeleton: 1, golem: 1 };

const SFX_NAMES = ['kill_trap', 'kill_mon', 'kill_elite', 'arrow_hit', 'tentacle_slither', 'flesh_rip', 'blood_splat', 'organ_sting', 'reel_flicker', 'hit_heavy', 'hit_bone', 'impact_low', 'kill_sting', 'place', 'coin', 'upgrade', 'click', 'sell', 'spike', 'fire', 'arrow', 'zap',
  'hero_die', 'mon_die', 'lord_hurt', 'hit_metal', 'hit_stone', 'kill_crack', 'stomp_boom', 'boss_enter', 'boss_fall', 'cage_slam', 'day_start', 'night_start', 'victory', 'defeat', 'opening_organ', 'lord_laugh', 'bell_warn', 'bell_toll', 'fog_hiss', 'possess_enter', 'possess_mad_1', 'possess_mad_2', 'possess_mad_3', 'possess_end'];
const SFX_VAR = ['hit_bone', 'hit_metal', 'hit_stone', 'arrow_hit', 'arrow', 'fire', 'zap'];   // QA: 변주 파일이 있는 것만 (404 78번 없애기)
const SFX = {}; const lastPlay = {}; const live = {};
const SHORT = { spike: 500 };
function sfxEl(n) { if (SFX[n] || typeof Audio === 'undefined') return SFX[n]; const a = new Audio(); a.preload = 'auto'; a.src = 'assets/sfx/' + n + '.mp3'; a.onerror = () => { a.bad = true; }; return (SFX[n] = a); }   // 로딩: <audio> 53개를 미리 만들지 않는다 (WebAudio가 없을 때만)
// R2 사운드 보고: fire는 평균 -18dB로 재처리됨, click 새로 만듦. night_start는 여전히 큼
const VOL = { impact_low: 1.5, lord_hurt: 0.8, bell_toll: 0.8, stomp_boom: 1.2, opening_organ: 0.5, lord_laugh: 0.8, possess_enter: 0.63, possess_end: 0.63, possess_mad_1: 0.45, possess_mad_2: 0.45, possess_mad_3: 0.45 };   // FABLE r1 소리: 음량을 파일에 구웠다 (층별 LUFS) — 남은 건 따로 안 구운 파일뿐
let muted = false;
// 효과음 (V2R1 손맛 감독 1순위): WebAudio 버스 → 압축기. 변형 _1~_3 무작위, 음높이 ±6%, 화면 x로 좌우 배치, 짧은 소리는 15ms 페이드
const AUD = { ac: null, bus: null, buf: {}, vars: {}, floors: [] };
let SFX_POS = null;   // AAA-c1 #4: 지금 소리를 내는 용사·함정의 자리 (x, 층) — 층마다 울림이 다르다
const SFX_GAP = { lord_hurt: 900 };
const FLOOR_ACOUSTIC = [   // 위층(왕좌에서 먼 곳)일수록 먹먹하고, 층마다 방 크기가 다르다
  { rev: 1.2, wet: 0.16, lp: 9000, g: 0.8 },   // FABLE r2: 1층 함정이 신호음보다 10 dB 작았다   // 1층 회랑: 돌 아치, 멀다
  { rev: 0.6, wet: 0.12, lp: 9000, g: 0.9 },    // 2층 감옥: 좁고 쇠가 많다
  { rev: 2.0, wet: 0.22, lp: 20000, g: 1 },     // 3층 왕좌의 방: 큰 성당
];
function makeIR(ac, dur) {   // 직접 만든 잔향: 잡음이 지수로 사라진다 (고음은 더 빨리)
  const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.4 * t); d[i] = lp * Math.pow(1 - t, 2.4) * (i < ac.sampleRate * 0.012 ? i / (ac.sampleRate * 0.012) : 1); } }
  return b;
}
function audInit() {
  if (AUD.ac) return AUD.ac; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  const ac = AUD.ac = new AC(), comp = ac.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
  AUD.bus = ac.createGain(); AUD.bus.gain.value = 1.2; AUD.bus.connect(comp); { const lim = ac.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.05; comp.connect(lim);
    const post = ac.createGain(); post.gain.value = 0.5;   // FABLE r2 소리: 압축기 자동 보정 상쇄 + −1 dBFS 천장 (겹쳐도 안 잘린다)
    const ws = ac.createWaveShaper(), cvv = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); cvv[i] = Math.sign(x) * (a <= 0.7 ? a : 0.7 + 0.19 * Math.tanh((a - 0.7) / 0.19)); }
    ws.curve = cvv; ws.oversample = '2x'; lim.connect(post); post.connect(ws); ws.connect(ac.destination); AUD.master = ws; }   // FABLE r3 소리: 음악도 이 천장을 지난다   // 끝에 리미터
  try { AUD.floors = FLOOR_ACOUSTIC.map(A => { const inp = ac.createGain(), lp = ac.createBiquadFilter(), dry = ac.createGain(), cv = ac.createConvolver(), wet = ac.createGain();
    lp.type = 'lowpass'; lp.frequency.value = A.lp; dry.gain.value = A.g; cv.buffer = makeIR(ac, A.rev); wet.gain.value = A.wet;
    inp.connect(lp); lp.connect(dry); dry.connect(AUD.bus); lp.connect(cv); cv.connect(wet); wet.connect(AUD.bus); return inp; }); } catch (e) { AUD.floors = []; }
  const load = (key, url) => fetch(url).then(r => r.ok ? r.arrayBuffer() : null).then(x => x && ac.decodeAudioData(x)).then(bf => bf && (AUD.buf[key] = bf)).catch(() => {});
  load('amb_dungeon', 'assets/sfx/amb_dungeon.mp3').then(() => { const b = AUD.buf.amb_dungeon; if (!b || AUD.amb) return;   // FABLE r2: 던전 환경음 고리
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.03; s.loopEnd = b.duration - 0.03;
    g.gain.value = muted ? 0 : 0.8; s.connect(g); g.connect(AUD.bus); s.start(); AUD.amb = g; });
  for (const n of SFX_NAMES) { load(n, 'assets/sfx/' + n + '.mp3'); if (SFX_VAR.includes(n)) for (let i = 1; i <= 3; i++) load(n + '_' + i, 'assets/sfx/' + n + '_' + i + '.mp3'); }
  return ac;
}
// 아이폰 소리 끊김: 잠금·앱 전환·전화·알림 뒤 AudioContext가 'interrupted'/'suspended'로 남는다 → 손이 닿을 때마다, 돌아올 때마다 깨우고
// 무음 1샘플을 한 번 재생해 iOS 잠금을 푼다. 그래도 안 깨어나면 다음 손길에 다시.
let AUD_CHK = 0;
function audWatch() {   // 화면이 멈칫한 뒤 소리가 꺼진 채 남는 것: 2초마다 오디오 상태를 보고 멈춰 있으면 다시 깨운다 (아이폰은 손이 닿아야 깨어나므로 다음 손길에 깨운다)
  const now = performance.now(); if (now - AUD_CHK < 2000) return; AUD_CHK = now;
  if (AUD.ac && AUD.ac.state !== 'running' && AUD.ac.state !== 'closed' && !(typeof document !== 'undefined' && document.hidden)) audWake(false);
}
function audWake(gesture) {
  const ac = audInit(); if (!ac || ac.state === 'running' || ac.state === 'closed') return;
  try { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  if (gesture) try { const b = ac.createBuffer(1, 1, ac.sampleRate), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(0); } catch (e) {}
}
if (typeof window !== 'undefined' && window.addEventListener) {
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(e => window.addEventListener(e, () => audWake(true), true));
  ['pageshow', 'focus'].forEach(e => window.addEventListener(e, () => audWake(false)));
}
const SFX_HI = { kill_elite: 1, bell_warn: 1, bell_toll: 1, possess_enter: 1, possess_end: 1, opening_organ: 1, lord_laugh: 1, boss_enter: 1, boss_fall: 1, stomp_boom: 1, lord_hurt: 1, cage_slam: 1, day_start: 1, night_start: 1, victory: 1, defeat: 1, click: 1, place: 1, upgrade: 1, sell: 1 };
const SFX_WIN = [], SFX_KILL = { kill_trap: 1, kill_mon: 1, kill_elite: 1, hero_die: 1, coin: 1, kill_crack: 1, kill_sting: 1 };
function sfx(n, o) {
  if (muted || VOL[n] === 0) return;
  const now = performance.now();
  if (lastPlay[n] && now - lastPlay[n] < (SFX_GAP[n] || 70)) return;   // FABLE r2: 마왕 피격은 0.9초에 한 번 (종을 가리지 않게)
  while (SFX_WIN.length && now - SFX_WIN[0] > 100) SFX_WIN.shift();   // QA3: 100ms에 4개까지 (x4에서 19개 겹치던 것), 중요한 소리는 늘 통과
  if (!SFX_HI[n] && !SFX_KILL[n] && SFX_WIN.length >= (LITE ? 3 : 4)) return;   // FABLE r4 소리: 처치음은 제한을 지난다 (1배속에서도 빠지던 것)
  if (n === 'organ_sting' && typeof G !== 'undefined' && G.phase === 'day') { if ((G.orgN || 0) >= 2) return; G.orgN = (G.orgN || 0) + 1; }   // QA5: 하루 5~10번 → 2번
  if (n === 'organ_sting') n = 'impact_low';   /* 사용자: 오르간 소리는 시작할 때(타이틀)만 */
  if (/^(kill_sting|kill_crack|kill_trap|kill_mon|kill_elite|blood_splat|mon_die)$/.test(n) && typeof G !== 'undefined' && G.bossFallAt && now - G.bossFallAt < 500) return;   // 보스 쓰러짐은 혼자 울린다
  if (n === 'boss_fall' && typeof G !== 'undefined') G.bossFallAt = now;
  SFX_WIN.push(now);
  const ac = AUD.ac;
  if (ac && ac.state === 'running') {
    const vs = [AUD.buf[n + '_1'], AUD.buf[n + '_2'], AUD.buf[n + '_3']].filter(Boolean), bf = vs.length ? vs[Math.floor(Math.random() * vs.length)] : AUD.buf[n];
    if (bf) {
      live[n] = (live[n] || []).filter(e => e.end > now); if (live[n].length >= 3) return; lastPlay[n] = now;
      const src = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime;
      src.buffer = bf; src.playbackRate.value = 1 + (Math.random() * 2 - 1) * 0.06;
      const P = o && o.x != null ? o : SFX_POS, v = (VOL[n] ?? 1) * (P && P.x != null ? (LITE ? 0.92 * (P.f != null && P.f >= 0 && !SFX_HI[n] && FLOOR_ACOUSTIC[P.f] ? FLOOR_ACOUSTIC[P.f].g : 1) : 1.3) : 1),   /* FABLE r7 소리: 가벼운 모드가 일반보다 3 dB 크던 것, 층별 크기 차이 복구 */ len = SHORT[n] ? SHORT[n] / 1000 : bf.duration;   // FABLE r3 소리: 자리 있는 소리가 패너 탓에 3dB 작던 것
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.015);
      if (SHORT[n]) { g.gain.setValueAtTime(v, t + len - 0.03); g.gain.linearRampToValueAtTime(0, t + len); }
      let node = src; src.connect(g); node = g;
      if (P && P.x != null && ac.createStereoPanner && !LITE) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-0.6, Math.min(0.6, (P.x - 640) / 640 * 0.6)); g.connect(p); node = p; }
      const fl = P && P.f != null && P.f >= 0 && AUD.floors[P.f] && !SFX_HI[n] && !LITE ? AUD.floors[P.f] : null;   /* 가벼운 모드: 층 울림(컨볼버)·좌우 패너를 건너뛴다 — 약한 기기에서 소리 처리가 밀려 끊기는 것을 줄인다 */
      node.connect(fl || AUD.bus); src.start(t); if (SHORT[n]) src.stop(t + len + 0.01);
      live[n].push({ end: now + len * 1000 });
      return;
    }
  }
  if (ac && ac.state !== 'running') return;   // 엔진이 잠깐 멈춘 동안은 <audio>로 새지 않는다
  const a = sfxEl(n); if (!a || a.bad) return;
  lastPlay[n] = now;
  live[n] = (live[n] || []).filter(c => c.ended === false && !c.paused);
  try { const c = a.cloneNode(); c.volume = VOL[n] ?? 1; c.play().catch(() => {}); if (SHORT[n]) setTimeout(() => { try { c.pause(); } catch (e) {} }, SHORT[n]); } catch (e) {}
}

// ---------- 던전 배치 ----------
const FLOOR_Y = [300, 450, 600];
const FLOOR_DIR = [1, -1, 1];
const CEIL = 140;
const SKY_H = 160;
const PATH = [[70, 172], [70, 300], [1205, 300], [1205, 450], [75, 450], [75, 600], [1112, 600]];
const SEG_FLOOR = [-1, 0, -1, 1, -1, 2];
const SEG_LEN = []; const SEG_START = []; let PATH_LEN = 0;
for (let i = 0; i < PATH.length - 1; i++) {
  const [x1, y1] = PATH[i], [x2, y2] = PATH[i + 1];
  SEG_START.push(PATH_LEN); const l = Math.hypot(x2 - x1, y2 - y1); SEG_LEN.push(l); PATH_LEN += l;
}
function pathPos(s) {
  s = Math.max(0, Math.min(PATH_LEN, s));
  for (let i = 0; i < SEG_LEN.length; i++) {
    if (s <= SEG_START[i] + SEG_LEN[i] || i === SEG_LEN.length - 1) {
      const t = SEG_LEN[i] ? (s - SEG_START[i]) / SEG_LEN[i] : 0;
      const [x1, y1] = PATH[i], [x2, y2] = PATH[i + 1];
      return { x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t, floor: SEG_FLOOR[i], seg: i };
    }
  }
}
const FLOOR_SLOT_X = [[230, 380, 530, 680, 830, 980], [1050, 900, 750, 600, 450, 300], [210, 340, 470, 600, 730, 860]];
const WALL_SLOT_X = [[305, 605, 905, 1110], [975, 675, 375, 170], [275, 405, 535, 795]];   /* 사용자: 3층 205·335 벽 칸이 바닥 칸(210·340) 바로 위라 해골 머리와 겹쳤다 — 넷 다 바닥 칸 사이로 */   // 사용자: 벽 칸 층마다 4개
const TORCH_X = [[150, 1055], [1130, 225], [140, 665, 1010]];   // 사용자: 횃불 몇 개는 끈다 — 층마다 가운데 하나   /* 사용자: 1층 455·2층 825 횃불 제거 (오로라 장막 자리) */
const TORCH_OUT = [[755], [525], []];   /* 3층 405 꺼진 횃불은 벽 칸 자리가 되어 뺌 */   // 꺼진 횃불 (그림만, 빛 없음)
function makeSlots() {
  const slots = [];
  for (let f = 0; f < 3; f++) {
    FLOOR_SLOT_X[f].forEach(x => slots.push({ kind: 'floor', floor: f, x, y: FLOOR_Y[f], unit: null }));
    WALL_SLOT_X[f].forEach(x => slots.push({ kind: 'wall', floor: f, x, y: FLOOR_Y[f] - 105, unit: null }));
  }
  slots.forEach((s, i) => s.id = i);
  return slots;
}

// ---------- 상태 ----------
let G;
function newGame() {
  try { VO.card = null; VO.sub = null; } catch (e) {}   // final2 #9: 지난 판 해설·자막이 남지 않게
  const wasTouch = !!(G && G.touch);
  G = { touch: wasTouch,
    screen: 'title', phase: 'night', day: 1, gold: DATA.startGold, lordHp: DATA.lordHp,
    slots: makeSlots(), heroes: [], shots: [], parts: [], texts: [], spawnList: [], spawnT: 0,
    shopSel: 0, cursor: 0, speed: 1, paused: false, time: 0, shake: 0,
    toast: null, lordBubble: { text: '후후… 감히 내 던전에 오겠다고?', t: 4 }, kills: 0, lordHit: 0,
    corpses: [], endT: 0, endReason: '', seed: Math.floor(Math.random() * 1e9),
    prisoners: [], captures: [], eyeFx: [], nightT: 0, lectureT: 0, glimpseT: null, creep: null, creepOld: null, creepFade: 1, eyesNightAt: null, saidEyes: false,
    hover: -1, stompReady: true, stompCh: 1, stompK: 0, stompArmed: false, freeze: 0, phaseT: 1, endLock: 0,
  };
  G.cursor = G.slots.findIndex(s => s.floor === 0 && s.kind === 'floor');
  if (typeof weekInit === 'function') weekInit();
}
newGame();
const shopItem = id => DATA.shop.find(s => s.id === id);

function toast(msg, t = 2) { G.toast = { msg, t }; }
function floatText(x, y, msg, color) {   // QA6: 겹치면 26px씩 위로 쌓는다
  for (let k = 0; k < 4; k++) { if (!G.texts.some(o => o.t > 0.6 && Math.abs(o.x - x) < 70 && Math.abs(o.y - y) < 22)) break; y -= 26; }
  if (y < 160 && typeof cardShown === 'function' && cardShown()) y = 160;   // final #19: 해설 카드 밑에 비치지 않게
  G.texts.push({ x, y, msg, color, t: 1.2 }); }
function burst(x, y, color, n = 10, spd = 120) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = spd * (0.3 + Math.random());
    G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, t: 0.5 + Math.random() * 0.4, color, r: 2 + Math.random() * 2 });
  }
}
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// ---------- 상점·배치 ----------
function canPlace(slot, item) { return slot && !slot.unit && item.slot === slot.kind; }
function slotCap() { return 20 + 3 * ((G.week || 1) - 1) + (G.slotBonus || 0); }   // 사용자: 설치 칸이 너무 적다 (15 → 20)   /* fun-c2 #1 */
function slotsUsed() { return G.slots.filter(s => s.unit && !s.unit.dead && s.unit.invested > 0).length; }   // final2 #14: 일어난 해골(공짜)은 한도에 안 셈
function place(slot, item) {
  if (G.phase !== 'night') { toast('낮에는 건설할 수 없어요. 밤을 기다리세요!'); return; }
  if (slot.unit) { return; }
  if (item.slot !== slot.kind) { toast(item.slot === 'wall' ? '터렛은 벽 칸(동그라미)에만!' : '함정·몬스터는 바닥 칸에만!'); sfx('click'); return; }
  if (slotsUsed() >= slotCap()) { toast('이번 주 설치 한도 ' + slotCap() + '칸 — 강화하거나, 판 칸에 새로 지으세요 (주마다 +4)', 2.6); sfx('click'); return; }   // AAA-c1 #1: 칸을 다 채우는 게 정답이 아니게
  const price = DATA.price(item, G.slots);
  if (G.gold < price) { toast('골드가 모자라요!'); sfx('click'); return; }
  G.gold -= price; if (G.freeSkel && item.id === 'skeleton') G.freeSkel = false;
  const u = { type: item.id, lv: 1, invested: price, cd: 0, anim: 0, pop: 0, nightKey: nightKey(), nightSpent: price };
  if (item.kind === 'monster') { const st = DATA.stat(item.id, 1); u.hp = u.maxHp = st.hp; u.dead = false; }
  slot.unit = u;
  sfx('place'); burst(slot.x, slot.y - 20, '#c9a0ff', 14);
  if (item.id === 'eye' && G.day >= 2) spawnEyes([slot], 0.2);
}
function upgrade(slot) {
  const u = slot && slot.unit; if (!u) return;
  if (G.phase !== 'night') { toast('업그레이드는 밤에만!'); return; }
  if (u.lv >= DATA.maxLv) { toast('이미 최고 레벨이에요.'); return; }
  if (u.lv >= 3 && (G.week || 1) < 2) { toast('Lv4부터는 2주차에 열려요.'); return; }
  const c = DATA.upgradeCost(shopItem(u.type).cost, u.lv);
  if (G.gold < c) { toast('골드가 모자라요!'); sfx('click'); return; }
  G.gold -= c; u.invested += c; u.lv++; if (u.nightKey === nightKey()) u.nightSpent = (u.nightSpent || 0) + c; else { u.nightKey = nightKey(); u.nightSpent = c; }
  if (u.maxHp) { const st = DATA.stat(u.type, u.lv); u.hp = u.maxHp = st.hp; u.dead = false; }
  if (u.type === 'skeleton' && u.lv === 5) {   // 사용자: 5강 변신
    u.evolveT = 1.2; u.bkBeam = 2; u.bkPri = 1; u.bkGrav = 3.5; burst(slot.x, slot.y - 60, '#b060ff', 40, 260); fxTrauma(0.35, true);
    toast('☠ 해골병이 「뼈의 집행자」로 깨어났다 — 빔·뼈 감옥·중력 손짓', 3.4); sfx('cage_slam');
  }
  sfx('upgrade'); burst(slot.x, slot.y - 30, '#ffd36b', 18, 160);
  floatText(slot.x, slot.y - 46, 'Lv ' + u.lv + '!', '#ffd36b');
}
// FABLE r2 감독: 같은 밤에 쓴 돈은 100% 돌려준다 (잘못 놓은 것을 무르기), 그 전 밤 것은 절반
function nightKey() { return (G.week || 1) * 100 + (G.day || 0); }
function sellValue(u) { const fresh = u.nightKey === nightKey() ? Math.min(u.invested, u.nightSpent || 0) : 0; return fresh + Math.floor((u.invested - fresh) / 2); }
function sell(slot) {
  const u = slot && slot.unit; if (!u) return;
  if (G.phase !== 'night') { toast('판매는 밤에만!'); return; }
  const g = sellValue(u);
  G.gold += g; slot.unit = null; sfx('sell'); floatText(slot.x, slot.y - 60, '+' + g + 'G', '#ffd36b');
}

