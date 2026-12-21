// rig: 관절 실루엣 (D-36). 조각 그림(assets/rig/<name>/) + rig.json 관절 → 코드로 걷기·공격·피격을 만든다.
// 종이 인형 금지: 몸 전체를 기울이지 않고, 골반·몸통·머리·팔·다리를 각각 돌린다.
'use strict';
const CLASS_RIM = {   // AAA-c1 #3: 직업 가장자리 빛 (정예 색이 있으면 정예 색이 먼저)
  warrior: '#b8c8ff', archer: '#9fe08a', mage: '#c894ff', cleric: '#ffe2a0', villager: '#ff9a58', torchbearer: '#ffb060',
  rogue: '#6fd4ff', shieldbearer: '#e6e6e6', sapper: '#ffb040', bard: '#f0a0ff', exorcist: '#cfe8ff', climber: '#ffd080', champion: '#ffd060' };
const RIG_NAMES = ['warrior', 'archer', 'mage', 'cleric', 'champion', 'skeleton', 'golem', 'lord', 'lord_paint', 'doctor', 'ronin', 'villager', 'torchbearer', 'rogue', 'shieldbearer', 'sapper', 'bard', 'boneking'];
const RIGS = {};
const RIG_SCALE = 1.32;   // 마리오네트는 가늘어서 키를 키운다 (천장 140 안에서 최대 128)
function loadRigs() {
  if (typeof fetch !== 'function' || typeof Image !== 'function') return;
  for (const name of RIG_NAMES) {
    fetch('assets/rig/' + name + '/rig.json').then(r => r.ok ? r.json() : null).then(j => {
      if (!j || !j.order) return;
      const R = { name, j, parts: {}, left: j.order.length, ready: false };
      for (const p of j.order) {
        const im = new Image(), st = { __stub: true, complete: false, width: 0, height: 0, __url: 'assets/rig/' + name + '/' + p + '.png', __img: null };   // 메모리: 조각 원본(전부 풀면 309MB)은 줄인 그림을 만든 뒤 내려놓는다 — 다시 필요하면 그때 불러온다
        im.onload = () => { st.width = im.naturalWidth; st.height = im.naturalHeight; st.__img = im; st.complete = true; if (--R.left === 0) { rigPrepare(R); R.ready = true; } };
        im.onerror = () => { R.bad = true; };
        im.src = st.__url;
        R.parts[p] = st;
      }
      RIGS[name] = R;
    }).catch(() => {});
  }
}
function rigReady(name) { const R = RIGS[name]; return R && R.ready && !R.bad ? R : null; }
// 다리 길이·보폭 같은 값은 한 번만 계산
function rigPrepare(R) {
  const J = R.j.joints, len = (a, b) => Math.hypot(J[b][0] - J[a][0], J[b][1] - J[a][1]);
  if (R.j.seated || !J.foot_f) { R.groundY = R.j.h; R.leg = 1; R.strideLen = 1; R.hasCape = R.j.order.includes('cape'); return; }
  R.thigh = len('hip_f', 'knee_f'); R.shin = len('knee_f', 'foot_f');
  R.leg = R.thigh + R.shin;
  R.groundY = Math.max(J.foot_f[1], J.foot_b[1]);
  R.hasCape = R.j.order.includes('cape'); R.hasSkirt = R.j.order.includes('skirt');
  // 실제 보폭 재기 (V2R2 게임감독: 그리는 쪽과 같은 디딤 규칙 cos(p)<0 → 앞발). 디딤 시작(p=π/2)~끝(p=3π/2) 동안 앞발이 골반 기준으로 뒤로 간 거리 × 2
  const fxAt = p => { const P = rigPose(R, { p, wb: 1, atk: null, weapon: 'sword', hit: 0, idleT: 0 }); return rigFoot(R, P.hipF, P.kneeF, 'f').x; };
  const lo = Math.min(fxAt(Math.PI / 2), fxAt(Math.PI * 1.5)), hi = Math.max(fxAt(Math.PI / 2), fxAt(Math.PI * 1.5));
  R.strideLen = hi > lo ? 2 * (hi - lo) : 4 * R.leg * Math.sin(SWING);
}

// ---------- 자세 ----------
// 각도(라디안)는 그림 좌표 기준(오른쪽을 봄). 양수 = 시계 방향.
// 다리: 음수 = 발이 앞으로. 무릎: 양수 = 발이 뒤로 접힘. 팔: 양수 = 손이 뒤로(위로) 돌아감. 몸통: 양수 = 앞으로 숙임.
const SWING = 0.34;                      // 엉덩이 흔들림 폭 (약 17°): 긴 다리라 좁게
function rigStride(R) { return R.strideLen || 4 * R.leg * Math.sin(SWING); }   // 한 주기(두 걸음) 동안 골반이 가는 거리(그림 픽셀)
function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
function rigPose(R, s) {
  // s: { p: 걷기 위상, wb: 걷기 섞임 0~1, atk: 공격 시간 or null, weapon, hit: 0~1, hitDir, stun, idleT, speed }
  const P = { pel: 0, torso: 0, head: 0, hipF: 0, kneeF: 0.06, hipB: 0, kneeB: 0.06, shF: 0, elF: -0.12, shB: 0, elB: -0.1, squash: 1 };
  const wb = s.wb, p = s.p;
  // 1) 걷기
  if (wb > 0) {
    const sp = Math.sin(p), cp = Math.cos(p);
    P.hipF += -SWING * sp * wb; P.hipB += SWING * sp * wb;
    P.kneeF += 0.7 * Math.pow(Math.max(0, cp), 1.4) * wb;          // 앞으로 나가는 다리만 무릎을 접는다
    P.kneeB += 0.7 * Math.pow(Math.max(0, -cp), 1.4) * wb;
    P.shF += 0.32 * sp * wb; P.shB += -0.26 * sp * wb;                 // 팔은 다리와 반대로
    P.elF += -0.22 * Math.max(0, -sp) * wb; P.elB += -0.18 * Math.max(0, sp) * wb;
    P.torso += (0.07 + 0.025 * Math.sin(2 * p)) * wb;                  // 앞으로 숙이고 디딜 때마다 살짝 꺾임
    P.head += -0.045 * wb - 0.02 * Math.sin(2 * p) * wb;               // 머리는 흔들림을 덜어 낸다(안정)
  }
  // 2) 멈춰 있을 때 숨쉬기
  const idle = 1 - wb, br = Math.sin(s.idleT * 2.2);
  P.torso += idle * 0.012 * br; P.head += idle * -0.01 * br; P.shF += idle * 0.03 * br; P.shB += idle * -0.025 * br;
  P.kneeF += idle * 0.05; P.kneeB += idle * 0.05; P.hipF += idle * -0.04; P.hipB += idle * 0.04;
  // 3) 공격 (무기마다 다름): 예비 → 타격 → 여운
  if (s.atk != null) rigAttack(P, s.atk, s.weapon, s.W, s.REC);
  // 6) 쓰러짐(0~1): 무릎이 꺾이고 몸통이 앞으로 무너지며 팔이 늘어진다
  if (s.die > 0) { const k = smooth(s.die); P.kneeF += 1.7 * k; P.kneeB += 1.5 * k; P.hipF += -0.75 * k; P.hipB += -0.55 * k; P.torso += 1.05 * k; P.head += 0.5 * k; P.shF += -0.5 * k; P.shB += -0.35 * k; P.elF += 0.3 * k; }
  // 4) 맞음: 몸통이 뒤로 튀고 머리가 늦게 따라옴
  if (s.hit > 0) { const k = s.hit; P.torso -= 0.32 * k; P.head += 0.18 * k; P.shF += 0.35 * k; P.shB += 0.25 * k; P.kneeF += 0.2 * k; P.kneeB += 0.2 * k; }
  // 5) 기절: 무릎이 풀리고 머리가 흔들린다
  if (s.stun) { const w = Math.sin(s.idleT * 7); P.head += 0.22 * w; P.torso += 0.08 + 0.05 * w; P.kneeF += 0.35; P.kneeB += 0.3; P.shF -= 0.1; P.shB -= 0.1; }
  return P;
}
// AAA-c1 #7: 모든 공격에 예비동작 — 들어 올리는 동안 몸을 웅크려 눌렸다가(0.93), 내리치는 순간 쭉 펴진다(1.07)
function rigAttack(P, t, weapon, W0, REC0) {
  const sq0 = P.squash; rigAttackBase(P, t, weapon, W0, REC0);
  if (weapon === 'none') return;
  const W = W0 || (typeof ATK_WIND === 'number' ? ATK_WIND : 0.15), REC = REC0 || (typeof ATK_REC === 'number' ? ATK_REC : 0.18);
  if (t < W) { const w = smooth(t / W); P.squash = sq0 * (1 - 0.15 * w); P.kneeF += 0.16 * w; P.kneeB += 0.14 * w; }
  else { const k = (t - W) / REC; if (k < 0.35) { const s = Math.sin(Math.min(1, k / 0.35) * Math.PI); P.squash *= 1 + 0.15 * s;   /* AAA-c2 #4: 60px에서도 보이게 */ } }
}
function rigAttackBase(P, t, weapon, W0, REC0) {
  const W = W0 || (typeof ATK_WIND === 'number' ? ATK_WIND : 0.15), REC = REC0 || (typeof ATK_REC === 'number' ? ATK_REC : 0.18);
  const wind = t < W ? smooth(t / W) : 1;
  const k = t < W ? 0 : (t - W) / REC;                    // 0 → 1
  const strike = t < W ? 0 : k < 0.22 ? smooth(k / 0.22) : 1;
  const back = t < W ? 0 : k < 0.22 ? 1 : 1 - smooth((k - 0.22) / 0.78);   // QA: 타격 순간에도 자세 유지 (차렷으로 튀지 않게)   // 여운에서 제자리로
  const on = t < W ? wind : back;                          // 자세가 얼마나 남아 있나
  if (weapon === 'bow') {
    P.shB += -1.45 * on; P.elB += 0.05 * on;               // 활 든 팔을 앞으로 뻗고
    P.shF += (-1.2 - 0.25 * (1 - strike)) * on; P.elF += (t < W ? 1.6 * wind : 1.6 * (1 - strike)) * (t < W ? 1 : on);   // 시위를 당겼다 놓는다
    P.torso += -0.05 * on; P.head += 0.03 * on;
    return;
  }
  if (weapon === 'scalpel') {   // 던지기: 팔을 뒤로 → 손목을 튕겨 앞으로
    P.shF += (t < W ? 1.4 * wind : 1.4 - 2.6 * strike) * (t < W ? 1 : on); P.elF += (t < W ? -1.1 * wind : -1.1 + 1.3 * strike) * (t < W ? 1 : on);
    P.torso += (t < W ? -0.1 * wind : 0.12 * strike) * (t < W ? 1 : on); return;
  }
  if (weapon === 'none') return;
  if (weapon === 'staff') {
    P.shF += (t < W ? 2.4 * wind : 2.4 - 3.1 * strike) * (t < W ? 1 : Math.max(on, 0.0001) ? 1 : 0) * (t < W ? 1 : on > 0 ? 1 : 0);
    if (t >= W) P.shF = P.shF * on;
    P.elF += -0.3 * on; P.torso += (t < W ? -0.12 * wind : 0.14 * strike) * (t < W ? 1 : on); P.head += 0.04 * on;
    return;
  }
  // QA2(게임감독, 브라우저로 맞춘 값): 예비 자세 → 타격 자세 두 점 사이를 오간다. 이 그림들은 팔을 앞으로 들면 칼끝이 뒤로 돈다
  const KP = { mace: [-2.6, -0.4, -0.7, 1.0], greatsword: [-2.0, -0.3, -0.5, 1.3] }[weapon];
  if (weapon === 'slam') {   // QA: 골렘은 두 팔을 머리 위로 모았다가 바닥으로 내려찍는다 (타격감 표: 내려찍기 + 먼지)
    const sh = t < W ? -2.9 * wind : -2.9 + 2.6 * strike, el = t < W ? -0.5 * wind : -0.5 + 0.9 * strike, m = t < W ? 1 : on;
    P.shF += sh * m; P.shB += sh * 0.95 * m; P.elF += el * m; P.elB += el * m;
    P.torso += (t < W ? -0.22 * wind : 0.45 * strike) * m; P.head += (t < W ? -0.1 * wind : 0.25 * strike) * m;
    P.kneeF += 0.45 * strike * m; P.kneeB += 0.4 * strike * m; P.squash = 1 - 0.09 * strike * m;
    return;
  }
  if (KP) {
    const sh = t < W ? KP[0] * wind : KP[0] + (KP[2] - KP[0]) * strike, el = t < W ? KP[1] * wind : KP[1] + (KP[3] - KP[1]) * strike, m = t < W ? 1 : on;
    P.shF += sh * m; P.elF += el * m;
    P.torso += (t < W ? -0.15 * wind : 0.22 * strike) * m; P.head += -0.08 * strike * m;
    P.hipF += -0.2 * strike * m; P.kneeF += 0.3 * strike * m; P.hipB += 0.15 * strike * m; P.shB += (weapon === 'greatsword' ? sh * 0.5 : 0.25) * m;
    P.squash = 1 - (weapon === 'greatsword' ? 0.07 : 0.05) * strike * m;
    return;
  }
  // 칼·철퇴·대검: 머리 위 뒤로 젖혔다가 앞아래로 내리친다
  const heavy = weapon === 'greatsword' ? 1.2 : 1;
  const raise = -2.4 * heavy, hitA = -0.85;   // QA2: 예비 때 칼날이 등 뒤 아래로 처지지 않게   // 머리 위까지 젖혔다가
  const arm = t < W ? raise * wind : (raise + (hitA - raise) * strike);
  P.shF += arm * (t < W ? 1 : on) + (t < W ? 0 : (1 - on) * 0);
  P.elF += (t < W ? -0.9 * wind : -0.9 * (1 - strike) + 1.9 * strike) * (t < W ? 1 : on);
  P.torso += (t < W ? -0.14 * wind : 0.24 * strike) * (t < W ? 1 : on);   // 젖혔다가 몸을 실어 숙임
  P.head += (t < W ? 0.06 * wind : -0.1 * strike) * (t < W ? 1 : on);
  P.hipF += (t < W ? 0.05 : -0.18 * strike) * on; P.kneeF += 0.25 * strike * on;   // 앞발을 내디디며 무릎을 굽힘
  P.hipB += 0.16 * strike * on; P.kneeB += 0.1 * on;
  P.shB += -0.45 * on;                                      // 방패를 앞으로
  P.squash = 1 - 0.06 * strike * on;                        // 타격 순간 몸이 눌림
}

// ---------- 정기구학: 발이 바닥에 닿도록 골반 높이를 맞춘다 ----------
function rot2(x, y, a) { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
function rigFoot(R, hip, knee, side) {
  const J = R.j.joints, H = J['hip_' + side], K = J['knee_' + side], F = J['foot_' + side];
  const k1 = rot2(K[0] - H[0], K[1] - H[1], hip), f1 = rot2(F[0] - K[0], F[1] - K[1], hip + knee);
  return { x: H[0] + k1[0] + f1[0], y: H[1] + k1[1] + f1[1] };
}
function rigFootY(R, hip, knee, side) {
  const J = R.j.joints, H = J['hip_' + side], K = J['knee_' + side], F = J['foot_' + side];
  const k1 = rot2(K[0] - H[0], K[1] - H[1], hip);
  const f1 = rot2(F[0] - K[0], F[1] - K[1], hip + knee);
  return H[1] + k1[1] + f1[1];
}

// ---------- 그리기 ----------
// st: 캐릭터마다 남는 상태(망토 스프링 등). opts: drawSprite와 같은 light/flash/alpha/squash/sx
let RC_SEQ = 0; const RC_STAT = { r: 0, b: 0, on: '' };   /* 진단: 다시 그린 횟수 / 붙인 횟수 */
function drawRig(R, x, footY, hWorld, flip, pose, st, opts = {}) {
  /* 가벼운 모드 + 느린 기기(프레임 26ms 넘음): 캐릭터 한 명을 한 장에 그려 두고 두 프레임에 한 번만 자세를 새로 그린다 (자리는 매 프레임 따라간다). 조각 40여 번 그리기가 한 번 붙이기로 준다 */
  if (LITE && !opts.__rc && st && DYN.ema > 26) RC_STAT.on = G.day + G.phase;   /* 한 번 켜지면 그 낮(밤)이 끝날 때까지 유지 — 빨라졌다고 바로 끄면 켰다 껐다 하며 출렁인다 */
  if (LITE && !opts.__rc && st && RC_STAT.on === G.day + G.phase && !G.zoomFx && typeof LB !== 'undefined' && !LB.moved && typeof document !== 'undefined') { const T = ctx.getTransform();
    if (!T.b && !T.c && T.a > 0 && Math.abs(T.a - T.d) < 1e-6) { const a = T.a, s0 = hWorld / R.j.h, hw = Math.ceil(Math.max(R.j.w || R.j.h, R.j.h) * s0 * 0.8 * a) + 4, up = Math.ceil(R.j.h * s0 * 1.35 * a), dn = Math.ceil(R.j.h * s0 * 0.25 * a) + 4;
      st.rcN = (st.rcN == null ? (RC_SEQ++ & 1) : st.rcN) + 1; let C = st.rc;
      if (C && C.g !== CTXL.gen) C = null;
      if (!C || C.hw < hw || C.up < up || C.dn < dn || C.hw > hw + 24) { if (C) { C.c.width = 0; C.c.height = 0; } const c = document.createElement('canvas'), h2 = hw + 8, u2 = up + 8, d2 = dn + 4; c.width = h2 * 2; c.height = u2 + d2; C = st.rc = { c, x: c.getContext('2d'), key: '', hw: h2, up: u2, dn: d2, g: CTXL.gen }; }
      const key = R.name + '|' + flip + '|' + a + '|' + ((opts.flash || 0) > 0) + '|' + (opts.alpha != null ? Math.round(opts.alpha * 12) : '') + '|' + (opts.rot ? Math.round(opts.rot * 40) : 0);
      /* 자세가 거의 안 바뀌면(서 있는 몬스터·누운 시체·포로) 다시 그리지 않는다: 지난번 그린 자세와 가장 크게 달라진 관절이 2도를 넘을 때만, 그래도 6프레임에 한 번은 새로 */
      const pz = [pose.hipF, pose.kneeF, pose.hipB, pose.kneeB, pose.shF, pose.elF, pose.shB, pose.elB, pose.torso, pose.head, pose.squash, st.capeA, hWorld * 0.02, opts.squash, opts.sx]; let pd = C.pz ? 0 : 9; if (C.pz) for (let i = 0; i < pz.length; i++) { const d = Math.abs((pz[i] || 0) - (C.pz[i] || 0)); if (d > pd) pd = d; } C.age = (C.age || 0) + 1;
      if (C.key !== key || ((st.rcN & 1) && pd > 0.035) || C.age >= 6) { C.key = key; C.pz = pz; C.age = 0; RC_STAT.r++; const main = ctx; ctx = C.x; try { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, C.c.width, C.c.height); ctx.setTransform(a, 0, 0, a, C.hw, C.up); drawRig(R, 0, 0, hWorld, flip, pose, st, Object.assign({}, opts, { __rc: 1 })); } finally { ctx = main; } }
      RC_STAT.b++; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(C.c, Math.round(T.e + x * a) - C.hw, Math.round(T.f + footY * a) - C.up); ctx.restore(); return; } }
  const J = R.j.joints, sc = hWorld / R.j.h;
  // 골반 높이: 디딘 발이 늘 바닥에 붙게
  const dF = J.foot_f && !R.j.seated ? rigFootY(R, pose.hipF, pose.kneeF, 'f') - J.foot_f[1] : 0;
  const dB = J.foot_b && !R.j.seated ? rigFootY(R, pose.hipB, pose.kneeB, 'b') - J.foot_b[1] : 0;
  const lift = R.j.seated || !J.foot_f ? 0 : Math.max(dF, dB);
  if (!R.j.seated && opts.shadow !== false) {   // 발밑 접지 그림자 (V2R1 공포: 밝은 벽 앞에서 떠 보이지 않게)
    const w = hWorld * 0.34, ga = ctx.globalAlpha; ctx.globalAlpha = ga * (opts.alpha != null ? opts.alpha : 1) * 0.45;
    const g = ctx.createRadialGradient(x, footY, 1, x, footY, w); g.addColorStop(0, 'rgba(0,0,0,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.save(); ctx.translate(x, footY); ctx.scale(1, 0.22); ctx.translate(-x, -footY); ctx.fillRect(x - w, footY - w, w * 2, w * 2); ctx.restore(); ctx.globalAlpha = ga;
  }
  ctx.save();
  ctx.translate(x, footY);
  if (flip) ctx.scale(-1, 1);
  if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
  if (opts.rot) ctx.rotate(opts.rot);
  ctx.scale(sc * (opts.sx || 1), sc * (opts.squash || 1) * pose.squash);
  ctx.translate(-J.pelvis[0], -R.groundY - lift);
  const MF = mipF(sc * RES);   // D-47 성능: 조각을 화면 크기에 맞춰 미리 줄인 그림으로 (모양 그대로)
  /* 성능(모든 모드): 조각 캔버스는 캐릭터 전체 크기인데 실제 그림은 6~22%뿐이다 → 그림이 있는 칸(__bb)만 잘라 그린다. 배율·정렬이 같아 화면 픽셀은 그대로고 덧칠 넓이만 준다 */
  const DI = (img, dx, dy) => { const m = mipOf(img, MF), b = img.__bb; if (b && m.width > 1) { const k = m.width / img.width, k2 = m.height / img.height; ctx.drawImage(m, b.x * k, b.y * k2, b.w * k, b.h * k2, dx + b.x, dy + b.y, b.w, b.h); } else ctx.drawImage(m, dx, dy, img.width, img.height); };
  const TF = mipF(sc * RES / (LITE && MIPK0 < 2 ? 1.25 : MIPK0));   // 색 입힌 조각(번쩍임·가장자리 빛)은 화면 픽셀 크기면 충분하다
  const DT = (t, dx, dy) => { const b = t.bb; if (b) { const k = t.width / t.fullW, k2 = t.height / t.fullH; ctx.drawImage(t, b.x * k, b.y * k2, b.w * k, b.h * k2, dx + b.x, dy + b.y, b.w, b.h); } else ctx.drawImage(t, dx, dy, t.fullW, t.fullH); };   // 메모리: 색 입힌 조각은 화면에 쓰는 크기로만 만든다 (전엔 원본 크기로 병종×조각×색마다 → 7일째 700MB, 아이폰이 죽던 원인)
  const L = opts.light, flash = opts.flash || 0; let PASS = 0;   // QA3: 두 번에 나눠 그린다 — 0: 모든 조각의 테두리 빛, 1: 몸통 (관절마다 테두리가 끼어 생기던 이음새 없애기)
  const part = (name) => {
    const im = R.parts[name]; if (!im || !im.complete) return; mipOf(im, MF);   /* 큰 단계부터 만들어 원본을 두 번 불러오지 않게 */
    const key = 'rig:' + R.name + ':' + name;
    if (PASS === 0) { if (opts.outline) { const ga = ctx.globalAlpha, o = opts.outline / sc;
      { const B = rimBake(key, im, o, opts, flip, TF), b = B.bb; if (b) { const k = B.f, k2 = B.f; ctx.drawImage(B.c, b.x * k, b.y * k2, (b.w + 2 * B.m) * k, (b.h + 2 * B.m) * k2, b.x - B.m, b.y - B.m, b.w + 2 * B.m, b.h + 2 * B.m); } else ctx.drawImage(B.c, -B.m, -B.m, B.w, B.h); }   // D-47: 테두리·가장자리 빛을 한 장으로 구워 한 번에
      if (L && L.k > 0.1) { ctx.globalAlpha = ga * Math.min(0.7, L.k * 0.9); DT(rigTint(key, im, '#ffd08a', TF), o * 1.6 * L.side * (flip ? -1 : 1), -o * 0.4); }
      ctx.globalAlpha = ga; } return; }
    if (false) { if (opts.outline) { const ga = ctx.globalAlpha, o = opts.outline / sc, pl = paleOf(key, im); ctx.globalAlpha = ga * 0.12; ctx.drawImage(pl, -o * 0.7, 0); ctx.drawImage(pl, o * 0.7, 0);   // V2R1 미술: 순수 실루엣 — 사방 선은 아주 옅게만
      ctx.globalAlpha = ga * (opts.rimCol ? 0.55 : 0.35); ctx.drawImage(paleOf(key, im, opts.rimCol || '#8fb2ff'), 0, -o * 1.5);
      if (opts.rimSide) { const pr = paleOf(key, im, opts.rimCol); ctx.globalAlpha = ga * opts.rimSide; ctx.drawImage(pr, (flip ? 1 : -1) * o * 1.3, -o * 0.3); }   // AAA-c1 #3: 직업마다 뒤쪽 가장자리 빛 색 — 몰려도 누가 누군지
      if (opts.rimAll) { const pr = paleOf(key, im, opts.rimCol); ctx.globalAlpha = ga * 0.8; ctx.drawImage(pr, -o * 1.2, 0); ctx.drawImage(pr, o * 1.2, 0); ctx.drawImage(pr, 0, o * 1.2); }   // QA4: 노예 해골은 사방 붉은 테두리
      if (L && L.k > 0.05) { ctx.globalAlpha = ga * Math.min(0.7, L.k * 0.9); ctx.drawImage(paleOf(key, im, '#ffd08a'), o * 1.6 * L.side * (flip ? -1 : 1), -o * 0.4); }
      ctx.globalAlpha = ga; } return; }
    if (L && L.k > 0.1) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * Math.min(0.45, L.k * 1.25); DT(rigTint(key, im, '#ffb060', TF), 4 * L.side * (flip ? -1 : 1), -2); ctx.globalAlpha = ga; }
    DI(im, 0, 0);
    if (flash > 0) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * Math.min(1, flash); DT(rigTint(key, im, opts.flashCol || '#ffe2d0', TF), 0, 0); ctx.globalAlpha = ga; }
  };
  const around = (pt, a, fn) => { ctx.save(); ctx.translate(pt[0], pt[1]); ctx.rotate(a); ctx.translate(-pt[0], -pt[1]); fn(); ctx.restore(); };
  const leg = side => around(J['hip_' + side], pose['hip' + (side === 'f' ? 'F' : 'B')], () => {
    part('thigh_' + side);
    around(J['knee_' + side], pose['knee' + (side === 'f' ? 'F' : 'B')], () => part('shin_' + side));
  });
  const arm = side => around(J['sh_' + side], pose['sh' + (side === 'f' ? 'F' : 'B')], () => {
    part('arm_' + side + '_up');
    around(J['el_' + side], pose['el' + (side === 'f' ? 'F' : 'B')], () => part('arm_' + side + '_lo'));
  });
  const upper = fn => around(J.pelvis, pose.torso, fn);
  // 그리는 순서(뒤 → 앞): rig.json order를 따르되, 묶음(팔·다리)은 관절로 이어서 그린다
  for (PASS = opts.outline ? 0 : 1; PASS < 2; PASS++) {
  const done = {};
  for (const name of R.j.order) {
    if (done[name]) continue;
    if (name.startsWith('thigh_') || name.startsWith('shin_')) { const sd = name.slice(-1); leg(sd); done['thigh_' + sd] = done['shin_' + sd] = 1; }
    else if (name.startsWith('arm_')) { const sd = name[4]; upper(() => arm(sd)); done['arm_' + sd + '_up'] = done['arm_' + sd + '_lo'] = 1; }
    else if (name === 'torso') upper(() => part('torso'));
    else if (name === 'head') upper(() => around(J.neck, pose.head, () => part('head')));
    else if (name === 'cape') upper(() => around(J.cape || J.neck, st.capeA || 0, () => part('cape')));
    else if (name === 'bow' && J.bow) upper(() => around(J.sh_f, pose.shF, () => around(J.el_f, pose.elF, () => around(J.bow, -(pose.torso + pose.shF + pose.elF) * 0.9, () => part('bow')))));   // QA: 활은 손에 쥔 채 세워 둔다 (팔과 같이 눕지 않게)
    else if (name === 'skirt') around(J.skirt || J.pelvis, (st.capeA || 0) * 0.5, () => part('skirt'));
    else part(name);
  }
  }
  ctx.restore();
}

// 역광 윤곽: 검은 조각 뒤에 옅은 빛 실루엣을 사방으로 1.6px 밀어 그려 가는 팔다리도 배경에서 떨어져 보이게
// D-47 성능: 미리 줄인 그림(밉)과 테두리 빛 굽기. 화면에 그려지는 크기의 2배 이상 해상도를 남겨 모양은 그대로
const MIPK0 = (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) || (typeof window !== 'undefined' && 'ontouchstart' in window) ? 1.5 : 2.5;   // 메모리: 폰은 화면 픽셀의 1.5배까지만 (여전히 화면보다 촘촘하다), PC는 2.5배 그대로
function rigPurge() { for (const k in RTINT) { RTINT[k].width = 0; RTINT[k].height = 0; delete RTINT[k]; } for (const k in RIMB) { const c = RIMB[k].c; try { if (c.close) c.close(); else { c.width = 0; c.height = 0; } } catch (e) {} delete RIMB[k]; } }   // 해상도가 바뀌면 예전 배율로 만든 조각을 버린다
function mipF(sc) { const MIPK = LITE && MIPK0 < 2 ? 1.25 : MIPK0, need = sc * MIPK, f = need >= 0.5 ? (need >= 1 ? 1 : 0.5) : need >= 0.25 ? 0.25 : 0.125; return LITE && f < 1 && f < sc ? f * 2 : f; }   /* FABLE r7: PC는 가벼운 모드여도 조각 배율을 지키고, 조각이 화면 픽셀보다 작아지면 한 단계 올린다 (태블릿 마왕이 0.64배로 뭉개지던 것) */
function bbCalc(img, x, w, h) {   // 1/8 크기 그림에서 불투명한 칸의 테두리를 찾아 원본 좌표(16의 배수, 여유 16px)로 적어 둔다
  try { const d = x.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (d[(yy * w + xx) * 4 + 3] > 0) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    if (x1 < 0) { img.__bb = { x: 0, y: 0, w: 16, h: 16 }; return; }
    const X0 = Math.max(0, Math.floor((x0 * 8 - 16) / 16) * 16), Y0 = Math.max(0, Math.floor((y0 * 8 - 16) / 16) * 16), X1 = Math.min(img.width, Math.ceil(((x1 + 1) * 8 + 16) / 16) * 16), Y1 = Math.min(img.height, Math.ceil(((y1 + 1) * 8 + 16) / 16) * 16);
    img.__bb = { x: X0, y: Y0, w: X1 - X0, h: Y1 - Y0 };
  } catch (e) {}
}
const MIP = new WeakMap();
let MIP_BLANK = null;
function mipOf(img, f) {
  const stub = img.__stub;
  if (f >= 1 && !stub) return img;
  if (f > 1) f = 1;
  let m = MIP.get(img); if (!m || m.g !== CTXL.gen) MIP.set(img, m = { g: CTXL.gen });
  if (m[f]) return m[f];
  const base = stub ? img.__img : img;
  if (!base) {   // 원본을 내려놓은 뒤 더 큰 배율이 필요해졌다: 다시 불러오는 동안은 가진 것 중 가장 큰 것으로 그린다
    if (!img.__pend) { img.__pend = true; const t = new Image(); t.onload = () => { img.__img = t; img.__pend = false; }; t.onerror = () => { img.__pend = false; }; t.src = img.__url; }
    for (const k of [1, 0.5, 0.25, 0.125]) if (m[k]) return m[k];
    return MIP_BLANK || (MIP_BLANK = document.createElement('canvas'), MIP_BLANK.width = MIP_BLANK.height = 1, MIP_BLANK);
  }
  if (!img.__bb && f >= 1 && base.width > 16) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(base.width / 8)); c.height = Math.max(1, Math.round(base.height / 8)); const x = c.getContext('2d'); x.drawImage(base, 0, 0, c.width, c.height); bbCalc(img, x, c.width, c.height); c.width = 0; c.height = 0; }
  if (f >= 1) return base;   // 화면에 크게 나오는 것(원본 크기)은 원본을 그대로 쓴다
  let src = base, lv = 1; const drop = [];
  while (lv > 0.125) {   // 반씩 줄여 내려가며 계단 없이 부드럽게. 요청한 배율 아래 단계도 같이 만들어 둔다 (색 입힌 조각이 쓴다)
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(src.width * 0.5)); c.height = Math.max(1, Math.round(src.height * 0.5));
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
    src = c; lv /= 2; if (lv === 0.125 && !img.__bb) bbCalc(img, x, c.width, c.height);
    if (lv <= f && !m[lv]) { const L = lv; toBmp(v => m[L] = v, c); } else drop.push(c);
  }
  for (const c of drop) { c.width = 0; c.height = 0; }
  if (stub) img.__img = null;
  return m[f];
}
/* 낮 시작 끊김 없애기: 내일 올 병종의 색 입힌 조각·테두리 그림을 밤 동안 한 프레임에 하나씩 미리 만든다 (그림은 화면 밖으로 잘라 내 보이지 않는다). 다시 불러오는 조각이 있을 수 있어 세 바퀴 돈다 */
const PREW = { key: '', jobs: [], i: 0, h: {}, pre: [] };
function rigPrewarm() {
  if (G.phase !== 'night' || G.screen !== 'play' || (G.nightT || 0) < 1.2 || typeof dayPlan !== 'function') return;
  const key = nightKey() + '|' + RES + '|' + (LITE ? 1 : 0) + '|' + (G.seed || 0);
  if (PREW.key !== key) { PREW.key = key; PREW.i = 0; PREW.jobs = []; let ts = []; try { ts = dayPlan(G.day, G.week).list.slice(); } catch (e) {} if (G.day >= DATA.days) ts.push('champion');
    PREW.pre = []; for (const t of new Set(ts)) { const R = rigReady(t), d = DATA.heroes[t]; if (R && d) for (const n in R.parts) PREW.pre.push([R.parts[n], Math.min(d.boss ? 138 : 132, d.h * RIG_SCALE * (d.boss ? 1.06 : 1) * 1.12) / R.j.h]); }   /* FABLE r8 게임: 조각을 하나씩 먼저 줄여 둔다 (병종 하나를 한 프레임에 만들며 밤이 덜컥하던 것) */
    for (const t of [...new Set(ts)]) if (DATA.heroes[t]) for (const el of [0, 1]) { if (el && !(typeof ELITES !== 'undefined' && ELITES[t])) continue; for (const fl of [0, 1]) PREW.jobs.push([t, el, fl]); } }
  if (PREW.pre.length) { const [im, s] = PREW.pre.pop(); if (im.complete) mipOf(im, mipF(s * RES)); return; }
  if (PREW.i >= PREW.jobs.length * 3) return;
  const [t, el, fl] = PREW.jobs[PREW.i++ % PREW.jobs.length], k = t + el, h = PREW.h[k] || (PREW.h[k] = { type: t, vs: el ? 1.12 : 1, bob: 0, walkS: 0, wb: 1, hurt: 0.12, elite: el ? ELITES[t] : null, floor: 0, dir: 1 });
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 0, 0); ctx.clip();
  try { drawHeroRig(h, DATA.heroes[t], 600, 300, !!fl, true, { light: { k: 0.6, side: 1 }, flash: 0.7, alpha: 1, rot: 0, squash: 1, sx: 1 }); } catch (e) {}
  ctx.restore();
}
const RTINT = {};
function rigTint(key, im, col, f) {   // 조각에 한 색을 입힌 그림 — 화면 배율(f)로 줄인 크기로 만든다
  const kk = key + '|' + col + '|' + f; if (RTINT[kk]) return RTINT[kk];
  const src = mipOf(im, f), c = document.createElement('canvas'); c.width = Math.max(1, src.width); c.height = Math.max(1, src.height);
  const x = c.getContext('2d'); x.drawImage(src, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  c.fullW = im.width; c.fullH = im.height; c.bb = im.__bb || null; return im.__pend ? c : (RTINT[kk] = c);
}
const RIMB = {};
function rimBake(key, im, o, opts, flip, f) {
  const oq = Math.max(1, Math.round(o / 2) * 2), rc = opts.rimCol || '', rs = opts.rimSide || 0, ra = !!opts.rimAll;
  let k = key + '|' + rc + '|' + rs + '|' + ra + '|' + (flip ? 1 : 0) + '|' + oq + '|' + f;
  if (RIMB[k]) return RIMB[k]; if (im.__pend) { k += '|pend'; if (RIMB[k]) return RIMB[k]; }
  const M = Math.ceil(oq * 1.7) + 2, c = document.createElement('canvas'); c.width = Math.ceil((im.width + 2 * M) * f); c.height = Math.ceil((im.height + 2 * M) * f);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.scale(f, f); x.translate(M, M);
  const D = (img, dx, dy, a) => { x.globalAlpha = a; x.drawImage(img, dx, dy, img.fullW, img.fullH); };
  const pl = rigTint(key, im, '#e8dcc4', f); D(pl, -oq * 0.7, 0, 0.12); D(pl, oq * 0.7, 0, 0.12);
  D(rigTint(key, im, opts.rimCol || '#8fb2ff', f), 0, -oq * 1.5, opts.rimCol ? 0.55 : 0.35);
  if (rs) D(rigTint(key, im, opts.rimCol || '#e8dcc4', f), (flip ? 1 : -1) * oq * 1.3, -oq * 0.3, rs);
  if (ra) { const pr = rigTint(key, im, opts.rimCol || '#e8dcc4', f); D(pr, -oq * 1.2, 0, 0.8); D(pr, oq * 1.2, 0, 0.8); D(pr, 0, oq * 1.2, 0.8); }
  const e = (RIMB[k] = { c, m: M, w: im.width + 2 * M, h: im.height + 2 * M, bb: im.__bb || null, f }); toBmp(v => e.c = v, c); return e;
}
const PALE = {};
function paleOf(key, im, col) {
  col = col || '#e8dcc4'; const kk = key + col;
  if (PALE[kk]) return PALE[kk];
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  return toBmp(v => PALE[kk] = v, c);
}
// 망토·치마 스프링 (화면 프레임마다, 실제 시간)
function rigSpring(st, speed, hit, dt) {
  const target = -0.18 * Math.min(1, speed / 80) - 0.4 * hit;
  st.capeV = (st.capeV || 0) + ((target - (st.capeA || 0)) * 60 - (st.capeV || 0) * 9) * dt;
  st.capeA = (st.capeA || 0) + st.capeV * dt;
}

// 용사 한 명을 관절로 그린다 (drawHeroes에서 호출). 있으면 true
function drawHeroRig(h, d, bx, by, flip, walking, opts) {
  const R = rigReady(h.type); if (!R) return false;
  const st = h.rg || (h.rg = { capeA: 0, capeV: 0 });
  const dt = G.paused ? 0 : (G.realDt || 1 / 60);
  const hh = Math.min(d.boss ? 138 : 132, d.h * RIG_SCALE * (d.boss ? 1.06 : 1) * (h.vs || 1)), sc = hh / R.j.h;   // 개체마다 키·걸음 빠르기가 조금씩 다르다
  // 걷기 위상: 걸은 거리 / 보폭 (발 미끄러짐 없음)
  const p = (h.walkS || 0) / (rigStride(R) * sc) * Math.PI * 2 + (h.bob || 0);
  const hit = h.hurt > 0 ? Math.min(1, h.hurt / 0.12) : 0;
  rigSpring(st, walking ? d.speed : 0, hit, dt);
  const weapon = R.j.weapon || 'sword';
  const pose = rigPose(R, { p, wb: h.wb || 0, atk: h.atkT, weapon, hit, stun: h.stunT > 0 && !h.mad && !h.grabbedBy, idleT: G.time + (h.bob || 0) });
  if (h.inShaft) {   // 세로 통로: 사다리를 타듯 팔다리를 번갈아 (V2R2: 선 자세로 미끄러지지 않게)
    const c = (h.walkS || 0) / 26 * Math.PI * 2, sn = Math.sin(c);
    pose.shF = -2.5 + 0.55 * sn; pose.elF = 0.5 - 0.4 * sn; pose.shB = -2.5 - 0.55 * sn; pose.elB = 0.5 + 0.4 * sn;
    pose.hipF = -0.6 - 0.45 * Math.max(0, sn); pose.kneeF = 0.9 + 0.8 * Math.max(0, sn); pose.hipB = -0.6 - 0.45 * Math.max(0, -sn); pose.kneeB = 0.9 + 0.8 * Math.max(0, -sn);
    pose.torso = -0.05; pose.head = -0.15;
  }
  if (h.mad && h.madPose) {   // 미침: 두 손으로 머리를 쥐어뜯고, 머리가 마구 흔들리다 무릎부터 녹아 무너진다
    const { mk, k } = h.madPose, j = Math.sin(G.time * 29), j2 = Math.sin(G.time * 17 + 1);
    pose.shF += (-2.7 + 0.25 * j) * mk; pose.elF += (-1.9 + 0.3 * j2) * mk; pose.shB += (-2.5 + 0.25 * j2) * mk; pose.elB += (-1.7 + 0.3 * j) * mk;
    pose.head += 0.45 * Math.sin(G.time * 13) * mk * (1 - k); pose.torso += (0.25 + 0.15 * j2) * mk + 0.9 * k;
    pose.kneeF += 1.7 * k; pose.kneeB += 1.5 * k; pose.hipF += -0.8 * k; pose.hipB += -0.6 * k;
  }
  if (h.drainPose) {   // 흡혈: 처음엔 팔다리를 버둥거리다, 마를수록 축 늘어진다
    const ds = h.drainPose, live = 1 - ds.dry;
    pose.shF += (-1.4 + 0.9 * Math.sin(G.time * 9)) * live + 0.6 * ds.dry; pose.shB += (-1.0 + 0.9 * Math.sin(G.time * 8 + 2)) * live;
    pose.hipF += 0.45 * Math.sin(G.time * 11) * live; pose.hipB += -0.45 * Math.sin(G.time * 11) * live; pose.kneeF += 0.5 * live + 0.9 * ds.dry; pose.kneeB += 0.4 + 0.6 * ds.dry;
    pose.head += 0.9 * ds.dry; pose.torso += 0.5 * ds.dry;
  }
  // 발 고정: 디딘 발의 화면 x를 붙잡아 두고, 몸을 그만큼(최대 6px) 옮겨 그린다 → 발이 미끄러지지 않음
  const J = R.j.joints, f = rigFoot(R, pose.hipF, pose.kneeF, 'f'), b = rigFoot(R, pose.hipB, pose.kneeB, 'b');
  // 디딘 발 = 골반 기준으로 뒤로 쓸려 가는 발 (엉덩이 각이 커지는 쪽). 높이로 고르면 착지 직전에 미끄러진다
  const side = Math.cos(p) < 0 ? 'f' : 'b', ft = side === 'f' ? f : b;
  const fx = bx + (ft.x - J.pelvis[0]) * sc * (flip ? -1 : 1);
  let off = 0;
  if ((h.wb || 0) > 0.5 && !h.atkT) {
    // 발을 바꿔 디딜 때 지금 몸 위치를 이어받는다(튀지 않게). 매 프레임 3%씩 제자리로 → 미끄러짐 0.3px 이하
    if (!st.lock || Math.abs(st.lock.x - fx) > 24) st.lock = { side, x: fx + (st.off || 0) };
    else if (st.lock.side !== side) st.lock = { side, x: fx + (st.off || 0) };
    st.lock.x += (fx - st.lock.x) * 0.015;
    off = Math.max(-16, Math.min(16, st.lock.x - fx));
  } else st.lock = null;
  st.off = off;   // 지연 없이 바로 (지연이 미끄러짐을 만들었음: V2R1 게임감독 3.5~6px)
  drawRig(R, bx + st.off, by, hh, flip, pose, st, Object.assign({ outline: 2.2 * (h.vs || 1) /* 키가 달라도 구운 테두리 그림을 같이 쓴다 */, rimCol: (h.elite && h.elite.col) || CLASS_RIM[h.type] || (G.hm && G.hm.col), rimSide: !h.elite && CLASS_RIM[h.type] ? 0.45 : 0 }, opts));
  return true;
}
// 몬스터(해골병·골렘): 예비동작 u.wind → 타격 u.strike(0.28→0), 죽음 u.deadT, 부활 u.rise
function drawMonsterRig(s, u, h, flip, opts) {
  const R = (u.type === 'skeleton' && u.lv >= 5 && rigReady('boneking')) || rigReady(u.type); if (!R) return false;
  const st = u.rg || (u.rg = { capeA: 0, capeV: 0 });
  let atk = null, W = u.windDur || 0.2, REC = 0.28;
  if (u.wind != null) atk = u.wind; else if (u.strike > 0) atk = W + (0.28 - u.strike);
  const die = u.dead ? Math.min(1, (u.deadT || 1) / 0.45) : u.rise > 0 ? u.rise / 0.5 : 0;
  const hit = u.hurt ? Math.min(1, u.hurt / 0.15) : 0;
  rigSpring(st, 0, hit, G.paused ? 0 : (G.realDt || 1 / 60));
  const pose = rigPose(R, { p: 0, wb: 0, atk, weapon: u.type === 'golem' ? 'slam' : (R.j.weapon || 'sword'), W, REC, hit, die, idleT: G.time * (u.type === 'golem' ? 0.6 : 1) + s.x });
  let rot = 0;
  if (die > 0 && u.dead) {   // V2R2: 몬스터도 매번 다르게 무너진다 (해골은 뼈가 흩어지듯, 골렘은 앞으로 쿵)
    if (u.dseed == null) u.dseed = Math.random(); const q = u.dseed, k = die;
    pose.torso += (q - 0.5) * 1.0 * k; pose.head += (0.6 - q) * 1.2 * k; pose.shF += (q - 0.3) * 1.6 * k; pose.shB += (0.7 - q) * 1.4 * k; pose.kneeF += 0.4 * q * k;
    rot = (q < 0.5 ? -1 : 1) * (u.type === 'golem' ? 0.5 : 1.1) * smooth(Math.max(0, (k - 0.35) / 0.65));
  } else u.dseed = null;
  drawRig(R, s.x + (opts.dx || 0), s.y, h * RIG_SCALE * (u.type === 'golem' ? 0.92 : 1), flip, pose, st, Object.assign({ outline: 2.2, rot }, u.thrall ? { rimCol: '#ff3040', rimAll: true } : {}, opts));
  return true;
}
// 마왕(앉은 리그): 숨쉬기, 말할 때 손짓, 맞으면 움찔, 발구르기, 패배 땐 무너짐
function drawLordRig(x, y, h, opts) {
  const R = rigReady('lord_paint'); if (!R) return false;   // 사용자가 좋아하는 그림 마왕을 조각내 움직인다 (디자인 그대로)
  const st = G.lordRg || (G.lordRg = { capeA: 0, capeV: 0 });
  const dt = G.paused ? 0 : (G.realDt || 1 / 60), t = G.time;
  const hit = G.lordHit > 0 ? Math.min(1, G.lordHit / 0.5) : 0;
  rigSpring(st, 0, hit * 1.2, dt); st.capeA = Math.max(-0.1, Math.min(0.1, st.capeA));   // 긴 망토라 0.1rad 안에서만
  const P = { pel: 0, torso: 0, head: 0, hipF: 0, kneeF: 0, hipB: 0, kneeB: 0, shF: 0, elF: 0, shB: 0, elB: 0, squash: 1 };
  // 평소: 싸움이 벌어지는 쪽을 천천히 훑어보고, 손가락으로 팔걸이를 두드린다
  P.head += 0.18 * Math.sin(t * 0.33) + 0.05 * Math.sin(t * 0.9); P.torso += 0.06 * Math.sin(t * 0.5);   // QA: 실루엣이라 크게 움직여야 보인다
  { let near = 1e9; if (G.phase === 'day') for (const o of G.heroes) if (!o.dead && o.floor === 2) near = Math.min(near, Math.abs(x - o.x)); const want = near < 600 ? 0.25 * (1 - near / 600) : 0; st.look = (st.look || 0) + (want - (st.look || 0)) * Math.min(1, dt * 5); P.head += st.look; if (near < 300) P.torso += 0.12 * (1 - near / 300);   /* FABLE r5 게임: 같은 층에 들어온 용사 쪽으로 고개와 몸을 기울인다 */
    if (G.lordGlee > 0) { G.lordGlee -= dt; const gl = Math.max(0, G.lordGlee) / 0.5; P.shF += 0.12 * Math.sin(t * 38) * gl; P.shB -= 0.12 * Math.sin(t * 38) * gl; P.head -= 0.14 * gl; P.torso -= 0.05 * gl; } }
  const tap = (t % 5.3) < 1.1 ? Math.abs(Math.sin(t * 14)) : 0; P.elF += 0.07 * tap;
  P.shB += 0.03 * Math.sin(t * 0.8); P.squash = 1 + 0.008 * Math.sin(t * 1.6);
  if (G.feed) { const k = Math.min(1, G.feed.t / 0.35) * (G.feed.done ? Math.max(0, 1 - (G.feed.t - DATA.prison.drainTime) / 0.4) : 1);   // 생기를 빨 때: 우리 쪽으로 손을 뻗어 움켜쥔다
    P.shF += -0.2 * k; P.elF += 0.9 * k + 0.08 * Math.sin(t * 20) * k; P.torso += 0.1 * k; P.head += 0.14 * k; }   // QA2: 손끝이 피 줄기 끝에 닿는 값
  if (G.stompWind) { const u = 1 - G.stompWind.t / 0.2; P.shF += -0.9 * u; P.elF += -0.6 * u; P.torso += -0.15 * u; P.kneeF = (P.kneeF || 0) - 0.6 * u; }   // QA4: 예비 — 팔을 치켜들고 무릎을 든다
  P.torso += 0.02 * Math.sin(t * 1.6); P.head += 0.03 * Math.sin(t * 0.7) - 0.01 * Math.sin(t * 1.6);
  P.shF += 0.04 * Math.sin(t * 1.6 + 1); P.elF += 0.05 * Math.sin(t * 2.3);
  if (G.lordBubble && !G.feed) { const g = Math.sin(t * 5); P.shF += -0.7 + 0.18 * g; P.elF += -0.5 + 0.2 * Math.sin(t * 7); P.head += 0.06 * g; P.torso += -0.04; }   // 거드름 피우는 손짓
  if (hit > 0) { P.torso += -0.28 * hit; P.head += 0.35 * hit + 0.05 * Math.sin(t * 50) * hit; P.shF += 0.9 * hit; P.shB += 0.5 * hit; }
  if (G.lordStomp > 0 && !G.stompWind) { const v = Math.min(1, G.lordStomp / 0.25); P.torso += 0.25 * v; P.shF += 0.5 * v; P.elF += 0.3 * v; P.kneeF = (P.kneeF || 0) + 0.3 * v; P.squash = 1 - 0.06 * v; }   // QA4: 쾅 프레임이 가장 크게, 그 뒤 풀린다
  if (G.screen === 'defeat') { const k = smooth(Math.min(1, G.endT / 1.2)); P.torso += 0.55 * k; P.head += 0.7 * k; P.shF += -0.3 * k; P.shB += -0.2 * k; P.elF += 0.6 * k; }
  const sc = h / R.j.h;
  drawRig(R, x + (R.j.joints.pelvis[0] - R.j.w / 2) * -sc, y, h, true, P, st, Object.assign({ shadow: false }, opts));   // 그림 마왕과 같은 자리 (그림 가운데 = x)
  return true;
}
// 카메오: 닥터(던지기), 로닌(발도 자세 → 베기 → 여운)
function drawCameoRig(who, x, y, h, flip, c, opts) {
  const R = rigReady(who); if (!R) return false;
  const st = c.rg || (c.rg = { capeA: 0, capeV: 0 });
  rigSpring(st, who === 'ronin' && c.slash > 0 ? 160 : 0, 0, G.paused ? 0 : (G.realDt || 1 / 60));
  let P; const ri = c.idx || 0;
  const RV = [{ s: 1, low: 1, cut: -2.3, lean: 0.32 }, { s: 1.1, low: 0.45, cut: -1.3, lean: 0.12 }, { s: 0.9, low: 1.35, cut: -1.6, lean: 0.48 }][ri];   // 대장(중단) · 큰 칼잡이(상단에서 내려침) · 작은 놈(아주 낮게, 옆으로 쓸기)
  if (who === 'doctor') P = rigPose(R, { p: 0, wb: 0, atk: c.atk > 0 ? 0.22 - c.atk : null, weapon: 'scalpel', W: 0.08, REC: 0.14, hit: 0, idleT: c.t });
  else {
    P = rigPose(R, { p: 0, wb: 0, atk: null, weapon: 'none', hit: 0, idleT: c.t });
    const t = c.t;
    if (t < 0.8) { const k = smooth((t - 0.25) / 0.4) * RV.low; P.kneeF += 0.7 * k; P.kneeB += 0.5 * k; P.hipF += -0.35 * k; P.hipB += 0.3 * k; P.torso += RV.lean * k / RV.low; P.shF += (ri === 1 ? -2.6 : -0.9) * k / (ri === 1 ? RV.low : 1); P.elF += (ri === 1 ? 0.3 : -1.0) * k; P.head += -0.2 * k; }   // 낮게 웅크린 발도 자세
    else { const k = t < 1.25 ? 1 : 1 - smooth((t - 1.25) / 0.6); P.shF += RV.cut * k; P.elF += (ri === 2 ? 0.7 : 0.15) * k; P.torso += 0.12 * k; P.hipF += -0.4 * k; P.kneeF += 0.4 * k; P.hipB += 0.35 * k; P.head += -0.1 * k; }   // 베고 난 뒤 뻗은 칼
  }
  drawRig(R, x, y, h * RIG_SCALE * (who === 'ronin' ? RV.s : 1), flip, P, st, Object.assign({ outline: 2.2 }, opts));
  return true;
}
// 죽음 = 「줄 끊긴 인형」 (V2R1 감독·공포·게임감독 공통 1순위): 관절이 무작위 순서로 하나씩 풀리고, 머리가 마지막에 떨어진다.
// 매번 다르게: 시드로 순서·방향·세기를 고른다. 시체 실루엣은 2초 유지 후 0.6초에 사라짐
function drawCorpseRig(c, opts) {
  const R = rigReady(c.type); if (!R) return false;
  const d = DATA.heroes[c.type]; if (!d) return false;
  if (!c.cut) { let s = (c.x * 7.13 + c.t * 0 + (c.seed = c.seed || Math.random() * 1000)) % 1000; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    c.cut = { fwd: rnd() < 0.55 ? 1 : -1, dl: Array.from({ length: 6 }, () => rnd() * 0.22), amp: 0.8 + rnd() * 0.4, side: rnd() < 0.5 ? 1 : -1, head: 0.26 + rnd() * 0.1 };
    c.rg = { capeA: 0, capeV: 0 }; }
  const C = c.cut, t = c.t, k = i => smooth(Math.max(0, Math.min(1, (t - C.dl[i]) / 0.22)));
  rigSpring(c.rg, t < 0.5 ? 120 : 0, 0, G.paused ? 0 : (G.realDt || 1 / 60));
  const P = rigPose(R, { p: 0, wb: 0, hit: t < 0.1 ? 1 - t / 0.1 : 0, idleT: 0 });
  const f = C.fwd, a = C.amp;
  P.kneeF += 1.9 * a * k(0); P.kneeB += 1.7 * a * k(1); P.hipF += -1.0 * a * k(0); P.hipB += -0.7 * a * k(1);
  P.torso += f * 0.9 * a * k(2); P.shF += (f > 0 ? 0.9 : -1.4) * k(3) * C.side; P.elF += 0.6 * k(3); P.shB += (f > 0 ? 0.6 : -1.0) * k(4); P.elB += 0.5 * k(4);
  const hk = smooth(Math.max(0, Math.min(1, (t - C.head) / 0.18))); P.head += f * 0.95 * hk + 0.12 * Math.sin(Math.min(1, hk) * Math.PI * 2) * (1 - hk);   // 머리는 마지막에 툭
  const lie = smooth(Math.max(0, Math.min(1, (t - 0.18) / 0.4)));   // 마지막엔 바닥에 눕는다
  const hh = Math.min(d.boss ? 138 : 132, d.h * RIG_SCALE * (d.boss ? 1.06 : 1) * (c.vs || 1));
  ctx.save(); ctx.beginPath(); ctx.rect(c.x - 200, c.y - 400, 400, 402 + lie * 3); ctx.clip();   // QA: 누운 몸이 바닥을 뚫지 않게
  drawRig(R, c.x + (opts.dx || 0), c.y + lie * 3, hh, c.dir < 0, P, c.rg, Object.assign({ outline: 2.2 * (c.vs || 1), rimCol: c.rim || CLASS_RIM[c.type] || (G.hm && G.hm.col), rimSide: !c.rim && CLASS_RIM[c.type] ? 0.45 : 0, rot: f * 1.32 * lie, flash: t < 0.05 ? 0.5 : 0 }, opts));   /* FABLE r8 게임: 시체도 산 용사와 같은 구운 테두리를 쓴다 (죽는 순간 새로 굽던 것·색 튐) */
  ctx.restore();
  return true;
}
loadRigs();

// QA2: 통짜 그림이 남은 곳(포로·끌려가기·깔린 시체)도 관절 인형으로. mod(P) 로 자세를 바꾼다. 리그가 없으면 false → 옛 그림
function drawStillRig(type, x, y, h, flip, opts, mod, st) {
  const R = rigReady(type); if (!R || R.j.seated) return false;
  const P = rigPose(R, { p: 0, wb: 0, atk: null, weapon: R.j.weapon || 'sword', hit: 0, idleT: G.time });
  if (mod) mod(P);
  drawRig(R, x, y, h * RIG_SCALE, flip, P, st || { capeA: 0, capeV: 0 }, Object.assign({ outline: 2 }, opts));
  return true;
}
