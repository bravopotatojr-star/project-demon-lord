// ── 7일 주기 반복 (사용자 D-41): 7일째 새벽의 용사를 넘기면 다음 주. 주마다 적이 바뀌고, 우리는 레벨업(어둠의 계약 1개 선택 — 사용자: 축복 → 어둠의 계약). SCORE ──
const WEEK_AFFIX = [   // 2주차부터 하나씩 쌓인다 (5주차 이후엔 처음부터 다시 쌓이며 더 세짐) — AAA-c2 #7: 숫자 + 행동
  { id: 'torch', name: '횃불 행렬', desc: '4명마다 횃불잡이 · 그 빛 안의 불 함정 −50%', spd: 1.1, col: '#ffb060' },
  { id: 'holy', name: '성수 세례', desc: '치유 +60% · 해골병이 다시 일어나지 못한다', heal: 1.6, col: '#fff2b0' },
  { id: 'iron', name: '철갑 십자군', desc: '5명마다 방패병 · 받는 피해 −15%', armor: 0.85, col: '#a8c8ff' },
  { id: 'blood', name: '피의 서약', desc: '공격 +15% · HP 30% 아래 용사는 1.6배로 달린다', dmg: 1.15, col: '#ff7070' },
];
function affixOn(id) { const w = G.week || 1; for (let k = 0; k < w - 1; k++) if (WEEK_AFFIX[k % WEEK_AFFIX.length].id === id) return true; return false; }
const BOONS = [
  { id: 'lord', name: '마왕의 피', desc: '마왕 최대 HP +5, HP +6 회복', apply: u => { u.lordMax += 5; G.lordHp = Math.min(u.lordMax, G.lordHp + 6); } },   /* AAA-c2v: 다 채우면 2주가 너무 쉬웠다 */
  { id: 'vault', name: '피의 금고', desc: '밤 수입 +25%', apply: u => { u.income *= 1.25; } },
  { id: 'legion', name: '뼈의 군단', desc: '몬스터 체력·공격 +20%', apply: u => { u.mon *= 1.2; } },
  { id: 'edge', name: '날 선 함정', desc: '함정 공격력 +25%', apply: u => { u.trap *= 1.25; } },
  { id: 'tongue', name: '장사꾼의 혀', desc: '상점 가격 -15%', apply: u => { u.price *= 0.85; } },
  { id: 'regen', name: '밤의 재생', desc: '밤마다 마왕 HP +3', apply: u => { u.regen += 3; } },
  { id: 'gold', name: '용의 보물', desc: '지금 골드 +250', apply: u => { G.gold += 250; } },
  // FUN-c1 #6: 규칙을 바꾸는 축복
  { id: 'stun', name: '마비의 가시', desc: '가시에 찔린 용사는 0.5초 굳는다', apply: u => { u.spikeStun = true; } },
  { id: 'captor', name: '간수의 기쁨', desc: '포로 한 명마다 모든 함정 공격력 +8%', apply: u => { u.captor = true; } },
  { id: 'harvest', name: '피의 수확', desc: '용사를 죽일 때마다 마왕 HP +1 (하루 3번)', apply: u => { u.harvest = true; } },
];
function weekInit() {
  G.week = 1; G.score = 0; G.boonSel = 0; G.boonOpts = null; G.boonsTaken = [];
  G.up = { lordMax: DATA.lordHp, income: 1, mon: 1, trap: 1, price: 1, regen: 0 };
  G.hm = heroMods(1); G.boonCards = 3;
  if (typeof localStorage !== 'undefined') legacyApply();
}
function heroMods(w) {
  const m = { hp: 1 + 0.9 * (w - 1) + 0.15 * (w - 1) * (w - 1), dmg: 1 + 0.15 * (w - 1), spd: 1, armor: 1, heal: 1, col: null, names: [] };
  for (let k = 0; k < w - 1; k++) { const a = WEEK_AFFIX[k % WEEK_AFFIX.length]; if (a.spd) m.spd *= a.spd; if (a.dmg) m.dmg *= a.dmg; if (a.armor) m.armor *= a.armor; if (a.heal) m.heal *= a.heal; m.col = a.col; m.names.push(a.name); }
  m.spd = Math.min(m.spd, 1.6); m.armor = Math.max(m.armor, 0.5);
  return m;
}
function addScore(n) { if (G.score == null) return; G.score += Math.round(n * (G.week || 1)); }
function bestScore() { try { return +localStorage.getItem('pdl_best') || 0; } catch (e) { return 0; } }
function saveBest() { recordRun(); try { if (G.score > bestScore()) { localStorage.setItem('pdl_best', G.score); G.newBest = true; } } catch (e) {} }
function weekClear() {
  addScore(500); G.weekClearT = 0;
  const pool = BOONS.slice(); G.boonOpts = [];
  for (const id of ['stun', 'captor', 'harvest']) if ((G.boonsTaken || []).includes(id) || (typeof localStorage !== 'undefined' && boonLocked(id))) pool.splice(pool.findIndex(b => b.id === id), 1);   // 규칙 축복은 한 번씩만, 유산으로 해금
  while (G.boonOpts.length < (G.boonCards || 3)) G.boonOpts.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  if (G.lordHp <= (G.up ? G.up.lordMax : DATA.lordHp) / 2 && !G.boonOpts.some(b => b.id === 'lord')) G.boonOpts[0] = BOONS[0];   // FUN-c1 #6: HP 절반 이하면 회복 카드를 꼭
  G.boonSel = 0; G.screen = 'boon'; G.endLock = 1.6;   // TRANS: 카드가 다 뜬 뒤에 고를 수 있다
  playVoice('nar_victory', { force: true }); sfx('victory');
  G.lordBubble = { text: G.week + '주를 버텼다! 더 강해져 주마…', t: 5 };
  G.heroes.forEach(h => { h.moving = false; });
}
function pickBoon(i) {
  if (G.screen !== 'boon' || G.endLock > 0) return;
  const b = G.boonOpts[i]; if (!b) return;
  if (G.choiceKind === 'cross') { b.apply(G.up); sfx('coin'); G.screen = 'play'; G.choiceKind = null; G.crossDone = G.day; (G.crossUsed = G.crossUsed || []).push(b.name); toast('「' + b.name + '」', 2); return; }
  b.apply(G.up); G.boonsTaken.push(b.id); sfx('coin');
  G.week++; G.hm = heroMods(G.week);
  { const mx = G.up ? G.up.lordMax : DATA.lordHp, h0 = G.lordHp; G.lordHp = Math.min(mx, G.lordHp + 6); if (G.lordHp > h0) G.weekHeal = G.lordHp - h0; }   // QA7: 주가 바뀌면 HP +6 (3/20으로 2주차 시작하던 것)
  G.screen = 'play'; G.day = 0; G.heroes = []; G.corpses = [];
  startNight();
  const a = WEEK_AFFIX[(G.week - 2) % WEEK_AFFIX.length];
  toast('⚔ ' + G.week + '주차 — 적이 변했다: 「' + a.name + '」 ' + a.desc + (G.weekHeal ? '  ·  마왕 HP +' + G.weekHeal : ''), 4.5); G.weekHeal = 0;
}
function boonRects() { const n = G.boonOpts ? G.boonOpts.length : 3, w = n > 3 ? 230 : 260, gap = n > 3 ? 250 : 290, wk = G.choiceKind !== 'cross'; return Array.from({ length: n }, (_, i) => ({ x: 640 - (gap * (n - 1) + w) / 2 + i * gap, y: wk ? 448 : 300, w, h: wk ? 190 : 220 })); }   // mise-c3 #9: 주 클리어는 카드를 내려 마왕이 보이게
// ── 사용자: 하이스코어 상세 기록 — 최고 5판 (점수·버틴 날·사인·처치·던전 구성·어둠의 계약·날짜) ──
function runStat() { return G.st || (G.st = { elite: 0, boss: 0, cap: 0, risen: 0 }); }
function loadRuns() { try { const r = JSON.parse(localStorage.getItem('pdl_runs') || '[]'); return Array.isArray(r) ? r : []; } catch (e) { return []; } }
function recordRun() {
  if (G.runSaved) return; G.runSaved = true;
  const st = runStat(), build = {};
  for (const s of G.slots) { const u = s.unit; if (!u || !u.type) continue; const b = build[u.type] || (build[u.type] = { id: u.type, n: 0, lv: 0 }); b.n++; b.lv = Math.max(b.lv, u.lv || 1); }
  const d = new Date(), p2 = n => String(n).padStart(2, '0');
  const rec = { score: G.score || 0, week: G.week || 1, day: G.day, reason: G.endReason || 'hp', killer: G.endReason === 'boss' ? 'champion' : (G.killer || null), kills: G.kills || 0, elite: st.elite, boss: st.boss, cap: st.cap, risen: st.risen, build: Object.values(build), pacts: (G.boonsTaken || []).slice(), date: d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()), t: Date.now() };
  const runs = loadRuns(); runs.push(rec); runs.sort((a, b) => b.score - a.score || a.t - b.t); const top = runs.slice(0, 5);
  const i = top.indexOf(rec); G.runRank = i >= 0 ? i + 1 : null; G.runRec = rec;
  try { localStorage.setItem('pdl_runs', JSON.stringify(top)); } catch (e) {}
}
function recWD(r) { return I18N.lang === 'ko' ? r.week + '주차 ' + r.day + '일째' : 'W' + r.week + ' · D' + r.day; }
function recHero(t) { return t && DATA.heroes[t] ? DATA.heroes[t].name : '?'; }
function recWhy(r, short) { if (r.reason === 'boss') return short ? '새벽의 용사' : '「새벽의 용사」가 왕좌에 닿음'; return short ? (r.killer ? recHero(r.killer) : 'HP 0') : 'HP 0 — 마지막 일격: ' + (r.killer ? recHero(r.killer) : '?'); }
function recKills(r) { return '엘리트 ' + r.elite + ' · 보스 ' + r.boss + ' · 포로 ' + r.cap + ' · 해골 ' + r.risen; }
const LITE_BTN = { x: 688, y: 672, w: 184, h: 36 }; const REC_BTN = { x: 884, y: 672, w: 184, h: 36 }; if (typeof touchUI === 'function') try { touchUI(); } catch (e) {}   // FABLE r4 미술: touchUI가 REC_BTN보다 먼저 불려 폰 기록 버튼이 PC 자리에 남던 것
const REC_PANEL = { x: 150, y: 62, w: 980, h: 600 };
function recRow(i) { return { x: 176, y: 150 + i * 44, w: 928, h: 40 }; }
function toggleRecords(on) { G.recOpen = on === undefined ? !G.recOpen : on; G.recSel = 0; if (typeof sfx === 'function') sfx('click'); }
function recMove(d) { const n = loadRuns().length; if (n) { G.recSel = ((G.recSel || 0) + d + n) % n; sfx('click'); } }
function recClick(x, y) { const n = loadRuns().length; for (let i = 0; i < n; i++) if (inRect(x, y, recRow(i))) { G.recSel = i; sfx('click'); return; } if (!inRect(x, y, REC_PANEL)) toggleRecords(false); }
function litePauseRect() { return { x: 500, y: (VIEW.fill ? (VIEW.T + H - VIEW.B) / 2 : 340) + 28, w: 280, h: G.touch ? 56 : 40 }; }
function drawLiteBtn(B) {   // 사용자: 저사양 기기용 가벼운 모드 (타이틀 · 일시정지 화면)
  ctx.save(); ctx.fillStyle = 'rgba(10,6,18,0.75)'; roundRect(B.x, B.y, B.w, B.h, 10); ctx.fill();
  ctx.strokeStyle = LITE ? 'rgba(170,255,175,0.75)' : 'rgba(255,210,140,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = LITE ? '#c8ffcc' : '#ffe2a0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 17px ' + FONT;
  const lb = tr(LITE ? '가벼운 모드 켬' : '가벼운 모드 끔'), tw = ctx.measureText(lb).width, k = Math.min(1, (B.w - 28) / tw);
  ctx.translate(B.x + B.w / 2, B.y + B.h / 2 + 1); ctx.scale(k, 1); ctx.fillText(lb, 0, 0); ctx.restore();
}
function liteClick(x, y) {
  const hit = (G.screen === 'title' && !G.recOpen && inRect(x, y, LITE_BTN)) || (G.screen === 'play' && G.paused && G.phase === 'day' && inRect(x, y, litePauseRect()));
  if (!hit) return false; setLite(!LITE, true); sfx('click'); return true;
}
function drawRecBtn() {
  const B = REC_BTN; ctx.save(); ctx.fillStyle = 'rgba(10,6,18,0.75)'; roundRect(B.x, B.y, B.w, B.h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,140,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#ffe2a0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 17px ' + FONT;
  { const lb = G.touch ? '기록' : '기록 [R]', tw = ctx.measureText(tr(lb)).width, isz = 22; if (hudIcon('trophy', B.x + B.w / 2 - (tw + isz + 6) / 2, B.y + B.h / 2, isz)) { ctx.textAlign = 'left'; ctx.fillText(lb, B.x + B.w / 2 - (tw + isz + 6) / 2 + isz + 6, B.y + B.h / 2 + 1); } else ctx.fillText('🏆 ' + lb, B.x + B.w / 2, B.y + B.h / 2 + 1); } ctx.restore();
}
function drawRecords() {
  const P = REC_PANEL, runs = loadRuns(); ctx.save(); ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(14,9,22,0.95)'; roundRect(P.x, P.y, P.w, P.h, 16); ctx.fill(); ctx.strokeStyle = 'rgba(255,200,120,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.font = 'bold 30px ' + FONT; ctx.fillStyle = '#ffd36b'; ctx.shadowColor = '#ff9a30'; ctx.shadowBlur = 14; ctx.fillText('🏆 최고 기록 5판', 640, 106); ctx.shadowBlur = 0;
  if (!runs.length) { ctx.font = '20px ' + FONT; ctx.fillStyle = '#d8ccec'; ctx.fillText('아직 기록이 없어요 — 한 판이 끝나면 여기에 남아요', 640, 300); }
  else {
    const C = [[200, 'center', '#'], [236, 'left', 'SCORE'], [400, 'left', '버틴 날'], [580, 'left', '처치'], [700, 'left', '사인'], [1080, 'right', '날짜']];
    ctx.font = 'bold 15px ' + FONT; ctx.fillStyle = '#a898c0'; for (const [x, al, t] of C) { ctx.textAlign = al; ctx.fillText(t, x, 140); }
    const sel = Math.min(G.recSel || 0, runs.length - 1);
    runs.forEach((r, i) => { const R = recRow(i), y = R.y + 27;
      if (i === sel) { ctx.fillStyle = 'rgba(255,200,110,0.16)'; roundRect(R.x, R.y, R.w, R.h, 8); ctx.fill(); ctx.strokeStyle = 'rgba(255,210,140,0.7)'; ctx.lineWidth = 1.5; ctx.stroke(); }
      const last = G.runRec && r.t === G.runRec.t;
      ctx.font = 'bold 20px ' + FONT; ctx.fillStyle = i === 0 ? '#ffd36b' : '#e8dcff'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), 200, y);
      ctx.textAlign = 'left'; ctx.fillText(String(r.score) + (last ? '  ★' : ''), 236, y);
      ctx.font = '18px ' + FONT; ctx.fillStyle = '#e8dcff'; ctx.fillText(recWD(r), 400, y, 170); ctx.fillText(r.kills + '명', 580, y, 110);
      ctx.fillStyle = r.reason === 'boss' ? '#ff9a7a' : '#ffb0b0'; ctx.fillText(recWhy(r, true), 700, y, 250);
      ctx.fillStyle = '#a898c0'; ctx.textAlign = 'right'; ctx.fillText(r.date || '', 1080, y); });
    const r = runs[sel], y0 = 386; ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(255,200,120,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(180, y0); ctx.lineTo(1100, y0); ctx.stroke();
    ctx.font = 'bold 20px ' + FONT; ctx.fillStyle = '#ffe9a8'; ctx.fillText('#' + (sel + 1) + '   SCORE ' + r.score + '   ·   ' + recWD(r), 190, y0 + 32, 900);
    ctx.font = '17px ' + FONT; ctx.fillStyle = '#e8dcff'; ctx.fillText('처치 ' + r.kills + '명 — ' + recKills(r), 190, y0 + 62, 900);
    ctx.fillStyle = '#ffb0b0'; ctx.fillText('사인: ' + recWhy(r, false), 190, y0 + 88, 900);
    ctx.font = 'bold 16px ' + FONT; ctx.fillStyle = '#c8b0ff'; ctx.fillText('던전 구성', 190, y0 + 120, 600);
    let x = 190; if (!r.build || !r.build.length) { ctx.font = '16px ' + FONT; ctx.fillStyle = '#a898c0'; ctx.fillText('없음', 190, y0 + 150); }
    for (const b of (r.build || [])) { const im = IMG['ui_icon_' + b.id];
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; roundRect(x, y0 + 128, 108, 44, 8); ctx.fill();
      if (im && im.ok) ctx.drawImage(im, x + 4, y0 + 130, 40, 40);
      ctx.font = 'bold 15px ' + FONT; ctx.fillStyle = '#fff'; ctx.fillText('×' + b.n, x + 50, y0 + 147);
      ctx.font = '12px ' + FONT; ctx.fillStyle = '#ffd36b'; ctx.fillText('★'.repeat(Math.min(5, b.lv)), x + 50, y0 + 165); x += 116; }
    ctx.font = 'bold 16px ' + FONT; ctx.fillStyle = '#c8b0ff'; ctx.fillText('맺은 어둠의 계약', 190, y0 + 198, 600);
    const pn = (r.pacts || []).map(id => { const b = BOONS.find(o => o.id === id); return b ? b.name : id; });
    ctx.font = '16px ' + FONT; ctx.fillStyle = '#e8dcff'; ctx.fillText(pn.length ? pn.join(' · ') : '없음', 190, y0 + 222, 900);
  }
  ctx.textAlign = 'center'; ctx.font = '15px ' + FONT; ctx.fillStyle = '#a898c0'; ctx.fillText(G.touch ? '줄을 눌러 고르기 · 바깥을 누르면 닫기' : '↑↓ 고르기 · Esc / B 닫기', 640, 648);
  ctx.restore();
}
function drawBoon() {   // TRANS ★: 주 클리어는 막 → 제목 → 카드 순서로 0.6초에 걸쳐 (갈림길도 짧게)
  G.weekClearT = (G.weekClearT || 0) + (G.realDt || 1 / 60); const k = Math.min(1, G.weekClearT / (G.choiceKind === 'cross' ? 0.35 : 0.6)), e = 1 - (1 - k) * (1 - k);
  ctx.save(); ctx.globalAlpha = e; ctx.translate(0, (1 - e) * 24); drawBoon0(); ctx.restore();
}
function drawBoon0() {
  ctx.fillStyle = 'rgba(0,0,0,0.74)'; ctx.fillRect(0, 0, W, H);
  if (G.choiceKind !== 'cross' && IMG.ui_end_week && IMG.ui_end_week.ok) { ctx.globalAlpha = 0.85; ctx.drawImage(IMG.ui_end_week, 0, -60, W, H + 60); ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 90, W, 160); }   /* mise-c1v: 마왕이 카드에 가리지 않게 올림 */   // mise-c1 #2: 주 클리어엔 달밤의 마왕
  if (G.choiceKind === 'cross') { ctx.textAlign = 'center'; ctx.font = 'bold 46px ' + FONT; ctx.fillStyle = '#c8b0ff'; ctx.shadowColor = '#6040c0'; ctx.shadowBlur = 20; ctx.fillText('밤의 갈림길', 640, 190); ctx.shadowBlur = 0;
    ctx.font = '20px ' + FONT; ctx.fillStyle = '#e8dcff'; ctx.fillText('달이 뜨자 던전 어딘가에서 문이 열린다… 하나만 고를 수 있다', 640, 240); drawCards(); return; }
  ctx.textAlign = 'center'; ctx.font = 'bold 52px ' + FONT; ctx.fillStyle = '#ffd36b'; ctx.shadowColor = '#ff9a30'; ctx.shadowBlur = 20;
  ctx.fillText((G.week) + '주를 버텼다!', 640, 170); ctx.shadowBlur = 0;
  ctx.font = '22px ' + FONT; ctx.fillStyle = '#e8dcff'; ctx.fillText('마왕이 레벨업한다 — 어둠의 계약 하나를 맺어라   (SCORE ' + G.score + ')', 640, 222);
  ctx.font = '16px ' + FONT; ctx.fillStyle = '#ffb0a0'; const nx = WEEK_AFFIX[(G.week - 1) % WEEK_AFFIX.length];
  { const s = '다음 주의 적: 「' + nx.name + '」 ' + nx.desc + ' · 용사 체력 ×' + heroMods(G.week + 1).hp.toFixed(2); const tw = Math.min(1180, ctx.measureText(s).width), ic = IMG['affix_' + nx.id]; if (ic && ic.ok) ctx.drawImage(ic, 640 - tw / 2 - 28, 246, 22, 22); ctx.fillText(s, 640, 262, 1180); }   // mise-c3 #9: 아이콘
  drawCards();
}
function drawCards() {
  boonRects().forEach((r, i) => {
    const b = G.boonOpts[i], sel = i === G.boonSel, fr = IMG[G.choiceKind === 'cross' ? 'ui_cross_card' : 'ui_boon_card'];
    if (fr && fr.ok) { ctx.save(); const k = sel ? 1.04 : 1, cx = r.x + r.w / 2, cy = r.y + r.h / 2; ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy); if (sel) { ctx.shadowColor = '#ffcf6a'; ctx.shadowBlur = 18; } else ctx.filter = 'brightness(0.72)'; ctx.drawImage(fr, r.x, r.y, r.w, r.h); ctx.restore(); }
    else { if (!draw9('ui_card', r.x, r.y, r.w, r.h, sel ? 1.45 : 1)) { ctx.fillStyle = '#17121f'; ctx.fillRect(r.x, r.y, r.w, r.h); } if (sel) { ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 3; ctx.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4); } }
    if (G.choiceKind === 'cross' && IMG.ui_cross_door && IMG.ui_cross_door.ok) { ctx.save(); ctx.beginPath(); ctx.ellipse(r.x + r.w / 2, r.y + 30 + (r.h - 62) / 2, (r.w - 50) / 2, (r.h - 62) / 2, 0, 0, 7); ctx.clip(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = sel ? 0.8 : 0.55; ctx.drawImage(IMG.ui_cross_door, r.x + 25, r.y + 48, r.w - 50, r.h - 62); ctx.restore(); }   // mise-c3 #7: 반쯤 열린 문
    ctx.shadowColor = '#000'; ctx.shadowBlur = 6;
    ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 24px ' + FONT; ctx.fillText(b.name, r.x + r.w / 2, r.y + r.h * (G.touch ? 0.36 : 0.40), r.w * 0.72);   /* final2v #12 */
    ctx.fillStyle = '#e9dcc0'; ctx.font = '15px ' + FONT; fillWrap(b.desc, r.x + r.w / 2, r.y + r.h * 0.52, r.w * (G.touch ? 0.74 : 0.8), 19, 3); ctx.shadowBlur = 0;   /* final #7 */   /* i18n-c1v N1: 폰에서 3째 줄이 번호와 겹침 */   // QA4: 긴 설명이 한 줄로 찌그러지던 것
    if (!G.touch) { ctx.fillStyle = '#8a8296'; ctx.font = '14px ' + FONT; ctx.fillText('[' + (i + 1) + ']', r.x + r.w / 2, r.y + r.h * 0.84); }   /* 폰엔 키보드 번호가 필요 없고 설명과 겹쳤다 */
  });
  ctx.textAlign = 'left';
}
// 기존 수치 위에 주차·축복 배율을 얹는다
(function () {
  const stat0 = DATA.stat, price0 = DATA.price;
  DATA.stat = function (id, lv) {
    const s = Object.assign({}, stat0.call(this, id, lv)); const u = typeof G !== 'undefined' && G.up; if (!u) return s;
    if (s.hp) { s.hp *= u.mon; if (s.dmg) s.dmg *= u.mon; } else { if (s.dmg) s.dmg *= u.trap; if (s.dps) s.dps *= u.trap; }
    return s;
  };
  DATA.price = function (item, slots) { const u = typeof G !== 'undefined' && G.up; if (G.freeSkel && item.id === 'skeleton') return 0; return Math.round(price0.call(this, item, slots) * (u ? u.price : 1)); };
})();
// ── 정예 용사 (V2R1 게임감독: 3일째부터 하루 1명 특수 용사, 주마다 늘어남) ──
const ELITES = {
  warrior: { name: '광전사', hp: 1.7, spd: 1.2, dmg: 1.3, col: '#ff5040', line: '피를 보여라!' },
  archer:  { name: '도굴꾼', hp: 0.9, spd: 1.5, dmg: 1.0, col: '#c080ff', line: '보물 냄새가 나는데?' },
  cleric:  { name: '퇴마사', hp: 1.5, spd: 1.0, dmg: 1.0, heal: 2.2, col: '#ffe070', line: '악마는 물러가라!' },
  mage:    { name: '대마법사', hp: 1.3, spd: 1.0, dmg: 1.7, col: '#70b0ff', line: '불꽃이여, 춤춰라!' },
};
function eliteCount() { const w = G.week || 1, eb = G.eliteBonus || 0; G.eliteBonus = 0; if (w === 1 && G.day < 3) return eb; return eb + 1 + Math.floor((w - 1) / 2) + (G.day >= 6 ? 1 : 0); }
function maybeElite(h) {
  const E = ELITES[h.type]; if (!E || h.scout || (G.elitesLeft || 0) <= 0) return;
  const EN = G.eliteN || (G.eliteN = {}), mn = Math.min(...Object.keys(ELITES).map(k => EN[k] || 0));
  if ((EN[h.type] || 0) > mn && G.spawnList.some(t => ELITES[t] && (EN[t] || 0) === mn)) return;   // QA4: 광전사만 84% → 덜 나온 정예부터
  if (Math.random() > 0.35 && G.spawnList.length > G.elitesLeft) return;   // 무리 중간쯤에 섞여 나온다
  G.elitesLeft--; EN[h.type] = (EN[h.type] || 0) + 1; h.elite = E; h.hp = h.maxHp = Math.round(h.maxHp * E.hp); h.sv = (h.sv || 1) * E.spd; h.vs = 1.12;
  h.bubble = { text: E.line, t: 2.5 }; toast('☠ 정예 「' + E.name + '」 등장!', 2.2); sfx('organ_sting');
}
// ── 판 사이 성장 「마왕의 유산」 (V2R1 게임감독: 판 사이 해금): 판이 끝날 때 SCORE/400 만큼 영혼을 모은다 ──
const LEGACY = [   // FUN-c1 #8: 유산은 숫자보다 「새 선택지」 — 규칙 축복은 영혼으로 해금된다
  { at: 5, name: '시작 골드 +40', apply: () => { G.gold += 40; } },
  { at: 4, name: '계약 해금: 피의 수확', unlock: 'harvest', apply: () => {} },
  { at: 20, name: '마왕 최대 HP +3', apply: () => { G.up.lordMax += 3; G.lordHp = G.up.lordMax; } },

  { at: 40, name: '레벨업 카드 4장', apply: () => { G.boonCards = 4; } },
  { at: 9, name: '계약 해금: 간수의 기쁨', unlock: 'captor', apply: () => {} },
  { at: 70, name: '첫 밤 무료 해골병', apply: () => { G.freeSkel = true; } },
  { at: 90, name: '발구르기 최대 충전 3', apply: () => { G.stompMax = 3; } },
];
function boonLocked(id) { const L = LEGACY.find(l => l.unlock === id); return !!L && souls() < L.at; }
function souls() { try { return +localStorage.getItem('pdl_souls') || 0; } catch (e) { return 0; } }
function legacyApply() { const s = souls(), on = []; for (const L of LEGACY) if (s >= L.at) { L.apply(); on.push(L.name); } G.legacyOn = on; if (on.length) G.legacyNote = { t: 6 }; }   // QA4: 유산이 적용돼도 아무 표시가 없었다
function legacyEarn() {
  if (G.soulsEarned != null) return; G.soulsEarned = Math.floor((G.score || 0) / 250);   /* fun-c1v #8: 한 판 약 5 → 8 */   // QA4: /150이면 한 판에 유산 전부 해금
  try { localStorage.setItem('pdl_souls', souls() + G.soulsEarned); } catch (e) {}
}
function legacyNext() { const s = souls(); return LEGACY.find(L => s < L.at) || null; }

const CROSS = [
  { name: '피의 계약', desc: '골드 +70 · 내일 용사 +3명', apply: () => { G.gold += 70; G.extraHeroes = (G.extraHeroes || 0) + 3; } },
  { name: '용병 해골', desc: '해골병 하나 공짜', apply: () => { G.freeSkel = true; } },
  { name: '검은 미사', desc: '마왕 HP +4 · 골드 -30', apply: () => { G.lordHp = Math.min(G.up.lordMax, G.lordHp + 4); G.gold = Math.max(0, G.gold - 30); } },
  { name: '저주받은 대장간', desc: '함정 하나 무료 강화(가장 싼 것)', apply: () => { const s = G.slots.filter(s => s.unit && !s.unit.maxHp && s.unit.lv < DATA.maxLv).sort((a, b) => a.unit.lv - b.unit.lv)[0]; if (s) { s.unit.lv++; floatText(s.x, s.y - 40, '강화!', '#ffd36b'); } else G.gold += 40; } },
  { name: '고요한 밤', desc: '아무 일 없음 · 이자를 한 번 더 (최대 +15G)', apply: () => { G.gold += Math.min(15, Math.floor(G.gold * 0.1)); } },
  { name: '공포의 소문', desc: '내일 용사 체력 -15% · 골드 -40', apply: () => { G.gold = Math.max(0, G.gold - 40); G.fearT = G.day; } },
  { name: '어둠의 굴착', desc: '골드 −120 · 설치 한도 +2', apply: () => { G.gold = Math.max(0, G.gold - 120); G.slotBonus = (G.slotBonus || 0) + 2; } },
  { name: '종지기 매수', desc: '골드 −80 · 이번 주 새벽 종이 15초 늦게', apply: () => { G.gold = Math.max(0, G.gold - 80); G.bellLate = G.week; } },
  { name: '도굴된 무덤', desc: '골드 +60 · 내일 정예 +1', apply: () => { G.gold += 60; G.eliteBonus = (G.eliteBonus || 0) + 1; } },
];
function maybeCrossroads() {
  if (G.day < ((G.week || 1) === 1 ? 4 : 2) || G.day % 2 || G.crossDone === G.day || G.screen !== 'play') return;
  if (G.crossWk !== G.week) { G.crossWk = G.week; G.crossUsed = []; }
  let pool = CROSS.filter(c => !G.crossUsed.includes(c.name) && !(c.name === '검은 미사' && G.lordHp >= (G.up ? G.up.lordMax : DATA.lordHp) * 0.8) && !(/굴착|매수/.test(c.name) && G.gold < 120));   /* fun-c2 #6 */ if (pool.length < 3) pool = CROSS.slice(); G.boonOpts = [];   // QA7: 한 주에 같은 갈림길 두 번 금지
  while (G.boonOpts.length < 3) G.boonOpts.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  G.boonSel = 0; G.choiceKind = 'cross'; G.screen = 'boon'; G.weekClearT = 0; G.endLock = 1.3;   /* QA7v: 설치 클릭이 카드를 집던 것 */ sfx('organ_sting');
}

// 패배 원인 한 줄 (V2R2 게임감독 2순위): 오늘 왕좌에 닿은 용사들
function leakLine() {
  const L = G.leaks || {}, k = Object.keys(L).sort((a, b) => L[b] - L[a]); if (!k.length) return '';
  const top = k[0], tip = { warrior: '앞을 막을 몬스터', archer: '벽 칸 석궁·눈', mage: '골렘(마법 저항)', cleric: '치유보다 빠른 화력', villager: '가시·불길로 한꺼번에', torchbearer: '불에 강하니 석궁·몬스터', rogue: '함정을 여러 겹 · 몬스터', sapper: '함정 대신 몬스터로 막기', bard: '음유시인부터 노리는 석궁', exorcist: '해골 대신 골렘·함정', climber: '2층 함정을 두껍게', shieldbearer: '방패를 넘는 불길·촉수', champion: '발구르기를 아껴 두기' }[top] || '방어';   // FABLE r3 감독: 모든 병종에 팁
  return '  —  ' + k.map(t => DATA.heroes[t].name + ' ' + L[t]).join(', ') + '명이 새어 나갔다. 필요한 것: ' + tip;
}

// ── 이어하기 (아이폰: 메모리·앱 전환으로 탭이 새로 열리면 「tap to start」부터 다시 하던 것) ──
// 밤의 상태는 순수한 데이터(약 8KB)라 그대로 저장한다. 낮 도중에 끊기면 그날 밤부터 다시.
const CKPT_KEY = 'pdl_ckpt1', CKPT_SKIP = { creep: 1, creepOld: 1, later: 1, toast: 1, texts: 1, lordBubble: 1, lordBubbleLater: 1, recOpen: 1, paused: 1, touch: 1 };
const CONT_BTN = { x: 440, y: 432, w: 400, h: 64 };
function ckptSave() {
  if (G.screen !== 'play' || G.phase !== 'night') return;
  try { localStorage.setItem(CKPT_KEY, JSON.stringify({ v: 1, at: Date.now(), g: G }, (k, v) => CKPT_SKIP[k] || typeof v === 'function' || (typeof HTMLCanvasElement !== 'undefined' && v instanceof HTMLCanvasElement) ? undefined : v)); } catch (e) {}
}
function ckptClear() { try { localStorage.removeItem(CKPT_KEY); } catch (e) {} G.ckpt = null; }
function ckptGet() {
  if (G.ckpt !== undefined) return G.ckpt;
  let c = null; try { c = JSON.parse(localStorage.getItem(CKPT_KEY) || 'null'); } catch (e) {}
  if (!c || c.v !== 1 || !c.g || !Array.isArray(c.g.slots) || c.g.slots.length !== G.slots.length) c = null;
  return (G.ckpt = c);
}
function ckptLoad() {
  const c = ckptGet(); if (!c) return false;
  const touch = G.touch; newGame(); const fresh = G.slots.map(s => [s.x, s.y]); Object.assign(G, c.g); G.slots.forEach((s, i) => { if (fresh[i]) { s.x = fresh[i][0]; s.y = fresh[i][1]; } });   /* 저장에는 칸 위치도 들어 있어서, 칸을 옮긴 뒤에도 이어하기는 옛 자리로 나왔다 */
  Object.assign(G, { touch, screen: 'play', phase: 'night', phaseT: 1, nightT: 6, irisT: 0, paused: false, later: [], texts: [], toast: null, heroes: [], corpses: [], shots: [], ckpt: c, titleT: 9, organDone: true, laughDone: true });
  try { buildCreep(); } catch (e) {}
  sfx('night_start'); toast('▶ ' + (G.week || 1) + '주차 · ' + G.day + '일째 밤부터', 2.4);
  return true;
}
function drawContBtn() {
  const c = ckptGet(), al = Math.max(0, Math.min(1, ((G.titleT || 0) - 3.0) / 0.8)); if (!c || al <= 0) return;
  const B = CONT_BTN, g = c.g; ctx.save(); ctx.globalAlpha = al; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(24,10,30,0.86)'; roundRect(B.x, B.y, B.w, B.h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,120,' + (0.55 + 0.3 * Math.sin(G.time * 3)) + ')'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffe2a0'; ctx.font = 'bold 24px ' + FONT; ctx.fillText(G.touch ? '▶ 이어하기' : '▶ 이어하기 [C]', 640, B.y + 22);
  ctx.fillStyle = '#d8cfe8'; ctx.font = '15px ' + FONT; ctx.fillText((g.week || 1) + '주차 · ' + g.day + '일째 밤부터', 640, B.y + 47);
  if (G.newArm && performance.now() - G.newArm < 2500) { ctx.fillStyle = 'rgba(8,4,12,0.92)'; roundRect(390, 506, 500, 34, 10); ctx.fill(); ctx.fillStyle = '#ffb08a'; ctx.font = 'bold 16px ' + FONT; ctx.fillText('한 번 더 누르면 새 판 — 이어하기는 다음 밤에 덮어써요', 640, 523, 480); }   // FABLE r3 감독: 오탭 확인
  ctx.restore();
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('pagehide', () => ckptSave());
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { if (document.hidden) ckptSave(); });   // 밤에 산 것까지 남긴다
}
