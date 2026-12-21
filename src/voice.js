// voice: 영어 음성 + 한국어 자막 + 흑백 무성영화식 자막 카드(나레이션). docs/voices.md 표 그대로
'use strict';
// 키 → [한국어 자막, 영어 원문, 우선순위(높을수록 먼저)]
// FABLE r5 소리: 음성도 천장(−1 dBFS)을 지난다. 폰은 그대로 둔다 (아이폰에서 소리가 끊기던 일이 있어 안전하게)
function voiceWire(a, key) { const ac = typeof AUD !== 'undefined' && AUD.ac; if (!ac || a.__wired || !AUD.master || location.protocol === 'file:' || 'ontouchstart' in window || navigator.maxTouchPoints > 0) return; try { const s = ac.createMediaElementSource(a), g = ac.createGain(); g.gain.value = key.startsWith('nar') ? 1.0 : 0.85; s.connect(g); g.connect(AUD.master); a.__wired = true; } catch (e) {} }
const VOICE = {
  narb_day1: ['다시 옵니다… 배우질 않는군요… 그렇죠?', 'Again they come... they never learn... do they?', 3],
  narb_day2: ['둘째 새벽… 벽이 그들의 비명을 기억합니다.', 'The second dawn... the walls remember their screams.', 3],
  narb_day3: ['오늘은 낯선 것이 섞여 있습니다… 조심하시길.', 'Something new walks among them today... careful now.', 3],
  narb_day4: ['한 주의 절반… 지하실이 붐비기 시작합니다.', 'Halfway through the week... the cellar is getting crowded.', 3],
  narb_day5: ['용사들은 영광을 노래합니다… 달콤하지요… 짧고요.', 'The heroes sing of glory... how sweet... how brief.', 3],
  narb_day6: ['하룻밤만 더… 왕좌가 굶주려 갑니다.', 'One more night... the throne grows hungry.', 3],
  narb_day7: ['챔피언이 돌아옵니다… 더 강하게… 당신도 그래야겠지요.', 'The champion returns... stronger... and so must you be.', 3],
  nar_possess: ['무언가가… 그의 안으로 들어갔습니다… 몹시… 배가 고프군요.', 'Something... has slipped inside him... and it is... so very hungry.', 2],
  nar_elite: ['그토록 큰 이름에… 이토록 작은… 무덤.', 'Such a great name... such a small... grave.', 2],
  nar_bell: ['종이… 울립니다… 이제… 그들이 달립니다.', 'The bell... tolls... and now... they run.', 2],
  nar_firstkill: ['첫 번째가 쓰러집니다… 던전이… 입맛을 다십니다.', 'The first one falls... the dungeon... licks its lips.', 2],
  nar_bossarrive: ['보십시오… 새벽의 용사가… 도착했습니다!', 'Behold... the Hero of Dawn... has arrived!', 4],
  nar_throne: ['왕좌가 흔들립니다… 이것이… 끝일까요?', 'The throne trembles... is this... the end?', 4],
  nar_gore: ['눈을 돌리십시오… 신사 숙녀 여러분.', 'Avert your eyes... ladies and gentlemen.', 2],
  nar_stomp: ['주인님께서… 화가 나셨습니다!', 'The master... loses his temper!', 2],
  nar_capture: ['지하실에… 손님이 또 하나.', 'Another guest... for the cellar.', 2],
  nar_day1: ['자, 이제… 첫 새벽이 밝습니다… 용사들이 성문으로 다가옵니다… 마왕은… 준비가 되었을까요?', 'And now... the first dawn breaks... the heroes approach the gate... Is the Demon Lord... ready?', 3],
  nar_day2: ['둘째 새벽… 보물 소문이 퍼지고… 계단에 발소리가 늘어납니다… 그는… 얼마나 버틸까요?', 'The second dawn... word of treasure spreads... more footsteps on the stairs... How long... can he hold?', 3],
  nar_day3: ['자, 이제… 셋째 새벽… 용사들이 문턱을 넘습니다… 마왕은… 살아남을 것인가?', 'And now... on the third dawn... the heroes cross the threshold... Will the Demon Lord... survive?', 3],
  nar_day4: ['넷째 날… 횃불이 떨리고… 침입자들은 더 대담해집니다… 이번엔… 누가 쓰러질까요?', 'Day four... the torches tremble... the intruders grow bolder... Who will fall... this time?', 3],
  nar_day5: ['다섯째 새벽… 전쟁의 종이 울리고… 그래도 그들은 옵니다… 끝이… 없는 걸까요?', 'The fifth dawn... the war bells ring... and still they come... Is there no end... to them?', 3],
  nar_day6: ['여섯째 새벽… 하루만 더… 단 하루… 하지만 그게… 그의 마지막 날이 될까요?', 'The sixth dawn... one more day... just one... But will it be... his last?', 3],
  nar_day7: ['자, 이제… 일곱째 새벽… 새벽의 용사가 내려옵니다… 조심하십시오… 그는 왕좌를 노립니다!', 'And now... the seventh dawn... the Hero of Dawn descends... Beware... he comes for the throne!', 3],
  nar_victory: ['칠 일… 칠 밤… 마왕은 아직 서 있습니다… 끝… 일까요?', 'Seven days... seven nights... and the Demon Lord still stands... The End... or is it?', 4],
  nar_defeat_boss: ['새벽의 용사가… 왕좌에 앉았습니다… 이제 어둠은… 숨을 곳이 없군요.', 'The Hero of Dawn... sits upon the throne... and the dark... has nowhere left to hide.', 4],
  nar_defeat_hp: ['상처 하나가 많았습니다… 이 집의 주인은… 발부터 실려 나갑니다.', 'One wound too many... the master of the house... is carried out... feet first.', 4],
  nar_defeat_2: ['촛불이 꺼집니다… 하나씩… 다시… 켜 볼까요?', 'The candles go out... one by one... Shall we... light them again?', 4],
  nar_defeat: ['그리하여… 마왕은 쓰러졌습니다… 전당은 고요합니다… 아니면 그는… 다시 일어설까요?', 'And so... the Demon Lord has fallen... his halls are silent... Or will he... rise again?', 4],
  lord_stomp: ['…아야. 다 계획대로다.', '...Ow. All... according to plan.', 2],
  champ_1: ['새벽이 왔다, 마왕!', 'Dawn has come, Demon Lord!', 2], champ_2: ['일곱 번째 아침이다!', 'This is the seventh morning!', 2],
  doctor_1: ['안개가… 이제 당신을 진찰하겠습니다.', 'The fog... will see you now.', 2], doctor_2: ['가만히… 별로… 안 아플 겁니다.', 'Hold still... this won\'t hurt... much.', 2],
  ronin_1: ['…흥. 너무 느려.', '...Hmph. Too slow.', 2], ronin_2: ['…다음.', '...Next.', 2],
  die_1: ['', '', 0], die_2: ['', '', 0], die_3: ['', '', 0],
};
// 화면 말풍선 문장 → 음성 키 (같은 순서로 녹음됨)
const LINE_VOICE = {};
(() => {
  const L = DATA.lines, en = {
    lord_night: ['Heh heh heh... What shall I scheme... tonight?', 'Foolish heroes... Tomorrow... you won\'t stand... a chance.', 'My gold is... a little... short.', 'This throne is... rather... hard.'],
    lord_hurt: ['Argh! My... treasure!', 'How dare you... come this far?!', 'Ow... I mean... that didn\'t hurt... at all!'],
    hero_warrior: ['The treasure is mine!', 'Demon Lord, prepare yourself!'], hero_archer: ['Quiet... quiet...', 'Is that eye... watching me?'],
    hero_mage: ['This dungeon reeks.', 'I can see every trap!'], hero_cleric: ['Everyone, please don\'t get hurt!', 'May the light be with you!'],
  };
  const add = (arr, pre, pri) => arr.forEach((ko, i) => { if (en[pre] && en[pre][i]) { VOICE[pre + '_' + (i + 1)] = [ko, en[pre][i], pri]; LINE_VOICE[ko] = pre + '_' + (i + 1); } });
  add(L.lordNight, 'lord_night', 2); add(L.lordHurt, 'lord_hurt', 2);
  for (const t of ['warrior', 'archer', 'mage', 'cleric']) add(L[t], 'hero_' + t, 1);
  L.champion.forEach((ko, i) => LINE_VOICE[ko] = 'champ_' + (i + 1));
  LINE_VOICE[DATA.cameo.doctor.line] = 'doctor_1'; LINE_VOICE[DATA.cameo.ronin.line] = 'ronin_1';
})();
const VO = { cur: null, key: null, pri: -1, sub: null, card: null, buf: {} };
function voiceAudio(key) {
  if (typeof Audio !== 'function') return null;
  if (!VO.buf[key]) { const a = new Audio(); a.preload = 'auto'; a.src = 'assets/voice/' + key + '.mp3'; a.onerror = () => { a.bad = true; try { a.pause(); } catch (e) {} };   /* FABLE r7 소리: 받다 실패한 줄이 「말하는 중」으로 남아 효과음·음악이 작아진 채 굳던 것 */ VO.buf[key] = a; }
  return VO.buf[key];
}
function dieKey() { let k = 1 + Math.floor(Math.random() * 3); if (k === VO.lastDie) k = k % 3 + 1; VO.lastDie = k; return 'die_' + k; }   // FABLE r6 소리: 같은 죽음 음성이 연달아 나오지 않게
function playVoice(key, opt = {}) {
  const v = VOICE[key]; if (!v) return false;
  const pri = v[2];
  const busy = VO.cur && !VO.cur.ended && !VO.cur.paused && performance.now() < (VO.until || 0);
  if (busy && pri <= VO.pri && !opt.force) return false;   // 더 중요한 말이 나오는 중이면 건너뜀
  if (VO.cur && !VO.cur.paused && !VO.cur.ended) try { VO.cur.pause(); } catch (e) {}   /* FABLE r8 소리: 새 대사가 받아들여지면 앞 목소리는 늘 멈춘다 (기한이 짧게 어림돼 두 목소리가 겹치던 것) */
  const a = voiceAudio(key);
  const dur = (a && a.duration && isFinite(a.duration)) ? a.duration : Math.max(1.6, v[0].length * 0.11);
  if (a && !a.bad && !muted) { try { a.currentTime = 0; voiceWire(a, key); a.volume = a.__wired ? 1 : 0.7; a.play().catch(() => {}); } catch (e) {} VO.cur = a; } else VO.cur = null;
  VO.key = key; VO.pri = pri; VO.until = performance.now() + (dur + 3) * 1000; VO.t0 = performance.now(); VO.durOk = false;
  if (key.startsWith('nar')) VO.card = { ko: v[0], en: v[1], t: 0, dur: dur + 0.6, a: VO.cur };
  else if (v[0] && !/^(hero|die|champ|lord)_/.test(key)) VO.sub = { ko: v[0], en: v[1], t: 0, dur: dur + 0.4, who: key.split('_')[0], a: VO.cur };   // QA3: 용사 대사는 말풍선만 (자막이 3층 골렘을 가렸다)
  if (key.startsWith('lord') && G.time - (VO.orgT || -99) > 25) { VO.orgT = G.time; }   /* 사용자: 오르간은 시작할 때만 */   // QA: 마왕 말마다 오르간은 싸다 → 25초에 한 번
  return true;
}
function voiceForLine(text) { const k = LINE_VOICE[text]; if (k) playVoice(k); }
// 말풍선이 새로 뜨면 그 대사의 음성을 튼다 (갱신마다 한 번 보기)
function updateVoice(dt) {
  if (G.lordBubble && G.lordBubble !== VO.lastLord) { VO.lastLord = G.lordBubble; voiceForLine(G.lordBubble.text); }
  for (const h of G.heroes) if (h.bubble && h.bubble !== h.voiced) { h.voiced = h.bubble; if (Math.random() < 0.6 || DATA.heroes[h.type].boss) voiceForLine(h.bubble.text); }
  for (const o of [VO.sub, VO.card]) if (o && o.a && isFinite(o.a.duration) && !o.fixed) { o.fixed = true; o.dur = o.a.duration + (o === VO.card ? 0.6 : 0.4); }
  if (VO.cur && !VO.durOk && isFinite(VO.cur.duration)) { VO.durOk = true; VO.until = Math.max(VO.until || 0, VO.t0 + (VO.cur.duration + 3) * 1000); }   // 길이를 알게 되는 순간 기한을 실제 길이로
  if (VO.sub) { VO.sub.t += dt; if (VO.sub.t > VO.sub.dur) VO.sub = null; }
  if (VO.card) { VO.card.t += dt; if (VO.card.t > VO.card.dur) VO.card = null; }
}
// 자막 (화면 아래, 상점 위)
function drawSubtitle() {
  const s = VO.sub; if (!s) return;
  const a = Math.min(1, s.t / 0.15, (s.dur - s.t) / 0.3);
  ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
  ctx.font = 'bold 19px ' + FONT; const w = Math.max(ctx.measureText(s.ko).width, ctx.measureText(s.en || '').width * 0.75, 200) + 40;
  ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.fillRect(640 - w / 2, 560, w, 50);
  I18N.free = true; ctx.fillStyle = s.who === 'lord' ? '#ffb0a0' : s.who === 'doctor' ? '#c8f0d8' : s.who === 'ronin' ? '#d0e4ff' : '#f4f0e6';
  ctx.fillText(s.ko, 640, 583);
  ctx.font = 'italic 13px Georgia, serif'; ctx.fillStyle = 'rgba(230,225,210,0.75)'; if (!(typeof I18N !== 'undefined' && I18N.lang === 'en')) ctx.fillText(s.en, 640, 602);   // 영어 화면에선 같은 줄 두 번 안 씀
  I18N.free = false; ctx.restore();
}
// 나레이션: 흑백 무성영화 자막 카드 (하늘 쪽, 장식 테두리, 필름 떨림)
function cardShown() {   // final #11: 해설 카드가 실제로 보이는지 (알림·떠오르는 글이 같은 기준을 쓴다)
  if (!VO.card) return false; if (G.bellWarn && !G.bellRung && G.phase === 'day') return false;
  if (G.phase === 'night' && G.screen === 'play' && !(G.day <= 1 && (G.week || 1) === 1)) return false; return true;
}
function drawCard() {
  const c = VO.card; if (!c) return; if (G.bellWarn && !G.bellRung && G.phase === 'day') return; if (G.phase === 'night' && G.screen === 'play' && !(G.day <= 1 && (G.week || 1) === 1)) return;   /* AAA-c2v: 밤 해설 카드가 예고판을 덮던 것 — 첫 밤만 보여 준다 */   // AAA-c2 #3: 폰 밤엔 예고판이 먼저   // 새벽 종 카운트다운이 먼저
  const a = Math.min(1, c.t / 0.35, (c.dur - c.t) / 0.5); if (a <= 0) return;
  const jx = (Math.random() - 0.5) * 1.5, jy = (Math.random() - 0.5) * 1.5;
  ctx.save(); ctx.globalAlpha = a * (Math.random() < 0.06 ? 0.8 : 1); ctx.translate(jx, jy);
  const FC = typeof VIEW !== 'undefined' && VIEW.fill;   // final2 #3: 폰은 한 줄짜리 카드
  const x = FC ? 240 : 250, y = 52, w = FC ? 800 : 780, h = FC ? 56 : 96;   // FABLE r2 게임감독: 폰은 1층을 덜 가리게 (아랫변 y 96)
  if (FC && G.phase === 'day' && G.heroes.some(o => !o.dead && o.floor === 0 && (o.possessed || o.elite))) ctx.globalAlpha *= 0.35;   // final2v #3: 폰은 위 막대 밑에 두 줄
  ctx.fillStyle = 'rgba(8,8,8,0.9)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(235,230,215,0.85)'; ctx.lineWidth = 2; ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
  if (!FC) { ctx.lineWidth = 1; ctx.strokeRect(x + 11, y + 11, w - 22, h - 22); }   /* FABLE r5: 폰은 틀 한 겹 (둘째 틀이 글자를 가로질렀다) */
  if (!FC) for (const [cx, cy] of [[x + 6, y + 6], [x + w - 6, y + 6], [x + 6, y + h - 6], [x + w - 6, y + h - 6]]) { ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fillStyle = 'rgba(235,230,215,0.85)'; ctx.fill(); }
  // 글자가 한 자씩 나타남 (나레이션 속도에 맞춤)
  const full = typeof tr === 'function' ? tr(c.ko) : c.ko, chars = Array.from(full);   // i18n-c1 #1: 번역을 먼저 하고 자른다
  const n = Math.floor(chars.length * Math.min(1, c.t / Math.max(0.5, c.dur - 1.2)));
  ctx.textAlign = 'center'; ctx.fillStyle = '#efeadc'; ctx.font = 'bold 18px "Batang","Nanum Myeongjo",' + FONT;
  if (FC) { ctx.font = 'bold 14px "Batang","Nanum Myeongjo",' + FONT; { const one = FC && ctx.measureText(full).width <= w - 44; freeText(() => wrapText(chars.slice(0, n).join(''), 640, y + (one ? 34 : 25), w - 44, 17)); } ctx.restore(); return; }
  freeText(() => wrapText(chars.slice(0, n).join(''), 640, y + 42, w - 60, 22));
  if (!(typeof I18N !== 'undefined' && I18N.lang === 'en')) { ctx.font = 'italic 12px Georgia, serif'; ctx.fillStyle = 'rgba(220,215,200,0.7)'; ctx.fillText(c.en, 640, y + h - 16, w - 50); }
  ctx.restore();
}
function wrapText(t, x, y, maxW, lh) {
  const cjk = /[\u3040-\u30ff\u4e00-\u9fff]/.test(t), words = cjk ? Array.from(t) : t.split(' '), sp = cjk ? '' : ' '; let line = '', yy = y;
  for (const wd of words) { const test = line ? line + sp + wd : wd; if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = wd; yy += lh; } else line = test; }
  if (line) ctx.fillText(line, x, yy);
}

// 미리 받아 두기 (길이를 알아야 자막 시간이 맞는다)
if (typeof Audio === 'function' && typeof document !== 'undefined' && document.createElement) setTimeout(() => Object.keys(VOICE).forEach(voiceAudio), 500);

// ── 음악: WebAudio 버퍼 루프 (mp3 앞 지연 없이 이음매 없는 반복). 장면마다 곡, 1.2초 교차, 나레이션 때 낮춤 ──
const MUS = { ac: null, buf: {}, nodes: {}, want: null, vol: 0.75, stingDone: null, master: null, loading: {}, bad: {}, needKey: '' };
const MUSIC_LOOP = { title: 1, night: 1, night2: 1, day: 1, day2: 1, day3: 1, boss: 1, victory: 0, defeat: 0 };
function musInit() {
  if (MUS.ac || typeof window === 'undefined') return MUS.ac;
  // 아이폰: 소리 엔진을 하나로 (효과음과 같은 AudioContext) — 둘로 나뉘어 한쪽만 깨어나던 것, 메모리도 절반
  const ac = typeof audInit === 'function' ? audInit() : null; if (!ac) return null;
  MUS.ac = ac; MUS.master = ac.createGain(); MUS.master.connect(AUD.master || ac.destination);
  musNeed();
  return MUS.ac;
}
function musLoad(name) {
  if (MUS.buf[name] || MUS.loading[name] || MUS.bad[name]) return; const RT = MUS.retry || (MUS.retry = {}), R = RT[name] || (RT[name] = { n: 0, at: 0 }); if (performance.now() < R.at) return; MUS.loading[name] = true;
  const fail = hard => { MUS.loading[name] = false; if (hard || ++R.n >= 3) MUS.bad[name] = true; else R.at = performance.now() + 5000; };   /* FABLE r7 소리: 한 번 받기 실패로 그 판 내내 곡이 없던 것 — 5초 뒤 다시, 세 번째에 포기 */
  fetch('assets/music/' + name + '.mp3').then(r => { if (!r.ok) { fail(true); return null; } return r.arrayBuffer(); }).then(a => a ? MUS.ac.decodeAudioData(a) : null)
    .then(b => { if (!b) { if (MUS.loading[name]) fail(false); return; } MUS.loading[name] = false; R.n = 0; if (MUS.want === name || MUS.need[name]) MUS.buf[name] = b; })
    .catch(() => { if (MUS.loading[name]) fail(false); });
}
// 로딩(아이폰 메모리): 곡 9개를 다 풀면 167MB → 지금 곡과 바로 다음 곡만 풀어 두고 나머지는 내린다 (약 55MB)
const musNightVar = d => d >= 4 && !MUS.bad.night2 ? 'night2' : 'night';
const musDayVar = d => d >= DATA.days ? 'boss' : d >= 5 && !MUS.bad.day3 ? 'day3' : d >= 3 && !MUS.bad.day2 ? 'day2' : 'day';
MUS.need = {};
function musNeed() {
  const d = G.day || 0, play = G.screen === 'play', set = { victory: 1, defeat: 1 };
  if (!play) { set.title = 1; set[musNightVar(1)] = 1; }
  else if (G.phase === 'night') { set[musNightVar(d)] = 1; set[musDayVar(d)] = 1; }
  else { set[musDayVar(d)] = 1; if (d >= DATA.days) set.title = 1; else set[musNightVar(d + 1)] = 1; }
  for (const k in MUS.buf) if (!set[k] && !MUS.nodes[k] && k !== MUS.want) delete MUS.buf[k];   // 페이드가 끝난 곡도 내린다
  const key = Object.keys(set).sort().join(); if (key === MUS.needKey) return; MUS.needKey = key; MUS.need = set;
  for (const k of Object.keys(set)) musLoad(k);
}
function musicScene() {
  if (G.screen === 'title') return 'title';
  if (G.screen === 'victory' || G.screen === 'defeat') return G.screen;
  if (G.screen === 'boon') return 'title';   // QA: 승리곡은 반복이 안 돼 10초 뒤 조용해짐 → 반복되는 타이틀곡
  // 사용자: 매일 같은 곡이라 졸리다 → 날이 갈수록 긴장되는 곡으로 (파일이 없으면 예전 곡)
  if (G.phase === 'night') return musNightVar(G.day);
  if (G.hush != null) return 'hush';   // 7일째 아침 3초 정적
  return musDayVar(G.day);
}
function musStart(name) {
  const b = MUS.buf[name]; if (!b) return null;
  const src = MUS.ac.createBufferSource(), g = MUS.ac.createGain();
  src.buffer = b; src.loop = !!MUSIC_LOOP[name];
  const LOOP_LEN = { night: 60.687, night2: 56.96, day: 61.596, day2: 59.1149375, day3: 57.56, boss: 66.293 };   // FABLE r1 소리: 다시 구운 곡은 고리 길이를 고정 (디코더 앞 지연에도 이음매 유지)
  if (src.loop) { src.loopStart = Math.min(0.05, b.duration * 0.01); src.loopEnd = LOOP_LEN[name] ? Math.min(b.duration, src.loopStart + LOOP_LEN[name]) : b.duration; }   // mp3 앞의 빈 틈을 건너뛴다
  g.gain.value = 0; src.connect(g); g.connect(MUS.master); src.start(0, src.loop ? src.loopStart : 0);
  const n = { src, g, name }; src.onended = () => { if (MUS.nodes[name] === n) delete MUS.nodes[name]; };
  return n;
}
function updateMusic(dt) {
  if (typeof window === 'undefined' || !musInit()) return;
  musNeed(); if (MUS.ac.state !== 'running') return;
  const want = musicScene(), t = MUS.ac.currentTime; if (want in MUSIC_LOOP) musLoad(want);
  if (want !== MUS.want) {
    MUS.want = want; if (!MUSIC_LOOP[want]) MUS.stingDone = null;
    for (const [k, n] of Object.entries(MUS.nodes)) if (k !== want) { n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(n.g.gain.value, t); n.g.gain.linearRampToValueAtTime(0, t + 1.2); try { n.src.stop(t + 1.3); } catch (e) {} delete MUS.nodes[k]; }
  }
  if (!MUS.nodes[want] && MUS.stingDone !== want) { const n = musStart(want); if (n) { MUS.nodes[want] = n; if (!MUSIC_LOOP[want]) MUS.stingDone = want; } }
  const voOn = VO.cur && !VO.cur.paused && !VO.cur.ended && performance.now() < (VO.until || 0), narOn = voOn && VO.key && VO.key.startsWith('nar');
  const talk = voOn && VO.key && /^(lord|doctor|champ)_/.test(VO.key);   // FABLE r2: 대사·빙의 동안 음악을 낮춘다
  if (typeof AUD !== 'undefined' && AUD.amb) AUD.amb.gain.value = muted ? 0 : 0.8;
  const target = muted ? 0 : MUS.vol * (narOn ? 0.35 : talk || G.possBack ? 0.6 : 1) * (G.screen === 'title' ? 1.3 : 1);
  try { if (typeof AUD !== 'undefined' && AUD.bus && AUD.ac) { const bt = narOn ? 0.75 : 1.2; if (MUS.busT !== bt) { MUS.busT = bt; AUD.bus.gain.setTargetAtTime(bt, AUD.ac.currentTime, 0.15); } } } catch (e) {}   /* FABLE r5 소리: 해설이 나올 때 효과음 −4 dB */
  const n = MUS.nodes[want];
  if (n && Math.abs(n.g.gain.value - target) > 0.01 && !n.ramping) { n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(n.g.gain.value, t); n.g.gain.linearRampToValueAtTime(target, t + 0.8); n.ramping = true; setTimeout(() => { n.ramping = false; }, 820); }
}
