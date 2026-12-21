// combat: 낮/밤 전환·용사 생성·타격감(fx)·피해·갱신(update)
'use strict';
// ---------- 낮/밤 ----------
function endGame(kind, reason) {
  G.lordHp = Math.max(0, G.lordHp);
  G.toast = null; G.texts = []; try { VO.sub = null; } catch (e) {}   // QA7: 패배 화면 뒤로 옛 알림이 비치던 것
  G.screen = kind; G.endReason = reason; G.endT = 0; G.endLock = 1.6;
  if (kind === 'defeat') { G.slowF = 30; G.lordHit = 0.4; }   // mise-c3 #5: 무너지는 박자 (반 속도 + 붉은 번쩍)
  G.endVo = kind === 'victory' ? 'nar_victory' : reason === 'boss' ? 'nar_defeat_boss' : (G.week || 1) % 2 === 0 ? 'nar_defeat_2' : Math.random() < 0.5 ? 'nar_defeat_hp' : 'nar_defeat'; playVoice(G.endVo, { force: true });   // FABLE r3 소리: 패배 원인별 해설
  G.heroes.forEach(h => { h.moving = false; h.cheer = Math.random() * 6; });
  G.lordBubble = kind === 'victory' ? { text: '후하하! 일곱 번의 아침을 이겼다!', t: 6 } : { text: '내… 왕좌가…', t: 6 };
  sfx(kind); saveBest(); legacyEarn(); if (kind === 'defeat' && typeof ckptClear === 'function') ckptClear();   // 이어하기: 진 판은 지운다
}
function crisisSpeed() {   // 사용자: 4배속에서 갑자기 죽는다 — 왕좌 앞까지 온 위험(보스, 또는 마왕을 죽일 수 있는 용사)이 있으면 잠깐 1배속, 지나가면 원래 배속
  const threat = G.heroes.some(h => !h.dead && h.floor === 2 && h.x > 760 && (DATA.heroes[h.type].boss || (DATA.heroes[h.type].power || 1) >= G.lordHp));
  if (threat && G.speed > 1) { G.crisisBack = G.speed; G.speed = 1; toast('⚠ 위기! 왕좌 앞 — 1배속으로', 1.6); sfx('organ_sting'); G.slowF = Math.max(G.slowF || 0, 12); }
  else if (!threat && G.crisisBack) { G.speed = G.crisisBack; G.crisisBack = null; }
}
function startDay() {
  if (G.phase !== 'night' || G.screen !== 'play') return;
  G.slots.forEach(sl => { if (sl.unit) sl.unit.dayKills = 0; }); G.killMarks = [];   // 칸별 「오늘 처치」 새로 센다
  G.leaks = {}; G.orgN = 0; G.dayClock = 0; G.bellRung = false; G.bellWarn = false; G.bossAloneCh = false; G.bellDmg = 0; G.harvestN = 0; G.dayStartT = G.time; G.hurry = false; G.dreadT = null; G.gutter = null; G.hush = G.day >= DATA.days ? 3 : null; G.phase = 'day'; G.phaseT = 0; G.dawnAmb = typeof AMB === 'function' ? AMB() : 0; G.endHold = null; if (G.crisisBack) { G.speed = G.crisisBack; G.crisisBack = null; } G.later = []; G.stompReady = (G.stompCh || 0) > 0; G.stompArmed = false; G.paused = false;
  const wk = G.week || 1, P = dayPlan(G.day, wk), wd = P.wd, ws = P.ws;
  G.spawnList = P.list.slice(); for (let i = 0; i < (G.extraHeroes || 0); i++) G.spawnList.push(G.spawnList[i % G.spawnList.length]); G.extraHeroes = 0;
  if (false) { const L = G.spawnList; if (affixOn('torch') && DATA.heroReady('torchbearer')) for (let i = 3; i < L.length; i += 4) if (!DATA.heroes[L[i]].boss) L[i] = 'torchbearer'; if (affixOn('iron') && DATA.heroReady('shieldbearer')) for (let i = 4; i < L.length; i += 5) if (!DATA.heroes[L[i]].boss) L[i] = 'shieldbearer'; }   // AAA-c2 #7
  if (wk === 1 && G.day <= 3) for (let i = 0; i < 0; i++) G.spawnList.push(G.spawnList[i % G.spawnList.length]);   // (보류) QA2: 1주차가 너무 쉬웠다 (마왕 HP 20/20)
  if (wk === 1 && G.day >= DATA.days) G.spawnList.splice(-2, 2);   // final2 #2: 1주 7일 무리 −2명 (보스 날 한꺼번에 깎이던 것)
  if (G.day >= DATA.days) G.spawnList.splice(Math.min(3, G.spawnList.length), 0, 'champion');   // QA2: 보스가 줄 끝 통로에 묻히지 않게 앞쪽(4번째)으로
  G.spawnT = 1.2; G.quietT = 0; G.quietGhost = false; G.dayFirstKill = false; G.elitesLeft = eliteCount();   // TRANS: 첫 용사는 흑백 필름이 끝난 뒤
  const th = P.theme; if (th.id !== 'mixed') G.later.push({ t: 1.0, fn: () => G.texts.push({ x: 640, y: 200, msg: '「' + th.name + '」', color: '#ffcf9a', t: 2.2 }) });
  G.cameos = []; G.camDone = {}; G.fog = null; G.filmT = 1.2; sfx('reel_flicker');
  sfx('day_start'); fxTrauma(0.15);   // TRANS: 누른 프레임엔 소리·흔들림만, 나머지는 계단식
  { const dd = G.day, wv = G.week || 1; G.later.push({ t: 0.6, fn: () => playVoice((wv % 2 === 0 ? 'narb_day' : 'nar_day') + dd, { force: true }) });   // QA2: 짝수 주는 다른 나레이션
    G.later.push({ t: 0.9, fn: () => { if (!(typeof cardShown === 'function' && cardShown())) toast('☀ ' + dd + '일째 낮 — 용사들이 쳐들어온다!', 2.5); } });
    G.lordBubble = null; G.later.push({ t: 2.4, fn: () => { G.lordBubble = { text: dd === 7 ? '마지막 아침이다… 버텨라, 내 던전!' : '온다… 다들 제자리로!', t: 3 }; } }); }
}
function startNight() {
  G.day++;
  if (G.phase === 'day' && G.screen === 'play' && !Object.keys(G.leaks || {}).length) { const b = 50 * (G.week || 1); G.score = (G.score || 0) + b; G.perfectB = b; }   // FUN-c1 #8
  G.phase = 'night'; G.phaseT = 0; G.stompArmed = false; G.slots.forEach(s => { if (s.unit) { s.unit.hurt = 0; s.unit.sapped = false; s.unit.disarmT = 0; } });   /* FUN-c1 버그 b: 밤새 하얗게 남던 몬스터 */ G.risen = []; if (G.goreS) Object.assign(G.goreS, { blood: [], stains: [], slices: [], swallows: [], blades: [] }); G.cameos = []; G.fog = null; G.filmT = 1.2; sfx('reel_flicker');
  const ransom = DATA.prison.ransom * G.prisoners.length;
  const inc = Math.round((DATA.nightIncome(G.day - 1) * (1 + 0.06 * ((G.week || 1) - 1)) + ransom) * (G.up ? G.up.income : 1));   // QA: 주차마다 수입 +35% (용사 HP 곡선에 맞춤)
  if (G.up && G.up.regen) G.lordHp = Math.min(G.up.lordMax, G.lordHp + G.up.regen);
  const interest = Math.min((G.week || 1) >= 2 ? 10 : 15, Math.floor(G.gold * 0.1));   /* final2 #5: 2주부터 골드가 너무 쌓임 */   // FUN-c1 #2: 이자 상한 30 → 15 (매일 400~650G 남던 것)
  G.gold += inc + interest;   /* AAA-c2 #3: 이자·완벽·수입은 토스트 한 줄 */
  G.startLock = 1.0;   /* fun-c2 #2: 낮 끝에 누른 발구르기가 「해 뜨게 하기」를 눌러 밤이 사라지던 것 */
  G.nightAmb0 = typeof AMB === 'function' ? AMB() : 0; G.moonShadow = G.day >= 2 && Math.random() < 0.35 ? { wait: 12 + Math.random() * 30, at: null } : null;   // 공포 연출: 그림자가 달을 가로지른다 (밤당 최대 1번)
  G.nightT = 0; G.nightOdd = { at: 10 + Math.random() * 15, i: [0, 1, 2, 3, 4, 6, 5][(G.day - 1) % 7] };   /* FABLE r6 공포: 밤마다 횃불 하나가 0.9초 숨을 삼킨다 (날마다 왕좌 쪽으로 한 칸) */ G.eyesNightAt = G.day >= 4 ? 8 + Math.random() * 6 : null;
  buildCreep();
  if (DATA.horror.on && [3, 5, 7].includes(G.day)) G.glimpseT = -4.5;   /* QA4: 흑백·토스트와 겹치지 않게 늦게 */
  G.slots.forEach(s => { const u = s.unit; if (u && u.maxHp) { u.hp = u.maxHp; u.dead = false; u.revived = false; } });
  G.crossAt = 1.8;   // TRANS: 수입 알림을 읽은 뒤에 갈림길 (0.35 → 1.8)
  G.shots = [];
  sfx('night_start');
  { const msg = '🌙 ' + (G.day - 1) + '일째 버팀! 수입 +' + (inc + interest) + 'G' + (G.perfectB ? ' · 완벽한 방어 +' + G.perfectB + '점' : ''); G.later = [{ t: 0.6, fn: () => toast(msg, 3.0) }]; } G.perfectB = 0;   // TRANS: 밤의 주인이 먼저 깨어나고(횃불), 수입은 그 뒤
  G.lordBubble = null; G.lordBubbleLater = { text: pick(DATA.lines.lordNight.filter(t => G.gold < 100 || !t.startsWith('골드'))), t: 4 };   /* FABLE r6 감독: 금화가 넉넉한데 모자란다고 하지 않는다 */   // AAA-c2 #3: 말풍선은 3초 뒤
  if (G.prisoners.length) { G.lordBubbleLater = { text: pick(DATA.lines.lordLecture), t: 4 }; G.lectureT = 7; }
  if (DATA.horror.on && G.day === 5) G.lordBubbleLater = { text: DATA.lines.lordSpiral, t: 4 };
  G.lordBubbleIn = 3;
  if (typeof ckptSave === 'function') ckptSave();   // 이어하기: 밤이 올 때마다 저장
}
function spawnHero(type) {
  const d = DATA.heroes[type]; G.scoutN = G.scoutDay === G.day ? (G.scoutN || 0) + 1 : (G.scoutDay = G.day, 1);
  const hd = (G.week || 1) >= 2 && G.day <= 5 ? Math.max(G.day, 3 + 0.5 * G.day) : G.day;   // FABLE r4 감독: 다시 재 보니 3+0.5d   // FABLE r3 감독: 2주부터 1~5일이 무피해 → 조금 단단하게
  const scout = (G.day >= 4 || (G.week || 1) >= 2) && G.scoutN <= 2 && !d.boss ? DATA.hpMult(Math.max(1, Math.min(hd - 2, 3))) / DATA.hpMult(hd) : 1;   /* FABLE r5 손맛: 2주차는 첫날부터, 선발대 체력은 3일 수준까지 (7일 첫 처치 26~44초 → 15초 목표) */   // FABLE r3 손맛: 4일부터 첫 두 명은 선발대 (12~18초에 첫 처치)
  const m = scout * DATA.hpMult(hd) * ((G.week || 1) === 1 && G.day >= 2 && G.day <= 6 ? (G.day <= 3 ? 1.08 : 1.1) * (G.day >= 3 && G.day <= 5 ? 1.1 : 1) : 1);   /* FABLE r1 감독: 1주 3~5일 ×1.10 (배울 구간) */   /* final2v #2: 1~3일도 조금 */   /* final2 #2: 1주 4~6일 조금 단단하게 */
  const hp = Math.round((d.boss ? d.hp : d.hp * m * 1.03) * (G.hm ? G.hm.hp : 1) * (G.fearT === G.day && !d.boss ? 0.85 : 1));
  const h = { type, s: 0, hp, maxHp: hp, slowT: 0, slow: 0, atkCd: 0.5, healCd: 1, moving: true, dir: 1, bob: Math.random() * 6, sv: d.boss ? 1 : 0.93 + Math.random() * 0.14, vs: d.boss ? 1 : 0.94 + Math.random() * 0.12, dead: false, bubble: null, hurt: 0 };
  h.scout = scout < 1;   // FABLE r4 손맛: 선발대는 정예가 되지 않는다
  if (Math.random() < (d.boss ? 1 : 0.45)) h.bubble = { text: pick(DATA.lines[type]), t: 2.5 };
  if (d.dodge) h.dodge = d.dodge;
  G.heroes.push(h); if (!d.boss) maybeElite(h);
  if (d.boss) { fxTrauma(0.2);   /* TRANS ★: 쿵은 1층에 들어설 때 한 번만 */ G.bossIntro = { t: 2.2, h, wait: true }; G.freeze = 1.0; toast('⚔ 「새벽의 용사」 등장!', 3); G.lordBubble = { text: '…저건 좀 크잖아. 아, 아니, 기다리고 있었다!', t: 3.5 }; }
}

// ---------- 갱신 ----------
// FUN-c1 #4·#6: 처치마다 — 발구르기 충전(12명에 1, 최대 2), 「피의 수확」 축복은 HP +1 (하루 3번)
function onKill(h) { G.lordGlee = 0.5;   /* FABLE r5 게임: 처치마다 마왕이 어깨를 들썩인다 */
  { const st = runStat(); if (h && h.elite) st.elite++; if (h && DATA.heroes[h.type] && DATA.heroes[h.type].boss) st.boss++; }   // 기록용
  if (G.hurry && h) { const b = Math.ceil((DATA.heroes[h.type].reward || 0) * 0.15); if (b) { G.gold += b; G.hurryGold = (G.hurryGold || 0) + b; } addScore(2); }
  G.stompK = (G.stompK || 0) + 1;
  if (G.stompK >= 12) { G.stompK = 0; if ((G.stompCh || 0) < (G.stompMax || 2)) { G.stompCh = (G.stompCh || 0) + 1; G.stompReady = true; floatText(1180, 380, '발구르기 충전!', '#ffb070'); sfx('upgrade'); } }
  if (G.up && G.up.harvest && (G.harvestN || 0) < 3 && G.lordHp < G.up.lordMax) { G.harvestN = (G.harvestN || 0) + 1; G.lordHp++; floatText(1160, 410, '+1 HP', '#ff8080'); }
}
// FUN-c1 #7: 앞당기기 — 남은 용사를 한꺼번에 불러낸다. 그날 남은 처치는 골드 +15%
const HURRY_BTN = { x: 1060, y: 50, w: 170, h: 28 };
function touchUI() {   // final2 #4: 폰 채우기 모드면 누르는 판을 키운다 (화면 26px 이상)
  const f = typeof VIEW !== 'undefined' && VIEW.fill;
  Object.assign(HURRY_BTN, f ? { x: 1040, y: 52, w: 200, h: 78 } : { x: 1060, y: 50, w: 170, h: 28 });
  Object.assign(UI.goreBtn, f ? { x: 878, y: 2, w: 120, h: 60 } : { x: 878, y: 8, w: 104, h: 26 });
  Object.assign(UI.stompBtn, f ? { x: 1094, y: 628, w: 90, h: 84 } : { x: 1108, y: 628, w: 84, h: 84 });
  Object.assign(UI.speedBtn, f ? { x: 1188, y: 628, w: 80, h: 84 } : { x: 1206, y: 628, w: 62, h: 84 });
  if (typeof LANG_BTN !== 'undefined') Object.assign(LANG_BTN, f ? { x: 1016, y: 544, w: 200, h: 60 } : { x: 1080, y: 672, w: 184, h: 36 });   // final2 #15 · FABLE r3: 기록 버튼 위로
  const tb = !f && typeof TOUCH !== 'undefined' && TOUCH.on;   /* FABLE r7 감독: 화면을 꽉 채우지 않는 태블릿은 타이틀 버튼 셋을 손가락 크기로 */
  if (typeof LITE_BTN !== 'undefined') Object.assign(LITE_BTN, f ? { x: 1016, y: 486, w: 200, h: 52 } : tb ? { x: 24, y: 660, w: 200, h: 48 } : { x: 688, y: 672, w: 184, h: 36 });
  if (tb) { if (typeof LANG_BTN !== 'undefined') Object.assign(LANG_BTN, { x: 1056, y: 660, w: 200, h: 48 }); if (typeof REC_BTN !== 'undefined') Object.assign(REC_BTN, { x: 844, y: 660, w: 200, h: 48 }); return; }
  if (typeof REC_BTN !== 'undefined') Object.assign(REC_BTN, f ? { x: 1016, y: 606, w: 200, h: 60 } : { x: 884, y: 672, w: 184, h: 36 });
}   // fun-c1v #7: 해설 카드(x250~1030) 밑에 깔리지 않게 오른쪽으로
function canHurry() { return G.screen === 'play' && G.phase === 'day' && !G.hurry && G.spawnList.length >= 1 && !G.bellWarn && G.time - (G.dayStartT || 0) > 2; }
function hurryWave() { if (!canHurry()) return false; G.hurry = true; G.hurryGold = 0; G.spawnT = Math.min(G.spawnT, 0.2); toast('⏩ 몰아오기! 남은 ' + G.spawnList.length + '명이 한꺼번에 — 처치 골드 +15%', 2.4); sfx('organ_sting'); fxTrauma(0.2); G.lordBubble = { text: '전부 와라. 한 번에 끝내주마.', t: 2.4 }; return true; }
function bellAt() { return 55 + 5 * Math.min(G.day || 1, 7) + (G.bellLate === G.week ? 15 : 0); }   // FUN-c1 #3: 날마다 새벽 종 (1일 60초 … 7일 90초)
let CUR_SLOT = null;
function slotKill(s, h) {   // 칸별 처치 기록 + 그 칸 위 해골 표식 +1
  if (!s || !s.unit) return; const u = s.unit; u.kills = (u.kills || 0) + 1; u.dayKills = (u.dayKills || 0) + 1;
  const tier = h && (h.elite || (DATA.heroes[h.type] || {}).boss) ? 3 : u.maxHp ? 2 : 1;   // FABLE r3 게임감독: 함정 / 몬스터 / 정예 처치를 크기·색으로 나눈다
  (G.killMarks || (G.killMarks = [])).push({ x: s.x, y: s.y - (s.kind === 'wall' ? 34 : 82), t: 0, tier });
}
function heroesOnFloor(f) { return G.heroes.filter(h => !h.dead && h.floor === f && !h.possessed); }   // FABLE r1 공포: 빙의된 용사는 9초 동안 우리 편 — 함정·몬스터가 노리지 않는다
function allSlots() { return G.risen && G.risen.length ? G.slots.concat(G.risen) : G.slots; }
function monstersOnFloor(f) { return allSlots().filter(s => s.floor === f && s.unit && s.unit.maxHp && !s.unit.dead && !(s.unit.rise > 0)); }

function showImmune(h, src) {
  h.imm = h.imm || {}; if (h.imm[src]) return; h.imm[src] = true;
  floatText(h.x, h.y - DATA.heroes[h.type].h - 30, '면역!', '#a8c8ff');
}
// 국소 정지(hs, 화면 프레임) · 넉백(kb) · 화면 흔들림(trauma) · 전역 정지(gFreeze)
function fxHit(o, frames, kx = 0, ky = 0, kf = 6) {
  if (!o) return;
  if (G.speed === 4) frames = Math.max(2, Math.round(frames / 2));
  const now = performance.now() / 1000;
  if ((o.hsWin == null) || now - o.hsWin > 1) { o.hsWin = now; o.hsUsed = 0; }
  if (frames > 0 && o.hsUsed < 12 && frames > (o.hs || 0)) { o.hsUsed += frames; o.hs = frames; o.hsSim = frames / 60; o.holdX = o.x; o.holdY = o.y; }
  if ((kx || ky) && !(o.kbT > 0 && Math.abs(o.kbx || 0) > Math.abs(kx))) { o.kbx = kx; o.kby = ky; o.kbF = kf; o.kbT = kf; }   /* FABLE r5 손맛: 더 큰 넉백(휘청)이 진행 중이면 덮어쓰지 않는다 */
}
// 짧은 확대 (손맛 감독 V2R1 4순위): k배로 확 다가갔다가 dur초에 걸쳐 풀린다
function fxZoom(k, x, y, dur) { const z = G.zoomFx; if (z && z.k > k && z.t < z.dur * 0.7) return; G.zoomFx = { k, x, y, t: 0, dur }; }   /* FABLE r5 손맛: 더 큰 줌(보스 결정타)이 살아 있으면 작은 줌이 지우지 않는다 */
function fxTrauma(v, big) { const cap = big ? 1 : 0.45, cur = G.trauma || 0; if (cur >= cap) return; G.trauma = Math.min(cap, cur + v * (G.speed === 4 ? 0.8 : 1)); }
function fxGlobal(frames) {
  if (G.speed === 4 && frames < 18) frames = Math.max(2, Math.round(frames / 2));
  if ((G.gfUsed || 0) + frames > 20) return;
  G.gfUsed = (G.gfUsed || 0) + frames; G.gFreeze = Math.max(G.gFreeze || 0, frames);
}
// 매 화면 프레임 한 번 (배속과 무관)
function fxTick(real) {
  G.fxAcc = (G.fxAcc == null ? 0.5 : G.fxAcc) + real * 60; const tk = G.fxTk = Math.floor(G.fxAcc); G.fxAcc -= tk;   /* FABLE r7 손맛: 멈춤·넉백을 그린 프레임 수가 아니라 1/60초 박자로 센다 (20fps 기기에서 보스 처치가 3초 굳던 것, 144Hz에서 너무 짧던 것) */
  const dec = o => { if (o.hs > 0) o.hs = Math.max(0, o.hs - tk); if (o.kbT > 0) o.kbT = Math.max(0, o.kbT - tk); if (o.rise > 0) o.rise = Math.max(0, o.rise - real); };
  G.heroes.forEach(dec); G.corpses.forEach(dec); allSlots().forEach(sl => sl.unit && dec(sl.unit));
  G.trauma = Math.max(0, (G.trauma || 0) - 1.6 * real);
  if (G.zoomFx) { G.zoomFx.t += real; if (G.zoomFx.t >= G.zoomFx.dur) G.zoomFx = null; }   // FABLE r2 손맛: 줌은 화면 시계로 (멈춤·느림·배속과 무관하게 같은 박자)
  if (G.whiteF > 0) G.whiteF = Math.max(0, G.whiteF - tk);
  if (G.filmT > 0) G.filmT = Math.max(0, G.filmT - real);
  G.gfClock = (G.gfClock || 0) + real; if (G.gfClock >= 1) { G.gfClock = 0; G.gfUsed = 0; }
}
const kbOff = o => (o.kbT > 0 ? { x: o.kbx * (o.kbT / o.kbF) ** 2, y: o.kby * (o.kbT / o.kbF) ** 2 } : { x: 0, y: 0 });
function resistOf(h, src) { const r = DATA.heroes[h.type].resist; return r && r[src] != null ? r[src] : 1; }
function damageHero(h, dmg, src, fx) {
  if (DATA.heroes[h.type].boss && !G.spawnList.length && !G.heroes.some(o => o !== h && !o.dead)) { dmg *= 1.5; if (!G.bossAloneCh) { G.bossAloneCh = true; G.stompCh = (G.stompCh || 0) + 1;   /* fun-c2v: 가득 차 있어도 버리지 않는다 */ G.stompReady = true; floatText(h.x, h.y - 140, '홀로 남은 용사 — 발구르기 +1', '#ffb0a0'); } }   // fun-c2 #5: 보스 혼자 60초 → 빨리
  if (src === 'fire' && typeof affixOn === 'function' && affixOn('torch') && G.heroes.some(t => t.type === 'torchbearer' && !t.dead && t.floor === h.floor && Math.abs(t.x - h.x) < 90)) dmg *= 0.5;   // AAA-c2 #7 횃불 행렬
  if (h.dead) return; if (h.possessed && src !== 'ghost' && src !== 'ally') return; if (h.possessed && src === 'ally' && !h.ash) dmg = Math.min(dmg, h.hp - 1);   /* FABLE r2 공포: 빙의는 9초를 반드시 채운다 */ SFX_POS = { x: h.x, f: h.floor }; h.hitAt = G.time;
  if (G.up && G.up.captor && G.prisoners && G.prisoners.length && /^(spike|fire|crossbow|eye)$/.test(src)) dmg *= 1 + 0.08 * G.prisoners.length;
  if (G.up && G.up.spikeStun && src === 'spike' && !DATA.heroes[h.type].boss) h.stunT = Math.max(h.stunT || 0, 0.5);
  const isBoss = DATA.heroes[h.type].boss;
  if (src && h.dodge > 0 && (src === 'spike' || src === 'fire' || src === 'crossbow')) { h.dodge--; floatText(h.x, h.y - DATA.heroes[h.type].h - 30, '회피!', '#c8b8ff'); h.jumpT = 0.3; return; }   // 도적: 첫 함정은 피한다
  if (src === 'crossbow' || src === 'eye') { const sb = G.heroes.find(o => o !== h && !o.dead && o.type === 'shieldbearer' && o.floor === h.floor && o.s > h.s && o.s - h.s < 80); if (sb) { dmg *= DATA.heroes.shieldbearer.cover; if ((h.resT || 0) <= 0) { h.resT = 1.2; floatText(h.x, h.y - DATA.heroes[h.type].h - 30, '방패 뒤!', '#a8c8ff'); } } }   // 방패병: 바로 뒤 동료도 가린다
  if (src) { const r = resistOf(h, src); if (r === 0) return; dmg *= r; if (r < 1 && (h.resT || 0) <= 0) { h.resT = 1.2; floatText(h.x, h.y - DATA.heroes[h.type].h - 30, '갑옷!', '#a8c8ff'); } }
  if (G.hm) dmg *= G.hm.armor;
  h.hp -= dmg;
  if (!h.staggered && h.hp > 0 && h.hp < h.maxHp * 0.5 && !h.possessed) { h.staggered = true; if (G.time - (G.lastStagger || -9) > 2) { G.lastStagger = G.time; fxHit(h, G.speed === 4 ? 8 : 6, -(h.dir || 1) * 12, 0, 8); sfx('hit_bone', { x: h.x, f: h.floor }); } }   // FABLE r3 손맛: 체력이 반 아래로 처음 떨어지면 휘청 (처치 전에도 볼거리)
  const flashGap = src === 'fire' ? 0.5 : isBoss ? 0.5 : 0.4;
  if ((h.flashCd || 0) <= 0) { h.hurt = 0.12; h.flashCd = flashGap; }
  if (fx && h.hp > 0) goreOnHit(h, fx);
  if (fx && h.hp > 0) {
    if (!isBoss || (h.bossFxT || 0) <= G.time) { fxHit(h, isBoss ? Math.min(4, fx.hs || 0) : (fx.hs || 0), isBoss ? (fx.kx || 0) * 0.25 : fx.kx, isBoss ? 0 : fx.ky, fx.kf); if (fx.tr) fxTrauma(isBoss ? 0.08 : fx.tr); if (isBoss) h.bossFxT = G.time + 0.5; }
    if (fx.attacker) fxHit(fx.attacker, fx.ahs != null ? fx.ahs : (fx.hs || 0));
  }
  if (h.hp <= 0) {
    h.dead = true;
    const d = DATA.heroes[h.type];
    const P = DATA.prison;
    const byMonster = fx && fx.attacker && fx.attacker.maxHp;
    if (byMonster && !d.boss && G.prisoners.length + G.captures.length < P.max && Math.random() < P.chance) {
      G.captures.push({ type: h.type, x: h.x, y: h.y, dir: h.dir, h: d.h, t: 0, seat: G.prisoners.length + G.captures.length });
      G.gold += d.reward * (h.elite ? 3 : 1); G.kills++; onKill(h); addScore(d.boss ? 300 : h.elite ? 40 : 10); sfx('coin');
      if (CUR_SLOT) slotKill(CUR_SLOT, h); G.quietT = 0; G.quietGhost = false; if (!G.dayFirstKill) { G.dayFirstKill = true; fxGlobal(5); fxZoom(1.06, h.x, h.y - 40, 0.4); }   // FABLE r3 손맛: 생포에도 박자 (처치 기록·멈춤·흔들림·소리)
      if (fx && fx.attacker) fxHit(fx.attacker, 8); fxTrauma(0.25); sfx('kill_crack', { x: h.x, f: h.floor });   // FABLE r4 손맛: 멈춤은 남는 쪽(몬스터)에, 감옥 소리는 떨어질 때 한 번
      if (d.reward) floatText(h.x, h.y - 70, '+' + d.reward + 'G', '#ffd36b');
      return;
    }
    const away = fx && fx.kx ? Math.sign(fx.kx) : -h.dir;
    const corpse = { type: h.type, x: h.x, y: h.y, dir: h.dir, h: d.h, t: 0, floor: h.floor, vs: h.vs, rim: h.elite && h.elite.col };
    const byMon = !!(fx && fx.attacker), tier = h.elite ? 2 : byMon ? 1 : 0;   // FABLE r1 손맛: 처치 3단 (함정 / 몬스터 / 정예)
    if (src !== 'ghost' && src !== 'ally' && CUR_SLOT) slotKill(CUR_SLOT, h);
    fxHit(corpse, [6, 8, 12][tier], away * [16, 24, 36][tier], 0, 10); corpse.holdX = h.x; corpse.holdY = h.y;
    if (h.ash) {} else if (!goreOnKill(h, fx, d)) G.corpses.push(corpse);   // FABLE r2: 재가 된 용사는 시체를 남기지 않는다
    if (fx && fx.attacker) fxHit(fx.attacker, 8);
    if (d.boss) G.bossFallAt = performance.now(); else { sfx(['kill_trap', 'kill_mon', 'kill_elite'][tier], { x: h.x, f: h.floor }); if (tier) sfx(tier === 2 ? 'kill_sting' : 'kill_crack', { x: h.x, f: h.floor }); if (tier === 2 && !G.eliteSaid) { G.eliteSaid = true; G.later.push({ t: 0.5, fn: () => playVoice('nar_elite') }); } }   // FABLE r3 소리: 처치 등급별 소리, 처치마다 두 번 울리던 coin 삭제
    G.quietT = 0; G.quietGhost = false; if (!G.dayFirstKill) { G.dayFirstKill = true; fxGlobal(5); fxZoom(1.06, h.x, h.y - 40, 0.4); }   // FABLE r2 손맛: 그날 첫 처치는 크게
    if (!G.firstKillSaid) { G.firstKillSaid = true; playVoice('nar_firstkill'); }
    if (d.boss) { fxGlobal(18); G.slowF = 30; fxTrauma(0.8, true); G.whiteF = 3; G.bossKillAt = { x: h.x, y: h.y - 50 }; fxZoom(1.15, h.x, h.y - 50, 1.1); sfx('boss_fall'); } else { const tier2 = h.elite ? 2 : fx && fx.attacker ? 1 : 0; fxTrauma([0.2, 0.25, 0.35][tier2]); if (tier2 === 2) fxGlobal(3); }
    G.gold += d.reward * (h.elite ? 3 : 1); G.kills++; onKill(h); addScore(d.boss ? 300 : h.elite ? 40 : 10);
    sfx('hero_die'); burst(h.x, h.y - 30, '#ffe9a8', 16, 150);
    if (Math.random() < 0.3) playVoice(dieKey());
    if (d.reward) floatText(h.x, h.y - 70, '+' + d.reward + 'G', '#ffd36b');
    if (Math.random() < 0.5 || d.boss) G.texts.push({ x: h.x, y: h.y - 95, msg: d.boss ? '이럴 수가… 새벽이…!' : pick(DATA.lines.die), color: '#e8e8ff', t: 1.8, bubble: true });
    sfx('coin');
  }
}

function update(dt) {
  { const tgt = G.screen === 'play' && G.phase === 'day' ? 1 : 0, rd = G.realDt || 1 / 60; G.dockK = (G.dockK || 0) + (tgt - (G.dockK || 0)) * Math.min(1, rd * 7); if (Math.abs(tgt - G.dockK) < 0.002) G.dockK = tgt; }   // 사용자: 낮엔 상점이 숨고 던전이 커진다
  SFX_POS = null;
  updateGore(dt);
  G.time += dt;
  if (G.later && G.later.length) { for (const L of G.later) L.t -= dt; const due = G.later.filter(L => L.t <= 0); G.later = G.later.filter(L => L.t > 0); for (const L of due) try { L.fn(); } catch (e) {} }   // TRANS: 전환 정보를 계단식으로
  if (G.toast && !(typeof cardShown === 'function' && cardShown())) { G.toast.t -= dt; if (G.toast.t <= 0) G.toast = null; }
  if (G.startLock > 0) G.startLock -= dt;
  if (G.lordBubbleIn > 0) { G.lordBubbleIn -= dt; if (G.lordBubbleIn <= 0 && G.lordBubbleLater) { G.lordBubble = G.lordBubbleLater; G.lordBubbleLater = null; } }
  if (G.lordBubble) { G.lordBubble.t -= dt; if (G.lordBubble.t <= 0) G.lordBubble = null; }
  G.lordHit = Math.max(0, G.lordHit - dt);

  if (G.stompWind) { G.stompWind.t -= dt; if (G.stompWind.t <= 0) { const f = G.stompWind.floor; G.stompWind = null; stompImpact(f); } }
  if (G.lordStomp > 0) G.lordStomp -= dt;
  if (G.stompFx) { G.stompFx.t -= dt; if (G.stompFx.t <= 0) G.stompFx = null; }
  for (const p of G.parts) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  G.parts = G.parts.filter(p => p.t > 0);
  for (const t of G.texts) { t.t -= dt; t.y -= (t.bubble ? 8 : 30) * dt; }
  G.texts = G.texts.filter(t => t.t > 0);
  G.slots.forEach(s => { const u = s.unit; if (u) { u.anim += dt; u.pop = Math.max(0, u.pop - dt); u.strike = Math.max(0, (u.strike || 0) - dt); u.recoil = Math.max(0, (u.recoil || 0) - dt); u.flare = Math.max(0, (u.flare || 0) - dt); u.recoil2 = Math.max(0, (u.recoil2 || 0) - dt); u.flare2 = Math.max(0, (u.flare2 || 0) - dt); if (u.lash) { u.lash.t -= dt; if (u.lash.t <= 0) u.lash = null; } } });
  if (G.boneFx) { for (const b of G.boneFx) b.t += dt; G.boneFx = G.boneFx.filter(b => b.t < b.dur + 0.25); }
  G.phaseT = Math.min(1, G.phaseT + dt / 0.8);
  G.endT += dt;
  if (G.phase === 'night') { G.nightT += dt;
    if (G.nightOdd && G.screen !== 'play' && G.nightOdd.at < G.nightT + 3) G.nightOdd.at = G.nightT + 3 + Math.random() * 4;   /* FABLE r7 공포: 갈림길·카드 화면에 가려 그 밤의 횃불 삼킴이 사라지지 않게 */
    if (G.nightOdd && !G.nightOdd.said && G.day >= 5 && G.screen === 'play' && G.nightT > G.nightOdd.at + 1.3 && (!G.lordBubble || G.nightT > G.nightOdd.at + 5)) { G.nightOdd.said = true; if (!G.lordBubble) G.lordBubble = { text: ['…바람이겠지.', '…또 바람이군.', '…바람이 아니군.'][Math.min(G.day, 7) - 5], t: 2.5 }; }
    if (G.nudge && G.nudge.t > 0) G.nudge.t -= dt;
    if (G.nudgeDay !== nightKey()) { G.nudgeDay = nightKey(); G.nudgeN = 0; G.nudgeAt = 8; }
    if (G.nightT > G.nudgeAt && G.nudgeN < 4 && G.screen === 'play' && !G.lordBubble) { G.nudgeAt = G.nightT + 4;   /* FABLE r6 감독: 조건이 풀릴 때까지 밤마다 최대 4번 */   /* FABLE r5 감독: 칸이 찼거나 금화가 남으면 가장 싼 강화로 이끈다 (밤마다 한 번) */
      const mx = (G.week || 1) < 2 ? 3 : DATA.maxLv; let best = null, bc = 1e9;
      for (const s of G.slots) { const u = s.unit; if (!u || u.dead || u.lv >= mx) continue; const c = DATA.upgradeCost(shopItem(u.type).cost, u.lv); if (c < bc) { bc = c; best = s; } }
      if (best && G.gold >= bc && (slotsUsed() >= slotCap() || G.gold >= bc * 2)) { G.nudge = { slot: best, t: 6 }; G.nudgeN++; G.nudgeAt = G.nightT + 14; if (G.nudgeN === 1) G.lordBubble = { text: '남은 금화로 벼려라.', t: 3 }; } } }
  G.lectureT = Math.max(0, G.lectureT - dt);
  G.creepFade = Math.min(1, G.creepFade + dt / 2.5);
  updatePrison(dt); updateHorror(dt);
  for (const c of G.corpses) c.t += dt;
  G.corpses = G.corpses.filter(c => c.t < 2.6);
  for (const sl of allSlots()) if (sl.unit && sl.unit.dead) {
    const u = sl.unit; u.deadT = (u.deadT || 0) + dt;
    const R = DATA.monsterRules.skeletonRevive;
    if (u.type === 'skeleton' && !u.revived && G.phase === 'day' && u.deadT >= R.t && !(typeof affixOn === 'function' && affixOn('holy'))) {
      u.revived = true; u.dead = false; u.hp = u.maxHp * R.hp; u.deadT = 0; u.rise = 0.5;
      burst(sl.x, sl.y - 20, '#d8d8d8', 14, 120); floatText(sl.x, sl.y - 90, '뼈가 다시 맞춰졌다!', '#e8e8e8'); sfx('mon_die');
    }
  }
  G.endLock = Math.max(0, G.endLock - dt);
  if (G.crossAt != null && G.phase === 'night' && G.screen === 'play') { G.crossAt -= dt; if (G.crossAt <= 0) { G.crossAt = null; maybeCrossroads(); } }
  if (G.screen !== 'play' || G.phase !== 'day') return;
  if (G.freeze > 0) { G.freeze -= dt; return; }

  // 소환
  if (G.spawnList.length) {
    G.spawnT -= dt; G.quietT = (G.quietT || 0) + dt;   // FABLE r2 손맛: 처치 없는 틈
    if (G.quietT > 10 && G.spawnList.length) G.spawnT = Math.min(G.spawnT, 0.5);
    if (G.quietT > 12 && !G.quietGhost) { G.quietGhost = true; const t = AMB(), byF = [0, 1, 2].map(f => G.heroes.filter(h => !h.dead && h.floor === f).length), bf = byF.indexOf(Math.max(...byF)); VEIL_ST.forEach((S, i) => { if (!S.on && MOON_VEILS[i][0] === bf) S.next = Math.min(S.next, t + 1); }); }
    const crowd = G.hurry ? 0 : G.heroes.filter(h => !h.dead && !h.gone && h.floor === 0).length;   // AAA-c1 #2·#3: 입구 층에 9명 넘으면 잠깐 기다린다 (한 덩어리 정체 줄이기)
    if (G.spawnT <= 0 && crowd >= 9 && !G.bellRung && G.dayClock < bellAt() * 0.7 && !DATA.heroes[G.spawnList[0]].boss) G.spawnT = 0.4; if (G.spawnT <= 0 && !G.bellRung && !DATA.heroes[G.spawnList[0]].boss && G.heroes.some(o => !o.dead && o.s < 26)) G.spawnT = 0.1;   /* FABLE r6 게임: 입구 문에 앞사람이 서 있으면 겹쳐 나오지 않는다 */   // 보스는 기다리지 않는다 (29초 묶였다가 종과 함께 달려 즉사하던 것)
    if (G.spawnT <= 0) { spawnHero(G.spawnList.shift()); G.spawnT = G.hurry ? 0.45 : Math.min(G.day <= 3 ? DATA.spawnGapEarly : DATA.spawnGap, Math.max(0.5, (bellAt() * 0.75 - G.dayClock) / Math.max(1, G.spawnList.length))); }   /* 사용자: 다 들어오기도 전에 새벽 종이 울리던 것 — 늦어지면 간격을 좁혀 종의 75% 시점까지는 모두 들어온다 (입구 정체 대기도 70% 뒤엔 없음) */
  }

  if (G.phase === 'day' && G.screen === 'play') { G.dayClock = (G.dayClock || 0) + dt;
    if (G.dayClock >= bellAt() - 10 && !G.bellWarn) { G.bellWarn = true; toast('🔔 10초 뒤 새벽 종 — 남은 용사들이 달려온다! 발구르기를 아껴 뒀다면 지금', 3.2); G.lordBubble = { text: '…저 종은 누가 단 거야?', t: 10 }; sfx('bell_warn'); }   // QA7: 경고 없는 종은 불공평
    crisisSpeed();
    if (G.dayClock >= bellAt() && !G.bellRung) { G.bellRung = true; toast('🔔 새벽 종 — 남은 용사들이 왕좌로 달린다!', 2.6); sfx('bell_toll'); fxTrauma(0.45); fxGlobal(3); if (!G.bellSaid) { G.bellSaid = true; G.later.push({ t: 1.2, fn: () => playVoice('nar_bell') }); } }   /* TRANS: 종이 몸으로 느껴지게 */   // QA6: 2~3주차 샌 용사 0명 → 늘어진 낮을 끝내는 압박
  }
  updateCameos(dt);
  updateHeroes(dt);

  updateMadness(dt);
  // 함정·터렛·몬스터 (+ 닥터가 일으킨 해골병)
  for (const s of allSlots()) {
    const u = s.unit; if (!u) continue; SFX_POS = { x: s.x, f: s.floor }; CUR_SLOT = s;   // FABLE r1 손맛: 누가 죽였는지 칸마다 센다
    if (u.disarmT > 0) { u.disarmT -= dt; if (u.disarmT <= 0) floatText(s.x, s.y - 60, '다시 작동', '#c8b0ff'); continue; }   // 공병이 해체한 함정
    const st = DATA.stat(u.type, u.lv);
    u.cd -= dt; if (u.hurt) u.hurt = Math.max(0, u.hurt - dt);
    const hs = heroesOnFloor(s.floor);
    if (u.type === 'spike') {
      const inR = hs.filter(h => Math.abs(h.x - s.x) < st.range);
      for (const h of inR) if (resistOf(h, 'spike') === 0) { showImmune(h, 'spike'); if (h.jumped !== s.id) { h.jumpT = 0.3; h.jumped = s.id; } }
      const near = inR.filter(h => resistOf(h, 'spike') > 0);
      if (near.length && u.cd <= 0) { u.cd = st.cd; u.pop = 0.35; near.forEach(h => damageHero(h, st.dmg, 'spike', { kind: 'spike', hs: 3, ky: -6, kf: 4, tr: 0.10 })); sfx('spike'); burst(s.x, s.y - 10, '#ff8080', 8, 90); }
    } else if (u.type === 'fire') {
      const near = hs.filter(h => Math.abs(h.x - s.x) < st.range);
      u.active = near.length > 0;
      if (u.active) {
        near.forEach(h => { if (resistOf(h, 'fire') === 0) showImmune(h, 'fire'); damageHero(h, st.dps * dt, 'fire'); });
        if (u.cd <= 0) { u.cd = 0.6; sfx('fire'); }
        if (Math.random() < dt * 30) G.parts.push({ x: s.x + (Math.random() - 0.5) * 50, y: s.y - 10, vx: 0, vy: -140 - Math.random() * 80, t: 0.45, color: Math.random() < 0.5 ? '#ffb030' : '#ff6020', r: 3 + Math.random() * 3, nograv: true });
      }
    } else if (u.type === 'tentacle') {
      updateTentacle(s, u, st, hs, dt);
    } else if (u.type === 'crossbow' || u.type === 'eye') {
      if (u.cd <= 0) {
        let best = null;
        for (const h of hs) if (Math.abs(h.x - s.x) < st.range && (!best || (h.type === 'bard') > (best.type === 'bard') || ((h.type === 'bard') === (best.type === 'bard') && h.s > best.s))) best = h;   // fun-c2 #4: 음유시인을 먼저 쏜다
        if (best) {
          u.cd = st.cd; u.aim = best.x > s.x ? 1 : -1; if (u.type === 'crossbow') u.recoil = 0.16; else u.flare = 0.22;
          if (u.type === 'crossbow' && st.twin) { const ang = best.x > s.x ? 0.3 : Math.PI - 0.3; G.shots.push({ kind: 'arrow', slot: s, x: s.x, y: s.y - 2, target: best, dmg: st.dmg * 0.6, t: 0, spd: 900, ang }, { kind: 'arrow', slot: s, x: s.x, y: s.y + 26, target: best, dmg: st.dmg * 0.6, t: 0, spd: 900, ang, delay: 0.13, twin2: u }); sfx('arrow'); }
          else if (u.type === 'crossbow') { G.shots.push({ kind: 'arrow', slot: s, x: s.x, y: s.y, target: best, dmg: st.dmg, t: 0, spd: 900, ang: best.x > s.x ? 0.3 : Math.PI - 0.3 }); sfx('arrow'); }
          else { G.shots.push({ kind: 'beam', x: s.x, y: s.y, tx: best.x, ty: best.y - 40, t: 0, dur: 0.22 }); damageHero(best, st.dmg, 'eye', { kind: 'eye' }); if (!DATA.heroes[best.type].noSlow) { best.slowT = st.slowT; best.slow = st.slow; } sfx('zap');
            if (st.twin) { const o = hs.find(h => h !== best && !h.dead && Math.abs(h.x - s.x) < st.range) || best; u.flare2 = 0.22;   // 3강: 작은 눈 2개가 다른 용사를 노린다
              for (const sd of [-1, 1]) G.shots.push({ kind: 'beam', small: true, x: s.x + sd * 26, y: s.y - 16, tx: o.x, ty: o.y - 40, t: 0, dur: 0.18 });
              damageHero(o, st.dmg * 0.35, 'eye', { kind: 'eye' }); if (!DATA.heroes[o.type].noSlow) { o.slowT = Math.max(o.slowT || 0, st.slowT); o.slow = st.slow; } } }
        }
      }
    } else if (u.maxHp && !u.dead) {
      if (st.king && boneKing(s, u, st, hs, dt)) continue;   // 뼈의 집행자: 기술을 쓰는 동안엔 주먹질 안 함
      const golem = u.type === 'golem';
      if (u.cd <= 0 && u.wind == null) {
        const tgt = hs.find(h => Math.abs(h.x - s.x) < (u.type === 'golem' ? 84 : 72));
        if (tgt) { u.cd = st.cd; u.wind = 0; u.windDur = golem ? 0.36 : 0.18; u.tgt = tgt; u.x = s.x; }
      }
      if (u.wind != null) {
        u.wind += dt;
        if (u.wind >= u.windDur) {
          u.wind = null; u.strike = 0.28;
          const tgt = u.tgt && !u.tgt.dead && Math.abs(u.tgt.x - s.x) < 92 ? u.tgt : hs.find(h => Math.abs(h.x - s.x) < (u.type === 'golem' ? 84 : 72));
          if (!tgt) { sfx('click'); } else {
          const push = Math.sign(tgt.x - s.x) || -FLOOR_DIR[s.floor];
          damageHero(tgt, st.dmg, null, golem ? { kind: 'crush', hs: 8, ahs: 6, kx: 24 * push, kf: 8, tr: 0.30, attacker: u } : { kind: 'bone', hs: 4, kx: 8 * push, kf: 6, tr: 0.10, attacker: u });
          if (golem) { sfx('hit_heavy'); sfx('hit_metal', { x: tgt.x }); burst(tgt.x, tgt.y - 4, '#8a7a6a', 12, 120); } else { sfx('hit_metal', { x: tgt.x }); }
          burst(tgt.x, tgt.y - 40, '#fff', 5, 90);
          if (golem) for (let k = 0; k < 10; k++) G.parts.push({ x: s.x - FLOOR_DIR[s.floor] * 30 + (Math.random() - 0.5) * 40, y: s.y - 2, vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 90, t: 0.5, color: '#6a5a4a', r: 2 + Math.random() * 2 });
          }
        }
      }
    }
  }

  // 투사체
  SFX_POS = null; CUR_SLOT = null;
  for (const sh of G.shots) { CUR_SLOT = sh.slot || null;
    if (sh.delay > 0) { sh.delay -= dt; if (sh.delay <= 0 && sh.twin2) sh.twin2.recoil2 = 0.16; continue; }   // 석궁 2번째 화살
    sh.t += dt;
    if (sh.kind === 'arrow' || sh.kind === 'scalpel') {
      const tg = sh.target; const tx = tg.x, ty = tg.y - 38;
      const dx = tx - sh.x, dy = ty - sh.y, dist = Math.hypot(dx, dy);
      if (tg.dead) { sh.done = true; continue; }
      if (dist < 14 && sh.kind === 'scalpel') { damageHero(tg, sh.dmg, null, { kind: 'slice', hs: 3, tr: 0.08 }); sh.done = true; burst(tx, ty, '#b0ffc8', 6, 80); if (!tg.dead) startMadness(tg); continue; }
      if (dist < 14) { sfx('arrow_hit', { x: tx, f: tg.floor }); damageHero(tg, sh.dmg, 'crossbow', { kind: 'arrow', hs: 2, kx: 6 * Math.sign(dx || 1), kf: 6, tr: 0.05 }); sh.done = true; burst(tx, ty, '#ccc', 4, 70); }
      else { const v = sh.spd * dt; sh.x += dx / dist * v; sh.y += dy / dist * v; sh.ang = Math.atan2(dy, dx); }
    } else if (sh.t >= sh.dur) sh.done = true;
  }
  CUR_SLOT = null; G.shots = G.shots.filter(s => !s.done);
  G.heroes = G.heroes.filter(h => !h.dead);

  // 승패
  // 새벽의 용사가 왕좌에 닿으면 HP와 상관없이 패배
  if (G.bossReached || G.lordHp <= 0) { endGame('defeat', G.bossReached ? 'boss' : 'hp'); return; }
  if (!G.spawnList.length && !G.heroes.length) {   // TRANS(협의체) ★: 마지막 처치의 여운 — 바로 넘기지 않고 보통 0.9초, 보스 날 1.6초
    if (G.endHold == null) { G.endHold = G.day >= DATA.days ? 1.6 : 0.9; G.slowF = Math.max(G.slowF || 0, 18); if (G.day < DATA.days) G.texts.push({ x: 640, y: 230, msg: '— 낮을 버텼다 —', color: '#ffd36b', t: 1.3 }); }
    G.endHold -= dt;
    if (G.endHold <= 0) { G.endHold = null; if (G.day >= DATA.days) weekClear();   // 사용자 D-41: 7일씩 계속 반복
      else { addScore(50); startNight(); } }
  }
}


// QA4: 예보와 실제 낮이 같은 함수로 (2주차부터 예보가 1주차 표를 그리던 버그). 2주차부터는 날마다 다른 구성 순서, 하루 +4명씩
/* 사용자: 해골병 5강 = 「뼈의 집행자」 — 빔(한 줄 관통), 뼈 감옥(붙잡기), 중력 손짓(띄웠다 내리꽂기). 오리지널 디자인. */
function boneKing(s, u, st, hs, dt) {
  const R = DATA.monsterRules.boneKing;
  u.bkBeam = (u.bkBeam == null ? 2 : u.bkBeam) - dt; u.bkPri = (u.bkPri == null ? 1 : u.bkPri) - dt; u.bkGrav = (u.bkGrav == null ? 3.5 : u.bkGrav) - dt;
  if (u.cast) {
    const c = u.cast; c.t += dt;
    if (c.kind === 'beam' && !c.done && c.t >= R.beam.charge) {
      c.done = true; u.strike = 0.28;
      for (const h of heroesOnFloor(s.floor)) if (!h.dead && (h.x - s.x) * c.dir > 0 && Math.abs(h.x - s.x) < R.beam.len) damageHero(h, st.dmg * R.beam.mul, null, { kind: 'eye', hs: 4, kx: 10 * c.dir, kf: 6, tr: 0.12 });
      sfx('zap'); sfx('hit_heavy'); fxTrauma(0.22);
    }
    if (c.kind === 'grav' && !c.done && c.t >= R.grav.lift) {
      c.done = true; u.strike = 0.28;
      for (const h of c.hs) if (!h.dead) { const boss = DATA.heroes[h.type].boss; damageHero(h, st.dmg * R.grav.mul, null, { kind: 'crush', hs: 6, tr: 0.2 }); h.stunT = Math.max(h.stunT || 0, boss ? R.grav.bossStun : R.grav.stun); burst(h.x, h.y - 4, '#8a7a6a', 10, 120); }
      sfx('hit_heavy'); fxTrauma(0.3);
    }
    if (c.t >= c.end) u.cast = null;
    return true;
  }
  const live = hs.filter(h => !h.dead && !h.grabbedBy);
  if (!live.length) return false;
  if (u.bkGrav <= 0) {   // 가까이 둘 이상이면 손을 휘둘러 띄운다 (혼자면 3초 더 기다렸다가)
    const near = live.filter(h => Math.abs(h.x - s.x) < R.grav.range);
    if (near.length >= 2 || (near.length && u.bkGrav < -3)) {
      u.bkGrav = R.grav.cd; u.cast = { kind: 'grav', t: 0, end: R.grav.lift + 0.3, hs: near, done: false, dir: Math.sign(near[0].x - s.x) || 1 };
      for (const h of near) { h.gravAt = G.time; h.gravDur = R.grav.lift; h.stunT = Math.max(h.stunT || 0, R.grav.lift); }
      floatText(s.x, s.y - 140, '추락!', '#c890ff'); sfx('tentacle_slither'); return true;
    }
  }
  if (u.bkBeam <= 0) {   // 용사가 더 많은 쪽으로 빔
    const L = live.filter(h => h.x < s.x && s.x - h.x < R.beam.len).length, Rn = live.filter(h => h.x > s.x && h.x - s.x < R.beam.len).length;
    if (L + Rn) { u.bkBeam = R.beam.cd; u.cast = { kind: 'beam', t: 0, end: R.beam.charge + R.beam.fire, dir: Rn >= L ? 1 : -1, done: false }; u.aim = u.cast.dir; sfx('upgrade'); return true; }
  }
  if (u.bkPri <= 0) {   // 가장 먼 용사를 뼈로 붙잡는다
    const far = live.filter(h => Math.abs(h.x - s.x) < R.prison.range && !(h.stunT > 0.3)).sort((a, b) => Math.abs(b.x - s.x) - Math.abs(a.x - s.x))[0];
    if (far) {
      const boss = DATA.heroes[far.type].boss, hold = boss ? R.prison.bossHold : R.prison.hold;
      u.bkPri = R.prison.cd; far.stunT = Math.max(far.stunT || 0, hold);
      damageHero(far, st.dmg * R.prison.mul, null, { kind: 'bone', hs: 3, tr: 0.08 });
      (G.boneFx || (G.boneFx = [])).push({ x: far.x, y: far.y, h: far, t: 0, dur: hold });
      floatText(far.x, far.y - DATA.heroes[far.type].h - 40, '뼈 감옥!', '#e8e0d0'); sfx('cage_slam');
      u.cast = { kind: 'point', t: 0, end: 0.3, dir: Math.sign(far.x - s.x) || 1 }; return true;
    }
  }
  return false;
}
function affixSub(L) {   // 주 효과: 4명마다 횃불잡이, 5명마다 방패병
  if (typeof affixOn !== 'function') return L;
  if (affixOn('torch') && DATA.heroReady('torchbearer')) for (let i = 3; i < L.length; i += 4) if (!DATA.heroes[L[i]].boss) L[i] = 'torchbearer';
  if (affixOn('iron') && DATA.heroReady('shieldbearer')) for (let i = 4; i < L.length; i += 5) if (!DATA.heroes[L[i]].boss) L[i] = 'shieldbearer';
  return L;
}
function dayPlan(day, wk) {
  wk = wk || 1;
  const wd = wk > 1 ? (day >= DATA.days ? DATA.days : 2 + ((day - 1 + (wk - 1) * 3) % (DATA.days - 2))) : day;
  const ws = G.seed + (wk - 1) * 7919 + (wk > 1 ? day * 131 : 0);
  const list = DATA.wave(wd, ws, wk, day).filter(t => t !== 'champion');
  const base = list.length; for (let i = 0; i < (wk - 1) * 4; i++) list.push(list[i % base]);
  if (wk === 1 && day >= DATA.days) { const cut = Math.floor(list.length * 0.15); list.splice(list.length - cut, cut); }   // FABLE r1 감독: 1주 7일(보스 날) 인원 −15% — 한 번에 무너지지 않게
  if (wk >= 2 && day >= 3 && day < DATA.days) { const min = 18 + 2 * day; for (let i = 0; list.length < min; i++) list.push(list[i % base]); }   // FABLE r2 감독: 2주부터 가운데(3~6일)가 꺼지지 않게 인원 하한 18+2×일 (1~2일 +25%는 뺌)
  affixSub(list);   // final #15: 예보에도 주 효과 대체가 보이게 (startDay와 같은 목록)
  return { wd, ws, list, theme: DATA.waveTheme(wd, ws, wk, day) };
}
