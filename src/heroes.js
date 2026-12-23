// heroes: 용사 이동·공격 상태 기계 (게임 감독 L2 권고로 새로 짬 — 걷기/따라가기/버티기/공격/기절을 분리)
// 상태: walk(제 속도) · follow(앞사람 뒤를 일정 간격으로) · hold(막혔거나 사거리 안) · attack(예비→타격→여운) · stun
'use strict';
const HERO_GAP = 56;          // 줄 간격(px, 길 거리)
const ATK_WIND = 0.15, ATK_REC = 0.18;
// 사용자: 유령은 낮은 확률로 빙의해서 적을 우리 편으로 — 용사가 미쳐서 돌아서 동료를 친다
const POSSESS = { ch: 0.2, t: 9, dmgMul: 1.6, minDmg: 12, cd: 0.9, reach: 54 };
function ghostPossessCheck() {
  if (G.possBack && AMB() >= G.possBackT) {   // 빙의 2초 동안 ×1로 보여 준다 → FABLE r3 공포: 나머지도 ×2까지만 (×4에서 9초가 2초 만에 지나가던 것), 끝나고 0.8초 뒤 원래 배속
    const mid = Math.min(G.possBack, 2), any = G.heroes.some(h => h.possessed && !h.dead);
    if (any) { if (G.speed === 1) G.speed = mid; G.possBackT = AMB() + 0.8; }
    else { if (G.speed === mid || G.speed === 1) G.speed = G.possBack; G.possBack = 0; } }
  if (G.phase !== 'day' || typeof VEIL_ST === 'undefined') return;
  if (!G.ghostTip && VEIL_ST.some(S => S.on && (S.lastEnv || 0) > 0.5)) { G.ghostTip = true; let n = 0; try { n = +localStorage.getItem('pdl_ghostTip') || 0; } catch (e) {} if (n < 3) { try { localStorage.setItem('pdl_ghostTip', n + 1); } catch (e) {} toast('👻 유령이 떠돈다 — 닿은 용사는 가끔 빙의되어 동료를 공격한다', 3); } }   // UX: 처음 몇 판은 유령이 무엇인지 알려 준다
  VEIL_ST.forEach((S, i) => { if (!S.on || S.possessed || (S.lastEnv || 0) < 0.5) return; const [f, gx] = MOON_VEILS[i];
    for (const h of G.heroes) { if (h.dead || h.floor !== f || h.possessed || h.mad || DATA.heroes[h.type].boss || Math.abs(h.x - gx) > 28) continue;
      if (h.ghostSeen === S.t0) continue; h.ghostSeen = S.t0; if (Math.random() >= POSSESS.ch) continue;
      S.possessed = true; S.t0 = Math.min(S.t0, AMB() - 4 - S.hold);   // 유령은 몸속으로 들어가 사라진다
      if (G.speed > 1 || G.possBack) { G.possBack = G.possBack || G.speed; G.possBackT = AMB() + 2; G.speed = 1; }   // FABLE r3 손맛: 배속을 먼저 내려야 멈춤·흔들림이 ×4에서도 온전히
      h.possessed = { t: 0, cd: 0.2 }; h.atkT = null; h.moving = false; h.bubble = { text: pick(['으… 으아아!', '머릿속에… 누가…', '…죽여라…', '하하… 하하하!']), t: 2 };
      burst(h.x, h.y - 50, '#9fffd8', 18, 120); SFX_POS = { x: h.x, f: h.floor }; sfx('possess_enter'); if (!G.possSaid) { G.possSaid = true; G.later.push({ t: 0.9, fn: () => playVoice('nar_possess') }); } h.hsUsed = 0; fxHit(h, 10); fxGlobal(6); G.slowF = Math.max(G.slowF || 0, 18); fxZoom(1.08, h.x, h.y - 50, 0.6); fxTrauma(0.35); G.possFlash = 2; h.possessed.back = 12;   /* FABLE r4: 뒤로 밀림은 8프레임에 걸쳐 */   /* FABLE r1 손맛: A급 사건 */ h.possessed.voT = 2.6 + Math.random();   /* 빙의 순간: 끌리는 신음 → 짧은 「악!」 */
      { let said = false; for (const o of G.heroes) { if (o === h || o.dead || o.possessed || o.floor !== h.floor || DATA.heroes[o.type].boss) continue; const back = h.s - o.s; if (back < 0 || back > 120) continue; o.stunT = Math.max(o.stunT || 0, back > 70 ? 0.3 : 0.5); fxHit(o, 0, -(o.dir || 1) * 10, 0, 12); if (!said && Math.random() < 0.3) { said = true; h.bubble.t = 0.6; G.later.push({ t: 0.6, fn: () => { if (!o.dead) o.bubble = { text: '…어이?', t: 1.2 }; } }); } } }   /* FABLE r5 공포: 뒤따르던 동료가 멈칫한다 */
      { const top = VIEW.fill && h.floor === 0; floatText(h.x + (top ? 78 : 0), h.y - DATA.heroes[h.type].h - (top ? 30 : 96), '빙의!', '#9fffd8'); } toast('👻 유령이 빙의했다 — 미친 용사가 동료를 공격한다!', 2.4); break; } });
}
function possessHit(h, d, v) {   // FABLE r1 손맛: 빙의 타격 — 예비동작 뒤에 맞고, 양쪽이 멈칫하고, 밀려난다
  if (!v || v.dead) return; const P = h.possessed, vm = v.maxHp || v.hp, dmg = Math.max(POSSESS.minDmg, d.dmg * POSSESS.dmgMul, vm * (v.elite || DATA.heroes[v.type].boss ? 0.06 : 0.25));   // FABLE r2 공포: 상대 체력에 맞춰 어느 날이든 동료를 잡는다
  damageHero(v, dmg, 'ghost', { kx: -h.dir * 14, kf: 8, hs: 6 }); fxHit(h, 4); fxTrauma(0.15); burst(v.x, v.y - 40, '#9fffd8', 8, 110);
  SFX_POS = { x: v.x, f: v.floor }; sfx('hit_bone', { x: v.x }); if (v.dead) sfx('kill_sting', { x: v.x, f: v.floor }); P.swing = { x: v.x, y: v.y, t: 0.2 };
  if (v.dead) { P.kills = (P.kills || 0) + 1; fxGlobal(4); { const c = G.corpses[G.corpses.length - 1]; if (c && c.type === v.type && Math.abs(c.x - v.x) < 2) fxHit(c, 12, -h.dir * 32, 0, 10); }   /* FABLE r2: 동료 살해는 시체에 정예 단 */ floatText(v.x, v.y - DATA.heroes[v.type].h - 30, '동료 살해!', '#9fffd8'); }
}
function possessEnd(h) {   // FABLE r1 공포: 영혼이 타 버리는 끝 박자 — 멈칫, 위로 타오름, 검은 재 실루엣
  const P = h.possessed, d = DATA.heroes[h.type], k = P.kills || 0;
  fxGlobal(7); burst(h.x, h.y - 50, '#ffffff', 16, 140); burst(h.x, h.y - 70, '#9fffd8', 28, 190); SFX_POS = { x: h.x, f: h.floor }; sfx('possess_end');
  (G.ashes || (G.ashes = [])).push({ type: h.type, x: h.x, y: h.y, h: d.h, dir: h.dir, t: 0 });
  if (k) { const g = 4 * k; G.gold += g; floatText(h.x, h.y - d.h - 40, '유령의 몫 +' + g + 'G', '#9fffd8'); }
  if (Math.random() < 0.35 && !G.lordBubble) G.lordBubble = { text: pick(['집세는 영혼으로 받는다.', '손님이 손님을 치우는군.']), t: 3 };
  h.hp = 0; h.ash = true; damageHero(h, 1, 'ghost');
}
function updatePossessed(h, d, dt) {   // 빙의된 용사: 뒤로 돌아서 뒤따라오던 동료를 친다, 9초 뒤 영혼이 타 버린다
  const P = h.possessed; P.t += dt; P.cd -= dt; h.stunT = 0; P.voT = (P.voT || 0) - dt;
  if (P.back > 0) { const b = Math.min(P.back, 90 * dt); P.back -= b; h.s -= b; }
  if (P.voT <= 0 && P.t < POSSESS.t - 1.5) { P.voT = 2.2 + Math.random() * 1.4; SFX_POS = { x: h.x, f: h.floor }; let n; do { n = 'possess_mad_' + (1 + Math.floor(Math.random() * 3)); } while (n === P.lastVo); P.lastVo = n; sfx(n); }   // 미친 중얼거림·킥킥 웃음
  if (P.t >= POSSESS.t) { possessEnd(h); return; }
  let v = null, bd = 1e9; for (const o of G.heroes) { if (o === h || o.dead || o.possessed || o.floor !== h.floor) continue; const dd = (h.s - o.s); if (dd > -10 && dd < POSSESS.reach && dd < bd) { bd = dd; v = o; } }
  if (h.atkT != null) { const before = h.atkT; h.atkT += dt; h.state = 'attack'; h.moving = false; if (before < ATK_WIND && h.atkT >= ATK_WIND) possessHit(h, d, P.victim); if (h.atkT >= ATK_WIND + ATK_REC) { h.atkT = null; P.victim = null; } return; }
  if (v && P.cd <= 0 && P.t < POSSESS.t - 0.4) { P.cd = POSSESS.cd; h.atkT = 0; h.state = 'attack'; h.moving = false; h.atkSlot = null; P.victim = v; return; }
  if (!v) { const ns = h.s - 34 * dt, p = pathPos(ns); if (p.floor === h.floor) { h.s = ns; h.moving = true; h.state = 'walk'; } else { h.moving = false; h.state = 'hold'; } }
  else { h.moving = false; h.state = 'hold'; }
}
function heroTargets(h, d) {
  let block = null, target = null;
  if (h.floor >= 0) for (const s of monstersOnFloor(h.floor)) {
    const ahead = (s.x - h.x) * h.dir;
    const reach = 24 + 0.22 * d.h * (typeof RIG_SCALE === 'number' ? RIG_SCALE : 1) + (s.unit.type === 'golem' ? 26 : 14);   // V2R1: 몸이 겹치지 않게 키·몬스터 폭에 맞춘 거리
    if (ahead > -12 && ahead < reach) block = s;
    else if (!d.range && ahead > -12 && ahead < reach + 46 && !h.crowd) h.crowdT = s;   // QA2: 둘째 줄도 어깨 너머로 찌른다
    if (d.range && ahead > -12 && ahead < d.range && (!target || Math.abs(s.x - h.x) < Math.abs(target.x - h.x))) target = s;
  }
  if (!d.range) { target = block || h.crowdT || null; h.isCrowd = !block && !!h.crowdT; h.crowdT = null; }
  if (G.fog && G.fog.floor === h.floor && d.range) { target = null; if (!h.fogged) { h.fogged = true; floatText(h.x, h.y - d.h - 20, '안 보여!', '#c8e8d0'); } }
  return { block, target };
}
function heroStrike(h, d, slot) {
  const u = slot && slot.unit; if (!u || u.dead) return;
  const mdmg = (d.range && u.type === 'golem' ? d.dmg * DATA.monsterRules.golemRangedResist : d.dmg) * (G.hm ? G.hm.dmg : 1) * (h.elite ? h.elite.dmg : 1) * (h.isCrowd ? 0.5 : 1);   // 둘째 줄은 어깨 너머라 절반
  if (mdmg < d.dmg && !u.resShown) { u.resShown = true; floatText(slot.x, slot.y - 110, '돌 피부!', '#a8c8ff'); }
  u.hp -= mdmg; u.hurt = 0.15; u.x = slot.x; fxHit(u, 3, 5 * h.dir, 0, 5);
  if (d.range) G.shots.push({ kind: h.type === 'mage' ? 'bolt' : 'harrow', x: h.x, y: h.y - 40, tx: slot.x, ty: slot.y - 35, t: 0, dur: 0.25 });
  else { sfx(u.type === 'golem' ? 'hit_stone' : 'hit_bone', { x: slot.x }); fxHit(h, 2); }   // 재질별 타격음
  burst(slot.x, slot.y - 35, '#ddd', 4, 80);
  if (u.hp <= 0) { u.dead = true; u.deadT = 0; u.hp = 0; fxHit(u, 5, 10 * h.dir, 0, 8); fxTrauma(u.type === 'golem' ? 0.25 : 0.12); sfx('mon_die'); burst(slot.x, slot.y - 30, '#9a9a9a', 20, 170); maybeSplitBlade(slot, u); }
}
function bardAura(h) {   // D-50 2회차: 음유시인 노래 — 같은 층 160px 안 용사 +25%
  if (h.type === 'bard' || h.floor < 0) return 1;
  for (const b of G.heroes) if (b.type === 'bard' && !b.dead && b.floor === h.floor && Math.abs(b.x - h.x) < DATA.heroes.bard.aura.r) return DATA.heroes.bard.aura.spd;
  return 1;
}
function heroReachThrone(h, d) {
  h.dead = true; h.reached = true; G.leaks = G.leaks || {}; G.leaks[h.type] = (G.leaks[h.type] || 0) + 1;
  if (d.boss && (G.week || 1) >= 2) G.bossReached = true;   // AAA-c1v: 1주차 보스는 즉사 대신 HP −8 (탱커 조합 3판 모두 1주차에 졌다)
  if (d.boss && (G.week || 1) < 2) { G.lordHp -= 8; G.lordHit = 0.8; fxTrauma(0.8, true); sfx('impact_low'); floatText(1160, 410, '-8', '#ff4040'); G.lordBubble = { text: '크윽… 이번만 봐주마!', t: 3 }; return; }
  if (d.steal && G.gold > 0) { const st = Math.min(G.gold, d.steal); G.gold -= st; floatText(1080, 400, '도둑맞았다! -' + st + 'G', '#ffd36b'); }
  const dmg = h.rush ? Math.max(0, Math.min(Math.ceil(d.power / 2), 6 - (G.bellDmg || 0))) : d.power;   /* 사용자: 종 뒤 달려온 용사도 제대로 깎는다 (공격력 절반·올림, 하루 최대 6 — 2026-12-23 사용자가 5에서 6으로) */ if (h.rush) G.bellDmg = (G.bellDmg || 0) + dmg;   // AAA-c1 #1: 종 피해는 하루 최대 3 (7일째 절벽 없애기)
  G.lordHp -= dmg; if (G.lordHp <= 0 && !G.killer) G.killer = h.type; G.lordHit = dmg ? 0.5 : 0.15;   /* QA7 */ if (dmg) { fxGlobal(4); fxTrauma(0.45, true); sfx('impact_low'); sfx('lord_hurt'); } else fxTrauma(0.12);   /* FABLE r6 손맛: 피해 0(종 한도)일 때는 크게 흔들지 않는다 */
  if (G.lordHp <= 5 && !G.throneSaid) { G.throneSaid = true; playVoice('nar_throne', { force: true }); } burst(1150, 520, '#ff5050', 24, 200);
  floatText(1160, 440, dmg ? '-' + dmg : '종 피해 한도', dmg ? '#ff6060' : '#d8c8a0');
  G.lordBubble = { text: pick(DATA.lines.lordHurt), t: 2 };
}
function updateHeroes(dt) {
  // 앞선 순서대로 위치 계산
  G.heroes.sort((a, b) => b.s - a.s);
  for (const h of G.heroes) {
    const p = pathPos(h.s); h.x = p.x; h.y = p.y; h.floor = p.floor;
    // 수직 통로에선 내려간 뒤 갈 방향을 미리 본다 (뒤로 걷는 것처럼 보이지 않게)
    if (p.floor >= 0) { h.dir = FLOOR_DIR[p.floor] * (h.possessed ? -1 : 1); h.inShaft = false; }
    else { const nf = SEG_FLOOR[p.seg + 1]; if (nf != null && nf >= 0) h.dir = FLOOR_DIR[nf]; h.inShaft = true; }
  }
  ghostPossessCheck();
  let leader = null;   // 바로 앞의 살아 있는 용사
  for (const h of G.heroes) {
    if (h.dead) continue; SFX_POS = { x: h.x, f: h.floor };
    const d = DATA.heroes[h.type];
    if (h.possessed) { h.atkCd -= dt; h.hurt = Math.max(0, h.hurt - dt); if (h.bubble) { h.bubble.t -= dt; if (h.bubble.t <= 0) h.bubble = null; } leader = h; updatePossessed(h, d, dt); continue; }
    h.atkCd -= dt; h.slowT -= dt; h.hurt = Math.max(0, h.hurt - dt); h.resT = (h.resT || 0) - dt; h.flashCd = (h.flashCd || 0) - dt;
    if (h.jumpT > 0) h.jumpT -= dt;
    if (h.bubble) { h.bubble.t -= dt; if (h.bubble.t <= 0) h.bubble = null; }
    if (G.fog && G.fog.floor === h.floor && !d.noSlow) { h.slowT = Math.max(h.slowT, 0.2); h.slow = Math.max(h.slow || 0, DATA.cameo.doctor.fogSlow); }
    // 성직자 치유 (기절 중엔 못 함)
    if (d.heal && !(h.stunT > 0)) {
      h.healCd -= dt;
      if (h.healCd <= 0) {
        h.healCd = d.healCd; let healed = false;
        for (const o of G.heroes) if (!o.dead && o !== h && o.hp < o.maxHp && Math.hypot(o.x - h.x, o.y - h.y) < d.healR && !(G.time - (o.healedAt || -9) < 1.2)) { o.healedAt = G.time; /* QA4: 치유 겹침 제한 */ o.hp = Math.min(o.maxHp, o.hp + d.heal * (G.hm ? G.hm.heal : 1) * (h.elite && h.elite.heal ? h.elite.heal : 1)); healed = true; burst(o.x, o.y - 40, '#fff2b0', 4, 50); }
        if (healed) burst(h.x, h.y - 70, '#fff2b0', 6, 60);
      }
    }
    const me = leader; leader = h;
    if (me && me.possessed && !me.dead && me.floor === h.floor && me.s - h.s < 46 && !(h.stunT > 0)) {   // 빙의된 동료가 막아서면 맞서 싸운다
      if (h.atkT != null) { h.atkT += dt; h.state = 'attack'; h.moving = false; if (h.atkT >= ATK_WIND + ATK_REC) h.atkT = null; continue; }
      if (h.atkCd <= 0) { h.atkCd = d.cd; h.atkT = 0; h.atkSlot = null; h.state = 'attack'; h.moving = false; const tg = me; G.later.push({ t: ATK_WIND, fn: () => { if (!tg.dead && !h.dead) { damageHero(tg, d.dmg * 0.8, 'ally', { kx: h.dir * 8, hs: 3 }); sfx('hit_bone', { x: tg.x }); } } }); continue; }   /* 예비동작 뒤에 맞는다 */
      h.state = 'hold'; h.moving = false; continue; }
    h.qi = me && !me.moving && me.floor === h.floor && Math.abs(me.s - h.s) < 60 ? (me.qi || 0) + 1 : 0;   // 멈춘 줄에서 몇 번째인지
    if (h.slipT > 0) { h.slipT -= dt;   // FABLE r4 게임감독: 비집기는 앞뒤 30px가 빈 자리에 내려선다 (최대 2.5초 더)
      if (h.slipT <= 0 && !G.bellRung && (h.slipX = (h.slipX || 0) + dt) < 2.5)
        for (const o of G.heroes) if (o !== h && !o.dead && !o.possessed && o.floor === h.floor && Math.abs(o.s - h.s) < 30) { h.slipT = dt; break; }
      if (h.slipT <= 0) h.slipX = 0; }
    if (G.bellRung && !d.boss && h.floor >= 0) { h.slipT = Math.max(h.slipT || 0, 0.3); h.rush = 2.5; }
    if (h.stunT > 0) { h.stunT -= dt; h.state = 'stun'; h.atkT = null; h.moving = false; continue; }
    let { block, target } = heroTargets(h, d);
    if (h.slipT > 0) { block = null; target = null; }   // QA5: 비집고 지나가는 중엔 싸우지 않는다
    // 공격 진행 중: 예비 → 타격 → 여운 (그동안 제자리)
    if (h.atkT != null) {
      const before = h.atkT; h.atkT += dt; h.state = 'attack'; h.moving = false;
      if (before < ATK_WIND && h.atkT >= ATK_WIND) heroStrike(h, d, h.atkSlot);
      if (h.atkT >= ATK_WIND + ATK_REC) h.atkT = null;
      continue;
    }
    if (target && h.atkCd <= 0) { h.atkCd = d.cd; h.atkT = 0; h.atkSlot = target; h.state = 'attack'; h.moving = false; continue; }
    if (block || (d.range && target)) { h.state = 'hold'; h.moving = false; continue; }
    // D-50 3회차: 등반가 — 1층에 들어서면 바깥벽을 타고 2층으로
    if (d.climb && !h.climbed && h.floor === 0 && h.x > 640) { h.climbed = true; h.climbT = 1.1; h.climbFrom = { x: h.x, y: h.y }; h.s = SEG_START[3] + (PATH[3][0] - h.x);   /* 1층 가운데에서 밧줄로 바로 아래층 같은 자리로 */ const p = pathPos(h.s); h.x = p.x; h.y = p.y; h.floor = p.floor; floatText(h.x, h.y - 90, '밧줄 타고 아래층으로!', '#ffd080'); sfx('arrow'); }
    if (h.climbT > 0) { h.climbT -= dt; h.moving = false; continue; }
    // D-50 3회차: 퇴마사 — 주변 해골병을 정화한다
    if (d.purge && h.floor >= 0 && !(h.stunT > 0)) { h.purgeCd = (h.purgeCd || 0) - dt; if (h.purgeCd <= 0) { h.purgeCd = d.purge.cd; let hit = 0;
      for (const s of allSlots()) { const u = s.unit; if (!u || u.dead || u.type !== 'skeleton' || s.floor !== h.floor || Math.abs(s.x - h.x) > d.purge.r) continue; u.revived = true; u.hp -= u.maxHp * d.purge.k; u.hurt = 0.2; hit++; burst(s.x, s.y - 40, '#cfe8ff', 6, 60); if (u.hp <= 0) { u.hp = 0; u.dead = true; u.deadT = 0; floatText(s.x, s.y - 80, '정화됨', '#cfe8ff'); } }
      if (hit) { h.purgeFx = 0.5; sfx('organ_sting'); } } }
    if (h.purgeFx > 0) h.purgeFx -= dt;
    // D-50 2회차: 공병 — 바닥 함정 앞에서 멈춰 해체한다
    if (d.disarm && h.floor >= 0 && !(h.stunT > 0)) {
      if (h.workT > 0) { h.workT -= dt; h.moving = false; h.state = 'attack'; if (h.workT <= 0 && h.workSlot && h.workSlot.unit) { h.workSlot.unit.disarmT = d.disarm; floatText(h.workSlot.x, h.workSlot.y - 70, '해체!', '#ffb040'); sfx('hit_metal'); burst(h.workSlot.x, h.workSlot.y - 10, '#ffb040', 8, 90); h.workSlot = null; } continue; }
      const tg = G.slots.find(s => s.floor === h.floor && s.unit && /^(spike|fire|crossbow|eye)$/.test(s.unit.type) && !s.unit.sapped && Math.abs(s.x - h.x) < DATA.stat(s.unit.type, s.unit.lv).range + 12);   /* AAA-c2 #6: 찔리기 전에 멈춘다 */
      if (tg) { tg.unit.sapped = true; h.workT = 1.4; h.workSlot = tg; h.bubble = { text: pick(['어디 보자…', '딸깍.', '이건 쉽지.', '선 하나만 끊으면…']), t: 1.4 }; h.moving = false; continue; }
    }
    // 이동: 히트스톱 중엔 그 자리 (미끄러짐 방지)
    if (h.hsSim > 0) { h.hsSim -= dt; h.moving = false; continue; }   // 시뮬 시간 기준(시뮬·배속에서도 끝남)
    const slowF = (h.slowT > 0 && !d.noSlow) ? (1 - h.slow) : 1;
    const v = (h.rush || (h.slipT > 0 ? 0.6 : 1)) * d.speed * slowF * (G.hm ? G.hm.spd : 1) * (h.sv || 1) * emptyRush(h) * bardAura(h) * (h.hp < h.maxHp * 0.3 && typeof affixOn === 'function' && affixOn('blood') ? 1.6 : 1);   // QA: 빈 층은 서둘러 지나간다 (볼거리 없는 34초 줄이기)
    if (h.qi >= 2 && !(h.slipT > 0) && h.floor >= 0 && !d.boss && !h.elite) { h.jamT = (h.jamT || 0) + dt; if (h.jamT > 0.9) { h.jamT = 0; h.slipT = 1.4;   /* FUN-c1 #1: 몬스터 하나가 막는 건 2명까지 — 나머지는 비집고 아래층으로 */ h.bubble = h.bubble || { text: pick(['비켜!', '먼저 간다!', '틈이 있다!']), t: 1.4 }; } } else if (!(h.slipT > 0)) h.jamT = 0;   // QA5: 1층 정체(24명) — 넷째부터는 4초 뒤 비집고 지나간다
    const maxS = me && (!(h.slipT > 0) || h.inShaft || me.inShaft) ? me.s - (me.moving ? HERO_GAP : (h.gapR || (h.gapR = (d.range ? 24 : 30) + Math.random() * 8))) : Infinity;   /* QA6: 20px 클론 울타리 → 28~40 */   // QA2: 앞사람이 막혀 서면 바짝 붙어 같이 싸운다 (한 줄 13명 정체 풀기)
    const ns = Math.min(h.s + v * dt, Math.max(h.s, maxS));
    const step = ns - h.s;
    h.s = ns;
    // 앞사람이 멈춰 있으면 follow → hold. 조금씩 움직일 땐 걷기 유지(깜빡임 방지: 이력 0.2초)
    if (step > v * dt * 0.25) { h.moving = true; h.idleT = 0; h.state = maxS < Infinity && step < v * dt * 0.95 ? 'follow' : 'walk'; }
    else { h.idleT = (h.idleT || 0) + dt; if (h.idleT > 0.2) { h.moving = false; h.state = 'hold'; } }
    h.walkS = (h.walkS || 0) + step;
    if (h.s >= PATH_LEN) heroReachThrone(h, d);
  }
}
// 그리기용 자세: 예비(뒤로 젖힘) → 타격(앞으로 찌름) → 여운
function heroAttackPose(h) {
  if (h.atkT == null) return { x: 0, r: 0 };
  const t = h.atkT;
  if (t < ATK_WIND) { const e = (t / ATK_WIND) ** 2; return { x: -4 * e * h.dir, r: -0.12 * e * h.dir }; }
  const k = (t - ATK_WIND) / ATK_REC;
  if (k < 0.25) return { x: 10 * h.dir, r: 0.24 * h.dir };
  const e = (1 - (k - 0.25) / 0.75) ** 2; return { x: 10 * e * h.dir, r: 0.24 * e * h.dir };
}

function emptyRush(h) {   // 그 층에 내 함정·몬스터가 하나도 없으면 1.8배 (낮마다 층별로 한 번만 센다)
  if (h.floor == null || h.floor < 0) return 1; const c = G.emptyFl || (G.emptyFl = {}); const key = G.day + ":" + h.floor;
  if (c[key] == null) c[key] = !G.slots.some(s => s.floor === h.floor && s.unit);
  return c[key] ? 1.8 : 1;
}
